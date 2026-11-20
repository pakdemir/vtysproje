import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { Input, Select, SearchInput } from '../components/common/FormControls';
import { Badge, GradeBadge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import {
  ClipboardCheck,
  Plus,
  Edit2,
  Trash2,
  Download,
  FileSpreadsheet,
  Search,
  Filter,
  RefreshCw,
  Calculator,
  UserCheck
} from 'lucide-react';

export const DersKayitlari = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [records, setRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedDers, setSelectedDers] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    ogrenciID: '',
    dersID: '',
    vizeNotu: '',
    finalNotu: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // Silme modal
  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const params = selectedDers ? { dersId: Number(selectedDers) } : {};
      const res = await api.get('/derskayit', { params });
      setRecords(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchDependencies = async () => {
    try {
      const [oRes, dRes] = await Promise.all([
        api.get('/ogrenci?page=1&pageSize=500'),
        api.get('/ders')
      ]);
      setStudents(oRes.data.items || oRes.data || []);
      setCourses(dRes.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDependencies();
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [selectedDers]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (!search.trim()) return true;
      const term = search.toLowerCase();
      return (
        r.ogrenciNo?.toLowerCase().includes(term) ||
        r.ogrenciAdSoyad?.toLowerCase().includes(term) ||
        r.dersKodu?.toLowerCase().includes(term) ||
        r.dersAdi?.toLowerCase().includes(term)
      );
    });
  }, [records, search]);

  // Canlı Not Hesaplama Fonksiyonu (SQL Server trg_DersKayit_HarfNotuHesapla ile birebir uyumlu)
  const calculateGradePreview = (vize, final) => {
    const v = parseFloat(vize);
    const f = parseFloat(final);

    if (isNaN(v) || isNaN(f)) return null;

    const ortalama = v * 0.4 + f * 0.6;

    let harf = 'FF';
    let katsayi = 0.0;
    if (ortalama >= 90) { harf = 'AA'; katsayi = 4.0; }
    else if (ortalama >= 85) { harf = 'BA'; katsayi = 3.5; }
    else if (ortalama >= 80) { harf = 'BB'; katsayi = 3.0; }
    else if (ortalama >= 75) { harf = 'CB'; katsayi = 2.5; }
    else if (ortalama >= 70) { harf = 'CC'; katsayi = 2.0; }
    else if (ortalama >= 65) { harf = 'DC'; katsayi = 1.5; }
    else if (ortalama >= 60) { harf = 'DD'; katsayi = 1.0; }
    else { harf = 'FF'; katsayi = 0.0; }

    return { ortalama: ortalama.toFixed(2), harf, katsayi };
  };

  const preview = useMemo(() => {
    return calculateGradePreview(formData.vizeNotu, formData.finalNotu);
  }, [formData.vizeNotu, formData.finalNotu]);

  const validateForm = () => {
    const errs = {};
    if (!editingItem) {
      if (!formData.ogrenciID) errs.ogrenciID = 'Öğrenci seçimi zorunludur.';
      if (!formData.dersID) errs.dersID = 'Ders seçimi zorunludur.';
    }

    if (formData.vizeNotu !== '' && formData.vizeNotu !== null) {
      const v = Number(formData.vizeNotu);
      if (isNaN(v) || v < 0 || v > 100) errs.vizeNotu = 'Vize notu 0 ile 100 arasında olmalıdır.';
    }

    if (formData.finalNotu !== '' && formData.finalNotu !== null) {
      const f = Number(formData.finalNotu);
      if (isNaN(f) || f < 0 || f > 100) errs.finalNotu = 'Final notu 0 ile 100 arasında olmalıdır.';
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      ogrenciID: students[0]?.ogrenciId || students[0]?.ogrenciID || '',
      dersID: courses[0]?.dersId || courses[0]?.dersID || '',
      vizeNotu: '',
      finalNotu: ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormData({
      ogrenciID: item.ogrenciId || item.ogrenciID || '',
      dersID: item.dersId || item.dersID || '',
      vizeNotu: item.vizeNotu != null ? item.vizeNotu : '',
      finalNotu: item.finalNotu != null ? item.finalNotu : ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setFormLoading(true);
    try {
      const payload = {
        ogrenciID: Number(formData.ogrenciID),
        dersID: Number(formData.dersID),
        vizeNotu: formData.vizeNotu !== '' ? Number(formData.vizeNotu) : null,
        finalNotu: formData.finalNotu !== '' ? Number(formData.finalNotu) : null
      };

      const id = editingItem?.kayitId || editingItem?.kayitID;
      if (editingItem) {
        await api.put(`/derskayit/${id}`, payload);
        showToast('Sınav notları başarıyla güncellendi. Tetikleyici harf notunu hesapladı.', 'success');
      } else {
        await api.post('/derskayit', payload);
        showToast('Yeni ders kaydı oluşturuldu.', 'success');
      }

      setIsFormOpen(false);
      fetchRecords();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/derskayit/${deleteId}`);
      showToast('Ders kaydı başarıyla silindi ve denetim tablosuna arşivlendi.', 'success');
      setDeleteId(null);
      fetchRecords();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const downloadXlsx = async () => {
    try {
      const res = await api.get('/derskayit/export-xlsx', { responseType: 'blob' });
      const blob = new Blob([res.data]);
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = `ders_kayitlari_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(link.href);
      showToast('Excel dosyası indirildi.', 'success');
    } catch (err) {
      showToast('Dosya indirilemedi: ' + err.message, 'error');
    }
  };

  return (
    <div>
      {/* Sayfa Başlığı ve Aksiyonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <ClipboardCheck size={22} style={{ color: 'var(--brand)' }} />
            <span>Ders Kayıtları ve Not Girişi</span>
          </h1>
          <p className="page-description">
            Öğrenci ders seçimleri, Vize (%40) ve Final (%60) notlandırma ve otomatik harf notu hesaplamaları.
          </p>
        </div>

        <div className="page-actions">
          <Button
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={14} />}
            onClick={downloadXlsx}
            title="Excel Formatında İndir"
          >
            Excel İndir
          </Button>

          {hasPermission('DERS_KAYIT', 'Ekleme') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={handleOpenCreate}>
              Yeni Ders Kaydı Yap
            </Button>
          )}
        </div>
      </div>

      {/* Arama ve Filtreler */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '240px', maxWidth: '380px' }}>
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Öğrenci no, isim veya ders kodu ara..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '240px' }}>
            <Filter size={15} color="var(--text-muted)" />
            <select
              value={selectedDers}
              onChange={(e) => setSelectedDers(e.target.value)}
              style={{ width: '100%', height: '36px' }}
            >
              <option value="">Tüm Dersler ({courses.length})</option>
              {courses.map((c) => (
                <option key={c.dersId || c.dersID} value={c.dersId || c.dersID}>
                  {c.dersKodu} - {c.dersAdi}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={14} />}
            onClick={() => {
              setSearch('');
              setSelectedDers('');
              fetchRecords();
            }}
          >
            Yenile
          </Button>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{filteredRecords.length}</strong> ders kaydı
          </div>
        </div>
      </Card>

      {/* Tablo */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Öğrenci No</th>
              <th>Öğrenci Ad Soyad</th>
              <th>Ders Kodu & Adı</th>
              <th style={{ textAlign: 'center' }}>Vize (%40)</th>
              <th style={{ textAlign: 'center' }}>Final (%60)</th>
              <th style={{ textAlign: 'center' }}>Başarı Notu</th>
              <th style={{ textAlign: 'center' }}>Harf Notu</th>
              <th style={{ textAlign: 'center' }}>Durum</th>
              <th style={{ textAlign: 'right' }}>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td colSpan={9}>
                    <div style={{ height: '20px', backgroundColor: '#E2E8F0', borderRadius: '4px', animation: 'pulse 1.5s infinite ease-in-out' }} />
                  </td>
                </tr>
              ))
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <EmptyState
                    title="Kayıt Bulunamadı"
                    message="Kriterlere uygun ders notu kaydı bulunamadı."
                    action={
                      hasPermission('DERS_KAYIT', 'Ekleme') && (
                        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleOpenCreate}>
                          Kayıt Ekle
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              filteredRecords.map((item) => {
                const kid = item.kayitId || item.kayitID;
                const isPassed = item.harfNotu && item.harfNotu !== 'FF';

                return (
                  <tr key={kid}>
                    <td>
                      <span className="badge badge-info" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {item.ogrenciNo}
                      </span>
                    </td>
                    <td><strong>{item.ogrenciAdSoyad}</strong></td>
                    <td>
                      <div style={{ lineHeight: 1.2 }}>
                        <div style={{ fontWeight: 600, color: 'var(--brand)' }}>{item.dersKodu}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.dersAdi}</div>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ fontWeight: 600 }}>{item.vizeNotu != null ? item.vizeNotu : '-'}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ fontWeight: 600 }}>{item.finalNotu != null ? item.finalNotu : '-'}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <strong style={{ color: 'var(--text-heading)' }}>
                        {item.basariNotu != null ? Number(item.basariNotu).toFixed(1) : '-'}
                      </strong>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <GradeBadge grade={item.harfNotu} />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {item.harfNotu ? (
                        <span className={`badge ${isPassed ? 'badge-success' : 'badge-danger'}`}>
                          {isPassed ? 'Geçti' : 'Kaldı'}
                        </span>
                      ) : (
                        <span className="badge badge-neutral">Not Bekleniyor</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        {hasPermission('DERS_KAYIT', 'Guncelleme') && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="btn btn-ghost btn-xs"
                            style={{ color: 'var(--brand)' }}
                            title="Not Girişi Yap / Güncelle"
                          >
                            <Edit2 size={15} />
                          </button>
                        )}
                        {hasPermission('DERS_KAYIT', 'Silme') && (
                          <button
                            type="button"
                            onClick={() => setDeleteId(kid)}
                            className="btn btn-ghost btn-xs"
                            style={{ color: 'var(--danger)' }}
                            title="Sil"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Not Girişi / Kayıt Modalı */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Sınav Notu Girişi & Güncelleme' : 'Yeni Ders Kaydı Oluştur'}
        subtitle="Vize ve Final notu girildiğinde tetikleyici harf notunu otomatik hesaplar."
        size="md"
      >
        <form onSubmit={handleFormSubmit}>
          {!editingItem ? (
            <>
              <Select
                label="Öğrenci"
                required
                value={formData.ogrenciID}
                onChange={(e) => setFormData({ ...formData, ogrenciID: e.target.value })}
                error={formErrors.ogrenciID}
              >
                <option value="">Öğrenci Seçiniz...</option>
                {students.map((o) => (
                  <option key={o.ogrenciId || o.ogrenciID} value={o.ogrenciId || o.ogrenciID}>
                    {o.ogrenciNo} - {o.ad} {o.soyad} ({o.bolumAdi})
                  </option>
                ))}
              </Select>

              <Select
                label="Ders"
                required
                value={formData.dersID}
                onChange={(e) => setFormData({ ...formData, dersID: e.target.value })}
                error={formErrors.dersID}
              >
                <option value="">Ders Seçiniz...</option>
                {courses.map((c) => (
                  <option key={c.dersId || c.dersID} value={c.dersId || c.dersID}>
                    {c.dersKodu} - {c.dersAdi} ({c.bolumAdi})
                  </option>
                ))}
              </Select>
            </>
          ) : (
            <div style={{
              backgroundColor: '#F1F5F9',
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              marginBottom: '16px'
            }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Öğrenci ve Ders:</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-heading)', marginTop: '2px' }}>
                {editingItem.ogrenciNo} - {editingItem.ogrenciAdSoyad}
              </div>
              <div style={{ fontSize: '13px', color: 'var(--brand)', marginTop: '2px', fontWeight: 600 }}>
                {editingItem.dersKodu} - {editingItem.dersAdi}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Vize Notu (%40)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={formData.vizeNotu}
              onChange={(e) => setFormData({ ...formData, vizeNotu: e.target.value })}
              error={formErrors.vizeNotu}
              placeholder="0 - 100"
            />

            <Input
              label="Final Notu (%60)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={formData.finalNotu}
              onChange={(e) => setFormData({ ...formData, finalNotu: e.target.value })}
              error={formErrors.finalNotu}
              placeholder="0 - 100"
            />
          </div>

          {/* Canlı Hesaplama Önizleme Kartı */}
          {preview && (
            <div style={{
              marginTop: '16px',
              padding: '14px 18px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#EFF6FF',
              border: '1px solid #BFDBFE',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calculator size={18} color="var(--brand)" />
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Hesaplanan Başarı Notu:</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-heading)' }}>
                    {preview.ortalama}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Harf & Katsayı:</div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>Katsayı: {preview.katsayi.toFixed(2)}</div>
                </div>
                <GradeBadge grade={preview.harf} />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px' }}>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} disabled={formLoading}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingItem ? 'Notu Kaydet' : 'Dersi Kaydet'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Silme Onay Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Ders Kaydını Sil"
        message="Bu öğrencinin ders kaydını silmek istediğinizden emin misiniz? Silinen ders notu ve kayıt bilgileri 'SILINEN_KAYITLAR' denetim tablosuna arşivlenecektir."
        confirmText="Evet, Sil ve Arşivle"
        loading={deleteLoading}
      />
    </div>
  );
};

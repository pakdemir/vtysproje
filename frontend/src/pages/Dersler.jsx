import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { Input, Select, SearchInput } from '../components/common/FormControls';
import { Badge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Search,
  Filter,
  RefreshCw,
  Clock,
  Layers,
  GraduationCap
} from 'lucide-react';

export const Dersler = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [selectedBolum, setSelectedBolum] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    bolumID: '',
    dersKodu: '',
    dersAdi: '',
    akts: 5,
    kredi: 3,
    programID: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const params = selectedBolum ? { bolumId: Number(selectedBolum) } : {};
      const res = await api.get('/ders', { params });
      setCourses(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchDependencies = async () => {
    try {
      const [bRes, pRes] = await Promise.all([
        api.get('/bolum'),
        api.get('/dersprogrami').catch(() => ({ data: [] }))
      ]);
      setDepartments(bRes.data || []);
      setSchedules(pRes.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDependencies();
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [selectedBolum]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) =>
      !search.trim() ||
      `${c.dersKodu} ${c.dersAdi} ${c.bolumAdi || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [courses, search]);

  const validateForm = () => {
    const errs = {};
    if (!formData.bolumID) errs.bolumID = 'Bölüm seçimi zorunludur.';
    if (!formData.dersKodu.trim()) errs.dersKodu = 'Ders kodu zorunludur.';
    if (!formData.dersAdi.trim()) errs.dersAdi = 'Ders adı zorunludur.';
    if (formData.kredi < 0) errs.kredi = 'Kredi 0 veya daha büyük olmalıdır.';
    if (formData.akts <= 0) errs.akts = 'AKTS 1 veya daha büyük olmalıdır.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      bolumID: departments[0]?.bolumId || departments[0]?.bolumID || '',
      dersKodu: '',
      dersAdi: '',
      akts: 5,
      kredi: 3,
      programID: ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormData({
      bolumID: item.bolumId || item.bolumID || '',
      dersKodu: item.dersKodu || '',
      dersAdi: item.dersAdi || '',
      akts: item.akts || 5,
      kredi: item.kredi || 3,
      programID: item.programId || item.programID || ''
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
        bolumID: Number(formData.bolumID),
        dersKodu: formData.dersKodu.trim().toUpperCase(),
        dersAdi: formData.dersAdi.trim(),
        akts: Number(formData.akts),
        kredi: Number(formData.kredi),
        programID: formData.programID ? Number(formData.programID) : null
      };

      const id = editingItem?.dersId || editingItem?.dersID;
      if (editingItem) {
        await api.put(`/ders/${id}`, payload);
        showToast('Ders bilgisi güncellendi.', 'success');
      } else {
        await api.post('/ders', payload);
        showToast('Yeni ders başarıyla açıldı.', 'success');
      }

      setIsFormOpen(false);
      fetchCourses();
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
      await api.delete(`/ders/${deleteId}`);
      showToast('Ders başarıyla silindi ve denetim tablosuna arşivlendi.', 'success');
      setDeleteId(null);
      fetchCourses();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      {/* Sayfa Başlığı ve Aksiyonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <BookOpen size={22} style={{ color: 'var(--brand)' }} />
            <span>Ders Müfredat Yönetimi</span>
          </h1>
          <p className="page-description">
            Açılan dersler, kredi ve AKTS değerleri, haftalık program eşleştirmeleri.
          </p>
        </div>

        <div className="page-actions">
          {hasPermission('DERS', 'Ekleme') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={handleOpenCreate}>
              Yeni Ders Aç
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
              placeholder="Ders kodu veya ders adı ara..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '220px' }}>
            <Filter size={15} color="var(--text-muted)" />
            <select
              value={selectedBolum}
              onChange={(e) => setSelectedBolum(e.target.value)}
              style={{ width: '100%', height: '36px' }}
            >
              <option value="">Tüm Bölümler ({departments.length})</option>
              {departments.map((b) => (
                <option key={b.bolumId || b.bolumID} value={b.bolumId || b.bolumID}>
                  {b.bolumAdi}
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
              setSelectedBolum('');
              fetchCourses();
            }}
          >
            Yenile
          </Button>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{filteredCourses.length}</strong> ders listelendi
          </div>
        </div>
      </Card>

      {/* Tablo */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Ders Kodu</th>
              <th>Ders Adı</th>
              <th>Bölüm</th>
              <th style={{ textAlign: 'center' }}>Kredi</th>
              <th style={{ textAlign: 'center' }}>AKTS</th>
              <th>Program & Derslik</th>
              <th style={{ textAlign: 'right' }}>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td colSpan={7}>
                    <div style={{ height: '20px', backgroundColor: '#E2E8F0', borderRadius: '4px', animation: 'pulse 1.5s infinite ease-in-out' }} />
                  </td>
                </tr>
              ))
            ) : filteredCourses.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    title="Ders Bulunamadı"
                    message="Arama kriterinize uygun ders kaydı bulunamadı."
                    action={
                      hasPermission('DERS', 'Ekleme') && (
                        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleOpenCreate}>
                          Ders Aç
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              filteredCourses.map((c) => {
                const cid = c.dersId || c.dersID;
                return (
                  <tr key={cid}>
                    <td>
                      <span className="badge badge-info" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                        {c.dersKodu}
                      </span>
                    </td>
                    <td>
                      <strong>{c.dersAdi}</strong>
                    </td>
                    <td>{c.bolumAdi}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="badge badge-neutral" style={{ fontWeight: 600 }}>{c.kredi}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="badge badge-primary" style={{ fontWeight: 600 }}>{c.akts}</span>
                    </td>
                    <td>
                      {c.derslik || c.gun ? (
                        <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--brand)' }}>{c.derslik || 'Derslik Belirtilmedi'}</span>
                          {c.gun && <span style={{ color: 'var(--text-muted)' }}>({c.gun} {c.saat || ''})</span>}
                        </div>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>-</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        {hasPermission('DERS', 'Guncelleme') && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            className="btn btn-ghost btn-xs"
                            style={{ color: '#0F766E' }}
                            title="Düzenle"
                          >
                            <Edit2 size={15} />
                          </button>
                        )}
                        {hasPermission('DERS', 'Silme') && (
                          <button
                            type="button"
                            onClick={() => setDeleteId(cid)}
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

      {/* Ekle / Düzenle Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Ders Bilgilerini Güncelle' : 'Yeni Ders Tanımla'}
        subtitle="Müfredat programına eklenecek ders bilgilerini giriniz."
        size="md"
      >
        <form onSubmit={handleFormSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
            <Input
              label="Ders Kodu"
              required
              value={formData.dersKodu}
              onChange={(e) => setFormData({ ...formData, dersKodu: e.target.value })}
              error={formErrors.dersKodu}
              placeholder="Örn: BLM101"
              autoFocus
            />

            <Select
              label="Bölüm"
              required
              value={formData.bolumID}
              onChange={(e) => setFormData({ ...formData, bolumID: e.target.value })}
              error={formErrors.bolumID}
            >
              <option value="">Bölüm Seçiniz...</option>
              {departments.map((b) => (
                <option key={b.bolumId || b.bolumID} value={b.bolumId || b.bolumID}>
                  {b.bolumAdi}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Ders Adı"
            required
            value={formData.dersAdi}
            onChange={(e) => setFormData({ ...formData, dersAdi: e.target.value })}
            error={formErrors.dersAdi}
            placeholder="Örn: Bilgisayar Mühendisliğine Giriş"
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Kredi"
              type="number"
              min="0"
              max="20"
              required
              value={formData.kredi}
              onChange={(e) => setFormData({ ...formData, kredi: e.target.value })}
              error={formErrors.kredi}
            />
            <Input
              label="AKTS Kredisi"
              type="number"
              min="1"
              max="30"
              required
              value={formData.akts}
              onChange={(e) => setFormData({ ...formData, akts: e.target.value })}
              error={formErrors.akts}
            />
          </div>

          <Select
            label="Haftalık Ders Programı Eşleşmesi (İsteğe Bağlı)"
            value={formData.programID}
            onChange={(e) => setFormData({ ...formData, programID: e.target.value })}
          >
            <option value="">Program Eşleşmesi Yok (Boş)</option>
            {schedules.map((s) => (
              <option key={s.programId || s.programID} value={s.programId || s.programID}>
                {s.derslik} - {s.gun} ({s.saat}) [{s.akademisyenAdSoyad || 'Atanmadı'}]
              </option>
            ))}
          </Select>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} disabled={formLoading}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingItem ? 'Kaydet' : 'Dersi Aç'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Silme Onay Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Dersi Sil ve Arşivle"
        message="Bu dersi silmek istediğinizden emin misiniz? Dersi alan öğrencilerin ders kayıtları ve ders bilgisi 'SILINEN_KAYITLAR' tablosuna arşivlenecektir."
        confirmText="Evet, Sil ve Arşivle"
        loading={deleteLoading}
      />
    </div>
  );
};

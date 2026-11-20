import React, { useState, useEffect } from 'react';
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
  Users,
  UserPlus,
  Upload,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  Edit2,
  Trash2,
  Eye,
  Filter,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Phone,
  Mail,
  GraduationCap
} from 'lucide-react';

export const Ogrenciler = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [selectedBolum, setSelectedBolum] = useState('');
  const [loading, setLoading] = useState(true);

  // Form modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [formData, setFormData] = useState({
    ogrenciNo: '',
    bolumID: '',
    ad: '',
    soyad: '',
    email: '',
    telefon: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // Detay modal
  const [detailStudent, setDetailStudent] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [studentGrades, setStudentGrades] = useState(null);

  // Silme modal
  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // CSV İçe Aktarma modal
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [importLoading, setImportLoading] = useState(false);

  // Veri yükleme
  const fetchStudents = async () => {
    setLoading(true);
    try {
      const params = { page, pageSize };
      if (search.trim()) params.search = search.trim();
      if (selectedBolum) params.bolumId = Number(selectedBolum);

      const res = await api.get('/ogrenci', { params });
      setStudents(res.data.items || []);
      setTotalCount(res.data.totalCount || 0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await api.get('/bolum');
      setDepartments(res.data || []);
    } catch (err) {
      console.error('Bölümler alınamadı:', err);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    fetchStudents();
  }, [page, pageSize, selectedBolum]);

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setPage(1);
    fetchStudents();
  };

  // Öğrenci Detayını Getir
  const handleViewDetail = async (student) => {
    setDetailStudent(student);
    setDetailLoading(true);
    try {
      const res = await api.get(`/raporlar/transkript/${student.ogrenciId || student.ogrenciID}`);
      setStudentGrades(res.data);
    } catch {
      setStudentGrades(null);
    } finally {
      setDetailLoading(false);
    }
  };

  // Form Doğrulama
  const validateForm = () => {
    const errs = {};
    if (!formData.ogrenciNo.trim()) errs.ogrenciNo = 'Öğrenci numarası zorunludur.';
    if (!formData.bolumID) errs.bolumID = 'Bölüm seçimi zorunludur.';
    if (!formData.ad.trim()) errs.ad = 'Ad alanı zorunludur.';
    if (!formData.soyad.trim()) errs.soyad = 'Soyad alanı zorunludur.';
    if (formData.email && !formData.email.includes('@')) errs.email = 'Geçerli bir e-posta adresi giriniz.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setFormLoading(true);
    try {
      const payload = {
        ogrenciNo: formData.ogrenciNo.trim(),
        bolumID: Number(formData.bolumID),
        ad: formData.ad.trim(),
        soyad: formData.soyad.trim(),
        email: formData.email.trim(),
        telefon: formData.telefon.trim()
      };

      if (editingStudent) {
        await api.put(`/ogrenci/${editingStudent.ogrenciId || editingStudent.ogrenciID}`, payload);
        showToast('Öğrenci bilgileri başarıyla güncellendi.', 'success');
      } else {
        await api.post('/ogrenci', payload);
        showToast('Yeni öğrenci başarıyla kaydedildi.', 'success');
      }

      setIsFormOpen(false);
      setEditingStudent(null);
      fetchStudents();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingStudent(null);
    setFormData({
      ogrenciNo: '',
      bolumID: departments[0]?.bolumId || departments[0]?.bolumID || '',
      ad: '',
      soyad: '',
      email: '',
      telefon: ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEditModal = (student) => {
    setEditingStudent(student);
    setFormData({
      ogrenciNo: student.ogrenciNo || '',
      bolumID: student.bolumId || student.bolumID || '',
      ad: student.ad || '',
      soyad: student.soyad || '',
      email: student.email || '',
      telefon: student.telefon || ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  // Silme İşlemi
  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/ogrenci/${deleteId}`);
      showToast('Öğrenci başarıyla silindi ve denetim izine arşivlendi.', 'success');
      setDeleteId(null);
      fetchStudents();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Dosya İndirme (Blob)
  const downloadFile = async (url, filename) => {
    try {
      const res = await api.get(url, { responseType: 'blob' });
      const blob = new Blob([res.data]);
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(link.href);
      showToast(`Dosya indirildi: ${filename}`, 'success');
    } catch (err) {
      showToast(`İndirme başarısız: ${err.message}`, 'error');
    }
  };

  // CSV İçe Aktarma
  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) {
      showToast('Lütfen bir CSV dosyası seçiniz.', 'warning');
      return;
    }

    setImportLoading(true);
    setImportResult(null);

    const formDataUpload = new FormData();
    formDataUpload.append('file', importFile);

    try {
      const res = await api.post('/ogrenci/import-csv', formDataUpload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setImportResult(res.data);
      showToast('CSV içe aktarma işlemi tamamlandı.', 'success');
      fetchStudents();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setImportLoading(false);
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  return (
    <div>
      {/* Sayfa Başlığı ve Eylemler */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <Users size={22} style={{ color: 'var(--brand)' }} />
            <span>Öğrenci Yönetimi</span>
          </h1>
          <p className="page-description">
            Öğrenci kayıtları, bölüm atamaları, toplu CSV aktarımı ve transkript dökümleri.
          </p>
        </div>

        <div className="page-actions">
          {hasPermission('OGRENCI', 'Okuma') && (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={14} />}
                onClick={() => downloadFile('/ogrenci/export-csv', `ogrenciler_${new Date().toISOString().slice(0, 10)}.csv`)}
                title="CSV Formatında İndir"
              >
                CSV İndir
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<FileSpreadsheet size={14} />}
                onClick={() => downloadFile('/ogrenci/export-xlsx', `ogrenciler_${new Date().toISOString().slice(0, 10)}.xlsx`)}
                title="Excel Formatında İndir"
              >
                Excel İndir
              </Button>
            </>
          )}

          {hasPermission('OGRENCI', 'Ekleme') && (
            <>
              <Button
                variant="outline"
                size="sm"
                icon={<Upload size={14} />}
                onClick={() => {
                  setImportFile(null);
                  setImportResult(null);
                  setIsImportOpen(true);
                }}
              >
                Toplu CSV Yükle
              </Button>

              <Button
                variant="primary"
                size="sm"
                icon={<UserPlus size={15} />}
                onClick={openAddModal}
              >
                Yeni Öğrenci Ekle
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Arama ve Filtreleme Kartı */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', flex: 1, minWidth: '240px', maxWidth: '420px', gap: '8px' }}>
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => {
                setSearch('');
                setPage(1);
              }}
              placeholder="Ad, soyad veya öğrenci no ara..."
            />
            <Button type="submit" variant="secondary" size="sm">
              Ara
            </Button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '240px' }}>
            <Filter size={15} color="var(--text-muted)" />
            <select
              value={selectedBolum}
              onChange={(e) => {
                setSelectedBolum(e.target.value);
                setPage(1);
              }}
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
              setPage(1);
              fetchStudents();
            }}
            title="Filtreleri Sıfırla"
          >
            Yenile
          </Button>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{totalCount}</strong> öğrenci bulundu
          </div>
        </div>
      </Card>

      {/* Tablo Konteyneri */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Öğrenci No</th>
              <th>Adı Soyadı</th>
              <th>Bölüm</th>
              <th>Fakülte</th>
              <th>İletişim</th>
              <th>Kayıt Tarihi</th>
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
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    title="Öğrenci Bulunamadı"
                    message="Arama kriterlerinize uyan öğrenci kaydı bulunamadı."
                    action={
                      hasPermission('OGRENCI', 'Ekleme') && (
                        <Button variant="primary" size="sm" icon={<UserPlus size={14} />} onClick={openAddModal}>
                          Öğrenci Ekle
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              students.map((o) => (
                <tr key={o.ogrenciId || o.ogrenciID}>
                  <td>
                    <span className="badge badge-info" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                      {o.ogrenciNo}
                    </span>
                  </td>
                  <td>
                    <strong>{o.ad} {o.soyad}</strong>
                  </td>
                  <td>{o.bolumAdi}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{o.fakulteAdi}</td>
                  <td>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {o.email && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Mail size={12} /> {o.email}
                        </span>
                      )}
                      {o.telefon && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Phone size={12} /> {o.telefon}
                        </span>
                      )}
                      {!o.email && !o.telefon && <span>-</span>}
                    </div>
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                    {o.kayitTarihi ? new Date(o.kayitTarihi).toLocaleDateString('tr-TR') : '-'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleViewDetail(o)}
                        className="btn btn-ghost btn-xs"
                        style={{ color: 'var(--brand)' }}
                        title="Öğrenci Detayı & Notları"
                      >
                        <Eye size={15} />
                      </button>

                      {hasPermission('OGRENCI', 'Guncelleme') && (
                        <button
                          type="button"
                          onClick={() => openEditModal(o)}
                          className="btn btn-ghost btn-xs"
                          style={{ color: '#0F766E' }}
                          title="Düzenle"
                        >
                          <Edit2 size={15} />
                        </button>
                      )}

                      {hasPermission('OGRENCI', 'Silme') && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(o.ogrenciId || o.ogrenciID)}
                          className="btn btn-ghost btn-xs"
                          style={{ color: 'var(--danger)' }}
                          title="Sil (Denetim İzi ile Arşivlenir)"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Sayfalama Çubuğu */}
      {!loading && totalCount > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 4px', fontSize: '13px', color: 'var(--text-muted)', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            Toplam <strong>{totalCount}</strong> kayıttan <strong>{(page - 1) * pageSize + 1}</strong> - <strong>{Math.min(page * pageSize, totalCount)}</strong> arası gösteriliyor
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px' }}>Sayfa başına:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                style={{ width: '64px', height: '30px', padding: '2px 6px', fontSize: '12px' }}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: '4px' }}>
              <Button
                variant="secondary"
                size="xs"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
              >
                Önceki
              </Button>
              <span style={{ padding: '0 8px', fontWeight: 600, color: 'var(--text-heading)' }}>
                {page} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="xs"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              >
                Sonraki
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Öğrenci Ekle / Düzenle Modalı */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingStudent ? 'Öğrenci Bilgilerini Güncelle' : 'Yeni Öğrenci Kaydı'}
        subtitle="Öğrenci kimlik ve bölüm bilgilerini eksiksiz doldurunuz."
        size="md"
      >
        <form onSubmit={handleFormSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Ad"
              required
              value={formData.ad}
              onChange={(e) => setFormData({ ...formData, ad: e.target.value })}
              error={formErrors.ad}
              placeholder="Örn: Ahmet"
            />
            <Input
              label="Soyad"
              required
              value={formData.soyad}
              onChange={(e) => setFormData({ ...formData, soyad: e.target.value })}
              error={formErrors.soyad}
              placeholder="Örn: Yılmaz"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Öğrenci Numarası"
              required
              value={formData.ogrenciNo}
              onChange={(e) => setFormData({ ...formData, ogrenciNo: e.target.value })}
              error={formErrors.ogrenciNo}
              placeholder="Örn: 2025101001"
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="E-Posta Adresi"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              error={formErrors.email}
              placeholder="ogrenci@ogr.duzce.edu.tr"
            />
            <Input
              label="Telefon Numarası"
              value={formData.telefon}
              onChange={(e) => setFormData({ ...formData, telefon: e.target.value })}
              placeholder="05XX XXX XX XX"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} disabled={formLoading}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingStudent ? 'Değişiklikleri Kaydet' : 'Öğrenciyi Ekle'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Öğrenci Detay Modalı */}
      <Modal
        isOpen={Boolean(detailStudent)}
        onClose={() => setDetailStudent(null)}
        title="Öğrenci Bilgi Kartı & Not Dökümü"
        subtitle={detailStudent ? `${detailStudent.ogrenciNo} - ${detailStudent.ad} ${detailStudent.soyad}` : ''}
        size="lg"
      >
        {detailLoading ? (
          <Loading message="Öğrenci notları ve transkript verisi yükleniyor..." />
        ) : (
          <div>
            {/* Öğrenci Kimlik Kartı */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '20px' }}>
              <div className="card" style={{ padding: '14px', borderLeft: '3px solid var(--brand)' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Öğrenci No</div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-heading)', marginTop: '2px' }}>
                  {detailStudent?.ogrenciNo}
                </div>
              </div>
              <div className="card" style={{ padding: '14px', borderLeft: '3px solid #0F766E' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Bölüm & Fakülte</div>
                <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-heading)', marginTop: '2px' }}>
                  {detailStudent?.bolumAdi}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{detailStudent?.fakulteAdi}</div>
              </div>
              <div className="card" style={{ padding: '14px', borderLeft: '3px solid #059669' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Genel Not Ortalaması (GANO)</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#059669', marginTop: '2px' }}>
                  {studentGrades?.ozet?.gano != null ? Number(studentGrades.ozet.gano).toFixed(2) : '0.00'}
                </div>
              </div>
            </div>

            {/* Aldığı Dersler Tablosu */}
            <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '8px' }}>
              Alınan Dersler ve Sınav Notları
            </h4>
            {studentGrades?.dersler && studentGrades.dersler.length > 0 ? (
              <div className="table-container" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Ders Kodu</th>
                      <th>Ders Adı</th>
                      <th>Kredi</th>
                      <th>Vize (%40)</th>
                      <th>Final (%60)</th>
                      <th>Harf Notu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentGrades.dersler.map((d, idx) => (
                      <tr key={idx}>
                        <td><strong>{d.dersKodu}</strong></td>
                        <td>{d.dersAdi}</td>
                        <td>{d.kredi}</td>
                        <td>{d.vizeNotu ?? '-'}</td>
                        <td>{d.finalNotu ?? '-'}</td>
                        <td>
                          <span className={`badge ${d.harfNotu === 'AA' || d.harfNotu === 'BA' ? 'badge-success' : d.harfNotu === 'FF' ? 'badge-danger' : 'badge-info'}`}>
                            {d.harfNotu || 'Girilmedi'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', fontStyle: 'italic', padding: '12px 0' }}>
                Bu öğrenciye ait kayıtlı ders notu bulunmamaktadır.
              </p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <Button variant="secondary" onClick={() => setDetailStudent(null)}>
                Kapat
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* CSV İçe Aktarma Modalı */}
      <Modal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        title="Toplu Öğrenci Yükleme (CSV)"
        subtitle="Öğrenci listesini noktalı virgül (;) veya virgül (,) ayrılmış CSV formatında yükleyin."
        size="md"
      >
        <form onSubmit={handleImportSubmit}>
          <div style={{
            border: '2px dashed var(--border-strong)',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            textAlign: 'center',
            backgroundColor: '#F8FAFC',
            marginBottom: '16px'
          }}>
            <Upload size={32} style={{ color: 'var(--brand)', margin: '0 auto 10px' }} />
            <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-heading)' }}>
              CSV Dosyasını Seçin
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Sütun Başlıkları: <code>OgrenciNo;BolumID;Ad;Soyad;Email;Telefon</code>
            </p>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setImportFile(e.target.files[0] || null)}
              style={{ marginTop: '14px', fontSize: '13px' }}
            />
          </div>

          {importResult && (
            <div style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: (importResult.basariliSayisi ?? importResult.eklenenSayisi ?? 0) > 0 ? '#ECFDF5' : '#FEF2F2',
              border: `1px solid ${(importResult.basariliSayisi ?? importResult.eklenenSayisi ?? 0) > 0 ? '#A7F3D0' : '#FECACA'}`,
              marginBottom: '16px',
              fontSize: '13px'
            }}>
              <div style={{ fontWeight: 600, color: (importResult.basariliSayisi ?? importResult.eklenenSayisi ?? 0) > 0 ? '#065F46' : '#991B1B' }}>
                İçe Aktarma Özeti:
              </div>
              <div style={{ marginTop: '4px' }}>
                Toplam: <strong>{importResult.toplamSatir}</strong> | Başarılı: <strong>{importResult.basariliSayisi ?? importResult.eklenenSayisi ?? 0}</strong> | Hatalı: <strong>{importResult.hataliSayisi}</strong>
              </div>
              {importResult.hatalar && importResult.hatalar.length > 0 && (
                <ul style={{ marginTop: '8px', paddingLeft: '18px', color: '#991B1B', fontSize: '12px' }}>
                  {importResult.hatalar.slice(0, 5).map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                  {importResult.hatalar.length > 5 && <li>...ve {importResult.hatalar.length - 5} hata daha</li>}
                </ul>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px' }}>
            <Button
              variant="outline"
              size="xs"
              icon={<Download size={13} />}
              onClick={() => downloadFile('/ogrenci/csv-template', 'ornek_ogrenci_sablonu.csv')}
            >
              Örnek Şablonu İndir
            </Button>

            <div style={{ display: 'flex', gap: '10px' }}>
              <Button variant="secondary" onClick={() => setIsImportOpen(false)} disabled={importLoading}>
                Kapat
              </Button>
              <Button type="submit" variant="primary" loading={importLoading} disabled={!importFile}>
                Yükle ve Aktar
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Silme Onay Modalı */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Öğrenciyi Sil ve Arşivle"
        message="Bu öğrenciyi silmek istediğinizden emin misiniz? Veritabanı tetikleyicisi (trg_Ogrenci_InsteadOfDelete) devreye girerek öğrencinin tüm ders kayıtlarını ve bilgilerini 'SILINEN_KAYITLAR' tablosuna arşivleyecek ve ardından silecektir."
        confirmText="Evet, Sil ve Arşivle"
        loading={deleteLoading}
      />
    </div>
  );
};

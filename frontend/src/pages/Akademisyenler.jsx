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
  GraduationCap,
  Plus,
  Edit2,
  Trash2,
  Search,
  Mail,
  Building2,
  Filter,
  RefreshCw,
  Award
} from 'lucide-react';

const UNVAN_LIST = [
  'Prof. Dr.',
  'Doç. Dr.',
  'Dr. Öğr. Üyesi',
  'Öğr. Gör. Dr.',
  'Öğr. Gör.',
  'Arş. Gör. Dr.',
  'Arş. Gör.'
];

export const Akademisyenler = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [academics, setAcademics] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedBolum, setSelectedBolum] = useState('');
  const [selectedUnvan, setSelectedUnvan] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Form modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    bolumID: '',
    ad: '',
    soyad: '',
    unvan: 'Dr. Öğr. Üyesi',
    email: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // Silme modal
  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchAcademics = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedBolum) params.bolumId = Number(selectedBolum);
      const res = await api.get('/akademisyen', { params });
      setAcademics(res.data || []);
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
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    fetchAcademics();
  }, [selectedBolum]);

  // Client-side filtreleme (arama & unvan)
  const filteredAcademics = useMemo(() => {
    return academics.filter((item) => {
      const matchSearch =
        !search.trim() ||
        `${item.ad} ${item.soyad} ${item.email || ''}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchUnvan = !selectedUnvan || item.unvan === selectedUnvan;

      return matchSearch && matchUnvan;
    });
  }, [academics, search, selectedUnvan]);

  const validateForm = () => {
    const errs = {};
    if (!formData.ad.trim()) errs.ad = 'Ad alanı zorunludur.';
    if (!formData.soyad.trim()) errs.soyad = 'Soyad alanı zorunludur.';
    if (!formData.bolumID) errs.bolumID = 'Bölüm seçimi zorunludur.';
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
        bolumID: Number(formData.bolumID),
        ad: formData.ad.trim(),
        soyad: formData.soyad.trim(),
        unvan: formData.unvan,
        email: formData.email.trim()
      };

      if (editingItem) {
        await api.put(`/akademisyen/${editingItem.akademisyenId || editingItem.akademisyenID}`, payload);
        showToast('Akademisyen bilgileri güncellendi.', 'success');
      } else {
        await api.post('/akademisyen', payload);
        showToast('Yeni akademisyen başarıyla eklendi.', 'success');
      }

      setIsFormOpen(false);
      setEditingItem(null);
      fetchAcademics();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      bolumID: departments[0]?.bolumId || departments[0]?.bolumID || '',
      ad: '',
      soyad: '',
      unvan: 'Dr. Öğr. Üyesi',
      email: ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      bolumID: item.bolumId || item.bolumID || '',
      ad: item.ad || '',
      soyad: item.soyad || '',
      unvan: item.unvan || 'Dr. Öğr. Üyesi',
      email: item.email || ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/akademisyen/${deleteId}`);
      showToast('Akademisyen başarıyla silindi.', 'success');
      setDeleteId(null);
      fetchAcademics();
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
            <GraduationCap size={22} style={{ color: 'var(--brand)' }} />
            <span>Akademisyen Yönetimi</span>
          </h1>
          <p className="page-description">
            Bölüm öğretim üyeleri, unvanları ve iletişim bilgileri yönetimi.
          </p>
        </div>

        <div className="page-actions">
          {hasPermission('AKADEMISYEN', 'Ekleme') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={openAddModal}>
              Yeni Akademisyen Ekle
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
              placeholder="İsim, soyisim veya e-posta ara..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '200px' }}>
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '180px' }}>
            <select
              value={selectedUnvan}
              onChange={(e) => setSelectedUnvan(e.target.value)}
              style={{ width: '100%', height: '36px' }}
            >
              <option value="">Tüm Unvanlar</option>
              {UNVAN_LIST.map((u) => (
                <option key={u} value={u}>{u}</option>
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
              setSelectedUnvan('');
              fetchAcademics();
            }}
          >
            Yenile
          </Button>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{filteredAcademics.length}</strong> öğretim elemanı
          </div>
        </div>
      </Card>

      {/* Tablo */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Unvan & Ad Soyad</th>
              <th>Bölüm</th>
              <th>Fakülte</th>
              <th>E-Posta</th>
              <th style={{ textAlign: 'right' }}>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td colSpan={5}>
                    <div style={{ height: '20px', backgroundColor: '#E2E8F0', borderRadius: '4px', animation: 'pulse 1.5s infinite ease-in-out' }} />
                  </td>
                </tr>
              ))
            ) : filteredAcademics.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    title="Akademisyen Bulunamadı"
                    message="Kriterlere uygun öğretim elemanı kaydı bulunamadı."
                    action={
                      hasPermission('AKADEMISYEN', 'Ekleme') && (
                        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={openAddModal}>
                          Akademisyen Ekle
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              filteredAcademics.map((item) => (
                <tr key={item.akademisyenId || item.akademisyenID}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        backgroundColor: '#EFF6FF',
                        color: 'var(--brand)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 600,
                        fontSize: '12px'
                      }}>
                        {item.ad?.charAt(0)}{item.soyad?.charAt(0)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                          <span style={{ color: 'var(--brand)', marginRight: '4px' }}>{item.unvan}</span>
                          {item.ad} {item.soyad}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td><strong>{item.bolumAdi}</strong></td>
                  <td style={{ color: 'var(--text-muted)' }}>{item.fakulteAdi}</td>
                  <td>
                    {item.email ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', color: 'var(--text-muted)' }}>
                        <Mail size={13} /> {item.email}
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      {hasPermission('AKADEMISYEN', 'Guncelleme') && (
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="btn btn-ghost btn-xs"
                          style={{ color: '#0F766E' }}
                          title="Düzenle"
                        >
                          <Edit2 size={15} />
                        </button>
                      )}
                      {hasPermission('AKADEMISYEN', 'Silme') && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(item.akademisyenId || item.akademisyenID)}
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
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Ekle / Düzenle Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Akademisyen Bilgilerini Güncelle' : 'Yeni Akademisyen Kaydı'}
        subtitle="Öğretim elemanı akademik unvan ve bölüm bilgilerini giriniz."
        size="md"
      >
        <form onSubmit={handleFormSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
            <Select
              label="Unvan"
              required
              value={formData.unvan}
              onChange={(e) => setFormData({ ...formData, unvan: e.target.value })}
            >
              {UNVAN_LIST.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </Select>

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
              label="Ad"
              required
              value={formData.ad}
              onChange={(e) => setFormData({ ...formData, ad: e.target.value })}
              error={formErrors.ad}
              placeholder="Örn: Ayşe"
            />
            <Input
              label="Soyad"
              required
              value={formData.soyad}
              onChange={(e) => setFormData({ ...formData, soyad: e.target.value })}
              error={formErrors.soyad}
              placeholder="Örn: Demir"
            />
          </div>

          <Input
            label="Kurumsal E-Posta"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            error={formErrors.email}
            placeholder="akademisyen@duzce.edu.tr"
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} disabled={formLoading}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingItem ? 'Değişiklikleri Kaydet' : 'Akademisyeni Ekle'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Silme Onay Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Akademisyeni Sil"
        message="Bu öğretim elemanını silmek istediğinizden emin misiniz? Sorumlu olduğu derslerin öğretim elemanı bilgisi boşa çıkacaktır."
        confirmText="Evet, Sil"
        loading={deleteLoading}
      />
    </div>
  );
};

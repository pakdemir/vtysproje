import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { Input, Select, SearchInput } from '../components/common/FormControls';
import { Card } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import { GitFork, Plus, Edit2, Trash2, Filter, RefreshCw, Building2 } from 'lucide-react';

export const Bolumler = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [departments, setDepartments] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [selectedFakulte, setSelectedFakulte] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({ fakulteID: '', bolumAdi: '' });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const params = selectedFakulte ? { fakulteId: Number(selectedFakulte) } : {};
      const res = await api.get('/bolum', { params });
      setDepartments(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchFaculties = async () => {
    try {
      const res = await api.get('/fakulte');
      setFaculties(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchFaculties();
  }, []);

  useEffect(() => {
    fetchDepartments();
  }, [selectedFakulte]);

  const filteredDepartments = useMemo(() => {
    return departments.filter((d) =>
      !search.trim() ||
      `${d.bolumAdi} ${d.fakulteAdi || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [departments, search]);

  const validateForm = () => {
    const errs = {};
    if (!formData.fakulteID) errs.fakulteID = 'Fakülte seçimi zorunludur.';
    if (!formData.bolumAdi.trim()) errs.bolumAdi = 'Bölüm adı zorunludur.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      fakulteID: faculties[0]?.fakulteId || faculties[0]?.fakulteID || '',
      bolumAdi: ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormData({
      fakulteID: item.fakulteId || item.fakulteID || '',
      bolumAdi: item.bolumAdi || ''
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
        fakulteID: Number(formData.fakulteID),
        bolumAdi: formData.bolumAdi.trim()
      };

      const id = editingItem?.bolumId || editingItem?.bolumID;
      if (editingItem) {
        await api.put(`/bolum/${id}`, payload);
        showToast('Bölüm bilgisi güncellendi.', 'success');
      } else {
        await api.post('/bolum', payload);
        showToast('Yeni bölüm başarıyla eklendi.', 'success');
      }

      setIsFormOpen(false);
      fetchDepartments();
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
      await api.delete(`/bolum/${deleteId}`);
      showToast('Bölüm başarıyla silindi.', 'success');
      setDeleteId(null);
      fetchDepartments();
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
            <GitFork size={22} style={{ color: 'var(--brand)' }} />
            <span>Bölüm Yönetimi</span>
          </h1>
          <p className="page-description">
            Fakültelere bağlı lisans ve lisansüstü akademik programlar.
          </p>
        </div>

        <div className="page-actions">
          {hasPermission('BOLUM', 'Ekleme') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={handleOpenCreate}>
              Yeni Bölüm Ekle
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
              placeholder="Bölüm veya fakülte ara..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '220px' }}>
            <Filter size={15} color="var(--text-muted)" />
            <select
              value={selectedFakulte}
              onChange={(e) => setSelectedFakulte(e.target.value)}
              style={{ width: '100%', height: '36px' }}
            >
              <option value="">Tüm Fakülteler ({faculties.length})</option>
              {faculties.map((f) => (
                <option key={f.fakulteId || f.fakulteID} value={f.fakulteId || f.fakulteID}>
                  {f.fakulteAdi}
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
              setSelectedFakulte('');
              fetchDepartments();
            }}
          >
            Yenile
          </Button>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{filteredDepartments.length}</strong> bölüm
          </div>
        </div>
      </Card>

      {/* Tablo */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Bölüm Adı</th>
              <th>Bağlı Olduğu Fakülte</th>
              <th style={{ textAlign: 'right' }}>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td colSpan={3}>
                    <div style={{ height: '20px', backgroundColor: '#E2E8F0', borderRadius: '4px', animation: 'pulse 1.5s infinite ease-in-out' }} />
                  </td>
                </tr>
              ))
            ) : filteredDepartments.length === 0 ? (
              <tr>
                <td colSpan={3}>
                  <EmptyState
                    title="Bölüm Bulunamadı"
                    message="Kriterlere uyan bölüm kaydı bulunamadı."
                    action={
                      hasPermission('BOLUM', 'Ekleme') && (
                        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleOpenCreate}>
                          Bölüm Ekle
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              filteredDepartments.map((item) => {
                const bid = item.bolumId || item.bolumID;
                return (
                  <tr key={bid}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <GitFork size={16} color="var(--brand)" />
                        <strong>{item.bolumAdi}</strong>
                      </div>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
                        <Building2 size={14} />
                        {item.fakulteAdi}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        {hasPermission('BOLUM', 'Guncelleme') && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="btn btn-ghost btn-xs"
                            style={{ color: '#0F766E' }}
                            title="Düzenle"
                          >
                            <Edit2 size={15} />
                          </button>
                        )}
                        {hasPermission('BOLUM', 'Silme') && (
                          <button
                            type="button"
                            onClick={() => setDeleteId(bid)}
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
        title={editingItem ? 'Bölüm Bilgilerini Güncelle' : 'Yeni Bölüm Ekle'}
        subtitle="Fakülteye bağlı akademik bölümü tanımlayınız."
        size="sm"
      >
        <form onSubmit={handleFormSubmit}>
          <Select
            label="Bağlı Olduğu Fakülte"
            required
            value={formData.fakulteID}
            onChange={(e) => setFormData({ ...formData, fakulteID: e.target.value })}
            error={formErrors.fakulteID}
          >
            <option value="">Fakülte Seçiniz...</option>
            {faculties.map((f) => (
              <option key={f.fakulteId || f.fakulteID} value={f.fakulteId || f.fakulteID}>
                {f.fakulteAdi}
              </option>
            ))}
          </Select>

          <Input
            label="Bölüm Adı"
            required
            value={formData.bolumAdi}
            onChange={(e) => setFormData({ ...formData, bolumAdi: e.target.value })}
            error={formErrors.bolumAdi}
            placeholder="Örn: Bilgisayar Mühendisliği"
            autoFocus
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} disabled={formLoading}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingItem ? 'Kaydet' : 'Ekle'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Silme Onay Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Bölümü Sil"
        message="Bu bölümü silmek istediğinizden emin misiniz? Bölüme bağlı dersler, akademisyenler ve öğrenci kayıtları etkilenebilir."
        confirmText="Evet, Sil"
        loading={deleteLoading}
      />
    </div>
  );
};

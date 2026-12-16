import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { Input, SearchInput } from '../components/common/FormControls';
import { Card, CardHeader, CardBody } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import { Building2, Plus, Edit2, Trash2, Search, GitFork, RefreshCw } from 'lucide-react';

export const Fakulteler = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [faculties, setFaculties] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [fakulteAdi, setFakulteAdi] = useState('');
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [facRes, depRes] = await Promise.all([
        api.get('/fakulte'),
        api.get('/bolum')
      ]);
      setFaculties(facRes.data || []);
      setDepartments(depRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFakulteAdi('');
    setFormError('');
    setIsFormOpen(true);
  };

  const handleOpenEdit = (f) => {
    setEditingItem(f);
    setFakulteAdi(f.fakulteAdi);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!fakulteAdi.trim()) {
      setFormError('Fakülte adı boş bırakılamaz.');
      return;
    }

    setFormLoading(true);
    try {
      const id = editingItem?.fakulteId || editingItem?.fakulteID;
      if (editingItem) {
        await api.put(`/fakulte/${id}`, { fakulteAdi: fakulteAdi.trim() });
        showToast('Fakülte adı başarıyla güncellendi.', 'success');
      } else {
        await api.post('/fakulte', { fakulteAdi: fakulteAdi.trim() });
        showToast('Yeni fakülte başarıyla eklendi.', 'success');
      }

      setIsFormOpen(false);
      fetchData();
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
      await api.delete(`/fakulte/${deleteId}`);
      showToast('Fakülte ve bağlı kayıtlar başarıyla silindi.', 'success');
      setDeleteId(null);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredFaculties = faculties.filter((f) =>
    f.fakulteAdi?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      {/* Sayfa Başlığı ve Aksiyonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <Building2 size={22} style={{ color: 'var(--brand)' }} />
            <span>Fakülte Yönetimi</span>
          </h1>
          <p className="page-description">
            Üniversite bünyesindeki fakülteler ve akademik birim yapılanması.
          </p>
        </div>

        <div className="page-actions">
          {hasPermission('FAKULTE', 'Ekleme') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={handleOpenCreate}>
              Yeni Fakülte Ekle
            </Button>
          )}
        </div>
      </div>

      {/* Arama ve Filtre */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '240px', maxWidth: '380px' }}>
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Fakülte adı ile ara..."
            />
          </div>

          <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchData}>
            Yenile
          </Button>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{filteredFaculties.length}</strong> fakülte
          </div>
        </div>
      </Card>

      {/* Fakülte Kartları Izgarası */}
      {loading ? (
        <Loading message="Fakülte bilgileri yükleniyor..." />
      ) : filteredFaculties.length === 0 ? (
        <EmptyState
          title="Fakülte Bulunamadı"
          message="Arama kriterinize uygun fakülte bulunamadı."
          action={
            hasPermission('FAKULTE', 'Ekleme') && (
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleOpenCreate}>
                Fakülte Ekle
              </Button>
            )
          }
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
          {filteredFaculties.map((f) => {
            const fid = f.fakulteId || f.fakulteID;
            const facDeps = departments.filter((d) => (d.fakulteId || d.fakulteID) === fid);

            return (
              <Card key={fid} style={{ display: 'flex', flexDirection: 'column' }}>
                <CardHeader
                  title={f.fakulteAdi}
                  icon={<Building2 size={20} />}
                  action={
                    <div style={{ display: 'inline-flex', gap: '4px' }}>
                      {hasPermission('FAKULTE', 'Guncelleme') && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(f)}
                          className="btn btn-ghost btn-xs"
                          style={{ color: '#0F766E' }}
                          title="Düzenle"
                        >
                          <Edit2 size={15} />
                        </button>
                      )}
                      {hasPermission('FAKULTE', 'Silme') && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(fid)}
                          className="btn btn-ghost btn-xs"
                          style={{ color: 'var(--danger)' }}
                          title="Sil"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  }
                />
                <CardBody style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Bağlı Bölüm Sayısı:</span>
                    <span className="badge badge-primary">{facDeps.length} Bölüm</span>
                  </div>

                  {facDeps.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {facDeps.map((d) => (
                        <span
                          key={d.bolumId || d.bolumID}
                          style={{
                            fontSize: '12px',
                            backgroundColor: '#F1F5F9',
                            color: 'var(--text-body)',
                            padding: '3px 8px',
                            borderRadius: 'var(--radius-xs)',
                            border: '1px solid #E2E8F0'
                          }}
                        >
                          {d.bolumAdi}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontStyle: 'italic' }}>
                      Bu fakülteye bağlı bölüm bulunmuyor.
                    </span>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* Ekle / Düzenle Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Fakülte Bilgisini Güncelle' : 'Yeni Fakülte Ekle'}
        subtitle="Üniversite bünyesindeki fakülte adını giriniz."
        size="sm"
      >
        <form onSubmit={handleFormSubmit}>
          <Input
            label="Fakülte Adı"
            required
            value={fakulteAdi}
            onChange={(e) => setFakulteAdi(e.target.value)}
            error={formError}
            placeholder="Örn: Mühendislik Fakültesi"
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
        title="Fakülteyi Sil"
        message="Bu fakülteyi silmek istediğinizden emin misiniz? Fakülteye bağlı bölümler ve dersler etkilenecektir."
        confirmText="Evet, Sil"
        loading={deleteLoading}
      />
    </div>
  );
};

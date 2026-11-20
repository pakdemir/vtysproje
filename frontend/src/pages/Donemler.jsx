import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { Input, Select } from '../components/common/FormControls';
import { Badge } from '../components/common/Badge';
import { Card, CardHeader, CardBody } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import { Calendar, Plus, Edit2, Trash2, CheckCircle2, Clock } from 'lucide-react';

export const Donemler = () => {
  const { hasPermission, isAdmin, refreshActiveDonem } = useAuth();
  const { showToast } = useToast();

  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    yil: 2025,
    yariyil: 1,
    baslangicTarihi: '',
    bitisTarihi: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchSemesters = async () => {
    setLoading(true);
    try {
      const res = await api.get('/donem');
      setSemesters(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSemesters();
  }, []);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      yil: 2025,
      yariyil: 1,
      baslangicTarihi: '2025-09-15',
      bitisTarihi: '2026-01-15'
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleOpenEdit = (d) => {
    setEditingItem(d);
    setFormData({
      yil: d.yil,
      yariyil: d.yariyil,
      baslangicTarihi: d.baslangicTarihi ? d.baslangicTarihi.slice(0, 10) : '',
      bitisTarihi: d.bitisTarihi ? d.bitisTarihi.slice(0, 10) : ''
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const validateForm = () => {
    const errs = {};
    if (!formData.yil) errs.yil = 'Yıl alanı zorunludur.';
    if (!formData.baslangicTarihi) errs.baslangicTarihi = 'Başlangıç tarihi zorunludur.';
    if (!formData.bitisTarihi) errs.bitisTarihi = 'Bitiş tarihi zorunludur.';
    if (formData.baslangicTarihi && formData.bitisTarihi && formData.baslangicTarihi >= formData.bitisTarihi) {
      errs.bitisTarihi = 'Bitiş tarihi başlangıç tarihinden sonra olmalıdır.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setFormLoading(true);
    try {
      const payload = {
        yil: Number(formData.yil),
        yariyil: Number(formData.yariyil),
        baslangicTarihi: formData.baslangicTarihi,
        bitisTarihi: formData.bitisTarihi
      };

      const id = editingItem?.donemId || editingItem?.donemID;
      if (editingItem) {
        await api.put(`/donem/${id}`, payload);
        showToast('Dönem bilgisi güncellendi.', 'success');
      } else {
        await api.post('/donem', payload);
        showToast('Yeni dönem başarıyla eklendi.', 'success');
      }

      setIsFormOpen(false);
      fetchSemesters();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleSetActive = async (id) => {
    try {
      await api.put(`/donem/${id}/aktif-yap`);
      showToast('Aktif dönem güncellendi.', 'success');
      await Promise.all([fetchSemesters(), refreshActiveDonem()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/donem/${deleteId}`);
      showToast('Dönem başarıyla silindi.', 'success');
      setDeleteId(null);
      await Promise.all([fetchSemesters(), refreshActiveDonem()]);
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
            <Calendar size={22} style={{ color: 'var(--brand)' }} />
            <span>Akademik Dönem Yönetimi</span>
          </h1>
          <p className="page-description">
            Eğitim-öğretim yarıyılları, başlangıç ve bitiş takvimleri.
          </p>
        </div>

        <div className="page-actions">
          {hasPermission('DONEM', 'Ekleme') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={handleOpenCreate}>
              Yeni Dönem Ekle
            </Button>
          )}
        </div>
      </div>

      {/* Dönem Kartları */}
      {loading ? (
        <Loading message="Dönem bilgileri yükleniyor..." />
      ) : semesters.length === 0 ? (
        <EmptyState
          title="Dönem Bulunamadı"
          message="Henüz sistemde tanımlı bir eğitim dönemi bulunmuyor."
          action={
            hasPermission('DONEM', 'Ekleme') && (
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleOpenCreate}>
                Dönem Ekle
              </Button>
            )
          }
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
          {semesters.map((d) => {
            const did = d.donemId || d.donemID;
            const isGuz = Number(d.yariyil) === 1;
            const yariyilAdi = isGuz ? 'Güz Yarıyılı' : Number(d.yariyil) === 2 ? 'Bahar Yarıyılı' : 'Yaz Okulu';
            const isActive = Boolean(d.aktif);

            return (
              <Card
                key={did}
                style={{
                  borderLeft: isActive ? '4px solid var(--brand)' : '1px solid var(--border)',
                  boxShadow: isActive ? 'var(--shadow-md)' : 'var(--shadow-xs)'
                }}
              >
                <CardHeader
                  title={`${d.yil}-${Number(d.yil) + 1} ${yariyilAdi}`}
                  icon={<Calendar size={20} />}
                  action={
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {isActive ? (
                        <Badge variant="success" dot>Aktif Dönem</Badge>
                      ) : isAdmin ? (
                        <button
                          type="button"
                          onClick={() => handleSetActive(did)}
                          className="btn btn-outline btn-xs"
                          title="Bu dönemi aktif yap"
                        >
                          <CheckCircle2 size={13} /> Aktif Yap
                        </button>
                      ) : null}
                      {hasPermission('DONEM', 'Guncelleme') && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(d)}
                          className="btn btn-ghost btn-xs"
                          style={{ color: '#0F766E' }}
                          title="Düzenle"
                        >
                          <Edit2 size={15} />
                        </button>
                      )}
                      {hasPermission('DONEM', 'Silme') && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(did)}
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
                <CardBody>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Akademik Yıl:</span>
                      <strong>{d.yil}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Yarıyıl:</span>
                      <strong>{yariyilAdi} ({d.yariyil}. Yarıyıl)</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Ders Başlangıcı:</span>
                      <strong>{d.baslangicTarihi ? new Date(d.baslangicTarihi).toLocaleDateString('tr-TR') : '-'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Ders Bitişi & Final:</span>
                      <strong>{d.bitisTarihi ? new Date(d.bitisTarihi).toLocaleDateString('tr-TR') : '-'}</strong>
                    </div>
                  </div>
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
        title={editingItem ? 'Dönem Bilgisini Güncelle' : 'Yeni Dönem Tanımla'}
        subtitle="Akademik yıl ve tarih sınırlarını belirleyiniz."
        size="sm"
      >
        <form onSubmit={handleFormSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Akademik Yıl"
              type="number"
              min="2020"
              max="2035"
              required
              value={formData.yil}
              onChange={(e) => setFormData({ ...formData, yil: e.target.value })}
              error={formErrors.yil}
            />

            <Select
              label="Yarıyıl"
              required
              value={formData.yariyil}
              onChange={(e) => setFormData({ ...formData, yariyil: e.target.value })}
            >
              <option value={1}>1. Yarıyıl (Güz)</option>
              <option value={2}>2. Yarıyıl (Bahar)</option>
              <option value={3}>3. Yarıyıl (Yaz)</option>
            </Select>
          </div>

          <Input
            label="Başlangıç Tarihi"
            type="date"
            required
            value={formData.baslangicTarihi}
            onChange={(e) => setFormData({ ...formData, baslangicTarihi: e.target.value })}
            error={formErrors.baslangicTarihi}
          />

          <Input
            label="Bitiş Tarihi"
            type="date"
            required
            value={formData.bitisTarihi}
            onChange={(e) => setFormData({ ...formData, bitisTarihi: e.target.value })}
            error={formErrors.bitisTarihi}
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
        title="Dönemi Sil"
        message="Bu eğitim dönemini silmek istediğinizden emin misiniz? Bu döneme bağlı ders kayıtları ve programlar silinebilir."
        confirmText="Evet, Sil"
        loading={deleteLoading}
      />
    </div>
  );
};

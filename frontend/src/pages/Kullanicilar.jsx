import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { Input, Select } from '../components/common/FormControls';
import { Badge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import {
  ShieldCheck,
  Plus,
  Edit2,
  Trash2,
  Power,
  Check,
  X,
  User,
  Key,
  Lock,
  RefreshCw,
  Sliders
} from 'lucide-react';

const TABLES = [
  'FAKULTE',
  'BOLUM',
  'AKADEMISYEN',
  'OGRENCI',
  'DERS',
  'DONEM',
  'DERS_PROGRAMI',
  'DERS_KAYIT',
  'SILINEN_KAYITLAR'
];

export const Kullanicilar = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    kullaniciAdi: '',
    sifre: '',
    rol: 'Kullanici',
    aktif: true,
    yetkiler: []
  });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/kullanici');
      setUsers(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenCreate = () => {
    setEditingUser(null);
    const initialYetkiler = TABLES.map((t) => ({
      tabloAdi: t,
      okuma: true,
      ekleme: false,
      guncelleme: false,
      silme: false
    }));

    setFormData({
      kullaniciAdi: '',
      sifre: '',
      rol: 'Kullanici',
      aktif: true,
      yetkiler: initialYetkiler
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleOpenEdit = (u) => {
    setEditingUser(u);

    const userYetkiler = TABLES.map((t) => {
      const existing = u.yetkiler?.find((y) => y.tabloAdi.toUpperCase() === t);
      return {
        tabloAdi: t,
        okuma: existing ? existing.okuma : true,
        ekleme: existing ? existing.ekleme : false,
        guncelleme: existing ? existing.guncelleme : false,
        silme: existing ? existing.silme : false
      };
    });

    setFormData({
      kullaniciAdi: u.kullaniciAdi,
      sifre: '',
      rol: u.rol,
      aktif: u.aktif,
      yetkiler: userYetkiler
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handlePermissionChange = (tabloAdi, field) => {
    setFormData((prev) => ({
      ...prev,
      yetkiler: prev.yetkiler.map((y) =>
        y.tabloAdi === tabloAdi ? { ...y, [field]: !y[field] } : y
      )
    }));
  };

  const validateForm = () => {
    const errs = {};
    if (!formData.kullaniciAdi.trim()) errs.kullaniciAdi = 'Kullanıcı adı zorunludur.';
    if (!editingUser && !formData.sifre) errs.sifre = 'Şifre alanı zorunludur.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setFormLoading(true);
    try {
      if (editingUser) {
        await api.put(`/kullanici/${editingUser.kullaniciID || editingUser.kullaniciId}`, formData);
        showToast('Kullanıcı ve modül yetkileri güncellendi.', 'success');
      } else {
        await api.post('/kullanici', formData);
        showToast('Yeni kullanıcı ve yetkileri başarıyla oluşturuldu.', 'success');
      }
      setIsFormOpen(false);
      fetchUsers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggleAktif = async (id) => {
    try {
      const res = await api.put(`/kullanici/${id}/toggle-aktif`);
      showToast(res.data.mesaj, 'success');
      fetchUsers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/kullanici/${deleteId}`);
      showToast('Kullanıcı hesabı başarıyla silindi.', 'success');
      setDeleteId(null);
      fetchUsers();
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
            <ShieldCheck size={22} style={{ color: 'var(--brand)' }} />
            <span>Kullanıcı ve Rol Yönetimi</span>
          </h1>
          <p className="page-description">
            Sistem hesapları, parola belirleme ve modül bazlı granüler CRUD yetki matrisi.
          </p>
        </div>

        <div className="page-actions">
          <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={handleOpenCreate}>
            Yeni Kullanıcı Ekle
          </Button>
        </div>
      </div>

      {/* Tablo */}
      {loading ? (
        <Loading message="Kullanıcı hesapları ve yetki matrisi yükleniyor..." />
      ) : users.length === 0 ? (
        <EmptyState
          title="Kayıtlı Kullanıcı Yok"
          message="Sistemde henüz kullanıcı hesabı bulunmuyor."
          action={
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleOpenCreate}>
              Kullanıcı Ekle
            </Button>
          }
        />
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Kullanıcı Adı</th>
                <th>Rol</th>
                <th>Hesap Durumu</th>
                <th>Modül Yetkileri Özeti</th>
                <th style={{ textAlign: 'right' }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const uid = u.kullaniciID || u.kullaniciId;
                const isAdminRole = u.rol === 'Admin';
                const writePermCount = u.yetkiler?.filter((y) => y.ekleme || y.guncelleme || y.silme).length || 0;

                return (
                  <tr key={uid}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '50%',
                          backgroundColor: isAdminRole ? '#FEE2E2' : '#EFF6FF',
                          color: isAdminRole ? 'var(--danger)' : 'var(--brand)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '12px'
                        }}>
                          {u.kullaniciAdi?.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <strong>{u.kullaniciAdi}</strong>
                          {u.kullaniciAdi === currentUser?.kullaniciAdi && (
                            <span style={{ fontSize: '11px', color: 'var(--brand)', marginLeft: '6px', fontWeight: 600 }}>
                              (Mevcut Oturum)
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge variant={isAdminRole ? 'danger' : 'neutral'}>
                        {u.rol}
                      </Badge>
                    </td>
                    <td>
                      <span className={`badge ${u.aktif ? 'badge-success' : 'badge-danger'}`}>
                        {u.aktif ? 'Aktif' : 'Pasif'}
                      </span>
                    </td>
                    <td>
                      {isAdminRole ? (
                        <span style={{ fontSize: '12.5px', color: 'var(--success)', fontWeight: 600 }}>
                          Tam Yetkili (Tüm Modüller)
                        </span>
                      ) : (
                        <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                          {writePermCount} yazma yetkili modül
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleAktif(uid)}
                          className="btn btn-ghost btn-xs"
                          title={u.aktif ? 'Hesabı Pasifleştir' : 'Hesabı Aktifleştir'}
                          style={{ color: u.aktif ? 'var(--warning)' : 'var(--success)' }}
                        >
                          <Power size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(u)}
                          className="btn btn-ghost btn-xs"
                          style={{ color: '#0F766E' }}
                          title="Yetkileri Düzenle"
                        >
                          <Edit2 size={15} />
                        </button>

                        {u.kullaniciAdi !== 'admin' && uid !== currentUser?.kullaniciID && (
                          <button
                            type="button"
                            onClick={() => setDeleteId(uid)}
                            className="btn btn-ghost btn-xs"
                            style={{ color: 'var(--danger)' }}
                            title="Hesabı Sil"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Kullanıcı Ekleme / Düzenleme & Yetki Matrisi Modalı */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingUser ? `Kullanıcı Düzenle: ${editingUser.kullaniciAdi}` : 'Yeni Kullanıcı Oluştur'}
        subtitle="Kullanıcı kimliği ve modül bazlı yetki matrisini belirleyiniz."
        size="lg"
      >
        <form onSubmit={handleFormSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Kullanıcı Adı"
              required
              value={formData.kullaniciAdi}
              onChange={(e) => setFormData({ ...formData, kullaniciAdi: e.target.value })}
              error={formErrors.kullaniciAdi}
              disabled={Boolean(editingUser)}
              placeholder="Örn: mudur, memur1"
            />

            <Input
              label={editingUser ? 'Yeni Şifre (Boş bırakılırsa değişmez)' : 'Şifre'}
              type="password"
              required={!editingUser}
              value={formData.sifre}
              onChange={(e) => setFormData({ ...formData, sifre: e.target.value })}
              error={formErrors.sifre}
              placeholder={editingUser ? 'Değişmeyecekse boş bırakın' : '••••••••'}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
            <Select
              label="Rol"
              required
              value={formData.rol}
              onChange={(e) => setFormData({ ...formData, rol: e.target.value })}
            >
              <option value="Kullanici">Kullanıcı (Kısıtlı / Matris Yetkili)</option>
              <option value="Admin">Admin (Tam Yetkili)</option>
            </Select>

            <Select
              label="Hesap Durumu"
              value={formData.aktif ? '1' : '0'}
              onChange={(e) => setFormData({ ...formData, aktif: e.target.value === '1' })}
            >
              <option value="1">Aktif</option>
              <option value="0">Pasif (Giriş Yapamaz)</option>
            </Select>
          </div>

          {/* TABLO BAZLI YETKİ MATRİSİ */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <Sliders size={16} color="var(--brand)" />
              <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)' }}>
                Modül Bazlı Yetki Matrisi (KULLANICI_YETKI)
              </h4>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Rol "Admin" olduğunda bu yetkiler tam kabul edilir. "Kullanıcı" rolünde ise işaretli izinler geçerli olur.
            </p>

            <div className="table-container" style={{ maxHeight: '240px', overflowY: 'auto' }}>
              <table className="table" style={{ fontSize: '12.5px' }}>
                <thead>
                  <tr>
                    <th>Modül Adı</th>
                    <th style={{ textAlign: 'center' }}>Okuma</th>
                    <th style={{ textAlign: 'center' }}>Ekleme</th>
                    <th style={{ textAlign: 'center' }}>Güncelleme</th>
                    <th style={{ textAlign: 'center' }}>Silme</th>
                  </tr>
                </thead>
                <tbody>
                  {formData.yetkiler.map((y) => (
                    <tr key={y.tabloAdi}>
                      <td><strong>{y.tabloAdi}</strong></td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={y.okuma}
                          onChange={() => handlePermissionChange(y.tabloAdi, 'okuma')}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={y.ekleme}
                          onChange={() => handlePermissionChange(y.tabloAdi, 'ekleme')}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={y.guncelleme}
                          onChange={() => handlePermissionChange(y.tabloAdi, 'guncelleme')}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={y.silme}
                          onChange={() => handlePermissionChange(y.tabloAdi, 'silme')}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px' }}>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} disabled={formLoading}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingUser ? 'Güncelle' : 'Kaydet'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Silme Onay Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Kullanıcıyı Sil"
        message="Bu kullanıcıyı silmek istediğinize emin misiniz? Kullanıcının tüm yetki tanımlamaları da kalıcı olarak silinecektir."
        confirmText="Evet, Sil"
        loading={deleteLoading}
      />
    </div>
  );
};

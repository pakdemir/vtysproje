import React, { useState, useEffect, useMemo } from 'react';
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
  Clock,
  Plus,
  Edit2,
  Trash2,
  Calendar,
  Grid,
  List,
  Filter,
  RefreshCw,
  Building,
  GraduationCap
} from 'lucide-react';

const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DEFAULT_TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00'
];
const FORM_TIME_OPTIONS = [
  '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'
];

export const DersProgrami = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [schedules, setSchedules] = useState([]);
  const [academics, setAcademics] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [selectedDonem, setSelectedDonem] = useState('');
  const [activeView, setActiveView] = useState('matrix'); // 'matrix' | 'list'
  const [loading, setLoading] = useState(true);

  // Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    derslik: '',
    akademisyenID: '',
    donemID: '',
    gun: 'Pazartesi',
    saat: '09:00'
  });
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // Silme modal
  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchSchedules = async () => {
    setLoading(true);
    try {
      const params = selectedDonem ? { donemId: Number(selectedDonem) } : {};
      const res = await api.get('/dersprogrami', { params });
      setSchedules(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchDependencies = async () => {
    try {
      const [aRes, sRes] = await Promise.all([
        api.get('/akademisyen'),
        api.get('/donem')
      ]);
      setAcademics(aRes.data || []);
      setSemesters(sRes.data || []);
      if (sRes.data && sRes.data.length > 0) {
        setSelectedDonem(sRes.data[0].donemId || sRes.data[0].donemID);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDependencies();
  }, []);

  useEffect(() => {
    fetchSchedules();
  }, [selectedDonem]);

  const validateForm = () => {
    const errs = {};
    if (!formData.derslik.trim()) errs.derslik = 'Derslik bilgisi zorunludur.';
    if (!formData.akademisyenID) errs.akademisyenID = 'Öğretim elemanı seçilmelidir.';
    if (!formData.donemID) errs.donemID = 'Dönem seçilmelidir.';
    if (!formData.saat) errs.saat = 'Ders saati zorunludur.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      derslik: '',
      akademisyenID: academics[0]?.akademisyenId || academics[0]?.akademisyenID || '',
      donemID: selectedDonem || semesters[0]?.donemId || semesters[0]?.donemID || '',
      gun: 'Pazartesi',
      saat: '09:00'
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormData({
      derslik: item.derslik || '',
      akademisyenID: item.akademisyenId || item.akademisyenID || '',
      donemID: item.donemId || item.donemID || '',
      gun: item.gun || 'Pazartesi',
      saat: item.saat ? item.saat.slice(0, 5) : '09:30'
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
        derslik: formData.derslik.trim(),
        akademisyenID: Number(formData.akademisyenID),
        donemID: Number(formData.donemID),
        gun: formData.gun,
        saat: formData.saat.length === 5 ? `${formData.saat}:00` : formData.saat
      };

      const id = editingItem?.programId || editingItem?.programID;
      if (editingItem) {
        await api.put(`/dersprogrami/${id}`, payload);
        showToast('Ders programı başarıyla güncellendi.', 'success');
      } else {
        await api.post('/dersprogrami', payload);
        showToast('Yeni program kaydı eklendi.', 'success');
      }

      setIsFormOpen(false);
      fetchSchedules();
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
      await api.delete(`/dersprogrami/${deleteId}`);
      showToast('Program kaydı başarıyla silindi.', 'success');
      setDeleteId(null);
      fetchSchedules();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Matris görünümü için dinamik saat satırları ve eşleştirme haritası: `${gun}_${saatPrefix}`
  const matrixTimeSlots = useMemo(() => {
    const slotSet = new Set(DEFAULT_TIME_SLOTS);
    schedules.forEach((item) => {
      if (item.saat) slotSet.add(item.saat.slice(0, 5));
    });
    return Array.from(slotSet).sort();
  }, [schedules]);

  const scheduleMatrixMap = useMemo(() => {
    const map = {};
    schedules.forEach((item) => {
      const saatPrefix = item.saat ? item.saat.slice(0, 5) : '';
      const key = `${item.gun}_${saatPrefix}`;
      if (!map[key]) map[key] = [];
      map[key].push(item);
    });
    return map;
  }, [schedules]);

  return (
    <div>
      {/* Sayfa Başlığı ve Aksiyonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <Clock size={22} style={{ color: 'var(--brand)' }} />
            <span>Haftalık Ders Programı</span>
          </h1>
          <p className="page-description">
            Öğretim elemanı, derslik ve saat bazında haftalık ders çizelgesi.
          </p>
        </div>

        <div className="page-actions">
          {/* Görünüm Değiştirici */}
          <div style={{ display: 'flex', backgroundColor: '#E2E8F0', padding: '2px', borderRadius: 'var(--radius-md)' }}>
            <button
              type="button"
              className={`btn btn-xs ${activeView === 'matrix' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 'var(--radius-sm)' }}
              onClick={() => setActiveView('matrix')}
            >
              <Grid size={13} /> Matris Takvim
            </button>
            <button
              type="button"
              className={`btn btn-xs ${activeView === 'list' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 'var(--radius-sm)' }}
              onClick={() => setActiveView('list')}
            >
              <List size={13} /> Liste Görünümü
            </button>
          </div>

          {hasPermission('DERS_PROGRAMI', 'Ekleme') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={handleOpenCreate}>
              Yeni Program Ekle
            </Button>
          )}
        </div>
      </div>

      {/* Filtre Çubuğu */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={15} color="var(--text-muted)" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>Dönem Seçimi:</span>
          </div>

          <div style={{ minWidth: '220px' }}>
            <select
              value={selectedDonem}
              onChange={(e) => setSelectedDonem(e.target.value)}
              style={{ width: '100%', height: '36px' }}
            >
              <option value="">Tüm Dönemler</option>
              {semesters.map((s) => (
                <option key={s.donemId || s.donemID} value={s.donemId || s.donemID}>
                  {s.yil} - {Number(s.yariyil) === 1 ? 'Güz' : Number(s.yariyil) === 2 ? 'Bahar' : 'Yaz'} Yarıyılı
                </option>
              ))}
            </select>
          </div>

          <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchSchedules}>
            Yenile
          </Button>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{schedules.length}</strong> ders saati çizelgelendi
          </div>
        </div>
      </Card>

      {/* İçerik: Matris Takvim veya Liste */}
      {loading ? (
        <Loading message="Haftalık ders programı hazırlanıyor..." />
      ) : schedules.length === 0 ? (
        <EmptyState
          title="Program Kaydı Bulunamadı"
          message="Seçilen dönem için henüz ders programı tanımlanmamış."
          action={
            hasPermission('DERS_PROGRAMI', 'Ekleme') && (
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleOpenCreate}>
                Program Ekle
              </Button>
            )
          }
        />
      ) : activeView === 'matrix' ? (
        /* ================== MATRİS TAKVİM GÖRÜNÜMÜ ================== */
        <div className="timetable-container">
          <div className="timetable-grid">
            {/* Sol Üst Köşe */}
            <div className="timetable-header" style={{ borderRight: '1px solid var(--border)' }}>
              Saat
            </div>

            {/* Gün Başlıkları */}
            {DAYS.map((day) => (
              <div key={day} className="timetable-header">
                {day}
              </div>
            ))}

            {/* Saat Satırları */}
            {matrixTimeSlots.map((timeSlot) => (
              <React.Fragment key={timeSlot}>
                {/* Saat Sütunu */}
                <div className="timetable-time">
                  {timeSlot}
                </div>

                {/* Gün Hücreleri */}
                {DAYS.map((day) => {
                  const items = scheduleMatrixMap[`${day}_${timeSlot}`] || [];
                  return (
                    <div key={`${day}_${timeSlot}`} className="timetable-cell">
                      {items.map((item) => {
                        const pid = item.programId || item.programID;
                        return (
                          <div key={pid} className="timetable-card">
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '3px' }}>
                              <span style={{ fontWeight: 700, color: 'var(--brand)' }}>
                                {item.dersKodu ? `${item.dersKodu} • ` : ''}{item.derslik}
                              </span>
                              <div style={{ display: 'flex', gap: '2px' }}>
                                {hasPermission('DERS_PROGRAMI', 'Guncelleme') && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(item)}
                                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#0F766E', padding: 0 }}
                                    title="Düzenle"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                )}
                                {hasPermission('DERS_PROGRAMI', 'Silme') && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteId(pid)}
                                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--danger)', padding: 0 }}
                                    title="Sil"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                            {item.dersAdi && (
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={item.dersAdi}>
                                {item.dersAdi}
                              </div>
                            )}
                            <div style={{ fontSize: '11px', color: 'var(--text-heading)', fontWeight: 600 }}>
                              {item.akademisyenAdSoyad}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      ) : (
        /* ================== LİSTE GÖRÜNÜMÜ ================== */
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Gün</th>
                <th>Saat</th>
                <th>Derslik</th>
                <th>Öğretim Elemanı</th>
                <th>Dönem</th>
                <th style={{ textAlign: 'right' }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((item) => {
                const pid = item.programId || item.programID;
                const gunBadgeColor = {
                  'Pazartesi': '#1D4ED8',
                  'Salı': '#059669',
                  'Çarşamba': '#D97706',
                  'Perşembe': '#7C3AED',
                  'Cuma': '#DB2777',
                  'Cumartesi': '#64748B'
                }[item.gun] || '#475569';

                return (
                  <tr key={pid}>
                    <td>
                      <span style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-xs)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#FFFFFF',
                        backgroundColor: gunBadgeColor
                      }}>
                        {item.gun}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '13px' }}>
                        {item.saat ? item.saat.slice(0, 5) : '-'}
                      </span>
                    </td>
                    <td><strong>{item.derslik}</strong></td>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <GraduationCap size={14} color="var(--brand)" />
                        {item.akademisyenAdSoyad}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '12.5px' }}>{item.donemAdi}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        {hasPermission('DERS_PROGRAMI', 'Guncelleme') && (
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
                        {hasPermission('DERS_PROGRAMI', 'Silme') && (
                          <button
                            type="button"
                            onClick={() => setDeleteId(pid)}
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
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Ekle / Düzenle Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Program Kaydını Güncelle' : 'Haftalık Programa Ders Ekle'}
        subtitle="Gün, saat aralığı, derslik ve öğretim elemanı seçimini yapınız."
        size="md"
      >
        <form onSubmit={handleFormSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Select
              label="Gün"
              required
              value={formData.gun}
              onChange={(e) => setFormData({ ...formData, gun: e.target.value })}
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </Select>

            <Select
              label="Başlangıç Saati"
              required
              value={formData.saat}
              onChange={(e) => setFormData({ ...formData, saat: e.target.value })}
              error={formErrors.saat}
            >
              {FORM_TIME_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </div>

          <Input
            label="Derslik"
            required
            value={formData.derslik}
            onChange={(e) => setFormData({ ...formData, derslik: e.target.value })}
            error={formErrors.derslik}
            placeholder="Örn: B-101, Lab-2, Amfi-1"
          />

          <Select
            label="Öğretim Elemanı"
            required
            value={formData.akademisyenID}
            onChange={(e) => setFormData({ ...formData, akademisyenID: e.target.value })}
            error={formErrors.akademisyenID}
          >
            <option value="">Öğretim Elemanı Seçiniz...</option>
            {academics.map((a) => (
              <option key={a.akademisyenId || a.akademisyenID} value={a.akademisyenId || a.akademisyenID}>
                {a.unvan} {a.ad} {a.soyad} ({a.bolumAdi})
              </option>
            ))}
          </Select>

          <Select
            label="Eğitim Dönemi"
            required
            value={formData.donemID}
            onChange={(e) => setFormData({ ...formData, donemID: e.target.value })}
            error={formErrors.donemID}
          >
            <option value="">Dönem Seçiniz...</option>
            {semesters.map((s) => (
              <option key={s.donemId || s.donemID} value={s.donemId || s.donemID}>
                {s.yil} - {Number(s.yariyil) === 1 ? 'Güz' : Number(s.yariyil) === 2 ? 'Bahar' : 'Yaz'} Yarıyılı
              </option>
            ))}
          </Select>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} disabled={formLoading}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingItem ? 'Kaydet' : 'Programa Ekle'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Silme Onay Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Program Kaydını Sil"
        message="Bu haftalık ders programı çizelge kaydını silmek istediğinizden emin misiniz?"
        confirmText="Evet, Sil"
        loading={deleteLoading}
      />
    </div>
  );
};

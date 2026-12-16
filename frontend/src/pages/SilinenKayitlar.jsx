import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Modal } from '../components/common/Modal';
import { Button } from '../components/common/Button';
import { SearchInput } from '../components/common/FormControls';
import { Badge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import { Archive, Filter, RefreshCw, Eye, ShieldAlert, User, Calendar, Database } from 'lucide-react';

export const SilinenKayitlar = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [records, setRecords] = useState([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Inspector modal
  const [inspectItem, setInspectItem] = useState(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = selectedTable ? { tabloAdi: selectedTable } : {};
      const res = await api.get('/silinen-kayitlar', { params });
      setRecords(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [selectedTable]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (!search.trim()) return true;
      const term = search.toLowerCase();
      return (
        r.tabloAdi?.toLowerCase().includes(term) ||
        r.silenKullanici?.toLowerCase().includes(term) ||
        r.aciklama?.toLowerCase().includes(term) ||
        String(r.kayitID).includes(term)
      );
    });
  }, [records, search]);

  return (
    <div>
      {/* Sayfa Başlığı ve Açıklama */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <Archive size={22} style={{ color: 'var(--brand)' }} />
            <span>Silinmiş Kayıtlar Günlüğü (Audit Log)</span>
          </h1>
          <p className="page-description">
            SQL Server tetikleyicileri (Triggers) tarafından otomatik arşivlenen silinme hareketleri ve denetim izi.
          </p>
        </div>

        <div className="page-actions">
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={fetchLogs}>
            Yenile
          </Button>
        </div>
      </div>

      {/* Arama ve Filtreleme Kartı */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '240px', maxWidth: '380px' }}>
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Tablo, silen kullanıcı veya kayıt ID ara..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '220px' }}>
            <Filter size={15} color="var(--text-muted)" />
            <select
              value={selectedTable}
              onChange={(e) => setSelectedTable(e.target.value)}
              style={{ width: '100%', height: '36px' }}
            >
              <option value="">Tüm Tablolar (Hepsi)</option>
              <option value="OGRENCI">Öğrenci (OGRENCI)</option>
              <option value="DERS_KAYIT">Ders Kaydı (DERS_KAYIT)</option>
              <option value="DERS">Ders (DERS)</option>
              <option value="AKADEMISYEN">Akademisyen (AKADEMISYEN)</option>
              <option value="BOLUM">Bölüm (BOLUM)</option>
              <option value="FAKULTE">Fakülte (FAKULTE)</option>
              <option value="DERS_PROGRAMI">Ders Programı (DERS_PROGRAMI)</option>
              <option value="DONEM">Dönem (DONEM)</option>
            </select>
          </div>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{filteredRecords.length}</strong> denetim kaydı listelendi
          </div>
        </div>
      </Card>

      {/* Tablo */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: '90px' }}>Log ID</th>
              <th>Kaynak Tablo</th>
              <th style={{ width: '100px' }}>Kayıt ID</th>
              <th>Silinme Detayı / Açıklama</th>
              <th>Silen Kullanıcı</th>
              <th>Silinme Zamanı</th>
              <th style={{ textAlign: 'right' }}>İncele</th>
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
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    title="Denetim İzi Temiz"
                    message="Seçilen kritere göre herhangi bir silinmiş kayıt logu bulunmamaktadır."
                    icon={<ShieldAlert size={26} color="#059669" />}
                  />
                </td>
              </tr>
            ) : (
              filteredRecords.map((r) => {
                const tableBadgeVariant = {
                  'OGRENCI': 'danger',
                  'DERS_KAYIT': 'warning',
                  'DERS': 'info',
                  'AKADEMISYEN': 'primary'
                }[r.tabloAdi] || 'neutral';

                return (
                  <tr key={r.silinenID}>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-muted)' }}>
                        #{r.silinenID}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${tableBadgeVariant}`}>
                        {r.tabloAdi}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        #{r.kayitID}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '13px', color: 'var(--text-heading)' }}>
                        {r.aciklama || 'Kayıt veritabanından kalıcı olarak silindi.'}
                      </span>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600, color: 'var(--brand)' }}>
                        <User size={13} /> {r.silenKullanici || 'Sistem / Anonim'}
                      </span>
                    </td>
                    <td style={{ fontSize: '12.5px', color: 'var(--text-subtle)' }}>
                      {new Date(r.silinmeTarihi).toLocaleString('tr-TR')}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        onClick={() => setInspectItem(r)}
                        className="btn btn-ghost btn-xs"
                        style={{ color: 'var(--brand)' }}
                        title="Detaylı Denetim İncelemesi"
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Denetim İnceleme Modalı */}
      <Modal
        isOpen={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        title="Denetim İzi Detayı (Audit Inspection)"
        subtitle={`Log #${inspectItem?.silinenID} - ${inspectItem?.tabloAdi} Tablosu`}
        size="md"
      >
        {inspectItem && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div className="card" style={{ padding: '12px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Kaynak Tablo:</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-heading)' }}>{inspectItem.tabloAdi}</div>
              </div>

              <div className="card" style={{ padding: '12px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Silinen Kayıt No (PK):</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-heading)' }}>#{inspectItem.kayitID}</div>
              </div>

              <div className="card" style={{ padding: '12px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Silen Kullanıcı:</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--brand)' }}>{inspectItem.silenKullanici || 'Sistem'}</div>
              </div>

              <div className="card" style={{ padding: '12px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>İşlem Zamanı:</div>
                <div style={{ fontSize: '13px', fontWeight: 600 }}>{new Date(inspectItem.silinmeTarihi).toLocaleString('tr-TR')}</div>
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-heading)', display: 'block', marginBottom: '6px' }}>
                Silinme Açıklaması ve Kayıt İçeriği:
              </label>
              <div style={{
                backgroundColor: '#F8FAFC',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '14px',
                fontFamily: 'var(--font-mono)',
                fontSize: '12.5px',
                color: '#334155',
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                maxHeight: '200px',
                overflowY: 'auto'
              }}>
                {inspectItem.aciklama || 'Kayıt bilgisi bulunamadı.'}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <Button variant="secondary" onClick={() => setInspectItem(null)}>
                Kapat
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

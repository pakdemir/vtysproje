import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useToast } from '../../components/common/Toast';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Loading, EmptyState } from '../../components/common/LoadingAndEmpty';
import { CalendarRange, FileText, FileSpreadsheet, RefreshCw, Filter, GraduationCap } from 'lucide-react';

export const AkademisyenProgramRaporu = () => {
  const { showToast } = useToast();
  const [data, setData] = useState([]);
  const [donemler, setDonemler] = useState([]);
  const [selectedDonemId, setSelectedDonemId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchDonemler = async () => {
      try {
        const res = await api.get('/donem');
        setDonemler(res.data || []);
      } catch (err) {
        showToast('Dönem listesi alınamadı: ' + err.message, 'error');
      }
    };
    fetchDonemler();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/raporlar/akademisyen-program', {
        params: { donemId: selectedDonemId ? Number(selectedDonemId) : undefined }
      });
      setData(res.data || []);
    } catch (err) {
      showToast('Program raporu alınamadı: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedDonemId]);

  const downloadBlob = async (url, params, defaultFileName) => {
    try {
      const res = await api.get(url, { params, responseType: 'blob' });
      const blob = new Blob([res.data]);
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = defaultFileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(link.href);
      showToast('Dosya başarıyla indirildi: ' + defaultFileName, 'success');
    } catch (err) {
      showToast('Dosya indirilemedi: ' + err.message, 'error');
    }
  };

  const handleDownloadPdf = () => {
    downloadBlob('/raporlar/akademisyen-program/pdf', {
      donemId: selectedDonemId ? Number(selectedDonemId) : undefined
    }, `akademisyen_program_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleDownloadXlsx = () => {
    downloadBlob('/raporlar/akademisyen-program/xlsx', {
      donemId: selectedDonemId ? Number(selectedDonemId) : undefined
    }, `akademisyen_program_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div>
      {/* Sayfa Başlığı ve Butonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <CalendarRange size={22} style={{ color: 'var(--brand)' }} />
            <span>5. Rapor: Akademisyen Haftalık Ders Programı Raporu</span>
          </h1>
          <p className="page-description">
            Öğretim elemanlarının dönemlik haftalık ders, saat ve derslik çizelgesi.
          </p>
        </div>

        <div className="page-actions">
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={fetchData} disabled={loading}>
            Yenile
          </Button>
          <Button variant="secondary" size="sm" icon={<FileText size={15} />} onClick={handleDownloadPdf} disabled={loading || data.length === 0}>
            PDF İndir
          </Button>
          <Button variant="secondary" size="sm" icon={<FileSpreadsheet size={15} />} onClick={handleDownloadXlsx} disabled={loading || data.length === 0}>
            Excel İndir
          </Button>
        </div>
      </div>

      {/* Filtre Kartı */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={15} color="var(--brand)" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>Dönem Filtresi:</span>
          </div>
          <div style={{ minWidth: '240px' }}>
            <select
              value={selectedDonemId}
              onChange={(e) => setSelectedDonemId(e.target.value)}
              style={{ width: '100%', height: '36px' }}
            >
              <option value="">Tüm Dönemler</option>
              {donemler.map((d) => (
                <option key={d.donemId || d.donemID} value={d.donemId || d.donemID}>
                  {d.yil} - {Number(d.yariyil) === 1 ? 'Güz' : Number(d.yariyil) === 2 ? 'Bahar' : 'Yaz'} Yarıyılı
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)' }}>
            Toplam <strong>{data.length}</strong> ders programı kaydı
          </div>
        </div>
      </Card>

      {/* Tablo */}
      <div className="table-container">
        {loading ? (
          <Loading message="Haftalık ders programı yükleniyor..." />
        ) : data.length === 0 ? (
          <EmptyState title="Program Kaydı Bulunamadı" message="Seçilen kritere göre herhangi bir ders programı bulunamadı." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Öğretim Elemanı</th>
                <th>Bölüm</th>
                <th>Ders Kodu</th>
                <th>Ders Adı</th>
                <th>Gün</th>
                <th>Saat Aralığı</th>
                <th>Derslik</th>
                <th>Dönem</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => {
                const gunRenk = {
                  'Pazartesi': '#1D4ED8',
                  'Salı': '#059669',
                  'Çarşamba': '#D97706',
                  'Perşembe': '#7C3AED',
                  'Cuma': '#DB2777',
                  'Cumartesi': '#64748B'
                }[row.gun] || '#475569';

                return (
                  <tr key={row.programID || idx}>
                    <td>
                      <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <GraduationCap size={15} color="var(--brand)" />
                        {row.akademisyenAdSoyad || `${row.unvan ? `${row.unvan} ` : ''}${row.ad || ''} ${row.soyad || ''}`.trim()}
                      </strong>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>{row.bolumAdi}</td>
                    <td>
                      {row.dersKodu ? (
                        <span className="badge badge-info" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                          {row.dersKodu}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-subtle)' }}>-</span>
                      )}
                    </td>
                    <td>{row.dersAdi || '-'}</td>
                    <td>
                      <span style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-xs)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#FFFFFF',
                        backgroundColor: gunRenk
                      }}>
                        {row.gun}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px', fontWeight: 600 }}>
                        {row.saat
                          ? String(row.saat).slice(0, 5)
                          : (row.baslangicSaati ? `${row.baslangicSaati.substring(0, 5)} - ${row.bitisSaati?.substring(0, 5) || ''}` : '-')}
                      </span>
                    </td>
                    <td><strong style={{ color: 'var(--brand)' }}>{row.derslik || '-'}</strong></td>
                    <td style={{ color: 'var(--text-subtle)', fontSize: '12.5px' }}>{row.donemAdi}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

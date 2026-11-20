import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useToast } from '../../components/common/Toast';
import { Button } from '../../components/common/Button';
import { StatCard } from '../../components/common/StatCard';
import { Loading, EmptyState } from '../../components/common/LoadingAndEmpty';
import {
  CheckCircle2,
  FileText,
  FileSpreadsheet,
  RefreshCw,
  Award,
  BookOpen,
  Users,
  AlertCircle
} from 'lucide-react';

export const DersBasariRaporu = () => {
  const { showToast } = useToast();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/raporlar/ders-basari');
      setData(res.data || []);
    } catch (err) {
      showToast('Ders başarı raporu alınamadı: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const downloadBlob = async (url, defaultFileName) => {
    try {
      const res = await api.get(url, { responseType: 'blob' });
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
    downloadBlob('/raporlar/ders-basari/pdf', `ders_basari_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleDownloadXlsx = () => {
    downloadBlob('/raporlar/ders-basari/xlsx', `ders_basari_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Toplamlar
  const totalDers = data.length;
  const totalOgrenci = data.reduce((acc, row) => acc + (row.kayitliOgrenciSayisi ?? row.toplamOgrenci ?? 0), 0);
  const totalGecen = data.reduce((acc, row) => acc + (row.gecenOgrenciSayisi ?? row.gecenOgrenci ?? 0), 0);
  const totalKalan = data.reduce((acc, row) => acc + (row.kalanOgrenciSayisi ?? row.kalanOgrenci ?? 0), 0);
  const notGirilen = totalGecen + totalKalan;
  const genelBasari = notGirilen > 0 ? ((totalGecen / notGirilen) * 100).toFixed(1) : '0.0';

  return (
    <div>
      {/* Sayfa Başlığı ve Butonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <Award size={22} style={{ color: 'var(--brand)' }} />
            <span>4. Rapor: Ders Bazlı Başarı ve Not Dağılımı Raporu</span>
          </h1>
          <p className="page-description">
            Ders bazlı geçen/kalan öğrenci sayıları, başarı yüzdeleri ve sınıf not ortalamaları.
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

      {/* 5 Özet Kart */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <StatCard
          title="Analiz Edilen Ders"
          value={totalDers}
          icon={<BookOpen size={20} />}
          iconBg="#EFF6FF"
          iconColor="#1D4ED8"
          badgeText="Ders Sayısı"
          badgeVariant="info"
        />
        <StatCard
          title="Toplam Ders Kaydı"
          value={totalOgrenci}
          icon={<Users size={20} />}
          iconBg="#F1F5F9"
          iconColor="#475569"
          badgeText="Öğrenci Kaydı"
          badgeVariant="neutral"
        />
        <StatCard
          title="Başarılı (Geçen)"
          value={totalGecen}
          icon={<CheckCircle2 size={20} />}
          iconBg="#ECFDF5"
          iconColor="#059669"
          badgeText="Başarılı"
          badgeVariant="success"
        />
        <StatCard
          title="Başarısız (Kalan)"
          value={totalKalan}
          icon={<AlertCircle size={20} />}
          iconBg="#FEF2F2"
          iconColor="#DC2626"
          badgeText="Kalan"
          badgeVariant="danger"
        />
        <StatCard
          title="Genel Başarı Oranı"
          value={`%${genelBasari}`}
          icon={<Award size={20} />}
          iconBg="#FFFBEB"
          iconColor="#D97706"
          badgeText="Üniversite Ortalaması"
          badgeVariant="warning"
        />
      </div>

      {/* Tablo */}
      <div className="table-container">
        {loading ? (
          <Loading message="Ders başarı oranları hesaplanıyor..." />
        ) : data.length === 0 ? (
          <EmptyState title="Veri Bulunamadı" message="Sistemde henüz ders başarı verisi bulunmuyor." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Ders Kodu</th>
                <th>Ders Adı</th>
                <th>Öğretim Elemanı</th>
                <th style={{ textAlign: 'center' }}>Kayıtlı Öğrenci</th>
                <th style={{ textAlign: 'center' }}>Geçen</th>
                <th style={{ textAlign: 'center' }}>Kalan</th>
                <th style={{ textAlign: 'right' }}>Sınıf Ortalaması</th>
                <th style={{ width: '220px' }}>Başarı Oranı</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => {
                const pct = row.basariYuzdesi != null ? Number(row.basariYuzdesi) : 0;
                const kayitli = row.kayitliOgrenciSayisi ?? row.toplamOgrenci ?? 0;
                const gecen = row.gecenOgrenciSayisi ?? row.gecenOgrenci ?? 0;
                const kalan = row.kalanOgrenciSayisi ?? row.kalanOgrenci ?? 0;
                const ort = row.genelOrtalama ?? row.ortalamaNot;
                return (
                  <tr key={row.dersID || idx}>
                    <td>
                      <span className="badge badge-info" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                        {row.dersKodu}
                      </span>
                    </td>
                    <td><strong>{row.dersAdi}</strong></td>
                    <td style={{ color: 'var(--text-muted)' }}>{row.akademisyenAdi || 'Atanmadı'}</td>
                    <td style={{ textAlign: 'center' }}>{kayitli}</td>
                    <td style={{ textAlign: 'center', color: '#059669', fontWeight: 700 }}>{gecen}</td>
                    <td style={{ textAlign: 'center', color: '#DC2626', fontWeight: 700 }}>{kalan}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {ort != null ? Number(ort).toFixed(1) : '-'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ flex: 1, backgroundColor: '#E2E8F0', height: '8px', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              backgroundColor: pct >= 70 ? '#059669' : pct >= 50 ? '#D97706' : '#DC2626',
                              borderRadius: '4px'
                            }}
                          />
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 700, minWidth: '40px', textAlign: 'right' }}>
                          %{pct.toFixed(0)}
                        </span>
                      </div>
                    </td>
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

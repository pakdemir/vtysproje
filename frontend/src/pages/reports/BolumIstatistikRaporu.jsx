import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useToast } from '../../components/common/Toast';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { StatCard } from '../../components/common/StatCard';
import { Loading, EmptyState } from '../../components/common/LoadingAndEmpty';
import {
  BarChart3,
  FileText,
  FileSpreadsheet,
  RefreshCw,
  Building2,
  Users,
  GraduationCap,
  BookOpen
} from 'lucide-react';

export const BolumIstatistikRaporu = () => {
  const { showToast } = useToast();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/raporlar/bolum-istatistik');
      setData(res.data || []);
    } catch (err) {
      showToast('Bölüm istatistikleri alınamadı: ' + err.message, 'error');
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
      showToast('Dosya indirildi: ' + defaultFileName, 'success');
    } catch (err) {
      showToast('Dosya indirilemedi: ' + err.message, 'error');
    }
  };

  const handleDownloadPdf = () => {
    downloadBlob('/raporlar/bolum-istatistik/pdf', `bolum_istatistik_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleDownloadXlsx = () => {
    downloadBlob('/raporlar/bolum-istatistik/xlsx', `bolum_istatistik_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Toplamlar
  const totalOgrenciler = data.reduce((acc, row) => acc + (row.toplamOgrenciSayisi ?? row.ogrenciSayisi ?? 0), 0);
  const totalAkademisyenler = data.reduce((acc, row) => acc + (row.toplamAkademisyenSayisi ?? row.akademisyenSayisi ?? 0), 0);
  const totalDersler = data.reduce((acc, row) => acc + (row.toplamDersSayisi ?? row.acilanDersSayisi ?? 0), 0);
  const totalKayitlar = data.reduce((acc, row) => acc + (row.toplamKayitSayisi ?? 0), 0);
  const validOrts = data.filter((row) => row.bolumOrtalamasi != null);
  const genelOrt = validOrts.length > 0 
    ? (validOrts.reduce((acc, row) => acc + Number(row.bolumOrtalamasi), 0) / validOrts.length).toFixed(2)
    : '-';

  return (
    <div>
      {/* Sayfa Başlığı ve Butonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <BarChart3 size={22} style={{ color: 'var(--brand)' }} />
            <span>3. Rapor: Bölüm Bazlı İstatistik Raporu</span>
          </h1>
          <p className="page-description">
            Bölümlere göre öğrenci, akademisyen, açılan ders sayıları ve genel başarı ortalamaları.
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

      {/* 4 Özet Kart */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <StatCard
          title="Toplam Bölüm"
          value={data.length}
          icon={<Building2 size={22} />}
          iconBg="#EFF6FF"
          iconColor="#1D4ED8"
          badgeText="Akademik Program"
          badgeVariant="info"
        />
        <StatCard
          title="Toplam Öğrenci"
          value={totalOgrenciler}
          icon={<Users size={22} />}
          iconBg="#F0FDF4"
          iconColor="#15803D"
          badgeText="Kayıtlı Öğrenci"
          badgeVariant="success"
        />
        <StatCard
          title="Toplam Akademisyen"
          value={totalAkademisyenler}
          icon={<GraduationCap size={22} />}
          iconBg="#F5F3FF"
          iconColor="#6D28D9"
          badgeText="Öğretim Elemanı"
          badgeVariant="primary"
        />
        <StatCard
          title="Açılan Ders Sayısı"
          value={totalDersler}
          icon={<BookOpen size={22} />}
          iconBg="#FEF3C7"
          iconColor="#B45309"
          badgeText="Müfredat Dersi"
          badgeVariant="warning"
        />
      </div>

      {/* Tablo */}
      <div className="table-container">
        {loading ? (
          <Loading message="Bölüm istatistikleri hesaplanıyor..." />
        ) : data.length === 0 ? (
          <EmptyState title="Veri Bulunamadı" message="Sistemde henüz bölüm verisi bulunmuyor." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Fakülte</th>
                <th>Bölüm Adı</th>
                <th style={{ textAlign: 'center' }}>Öğrenci Sayısı</th>
                <th style={{ textAlign: 'center' }}>Akademisyen Sayısı</th>
                <th style={{ textAlign: 'center' }}>Açılan Ders</th>
                <th style={{ textAlign: 'center' }}>Toplam Ders Kaydı</th>
                <th style={{ textAlign: 'right' }}>Bölüm Not Ortalaması</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => (
                <tr key={row.bolumID || idx}>
                  <td style={{ color: 'var(--text-muted)' }}>{row.fakulteAdi}</td>
                  <td><strong>{row.bolumAdi}</strong></td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="badge badge-info">{row.toplamOgrenciSayisi ?? row.ogrenciSayisi ?? 0}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="badge badge-neutral">{row.toplamAkademisyenSayisi ?? row.akademisyenSayisi ?? 0}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>{row.toplamDersSayisi ?? row.acilanDersSayisi ?? 0}</td>
                  <td style={{ textAlign: 'center' }}>{row.toplamKayitSayisi ?? 0}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--brand)' }}>
                    {row.bolumOrtalamasi != null ? Number(row.bolumOrtalamasi).toFixed(2) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#F8FAFC', fontWeight: 700 }}>
                <td colSpan={2}>GENEL TOPLAM / ORTALAMA</td>
                <td style={{ textAlign: 'center' }}>{totalOgrenciler}</td>
                <td style={{ textAlign: 'center' }}>{totalAkademisyenler}</td>
                <td style={{ textAlign: 'center' }}>{totalDersler}</td>
                <td style={{ textAlign: 'center' }}>{totalKayitlar}</td>
                <td style={{ textAlign: 'right', color: 'var(--brand)', fontSize: '15px' }}>{genelOrt}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  );
};

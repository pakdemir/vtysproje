import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useToast } from '../../components/common/Toast';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/FormControls';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { Loading, EmptyState } from '../../components/common/LoadingAndEmpty';
import { Search, FileText, FileSpreadsheet, RefreshCw, Users, Mail, Phone } from 'lucide-react';

export const OgrenciAramaRaporu = () => {
  const { showToast } = useToast();

  const [ad, setAd] = useState('');
  const [soyad, setSoyad] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const res = await api.get('/raporlar/ogrenci-ara', {
        params: { ad: ad.trim() || undefined, soyad: soyad.trim() || undefined }
      });
      setResults(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleSearch();
  }, []);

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
      showToast('Dosya indirildi: ' + defaultFileName, 'success');
    } catch (err) {
      showToast('Dosya indirilemedi: ' + err.message, 'error');
    }
  };

  const handleDownloadPdf = () => {
    downloadBlob('/raporlar/ogrenci-ara/pdf', {
      ad: ad.trim() || undefined,
      soyad: soyad.trim() || undefined
    }, `ogrenci_arama_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleDownloadXlsx = () => {
    downloadBlob('/raporlar/ogrenci-ara/xlsx', {
      ad: ad.trim() || undefined,
      soyad: soyad.trim() || undefined
    }, `ogrenci_arama_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div>
      {/* Başlık ve Butonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <Search size={22} style={{ color: 'var(--brand)' }} />
            <span>1. Rapor: Öğrenci Arama ve Filtreleme Raporu</span>
          </h1>
          <p className="page-description">
            Öğrenci adı ve soyadına göre dinamik arama, listeleme ve PDF/Excel dışa aktarım.
          </p>
        </div>

        <div className="page-actions">
          <Button
            variant="secondary"
            size="sm"
            icon={<FileText size={15} />}
            onClick={handleDownloadPdf}
            disabled={loading || results.length === 0}
          >
            PDF İndir
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} />}
            onClick={handleDownloadXlsx}
            disabled={loading || results.length === 0}
          >
            Excel İndir
          </Button>
        </div>
      </div>

      {/* Arama Formu */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '16px 20px' }}>
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: '14px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '180px' }}>
              <Input
                label="Öğrenci Adı"
                value={ad}
                onChange={(e) => setAd(e.target.value)}
                placeholder="Örn: Ahmet"
              />
            </div>

            <div style={{ flex: 1, minWidth: '180px' }}>
              <Input
                label="Öğrenci Soyadı"
                value={soyad}
                onChange={(e) => setSoyad(e.target.value)}
                placeholder="Örn: Korkmaz"
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
              <Button type="submit" variant="primary" loading={loading} icon={<Search size={15} />}>
                Ara
              </Button>
              {(ad || soyad) && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setAd('');
                    setSoyad('');
                  }}
                >
                  Temizle
                </Button>
              )}
            </div>
          </form>
        </div>
      </Card>

      {/* Sonuç Tablosu */}
      <div className="table-container">
        {loading ? (
          <Loading message="Saklı yordam çalıştırılıyor..." />
        ) : results.length === 0 ? (
          <EmptyState
            title="Öğrenci Bulunamadı"
            message="Arama kriterlerinize uyan herhangi bir öğrenci kaydı bulunamadı."
          />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th>Öğrenci No</th>
                <th>Adı Soyadı</th>
                <th>Bölüm</th>
                <th>Fakülte</th>
                <th>E-posta</th>
                <th>Telefon</th>
                <th style={{ textAlign: 'right' }}>Kayıt Tarihi</th>
              </tr>
            </thead>
            <tbody>
              {results.map((o, idx) => (
                <tr key={o.ogrenciID || idx}>
                  <td>{idx + 1}</td>
                  <td>
                    <span className="badge badge-info" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                      {o.ogrenciNo}
                    </span>
                  </td>
                  <td><strong>{o.ad} {o.soyad}</strong></td>
                  <td>{o.bolumAdi}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{o.fakulteAdi}</td>
                  <td>
                    {o.email ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        <Mail size={12} /> {o.email}
                      </span>
                    ) : '-'}
                  </td>
                  <td>
                    {o.telefon ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        <Phone size={12} /> {o.telefon}
                      </span>
                    ) : '-'}
                  </td>
                  <td style={{ textAlign: 'right', fontSize: '12.5px', color: 'var(--text-subtle)' }}>
                    {o.kayitTarihi ? new Date(o.kayitTarihi).toLocaleDateString('tr-TR') : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

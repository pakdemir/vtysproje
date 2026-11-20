import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useToast } from '../../components/common/Toast';
import { Button } from '../../components/common/Button';
import { Select } from '../../components/common/FormControls';
import { Badge, GradeBadge } from '../../components/common/Badge';
import { Card, CardHeader, CardBody } from '../../components/common/Card';
import { Loading, EmptyState } from '../../components/common/LoadingAndEmpty';
import {
  Award,
  FileText,
  FileSpreadsheet,
  RefreshCw,
  GraduationCap,
  Building,
  BookOpen,
  Calendar,
  CheckCircle2
} from 'lucide-react';

export const TranskriptRaporu = () => {
  const { showToast } = useToast();

  const [ogrenciler, setOgrenciler] = useState([]);
  const [selectedOgrenciId, setSelectedOgrenciId] = useState('');
  const [transkript, setTranskript] = useState(null);
  const [loading, setLoading] = useState(false);
  const [studentsLoading, setStudentsLoading] = useState(true);

  // Öğrenci listesini çek
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const res = await api.get('/ogrenci?page=1&pageSize=500');
        const list = res.data.items || res.data || [];
        setOgrenciler(list);
        if (list.length > 0) {
          const first = list[0];
          setSelectedOgrenciId(first.ogrenciId || first.ogrenciID);
        }
      } catch (err) {
        showToast('Öğrenci listesi alınamadı: ' + err.message, 'error');
      } finally {
        setStudentsLoading(false);
      }
    };
    fetchStudents();
  }, []);

  // Seçilen öğrencinin transkriptini yükle
  const fetchTranskript = async (id) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get(`/raporlar/transkript/${id}`);
      setTranskript(res.data);
    } catch (err) {
      showToast('Transkript yüklenemedi: ' + err.message, 'error');
      setTranskript(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedOgrenciId) {
      fetchTranskript(selectedOgrenciId);
    }
  }, [selectedOgrenciId]);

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
      showToast(`Dosya başarıyla indirildi: ${defaultFileName}`, 'success');
    } catch (err) {
      showToast('Dosya indirilemedi: ' + err.message, 'error');
    }
  };

  const handleDownloadPdf = () => {
    if (!selectedOgrenciId) return;
    downloadBlob(
      `/raporlar/transkript/${selectedOgrenciId}/pdf`,
      `transkript_${transkript?.ozet?.ogrenciNo || selectedOgrenciId}.pdf`
    );
  };

  const handleDownloadXlsx = () => {
    if (!selectedOgrenciId) return;
    downloadBlob(
      `/raporlar/transkript/${selectedOgrenciId}/xlsx`,
      `transkript_${transkript?.ozet?.ogrenciNo || selectedOgrenciId}.xlsx`
    );
  };

  return (
    <div>
      {/* Başlık ve Butonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <Award size={22} style={{ color: 'var(--brand)' }} />
            <span>2. Rapor: Öğrenci Not Dökümü (Transkript) ve GANO Raporu</span>
          </h1>
          <p className="page-description">
            Öğrencinin aldığı dersler, katsayılar, harf notları ve ağırlıklı genel not ortalaması (GANO) hesabı.
          </p>
        </div>

        <div className="page-actions">
          <Button
            variant="secondary"
            size="sm"
            icon={<FileText size={15} />}
            disabled={!transkript || loading}
            onClick={handleDownloadPdf}
            title="Resmi PDF Transkript Çıktısı Al"
          >
            PDF Transkript İndir
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} />}
            disabled={!transkript || loading}
            onClick={handleDownloadXlsx}
            title="Excel Formatında İndir"
          >
            Excel İndir
          </Button>
        </div>
      </div>

      {/* Öğrenci Seçim Kartı */}
      <Card style={{ marginBottom: '20px' }}>
        <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <GraduationCap size={16} color="var(--brand)" /> Öğrenci Seçiniz:
          </label>
          <div style={{ flex: 1, minWidth: '280px', maxWidth: '440px' }}>
            {studentsLoading ? (
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Öğrenciler yükleniyor...</span>
            ) : (
              <select
                value={selectedOgrenciId}
                onChange={(e) => setSelectedOgrenciId(e.target.value)}
                style={{ width: '100%', height: '36px' }}
              >
                {ogrenciler.map((o) => {
                  const oid = o.ogrenciId || o.ogrenciID;
                  return (
                    <option key={oid} value={oid}>
                      {o.ogrenciNo} - {o.ad} {o.soyad} ({o.bolumAdi})
                    </option>
                  );
                })}
              </select>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={14} />}
            onClick={() => fetchTranskript(selectedOgrenciId)}
            disabled={loading || !selectedOgrenciId}
          >
            Yenile
          </Button>
        </div>
      </Card>

      {/* Rapor İçeriği */}
      {loading ? (
        <Loading message="Transkript ve GANO hesaplanıyor..." />
      ) : transkript && transkript.ozet ? (
        <div>
          {/* Özet Bilgi Kartları */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '20px' }}>
            <div className="card" style={{ padding: '16px', borderLeft: '4px solid var(--brand)' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Öğrenci Bilgisi</div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-heading)', marginTop: '2px' }}>
                {transkript.ozet.ogrenciAdSoyad || `${transkript.ozet.ad || ''} ${transkript.ozet.soyad || ''}`.trim()}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                No: <strong>{transkript.ozet.ogrenciNo}</strong>
              </div>
            </div>

            <div className="card" style={{ padding: '16px', borderLeft: '4px solid #0284C7' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Bölüm & Fakülte</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)', marginTop: '2px' }}>
                {transkript.ozet.bolumAdi}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {transkript.ozet.fakulteAdi}
              </div>
            </div>

            <div className="card" style={{ padding: '16px', borderLeft: '4px solid #059669' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Genel Not Ortalaması (GANO)</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: transkript.ozet.gano >= 2.0 ? '#059669' : '#DC2626', marginTop: '2px' }}>
                {Number(transkript.ozet.gano).toFixed(2)}
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {transkript.ozet.gano >= 3.0 ? (
                  <span className="badge badge-success">Onur Derecesi</span>
                ) : transkript.ozet.gano >= 2.0 ? (
                  <span className="badge badge-info">Başarılı</span>
                ) : (
                  <span className="badge badge-danger">Akademik Uyarı</span>
                )}
              </div>
            </div>

            <div className="card" style={{ padding: '16px', borderLeft: '4px solid #7C3AED' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Kredi Durumu</div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-heading)', marginTop: '2px' }}>
                {transkript.ozet.tamamlananKredi ?? transkript.ozet.basariliKredi ?? 0} / {transkript.ozet.toplamKredi || 0} Kredi
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Kayıtlı Ders: <strong>{transkript.dersler?.length || 0}</strong> (AKTS: {transkript.ozet.tamamlananAKTS ?? 0}/{transkript.ozet.toplamAKTS ?? 0})
              </div>
            </div>
          </div>

          {/* Dersler Tablosu */}
          <div className="table-container">
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', backgroundColor: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)' }}>
                Alınan Dersler ve Not Dökümü
              </h3>
              <span className="badge badge-neutral">2025-2026 Eğitim Öğretim Yılı</span>
            </div>

            {(!transkript.dersler || transkript.dersler.length === 0) ? (
              <EmptyState title="Kayıtlı ders bulunamadı" message="Bu öğrencinin henüz ders kaydı bulunmamaktadır." />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Ders Kodu</th>
                    <th>Ders Adı</th>
                    <th style={{ textAlign: 'center' }}>Kredi</th>
                    <th style={{ textAlign: 'center' }}>Vize (%40)</th>
                    <th style={{ textAlign: 'center' }}>Final (%60)</th>
                    <th style={{ textAlign: 'center' }}>Ortalama</th>
                    <th style={{ textAlign: 'center' }}>Harf Notu</th>
                    <th style={{ textAlign: 'center' }}>Katsayı</th>
                    <th style={{ textAlign: 'right' }}>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {transkript.dersler.map((d, idx) => {
                    const durum = d.durum || (d.harfNotu ? (d.harfNotu !== 'FF' ? 'Geçti' : 'Kaldı') : 'Devam Ediyor');
                    const durumBadge = durum === 'Geçti' ? 'badge-success' : durum === 'Kaldı' ? 'badge-danger' : 'badge-neutral';
                    return (
                      <tr key={d.kayitID || idx}>
                        <td>
                          <span className="badge badge-info" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                            {d.dersKodu}
                          </span>
                        </td>
                        <td><strong>{d.dersAdi}</strong></td>
                        <td style={{ textAlign: 'center' }}>{d.kredi}</td>
                        <td style={{ textAlign: 'center' }}>{d.vizeNotu ?? '-'}</td>
                        <td style={{ textAlign: 'center' }}>{d.finalNotu ?? '-'}</td>
                        <td style={{ textAlign: 'center', fontWeight: 600 }}>
                          {d.vizeNotu != null && d.finalNotu != null
                            ? (d.vizeNotu * 0.4 + d.finalNotu * 0.6).toFixed(1)
                            : '-'}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <GradeBadge grade={d.harfNotu} />
                        </td>
                        <td style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                          {d.katsayi != null ? Number(d.katsayi).toFixed(2) : '-'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span className={`badge ${durumBadge}`}>
                            {durum}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <EmptyState title="Veri Bulunamadı" message="Lütfen geçerli bir öğrenci seçiniz." />
      )}
    </div>
  );
};

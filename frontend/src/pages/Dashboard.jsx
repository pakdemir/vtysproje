import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  GraduationCap,
  BookOpen,
  Building2,
  GitFork,
  Calendar,
  Database,
  CheckCircle2,
  FileText,
  Search,
  Award,
  CalendarRange,
  Clock,
  HardDrive,
  UserPlus,
  ClipboardCheck,
  ChevronRight
} from 'lucide-react';
import { StatCard } from '../components/common/StatCard';
import { Card, CardHeader, CardBody } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';

export const Dashboard = () => {
  const { displayName, roleLabel, activeDonemLabel, backupPath, isAdmin } = useAuth();
  const [stats, setStats] = useState({
    ogrenciSayisi: 0,
    akademisyenSayisi: 0,
    dersSayisi: 0,
    bolumSayisi: 0,
    fakulteSayisi: 0
  });
  const [recentStudents, setRecentStudents] = useState([]);
  const [bolumStats, setBolumStats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [ogrRes, akadRes, dersRes, bolumRes, fakRes, bolumStatRes] = await Promise.all([
          api.get('/ogrenci'),
          api.get('/akademisyen'),
          api.get('/ders'),
          api.get('/bolum'),
          api.get('/fakulte'),
          api.get('/raporlar/bolum-istatistik').catch(() => ({ data: [] }))
        ]);

        const ogrenciList = ogrRes.data?.items || (Array.isArray(ogrRes.data) ? ogrRes.data : []);
        const totalOgrenci = ogrRes.data?.totalCount ?? ogrenciList.length;

        setStats({
          ogrenciSayisi: totalOgrenci,
          akademisyenSayisi: akadRes.data?.length || 0,
          dersSayisi: dersRes.data?.length || 0,
          bolumSayisi: bolumRes.data?.length || 0,
          fakulteSayisi: fakRes.data?.length || 0
        });

        setRecentStudents(ogrenciList.slice(0, 10));
        setBolumStats(bolumStatRes.data || []);
      } catch (err) {
        console.error('Dashboard verileri alınamadı:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const todayStr = new Date().toLocaleDateString('tr-TR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  if (loading) return <Loading message="Akademik yönetim paneli hazırlanıyor..." />;

  const hasBolumDistribution = bolumStats.length > 0 && stats.ogrenciSayisi > 0;

  return (
    <div>
      {/* Üst Hoş Geldiniz Banner */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)',
          color: '#FFFFFF',
          padding: '24px 28px',
          marginBottom: '24px',
          border: 'none',
          boxShadow: 'var(--shadow-md)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'rgba(255, 255, 255, 0.12)', padding: '4px 10px', borderRadius: 'var(--radius-full)', fontSize: '12px', fontWeight: 500 }}>
                <Calendar size={13} />
                <span>{todayStr}</span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 'var(--radius-full)', fontSize: '11.5px', fontWeight: 600, backgroundColor: isAdmin ? 'rgba(239, 68, 68, 0.25)' : 'rgba(56, 189, 248, 0.22)', color: '#F8FAFC', border: '1px solid rgba(255, 255, 255, 0.2)' }}>
                {roleLabel}
              </span>
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
              Hoş Geldiniz, {displayName}
            </h1>
            <p style={{ fontSize: '13.5px', color: '#CBD5E1', marginTop: '4px', maxWidth: '600px' }}>
              Düzce Üniversitesi Öğrenci Bilgi Sistemi (OBS) kurumsal yönetim ve analiz paneli.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 16px',
              textAlign: 'right'
            }}>
              <div style={{ fontSize: '11px', color: '#CBD5E1', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Aktif Dönem</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF' }}>{activeDonemLabel}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 5 Ayrı Ana Metrik Kartı */}
      <div className="stats-grid">
        <StatCard
          title="Öğrenciler"
          value={stats.ogrenciSayisi}
          icon={<Users size={22} />}
          iconBg="#EFF6FF"
          iconColor="#1D4ED8"
          footer="Aktif kayıtlı öğrenci"
        />

        <StatCard
          title="Akademisyenler"
          value={stats.akademisyenSayisi}
          icon={<GraduationCap size={22} />}
          iconBg="#F0FDF4"
          iconColor="#15803D"
          footer="Görevli öğretim elemanı"
        />

        <StatCard
          title="Dersler"
          value={stats.dersSayisi}
          icon={<BookOpen size={22} />}
          iconBg="#F5F3FF"
          iconColor="#6D28D9"
          footer="Açılan müfredat dersi"
        />

        <StatCard
          title="Bölümler"
          value={stats.bolumSayisi}
          icon={<GitFork size={22} />}
          iconBg="#FEF3C7"
          iconColor="#B45309"
          footer="Akademik program"
        />

        <StatCard
          title="Fakülteler"
          value={stats.fakulteSayisi}
          icon={<Building2 size={22} />}
          iconBg="#E0F2FE"
          iconColor="#0369A1"
          footer="Üniversite birimi"
        />
      </div>

      {/* Hızlı Eylem Kısayolları */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>
          Hızlı İşlemler
        </div>
        <div className="quick-actions-grid">
          <Link
            to="/ogrenciler"
            className="card"
            style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}
          >
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <UserPlus size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>Öğrenci Yönetimi</div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Kayıt & CSV İçe Aktar</div>
            </div>
          </Link>

          <Link
            to="/ders-kayitlari"
            className="card"
            style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}
          >
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ClipboardCheck size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>Not Girişi</div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Vize & Final Notları</div>
            </div>
          </Link>

          <Link
            to="/ders-programi"
            className="card"
            style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}
          >
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#F5F3FF', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Clock size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>Ders Programı</div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Haftalık Matris Çizelge</div>
            </div>
          </Link>

          <Link
            to="/raporlar/transkript"
            className="card"
            style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}
          >
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#F0F9FF', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <FileText size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>Transkript & GANO</div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>PDF / Excel Not Dökümü</div>
            </div>
          </Link>

          {isAdmin && (
            <Link
              to="/yedekleme"
              className="card"
              style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}
            >
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <HardDrive size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>Veritabanı Yedeği</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {backupPath || 'Yedekleme ve Kurtarma'}
                </div>
              </div>
            </Link>
          )}
        </div>
      </div>

      {/* İki Sütunlu Detay Alanı */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>

        {/* Sol Sütun: Son Eklenen Öğrenciler & Bölüm Dağılımı */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Son Kayıtlar (Kart içi kaydırılabilir + sabit başlık) */}
          <Card>
            <CardHeader
              title="Son Eklenen Öğrenciler"
              subtitle="Sisteme en son kaydedilen öğrenciler"
              icon={<Users size={18} />}
              action={
                <Link to="/ogrenciler" className="btn btn-outline btn-xs">
                  Tümünü Gör <ChevronRight size={13} />
                </Link>
              }
            />
            {recentStudents.length === 0 ? (
              <EmptyState
                title="Henüz Öğrenci Kaydı Yok"
                message="Sistemde kayıtlı öğrenci bulunmuyor. Öğrenci Yönetimi sayfasından yeni kayıt ekleyebilirsiniz."
              />
            ) : (
              <div className="table-scroll-container">
                <table className="table table-sticky-header">
                  <thead>
                    <tr>
                      <th>Öğrenci No</th>
                      <th>Ad Soyad</th>
                      <th>Bölüm</th>
                      <th style={{ textAlign: 'right' }}>Kayıt Tarihi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentStudents.map((o) => (
                      <tr key={o.ogrenciID || o.ogrenciId}>
                        <td><span className="badge badge-info">{o.ogrenciNo}</span></td>
                        <td><strong>{o.ad} {o.soyad}</strong></td>
                        <td style={{ color: 'var(--text-muted)' }}>{o.bolumAdi}</td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-subtle)' }}>
                          {o.kayitTarihi ? new Date(o.kayitTarihi).toLocaleDateString('tr-TR') : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Bölüm Öğrenci Sayıları Özeti */}
          <Card>
            <CardHeader
              title="Bölüm Öğrenci Dağılımı"
              subtitle="Bölümlere göre aktif kayıtlı öğrenci oranı"
              icon={<Building2 size={18} />}
              action={
                <Link to="/raporlar/bolum-istatistik" className="btn btn-outline btn-xs">
                  Detaylı İstatistik <ChevronRight size={13} />
                </Link>
              }
            />
            <CardBody>
              {!hasBolumDistribution ? (
                <EmptyState
                  title="Dağılım Verisi Bulunmuyor"
                  message="Bölüm dağılımını görüntülemek için en az bir öğrenci ve bölüm kaydı olmalıdır."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {bolumStats.slice(0, 5).map((b, idx) => {
                    const ogrCount = b.toplamOgrenciSayisi ?? b.ogrenciSayisi ?? 0;
                    const pct = stats.ogrenciSayisi > 0 ? ((ogrCount / stats.ogrenciSayisi) * 100).toFixed(0) : 0;
                    return (
                      <div key={b.bolumID || idx}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 500, color: 'var(--text-heading)' }}>{b.bolumAdi}</span>
                          <span style={{ color: 'var(--text-muted)' }}>{ogrCount} Öğrenci (%{pct})</span>
                        </div>
                        <div style={{ height: '6px', backgroundColor: '#E2E8F0', borderRadius: '3px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              backgroundColor: idx === 0 ? '#1D4ED8' : idx === 1 ? '#0D9488' : idx === 2 ? '#7C3AED' : '#F59E0B',
                              borderRadius: '3px'
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Sağ Sütun: Raporlama Modülleri & Yalnızca Admin Sistem Bilgisi */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Raporlar Kartı */}
          <Card>
            <CardHeader
              title="Raporlama Modülleri"
              subtitle="Akademik analiz ve dışa aktarım (PDF / Excel) ekranları"
              icon={<Award size={18} />}
            />
            <CardBody style={{ padding: '12px 16px' }}>
              {stats.dersSayisi === 0 && stats.ogrenciSayisi === 0 ? (
                <EmptyState
                  title="Raporlanacak Veri Yok"
                  message="Raporları oluşturabilmek için sisteme öğrenci ve ders kaydı ekleyin."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <Link
                    to="/raporlar/ogrenci-ara"
                    className="card"
                    style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Search size={16} color="var(--brand)" />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>1. Öğrenci Arama Raporu</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Ad ve soyada göre öğrenci listeleme</div>
                      </div>
                    </div>
                    <ChevronRight size={15} color="#94A3B8" />
                  </Link>

                  <Link
                    to="/raporlar/transkript"
                    className="card"
                    style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <FileText size={16} color="#059669" />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>2. Öğrenci Transkripti ve GANO</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Resmi not dökümü ve genel ortalama hesabı</div>
                      </div>
                    </div>
                    <ChevronRight size={15} color="#94A3B8" />
                  </Link>

                  <Link
                    to="/raporlar/bolum-istatistik"
                    className="card"
                    style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Award size={16} color="#7C3AED" />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>3. Bölüm İstatistikleri Raporu</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Bölüm bazlı öğrenci, ders ve başarı özeti</div>
                      </div>
                    </div>
                    <ChevronRight size={15} color="#94A3B8" />
                  </Link>

                  <Link
                    to="/raporlar/ders-basari"
                    className="card"
                    style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <CheckCircle2 size={16} color="#D97706" />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>4. Ders Başarı Oranları</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Geçen/kalan sayıları ve sınıf ortalamaları</div>
                      </div>
                    </div>
                    <ChevronRight size={15} color="#94A3B8" />
                  </Link>

                  <Link
                    to="/raporlar/akademisyen-program"
                    className="card"
                    style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <CalendarRange size={16} color="#0284C7" />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>5. Akademisyen Haftalık Programı</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Öğretim elemanı haftalık ders ve derslik çizelgesi</div>
                      </div>
                    </div>
                    <ChevronRight size={15} color="#94A3B8" />
                  </Link>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Sistem & Veritabanı Bilgi Kartı (Yalnızca Admin rolüne görünür) */}
          {isAdmin && (
            <Card>
              <CardHeader
                title="Sistem Altyapısı ve Güvenlik"
                icon={<Database size={18} />}
              />
              <CardBody>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Veritabanı Motoru:</span>
                    <strong>Microsoft SQL Server</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Sunucu Altyapısı:</span>
                    <strong>.NET 8.0 ASP.NET Core API</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Aktif Yedekleme Dizini:</span>
                    <code>{backupPath || 'Yapılandırılmadı'}</code>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Denetim İzi (Audit):</span>
                    <Badge variant="success" dot>Aktif (Silinen Kayıt Arşivi)</Badge>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

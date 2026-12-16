import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const routeNameMap = {
  'ogrenciler': 'Öğrenciler',
  'akademisyenler': 'Akademisyenler',
  'fakulteler': 'Fakülteler',
  'bolumler': 'Bölümler',
  'dersler': 'Dersler',
  'donemler': 'Dönemler',
  'ders-programi': 'Ders Programı',
  'ders-kayitlari': 'Ders Kayıtları & Notlar',
  'silinen-kayitlar': 'Silinmiş Kayıtlar (Audit)',
  'kullanicilar': 'Kullanıcı Yönetimi',
  'yedekleme': 'Veritabanı Yedekleme',
  'raporlar': 'Raporlar',
  'ogrenci-ara': 'Öğrenci Arama Raporu',
  'transkript': 'Transkript & GANO Raporu',
  'bolum-istatistik': 'Bölüm İstatistik Raporu',
  'ders-basari': 'Ders Başarı Oranları Raporu',
  'akademisyen-program': 'Akademisyen Programı Raporu'
};

export const Breadcrumbs = () => {
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter((x) => x);

  if (pathnames.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
        <Home size={14} />
        <span>Ana Sayfa</span>
      </div>
    );
  }

  return (
    <nav style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
      <Link to="/" style={{ display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }} title="Ana Sayfa">
        <Home size={14} />
      </Link>

      {pathnames.map((name, index) => {
        const routeTo = `/${pathnames.slice(0, index + 1).join('/')}`;
        const isLast = index === pathnames.length - 1;
        const displayName = routeNameMap[name] || name;

        return (
          <React.Fragment key={routeTo}>
            <ChevronRight size={13} style={{ color: '#CBD5E1' }} />
            {isLast ? (
              <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                {displayName}
              </span>
            ) : (
              <Link to={routeTo} style={{ color: 'var(--text-muted)' }}>
                {displayName}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

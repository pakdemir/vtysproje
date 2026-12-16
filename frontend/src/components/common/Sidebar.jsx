import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Building2,
  GitFork,
  BookOpen,
  Calendar,
  Clock,
  ClipboardCheck,
  Archive,
  Search,
  FileText,
  BarChart2,
  Award,
  CalendarRange,
  ShieldCheck,
  HardDrive,
  LogOut,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export const Sidebar = ({ isOpen, onClose, isCollapsed, onToggleCollapse }) => {
  const { displayName, roleLabel, userInitials, logout, isAdmin } = useAuth();

  const navItemClass = ({ isActive }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 12px',
    borderRadius: 'var(--radius-md)',
    fontSize: '13px',
    fontWeight: isActive ? 600 : 400,
    color: isActive ? '#FFFFFF' : '#CBD5E1',
    backgroundColor: isActive ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
    textDecoration: 'none',
    transition: 'background-color 0.15s ease, color 0.15s ease'
  });

  const sectionTitleStyle = {
    fontSize: '11px',
    fontWeight: 700,
    color: '#A8B8CC', // WCAG AA uyumlu (> 8.4:1 kontrast @ #0B132B)
    padding: '14px 10px 4px',
    textTransform: 'uppercase',
    letterSpacing: '0.06em'
  };

  return (
    <>
      {/* Mobil Karartma Perdesi */}
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}

      <aside
        className={`sidebar ${isOpen ? 'open' : ''}`}
        style={{
          width: isCollapsed ? 'var(--sidebar-width-collapsed)' : 'var(--sidebar-width)',
          backgroundColor: '#0B132B',
          color: '#F1F5F9',
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
          transition: 'width 0.2s ease, transform 0.2s ease',
          zIndex: 45
        }}
      >
        {/* Üniversite Logo ve Başlık */}
        <div style={{
          padding: isCollapsed ? '18px 12px' : '20px 18px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: '#0284C7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '16px',
              color: '#FFFFFF',
              boxShadow: '0 2px 4px rgba(2, 132, 199, 0.3)'
            }}>
              OBS
            </div>
            {!isCollapsed && (
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, letterSpacing: '-0.2px', color: '#FFFFFF' }}>
                  DÜZCE ÜNİVERSİTESİ
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
                  Öğrenci Bilgi Sistemi
                </div>
              </div>
            )}
          </div>

          {!isCollapsed && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="btn btn-ghost btn-xs"
              style={{ color: '#94A3B8', padding: '4px' }}
              title="Kenar Çubuğunu Daralt"
            >
              <ChevronLeft size={16} />
            </button>
          )}
        </div>

        {/* Menü Öğeleri Listesi */}
        <div style={{ padding: '14px 10px', display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, overflowY: 'auto' }}>
          
          {/* GENEL BAKIŞ */}
          <NavLink to="/" end style={navItemClass} title="Ana Sayfa" onClick={onClose}>
            <LayoutDashboard size={18} />
            {!isCollapsed && <span>Ana Sayfa</span>}
          </NavLink>

          {/* AKADEMİK YÖNETİM */}
          {!isCollapsed ? (
            <div style={sectionTitleStyle}>
              Akademik Modüller
            </div>
          ) : (
            <div style={{ height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)', margin: '8px 4px' }} />
          )}

          <NavLink to="/ogrenciler" style={navItemClass} title="Öğrenciler" onClick={onClose}>
            <Users size={18} />
            {!isCollapsed && <span>Öğrenciler</span>}
          </NavLink>

          <NavLink to="/akademisyenler" style={navItemClass} title="Akademisyenler" onClick={onClose}>
            <GraduationCap size={18} />
            {!isCollapsed && <span>Akademisyenler</span>}
          </NavLink>

          <NavLink to="/fakulteler" style={navItemClass} title="Fakülteler" onClick={onClose}>
            <Building2 size={18} />
            {!isCollapsed && <span>Fakülteler</span>}
          </NavLink>

          <NavLink to="/bolumler" style={navItemClass} title="Bölümler" onClick={onClose}>
            <GitFork size={18} />
            {!isCollapsed && <span>Bölümler</span>}
          </NavLink>

          <NavLink to="/dersler" style={navItemClass} title="Dersler" onClick={onClose}>
            <BookOpen size={18} />
            {!isCollapsed && <span>Dersler</span>}
          </NavLink>

          <NavLink to="/donemler" style={navItemClass} title="Dönemler" onClick={onClose}>
            <Calendar size={18} />
            {!isCollapsed && <span>Dönemler</span>}
          </NavLink>

          <NavLink to="/ders-programi" style={navItemClass} title="Ders Programı" onClick={onClose}>
            <Clock size={18} />
            {!isCollapsed && <span>Ders Programı</span>}
          </NavLink>

          <NavLink to="/ders-kayitlari" style={navItemClass} title="Ders Kayıt & Notlar" onClick={onClose}>
            <ClipboardCheck size={18} />
            {!isCollapsed && <span>Ders Kayıt & Notlar</span>}
          </NavLink>

          {/* RAPORLAR */}
          {!isCollapsed ? (
            <div style={sectionTitleStyle}>
              Raporlama ve Analiz
            </div>
          ) : (
            <div style={{ height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)', margin: '8px 4px' }} />
          )}

          <NavLink to="/raporlar/ogrenci-ara" style={navItemClass} title="1. Öğrenci Arama" onClick={onClose}>
            <Search size={18} />
            {!isCollapsed && <span>1. Öğrenci Arama</span>}
          </NavLink>

          <NavLink to="/raporlar/transkript" style={navItemClass} title="2. Transkript & GANO" onClick={onClose}>
            <FileText size={18} />
            {!isCollapsed && <span>2. Transkript & GANO</span>}
          </NavLink>

          <NavLink to="/raporlar/bolum-istatistik" style={navItemClass} title="3. Bölüm İstatistikleri" onClick={onClose}>
            <BarChart2 size={18} />
            {!isCollapsed && <span>3. Bölüm İstatistikleri</span>}
          </NavLink>

          <NavLink to="/raporlar/ders-basari" style={navItemClass} title="4. Ders Başarı Oranları" onClick={onClose}>
            <Award size={18} />
            {!isCollapsed && <span>4. Ders Başarı Analizi</span>}
          </NavLink>

          <NavLink to="/raporlar/akademisyen-program" style={navItemClass} title="5. Akademisyen Programı" onClick={onClose}>
            <CalendarRange size={18} />
            {!isCollapsed && <span>5. Akademisyen Çizelgesi</span>}
          </NavLink>

          {/* SİSTEM YÖNETİMİ */}
          {!isCollapsed ? (
            <div style={sectionTitleStyle}>
              Denetim ve Sistem
            </div>
          ) : (
            <div style={{ height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)', margin: '8px 4px' }} />
          )}

          <NavLink to="/silinen-kayitlar" style={navItemClass} title="Silinmiş Kayıtlar (Audit)" onClick={onClose}>
            <Archive size={18} />
            {!isCollapsed && <span>Silinen Kayıtlar (Audit)</span>}
          </NavLink>

          {isAdmin && (
            <>
              <NavLink to="/kullanicilar" style={navItemClass} title="Kullanıcı Yönetimi" onClick={onClose}>
                <ShieldCheck size={18} />
                {!isCollapsed && <span>Kullanıcı Yönetimi</span>}
              </NavLink>

              <NavLink to="/yedekleme" style={navItemClass} title="Veritabanı Yedekle" onClick={onClose}>
                <HardDrive size={18} />
                {!isCollapsed && <span>Veritabanı Yedekleme</span>}
              </NavLink>
            </>
          )}
        </div>

        {/* Alt Kullanıcı Kartı */}
        <div style={{
          padding: isCollapsed ? '12px 6px' : '14px 16px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          backgroundColor: 'rgba(0, 0, 0, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between'
        }}>
          {!isCollapsed ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: '#1E293B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                  fontSize: '12px',
                  color: '#FFFFFF'
                }}>
                  {userInitials}
                </div>
                <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {displayName}
                  </div>
                  <div style={{ fontSize: '11px', color: '#CBD5E1' }}>
                    {roleLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="btn btn-ghost btn-xs"
                style={{ color: '#EF4444', padding: '4px' }}
                title="Çıkış Yap"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="btn btn-ghost btn-xs"
              style={{ color: '#94A3B8', padding: '4px' }}
              title="Genişlet"
            >
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

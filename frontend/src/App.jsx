import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/common/Toast';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Ortak bileşenler
import { Navbar } from './components/common/Navbar';
import { Sidebar } from './components/common/Sidebar';

// Sayfalar
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Ogrenciler } from './pages/Ogrenciler';
import { Akademisyenler } from './pages/Akademisyenler';
import { Fakulteler } from './pages/Fakulteler';
import { Bolumler } from './pages/Bolumler';
import { Dersler } from './pages/Dersler';
import { Donemler } from './pages/Donemler';
import { DersProgrami } from './pages/DersProgrami';
import { DersKayitlari } from './pages/DersKayitlari';
import { SilinenKayitlar } from './pages/SilinenKayitlar';
import { Kullanicilar } from './pages/Kullanicilar';
import { Yedekleme } from './pages/Yedekleme';

// Rapor Sayfaları
import { OgrenciAramaRaporu } from './pages/reports/OgrenciAramaRaporu';
import { TranskriptRaporu } from './pages/reports/TranskriptRaporu';
import { BolumIstatistikRaporu } from './pages/reports/BolumIstatistikRaporu';
import { DersBasariRaporu } from './pages/reports/DersBasariRaporu';
import { AkademisyenProgramRaporu } from './pages/reports/AkademisyenProgramRaporu';

// Kimlik doğrulama zorunlu düzen (Layout)
const ProtectedLayout = () => {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: '#F8FAFC' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '36px', height: '36px', border: '3px solid #E2E8F0', borderTopColor: 'var(--brand)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
          <div style={{ fontSize: '14px', color: '#64748B' }}>Oturum doğrulanıyor...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app-layout">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
      />
      <div className="main-wrapper">
        <Navbar onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
        <main className="page-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

// Sadece Admin Rolü İçin Koruma
const AdminRoute = ({ children }) => {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }
  return children;
};

// Giriş yapmış kullanıcıyı dashboard'a yönlendir
const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return children;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              {/* Açık Rota: Giriş */}
              <Route
                path="/login"
                element={
                  <PublicRoute>
                    <Login />
                  </PublicRoute>
                }
              />

              {/* Korumalı Rotalar */}
              <Route element={<ProtectedLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/ogrenciler" element={<Ogrenciler />} />
                <Route path="/akademisyenler" element={<Akademisyenler />} />
                <Route path="/fakulteler" element={<Fakulteler />} />
                <Route path="/bolumler" element={<Bolumler />} />
                <Route path="/dersler" element={<Dersler />} />
                <Route path="/donemler" element={<Donemler />} />
                <Route path="/ders-programi" element={<DersProgrami />} />
                <Route path="/ders-kayitlari" element={<DersKayitlari />} />
                <Route path="/silinen-kayitlar" element={<SilinenKayitlar />} />

                {/* 5 Rapor */}
                <Route path="/raporlar/ogrenci-ara" element={<OgrenciAramaRaporu />} />
                <Route path="/raporlar/transkript" element={<TranskriptRaporu />} />
                <Route path="/raporlar/bolum-istatistik" element={<BolumIstatistikRaporu />} />
                <Route path="/raporlar/ders-basari" element={<DersBasariRaporu />} />
                <Route path="/raporlar/akademisyen-program" element={<AkademisyenProgramRaporu />} />

                {/* Yönetim Rotaları (Admin) */}
                <Route
                  path="/kullanicilar"
                  element={
                    <AdminRoute>
                      <Kullanicilar />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/yedekleme"
                  element={
                    <AdminRoute>
                      <Yedekleme />
                    </AdminRoute>
                  }
                />
              </Route>

              {/* Bilinmeyen rotaları ana sayfaya yönlendir */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

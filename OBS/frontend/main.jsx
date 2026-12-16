import React, { Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, getAuthState, hydrateAuthSession, Icon, isAuthenticated, logoutSession, setAuthSession } from './api.jsx';
import { Login } from './Login.jsx';
import { validateStudentPassword } from './StudentPasswordModal.jsx';
import './style.css';

const StudentApp = React.lazy(() => import('./StudentApp.jsx'));
const StaffAdminApp = React.lazy(() => import('./StaffAdminApp.jsx'));

// OBS'nin kendi origin'indeki eski PWA kayıtlarını temizle; başka portlara dokunma.
if (location.origin === 'http://localhost:5273' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations()
    .then(registrations => Promise.all(registrations.map(registration => registration.unregister())))
    .catch(error => console.warn('OBS service worker temizliği başarısız:', error));
  if ('caches' in window) {
    void caches.keys()
      .then(keys => Promise.all(keys.map(key => caches.delete(key))))
      .catch(error => console.warn('OBS önbelleği temizlenemedi:', error));
  }
}

function ChangePassword() {
  const [cur, C] = useState(''), [nxt, N] = useState(''), [rep, R] = useState(''), [err, E] = useState(''), [saving, S] = useState(false), nav = useNavigate();
  const auth = getAuthState();
  if (!isAuthenticated()) return <Navigate to="/giris" replace />;
  async function submit(e) {
    e.preventDefault(); E('');
    const validation = validateStudentPassword(nxt, rep);
    if (!validation.valid) { E(validation.error); return; }
    S(true);
    try {
      const r = await api.post('/auth/sifre-degistir', { mevcutSifre: cur, yeniSifre: nxt });
      setAuthSession({ ...auth, token: r.data?.token || auth.token, mustChangePassword: false });
      nav(auth.rol === 'Student' ? '/ogrenci' : '/', { replace: true });
    } catch (ex) {
      if (!ex.response || ex.code === 'ECONNABORTED' || ex.response.status >= 500) E('Sunucuya bağlanılamadı. Lütfen daha sonra tekrar deneyin.');
      else if (ex.response.status === 401) E('Mevcut parola hatalı.');
      else E(ex.response.data?.hata || 'Parola güncellenemedi.');
    } finally { S(false); }
  }
  return <main className="login">
    <section className="login-card" aria-label="İlk Giriş Parola Değiştirme">
      <div className="login-header">
        <div className="login-icon" aria-hidden="true"><Icon name="shield" /></div>
        <h1>PAROLA DEĞİŞTİRME</h1>
        <p className="login-subtitle">Devam etmeden önce yeni bir parola belirlemeniz gerekmektedir.</p>
      </div>
      <form className="login-form" onSubmit={submit}>
        <div className="login-field">
          <label htmlFor="cp-current">Mevcut Parola <span className="req" aria-hidden="true">*</span></label>
          <div className="login-input-wrap"><input id="cp-current" type="password" required autoComplete="current-password" value={cur} onChange={e => C(e.target.value)} style={{ paddingLeft: '12px' }} /></div>
        </div>
        <div className="login-field">
          <label htmlFor="cp-new">Yeni Parola <span className="req" aria-hidden="true">*</span></label>
          <div className="login-input-wrap"><input id="cp-new" type="password" required minLength={8} autoComplete="new-password" value={nxt} onChange={e => N(e.target.value)} style={{ paddingLeft: '12px' }} /></div>
        </div>
        <div className="login-field">
          <label htmlFor="cp-repeat">Yeni Parola (Tekrar) <span className="req" aria-hidden="true">*</span></label>
          <div className="login-input-wrap"><input id="cp-repeat" type="password" required minLength={8} autoComplete="new-password" value={rep} onChange={e => R(e.target.value)} style={{ paddingLeft: '12px' }} /></div>
        </div>
        {err && <div className="login-alert" role="alert"><span>{err}</span></div>}
        <button type="submit" className="login-submit" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Parolayı Güncelle ve Devam Et'}</button>
      </form>
      <div className="login-quick">
        <button type="button" className="login-quick-btn" onClick={() => logoutSession()}>Çıkış Yap</button>
      </div>
    </section>
  </main>;
}

function ForbiddenPage() {
  const rol = getAuthState().rol;
  const homePath = rol === 'Student' ? '/ogrenci' : '/';
  return <main className="login">
    <section className="login-card forbidden-card" role="alert" aria-label="403 Yetkisiz Erişim">
      <div className="login-header">
        <div className="forbidden-icon" aria-hidden="true"><Icon name="lock" /></div>
        <span className="forbidden-code">HTTP 403</span>
        <h1>Yetkiniz yok</h1>
        <p className="login-subtitle">Bu sayfaya veya işlem alanına erişim yetkiniz bulunmamaktadır.</p>
      </div>
      <div className="forbidden-actions">
        <Link className="login-submit forbidden-link" to={homePath}>Yetkili Olduğunuz Panele Dön</Link>
        <button type="button" className="login-quick-btn" onClick={() => logoutSession()}>Farklı Hesapla Giriş Yap</button>
      </div>
    </section>
  </main>;
}

function LoadingFallback() {
  return <main className="login"><section className="login-card"><p className="empty">Modül yükleniyor…</p></section></main>;
}

function RequireStudent() {
  const auth = getAuthState();
  if (!isAuthenticated()) return <Navigate to="/giris" replace />;
  if (auth.mustChangePassword) return <Navigate to="/sifre-degistir" replace />;
  if (auth.rol !== 'Student') return <ForbiddenPage />;
  return <Suspense fallback={<LoadingFallback />}><StudentApp /></Suspense>;
}

function RequireStaffOrAdmin() {
  const auth = getAuthState();
  if (!isAuthenticated()) return <Navigate to="/giris" replace />;
  if (auth.mustChangePassword) return <Navigate to="/sifre-degistir" replace />;
  if (auth.rol === 'Student') return <ForbiddenPage />;
  return <Suspense fallback={<LoadingFallback />}><StaffAdminApp /></Suspense>;
}

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null, componentStack: '' }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) {
    const stack = info?.componentStack || '';
    this.setState({ componentStack: stack });
    console.error('OBS arayüz hatası:', error?.message || error, stack, error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    const isDev = Boolean(import.meta.env?.DEV);
    return (
      <main className="login">
        <section className="login-card" role="alert">
          <h1>Sayfa yüklenemedi</h1>
          <p>Arayüz beklenmeyen bir hatayla karşılaştı.</p>
          {isDev && (
            <details open className="error-dev-details">
              <summary>Geliştirici hata ayrıntısı</summary>
              <pre>{this.state.error?.message || String(this.state.error)}{this.state.componentStack ? `\n${this.state.componentStack}` : ''}</pre>
            </details>
          )}
          <button onClick={() => location.reload()}>Yeniden dene</button>
        </section>
      </main>
    );
  }
}

function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    hydrateAuthSession().finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  if (!ready) return <LoadingFallback />;

  return <ErrorBoundary>
    <BrowserRouter>
      <Routes>
        <Route path="/giris" element={<Login />} />
        <Route path="/sifre-degistir" element={<ChangePassword />} />
        <Route path="/yetkisiz" element={<ForbiddenPage />} />
        <Route path="/ogrenci/*" element={<RequireStudent />} />
        <Route path="/admin/*" element={<RequireStaffOrAdmin />} />
        <Route path="/staff/*" element={<RequireStaffOrAdmin />} />
        <Route path="/*" element={<RequireStaffOrAdmin />} />
      </Routes>
    </BrowserRouter>
  </ErrorBoundary>;
}

createRoot(document.getElementById('root')).render(<App />);

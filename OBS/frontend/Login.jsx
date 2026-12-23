import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setAuthSession } from './api.jsx';

export const LOGIN_HELPER_MESSAGE = 'Şifrenizi yöneticinizle iletişime geçerek güncelleyebilirsiniz.';

export function Login({ apiClient = api, onNavigate } = {}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const routerNavigate = useNavigate();
  const nav = onNavigate || routerNavigate;

  function fillCredentials(nextUsername, nextPassword) {
    setUsername(nextUsername);
    setPassword(nextPassword);
    setError('');
  }

  function handleUsernameChange(e) {
    setUsername(e.target.value);
    if (error) setError('');
  }

  function handlePasswordChange(e) {
    setPassword(e.target.value);
    if (error) setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');

    const trimmedUsername = username.trim();
    if (!password || !trimmedUsername) {
      setError(LOGIN_HELPER_MESSAGE);
      return;
    }

    setSubmitting(true);
    try {
      const r = await apiClient.post('/auth/login', { kullaniciAdi: trimmedUsername, sifre: password });
      setAuthSession({
        token: r.data.token,
        kullanici: r.data.kullanici || '',
        rol: r.data.rol,
        mustChangePassword: Boolean(r.data.mustChangePassword),
        yetkiler: r.data.yetkiler || []
      });
      if (r.data.mustChangePassword) nav('/sifre-degistir');
      else if (r.data.rol === 'Student') nav('/ogrenci');
      else nav('/');
    } catch (err) {
      if (!err.response || err.code === 'ECONNABORTED' || err.response.status >= 500) {
        setError('Sunucuya bağlanılamadı. Lütfen daha sonra tekrar deneyin.');
      } else if (err.response.status === 401 || err.response.data?.code === 'AUTH_FAILED') {
        setError(LOGIN_HELPER_MESSAGE);
      } else if (err.response.status === 429 || err.response.data?.code === 'RATE_LIMITED') {
        setError(err.response.data?.hata || 'Çok fazla giriş denemesi yapıldı. Lütfen kısa süre sonra tekrar deneyin.');
      } else {
        setError(`Giriş isteği işlenemedi (HTTP ${err.response.status}).`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="login">
    <section className="login-card" aria-label="Kurumsal Giriş">
      <div className="login-header">
        <div className="login-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
          </svg>
        </div>
        <h1>DÜZCE ÜNİVERSİTESİ</h1>
        <p className="login-subtitle">Öğrenci Bilgi Sistemi (OBS) Kurumsal Giriş</p>
      </div>
      <form className="login-form" onSubmit={submit} noValidate>
        <div className="login-field">
          <label htmlFor="login-username">Öğrenci Numarası / Kullanıcı Adı <span className="req" aria-hidden="true">*</span></label>
          <div className="login-input-wrap">
            <span className="login-field-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </span>
            <input
              id="login-username"
              name="kullaniciAdi"
              type="text"
              autoComplete="username"
              placeholder="Kullanıcı adınızı giriniz"
              value={username}
              onChange={handleUsernameChange}
            />
          </div>
        </div>
        <div className="login-field">
          <label htmlFor="login-password">Parola <span className="req" aria-hidden="true">*</span></label>
          <div className="login-input-wrap">
            <span className="login-field-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <input
              id="login-password"
              name="sifre"
              type="password"
              autoComplete="current-password"
              placeholder="Parolanızı giriniz"
              value={password}
              onChange={handlePasswordChange}
            />
          </div>
        </div>
        <button type="submit" className="login-submit" disabled={submitting}>
          <span>{submitting ? 'Giriş Yapılıyor…' : 'Sisteme Giriş Yap'}</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </button>
        {error && <div className="login-alert" role="alert" aria-live="polite" data-testid="login-helper-alert">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>}
      </form>
      {import.meta.env.DEV && (
        <div className="login-quick">
          <p className="login-quick-title">Hızlı Test Giriş Seçenekleri:</p>
          <div className="login-quick-grid">
            <button type="button" className="login-quick-btn" onClick={() => fillCredentials('admin', 'Admin123!')}>Yönetici Girişi</button>
            <button type="button" className="login-quick-btn" onClick={() => fillCredentials('kullanici', 'Admin123!')}>Personel Girişi</button>
          </div>
        </div>
      )}
      <footer className="login-footer">T.C. Düzce Üniversitesi Bilgi İşlem Daire Başkanlığı © 2025-2026</footer>
    </section>
  </main>;
}

export default Login;

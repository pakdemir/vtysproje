import React, { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api, formatDate, formatSaat, getAuthState, Icon, logoutSession, renderCell, setAuthSession } from './api.jsx';
import { formatGanoDisplay } from './ganoUtils.js';
import { validateStudentPassword } from './StudentPasswordModal.jsx';

const studentNav = [
  { to: '/ogrenci', label: 'Ana Sayfa', icon: 'home', end: true },
  { to: '/ogrenci/profil', label: 'Profil Bilgileri', icon: 'user' },
  { to: '/ogrenci/ders-programi', label: 'Ders Programı', icon: 'calendar' },
  { to: '/ogrenci/notlar', label: 'Ders Kayıt & Notlar', icon: 'book' },
  { to: '/ogrenci/transkript', label: 'Transkript & GANO', icon: 'award' }
];

function getStudentCrumb(pathname) {
  if (pathname === '/ogrenci' || pathname === '/ogrenci/') return ['Öğrenci Portalı', 'Ana Sayfa'];
  const match = studentNav.find(item => !item.end && pathname.startsWith(item.to));
  return ['Öğrenci Portalı', match ? match.label : 'Sayfa'];
}

function formatDonem(d) {
  if (!d) return '—';
  const yil = `${d.Yil}-${Number(d.Yil) + 1}`;
  const yar = Number(d.Yariyil) === 1 ? 'Güz Dönemi' : Number(d.Yariyil) === 2 ? 'Bahar Dönemi' : `${d.Yariyil}. Yarıyıl`;
  return `${yil} ${yar}`;
}

export default function StudentLayout() {
  const locationObj = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [summary, setSummary] = useState(null);

  async function refreshSummary() {
    try {
      const r = await api.get('/me/ozet');
      setSummary(r.data);
    } catch {
      setSummary(null);
    }
  }

  useEffect(() => {
    refreshSummary();
  }, []);

  const profil = summary?.profil;
  const authUsername = getAuthState().kullanici || '';
  const fullName = profil ? `${profil.Ad} ${profil.Soyad}`.trim() : (authUsername || 'Öğrenci');
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'ÖG';
  const sinifText = profil?.Sinif != null ? `${profil.Sinif}. Sınıf` : 'Belirtilmemiş';
  const crumbs = getStudentCrumb(locationObj.pathname);

  return (
    <div className={`layout student-shell${collapsed ? ' sidebar-collapsed' : ''}`}>
      <aside className="student-sidebar">
        <Link className="student-brand" to="/ogrenci" aria-label="Düzce Üniversitesi Öğrenci Portalı">
          <span className="student-brand-mark"><Icon name="school" /></span>
          <span className="brand-copy">
            <strong>DÜZCE ÜNİVERSİTESİ</strong>
            <small>Öğrenci Bilgi Portalı</small>
          </span>
        </Link>

        <div className="student-id-card">
          <div className="student-id-top">
            <span className="student-id-avatar">{initials}</span>
            <div className="student-id-main">
              <strong>{fullName}</strong>
              <span className="student-no-pill">{profil?.OgrenciNo || authUsername || '—'}</span>
            </div>
          </div>
          <div className="student-id-meta">
            <div><small>Bölüm</small><span>{profil?.BolumAdi || '—'}</span></div>
            <div><small>Sınıf</small><span>{sinifText}</span></div>
          </div>
        </div>

        <nav className="side-nav" aria-label="Öğrenci Menüsü">
          <div className="student-nav-heading">ÖĞRENCİ İŞLEMLERİ</div>
          {studentNav.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={Boolean(item.end)}
              className={({ isActive }) => `student-nav-link${isActive ? ' active' : ''}`}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="student-sidebar-footer">
          <button
            type="button"
            className="student-logout-btn"
            onClick={() => logoutSession()}
          >
            <Icon name="logout" />
            <span>Güvenli Çıkış</span>
          </button>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar student-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="hamburger-btn"
              aria-label="Menüyü aç veya kapat"
              onClick={() => setCollapsed(v => !v)}
            >
              <Icon name="menu" />
            </button>
            <nav className="breadcrumb" aria-label="Konum yolu">
              {crumbs.map((c, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="crumb-sep" aria-hidden="true">›</span>}
                  <span className={i === crumbs.length - 1 ? 'crumb-current' : 'crumb-parent'}>{c}</span>
                </React.Fragment>
              ))}
            </nav>
          </div>
          <div className="topbar-right">
            <span className="student-term-badge">
              <Icon name="calendar" />
              <span>{formatDonem(summary?.aktifDonem)}</span>
            </span>
            <div className="topbar-user">
              <span className="student-topbar-avatar">{initials}</span>
              <div className="topbar-user-meta">
                <strong>{fullName}</strong>
                <small>{profil?.OgrenciNo || 'Öğrenci'}</small>
              </div>
            </div>
          </div>
        </header>

        <main className="content">
          <Routes>
            <Route index element={<StudentHome summary={summary} onRefresh={refreshSummary} />} />
            <Route path="profil" element={<StudentProfile onUpdated={refreshSummary} />} />
            <Route path="ders-programi" element={<StudentSchedule />} />
            <Route path="notlar" element={<StudentGrades />} />
            <Route path="transkript" element={<StudentTranscript />} />
            <Route path="*" element={<Navigate to="/yetkisiz" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export function StudentHome({ summary, onRefresh }) {
  const profil = summary?.profil;
  const ganoInfo = formatGanoDisplay(summary?.gano);
  const ganoObj = summary?.gano;
  const activeCourses = summary?.aktifDonemDersSayisi ?? ganoObj?.AktifDonemDersSayisi ?? summary?.dersSayisi ?? 0;
  const totalCourses = summary?.toplamDersSayisi ?? ganoObj?.ToplamDersSayisi ?? activeCourses;
  const gradedCount = summary?.kesinlesmisNotSayisi ?? ganoObj?.NotlandirilmisDersSayisi ?? 0;
  const pendingCount = summary?.bekleyenNotSayisi ?? ganoObj?.NotuGirilmemisDersSayisi ?? 0;

  const cards = [
    { label: 'AKTİF DÖNEM', value: formatDonem(summary?.aktifDonem), sub: 'Güncel eğitim dönemi', tone: 'tone-blue', icon: 'calendar', isText: false, testId: 'student-home-term' },
    { label: 'KAYITLI DERS', value: summary?.dersSayisi ?? activeCourses ?? '—', sub: totalCourses > activeCourses ? `Aktif dönem · Toplam ${totalCourses} kayıt` : 'Aktif dönem dersleri', tone: 'tone-teal', icon: 'book', isText: false, testId: 'student-home-courses' },
    { label: 'KESİNLEŞMİŞ NOT', value: ganoObj || summary?.kesinlesmisNotSayisi != null ? gradedCount : '—', sub: ganoObj ? `${ganoObj.HesaplananKredi ?? 0} kredi hesaplandı` : 'Geçmiş dönem dersleri', tone: 'tone-blue', icon: 'award', isText: false, testId: 'student-home-graded' },
    { label: 'BEKLEYEN NOT', value: ganoObj || summary?.bekleyenNotSayisi != null ? pendingCount : '—', sub: pendingCount > 0 ? 'Not girişi bekleyen dersler' : 'Bekleyen not yok', tone: 'tone-amber', icon: 'calendar', isText: false, testId: 'student-home-pending' },
    { label: 'GANO', value: ganoInfo.value, sub: ganoInfo.sub, tone: 'tone-indigo', icon: 'award', isText: ganoInfo.isEmptyState, testId: 'student-home-gano' }
  ];

  return (
    <>
      <section className="page-header">
        <div className="page-title-wrap">
          <span className="page-icon student-page-icon"><Icon name="home" /></span>
          <div>
            <h1>Hoş Geldiniz{profil ? `, ${profil.Ad} ${profil.Soyad}` : ''}</h1>
            <p className="page-desc">Akademik bilgilerinize, haftalık ders programınıza ve not özetlerinize buradan ulaşabilirsiniz.</p>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn-outline" onClick={onRefresh}>
            <Icon name="refresh" /><span>Yenile</span>
          </button>
        </div>
      </section>

      <section className="summary-grid student-summary-5">
        {cards.map(c => (
          <article key={c.label} className="summary-card">
            <div className="summary-top">
              <span className="summary-label">{c.label}</span>
              <span className={`summary-icon ${c.tone}`}><Icon name={c.icon} /></span>
            </div>
            <div className={`summary-value student-summary-val${c.isText ? ' summary-value-text' : ''}`} data-testid={c.testId}>{c.value}</div>
            <div className="summary-sub">{c.sub}</div>
          </article>
        ))}
      </section>

      {ganoInfo.warning && (
        <p className="warning-banner" role="status" data-testid="student-gano-warning">
          {ganoInfo.warning}
        </p>
      )}

      <article className="panel-card">
        <div className="panel-card-head">
          <h2>Hızlı Erişim</h2>
          <span className="panel-chip">Öğrenci İşlemleri</span>
        </div>
        <div className="quick-links-grid">
          <Link className="quick-link-card" to="/ogrenci/ders-programi">
            <span className="quick-link-icon"><Icon name="calendar" /></span>
            <div><strong>Ders Programı</strong><p>Haftalık ders gün, saat, derslik ve öğretim elemanı bilgilerinizi görüntüleyin.</p></div>
          </Link>
          <Link className="quick-link-card" to="/ogrenci/notlar">
            <span className="quick-link-icon"><Icon name="book" /></span>
            <div><strong>Ders Kayıt & Notlar</strong><p>Kayıtlı olduğunuz derslerin vize, final ve harf notu durumlarını inceleyin.</p></div>
          </Link>
          <Link className="quick-link-card" to="/ogrenci/transkript">
            <span className="quick-link-icon"><Icon name="award" /></span>
            <div><strong>Transkript & GANO</strong><p>Kredi, AKTS ve genel ağırlıklı not ortalaması özetinize erişin.</p></div>
          </Link>
        </div>
      </article>
    </>
  );
}

export function StudentProfile({ onUpdated, apiClient = api } = {}) {
  const [profil, setProfil] = useState(null);
  const [email, setEmail] = useState('');
  const [telefon, setTelefon] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactErr, setContactErr] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [repPw, setRepPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  async function load() {
    try {
      const r = await apiClient.get('/me/profil');
      setProfil(r.data);
      setEmail(r.data.Email || '');
      setTelefon(r.data.Telefon || '');
    } catch {
      setContactErr('Profil bilgileri yüklenemedi.');
    }
  }

  useEffect(() => { load(); }, []);

  async function saveContact(e) {
    e.preventDefault();
    setContactErr(''); setContactMsg(''); setSavingContact(true);
    try {
      const r = await apiClient.put('/me/profil', { email, telefon });
      setContactMsg(r.data?.mesaj || 'İletişim bilgileriniz güncellendi.');
      await load();
      if (onUpdated) onUpdated();
    } catch (ex) {
      setContactErr(ex.response?.data?.hata || 'İletişim bilgileri güncellenemedi.');
    } finally {
      setSavingContact(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwErr(''); setPwMsg('');
    const validation = validateStudentPassword(newPw, repPw);
    if (!validation.valid) { setPwErr(validation.error); return; }
    setSavingPw(true);
    try {
      const r = await apiClient.post('/auth/sifre-degistir', { mevcutSifre: curPw, yeniSifre: newPw });
      const auth = getAuthState();
      setAuthSession({
        ...auth,
        token: r.data?.token || auth.token,
        mustChangePassword: false
      });
      setPwMsg(r.data?.mesaj || 'Parolanız güncellendi.');
      setCurPw(''); setNewPw(''); setRepPw('');
    } catch (ex) {
      if (ex.response?.status === 401) setPwErr('Mevcut parola hatalı.');
      else setPwErr(ex.response?.data?.hata || 'Parola güncellenemedi.');
    } finally {
      setSavingPw(false);
    }
  }

  const sinifText = profil?.Sinif != null ? `${profil.Sinif}. Sınıf` : '—';

  return (
    <>
      <section className="page-header">
        <div className="page-title-wrap">
          <span className="page-icon student-page-icon"><Icon name="user" /></span>
          <div>
            <h1>Profil Bilgileri</h1>
            <p className="page-desc">Kurumsal öğrenci kimlik bilgileriniz, iletişim güncelleme ve parola değişikliği.</p>
          </div>
        </div>
      </section>

      <div className="profile-grid">
        <article className="panel-card">
          <div className="panel-card-head">
            <h2>Öğrenci Kimlik Bilgileri</h2>
            <span className="panel-chip">Salt Okunur</span>
          </div>
          <dl className="profile-dl">
            <div><dt>Ad Soyad</dt><dd>{profil ? `${profil.Ad} ${profil.Soyad}` : '—'}</dd></div>
            <div><dt>Öğrenci Numarası</dt><dd><span className="badge badge-code">{profil?.OgrenciNo || '—'}</span></dd></div>
            <div><dt>Fakülte</dt><dd>{profil?.FakulteAdi || '—'}</dd></div>
            <div><dt>Bölüm</dt><dd>{profil?.BolumAdi || '—'}</dd></div>
            <div><dt>Sınıf</dt><dd>{sinifText}</dd></div>
            <div><dt>Kayıtlı E-Posta</dt><dd>{profil?.Email || <span className="cell-muted">Tanımlı değil</span>}</dd></div>
            <div><dt>Kayıt Tarihi</dt><dd>{profil?.KayitTarihi ? formatDate(profil.KayitTarihi) : '—'}</dd></div>
          </dl>
        </article>

        <div className="profile-forms-col">
          <article className="panel-card">
            <div className="panel-card-head">
              <h2>İletişim Bilgilerini Güncelle</h2>
              <span className="panel-chip">Düzenlenebilir</span>
            </div>
            <form className="student-form" onSubmit={saveContact}>
              <label>E-Posta
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="ornek@ogrenci.duzce.edu.tr" />
              </label>
              <label>Telefon
                <input type="tel" value={telefon} onChange={e => setTelefon(e.target.value)} placeholder="05xx xxx xx xx" />
              </label>
              {contactErr && <p className="error-banner" role="alert">{contactErr}</p>}
              {contactMsg && <p className="success-banner" role="status">{contactMsg}</p>}
              <button type="submit" className="btn-primary" disabled={savingContact}>{savingContact ? 'Kaydediliyor…' : 'İletişim Bilgilerini Kaydet'}</button>
            </form>
          </article>

          <article className="panel-card">
            <div className="panel-card-head">
              <h2>Parola Değiştir</h2>
              <span className="panel-chip">Güvenlik</span>
            </div>
            <form className="student-form" onSubmit={savePassword}>
              <label>Mevcut Parola
                <input type="password" required autoComplete="current-password" value={curPw} onChange={e => setCurPw(e.target.value)} />
              </label>
              <label>Yeni Parola
                <input type="password" required minLength={8} autoComplete="new-password" value={newPw} onChange={e => setNewPw(e.target.value)} />
              </label>
              <label>Yeni Parola (Tekrar)
                <input type="password" required minLength={8} autoComplete="new-password" value={repPw} onChange={e => setRepPw(e.target.value)} />
              </label>
              {pwErr && <p className="error-banner" role="alert">{pwErr}</p>}
              {pwMsg && <p className="success-banner" role="status">{pwMsg}</p>}
              <button type="submit" className="btn-primary" disabled={savingPw}>{savingPw ? 'Güncelleniyor…' : 'Parolayı Değiştir'}</button>
            </form>
          </article>
        </div>
      </div>
    </>
  );
}

function StudentSchedule() {
  const [rows, setRows] = useState([]);
  const [donemler, setDonemler] = useState([]);
  const [selectedDonem, setSelectedDonem] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function load(did) {
    setLoading(true); setErr('');
    try {
      const q = did ? `?donemId=${encodeURIComponent(did)}` : '';
      const r = await api.get(`/me/ders-programi${q}`);
      setRows(Array.isArray(r.data?.program) ? r.data.program : []);
      setDonemler(Array.isArray(r.data?.donemler) ? r.data.donemler : []);
      if (!did && r.data?.aktifDonemId) setSelectedDonem(String(r.data.aktifDonemId));
    } catch {
      setErr('Ders programı yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(''); }, []);

  return (
    <>
      <section className="page-header">
        <div className="page-title-wrap">
          <span className="page-icon student-page-icon"><Icon name="calendar" /></span>
          <div>
            <h1>Ders Programı</h1>
            <p className="page-desc">Kayıtlı olduğunuz derslerin haftalık gün, saat, derslik ve öğretim elemanı çizelgesi.</p>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn-outline" onClick={() => load(selectedDonem)} disabled={loading}>
            <Icon name="refresh" /><span>{loading ? 'Yükleniyor…' : 'Yenile'}</span>
          </button>
        </div>
      </section>

      {donemler.length > 0 && (
        <section className="filters">
          <label>Dönem
            <select
              value={selectedDonem}
              onChange={e => { setSelectedDonem(e.target.value); load(e.target.value); }}
            >
              {donemler.map(d => (
                <option key={d.DonemID} value={d.DonemID}>
                  {formatDonem(d)}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      {err && <p className="error-banner" role="alert">{err}</p>}

      <article className="table-card">
        <div className="table-card-head">
          <h3>Haftalık Ders Programım</h3>
          <span className="panel-chip">{rows.length} ders oturumu</span>
        </div>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>GÜN</th>
                <th>SAAT</th>
                <th>DERS KODU</th>
                <th>DERS ADI</th>
                <th>DERSLİK</th>
                <th>ÖĞRETİM ELEMANI</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{renderCell('Gun', r.Gun)}</td>
                  <td><span className="cell-mono">{formatSaat(r.Saat)}{r.BitisSaati ? ` – ${formatSaat(r.BitisSaati)}` : ''}</span></td>
                  <td>{renderCell('DersKodu', r.DersKodu)}</td>
                  <td>{r.DersAdi}</td>
                  <td>{renderCell('Derslik', r.Derslik)}</td>
                  <td>{r.Akademisyen}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="empty">Seçili dönem için ders programı kaydı bulunamadı.</p>}
        </div>
      </article>
    </>
  );
}

function formatScore(v) {
  return v === null || v === undefined || v === '' ? <span className="cell-muted">—</span> : Number(v).toFixed(2);
}

function renderCourseStatus(row) {
  const tone = row.Durum === 'Geçti' ? 'grade-good' : row.Durum === 'Kaldı' ? 'grade-fail' : 'grade-def';
  const label = row.Durum || (row.HarfNotu ? (row.HarfNotu === 'FF' ? 'Kaldı' : 'Geçti') : 'Not Girilmedi');
  return <span className={`badge ${tone}`}>{label}</span>;
}

export function StudentGrades({ apiClient = api } = {}) {
  const [rows, setRows] = useState([]);
  const [donemler, setDonemler] = useState([]);
  const [selectedTerm, setSelectedTerm] = useState('ALL');
  const [gano, setGano] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function load() {
    setLoading(true); setErr('');
    try {
      const r = await apiClient.get('/me/notlar');
      if (Array.isArray(r.data)) {
        setRows(r.data);
        setDonemler([]);
        setGano(null);
      } else {
        setRows(Array.isArray(r.data?.dersler) ? r.data.dersler : []);
        setDonemler(Array.isArray(r.data?.donemler) ? r.data.donemler : []);
        setGano(r.data?.gano || null);
      }
    } catch {
      setErr('Ders kayıt ve not bilgileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filteredRows = selectedTerm === 'ALL'
    ? rows
    : rows.filter(r => String(r.DonemID ?? r.DonemAdi) === selectedTerm);

  const ganoInfo = formatGanoDisplay(gano);
  const summaryCards = [
    { label: 'AKTİF DÖNEM DERSİ', value: gano?.AktifDonemDersSayisi ?? rows.length, sub: gano ? `Toplam ${gano.ToplamDersSayisi} ders kaydı` : 'Kayıtlı dersler', tone: 'tone-teal', icon: 'book', isText: false },
    { label: 'KESİNLEŞEN NOT', value: gano?.NotlandirilmisDersSayisi ?? 0, sub: gano?.NotuGirilmemisDersSayisi ? `${gano.NotuGirilmemisDersSayisi} ders not bekliyor` : 'Tüm dersler notlandırıldı', tone: 'tone-blue', icon: 'calendar', isText: false },
    { label: 'GANO', value: ganoInfo.value, sub: ganoInfo.sub, tone: 'tone-indigo', icon: 'award', isText: ganoInfo.isEmptyState }
  ];

  return (
    <>
      <section className="page-header">
        <div className="page-title-wrap">
          <span className="page-icon student-page-icon"><Icon name="book" /></span>
          <div>
            <h1>Ders Kayıt & Notlar</h1>
            <p className="page-desc">Tüm dönemlerdeki kayıtlı dersleriniz, vize, final, başarı notu, harf notu ve katsayılarınız.</p>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn-outline" onClick={load} disabled={loading}>
            <Icon name="refresh" /><span>{loading ? 'Yükleniyor…' : 'Yenile'}</span>
          </button>
        </div>
      </section>

      <section className="summary-grid student-summary-3">
        {summaryCards.map(c => (
          <article key={c.label} className="summary-card">
            <div className="summary-top">
              <span className="summary-label">{c.label}</span>
              <span className={`summary-icon ${c.tone}`}><Icon name={c.icon} /></span>
            </div>
            <div className={`summary-value student-summary-val${c.isText ? ' summary-value-text' : ''}`} data-testid={c.label === 'GANO' ? 'student-grades-gano' : undefined}>{c.value}</div>
            <div className="summary-sub">{c.sub}</div>
          </article>
        ))}
      </section>

      {donemler.length > 0 && (
        <section className="filters">
          <label>Dönem Filtresi
            <select value={selectedTerm} onChange={e => setSelectedTerm(e.target.value)}>
              <option value="ALL">Tüm Dönemler ({rows.length} kayıt)</option>
              {donemler.map(d => (
                <option key={String(d.DonemID ?? d.DonemAdi)} value={String(d.DonemID ?? d.DonemAdi)}>
                  {d.DonemAdi}{d.Aktif ? ' (Aktif Dönem)' : ''}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      {ganoInfo.warning && (
        <p className="warning-banner" role="status" data-testid="student-grades-warning">
          {ganoInfo.warning}
        </p>
      )}

      {err && <p className="error-banner" role="alert">{err}</p>}

      <article className="table-card">
        <div className="table-card-head">
          <h3>Kayıtlı Derslerim ve Notlarım</h3>
          <span className="panel-chip">{filteredRows.length} ders</span>
        </div>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>DÖNEM</th>
                <th>DERS KODU</th>
                <th>DERS ADI</th>
                <th>KREDİ</th>
                <th>AKTS</th>
                <th>VİZE</th>
                <th>FİNAL</th>
                <th>BAŞARI NOTU</th>
                <th>HARF NOTU</th>
                <th>KATSAYI</th>
                <th>DURUM</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r, i) => (
                <tr key={r.KayitID ?? i}>
                  <td><span className="badge badge-term">{r.DonemAdi || '—'}</span></td>
                  <td>{renderCell('DersKodu', r.DersKodu)}</td>
                  <td>
                    {r.DersAdi}
                    {r.TekrarDurumu && <span className="badge badge-retake">{r.TekrarDurumu}</span>}
                  </td>
                  <td>{r.Kredi}</td>
                  <td>{r.AKTS}</td>
                  <td>{renderCell('VizeNotu', r.VizeNotu)}</td>
                  <td>{renderCell('FinalNotu', r.FinalNotu)}</td>
                  <td>{formatScore(r.BasariNotu)}</td>
                  <td>{renderCell('HarfNotu', r.HarfNotu)}</td>
                  <td>{formatScore(r.Katsayi)}</td>
                  <td>{renderCourseStatus(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filteredRows.length && <p className="empty">Kayıtlı ders bulunamadı.</p>}
        </div>
      </article>
    </>
  );
}

export function StudentTranscript({ apiClient = api } = {}) {
  const [dersler, setDersler] = useState([]);
  const [donemler, setDonemler] = useState([]);
  const [gano, setGano] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function load() {
    setLoading(true); setErr('');
    try {
      const r = await apiClient.get('/me/transkript');
      setDersler(Array.isArray(r.data?.dersler) ? r.data.dersler : []);
      setDonemler(Array.isArray(r.data?.donemler) ? r.data.donemler : []);
      setGano(r.data?.gano || null);
    } catch {
      setErr('Transkript bilgileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const ganoInfo = formatGanoDisplay(gano);
  const cards = [
    { label: 'ÖĞRENCİ', value: gano?.OgrenciAdSoyad || '—', sub: gano ? `${gano.OgrenciNo} · ${gano.BolumAdi || ''}` : '', tone: 'tone-blue', icon: 'user', isText: false },
    { label: 'GANO', value: ganoInfo.value, sub: ganoInfo.sub, tone: 'tone-indigo', icon: 'award', isText: ganoInfo.isEmptyState },
    { label: 'KESİNLEŞMİŞ DERS', value: gano?.NotlandirilmisDersSayisi ?? 0, sub: gano ? `Toplam ${gano.ToplamDersSayisi} kayıt · ${gano.NotuGirilmemisDersSayisi} bekleyen` : 'Transkript dersi', tone: 'tone-teal', icon: 'book', isText: false },
    { label: 'KREDİ / AKTS', value: gano ? `${gano.TamamlananKredi ?? 0} / ${gano.HesaplananKredi ?? 0} Kr` : '—', sub: gano ? `Tamamlanan AKTS: ${gano.TamamlananAKTS ?? 0}` : 'Toplam ders yükü', tone: 'tone-amber', icon: 'school', isText: false }
  ];

  const renderCourseRows = (list) => list.map((r, i) => (
    <tr key={r.KayitID ?? i}>
      <td>{renderCell('DersKodu', r.DersKodu)}</td>
      <td>
        {r.DersAdi}
        {r.TekrarDurumu && <span className="badge badge-retake">{r.TekrarDurumu}</span>}
      </td>
      <td>{r.Kredi}</td>
      <td>{r.AKTS}</td>
      <td>{renderCell('VizeNotu', r.VizeNotu)}</td>
      <td>{renderCell('FinalNotu', r.FinalNotu)}</td>
      <td>{formatScore(r.BasariNotu)}</td>
      <td>{renderCell('HarfNotu', r.HarfNotu)}</td>
      <td>{formatScore(r.Katsayi)}</td>
      <td>{renderCourseStatus(r)}</td>
    </tr>
  ));

  return (
    <>
      <section className="page-header">
        <div className="page-title-wrap">
          <span className="page-icon student-page-icon"><Icon name="award" /></span>
          <div>
            <h1>Transkript & GANO</h1>
            <p className="page-desc">Dönem bazlı akademik transkriptiniz, dönem ortalamalarınız ve genel ağırlıklı not ortalamanız.</p>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn-outline" onClick={load} disabled={loading}>
            <Icon name="refresh" /><span>{loading ? 'Yükleniyor…' : 'Yenile'}</span>
          </button>
        </div>
      </section>

      <section className="summary-grid">
        {cards.map(c => (
          <article key={c.label} className="summary-card">
            <div className="summary-top">
              <span className="summary-label">{c.label}</span>
              <span className={`summary-icon ${c.tone}`}><Icon name={c.icon} /></span>
            </div>
            <div className={`summary-value${c.isText ? ' summary-value-text' : ''}`} data-testid={c.label === 'GANO' ? 'student-transcript-gano' : undefined}>{c.value}</div>
            <div className="summary-sub">{c.sub}</div>
          </article>
        ))}
      </section>

      {ganoInfo.warning && (
        <p className="warning-banner" role="status" data-testid="student-transcript-warning">
          {ganoInfo.warning}
        </p>
      )}

      {err && <p className="error-banner" role="alert">{err}</p>}

      {donemler.length > 0 ? (
        <div className="transcript-terms">
          {donemler.map(term => (
            <article key={String(term.DonemID ?? term.DonemAdi)} className="table-card" data-testid={`transcript-term-${term.DonemAdi}`}>
              <div className="table-card-head">
                <div className="term-head-title">
                  <h3>{term.DonemAdi}</h3>
                  {term.Aktif && <span className="badge badge-role">Aktif Dönem</span>}
                </div>
                <span className="panel-chip">{term.Dersler.length} ders · {term.ToplamKredi} Kredi / {term.ToplamAKTS} AKTS</span>
              </div>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>DERS KODU</th>
                      <th>DERS ADI</th>
                      <th>KREDİ</th>
                      <th>AKTS</th>
                      <th>VİZE</th>
                      <th>FİNAL</th>
                      <th>BAŞARI NOTU</th>
                      <th>HARF NOTU</th>
                      <th>KATSAYI</th>
                      <th>DURUM</th>
                    </tr>
                  </thead>
                  <tbody>{renderCourseRows(term.Dersler)}</tbody>
                </table>
              </div>
              <div className="term-footer-bar">
                <span>
                  <strong>Dönem Ortalaması (DNO):</strong>{' '}
                  {term.DonemOrtalamasi != null ? Number(term.DonemOrtalamasi).toFixed(2) : 'Notlar bekleniyor'}
                </span>
                <span>
                  <strong>Tamamlanan:</strong> {term.TamamlananKredi} Kredi / {term.TamamlananAKTS} AKTS
                </span>
                <span>
                  <strong>Genel GANO:</strong>{' '}
                  {term.KumulatifGano != null ? Number(term.KumulatifGano).toFixed(2) : 'Not bilgisi bulunamadı'}
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <article className="table-card">
          <div className="table-card-head">
            <h3>Transkript Ders Listesi</h3>
            <span className="panel-chip">{dersler.length} ders</span>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>DERS KODU</th>
                  <th>DERS ADI</th>
                  <th>KREDİ</th>
                  <th>AKTS</th>
                  <th>VİZE</th>
                  <th>FİNAL</th>
                  <th>BAŞARI NOTU</th>
                  <th>HARF NOTU</th>
                  <th>KATSAYI</th>
                  <th>DURUM</th>
                </tr>
              </thead>
              <tbody>{renderCourseRows(dersler)}</tbody>
            </table>
            {!dersler.length && <p className="empty">Transkript kaydı bulunamadı.</p>}
          </div>
        </article>
      )}
    </>
  );
}

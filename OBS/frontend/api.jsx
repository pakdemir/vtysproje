import React from 'react';
import axios from 'axios';

const emptyAuthState = () => ({
  authenticated: false,
  token: null,
  kullanici: '',
  rol: '',
  mustChangePassword: false,
  yetkiler: []
});

let authState = emptyAuthState();
const TAB_SESSION_KEY = 'obs_tab_session';

function hasActiveTabSession() {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(TAB_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function setActiveTabSession(active) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (active) sessionStorage.setItem(TAB_SESSION_KEY, '1');
    else sessionStorage.removeItem(TAB_SESSION_KEY);
  } catch {}
}

function purgeLegacyLocalStorage() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('kullanici');
      localStorage.removeItem('rol');
      localStorage.removeItem('mustChangePassword');
      localStorage.removeItem('yetkiler');
    }
  } catch {}
}

export function setAuthSession(data = {}) {
  purgeLegacyLocalStorage();
  const authenticated = Boolean(data.rol || data.kullanici || data.token);
  authState = {
    authenticated,
    token: data.token || authState.token || null,
    kullanici: data.kullanici || '',
    rol: data.rol || '',
    mustChangePassword: Boolean(data.mustChangePassword),
    yetkiler: Array.isArray(data.yetkiler) ? data.yetkiler : []
  };
  setActiveTabSession(authenticated);
  return authState;
}

export function clearAuthSession() {
  purgeLegacyLocalStorage();
  setActiveTabSession(false);
  authState = emptyAuthState();
}

export function getAuthState() {
  return authState;
}

export function isAuthenticated() {
  return Boolean(authState.authenticated);
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 10000
});

api.interceptors.request.use(c => {
  if (authState.token) c.headers.Authorization = `Bearer ${authState.token}`;
  return c;
});

export async function hydrateAuthSession(apiClient = api) {
  purgeLegacyLocalStorage();
  if (!hasActiveTabSession()) {
    clearAuthSession();
    return false;
  }
  try {
    const r = await apiClient.get('/auth/me');
    if (r.data?.rol) {
      setAuthSession({
        token: authState.token,
        kullanici: r.data.kullanici || '',
        rol: r.data.rol || '',
        mustChangePassword: Boolean(r.data.mustChangePassword),
        yetkiler: Array.isArray(r.data.yetkiler) ? r.data.yetkiler : []
      });
      return true;
    }
  } catch {}
  clearAuthSession();
  return false;
}

export async function logoutSession(apiClient = api) {
  try {
    await apiClient.post('/auth/logout');
  } catch {}
  clearAuthSession();
  if (typeof location !== 'undefined') location.href = '/giris';
}

export const colLabels = {
  OgrenciID: 'ID', OgrenciNo: 'Öğrenci No', Ad: 'Ad', Soyad: 'Soyad', Unvan: 'Unvan',
  Email: 'E-Posta', Telefon: 'Telefon', Adres: 'Adres', Sinif: 'Sınıf', KayitTarihi: 'Kayıt Tarihi', BolumID: 'Bölüm ID',
  BolumAdi: 'Bölüm', FakulteID: 'Fakülte ID', FakulteAdi: 'Fakülte', AkademisyenID: 'Akademisyen ID',
  DersID: 'Ders ID', DersKodu: 'Ders Kodu', DersAdi: 'Ders Adı', AKTS: 'AKTS', Kredi: 'Kredi',
  ProgramID: 'Program ID', DonemID: 'Dönem ID', AkademikYil: 'Akademik Yıl', Yil: 'Yıl', Yariyil: 'Yarıyıl',
  BaslangicTarihi: 'Başlangıç', BitisTarihi: 'Bitiş', Derslik: 'Derslik', Gun: 'Gün',
  Saat: 'Saat', BitisSaati: 'Bitiş Saati', Akademisyen: 'Öğretim Elemanı', AkademisyenAdi: 'Öğretim Elemanı',
  AkademisyenAdSoyad: 'Öğretim Elemanı', KayitID: 'Kayıt ID', OgrenciAdSoyad: 'Öğrenci Ad Soyad',
  KayitliOgrenciSayisi: 'Kayıtlı Öğrenci', VizeOrtalamasi: 'Vize Ort.', FinalOrtalamasi: 'Final Ort.',
  GenelOrtalama: 'Genel Ort.', GecenOgrenciSayisi: 'Geçen', KalanOgrenciSayisi: 'Kalan', BasariYuzdesi: 'Başarı %',
  ToplamOgrenciSayisi: 'Öğrenci Sayısı', ToplamDersSayisi: 'Ders Sayısı', ToplamAkademisyenSayisi: 'Akademisyen',
  ToplamKayitSayisi: 'Ders Kaydı', BolumOrtalamasi: 'Bölüm Ort.',
  VizeNotu: 'Vize', FinalNotu: 'Final', BasariNotu: 'Başarı Notu', HarfNotu: 'Harf Notu', Katsayi: 'Katsayı', AgirlikliPuan: 'Ağırlıklı Puan', Durum: 'Durum', DonemAdi: 'Dönem', DonemAktif: 'Aktif Dönem', TekrarDurumu: 'Tekrar', GanoHesabinaDahil: 'GANO Dahil', KullaniciID: 'ID',
  KullaniciAdi: 'Kullanıcı Adı', Rol: 'Rol', Aktif: 'Durum', SilinenID: 'ID',
  TabloAdi: 'Tablo', Aciklama: 'Açıklama', SilenKullanici: 'Silen Kullanıcı', SilinmeTarihi: 'Silinme Tarihi'
};

export function can(table, action) {
  if (authState.rol === 'Admin') return true;
  if (!table || !action) return false;
  const match = (authState.yetkiler || []).find(
    x => x.TabloAdi?.toLowerCase() === table.toLowerCase()
  );
  return Boolean(match && match[action] === true);
}

export function getSession() {
  const rawRole = authState.rol || '';
  const username = authState.kullanici || '';
  const isAdmin = rawRole === 'Admin';
  const isStudent = rawRole === 'Student';
  const roleLabel = isAdmin ? 'Yönetici' : isStudent ? 'Öğrenci' : 'Personel';
  const titleLabel = isAdmin ? 'Sistem Yöneticisi' : isStudent ? 'Kayıtlı Öğrenci' : 'Akademik Personel';
  const panelLabel = isAdmin ? 'Yönetici Paneli' : isStudent ? 'Öğrenci Paneli' : 'Personel Paneli';
  const displayName = username || roleLabel;
  const initials = displayName.slice(0, 2).toUpperCase();
  return { rawRole, isAdmin, isStudent, roleLabel, titleLabel, panelLabel, displayName, initials };
}

export function formatSaat(v) {
  return typeof v === 'string' && /^\d{2}:\d{2}:\d{2}$/.test(v) ? v.slice(0, 5) : v;
}

export function formatDate(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? v.slice(0, 10) : v;
}

export function dayTone(day) {
  const d = String(day || '').toLowerCase();
  if (d.includes('pazartesi')) return 'day-mon';
  if (d.includes('sal')) return 'day-tue';
  if (d.includes('çar') || d.includes('car')) return 'day-wed';
  if (d.includes('per')) return 'day-thu';
  if (d.includes('cum')) return 'day-fri';
  return 'day-def';
}

export function gradeTone(g) {
  const x = String(g || '').toUpperCase();
  if (x === 'AA' || x === 'BA' || x === 'BB') return 'grade-good';
  if (x === 'CB' || x === 'CC') return 'grade-mid';
  if (x === 'DC' || x === 'DD') return 'grade-warn';
  if (x === 'FF') return 'grade-fail';
  return 'grade-def';
}

export function renderCell(key, val) {
  if (val === null || val === undefined || val === '') return <span className="cell-muted">—</span>;
  if (key === 'DersKodu' || key === 'OgrenciNo' || key === 'Derslik') return <span className="badge badge-code">{val}</span>;
  if (key === 'Gun') return <span className={`badge badge-day ${dayTone(val)}`}>{val}</span>;
  if (key === 'HarfNotu') return <span className={`badge badge-grade ${gradeTone(val)}`}>{val}</span>;
  if (key === 'Saat' || key === 'BitisSaati') return <span className="cell-mono">{formatSaat(val)}</span>;
  if (key === 'Yariyil') return <span className="badge badge-term">{Number(val) === 1 ? '1. Yarıyıl (Güz)' : Number(val) === 2 ? '2. Yarıyıl (Bahar)' : val}</span>;
  if (key === 'Aktif') return <span className={`badge ${val ? 'grade-good' : 'grade-fail'}`}>{val ? 'Aktif' : 'Pasif'}</span>;
  if (key === 'Sinif') return `${val}. Sınıf`;
  if (key === 'Rol') return <span className="badge badge-role">{val}</span>;
  return formatDate(val);
}

export function Icon({ name }) {
  const p = { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' };
  if (name === 'home') return <svg {...p}><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>;
  if (name === 'user') return <svg {...p}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
  if (name === 'users') return <svg {...p}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
  if (name === 'book') return <svg {...p}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>;
  if (name === 'calendar') return <svg {...p}><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>;
  if (name === 'chart') return <svg {...p}><path d="M3 3v18h18"/><rect x="7" y="10" width="3" height="7"/><rect x="12" y="6" width="3" height="11"/><rect x="17" y="13" width="3" height="4"/></svg>;
  if (name === 'award') return <svg {...p}><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>;
  if (name === 'shield') return <svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>;
  if (name === 'lock') return <svg {...p}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>;
  if (name === 'menu') return <svg {...p}><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>;
  if (name === 'refresh') return <svg {...p}><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>;
  if (name === 'pdf') return <svg {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>;
  if (name === 'excel') return <svg {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h8M8 17h8M12 13v4"/></svg>;
  if (name === 'logout') return <svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>;
  return <svg {...p}><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5"/></svg>;
}

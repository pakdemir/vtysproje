import React, { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { api, can, colLabels, formatDate, getSession, Icon, logoutSession, renderCell } from './api.jsx';
import { formatGanoDisplay } from './ganoUtils.js';
import { StudentPasswordModal } from './StudentPasswordModal.jsx';

const reports = [
  { key: 'ogrenciler', nav: '1. Öğrenci Arama', title: '1. Rapor: Öğrenci Arama Raporu', crumb: '1. Rapor: Öğrenci Arama', desc: 'Ad ve soyad kriterlerine göre kayıtlı öğrencileri fakülte ve bölüm bilgileriyle sorgulayın.' },
  { key: 'transkript', nav: '2. Transkript & GANO', title: '2. Rapor: Transkript & GANO Raporu', crumb: '2. Rapor: Transkript & GANO', desc: 'Öğrenci numarasıyla alınan dersleri, sınav notlarını, harf notlarını ve GANO bilgisini görüntüleyin.' },
  { key: 'akademisyen-programi', nav: '3. Akademisyen Çizelgesi', title: '3. Rapor: Akademisyen Haftalık Ders Programı Raporu', crumb: '3. Rapor: Akademisyen Haftalık Ders Programı', desc: 'Akademisyenlerin dönem bazlı haftalık derslik, gün ve saat dağılımını inceleyin ve dışa aktarın.' },
  { key: 'ders-kayit', nav: '4. Ders Kayıt Raporu', title: '4. Rapor: Dönem ve Bölüm Bazlı Ders Kayıt Raporu', crumb: '4. Rapor: Ders Kayıt', desc: 'Dönem ve bölüm filtrelerine göre öğrencilerin ders kayıtlarını ve sınav notlarını listeleyin.' },
  { key: 'bolum', nav: '5. Bölüm İstatistikleri', title: '5. Rapor: Bölüm Bazlı Öğrenci ve Ders Dağılımı', crumb: '5. Rapor: Bölüm İstatistikleri', desc: 'Bölümlere göre kayıtlı öğrenci ve açılan ders sayılarını karşılaştırın.' },
  { key: 'ders-basari', nav: '6. Ders Başarı Analizi', title: '6. Rapor: Ders Başarı Ortalaması ve Geçen/Kalan Analizi', crumb: '6. Rapor: Ders Başarı Analizi', desc: 'Ders bazında ağırlıklı not ortalaması ile geçen ve kalan öğrenci sayılarını görüntüleyin.' }
];
const records = ['Öğrenciler', 'Akademisyenler', 'Fakülteler', 'Bölümler', 'Dersler', 'Dönemler', 'Ders Programı', 'Ders Kayıt & Notlar'];
const slugs = { 'Öğrenciler': 'ogrenci', 'Akademisyenler': 'akademisyen', 'Fakülteler': 'fakulte', 'Bölümler': 'bolum', 'Dersler': 'ders', 'Dönemler': 'donem', 'Ders Programı': 'dersprogrami', 'Ders Kayıt & Notlar': 'derskayit' };
const fields = {
  ogrenci: ['OgrenciNo', 'BolumID', 'Ad', 'Soyad', 'Email', 'Telefon', 'Adres', 'Sinif'],
  akademisyen: ['BolumID', 'Ad', 'Soyad', 'Unvan', 'Email'],
  fakulte: ['FakulteAdi'],
  bolum: ['FakulteID', 'BolumAdi'],
  ders: ['BolumID', 'DersKodu', 'DersAdi', 'AKTS', 'Kredi'],
  donem: ['AkademikYil', 'Yil', 'Yariyil', 'BaslangicTarihi', 'BitisTarihi', 'Aktif'],
  dersprogrami: ['DersID', 'Derslik', 'AkademisyenID', 'DonemID', 'Gun', 'Saat', 'BitisSaati'],
  derskayit: ['OgrenciID', 'DersID', 'DonemID', 'VizeNotu', 'FinalNotu']
};
const tableNames = { ogrenci: 'OGRENCI', akademisyen: 'AKADEMISYEN', fakulte: 'FAKULTE', bolum: 'BOLUM', ders: 'DERS', donem: 'DONEM', dersprogrami: 'DERS_PROGRAMI', derskayit: 'DERS_KAYIT' };
const termFilterableSlugs = new Set(['ders', 'dersprogrami', 'derskayit']);
const hiddenInternalIds = new Set(['OgrenciID', 'BolumID', 'FakulteID']);

export function extractApiError(err, fallback = 'İşlem başarısız oldu.') {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data && typeof data === 'object') {
    const msg = data.hata ?? data.message ?? data.title;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  if (!err?.response && typeof err?.message === 'string' && err.message.trim()) return err.message;
  return fallback;
}

function formatDonemLabel(d) {
  if (!d) return 'Aktif Dönem';
  const ay = d.AkademikYil || `${d.Yil}-${Number(d.Yil) + 1}`;
  const yar = Number(d.Yariyil) === 1 ? 'Güz Dönemi' : Number(d.Yariyil) === 2 ? 'Bahar Dönemi' : `${d.Yariyil}. Yarıyıl`;
  return `${ay} ${yar}`;
}

function downloadBlob(blob, filename) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function getBreadcrumbs(pathname, panelLabel) {
  if (pathname === '/') return [panelLabel, 'Ana Sayfa'];
  if (pathname.startsWith('/rapor/')) {
    const key = pathname.slice('/rapor/'.length);
    const rep = reports.find(r => r.key === key);
    return [panelLabel, 'Raporlar', rep ? rep.crumb : 'Rapor'];
  }
  if (pathname.startsWith('/kayit/')) {
    const entity = decodeURIComponent(pathname.slice('/kayit/'.length));
    return [panelLabel, entity === 'Silinmiş Kayıtlar' ? 'Yönetim' : 'Akademik Modüller', entity];
  }
  if (pathname === '/kullanicilar') return [panelLabel, 'Yönetim', 'Kullanıcı Yönetimi'];
  if (pathname === '/yedekleme') return [panelLabel, 'Yönetim', 'Yedekleme'];
  return [panelLabel, 'Ana Sayfa'];
}

export default function StaffAdminApp() {
  const session = getSession();
  const locationObj = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [bolumler, setBolumler] = useState([]);
  const [donemler, setDonemler] = useState([]);
  const [aktifDonem, setAktifDonem] = useState(null);

  async function loadMeta() {
    try {
      const r = await api.get('/meta');
      const deptList = Array.isArray(r.data?.bolumler) ? r.data.bolumler : [];
      const list = Array.isArray(r.data?.donemler) ? r.data.donemler : [];
      setBolumler(deptList);
      setDonemler(list);
      setAktifDonem(r.data?.aktifDonem || list.find(x => x.Aktif) || list[0] || null);
    } catch {}
  }

  useEffect(() => { loadMeta(); }, []);

  const crumbs = getBreadcrumbs(locationObj.pathname, session.panelLabel);

  return <div className={`layout${collapsed ? ' sidebar-collapsed' : ''}`}>
    <aside className="sidebar">
      <Link className="brand" to="/" aria-label="Düzce Üniversitesi Öğrenci Bilgi Sistemi">
        <span className="brand-mark"><Icon name="school" /></span>
        <span className="brand-copy">
          <strong>DÜZCE ÜNİVERSİTESİ</strong>
          <small>Öğrenci Bilgi Sistemi</small>
        </span>
      </Link>
      <nav className="side-nav">
        <NavLink end className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/">
          <Icon name="home" /><span>Ana Sayfa</span>
        </NavLink>
        <div className="nav-heading">AKADEMİK MODÜLLER</div>
        {records.map(name => <NavLink key={name} className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to={'/kayit/' + encodeURIComponent(name)}>
          <Icon name={name === 'Ders Programı' || name === 'Dönemler' ? 'calendar' : name === 'Öğrenciler' || name === 'Akademisyenler' ? 'users' : 'book'} />
          <span>{name}</span>
        </NavLink>)}
        <div className="nav-heading">RAPORLAMA VE ANALİZ</div>
        {reports.map(r => <NavLink key={r.key} className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to={'/rapor/' + r.key}>
          <Icon name="chart" /><span>{r.nav}</span>
        </NavLink>)}
        {session.isAdmin && <>
          <div className="nav-heading">YÖNETİM</div>
          <NavLink className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/kayit/Silinmiş%20Kayıtlar"><Icon name="shield" /><span>Silinmiş Kayıtlar</span></NavLink>
          <NavLink className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/kullanicilar"><Icon name="users" /><span>Kullanıcı Yönetimi</span></NavLink>
          <NavLink className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/yedekleme"><Icon name="lock" /><span>Yedekleme</span></NavLink>
        </>}
      </nav>
      <div className="sidebar-user">
        <span className="user-avatar">{session.initials}</span>
        <span className="user-meta">
          <strong>{session.displayName}</strong>
          <small>{session.roleLabel}</small>
        </span>
        <button type="button" className="exit-icon" aria-label="Çıkış yap" title="Çıkış yap" onClick={() => logoutSession()}>
          <Icon name="logout" />
        </button>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="hamburger-btn" aria-label="Menüyü aç veya kapat" onClick={() => setCollapsed(v => !v)}>
            <Icon name="menu" />
          </button>
          <nav className="breadcrumb" aria-label="Konum yolu">
            {crumbs.map((c, i) => <React.Fragment key={i}>
              {i > 0 && <span className="crumb-sep" aria-hidden="true">›</span>}
              <span className={i === crumbs.length - 1 ? 'crumb-current' : 'crumb-parent'}>{c}</span>
            </React.Fragment>)}
          </nav>
        </div>
        <div className="topbar-right">
          <span className="term-badge"><Icon name="calendar" /><span>{formatDonemLabel(aktifDonem)}</span></span>
          <div className="topbar-user">
            <span className="topbar-avatar">{session.initials}</span>
            <div className="topbar-user-meta">
              <strong>{session.displayName}</strong>
              <small>{session.titleLabel}</small>
            </div>
          </div>
        </div>
      </header>
      <main className="content">
        <Routes>
          <Route path="/" element={<Home aktifDonem={aktifDonem} />} />
          {reports.map(r => (
            <Route
              key={r.key}
              path={'/rapor/' + r.key}
              element={<Report meta={r} bolumler={bolumler} donemler={donemler} />}
            />
          ))}
          <Route path="/rapor/*" element={<Navigate to="/" replace />} />
          <Route path="/kayit/:entity" element={<Crud bolumler={bolumler} donemler={donemler} aktifDonem={aktifDonem} onMetaChanged={loadMeta} />} />
          <Route path="/kullanicilar" element={session.isAdmin ? <Users /> : <Navigate to="/yetkisiz" replace />} />
          <Route path="/yedekleme" element={session.isAdmin ? <Backup /> : <Navigate to="/yetkisiz" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  </div>;
}

function Home({ aktifDonem }) {
  const session = getSession();
  const [counts, setCounts] = useState({ ogrenci: null, akademisyen: null, ders: null });
  useEffect(() => {
    const targets = [['ogrenci', 'OGRENCI'], ['akademisyen', 'AKADEMISYEN'], ['ders', 'DERS']].filter(([, tbl]) => can(tbl, 'Okuma'));
    Promise.all(targets.map(([slug]) => api.get('/crud/' + slug).then(r => [slug, Array.isArray(r.data) ? r.data.length : 0]).catch(() => [slug, 0])))
      .then(entries => setCounts(Object.fromEntries(entries)));
  }, []);

  const fourthCard = session.isAdmin
    ? { label: 'AKTİF DÖNEM', value: aktifDonem?.AkademikYil || '2026-2027', sub: aktifDonem ? (Number(aktifDonem.Yariyil) === 1 ? 'Güz Dönemi' : 'Bahar Dönemi') : 'Güz Dönemi', tone: 'tone-amber', icon: 'calendar' }
    : { label: 'RAPOR MODÜLÜ', value: reports.length, sub: 'Analiz ve dışa aktarım', tone: 'tone-amber', icon: 'chart' };

  const summaryCards = [
    { label: 'KAYITLI ÖĞRENCİ', value: counts.ogrenci ?? '—', sub: 'Aktif öğrenci kaydı', tone: 'tone-blue', icon: 'users' },
    { label: 'AKADEMİSYEN', value: counts.akademisyen ?? '—', sub: 'Öğretim elemanı', tone: 'tone-indigo', icon: 'school' },
    { label: 'AKTİF DERS', value: counts.ders ?? '—', sub: 'Müfredat dersleri', tone: 'tone-teal', icon: 'book' },
    fourthCard
  ];

  return <>
    <section className="page-header">
      <div className="page-title-wrap">
        <span className="page-icon"><Icon name="home" /></span>
        <div>
          <h1>Ana Sayfa</h1>
          <p className="page-desc">Düzce Üniversitesi Öğrenci Bilgi Sistemi {session.panelLabel.toLowerCase()} kontrol merkezi.</p>
        </div>
      </div>
    </section>
    <section className="summary-grid">
      {summaryCards.map(c => <article key={c.label} className="summary-card">
        <div className="summary-top">
          <span className="summary-label">{c.label}</span>
          <span className={`summary-icon ${c.tone}`}><Icon name={c.icon} /></span>
        </div>
        <div className={`summary-value${c.isText ? ' summary-value-text' : ''}`}>{c.value}</div>
        <div className="summary-sub">{c.sub}</div>
      </article>)}
    </section>
    <article className="panel-card">
      <div className="panel-card-head">
        <h2>Hızlı Erişim — Raporlama ve Analiz</h2>
        <span className="panel-chip">{reports.length} rapor hazır</span>
      </div>
      <div className="quick-links-grid">
        {reports.map(r => <Link key={r.key} className="quick-link-card" to={'/rapor/' + r.key}>
          <span className="quick-link-icon"><Icon name="chart" /></span>
          <div>
            <strong>{r.title}</strong>
            <p>{r.desc}</p>
          </div>
        </Link>)}
      </div>
    </article>
  </>;
}

function Report({ meta, bolumler = [], donemler = [] }) {
  const type = meta.key;
  const [data, D] = useState([]), [gano, G] = useState(null), [ad, A] = useState(''), [soyad, S] = useState(''), [ogrenciNo, O] = useState('231002057'), [term, T] = useState(''), [bolumId, B] = useState(''), [loading, L] = useState(false), [err, E] = useState('');

  async function load() {
    L(true); E('');
    try {
      let url = '';
      if (type === 'ogrenciler') {
        url = `/rapor/ogrenciler?ad=${encodeURIComponent(ad)}&soyad=${encodeURIComponent(soyad)}`;
      } else if (type === 'transkript') {
        if (!ogrenciNo.trim()) {
          E('Lütfen öğrenci numarası giriniz.');
          L(false);
          return;
        }
        url = `/rapor/transkript/${encodeURIComponent(ogrenciNo.trim())}`;
      } else if (type === 'akademisyen-programi') {
        url = `/rapor/akademisyen-programi${term.trim() ? `?donemId=${encodeURIComponent(term.trim())}` : ''}`;
      } else if (type === 'ders-kayit') {
        const qs = new URLSearchParams();
        if (term.trim()) qs.set('donemId', term.trim());
        if (bolumId.trim()) qs.set('bolumId', bolumId.trim());
        const qStr = qs.toString();
        url = `/rapor/ders-kayit${qStr ? `?${qStr}` : ''}`;
      } else if (type === 'bolum') {
        url = '/rapor/bolum';
      } else if (type === 'ders-basari') {
        url = '/rapor/ders-basari';
      }
      const r = await api.get(url);
      if (type === 'transkript') {
        D(Array.isArray(r.data?.dersler) ? r.data.dersler : []);
        G(r.data?.gano || null);
      } else {
        D(Array.isArray(r.data) ? r.data : []);
        G(null);
      }
    } catch (ex) {
      if (type === 'transkript' && ex.response?.status === 404) {
        D([]); G(null);
        E(ex.response.data?.hata || 'Bu numarada öğrenci bulunamadı.');
      } else {
        E(ex.response?.data?.hata || 'Rapor alınamadı. API ve veritabanı bağlantısını kontrol edin.');
      }
    } finally {
      L(false);
    }
  }
  useEffect(() => { load(); }, [type]);

  async function exportFile(f) {
    try {
      const payload = type === 'transkript' && gano ? data.map(row => ({ OgrenciNo: gano.OgrenciNo, OgrenciAdSoyad: gano.OgrenciAdSoyad, GANO: gano.GANO, ...row })) : data;
      const r = await api.post('/export/' + f, payload, { responseType: 'blob' });
      downloadBlob(r.data, `${type}.${f}`);
    } catch {
      E('Dosya oluşturulamadı.');
    }
  }

  const keys = (data[0] ? Object.keys(data[0]) : []).filter(k => !hiddenInternalIds.has(k));
  let summaryCards = [];
  if (type === 'akademisyen-programi') {
    const akadSet = new Set(
      data
        .map(r => r.AkademisyenID ?? r.AkademisyenAdSoyad ?? `${r.Unvan || ''} ${r.Ad || ''} ${r.Soyad || ''}`.trim())
        .filter(v => v !== null && v !== undefined && v !== '')
    );
    const roomSet = new Set(data.map(r => r.Derslik).filter(Boolean));
    const daySet = new Set(data.map(r => r.Gun).filter(Boolean));
    summaryCards = [
      { label: 'TOPLAM DERS OTURUMU', value: data.length, sub: 'Haftalık program satırı', tone: 'tone-blue', icon: 'calendar' },
      { label: 'AKADEMİSYEN SAYISI', value: akadSet.size, sub: 'Programda yer alan', tone: 'tone-indigo', icon: 'users' },
      { label: 'KULLANILAN DERSLİK', value: roomSet.size, sub: 'Aktif amfi ve laboratuvar', tone: 'tone-teal', icon: 'book' },
      { label: 'HAFTALIK GÜN DAĞILIMI', value: daySet.size, sub: 'Aktif ders günü', tone: 'tone-amber', icon: 'chart' }
    ];
  } else if (type === 'transkript') {
    const ganoInfo = formatGanoDisplay(gano);
    summaryCards = [
      { label: 'ÖĞRENCİ', value: gano?.OgrenciAdSoyad || '—', sub: gano ? `${gano.OgrenciNo} · ${gano.BolumAdi || ''}` : 'Öğrenci numarası giriniz', tone: 'tone-blue', icon: 'users' },
      { label: 'GANO', value: ganoInfo.value, sub: ganoInfo.sub, tone: 'tone-indigo', icon: 'chart', isText: ganoInfo.isEmptyState },
      { label: 'TOPLAM DERS', value: gano?.ToplamDersSayisi ?? data.length, sub: gano ? `${gano.NotlandirilmisDersSayisi ?? 0} kesinleşmiş ders` : 'Transkript dersi', tone: 'tone-teal', icon: 'book' },
      { label: 'KREDİ / AKTS', value: gano ? `${gano.TamamlananKredi ?? 0} / ${gano.ToplamKredi ?? 0} Kr` : '—', sub: gano ? `Hesaplanan: ${gano.HesaplananKredi ?? 0} Kr · AKTS: ${gano.TamamlananAKTS ?? 0}/${gano.ToplamAKTS ?? 0}` : 'Tamamlanan yük', tone: 'tone-amber', icon: 'school' }
    ];
  } else if (type === 'ders-kayit') {
    const stuSet = new Set(data.map(r => r.OgrenciNo).filter(Boolean));
    const crsSet = new Set(data.map(r => r.DersKodu).filter(Boolean));
    const deptSet = new Set(data.map(r => r.BolumAdi).filter(Boolean));
    summaryCards = [
      { label: 'TOPLAM KAYIT', value: data.length, sub: 'Ders kayıt satırı', tone: 'tone-blue', icon: 'book' },
      { label: 'FARKLI ÖĞRENCİ', value: stuSet.size, sub: 'Kayıtlı öğrenci', tone: 'tone-indigo', icon: 'users' },
      { label: 'FARKLI DERS', value: crsSet.size, sub: 'Alınan ders', tone: 'tone-teal', icon: 'school' },
      { label: 'BÖLÜM SAYISI', value: deptSet.size, sub: 'Kapsanan bölüm', tone: 'tone-amber', icon: 'chart' }
    ];
  } else if (type === 'bolum') {
    const totStu = data.reduce((acc, r) => acc + Number(r.ToplamOgrenciSayisi ?? r.OgrenciSayisi ?? 0), 0);
    const totCrs = data.reduce((acc, r) => acc + Number(r.ToplamDersSayisi ?? r.DersSayisi ?? 0), 0);
    summaryCards = [
      { label: 'TOPLAM BÖLÜM', value: data.length, sub: 'Akademik bölüm', tone: 'tone-blue', icon: 'school' },
      { label: 'TOPLAM ÖĞRENCİ', value: totStu, sub: 'Bölümlere dağılım', tone: 'tone-indigo', icon: 'users' },
      { label: 'TOPLAM DERS', value: totCrs, sub: 'Müfredat dersi', tone: 'tone-teal', icon: 'book' },
      { label: 'DURUM', value: loading ? 'Yükleniyor' : 'Güncel', sub: 'Canlı özet', tone: 'tone-amber', icon: 'chart' }
    ];
  } else if (type === 'ders-basari') {
    const totPass = data.reduce((acc, r) => acc + Number(r.GecenOgrenciSayisi ?? r.Gecen ?? 0), 0);
    const totFail = data.reduce((acc, r) => acc + Number(r.KalanOgrenciSayisi ?? r.Kalan ?? 0), 0);
    const avgs = data
      .map(r => r.GenelOrtalama ?? r.Ortalama)
      .filter(v => v !== null && v !== undefined && v !== '')
      .map(v => Number(v))
      .filter(v => Number.isFinite(v));
    const overall = avgs.length ? (avgs.reduce((a, b) => a + b, 0) / avgs.length).toFixed(1) : '—';
    summaryCards = [
      { label: 'ANALİZ EDİLEN DERS', value: data.length, sub: 'Ders sayısı', tone: 'tone-blue', icon: 'book' },
      { label: 'GENEL ORTALAMA', value: overall, sub: 'Ders ortalamaları', tone: 'tone-indigo', icon: 'chart' },
      { label: 'GEÇEN KAYIT', value: totPass, sub: 'FF dışı harf notu', tone: 'tone-teal', icon: 'users' },
      { label: 'KALAN KAYIT', value: totFail, sub: 'FF harf notu', tone: 'tone-amber', icon: 'school' }
    ];
  } else {
    const deptSet = new Set(data.map(r => r.BolumAdi).filter(Boolean));
    const facSet = new Set(data.map(r => r.FakulteAdi).filter(Boolean));
    summaryCards = [
      { label: 'BULUNAN ÖĞRENCİ', value: data.length, sub: 'Filtre sonucu', tone: 'tone-blue', icon: 'users' },
      { label: 'FAKÜLTE SAYISI', value: facSet.size, sub: 'Temsil edilen fakülte', tone: 'tone-indigo', icon: 'school' },
      { label: 'BÖLÜM SAYISI', value: deptSet.size, sub: 'Farklı akademik bölüm', tone: 'tone-teal', icon: 'book' },
      { label: 'DURUM', value: loading ? 'Yükleniyor' : 'Güncel', sub: 'Canlı veritabanı sorgusu', tone: 'tone-amber', icon: 'chart' }
    ];
  }

  return <>
    <section className="page-header">
      <div className="page-title-wrap">
        <span className="page-icon"><Icon name={type === 'akademisyen-programi' ? 'calendar' : 'chart'} /></span>
        <div>
          <h1>{meta.title}</h1>
          <p className="page-desc">{meta.desc}</p>
        </div>
      </div>
      <div className="page-actions">
        <button type="button" className="btn-outline" onClick={load} disabled={loading}><Icon name="refresh" /><span>{loading ? 'Yükleniyor…' : 'Yenile'}</span></button>
        <button type="button" className="btn-pdf" onClick={() => exportFile('pdf')}><Icon name="pdf" /><span>PDF İndir</span></button>
        <button type="button" className="btn-excel" onClick={() => exportFile('xlsx')}><Icon name="excel" /><span>Excel İndir</span></button>
        <button type="button" className="btn-outline" onClick={() => exportFile('csv')}><Icon name="excel" /><span>CSV İndir</span></button>
      </div>
    </section>

    <section className="summary-grid">
      {summaryCards.map(c => <article key={c.label} className="summary-card">
        <div className="summary-top">
          <span className="summary-label">{c.label}</span>
          <span className={`summary-icon ${c.tone}`}><Icon name={c.icon} /></span>
        </div>
        <div className={`summary-value${c.isText ? ' summary-value-text' : ''}`}>{c.value}</div>
        <div className="summary-sub">{c.sub}</div>
      </article>)}
    </section>

    {(type === 'ogrenciler' || type === 'transkript' || type === 'akademisyen-programi' || type === 'ders-kayit') && <section className="filters">
      {type === 'ogrenciler' && <>
        <label>Ad<input value={ad} onChange={e => A(e.target.value)} placeholder="Ada göre ara" /></label>
        <label>Soyad<input value={soyad} onChange={e => S(e.target.value)} placeholder="Soyada göre ara" /></label>
      </>}
      {type === 'transkript' && <label>Öğrenci No<input type="text" value={ogrenciNo} onChange={e => O(e.target.value)} placeholder="Ör. 231002057" /></label>}
      {(type === 'akademisyen-programi' || type === 'ders-kayit') && (
        donemler.length > 0 ? (
          <label>Dönem
            <select value={term} onChange={e => T(e.target.value)}>
              <option value="">Tüm Dönemler</option>
              {donemler.map(d => <option key={d.DonemID} value={String(d.DonemID)}>{formatDonemLabel(d)}</option>)}
            </select>
          </label>
        ) : (
          <label>Dönem ID<input value={term} onChange={e => T(e.target.value)} placeholder="Tüm dönemler" /></label>
        )
      )}
      {type === 'ders-kayit' && (
        bolumler.length > 0 ? (
          <label>Bölüm
            <select value={bolumId} onChange={e => B(e.target.value)}>
              <option value="">Tüm Bölümler</option>
              {bolumler.map(b => <option key={b.BolumID} value={String(b.BolumID)}>{b.BolumAdi}</option>)}
            </select>
          </label>
        ) : (
          <label>Bölüm ID<input value={bolumId} onChange={e => B(e.target.value)} placeholder="Tüm bölümler" /></label>
        )
      )}
      <button type="button" className="btn-primary" onClick={load}>{loading ? 'Yükleniyor…' : 'Filtrele'}</button>
    </section>}

    {type === 'transkript' && gano?.AkademikGecmisTutarsizligi && gano?.TutarsizlikMesaji && (
      <p className="warning-banner" role="status">{gano.TutarsizlikMesaji}</p>
    )}
    {err && <p className="error-banner" role="alert">{err}</p>}

    <article className="table-card">
      <div className="table-card-head">
        <h3>Rapor Kayıtları</h3>
        <span className="panel-chip">{data.length} kayıt</span>
      </div>
      <div className="tablewrap">
        <Grid rows={data} keys={keys} />
        {!data.length && <p className="empty">Gösterilecek kayıt bulunamadı.</p>}
      </div>
    </article>
  </>;
}

function Grid({ rows, keys, actions }) {
  return <table>
    <thead>
      <tr>
        {keys.map(k => <th key={k}>{colLabels[k] || k}</th>)}
        {actions && <th>İşlem</th>}
      </tr>
    </thead>
    <tbody>
      {rows.map((row, i) => <tr key={i}>
        {keys.map(k => <td key={k}>{renderCell(k, row[k])}</td>)}
        {actions && <td className="cell-actions">{actions(row)}</td>}
      </tr>)}
    </tbody>
  </table>;
}

function Crud({ bolumler, donemler, aktifDonem, onMetaChanged }) {
  const session = getSession();
  const { entity } = useParams();
  let title = entity || '';
  try { title = decodeURIComponent(title); } catch {}
  const slug = slugs[title], table = tableNames[slug];
  const supportsTermFilter = Boolean(slug && termFilterableSlugs.has(slug));
  const [selectedDonem, setSelectedDonem] = useState('');
  const [rows, R] = useState([]), [err, E] = useState(''), [okMsg, setOkMsg] = useState(''), [file, F] = useState(null), [importErrors, setImportErrors] = useState([]), [loading, L] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editErr, setEditErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [passwordModalStudent, setPasswordModalStudent] = useState(null);

  useEffect(() => {
    if (supportsTermFilter && aktifDonem?.DonemID) {
      setSelectedDonem(String(aktifDonem.DonemID));
    } else if (!supportsTermFilter) {
      setSelectedDonem('');
    }
  }, [entity, aktifDonem?.DonemID]);

  async function load(donemOverride) {
    L(true); E('');
    try {
      const activeParam = donemOverride !== undefined ? donemOverride : selectedDonem;
      const query = supportsTermFilter && activeParam && activeParam !== 'ALL'
        ? `?donemId=${encodeURIComponent(activeParam)}`
        : '';
      const x = title === 'Silinmiş Kayıtlar' ? await api.get('/silinmis') : await api.get(`/crud/${slug}${query}`);
      R(Array.isArray(x.data) ? x.data : []);
    } catch {
      E('Kayıtlar yüklenemedi. Yetki ve bağlantıyı kontrol edin.');
    } finally {
      L(false);
    }
  }

  useEffect(() => {
    if (supportsTermFilter && aktifDonem?.DonemID && !selectedDonem) return;
    load();
  }, [entity, selectedDonem]);

  async function add() {
    if (!slug) return;
    const body = {};
    for (const c of fields[slug] || []) {
      const v = prompt(`${c} değerini girin`);
      if (v === null) return;
      if (v !== '') body[c] = v;
    }
    try {
      await api.post('/crud/' + slug, body);
      load();
      if (slug === 'donem' && onMetaChanged) onMetaChanged();
    } catch (e) {
      E(extractApiError(e, 'Kayıt eklenemedi. Zorunlu alan ve ilişkileri kontrol edin.'));
    }
  }
  async function edit(row) {
    if (slug === 'ogrenci') {
      setErrSafe('');
      setEditErr('');
      setEditModal(row);
      setEditForm({
        OgrenciNo: row.OgrenciNo ?? '',
        BolumID: row.BolumID != null ? String(row.BolumID) : '',
        Ad: row.Ad ?? '',
        Soyad: row.Soyad ?? '',
        Email: row.Email ?? '',
        Telefon: row.Telefon ?? '',
        Adres: row.Adres ?? '',
        Sinif: row.Sinif != null ? String(row.Sinif) : ''
      });
      return;
    }
    const idKey = Object.keys(row).find(k => k.endsWith('ID'));
    const body = {};
    for (const c of fields[slug] || []) {
      const v = prompt(`${c}`, row[c] ?? '');
      if (v === null) return;
      if (v !== '') body[c] = v;
    }
    try {
      await api.put(`/crud/${slug}/${row[idKey]}`, body);
      load();
      if (slug === 'donem' && onMetaChanged) onMetaChanged();
    } catch (ex) {
      E(ex.response?.data?.hata || 'Güncelleme başarısız oldu.');
    }
  }
  function setErrSafe(v) { E(v); setOkMsg(''); }
  async function saveStudentEdit(e) {
    e.preventDefault();
    if (!editModal) return;
    setSaving(true);
    setEditErr('');
    try {
      await api.put(`/crud/ogrenci/${editModal.OgrenciID}`, {
        OgrenciNo: (editForm.OgrenciNo ?? '').trim(),
        BolumID: editForm.BolumID === '' ? null : Number(editForm.BolumID),
        Ad: (editForm.Ad ?? '').trim(),
        Soyad: (editForm.Soyad ?? '').trim(),
        Email: (editForm.Email ?? '').trim(),
        Telefon: (editForm.Telefon ?? '').trim() || null,
        Adres: (editForm.Adres ?? '').trim() || null,
        Sinif: editForm.Sinif === '' ? null : Number(editForm.Sinif)
      });
      setEditModal(null);
      setOkMsg('Öğrenci kaydı başarıyla güncellendi.');
      await load();
    } catch (ex) {
      setEditErr(ex.response?.data?.hata || 'Güncelleme başarısız oldu.');
    } finally {
      setSaving(false);
    }
  }
  async function del(row) {
    const idKey = Object.keys(row).find(k => k.endsWith('ID'));
    if (!confirm('Bu kaydı silmek istiyor musunuz?')) return;
    try {
      await api.delete(`/crud/${slug}/${row[idKey]}`);
      load();
      if (slug === 'donem' && onMetaChanged) onMetaChanged();
    } catch {
      E('Silme başarısız. Bağlı kayıtları kontrol edin.');
    }
  }
  async function imp() {
    if (!file) { E('Lütfen içe aktarmak için bir .csv veya .txt dosyası seçiniz.'); return; }
    E(''); setOkMsg(''); setImportErrors([]);
    const fd = new FormData(); fd.append('file', file);
    try {
      const r = await api.post('/ogrenci/import', fd);
      const eklenen = Number(r.data?.eklenen || 0);
      const hatalar = Array.isArray(r.data?.hatalar) ? r.data.hatalar : [];
      setImportErrors(hatalar);
      if (eklenen > 0) {
        setOkMsg(`İçe aktarma tamamlandı. Eklenen: ${eklenen}${hatalar.length ? `; hatalı satır: ${hatalar.length}` : ''}.`);
      } else {
        E(`Kayıt eklenemedi; hatalı satır: ${hatalar.length}`);
      }
      load();
    } catch (ex) {
      E(ex.response?.data?.hata || 'Dosya yüklenemedi.');
    }
  }
  async function exportTableCsv() {
    if (!slug) return;
    E('');
    try {
      const r = await api.get(`/crud/${slug}/export-csv`, { responseType: 'blob' });
      downloadBlob(r.data, `${slug}.csv`);
    } catch {
      E('CSV dışa aktarma başarısız oldu.');
    }
  }

  const rawKeys = rows[0] ? Object.keys(rows[0]) : [];
  const keys = (slug === 'ogrenci' && session.isAdmin)
    ? rawKeys.filter(k => k !== 'Sube')
    : rawKeys;
  const displayRows = rows;

  return <>
    <section className="page-header">
      <div className="page-title-wrap">
        <span className="page-icon"><Icon name={title === 'Ders Programı' || title === 'Dönemler' ? 'calendar' : title === 'Öğrenciler' || title === 'Akademisyenler' ? 'users' : 'book'} /></span>
        <div>
          <h1>{title}</h1>
          <p className="page-desc">Akademik kayıt listesi ve yönetim işlemleri.</p>
        </div>
      </div>
      <div className="page-actions">
        <button type="button" className="btn-outline" onClick={() => load()} disabled={loading}><Icon name="refresh" /><span>{loading ? 'Yükleniyor…' : 'Yenile'}</span></button>
        {slug && can(table, 'Okuma') && <button type="button" className="btn-excel" onClick={exportTableCsv}><Icon name="excel" /><span>CSV Dışa Aktar</span></button>}
        {slug && can(table, 'Ekleme') && <button type="button" className="btn-primary" onClick={add}>+ Yeni Kayıt</button>}
      </div>
    </section>

    {supportsTermFilter && donemler.length > 0 && (
      <section className="filters">
        <label>Dönem
          <select value={selectedDonem || 'ALL'} onChange={e => setSelectedDonem(e.target.value)}>
            {donemler.map(d => (
              <option key={d.DonemID} value={String(d.DonemID)}>
                {formatDonemLabel(d)}{d.Aktif ? ' (Aktif)' : ''}
              </option>
            ))}
            <option value="ALL">Tüm Dönemler</option>
          </select>
        </label>
      </section>
    )}

    {title === 'Öğrenciler' && can('OGRENCI', 'Ekleme') && <article className="panel-card import-card">
      <h3>CSV / TXT Öğrenci İçe Aktar</h3>
      <div className="import-row">
        <input type="file" accept=".csv,.txt" onChange={e => { F(e.target.files[0]); setImportErrors([]); }} />
        <button type="button" className="btn-primary" onClick={imp}>Yükle ve Kaydet</button>
      </div>
      {importErrors.length > 0 && (
        <ul className="pwd-rules" role="alert" aria-label="İçe aktarma hatalı satırlar">
          {importErrors.slice(0, 10).map((it, idx) => (
            <li key={idx}>Satır {it.satir}: {it.hata}</li>
          ))}
        </ul>
      )}
    </article>}

    {err && <p className="error-banner" role="alert">{err}</p>}
    {okMsg && <p className="success-banner" role="status">{okMsg}</p>}
    <article className="table-card">
      <div className="table-card-head">
        <h3>{title} Listesi</h3>
        <span className="panel-chip">{displayRows.length} kayıt</span>
      </div>
      <div className="tablewrap">
        <Grid
          rows={displayRows}
          keys={keys}
          actions={slug && ((r) => <>
            {slug === 'ogrenci' && session.isAdmin && (
              <button
                type="button"
                className="btn-sm btn-password"
                onClick={() => { E(''); setOkMsg(''); setPasswordModalStudent(r); }}
              >
                Şifre Güncelle
              </button>
            )}
            {can(table, 'Guncelleme') && <button type="button" className="btn-sm btn-outline" onClick={() => edit(r)}>Düzenle</button>}
            {can(table, 'Silme') && <button type="button" className="btn-sm btn-danger" onClick={() => del(r)}>Sil</button>}
          </>)}
        />
        {!displayRows.length && <p className="empty">Kayıt bulunamadı.</p>}
      </div>
    </article>

    {editModal && (
      <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="student-edit-title">
        <div className="modal-card">
          <div className="modal-head">
            <div>
              <h3 id="student-edit-title">Öğrenci Kaydını Düzenle</h3>
              <p className="modal-sub">Sistem alanları salt okunurdur; öğrenci numarası değiştiğinde bağlı kullanıcı adı da güncellenir.</p>
            </div>
            <button type="button" className="btn-sm btn-outline" onClick={() => setEditModal(null)} disabled={saving}>Kapat</button>
          </div>
          <form className="modal-form" onSubmit={saveStudentEdit}>
            <div className="modal-grid">
              <label>
                Dahili ID (Salt Okunur)
                <input name="OgrenciID" value={editModal.OgrenciID ?? ''} readOnly disabled className="modal-readonly" />
              </label>
              <label>
                Kayıt Tarihi (Salt Okunur)
                <input name="KayitTarihi" value={editModal.KayitTarihi ? formatDate(editModal.KayitTarihi) : '—'} readOnly disabled className="modal-readonly" />
              </label>
              <label>
                Öğrenci No *
                <input
                  name="OgrenciNo"
                  value={editForm.OgrenciNo ?? ''}
                  onChange={e => setEditForm(f => ({ ...f, OgrenciNo: e.target.value }))}
                  maxLength={9}
                  placeholder="231002XXX"
                  required
                />
              </label>
              <label>
                Bölüm *
                {bolumler.length > 0 ? (
                  <select
                    name="BolumID"
                    value={editForm.BolumID ?? ''}
                    onChange={e => setEditForm(f => ({ ...f, BolumID: e.target.value }))}
                    required
                  >
                    <option value="">Bölüm seçiniz</option>
                    {bolumler.map(b => (
                      <option key={b.BolumID} value={String(b.BolumID)}>{b.BolumID} — {b.BolumAdi}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    name="BolumID"
                    type="number"
                    value={editForm.BolumID ?? ''}
                    onChange={e => setEditForm(f => ({ ...f, BolumID: e.target.value }))}
                    required
                  />
                )}
              </label>
              <label>
                Ad *
                <input
                  name="Ad"
                  value={editForm.Ad ?? ''}
                  onChange={e => setEditForm(f => ({ ...f, Ad: e.target.value }))}
                  maxLength={60}
                  required
                />
              </label>
              <label>
                Soyad *
                <input
                  name="Soyad"
                  value={editForm.Soyad ?? ''}
                  onChange={e => setEditForm(f => ({ ...f, Soyad: e.target.value }))}
                  maxLength={60}
                  required
                />
              </label>
              <label>
                E-posta *
                <input
                  name="Email"
                  type="email"
                  value={editForm.Email ?? ''}
                  onChange={e => setEditForm(f => ({ ...f, Email: e.target.value }))}
                  maxLength={160}
                  required
                />
              </label>
              <label>
                Telefon (05XXXXXXXXX veya boş)
                <input
                  name="Telefon"
                  value={editForm.Telefon ?? ''}
                  onChange={e => setEditForm(f => ({ ...f, Telefon: e.target.value }))}
                  maxLength={11}
                  placeholder="05XXXXXXXXX"
                />
              </label>
              <label className="modal-span-2">
                Adres
                <input
                  name="Adres"
                  value={editForm.Adres ?? ''}
                  onChange={e => setEditForm(f => ({ ...f, Adres: e.target.value }))}
                  maxLength={300}
                />
              </label>
              <label>
                Sınıf
                <select
                  name="Sinif"
                  value={editForm.Sinif ?? ''}
                  onChange={e => setEditForm(f => ({ ...f, Sinif: e.target.value }))}
                >
                  <option value="">Belirtilmemiş</option>
                  {[1, 2, 3, 4, 5, 6].map(s => <option key={s} value={String(s)}>{s}. Sınıf</option>)}
                </select>
              </label>
            </div>
            {editErr && <p className="error-banner" role="alert">{editErr}</p>}
            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => setEditModal(null)} disabled={saving}>İptal</button>
              <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Değişiklikleri Kaydet'}</button>
            </div>
          </form>
        </div>
      </div>
    )}

    {passwordModalStudent && session.isAdmin && (
      <StudentPasswordModal
        student={passwordModalStudent}
        onClose={() => setPasswordModalStudent(null)}
        onSuccess={(message) => {
          setPasswordModalStudent(null);
          E('');
          setOkMsg(message);
        }}
      />
    )}
  </>;
}

const permissionTables = [
  { table: 'OGRENCI', label: 'Öğrenciler' },
  { table: 'AKADEMISYEN', label: 'Akademisyenler' },
  { table: 'FAKULTE', label: 'Fakülteler' },
  { table: 'BOLUM', label: 'Bölümler' },
  { table: 'DERS', label: 'Dersler' },
  { table: 'DONEM', label: 'Dönemler' },
  { table: 'DERS_PROGRAMI', label: 'Ders Programı' },
  { table: 'DERS_KAYIT', label: 'Ders Kayıt & Notlar' }
];

function Users() {
  const [rows, R] = useState([]), [msg, M] = useState(''), [okMsg, setOkMsg] = useState('');
  const [permUser, setPermUser] = useState(null);
  const [permRows, setPermRows] = useState([]);
  const [permLoading, setPermLoading] = useState(false);
  const [permSaving, setPermSaving] = useState(false);
  const [permErr, setPermErr] = useState('');

  async function load() {
    M('');
    try { R((await api.get('/kullanicilar')).data); } catch { M('Kullanıcı listesi alınamadı.'); }
  }
  useEffect(() => { load(); }, []);

  async function add() {
    M(''); setOkMsg('');
    const KullaniciAdi = prompt('Kullanıcı adı');
    const Sifre = prompt('İlk şifre');
    const Rol = prompt('Rol (Admin/Staff/Student)', 'Staff');
    if (!KullaniciAdi || !Sifre || !Rol) return;
    try {
      await api.post('/kullanicilar', { KullaniciAdi: KullaniciAdi.trim(), Sifre, Rol: Rol.trim() });
      setOkMsg(`"${KullaniciAdi.trim()}" kullanıcısı oluşturuldu.`);
      load();
    } catch (ex) {
      M(ex.response?.data?.hata || (typeof ex.response?.data === 'string' ? ex.response.data : 'Kullanıcı oluşturulamadı.'));
    }
  }

  async function removeUser(r) {
    if (!window.confirm(`"${r.KullaniciAdi}" kullanıcısını kalıcı olarak silmek istiyor musunuz?`)) return;
    M(''); setOkMsg('');
    try {
      await api.delete(`/kullanicilar/${r.KullaniciID}`);
      setOkMsg(`"${r.KullaniciAdi}" kullanıcısı silindi.`);
      load();
    } catch (ex) {
      M(ex.response?.data?.hata || 'Kullanıcı silinemedi.');
    }
  }

  async function toggleActive(r) {
    M(''); setOkMsg('');
    try {
      await api.patch(`/kullanicilar/${r.KullaniciID}/aktif`);
      setOkMsg(`"${r.KullaniciAdi}" kullanıcısının durumu güncellendi.`);
      await load();
    } catch (ex) {
      M(extractApiError(ex, 'Kullanıcı durumu güncellenemedi.'));
    }
  }

  async function openPermissions(user) {
    setPermUser(user);
    setPermErr('');
    setPermLoading(true);
    try {
      const res = await api.get(`/kullanicilar/${user.KullaniciID}/yetkiler`);
      const existing = Array.isArray(res.data) ? res.data : [];
      setPermRows(permissionTables.map(item => {
        const found = existing.find(x => String(x.TabloAdi || '').toUpperCase() === item.table);
        return {
          TabloAdi: item.table,
          label: item.label,
          Okuma: Boolean(found?.Okuma),
          Ekleme: Boolean(found?.Ekleme),
          Guncelleme: Boolean(found?.Guncelleme),
          Silme: Boolean(found?.Silme)
        };
      }));
    } catch {
      setPermErr('Kullanıcı yetkileri yüklenemedi.');
      setPermRows(permissionTables.map(item => ({
        TabloAdi: item.table, label: item.label, Okuma: false, Ekleme: false, Guncelleme: false, Silme: false
      })));
    } finally {
      setPermLoading(false);
    }
  }

  function togglePerm(table, key) {
    setPermRows(prev => prev.map(row => row.TabloAdi === table ? { ...row, [key]: !row[key] } : row));
  }

  async function savePermissions(e) {
    e.preventDefault();
    if (!permUser) return;
    setPermSaving(true);
    setPermErr('');
    try {
      const payload = permRows.map(({ TabloAdi, Okuma, Ekleme, Guncelleme, Silme }) => ({
        TabloAdi, Okuma, Ekleme, Guncelleme, Silme
      }));
      await api.put(`/kullanicilar/${permUser.KullaniciID}/yetkiler`, payload);
      setOkMsg(`"${permUser.KullaniciAdi}" kullanıcısının yetkileri güncellendi.`);
      setPermUser(null);
    } catch (ex) {
      setPermErr(ex.response?.data?.hata || 'Yetkiler kaydedilemedi.');
    } finally {
      setPermSaving(false);
    }
  }

  return <>
    <section className="page-header">
      <div className="page-title-wrap">
        <span className="page-icon"><Icon name="users" /></span>
        <div><h1>Kullanıcı Yönetimi</h1><p className="page-desc">Sistem kullanıcı hesapları, aktiflik durumları ve tablo bazlı yetkiler.</p></div>
      </div>
      <div className="page-actions">
        <button type="button" className="btn-outline" onClick={load}><Icon name="refresh" /><span>Yenile</span></button>
        <button type="button" className="btn-primary" onClick={add}>+ Kullanıcı Ekle</button>
      </div>
    </section>
    {msg && <p className="error-banner" role="alert">{msg}</p>}
    {okMsg && <p className="success-banner" role="status">{okMsg}</p>}
    <article className="table-card">
      <div className="table-card-head"><h3>Kullanıcılar</h3><span className="panel-chip">{rows.length} hesap</span></div>
      <div className="tablewrap">
        <Grid rows={rows} keys={rows[0] ? Object.keys(rows[0]) : []} actions={r => <>
          <button type="button" className="btn-sm btn-outline" onClick={() => openPermissions(r)}>Yetkiler</button>
          <button type="button" className="btn-sm btn-outline" onClick={() => toggleActive(r)}>{r.Aktif ? 'Pasifleştir' : 'Etkinleştir'}</button>
          <button type="button" className="btn-sm btn-danger" onClick={() => removeUser(r)}>Sil</button>
        </>} />
      </div>
    </article>

    {permUser && (
      <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="perm-modal-title">
        <div className="modal-card">
          <div className="modal-head">
            <div>
              <h3 id="perm-modal-title">Kullanıcı Yetkileri — {permUser.KullaniciAdi}</h3>
              <p className="modal-sub">Tablo bazlı okuma, ekleme, güncelleme ve silme izinlerini belirleyin.</p>
            </div>
            <button type="button" className="btn-sm btn-outline" onClick={() => setPermUser(null)} disabled={permSaving}>Kapat</button>
          </div>
          {permLoading ? (
            <p className="empty">Yetkiler yükleniyor…</p>
          ) : (
            <form className="modal-form" onSubmit={savePermissions}>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Tablo</th>
                      <th>Okuma</th>
                      <th>Ekleme</th>
                      <th>Güncelleme</th>
                      <th>Silme</th>
                    </tr>
                  </thead>
                  <tbody>
                    {permRows.map(row => (
                      <tr key={row.TabloAdi}>
                        <td><strong>{row.label}</strong> <span className="cell-muted">({row.TabloAdi})</span></td>
                        <td><input type="checkbox" checked={row.Okuma} onChange={() => togglePerm(row.TabloAdi, 'Okuma')} /></td>
                        <td><input type="checkbox" checked={row.Ekleme} onChange={() => togglePerm(row.TabloAdi, 'Ekleme')} /></td>
                        <td><input type="checkbox" checked={row.Guncelleme} onChange={() => togglePerm(row.TabloAdi, 'Guncelleme')} /></td>
                        <td><input type="checkbox" checked={row.Silme} onChange={() => togglePerm(row.TabloAdi, 'Silme')} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {permErr && <p className="error-banner" role="alert">{permErr}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={() => setPermUser(null)} disabled={permSaving}>İptal</button>
                <button type="submit" className="btn-primary" disabled={permSaving}>{permSaving ? 'Kaydediliyor…' : 'Yetkileri Kaydet'}</button>
              </div>
            </form>
          )}
        </div>
      </div>
    )}
  </>;
}

function Backup() {
  const [klasor, setKlasor] = useState('C:\\OBS\\Yedekler');
  const [files, setFiles] = useState([]);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load(dirOverride) {
    setErr('');
    const targetDir = (dirOverride !== undefined ? dirOverride : klasor).trim();
    try {
      const q = targetDir ? `?klasor=${encodeURIComponent(targetDir)}` : '';
      const r = await api.get(`/yedekler${q}`);
      const list = Array.isArray(r.data) ? r.data : (Array.isArray(r.data?.dosyalar) ? r.data.dosyalar : []);
      if (r.data?.klasor) setKlasor(r.data.klasor);
      setFiles(list);
      setSelected(prev => (list.some(x => x.dosyaAdi === prev) ? prev : (list[0]?.dosyaAdi || '')));
    } catch (ex) {
      setErr(ex.response?.data?.hata || 'Yedek listesi alınamadı.');
    }
  }

  useEffect(() => { load(''); }, []);

  async function takeBackup() {
    const trimmed = klasor.trim();
    if (!trimmed) { setErr('Lütfen geçerli bir yedekleme klasörü yolu giriniz.'); return; }
    setBusy(true); setErr(''); setMsg('');
    try {
      const r = await api.post('/yedekle', { klasor: trimmed });
      setMsg(r.data?.mesaj || 'Veritabanı yedeği alındı.');
      await load(trimmed);
    } catch (ex) {
      setErr(ex.response?.data?.hata || 'Yedek alma işlemi başarısız oldu.');
    } finally {
      setBusy(false);
    }
  }

  async function restoreBackup() {
    const trimmed = klasor.trim();
    if (!trimmed) { setErr('Lütfen geçerli bir yedekleme klasörü yolu giriniz.'); return; }
    if (!selected) return;
    const confirmed = window.confirm(
      `UYARI: "${trimmed}\\${selected}" yedeğinden geri dönülecek.\n\nBu işlem sırasında OBSDB veritabanı geçici olarak tek kullanıcı moduna alınacak, açık bağlantılar kapatılacak ve mevcut veriler seçilen yedekle değiştirilecektir.\n\nDevam etmek istiyor musunuz?`
    );
    if (!confirmed) return;
    setBusy(true); setErr(''); setMsg('');
    try {
      const r = await api.post('/yedekten-don', { dosyaAdi: selected, klasor: trimmed });
      setMsg(r.data?.mesaj || 'Veritabanı yedekten geri yüklendi.');
      await load(trimmed);
    } catch (ex) {
      setErr(ex.response?.data?.hata || 'Yedekten dönme işlemi başarısız oldu.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <section className="page-header">
      <div className="page-title-wrap">
        <span className="page-icon"><Icon name="lock" /></span>
        <div>
          <h1>Veritabanı Yedekleme ve Geri Yükleme</h1>
          <p className="page-desc">OBSDB veritabanının tam yedeğini (.bak) seçtiğiniz klasöre alın veya mevcut bir yedekten geri dönün.</p>
        </div>
      </div>
      <div className="page-actions">
        <button type="button" className="btn-outline" onClick={() => load()} disabled={busy}><Icon name="refresh" /><span>Yenile</span></button>
      </div>
    </section>

    <article className="panel-card">
      <div className="panel-card-head">
        <h2>Yedekleme İşlemleri</h2>
        <span className="panel-chip">{files.length} yedek dosyası</span>
      </div>
      <p className="warning-banner" role="note">
        Varsayım ve Uyarı: SQL Server servis hesabının belirtilen yedek klasörüne yazma/okuma izni bulunmalıdır. Yedekten dönme işlemi sırasında veritabanı geçici olarak SINGLE_USER moduna alınır, geri yükleme sonrası MULTI_USER moduna döndürülür.
      </p>
      <div className="backup-card">
        <label className="backup-select">
          Yedek Klasörü / Yolu
          <input
            type="text"
            value={klasor}
            onChange={e => setKlasor(e.target.value)}
            placeholder="Ör. C:\OBS\Yedekler"
            disabled={busy}
          />
        </label>
        <button type="button" className="btn-outline" onClick={() => load()} disabled={busy}>
          Klasörü Listele
        </button>
        <button type="button" className="btn-primary" onClick={takeBackup} disabled={busy}>
          {busy ? 'İşlem yapılıyor…' : 'Yedekle'}
        </button>
        <label className="backup-select">
          Yedek Dosyası (.bak)
          <select value={selected} onChange={e => setSelected(e.target.value)} disabled={busy || !files.length}>
            {!files.length && <option value="">Henüz yedek dosyası yok</option>}
            {files.map(f => (
              <option key={f.dosyaAdi} value={f.dosyaAdi}>
                {f.dosyaAdi}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn-danger" onClick={restoreBackup} disabled={busy || !selected}>
          Yedekten Dön
        </button>
      </div>
      {msg && <p className="success-banner backup-msg" role="status">{msg}</p>}
      {err && <p className="error-banner" role="alert">{err}</p>}
    </article>
  </>;
}

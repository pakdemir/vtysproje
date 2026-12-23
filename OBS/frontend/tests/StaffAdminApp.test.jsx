import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { api, clearAuthSession, setAuthSession } from '../api.jsx';
import StaffAdminApp, { extractApiError } from '../StaffAdminApp.jsx';

describe('StaffAdminApp rotaları (Admin ve Staff)', () => {
  beforeEach(() => {
    localStorage.clear();
    setAuthSession({ token: 'dummy-token', kullanici: 'admin', rol: 'Admin', mustChangePassword: false, yetkiler: [] });

    vi.spyOn(api, 'get').mockImplementation((url) => {
      if (url === '/meta') {
        return Promise.resolve({
          data: {
            bolumler: [{ BolumID: 3, BolumAdi: 'Bilgisayar Mühendisliği' }],
            donemler: [{ DonemID: 5, AkademikYil: '2026-2027', Yil: 2026, Yariyil: 1, Aktif: true }],
            aktifDonem: { DonemID: 5, AkademikYil: '2026-2027', Yil: 2026, Yariyil: 1, Aktif: true }
          }
        });
      }
      if (url.startsWith('/crud/ogrenci')) {
        return Promise.resolve({
          data: [
            { OgrenciID: 69, OgrenciNo: '231002040', Ad: 'Halime Sude', Soyad: 'Pakdemir', BolumID: 3, Email: 'halime.pakdemir@ogr.duzce.edu.tr', Sinif: 3 }
          ]
        });
      }
      if (url.startsWith('/crud/') || url === '/silinmis' || url === '/kullanicilar') {
        return Promise.resolve({ data: [] });
      }
      if (url.startsWith('/yedekler')) {
        return Promise.resolve({ data: { klasor: 'C:\\OBS\\Yedekler', dosyalar: [] } });
      }
      if (url.startsWith('/rapor/transkript/')) {
        return Promise.resolve({
          data: {
            dersler: [],
            gano: {
              OgrenciNo: '231002057',
              OgrenciAdSoyad: 'Ayça Melek Kurt',
              BolumAdi: 'Bilgisayar Mühendisliği',
              ToplamDersSayisi: 23,
              NotlandirilmisDersSayisi: 16,
              ToplamKredi: 81,
              ToplamAKTS: 125,
              HesaplananKredi: 56,
              TamamlananKredi: 53,
              TamamlananAKTS: 83,
              GANO: 2.56,
              NotBilgisiVar: true,
              AkademikGecmisTutarsizligi: false
            }
          }
        });
      }
      return Promise.resolve({ data: [] });
    });
  });

  afterEach(() => {
    cleanup();
    clearAuthSession();
    vi.restoreAllMocks();
  });

  it('Türkçe karakterli /kayit/%C3%96%C4%9Frenciler rotasında hatasız açılır, Şifre Güncelle ve CSV Dışa Aktar butonlarını gösterir', async () => {
    render(
      <MemoryRouter initialEntries={['/kayit/%C3%96%C4%9Frenciler']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('231002040')).toBeTruthy();
    });
    expect(screen.getByRole('heading', { name: 'Öğrenciler' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Şifre Güncelle' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /CSV Dışa Aktar/i })).toBeTruthy();
  });

  it('Yedekleme (/yedekleme) kullanıcı klasör yolu alanıyla ve Silinmiş Kayıtlar rotasıyla hatasız açılır', async () => {
    render(
      <MemoryRouter initialEntries={['/yedekleme']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Veritabanı Yedekleme ve Geri Yükleme/i })).toBeTruthy();
    });
    expect(screen.getByLabelText(/Yedek Klasörü \/ Yolu/i)).toBeTruthy();

    cleanup();
    render(
      <MemoryRouter initialEntries={['/kayit/Silinmi%C5%9F%20Kay%C4%B1tlar']}>
        <StaffAdminApp />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Silinmiş Kayıtlar' })).toBeTruthy();
    });
  });

  it('Personel (Staff) rolüyle /kayit/Öğrenciler hatasız açılır ve Şifre Güncelle butonu gizlenir', async () => {
    setAuthSession({
      token: 'staff-token',
      kullanici: 'kullanici',
      rol: 'Staff',
      mustChangePassword: false,
      yetkiler: [{ TabloAdi: 'OGRENCI', Okuma: true, Ekleme: true, Guncelleme: false, Silme: false }]
    });

    render(
      <MemoryRouter initialEntries={['/kayit/%C3%96%C4%9Frenciler']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('231002040')).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: 'Şifre Güncelle' })).toBeNull();
  });

  it('Transkript raporu (/rapor/transkript) hatasız açılır ve GANO değerini gösterir', async () => {
    render(
      <MemoryRouter initialEntries={['/rapor/transkript']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('2.56')).toBeTruthy();
    });
  });

  it('Rapor özet kartları SP sütun adlarını doğru okur (bolum, ders-basari, akademisyen-programi, ogrenciler)', async () => {
    vi.spyOn(api, 'get').mockImplementation((url) => {
      if (url === '/meta') return Promise.resolve({ data: { bolumler: [], donemler: [], aktifDonem: null } });
      if (url === '/rapor/bolum') {
        return Promise.resolve({
          data: [
            { BolumID: 1, BolumAdi: 'Bilgisayar Müh.', FakulteAdi: 'Mühendislik', ToplamOgrenciSayisi: 12, ToplamDersSayisi: 7 },
            { BolumID: 2, BolumAdi: 'İşletme', FakulteAdi: 'İİBF', ToplamOgrenciSayisi: 8, ToplamDersSayisi: 5 }
          ]
        });
      }
      if (url === '/rapor/ders-basari') {
        return Promise.resolve({
          data: [
            { DersKodu: 'BM101', DersAdi: 'Giriş', GenelOrtalama: 82.0, GecenOgrenciSayisi: 9, KalanOgrenciSayisi: 1 },
            { DersKodu: 'BM103', DersAdi: 'Programlama', GenelOrtalama: 74.0, GecenOgrenciSayisi: 6, KalanOgrenciSayisi: 4 }
          ]
        });
      }
      if (url.startsWith('/rapor/akademisyen-programi')) {
        return Promise.resolve({
          data: [
            { AkademisyenID: 1, AkademisyenAdSoyad: 'Prof. Dr. Ali Kaya', Unvan: 'Prof. Dr.', Derslik: 'D-101', Gun: 'Pazartesi' },
            { AkademisyenID: 2, AkademisyenAdSoyad: 'Prof. Dr. Veli Can', Unvan: 'Prof. Dr.', Derslik: 'D-102', Gun: 'Salı' }
          ]
        });
      }
      if (url.startsWith('/rapor/ogrenciler')) {
        return Promise.resolve({
          data: [
            { OgrenciNo: '231002040', Ad: 'Halime', Soyad: 'Pakdemir', BolumAdi: 'Bilgisayar Müh.', FakulteAdi: 'Mühendislik' },
            { OgrenciNo: '231002068', Ad: 'Ebru', Soyad: 'Tekin', BolumAdi: 'İşletme', FakulteAdi: 'İİBF' }
          ]
        });
      }
      return Promise.resolve({ data: [] });
    });

    const getCardValue = (label) => {
      const labelEl = screen.getByText(label);
      return labelEl.closest('.summary-card').querySelector('.summary-value').textContent;
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/rapor/bolum']}>
        <StaffAdminApp />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(getCardValue('TOPLAM ÖĞRENCİ')).toBe('20');
      expect(getCardValue('TOPLAM DERS')).toBe('12');
    });
    unmount();

    const r2 = render(
      <MemoryRouter initialEntries={['/rapor/ders-basari']}>
        <StaffAdminApp />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(getCardValue('GENEL ORTALAMA')).toBe('78.0');
      expect(getCardValue('GEÇEN KAYIT')).toBe('15');
      expect(getCardValue('KALAN KAYIT')).toBe('5');
    });
    r2.unmount();

    const r3 = render(
      <MemoryRouter initialEntries={['/rapor/akademisyen-programi']}>
        <StaffAdminApp />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(getCardValue('AKADEMİSYEN SAYISI')).toBe('2');
    });
    r3.unmount();

    render(
      <MemoryRouter initialEntries={['/rapor/ogrenciler']}>
        <StaffAdminApp />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(getCardValue('FAKÜLTE SAYISI')).toBe('2');
      expect(getCardValue('BÖLÜM SAYISI')).toBe('2');
    });
  });

  it('Crud.add nesne veya string API hatasında React çökmeden güvenli hata mesajı gösterir', async () => {
    expect(extractApiError({ response: { data: { hata: 'Mükerrer kayıt' } } }, 'Varsayılan')).toBe('Mükerrer kayıt');
    expect(extractApiError({ response: { data: 'Düz metin hata' } }, 'Varsayılan')).toBe('Düz metin hata');

    vi.spyOn(window, 'prompt').mockReturnValue('Yeni Fakülte');
    vi.spyOn(api, 'post').mockRejectedValue({ response: { status: 400, data: { hata: 'Bu fakülte zaten kayıtlı.' } } });

    render(
      <MemoryRouter initialEntries={['/kayit/Fak%C3%BClteler']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /\+ Yeni Kayıt/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /\+ Yeni Kayıt/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Bu fakülte zaten kayıtlı.');
    });
  });

  it('Öğrenci düzenleme modalında KayitTarihi null iken [object Object] yerine — gösterir', async () => {
    vi.spyOn(api, 'get').mockImplementation((url) => {
      if (url === '/meta') return Promise.resolve({ data: { bolumler: [{ BolumID: 3, BolumAdi: 'BM' }], donemler: [], aktifDonem: null } });
      if (url.startsWith('/crud/ogrenci')) {
        return Promise.resolve({
          data: [{ OgrenciID: 69, OgrenciNo: '231002040', Ad: 'Halime', Soyad: 'Pakdemir', BolumID: 3, Email: 'h@ogr.duzce.edu.tr', KayitTarihi: null, Sinif: 3 }]
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={['/kayit/%C3%96%C4%9Frenciler']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('231002040')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Düzenle' }));

    const tarihInput = screen.getByLabelText(/Kayıt Tarihi/i);
    expect(tarihInput.value).toBe('—');
    expect(tarihInput.value).not.toContain('[object Object]');
  });

  it('Kullanıcı pasifleştirme API hatasında hata mesajı gösterir ve çökmez', async () => {
    vi.spyOn(api, 'get').mockImplementation((url) => {
      if (url === '/meta') return Promise.resolve({ data: { bolumler: [], donemler: [], aktifDonem: null } });
      if (url === '/kullanicilar') {
        return Promise.resolve({
          data: [{ KullaniciID: 2, KullaniciAdi: 'kullanici', Rol: 'Staff', Aktif: true }]
        });
      }
      return Promise.resolve({ data: [] });
    });
    vi.spyOn(api, 'patch').mockRejectedValue({ response: { status: 500, data: { hata: 'Sunucu hatası oluştu.' } } });

    render(
      <MemoryRouter initialEntries={['/kullanicilar']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pasifleştir' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Pasifleştir' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Sunucu hatası oluştu.');
    });
    expect(screen.queryByRole('status')).toBeNull();
  });
});

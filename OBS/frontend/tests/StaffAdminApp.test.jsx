import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { api } from '../api.jsx';
import StaffAdminApp from '../StaffAdminApp.jsx';

describe('StaffAdminApp rotaları (Admin ve Staff)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'dummy-token');
    localStorage.setItem('kullanici', 'admin');
    localStorage.setItem('rol', 'Admin');
    localStorage.setItem('yetkiler', '[]');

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
      if (url.startsWith('/crud/') || url === '/silinmis' || url === '/kullanicilar' || url === '/yedekler') {
        return Promise.resolve({ data: [] });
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
    vi.restoreAllMocks();
  });

  it('Türkçe karakterli /kayit/%C3%96%C4%9Frenciler rotasında hatasız açılır ve Şifre Güncelle butonunu gösterir', async () => {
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
  });

  it('Yedekleme (/yedekleme) ve Silinmiş Kayıtlar rotaları hatasız açılır', async () => {
    render(
      <MemoryRouter initialEntries={['/yedekleme']}>
        <StaffAdminApp />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Veritabanı Yedekleme ve Geri Yükleme/i })).toBeTruthy();
    });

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
    localStorage.setItem('kullanici', 'kullanici');
    localStorage.setItem('rol', 'Staff');
    localStorage.setItem('yetkiler', JSON.stringify([{ TabloAdi: 'OGRENCI', Okuma: true, Ekleme: true, Guncelleme: false, Silme: false }]));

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
});

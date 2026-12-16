import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { calculateGano, formatGanoDisplay, NO_GRADE_MESSAGE } from '../ganoUtils.js';
import { StudentGrades, StudentHome, StudentTranscript } from '../StudentApp.jsx';

describe('formatGanoDisplay', () => {
  it('kesinleşmiş not yoksa 0.00 yerine Not bilgisi bulunamadı döner', () => {
    const res = formatGanoDisplay({
      GANO: null,
      NotBilgisiVar: false,
      NotlandirilmisDersSayisi: 0,
      NotuGirilmemisDersSayisi: 5,
      AkademikGecmisTutarsizligi: true,
      TutarsizlikMesaji: 'Öğrenci 3. sınıf olarak kayıtlı olmasına rağmen sistemde henüz kesinleşmiş geçmiş dönem ders notu bulunmamaktadır.'
    });

    expect(res.value).toBe(NO_GRADE_MESSAGE);
    expect(res.value).not.toBe('0.00');
    expect(res.hasGrades).toBe(false);
    expect(res.warning).toContain('3. sınıf');
  });

  it('kesinleşmiş FF notu varsa gerçek 0.00 değerini iki ondalıkla döner', () => {
    const res = formatGanoDisplay({
      GANO: 0,
      NotBilgisiVar: true,
      NotlandirilmisDersSayisi: 1,
      NotuGirilmemisDersSayisi: 0,
      GanoAciklama: '1 kesinleşmiş ders üzerinden (4 kredi)',
      AkademikGecmisTutarsizligi: false
    });

    expect(res.value).toBe('0.00');
    expect(res.hasGrades).toBe(true);
    expect(res.warning).toBeNull();
  });

  it('calculateGano sp_NotOrtalamasi ile birebir aynı ağırlıklı kredi ve tekrar kuralını uygular', () => {
    const out = calculateGano([
      { KayitID: 1, DersID: 1, Kredi: 3, HarfNotu: 'AA', Yil: 2024, Yariyil: 1 },
      { KayitID: 2, DersID: 2, Kredi: 4, HarfNotu: 'FF', Yil: 2024, Yariyil: 1 },
      { KayitID: 3, DersID: 2, Kredi: 4, HarfNotu: 'BB', Yil: 2025, Yariyil: 1 },
      { KayitID: 4, DersID: 3, Kredi: 5, HarfNotu: null, Yil: 2026, Yariyil: 1 }
    ]);
    // (3*4.0 + 4*3.0) / 7 = 24 / 7 = 3.43
    expect(out.gano).toBe(3.43);
    expect(out.gradedCredits).toBe(7);
    expect(out.gradedCount).toBe(2);
  });
});

describe('Öğrenci ekranları GANO tutarlılığı', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('Ana Sayfa, Ders Kayıt & Notlar ve Transkript ekranlarında aynı gerçek GANO değerini gösterir', async () => {
    const sharedGano = {
      OgrenciID: 21,
      OgrenciNo: '231002068',
      OgrenciAdSoyad: 'Ebru Tekin',
      Sinif: 3,
      BolumAdi: 'İşletme',
      ToplamDersSayisi: 3,
      NotlandirilmisDersSayisi: 3,
      NotuGirilmemisDersSayisi: 0,
      ToplamKredi: 9,
      ToplamAKTS: 15,
      HesaplananKredi: 9,
      TamamlananKredi: 9,
      TamamlananAKTS: 15,
      GANO: 2.83,
      NotBilgisiVar: true,
      GanoAciklama: '3 kesinleşmiş ders üzerinden (9 kredi)',
      AkademikGecmisTutarsizligi: false,
      TutarsizlikMesaji: null
    };
    const dersler = [
      { KayitID: 59, DersKodu: 'ISL101', DersAdi: 'İşletme', Kredi: 3, AKTS: 5, VizeNotu: 70, FinalNotu: 75, HarfNotu: 'CC', Durum: 'Geçti' },
      { KayitID: 65, DersKodu: 'ISL201', DersAdi: 'Pazarlama', Kredi: 3, AKTS: 5, VizeNotu: 80, FinalNotu: 85, HarfNotu: 'BB', Durum: 'Geçti' },
      { KayitID: 67, DersKodu: 'ISL203', DersAdi: 'İK', Kredi: 3, AKTS: 5, VizeNotu: 85, FinalNotu: 90, HarfNotu: 'BA', Durum: 'Geçti' }
    ];
    const mockApi = {
      get: vi.fn().mockResolvedValue({ data: { dersler, gano: sharedGano } })
    };

    render(
      <MemoryRouter>
        <StudentHome
          summary={{
            profil: { Ad: 'Ebru', Soyad: 'Tekin', Sinif: 3 },
            aktifDonem: { Yil: 2026, Yariyil: 1 },
            dersSayisi: 3,
            gano: sharedGano
          }}
          onRefresh={vi.fn()}
        />
        <StudentGrades apiClient={mockApi} />
        <StudentTranscript apiClient={mockApi} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('student-grades-gano').textContent).toBe('2.83');
      expect(screen.getByTestId('student-transcript-gano').textContent).toBe('2.83');
    });
    expect(screen.getByTestId('student-home-gano').textContent).toBe('2.83');
  });

  it('3. sınıf olup hiç kesinleşmiş notu bulunmayan öğrencide 0.00 yerine Not bilgisi bulunamadı ve tutarsızlık uyarısı gösterir', async () => {
    const ungradedGano = {
      OgrenciID: 68,
      OgrenciNo: '231002036',
      OgrenciAdSoyad: 'Yaren Naz Bildik',
      Sinif: 3,
      BolumAdi: 'Bilgisayar Mühendisliği',
      ToplamDersSayisi: 5,
      NotlandirilmisDersSayisi: 0,
      NotuGirilmemisDersSayisi: 5,
      ToplamKredi: 20,
      ToplamAKTS: 28,
      HesaplananKredi: 0,
      TamamlananKredi: 0,
      TamamlananAKTS: 0,
      GANO: null,
      NotBilgisiVar: false,
      GanoAciklama: NO_GRADE_MESSAGE,
      AkademikGecmisTutarsizligi: true,
      TutarsizlikMesaji: 'Öğrenci 3. sınıf olarak kayıtlı olmasına rağmen sistemde henüz kesinleşmiş geçmiş dönem ders notu bulunmamaktadır.'
    };
    const mockApi = {
      get: vi.fn().mockResolvedValue({ data: { dersler: [], gano: ungradedGano } })
    };

    render(
      <MemoryRouter>
        <StudentHome
          summary={{
            profil: { Ad: 'Yaren Naz', Soyad: 'Bildik', Sinif: 3 },
            aktifDonem: { Yil: 2026, Yariyil: 1 },
            dersSayisi: 5,
            gano: ungradedGano
          }}
          onRefresh={vi.fn()}
        />
        <StudentGrades apiClient={mockApi} />
        <StudentTranscript apiClient={mockApi} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('student-grades-gano').textContent).toBe(NO_GRADE_MESSAGE);
      expect(screen.getByTestId('student-transcript-gano').textContent).toBe(NO_GRADE_MESSAGE);
    });

    expect(screen.getByTestId('student-home-gano').textContent).toBe(NO_GRADE_MESSAGE);
    expect(screen.getByTestId('student-gano-warning').textContent).toContain('3. sınıf');
    expect(screen.getByTestId('student-grades-warning').textContent).toContain('3. sınıf');
    expect(screen.getByTestId('student-transcript-warning').textContent).toContain('3. sınıf');
  });

  it('Ana Sayfa 5 özet kartını ve Transkript dönem bazlı ortalamaları gösterir', async () => {
    const gano = {
      OgrenciID: 69,
      OgrenciNo: '231002040',
      OgrenciAdSoyad: 'Halime Sude Pakdemir',
      Sinif: 3,
      BolumAdi: 'Bilgisayar Mühendisliği',
      ToplamDersSayisi: 23,
      AktifDonemDersSayisi: 6,
      NotlandirilmisDersSayisi: 16,
      NotuGirilmemisDersSayisi: 6,
      ToplamKredi: 80,
      ToplamAKTS: 124,
      HesaplananKredi: 56,
      TamamlananKredi: 56,
      TamamlananAKTS: 88,
      GANO: 3.08,
      NotBilgisiVar: true,
      GanoAciklama: '16 kesinleşmiş ders üzerinden (56 kredi)',
      AkademikGecmisTutarsizligi: false,
      TutarsizlikMesaji: null
    };
    const donemler = [
      {
        DonemID: 8,
        DonemAdi: '2024-2025 Güz',
        Aktif: false,
        ToplamKredi: 14,
        ToplamAKTS: 22,
        TamamlananKredi: 14,
        TamamlananAKTS: 22,
        DonemOrtalamasi: 3.25,
        KumulatifGano: 3.25,
        Dersler: [
          { KayitID: 91, DersKodu: 'BM101', DersAdi: 'Bilgisayar Mühendisliğine Giriş', Kredi: 3, AKTS: 5, VizeNotu: 92, FinalNotu: 94, BasariNotu: 93.2, HarfNotu: 'AA', Katsayi: 4.0, Durum: 'Geçti' }
        ]
      },
      {
        DonemID: 5,
        DonemAdi: '2026-2027 Güz',
        Aktif: true,
        ToplamKredi: 21,
        ToplamAKTS: 31,
        TamamlananKredi: 0,
        TamamlananAKTS: 0,
        DonemOrtalamasi: null,
        KumulatifGano: 3.08,
        Dersler: [
          { KayitID: 105, DersKodu: 'BM301', DersAdi: 'Bilgisayar Ağları', Kredi: 5, AKTS: 5, VizeNotu: null, FinalNotu: null, BasariNotu: null, HarfNotu: null, Katsayi: null, Durum: 'Not Girilmedi' }
        ]
      }
    ];
    const mockApi = {
      get: vi.fn().mockResolvedValue({ data: { dersler: donemler.flatMap(d => d.Dersler), donemler, gano } })
    };

    render(
      <MemoryRouter>
        <StudentHome
          summary={{
            profil: { Ad: 'Halime Sude', Soyad: 'Pakdemir', Sinif: 3 },
            aktifDonem: { Yil: 2026, Yariyil: 1 },
            dersSayisi: 6,
            aktifDonemDersSayisi: 6,
            toplamDersSayisi: 23,
            kesinlesmisNotSayisi: 16,
            bekleyenNotSayisi: 6,
            gano
          }}
          onRefresh={vi.fn()}
        />
        <StudentTranscript apiClient={mockApi} />
      </MemoryRouter>
    );

    expect(screen.getByTestId('student-home-courses').textContent).toBe('6');
    expect(screen.getByTestId('student-home-graded').textContent).toBe('16');
    expect(screen.getByTestId('student-home-pending').textContent).toBe('6');
    expect(screen.getByTestId('student-home-gano').textContent).toBe('3.08');

    await waitFor(() => {
      expect(screen.getByTestId('transcript-term-2024-2025 Güz')).toBeTruthy();
      expect(screen.getByTestId('transcript-term-2026-2027 Güz')).toBeTruthy();
    });
    expect(screen.getByTestId('transcript-term-2024-2025 Güz').textContent).toContain('3.25');
    expect(screen.getByTestId('transcript-term-2026-2027 Güz').textContent).toContain('Notlar bekleniyor');
  });
});

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { api, clearAuthSession, getAuthState, setAuthSession } from '../api.jsx';
import { StudentProfile } from '../StudentApp.jsx';

describe('StudentProfile parola değiştirme ve oturum yenileme', () => {
  beforeEach(() => {
    clearAuthSession();
    setAuthSession({
      token: 'old-jwt-token',
      kullanici: '231002057',
      rol: 'Student',
      mustChangePassword: false,
      yetkiler: []
    });
  });

  afterEach(() => {
    cleanup();
    clearAuthSession();
    vi.restoreAllMocks();
  });

  it('politika dışı zayıf parolayı sunucuya göndermeden reddeder', async () => {
    const mockApi = {
      get: vi.fn().mockResolvedValue({ data: { OgrenciNo: '231002057', Ad: 'Ayça', Soyad: 'Kurt', Email: 'ayca@ogr.duzce.edu.tr' } }),
      post: vi.fn()
    };

    render(<StudentProfile apiClient={mockApi} />);

    fireEvent.change(screen.getByLabelText(/^Mevcut Parola$/i), { target: { value: 'EskiSifre1' } });
    fireEvent.change(screen.getByLabelText(/^Yeni Parola$/i), { target: { value: 'sadecekucuk' } });
    fireEvent.change(screen.getByLabelText(/^Yeni Parola \(Tekrar\)$/i), { target: { value: 'sadecekucuk' } });
    fireEvent.click(screen.getByRole('button', { name: /Parolayı Değiştir/i }));

    expect(mockApi.post).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/büyük harf/i);
  });

  it('parola değiştirme başarılı olunca yeni tokenı authState içine kaydeder ve sonraki isteklerde yeni token gönderilir', async () => {
    const mockApi = {
      get: vi.fn().mockResolvedValue({ data: { OgrenciNo: '231002057', Ad: 'Ayça', Soyad: 'Kurt', Email: 'ayca@ogr.duzce.edu.tr' } }),
      post: vi.fn().mockResolvedValue({
        data: { mesaj: 'Parolanız başarıyla güncellendi.', mustChangePassword: false, token: 'refreshed-jwt-token-v2' }
      })
    };

    render(<StudentProfile apiClient={mockApi} />);

    fireEvent.change(screen.getByLabelText(/^Mevcut Parola$/i), { target: { value: 'EskiSifre1' } });
    fireEvent.change(screen.getByLabelText(/^Yeni Parola$/i), { target: { value: 'YeniGuclu2026' } });
    fireEvent.change(screen.getByLabelText(/^Yeni Parola \(Tekrar\)$/i), { target: { value: 'YeniGuclu2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Parolayı Değiştir/i }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Parolanız başarıyla güncellendi.');
    });

    expect(getAuthState().token).toBe('refreshed-jwt-token-v2');

    // Axios request interceptor'ın sonraki istekte yeni token'ı kullandığını doğrula
    const reqHandler = api.interceptors.request.handlers.find(h => h && h.fulfilled).fulfilled;
    const nextConfig = reqHandler({ headers: {} });
    expect(nextConfig.headers.Authorization).toBe('Bearer refreshed-jwt-token-v2');
  });
});

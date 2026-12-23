import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { clearAuthSession, getAuthState, hydrateAuthSession, setAuthSession } from '../api.jsx';
import { Login, LOGIN_HELPER_MESSAGE } from '../Login.jsx';

describe('Login ekranı', () => {
  beforeEach(() => {
    localStorage.clear();
    clearAuthSession();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('parola boşken sunucuya istek atmadan butonun hemen altında yardımcı mesajı gösterir', () => {
    const mockApi = { post: vi.fn() };
    render(
      <MemoryRouter>
        <Login apiClient={mockApi} onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    const usernameInput = screen.getByLabelText(/Öğrenci Numarası \/ Kullanıcı Adı/i);
    const submitBtn = screen.getByRole('button', { name: /Sisteme Giriş Yap/i });

    fireEvent.change(usernameInput, { target: { value: '231002057' } });
    fireEvent.click(submitBtn);

    expect(mockApi.post).not.toHaveBeenCalled();

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe(LOGIN_HELPER_MESSAGE);
    expect(alert.getAttribute('aria-live')).toBe('polite');
    expect(submitBtn.nextElementSibling).toBe(alert);
  });

  it('yanlış parola veya şifresiz öğrenci (AUTH_FAILED) durumunda aynı genel yardımcı mesajı gösterir', async () => {
    const mockApi = {
      post: vi.fn().mockRejectedValue({
        response: { status: 401, data: { code: 'AUTH_FAILED', hata: 'Kimlik doğrulama başarısız.' } }
      })
    };

    render(
      <MemoryRouter>
        <Login apiClient={mockApi} onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Öğrenci Numarası \/ Kullanıcı Adı/i), { target: { value: '231002060' } });
    fireEvent.change(screen.getByLabelText(/Parola/i), { target: { value: 'YanlisParola1' } });
    fireEvent.click(screen.getByRole('button', { name: /Sisteme Giriş Yap/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(LOGIN_HELPER_MESSAGE);
    });
    expect(mockApi.post).toHaveBeenCalledWith('/auth/login', {
      kullaniciAdi: '231002060',
      sifre: 'YanlisParola1'
    });
  });

  it('kullanıcı parola alanına yeniden yazdığında veya kullanıcı adını değiştirdiğinde mesajı gizler', () => {
    const mockApi = { post: vi.fn() };
    render(
      <MemoryRouter>
        <Login apiClient={mockApi} onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    const usernameInput = screen.getByLabelText(/Öğrenci Numarası \/ Kullanıcı Adı/i);
    const passwordInput = screen.getByLabelText(/Parola/i);
    const submitBtn = screen.getByRole('button', { name: /Sisteme Giriş Yap/i });

    fireEvent.change(usernameInput, { target: { value: '231002057' } });
    fireEvent.click(submitBtn);
    expect(screen.getByRole('alert').textContent).toBe(LOGIN_HELPER_MESSAGE);

    fireEvent.change(passwordInput, { target: { value: 'A' } });
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.change(passwordInput, { target: { value: '' } });
    fireEvent.click(submitBtn);
    expect(screen.getByRole('alert').textContent).toBe(LOGIN_HELPER_MESSAGE);

    fireEvent.change(usernameInput, { target: { value: '231002058' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mustChangePassword true ise öğrenciyi şifre değiştirme sayfasına yönlendirir', async () => {
    const mockNav = vi.fn();
    const mockApi = {
      post: vi.fn().mockResolvedValue({
        data: {
          token: 'jwt-token',
          kullanici: '231002057',
          rol: 'Student',
          mustChangePassword: true,
          yetkiler: []
        }
      })
    };

    render(
      <MemoryRouter>
        <Login apiClient={mockApi} onNavigate={mockNav} />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Öğrenci Numarası \/ Kullanıcı Adı/i), { target: { value: '231002057' } });
    fireEvent.change(screen.getByLabelText(/Parola/i), { target: { value: 'GeciciParola1' } });
    fireEvent.click(screen.getByRole('button', { name: /Sisteme Giriş Yap/i }));

    await waitFor(() => {
      expect(mockNav).toHaveBeenCalledWith('/sifre-degistir');
    });
    expect(getAuthState().mustChangePassword).toBe(true);
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('hızlı test giriş butonlarını yalnızca geliştirme ortamında gösterir', () => {
    const mockApi = { post: vi.fn() };
    const { unmount } = render(
      <MemoryRouter>
        <Login apiClient={mockApi} onNavigate={vi.fn()} />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /Yönetici Girişi/i })).toBeTruthy();
    unmount();

    vi.stubEnv('DEV', false);
    try {
      render(
        <MemoryRouter>
          <Login apiClient={mockApi} onNavigate={vi.fn()} />
        </MemoryRouter>
      );
      expect(screen.queryByRole('button', { name: /Yönetici Girişi/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Personel Girişi/i })).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('yeni sekmede aktif sekme oturumu yokken eski çerezle otomatik giriş yapmaz', async () => {
    sessionStorage.clear();
    const mockApi = {
      get: vi.fn().mockResolvedValue({
        data: { kullanici: 'admin', rol: 'Admin', mustChangePassword: false, yetkiler: [] }
      })
    };

    const hydrated = await hydrateAuthSession(mockApi);

    expect(hydrated).toBe(false);
    expect(mockApi.get).not.toHaveBeenCalled();
    expect(getAuthState().authenticated).toBe(false);
  });

  it('aynı sekmede giriş yapıldıktan sonra sayfa yenilendiğinde oturumu /auth/me ile korur', async () => {
    setAuthSession({ token: 'jwt-token', kullanici: 'admin', rol: 'Admin', mustChangePassword: false, yetkiler: [] });
    const mockApi = {
      get: vi.fn().mockResolvedValue({
        data: { kullanici: 'admin', rol: 'Admin', mustChangePassword: false, yetkiler: [] }
      })
    };

    const hydrated = await hydrateAuthSession(mockApi);

    expect(hydrated).toBe(true);
    expect(mockApi.get).toHaveBeenCalledWith('/auth/me');
    expect(getAuthState().authenticated).toBe(true);
    expect(getAuthState().rol).toBe('Admin');
  });
});

import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StudentPasswordModal, validateStudentPassword } from '../StudentPasswordModal.jsx';

const sampleStudent = {
  OgrenciID: 66,
  OgrenciNo: '231002057',
  Ad: 'Ayça Melek',
  Soyad: 'Kurt'
};

describe('validateStudentPassword', () => {
  it('şifre karmaşıklık ve eşleşme kurallarını doğrular', () => {
    expect(validateStudentPassword('Abc1234', 'Abc1234').valid).toBe(false);
    expect(validateStudentPassword('kucukharf1', 'kucukharf1').valid).toBe(false);
    expect(validateStudentPassword('BUYUKHARF1', 'BUYUKHARF1').valid).toBe(false);
    expect(validateStudentPassword('RakamYokAb', 'RakamYokAb').valid).toBe(false);
    expect(validateStudentPassword('GucluSifre1', 'GucluSifre2').valid).toBe(false);
    expect(validateStudentPassword('GucluSifre1', 'GucluSifre1').valid).toBe(true);
  });
});

describe('StudentPasswordModal', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('öğrenci numarası ve ad-soyad alanlarını salt okunur gösterir', () => {
    render(
      <StudentPasswordModal
        student={sampleStudent}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        apiClient={{ put: vi.fn(), delete: vi.fn() }}
      />
    );

    const noInput = screen.getByDisplayValue('231002057');
    const nameInput = screen.getByDisplayValue('Ayça Melek Kurt');
    expect(noInput.readOnly).toBe(true);
    expect(noInput.disabled).toBe(true);
    expect(nameInput.readOnly).toBe(true);
    expect(nameInput.disabled).toBe(true);
  });

  it('kurallara uymayan veya eşleşmeyen şifrede API çağrısı yapmaz ve uyarı gösterir', () => {
    const mockApi = { put: vi.fn(), delete: vi.fn() };
    render(
      <StudentPasswordModal
        student={sampleStudent}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        apiClient={mockApi}
      />
    );

    const pwdInput = screen.getByLabelText(/^Yeni Şifre \*/i);
    const confirmInput = screen.getByLabelText(/Yeni Şifre \(Tekrar\)/i);
    const saveBtn = screen.getByRole('button', { name: /Şifreyi Kaydet/i });

    // Zayıf şifre
    fireEvent.change(pwdInput, { target: { value: 'zayif' } });
    fireEvent.change(confirmInput, { target: { value: 'zayif' } });
    fireEvent.click(saveBtn);
    expect(mockApi.put).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/en az 8 karakter/i);

    // Eşleşmeyen şifre
    fireEvent.change(pwdInput, { target: { value: 'GucluParola1' } });
    fireEvent.change(confirmInput, { target: { value: 'FarkliParola1' } });
    fireEvent.click(saveBtn);
    expect(mockApi.put).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/eşleşmiyor/i);
  });

  it('geçerli şifre ve mustChangePassword seçeneği ile yönetici API ucunu çağırır', async () => {
    const onSuccess = vi.fn();
    const mockApi = {
      put: vi.fn().mockResolvedValue({
        data: { mesaj: '231002057 (Ayça Melek Kurt) öğrencisinin şifresi başarıyla güncellendi.' }
      }),
      delete: vi.fn()
    };

    render(
      <StudentPasswordModal
        student={sampleStudent}
        onClose={vi.fn()}
        onSuccess={onSuccess}
        apiClient={mockApi}
      />
    );

    fireEvent.change(screen.getByLabelText(/^Yeni Şifre \*/i), { target: { value: 'DuzceObs2026' } });
    fireEvent.change(screen.getByLabelText(/Yeni Şifre \(Tekrar\)/i), { target: { value: 'DuzceObs2026' } });
    fireEvent.click(screen.getByLabelText(/Öğrenci bir sonraki girişte şifresini değiştirmek zorunda/i));
    fireEvent.click(screen.getByRole('button', { name: /Şifreyi Kaydet/i }));

    await waitFor(() => {
      expect(mockApi.put).toHaveBeenCalledWith('/admin/ogrenciler/66/sifre', {
        yeniSifre: 'DuzceObs2026',
        yeniSifreTekrar: 'DuzceObs2026',
        mustChangePassword: true
      });
    });
    expect(onSuccess).toHaveBeenCalledWith('231002057 (Ayça Melek Kurt) öğrencisinin şifresi başarıyla güncellendi.');
  });

  it('Şifreyi Sıfırla onaylandığında DELETE ucunu çağırır, iptal edildiğinde çağırmaz', async () => {
    const onSuccess = vi.fn();
    const mockApi = {
      put: vi.fn(),
      delete: vi.fn().mockResolvedValue({
        data: { mesaj: '231002057 öğrencisinin şifresi sıfırlandı.' }
      })
    };

    const confirmFalse = vi.fn().mockReturnValue(false);
    const { rerender } = render(
      <StudentPasswordModal
        student={sampleStudent}
        onClose={vi.fn()}
        onSuccess={onSuccess}
        apiClient={mockApi}
        confirmFn={confirmFalse}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Şifreyi Sıfırla/i }));
    expect(confirmFalse).toHaveBeenCalledTimes(1);
    expect(mockApi.delete).not.toHaveBeenCalled();

    const confirmTrue = vi.fn().mockReturnValue(true);
    rerender(
      <StudentPasswordModal
        student={sampleStudent}
        onClose={vi.fn()}
        onSuccess={onSuccess}
        apiClient={mockApi}
        confirmFn={confirmTrue}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Şifreyi Sıfırla/i }));
    await waitFor(() => {
      expect(mockApi.delete).toHaveBeenCalledWith('/admin/ogrenciler/66/sifre');
    });
    expect(onSuccess).toHaveBeenCalledWith('231002057 öğrencisinin şifresi sıfırlandı.');
  });

  it('yetkisiz (403) veya hız sınırı (429) hatalarında uyarı mesajı gösterir', async () => {
    const mockApi = {
      put: vi.fn().mockRejectedValue({ response: { status: 403, data: {} } }),
      delete: vi.fn()
    };

    render(
      <StudentPasswordModal
        student={sampleStudent}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        apiClient={mockApi}
      />
    );

    fireEvent.change(screen.getByLabelText(/^Yeni Şifre \*/i), { target: { value: 'DuzceObs2026' } });
    fireEvent.change(screen.getByLabelText(/Yeni Şifre \(Tekrar\)/i), { target: { value: 'DuzceObs2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Şifreyi Kaydet/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/yetkili yöneticiler/i);
    });
  });
});

import React, { useState } from 'react';
import { api } from './api.jsx';

export function validateStudentPassword(password, confirmPassword) {
  const pwd = typeof password === 'string' ? password : '';
  const confirm = typeof confirmPassword === 'string' ? confirmPassword : '';

  const checks = {
    minLength: pwd.length >= 8,
    hasUpper: /\p{Lu}/u.test(pwd),
    hasLower: /\p{Ll}/u.test(pwd),
    hasDigit: /\d/.test(pwd),
    matches: pwd.length > 0 && pwd === confirm
  };

  if (!checks.minLength) {
    return { valid: false, error: 'Yeni şifre en az 8 karakter olmalıdır.', checks };
  }
  if (!checks.hasUpper) {
    return { valid: false, error: 'Yeni şifre en az bir büyük harf içermelidir.', checks };
  }
  if (!checks.hasLower) {
    return { valid: false, error: 'Yeni şifre en az bir küçük harf içermelidir.', checks };
  }
  if (!checks.hasDigit) {
    return { valid: false, error: 'Yeni şifre en az bir rakam içermelidir.', checks };
  }
  if (pwd !== confirm) {
    return { valid: false, error: 'Yeni şifre ve tekrar alanı eşleşmiyor.', checks };
  }

  return { valid: true, error: null, checks };
}

export function StudentPasswordModal({
  student,
  onClose,
  onSuccess,
  apiClient = api,
  confirmFn = (message) => window.confirm(message)
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!student) return null;

  const fullName = `${student.Ad ?? ''} ${student.Soyad ?? ''}`.trim();
  const liveValidation = validateStudentPassword(newPassword, confirmPassword);

  function handleNewPasswordChange(e) {
    setNewPassword(e.target.value);
    if (error) setError('');
  }

  function handleConfirmPasswordChange(e) {
    setConfirmPassword(e.target.value);
    if (error) setError('');
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');

    const validation = validateStudentPassword(newPassword, confirmPassword);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setBusy(true);
    try {
      const res = await apiClient.put(`/admin/ogrenciler/${student.OgrenciID}/sifre`, {
        yeniSifre: newPassword,
        yeniSifreTekrar: confirmPassword,
        mustChangePassword
      });
      setNewPassword('');
      setConfirmPassword('');
      onSuccess(res.data?.mesaj || `${student.OgrenciNo} numaralı öğrencinin şifresi başarıyla güncellendi.`);
    } catch (ex) {
      if (ex.response?.status === 403) {
        setError('Bu işlem yalnızca yetkili yöneticiler tarafından yapılabilir.');
      } else if (ex.response?.status === 429) {
        setError(ex.response.data?.hata || 'Çok fazla istek gönderildi. Lütfen kısa süre sonra tekrar deneyin.');
      } else {
        setError(ex.response?.data?.hata || 'Şifre güncellenemedi.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setError('');
    const confirmed = confirmFn(
      `${student.OgrenciNo} (${fullName}) öğrencisinin mevcut şifresi temizlenecek ve öğrenci şifresiz duruma getirilecektir. Devam etmek istiyor musunuz?`
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      const res = await apiClient.delete(`/admin/ogrenciler/${student.OgrenciID}/sifre`);
      setNewPassword('');
      setConfirmPassword('');
      onSuccess(res.data?.mesaj || `${student.OgrenciNo} numaralı öğrencinin şifresi sıfırlandı.`);
    } catch (ex) {
      if (ex.response?.status === 403) {
        setError('Bu işlem yalnızca yetkili yöneticiler tarafından yapılabilir.');
      } else if (ex.response?.status === 429) {
        setError(ex.response.data?.hata || 'Çok fazla istek gönderildi. Lütfen kısa süre sonra tekrar deneyin.');
      } else {
        setError(ex.response?.data?.hata || 'Şifre sıfırlanamadı.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="student-password-title">
      <div className="modal-card modal-card-narrow">
        <div className="modal-head">
          <div>
            <h3 id="student-password-title">Öğrenci Şifre Yönetimi</h3>
            <p className="modal-sub">Öğrenci için yeni şifre belirleyebilir veya mevcut şifreyi sıfırlayabilirsiniz.</p>
          </div>
          <button type="button" className="btn-sm btn-outline" onClick={onClose} disabled={busy}>Kapat</button>
        </div>

        <form className="modal-form" onSubmit={handleSave} noValidate>
          <div className="modal-grid">
            <label>
              Öğrenci Numarası
              <input
                name="OgrenciNo"
                value={student.OgrenciNo ?? ''}
                readOnly
                disabled
                className="modal-readonly"
              />
            </label>
            <label>
              Ad Soyad
              <input
                name="AdSoyad"
                value={fullName}
                readOnly
                disabled
                className="modal-readonly"
              />
            </label>
            <label className="modal-span-2">
              Yeni Şifre *
              <input
                id="admin-new-password"
                name="yeniSifre"
                type="password"
                autoComplete="new-password"
                placeholder="En az 8 karakter (büyük harf, küçük harf, rakam)"
                value={newPassword}
                onChange={handleNewPasswordChange}
                disabled={busy}
              />
            </label>
            <label className="modal-span-2">
              Yeni Şifre (Tekrar) *
              <input
                id="admin-confirm-password"
                name="yeniSifreTekrar"
                type="password"
                autoComplete="new-password"
                placeholder="Yeni şifreyi tekrar giriniz"
                value={confirmPassword}
                onChange={handleConfirmPasswordChange}
                disabled={busy}
              />
            </label>
          </div>

          <ul className="pwd-rules" aria-label="Şifre kuralları">
            <li className={liveValidation.checks.minLength ? 'pwd-rule-ok' : ''}>En az 8 karakter</li>
            <li className={liveValidation.checks.hasUpper ? 'pwd-rule-ok' : ''}>En az bir büyük harf</li>
            <li className={liveValidation.checks.hasLower ? 'pwd-rule-ok' : ''}>En az bir küçük harf</li>
            <li className={liveValidation.checks.hasDigit ? 'pwd-rule-ok' : ''}>En az bir rakam</li>
          </ul>

          <label className="modal-checkbox">
            <input
              id="admin-must-change-password"
              type="checkbox"
              checked={mustChangePassword}
              onChange={e => setMustChangePassword(e.target.checked)}
              disabled={busy}
            />
            <span>Öğrenci bir sonraki girişte şifresini değiştirmek zorunda</span>
          </label>

          {error && <p className="error-banner" role="alert" aria-live="polite">{error}</p>}

          <div className="modal-actions modal-actions-split">
            <button
              type="button"
              className="btn-danger"
              onClick={handleReset}
              disabled={busy}
            >
              Şifreyi Sıfırla
            </button>
            <div className="modal-actions-right">
              <button type="button" className="btn-outline" onClick={onClose} disabled={busy}>İptal</button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? 'Kaydediliyor…' : 'Şifreyi Kaydet'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default StudentPasswordModal;

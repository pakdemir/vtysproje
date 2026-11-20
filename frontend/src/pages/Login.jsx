import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, AlertCircle, LogIn, Lock, User, GraduationCap, CheckCircle2 } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/FormControls';

export const Login = () => {
  const [kullaniciAdi, setKullaniciAdi] = useState('');
  const [sifre, setSifre] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const isDevEnvironment = import.meta.env.DEV || import.meta.env.VITE_APP_ENV === 'development';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!kullaniciAdi.trim() || !sifre.trim()) {
      setError('Lütfen kullanıcı adı ve şifrenizi giriniz.');
      return;
    }

    setLoading(true);
    try {
      await login(kullaniciAdi.trim(), sifre.trim());
      navigate('/');
    } catch (err) {
      console.error('[Login Error]', {
        message: err.message,
        status: err.status,
        originalError: err.originalError || err
      });
      setError(err.message || 'Giriş yapılamadı. Bilgilerinizi kontrol ediniz.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoCredentials = (u, p) => {
    setKullaniciAdi(u);
    setSifre(p);
    setError('');
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#0F172A',
      background: 'radial-gradient(circle at 50% 30%, #1E293B 0%, #0F172A 100%)',
      padding: '24px'
    }}>
      <div style={{
        maxWidth: '440px',
        width: '100%',
        backgroundColor: '#FFFFFF',
        borderRadius: 'var(--radius-xl)',
        padding: '40px 36px',
        boxShadow: 'var(--shadow-xl)',
        border: '1px solid rgba(255, 255, 255, 0.1)'
      }}>
        {/* Üniversite Logo ve Başlık */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '14px',
            backgroundColor: '#0284C7',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 8px 16px -4px rgba(2, 132, 199, 0.4)'
          }}>
            <GraduationCap size={32} />
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0F172A', letterSpacing: '-0.02em' }}>
            DÜZCE ÜNİVERSİTESİ
          </h2>
          <p style={{ fontSize: '13.5px', color: '#64748B', marginTop: '4px', fontWeight: 500 }}>
            Öğrenci Bilgi Sistemi (OBS) Kurumsal Giriş
          </p>
        </div>

        {/* Hata Mesajı */}
        {error && (
          <div style={{
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: 'var(--radius-md)',
            padding: '12px 14px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            fontSize: '13px',
            color: '#991B1B'
          }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <div>{error}</div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <Input
            label="Kullanıcı Adı"
            required
            value={kullaniciAdi}
            onChange={(e) => setKullaniciAdi(e.target.value)}
            placeholder="Kullanıcı adınızı girin"
            prefixIcon={<User size={16} />}
            autoFocus
          />

          <Input
            label="Parola"
            type="password"
            required
            value={sifre}
            onChange={(e) => setSifre(e.target.value)}
            placeholder="••••••••"
            prefixIcon={<Lock size={16} />}
          />

          <Button
            type="submit"
            variant="brand"
            size="lg"
            fullWidth
            loading={loading}
            icon={<LogIn size={17} />}
            style={{ marginTop: '8px' }}
          >
            Sisteme Giriş Yap
          </Button>
        </form>

        {/* Demo Hesap Düğmeleri (Yalnızca geliştirme ortamında görünür) */}
        {isDevEnvironment && (
          <div style={{ marginTop: '28px', paddingTop: '20px', borderTop: '1px solid #E2E8F0', textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 500, marginBottom: '10px' }}>
              Hızlı Test Giriş Seçenekleri:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setDemoCredentials('admin', 'Admin123!')}
                style={{ fontSize: '12px', justifyContent: 'center' }}
              >
                Sistem Yöneticisi
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setDemoCredentials('kullanici', 'Kullanici123!')}
                style={{ fontSize: '12px', justifyContent: 'center' }}
              >
                Standart Kullanıcı
              </button>
            </div>
          </div>
        )}

        {/* Güvenlik Notu */}
        <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '11.5px', color: '#94A3B8' }}>
          T.C. Düzce Üniversitesi Bilgi İşlem Daire Başkanlığı © 2025-2026
        </div>
      </div>
    </div>
  );
};

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import {
  formatDonemLabel,
  getFallbackActiveDonem,
  getRoleLabel,
  getUserDisplayName,
  getUserInitials
} from '../utils/academicHelpers';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('obs_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      localStorage.removeItem('obs_user');
      return null;
    }
  });

  const [permissions, setPermissions] = useState(() => {
    try {
      const saved = localStorage.getItem('obs_permissions');
      return saved ? JSON.parse(saved) : [];
    } catch {
      localStorage.removeItem('obs_permissions');
      return [];
    }
  });

  const [healthStatus, setHealthStatus] = useState({
    sqlServerErisilebilir: false,
    veritabaniVar: false,
    checked: false
  });

  const [activeDonem, setActiveDonem] = useState(null);
  const [backupPath, setBackupPath] = useState('');
  const [loading, setLoading] = useState(true);

  const isAdmin = user?.rol === 'Admin';

  // Sağlık durumunu kontrol et
  const checkHealth = useCallback(async () => {
    try {
      const res = await api.get('/health');
      setHealthStatus({ ...res.data, checked: true });
    } catch {
      setHealthStatus({ sqlServerErisilebilir: false, veritabaniVar: false, checked: true });
    }
  }, []);

  // Aktif dönemi tek kaynaktan (DONEM tablosundaki aktif kayıt) çek
  const refreshActiveDonem = useCallback(async () => {
    if (!localStorage.getItem('obs_token')) return;
    try {
      const res = await api.get('/donem/aktif');
      setActiveDonem(res.data || null);
    } catch {
      setActiveDonem(null);
    }
  }, []);

  // Yalnızca Admin için yedekleme dizini ayarını backend'den çek
  const refreshSystemSettings = useCallback(async (adminFlag) => {
    if (!adminFlag || !localStorage.getItem('obs_token')) {
      setBackupPath('');
      return;
    }
    try {
      const res = await api.get('/veritabani/ayarlar');
      setBackupPath(res.data?.backupPath || '');
    } catch {
      setBackupPath('');
    }
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      await checkHealth();

      const token = localStorage.getItem('obs_token');
      if (token) {
        try {
          const meRes = await api.get('/auth/me');
          if (meRes.data?.kullanici) {
            localStorage.setItem('obs_user', JSON.stringify(meRes.data.kullanici));
            localStorage.setItem('obs_permissions', JSON.stringify(meRes.data.yetkiler || []));
            setUser(meRes.data.kullanici);
            setPermissions(meRes.data.yetkiler || []);
            await refreshActiveDonem();
            await refreshSystemSettings(meRes.data.kullanici.rol === 'Admin');
          }
        } catch {
          // 401 interceptor zaten temizler
        }
      }

      setLoading(false);
    };

    bootstrap();
  }, [checkHealth, refreshActiveDonem, refreshSystemSettings]);

  const login = async (kullaniciAdi, sifre) => {
    const res = await api.post('/auth/login', { kullaniciAdi, sifre });
    const { token, kullanici, yetkiler } = res.data;

    localStorage.setItem('obs_token', token);
    localStorage.setItem('obs_user', JSON.stringify(kullanici));
    localStorage.setItem('obs_permissions', JSON.stringify(yetkiler || []));

    setUser(kullanici);
    setPermissions(yetkiler || []);

    await Promise.all([
      refreshActiveDonem(),
      refreshSystemSettings(kullanici?.rol === 'Admin')
    ]);

    return kullanici;
  };

  const logout = () => {
    localStorage.removeItem('obs_token');
    localStorage.removeItem('obs_user');
    localStorage.removeItem('obs_permissions');
    setUser(null);
    setPermissions([]);
    setActiveDonem(null);
    setBackupPath('');
    window.location.href = '/login';
  };

  // Tablo ve işlem bazlı yetki kontrolü
  const hasPermission = (tabloAdi, islem) => {
    if (!user) return false;
    if (user.rol === 'Admin') return true;

    const yetki = permissions.find(
      (p) => p.tabloAdi.toLowerCase() === tabloAdi.toLowerCase()
    );

    if (!yetki) return false;

    switch (islem.toLowerCase()) {
      case 'okuma':
      case 'read':
        return yetki.okuma;
      case 'ekleme':
      case 'create':
      case 'insert':
        return yetki.ekleme;
      case 'guncelleme':
      case 'update':
        return yetki.guncelleme;
      case 'silme':
      case 'delete':
        return yetki.silme;
      default:
        return false;
    }
  };

  const activeDonemLabel = activeDonem ? formatDonemLabel(activeDonem) : getFallbackActiveDonem();
  const displayName = getUserDisplayName(user);
  const roleLabel = getRoleLabel(user?.rol);
  const userInitials = getUserInitials(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        displayName,
        roleLabel,
        userInitials,
        permissions,
        healthStatus,
        checkHealth,
        activeDonem,
        activeDonemLabel,
        refreshActiveDonem,
        backupPath,
        login,
        logout,
        hasPermission,
        isAuthenticated: !!user,
        isAdmin,
        loading
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// İstek öncesi token ekleme
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('obs_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    console.error('[API Request Error]', error);
    return Promise.reject(error);
  }
);

// Yanıt interceptor'ı ve merkezi hata yönetimi
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const method = error.config?.method?.toUpperCase() || 'UNKNOWN';
    const fullUrl = `${error.config?.baseURL || ''}${error.config?.url || ''}`;
    let customMessage = 'Bilinmeyen bir hata oluştu.';

    if (!error.response) {
      console.error('[API Network/CORS Error]', {
        method,
        url: fullUrl,
        code: error.code,
        message: error.message,
        hint: 'Backend servisi kapalı, yanlış portta çalışıyor veya CORS engeli oluşmuş olabilir.'
      });
      customMessage = 'Sunucuya ulaşılamıyor. Lütfen backend servisinin açık olduğunu kontrol edin.';
    } else {
      const status = error.response.status;
      const statusText = error.response.statusText;
      const data = error.response.data;

      console.error('[API HTTP Error]', {
        method,
        url: fullUrl,
        status,
        statusText,
        data
      });

      if (status === 401) {
        customMessage = data?.mesaj || 'Oturum süreniz doldu veya yetkisiz erişim. Lütfen giriş yapın.';
        localStorage.removeItem('obs_token');
        localStorage.removeItem('obs_user');
        localStorage.removeItem('obs_permissions');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      } else if (status === 403) {
        customMessage = data?.mesaj || 'Bu işlem için yetkiniz bulunmamaktadır.';
      } else if (status === 404) {
        customMessage = data?.mesaj || `İstenen API uç noktası bulunamadı (${fullUrl}).`;
      } else if (status === 503) {
        customMessage = data?.mesaj || 'Veritabanı hazır değil veya SQL Server bağlantısı kurulamıyor.';
      } else if (data && data.mesaj) {
        customMessage = data.mesaj;
      } else if (status === 500) {
        customMessage = 'Sunucuda içsel bir hata meydana geldi. Lütfen tekrar deneyin.';
      }
    }

    const wrappedError = new Error(customMessage);
    wrappedError.originalError = error;
    wrappedError.status = error.response?.status;
    return Promise.reject(wrappedError);
  }
);

export default api;

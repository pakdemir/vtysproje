// Tek kaynaklı akademik dönem, rol ve kullanıcı görünen ad yardımcıları

const YARIYIL_MAP = {
  1: 'Güz',
  2: 'Bahar',
  3: 'Yaz',
};

const ROLE_LABELS = {
  admin: 'Sistem Yöneticisi',
  kullanici: 'Standart Kullanıcı',
};

/**
 * Veritabanından gelen dönem nesnesini standart biçimde adlandırır.
 * Örn: { yil: 2025, yariyil: 1 } -> "2025-2026 Güz"
 */
export function formatDonemLabel(donem) {
  if (!donem) return getFallbackActiveDonem();

  const yil = Number(donem.yil);
  const yariyil = Number(donem.yariyil);
  const yariyilAdi = YARIYIL_MAP[yariyil] || `${donem.yariyil}. Dönem`;

  if (!Number.isNaN(yil) && yil > 1900) {
    return `${yil}-${yil + 1} ${yariyilAdi}`;
  }

  return donem.donemAdi || getFallbackActiveDonem();
}

/**
 * Veritabanında aktif dönem kaydı bulunamadığında bugünkü tarihe göre dönem adını hesaplar.
 */
export function getFallbackActiveDonem(date = new Date()) {
  const month = date.getMonth() + 1; // 1-12
  const year = date.getFullYear();

  if (month >= 9) {
    return `${year}-${year + 1} Güz`;
  }
  if (month === 1) {
    return `${year - 1}-${year} Güz`;
  }
  if (month >= 2 && month <= 6) {
    return `${year - 1}-${year} Bahar`;
  }
  return `${year - 1}-${year} Yaz`;
}

/**
 * Rol kodunu kullanıcıya görünen standart Türkçe etikete çevirir.
 */
export function getRoleLabel(rol) {
  if (!rol) return 'Standart Kullanıcı';
  const key = String(rol).trim().toLowerCase();
  return ROLE_LABELS[key] || rol;
}

/**
 * Giriş yapan kullanıcının görünen adını tek kaynaktan döndürür.
 */
export function getUserDisplayName(user) {
  if (!user) return '';
  if (user.adSoyad && user.adSoyad.trim()) {
    return user.adSoyad.trim();
  }
  return getRoleLabel(user.rol);
}

/**
 * Avatar rozeti için kullanıcı baş harflerini üretir.
 */
export function getUserInitials(user) {
  const name = getUserDisplayName(user) || user?.kullaniciAdi || 'OB';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

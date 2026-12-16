export const NO_GRADE_MESSAGE = 'Not bilgisi bulunamadı';

export function formatGanoDisplay(gano) {
  if (!gano) {
    return {
      value: '—',
      sub: 'Genel ağırlıklı not ortalaması',
      hasGrades: false,
      isEmptyState: false,
      warning: null
    };
  }

  const gradedCount = typeof gano.NotlandirilmisDersSayisi === 'number'
    ? gano.NotlandirilmisDersSayisi
    : null;
  const hasGrades = gano.GANO != null && gano.NotBilgisiVar !== false && gradedCount !== 0;
  const warning = gano.AkademikGecmisTutarsizligi && gano.TutarsizlikMesaji
    ? gano.TutarsizlikMesaji
    : null;

  if (!hasGrades) {
    const ungradedCount = Number(gano.NotuGirilmemisDersSayisi || 0);
    return {
      value: NO_GRADE_MESSAGE,
      sub: ungradedCount > 0
        ? `${ungradedCount} kayıtlı dersin notu henüz girilmedi`
        : 'Kesinleşmiş ders notu bulunmamaktadır',
      hasGrades: false,
      isEmptyState: true,
      warning
    };
  }

  return {
    value: Number(gano.GANO).toFixed(2),
    sub: gano.GanoAciklama || 'Genel ağırlıklı not ortalaması',
    hasGrades: true,
    isEmptyState: false,
    warning
  };
}

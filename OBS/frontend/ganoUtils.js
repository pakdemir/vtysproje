export const NO_GRADE_MESSAGE = 'Not bilgisi bulunamadı';

// sp_NotOrtalamasi ve trg_DersKayit_HarfNotuHesapla ile birebir aynı katsayı ölçeği
export const LETTER_GRADE_COEFFICIENTS = Object.freeze({
  AA: 4.0,
  BA: 3.5,
  BB: 3.0,
  CB: 2.5,
  CC: 2.0,
  DC: 1.5,
  DD: 1.0,
  FF: 0.0
});

export function resolveLetterGrade(storedLetter, vizeNotu, finalNotu) {
  if (typeof storedLetter === 'string' && storedLetter.trim()) {
    const upper = storedLetter.trim().toUpperCase();
    if (Object.prototype.hasOwnProperty.call(LETTER_GRADE_COEFFICIENTS, upper)) {
      return upper;
    }
  }
  if (vizeNotu != null && finalNotu != null && vizeNotu !== '' && finalNotu !== '') {
    const v = Number(vizeNotu);
    const f = Number(finalNotu);
    if (Number.isFinite(v) && Number.isFinite(f)) {
      const score = Math.round((v * 0.4 + f * 0.6) * 100) / 100;
      if (score >= 90) return 'AA';
      if (score >= 85) return 'BA';
      if (score >= 80) return 'BB';
      if (score >= 75) return 'CB';
      if (score >= 70) return 'CC';
      if (score >= 65) return 'DC';
      if (score >= 60) return 'DD';
      return 'FF';
    }
  }
  return null;
}

// sp_NotOrtalamasi ile birebir aynı kredi ağırlıklı GANO formülü:
// GANO = SUM(Kredi * Katsayi) / SUM(Kredi); tekrar edilen derslerde en güncel kesinleşmiş kayıt alınır.
export function calculateGano(courses = []) {
  if (!Array.isArray(courses) || courses.length === 0) {
    return { gano: null, gradedCredits: 0, gradedCount: 0 };
  }

  const latestByCourse = new Map();
  courses.forEach((c, idx) => {
    const kredi = Number(c?.Kredi ?? c?.kredi ?? 0);
    const letter = resolveLetterGrade(c?.HarfNotu ?? c?.harfNotu, c?.VizeNotu ?? c?.vizeNotu, c?.FinalNotu ?? c?.finalNotu);
    if (!letter || !Number.isFinite(kredi) || kredi <= 0) return;

    const courseKey = c?.DersID ?? c?.DersKodu ?? idx;
    const rank = [
      Number(c?.Yil ?? 0),
      Number(c?.Yariyil ?? 0),
      c?.KayitTarihi ? new Date(c.KayitTarihi).getTime() : 0,
      Number(c?.KayitID ?? idx)
    ];

    const prev = latestByCourse.get(courseKey);
    if (!prev || compareRank(rank, prev.rank) >= 0) {
      latestByCourse.set(courseKey, { kredi, coeff: LETTER_GRADE_COEFFICIENTS[letter], rank });
    }
  });

  let weightedSum = 0;
  let gradedCredits = 0;
  for (const item of latestByCourse.values()) {
    weightedSum += item.kredi * item.coeff;
    gradedCredits += item.kredi;
  }

  if (gradedCredits <= 0) {
    return { gano: null, gradedCredits: 0, gradedCount: 0 };
  }

  return {
    gano: Math.round((weightedSum / gradedCredits) * 100) / 100,
    gradedCredits,
    gradedCount: latestByCourse.size
  };
}

function compareRank(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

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

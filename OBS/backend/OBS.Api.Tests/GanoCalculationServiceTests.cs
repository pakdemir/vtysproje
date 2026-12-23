using OBS.Api.Academic;
using Xunit;

namespace OBS.Api.Tests;

public sealed class GanoCalculationServiceTests
{
    private static StudentAcademicInfo MakeStudent(int id, string no, byte? sinif) =>
        new(id, no, "Test", "Öğrenci", sinif, "test@ogr.duzce.edu.tr", null, new DateTime(2024, 9, 15), "Bilgisayar Mühendisliği", "Mühendislik Fakültesi");

    [Fact]
    public void ThirdYearStudent_WithPastFinalizedGrades_ComputesRealCreditWeightedGano()
    {
        var student = MakeStudent(21, "231002068", sinif: 3);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(1, 13, "ISL101", "İşletme Bilimine Giriş", 3, 5, new DateTime(2025, 1, 15), 70m, 75m, "CC"),
            new CourseEnrollmentRecord(2, 15, "ISL201", "Pazarlama İlkeleri", 3, 5, new DateTime(2025, 6, 15), 80m, 85m, "BB"),
            new CourseEnrollmentRecord(3, 16, "ISL203", "İnsan Kaynakları", 4, 6, new DateTime(2026, 1, 15), 85m, 90m, "BA"),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.True(result.Gano.NotBilgisiVar);
        Assert.Equal(2.90m, result.Gano.GANO);
        Assert.Equal(3, result.Gano.ToplamDersSayisi);
        Assert.Equal(3, result.Gano.NotlandirilmisDersSayisi);
        Assert.Equal(0, result.Gano.NotuGirilmemisDersSayisi);
        Assert.Equal(10, result.Gano.HesaplananKredi);
        Assert.Equal(10, result.Gano.TamamlananKredi);
        Assert.False(result.Gano.AkademikGecmisTutarsizligi);
        Assert.Null(result.Gano.TutarsizlikMesaji);
    }

    [Fact]
    public void UngradedCourses_DoNotAffectGanoCalculation()
    {
        var student = MakeStudent(66, "231002057", sinif: 3);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(88, 1, "BM101", "Bilgisayar Mühendisliğine Giriş", 3, 5, new DateTime(2025, 1, 10), 95m, 85m, "BA"),
            new CourseEnrollmentRecord(95, 2, "BM103", "Programlama Temelleri", 4, 6, new DateTime(2026, 9, 20), 80m, null, null),
            new CourseEnrollmentRecord(89, 3, "BM201", "Veri Yapıları", 4, 6, new DateTime(2026, 9, 20), null, null, null),
            new CourseEnrollmentRecord(102, 4, "BM202", "Veri Tabanı Yönetim Sistemleri", 4, 6, new DateTime(2026, 9, 20), null, null, null),
            new CourseEnrollmentRecord(106, 33, "BM301", "Bilgisayar Ağları", 5, 5, new DateTime(2026, 9, 20), null, null, null),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.True(result.Gano.NotBilgisiVar);
        Assert.Equal(3.50m, result.Gano.GANO);
        Assert.Equal(5, result.Gano.ToplamDersSayisi);
        Assert.Equal(1, result.Gano.NotlandirilmisDersSayisi);
        Assert.Equal(4, result.Gano.NotuGirilmemisDersSayisi);
        Assert.Equal(20, result.Gano.ToplamKredi);
        Assert.Equal(3, result.Gano.HesaplananKredi);
        Assert.Equal(3, result.Gano.TamamlananKredi);
    }

    [Fact]
    public void ThirdYearStudent_WithNoFinalizedGrades_ReturnsNullGano_AndFlagsInconsistency()
    {
        var student = MakeStudent(68, "231002036", sinif: 3);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(90, 1, "BM101", "Bilgisayar Mühendisliğine Giriş", 3, 5, new DateTime(2026, 12, 2), null, null, null),
            new CourseEnrollmentRecord(93, 2, "BM103", "Programlama Temelleri", 4, 6, new DateTime(2026, 12, 2), null, null, null),
            new CourseEnrollmentRecord(97, 3, "BM201", "Veri Yapıları", 4, 6, new DateTime(2026, 12, 2), null, null, null),
            new CourseEnrollmentRecord(100, 4, "BM202", "VTYS", 4, 6, new DateTime(2026, 12, 2), null, null, null),
            new CourseEnrollmentRecord(104, 33, "BM301", "Bilgisayar Ağları", 5, 5, new DateTime(2026, 12, 2), null, null, null),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.False(result.Gano.NotBilgisiVar);
        Assert.Null(result.Gano.GANO);
        Assert.Equal(GanoCalculationService.NoGradeMessage, result.Gano.GanoAciklama);
        Assert.Equal(5, result.Gano.ToplamDersSayisi);
        Assert.Equal(0, result.Gano.NotlandirilmisDersSayisi);
        Assert.Equal(5, result.Gano.NotuGirilmemisDersSayisi);
        Assert.Equal(0, result.Gano.HesaplananKredi);
        Assert.True(result.Gano.AkademikGecmisTutarsizligi);
        Assert.Contains("3. sınıf", result.Gano.TutarsizlikMesaji);
    }

    [Fact]
    public void FirstYearStudent_WithNoFinalizedGrades_ReturnsNullGano_WithoutInconsistency()
    {
        var student = MakeStudent(1, "231002060", sinif: 1);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(1, 1, "BM101", "Giriş", 3, 5, new DateTime(2026, 9, 20), null, null, null)
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.False(result.Gano.NotBilgisiVar);
        Assert.Null(result.Gano.GANO);
        Assert.False(result.Gano.AkademikGecmisTutarsizligi);
        Assert.Null(result.Gano.TutarsizlikMesaji);
    }

    [Fact]
    public void RepeatedCourse_UsesLatestFinalizedGrade_AndDoesNotDoubleCountCredits()
    {
        var student = MakeStudent(50, "231002099", sinif: 3);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(10, 3, "BM201", "Veri Yapıları", 4, 6, new DateTime(2025, 1, 15), 30m, 40m, "FF"),
            new CourseEnrollmentRecord(20, 3, "BM201", "Veri Yapıları", 4, 6, new DateTime(2026, 1, 15), 80m, 85m, "BB"),
            new CourseEnrollmentRecord(21, 4, "BM202", "VTYS", 4, 6, new DateTime(2026, 1, 15), 95m, 92m, "AA"),
            new CourseEnrollmentRecord(25, 4, "BM202", "VTYS", 4, 6, new DateTime(2026, 9, 20), null, null, null),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.True(result.Gano.NotBilgisiVar);
        Assert.Equal(3.50m, result.Gano.GANO);
        Assert.Equal(2, result.Gano.NotlandirilmisDersSayisi);
        Assert.Equal(8, result.Gano.HesaplananKredi);
        Assert.Equal(8, result.Gano.TamamlananKredi);
    }

    [Fact]
    public void FailedCourses_AreIncludedInGanoDenominator_ButExcludedFromCompletedCredits()
    {
        var student = MakeStudent(51, "231002098", sinif: 2);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(1, 1, "BM101", "Giriş", 4, 6, new DateTime(2025, 1, 15), 90m, 95m, "AA"),
            new CourseEnrollmentRecord(2, 2, "BM103", "Programlama", 4, 6, new DateTime(2025, 1, 15), 40m, 45m, "FF"),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.True(result.Gano.NotBilgisiVar);
        Assert.Equal(2.00m, result.Gano.GANO);
        Assert.Equal(8, result.Gano.HesaplananKredi);
        Assert.Equal(4, result.Gano.TamamlananKredi);
        Assert.Equal(6, result.Gano.TamamlananAKTS);
    }

    [Fact]
    public void DerivesLetterGradeFromVizeAndFinal_WhenStoredHarfNotuIsNull()
    {
        var student = MakeStudent(52, "231002097", sinif: 2);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(1, 1, "BM101", "Giriş", 3, 5, new DateTime(2025, 1, 15), 90m, 90m, null),
            new CourseEnrollmentRecord(2, 2, "BM103", "Programlama", 3, 5, new DateTime(2025, 1, 15), 50m, 50m, null),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.True(result.Gano.NotBilgisiVar);
        Assert.Equal(2.00m, result.Gano.GANO);
        Assert.Contains(result.Dersler, d => d.DersKodu == "BM101" && d.HarfNotu == "AA" && d.Durum == "Geçti");
        Assert.Contains(result.Dersler, d => d.DersKodu == "BM103" && d.HarfNotu == "FF" && d.Durum == "Kaldı");
    }

    [Fact]
    public void TermTranscriptGroups_ComputePerTermGpa_CumulativeGano_AndActiveTermExclusion()
    {
        var student = MakeStudent(69, "231002040", sinif: 3);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(1, 1, "BM101", "Giriş", 3, 5, new DateTime(2024, 9, 20), 92m, 94m, "AA", 8, "2024-2025", 2024, 1, false),
            new CourseEnrollmentRecord(2, 2, "BM103", "Programlama", 4, 6, new DateTime(2024, 9, 20), 40m, 45m, "FF", 8, "2024-2025", 2024, 1, false),
            new CourseEnrollmentRecord(3, 2, "BM103", "Programlama", 4, 6, new DateTime(2025, 9, 18), 80m, 84m, "BB", 1, "2025-2026", 2025, 1, false),
            new CourseEnrollmentRecord(4, 33, "BM301", "Bilgisayar Ağları", 5, 5, new DateTime(2026, 9, 16), null, null, null, 5, "2026-2027", 2026, 1, true),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.Equal(3, result.Donemler.Count);
        Assert.Equal("2024-2025 Güz", result.Donemler[0].DonemAdi);
        Assert.Equal(1.71m, result.Donemler[0].DonemOrtalamasi);
        Assert.Equal(1.71m, result.Donemler[0].KumulatifGano);

        Assert.Equal("2025-2026 Güz", result.Donemler[1].DonemAdi);
        Assert.Equal(3.00m, result.Donemler[1].DonemOrtalamasi);
        Assert.Equal(3.43m, result.Donemler[1].KumulatifGano);

        Assert.Equal("2026-2027 Güz", result.Donemler[2].DonemAdi);
        Assert.True(result.Donemler[2].Aktif);
        Assert.Null(result.Donemler[2].DonemOrtalamasi);
        Assert.Equal(3.43m, result.Donemler[2].KumulatifGano);

        Assert.Equal(3.43m, result.Gano.GANO);
        Assert.Equal(1, result.Gano.AktifDonemDersSayisi);
        Assert.Equal(2, result.Gano.NotlandirilmisDersSayisi);
        Assert.Equal(1, result.Gano.NotuGirilmemisDersSayisi);
        Assert.Contains(result.Dersler, d => d.KayitID == 2 && d.TekrarDurumu == "Tekrarlandı");
        Assert.Contains(result.Dersler, d => d.KayitID == 3 && d.TekrarDurumu == "Tekrar (Geçerli)" && d.BasariNotu == 82.40m);
    }

    [Fact]
    public void NullDonemEnrollment_AndRetakeInNamedTerm_DoesNotRegressCumulativeGano()
    {
        var student = MakeStudent(70, "231002070", sinif: 3);
        var enrollments = new[]
        {
            new CourseEnrollmentRecord(10, 2, "BM103", "Programlama", 4, 6, new DateTime(2024, 9, 20), 35m, 40m, "FF", DonemID: null, AkademikYil: null, Yil: null, Yariyil: null, DonemAktif: false),
            new CourseEnrollmentRecord(20, 2, "BM103", "Programlama", 4, 6, new DateTime(2025, 9, 18), 80m, 84m, "BB", DonemID: 1, AkademikYil: "2025-2026", Yil: 2025, Yariyil: 1, DonemAktif: false),
        };

        var result = GanoCalculationService.Calculate(student, enrollments);

        Assert.Equal(3.00m, result.Gano.GANO);
        Assert.Equal(2, result.Donemler.Count);
        Assert.Equal("2025-2026 Güz", result.Donemler[0].DonemAdi);
        Assert.Equal(3.00m, result.Donemler[0].KumulatifGano);
        Assert.Equal("Dönem Belirtilmemiş", result.Donemler[1].DonemAdi);
        Assert.Equal(3.00m, result.Donemler[1].KumulatifGano);
        Assert.Contains(result.Dersler, d => d.KayitID == 10 && !d.GanoHesabinaDahil && d.TekrarDurumu == "Tekrarlandı");
        Assert.Contains(result.Dersler, d => d.KayitID == 20 && d.GanoHesabinaDahil && d.TekrarDurumu == "Tekrar (Geçerli)");
    }
}

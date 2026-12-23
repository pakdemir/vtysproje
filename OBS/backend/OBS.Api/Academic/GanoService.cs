using System.Text.Json.Serialization;
using Dapper;
using OBS.Api.Security;

namespace OBS.Api.Academic;

public static class LetterGradeScale
{
    public static decimal? ComputeSuccessScore(decimal? vizeNotu, decimal? finalNotu)
    {
        if (!vizeNotu.HasValue || !finalNotu.HasValue) return null;
        return Math.Round(vizeNotu.Value * 0.40m + finalNotu.Value * 0.60m, 2, MidpointRounding.AwayFromZero);
    }

    public static string? ResolveEffectiveLetterGrade(string? storedLetterGrade, decimal? vizeNotu, decimal? finalNotu)
    {
        if (!string.IsNullOrWhiteSpace(storedLetterGrade))
        {
            var normalized = storedLetterGrade.Trim().ToUpperInvariant();
            if (GetCoefficient(normalized).HasValue)
                return normalized;
        }

        var weighted = ComputeSuccessScore(vizeNotu, finalNotu);
        if (weighted.HasValue)
        {
            if (weighted.Value >= 90m) return "AA";
            if (weighted.Value >= 85m) return "BA";
            if (weighted.Value >= 80m) return "BB";
            if (weighted.Value >= 75m) return "CB";
            if (weighted.Value >= 70m) return "CC";
            if (weighted.Value >= 65m) return "DC";
            if (weighted.Value >= 60m) return "DD";
            return "FF";
        }

        return null;
    }

    public static decimal? GetCoefficient(string? letterGrade) =>
        letterGrade?.Trim().ToUpperInvariant() switch
        {
            "AA" => 4.0m,
            "BA" => 3.5m,
            "BB" => 3.0m,
            "CB" => 2.5m,
            "CC" => 2.0m,
            "DC" => 1.5m,
            "DD" => 1.0m,
            "FF" => 0.0m,
            _ => null
        };

    public static bool IsPassing(string? letterGrade) =>
        letterGrade?.Trim().ToUpperInvariant() is "AA" or "BA" or "BB" or "CB" or "CC" or "DC" or "DD";
}

public sealed record StudentAcademicInfo(
    int OgrenciID,
    string OgrenciNo,
    string Ad,
    string Soyad,
    byte? Sinif,
    string? Email,
    string? Telefon,
    DateTime KayitTarihi,
    string? BolumAdi,
    string? FakulteAdi);

public sealed record CourseEnrollmentRecord(
    int KayitID,
    int DersID,
    string DersKodu,
    string DersAdi,
    int Kredi,
    int AKTS,
    DateTime KayitTarihi,
    decimal? VizeNotu,
    decimal? FinalNotu,
    string? HarfNotu,
    int? DonemID = null,
    string? AkademikYil = null,
    short? Yil = null,
    byte? Yariyil = null,
    bool DonemAktif = false);

public sealed record TranscriptCourseItem(
    [property: JsonPropertyName("KayitID")] int KayitID,
    [property: JsonPropertyName("DersID")] int DersID,
    [property: JsonPropertyName("DonemID")] int? DonemID,
    [property: JsonPropertyName("DonemAdi")] string DonemAdi,
    [property: JsonPropertyName("DonemAktif")] bool DonemAktif,
    [property: JsonPropertyName("DersKodu")] string DersKodu,
    [property: JsonPropertyName("DersAdi")] string DersAdi,
    [property: JsonPropertyName("Kredi")] int Kredi,
    [property: JsonPropertyName("AKTS")] int AKTS,
    [property: JsonPropertyName("KayitTarihi")] DateTime KayitTarihi,
    [property: JsonPropertyName("VizeNotu")] decimal? VizeNotu,
    [property: JsonPropertyName("FinalNotu")] decimal? FinalNotu,
    [property: JsonPropertyName("BasariNotu")] decimal? BasariNotu,
    [property: JsonPropertyName("HarfNotu")] string? HarfNotu,
    [property: JsonPropertyName("Katsayi")] decimal? Katsayi,
    [property: JsonPropertyName("AgirlikliPuan")] decimal? AgirlikliPuan,
    [property: JsonPropertyName("Durum")] string Durum,
    [property: JsonPropertyName("GanoHesabinaDahil")] bool GanoHesabinaDahil,
    [property: JsonPropertyName("TekrarDurumu")] string? TekrarDurumu);

public sealed record TermTranscriptGroup(
    [property: JsonPropertyName("DonemID")] int? DonemID,
    [property: JsonPropertyName("AkademikYil")] string? AkademikYil,
    [property: JsonPropertyName("Yil")] short? Yil,
    [property: JsonPropertyName("Yariyil")] byte? Yariyil,
    [property: JsonPropertyName("DonemAdi")] string DonemAdi,
    [property: JsonPropertyName("Aktif")] bool Aktif,
    [property: JsonPropertyName("Dersler")] IReadOnlyList<TranscriptCourseItem> Dersler,
    [property: JsonPropertyName("ToplamKredi")] int ToplamKredi,
    [property: JsonPropertyName("ToplamAKTS")] int ToplamAKTS,
    [property: JsonPropertyName("HesaplananKredi")] int HesaplananKredi,
    [property: JsonPropertyName("TamamlananKredi")] int TamamlananKredi,
    [property: JsonPropertyName("TamamlananAKTS")] int TamamlananAKTS,
    [property: JsonPropertyName("DonemOrtalamasi")] decimal? DonemOrtalamasi,
    [property: JsonPropertyName("KumulatifGano")] decimal? KumulatifGano);

public sealed record GanoSummary(
    [property: JsonPropertyName("OgrenciID")] int OgrenciID,
    [property: JsonPropertyName("OgrenciNo")] string OgrenciNo,
    [property: JsonPropertyName("OgrenciAdSoyad")] string OgrenciAdSoyad,
    [property: JsonPropertyName("Sinif")] byte? Sinif,
    [property: JsonPropertyName("BolumAdi")] string? BolumAdi,
    [property: JsonPropertyName("FakulteAdi")] string? FakulteAdi,
    [property: JsonPropertyName("ToplamDersSayisi")] int ToplamDersSayisi,
    [property: JsonPropertyName("AktifDonemDersSayisi")] int AktifDonemDersSayisi,
    [property: JsonPropertyName("NotlandirilmisDersSayisi")] int NotlandirilmisDersSayisi,
    [property: JsonPropertyName("NotuGirilmemisDersSayisi")] int NotuGirilmemisDersSayisi,
    [property: JsonPropertyName("ToplamKredi")] int ToplamKredi,
    [property: JsonPropertyName("ToplamAKTS")] int ToplamAKTS,
    [property: JsonPropertyName("HesaplananKredi")] int HesaplananKredi,
    [property: JsonPropertyName("TamamlananKredi")] int TamamlananKredi,
    [property: JsonPropertyName("TamamlananAKTS")] int TamamlananAKTS,
    [property: JsonPropertyName("GANO")] decimal? GANO,
    [property: JsonPropertyName("NotBilgisiVar")] bool NotBilgisiVar,
    [property: JsonPropertyName("GanoAciklama")] string GanoAciklama,
    [property: JsonPropertyName("AkademikGecmisTutarsizligi")] bool AkademikGecmisTutarsizligi,
    [property: JsonPropertyName("TutarsizlikMesaji")] string? TutarsizlikMesaji);

public sealed record StudentTranscriptResult(
    StudentAcademicInfo Student,
    IReadOnlyList<TranscriptCourseItem> Dersler,
    IReadOnlyList<TermTranscriptGroup> Donemler,
    GanoSummary Gano);

public interface IGanoRepository
{
    Task<StudentAcademicInfo?> GetStudentAsync(int ogrenciId);
    Task<int?> FindStudentIdByNumberAsync(string ogrenciNo);
    Task<IReadOnlyList<CourseEnrollmentRecord>> GetStudentEnrollmentsAsync(int ogrenciId);
}

public sealed class GanoCalculationService
{
    public const string NoGradeMessage = "Not bilgisi bulunamadı";

    private readonly IGanoRepository _repository;

    public GanoCalculationService(IGanoRepository repository)
    {
        _repository = repository;
    }

    public async Task<StudentTranscriptResult?> GetStudentTranscriptAsync(int ogrenciId)
    {
        var student = await _repository.GetStudentAsync(ogrenciId);
        if (student is null) return null;

        var enrollments = await _repository.GetStudentEnrollmentsAsync(ogrenciId);
        return Calculate(student, enrollments);
    }

    public async Task<StudentTranscriptResult?> GetStudentTranscriptByNumberAsync(string ogrenciNo)
    {
        var trimmed = (ogrenciNo ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;

        var studentId = await _repository.FindStudentIdByNumberAsync(trimmed);
        if (!studentId.HasValue) return null;

        return await GetStudentTranscriptAsync(studentId.Value);
    }

    public static string FormatTermName(string? akademikYil, short? yil, byte? yariyil)
    {
        if (!yil.HasValue && string.IsNullOrWhiteSpace(akademikYil))
            return "Dönem Belirtilmemiş";
        var ay = !string.IsNullOrWhiteSpace(akademikYil)
            ? akademikYil.Trim()
            : $"{yil!.Value}-{yil.Value + 1}";
        var sem = yariyil switch
        {
            1 => "Güz",
            2 => "Bahar",
            _ => yariyil.HasValue ? $"{yariyil.Value}. Yarıyıl" : string.Empty
        };
        return string.IsNullOrEmpty(sem) ? ay : $"{ay} {sem}";
    }

    public static StudentTranscriptResult Calculate(
        StudentAcademicInfo student,
        IEnumerable<CourseEnrollmentRecord> enrollments)
    {
        var list = enrollments?.ToList() ?? new List<CourseEnrollmentRecord>();

        var resolved = list
            .Select(e => new
            {
                Record = e,
                SuccessScore = LetterGradeScale.ComputeSuccessScore(e.VizeNotu, e.FinalNotu),
                EffectiveLetter = LetterGradeScale.ResolveEffectiveLetterGrade(e.HarfNotu, e.VizeNotu, e.FinalNotu),
                TermSortYear = e.Yil ?? (short)e.KayitTarihi.Year,
                TermSortSem = e.Yariyil ?? (byte)(e.KayitTarihi.Month >= 8 ? 1 : 2),
                TermName = FormatTermName(e.AkademikYil, e.Yil, e.Yariyil)
            })
            .ToList();

        var gradedByCourse = resolved
            .Where(x => x.EffectiveLetter is not null && x.Record.Kredi > 0)
            .GroupBy(x => x.Record.DersID)
            .ToDictionary(
                g => g.Key,
                g => g
                    .OrderByDescending(x => x.TermSortYear)
                    .ThenByDescending(x => x.TermSortSem)
                    .ThenByDescending(x => x.Record.KayitTarihi)
                    .ThenByDescending(x => x.Record.KayitID)
                    .ToList());

        var activeGradedKayitIds = gradedByCourse.Values
            .Select(attempts => attempts[0].Record.KayitID)
            .ToHashSet();

        var retakenCourseIds = gradedByCourse
            .Where(kv => kv.Value.Count > 1)
            .Select(kv => kv.Key)
            .ToHashSet();

        var orderedResolved = resolved
            .OrderBy(x => x.TermSortYear)
            .ThenBy(x => x.TermSortSem)
            .ThenBy(x => x.Record.DersKodu, StringComparer.OrdinalIgnoreCase)
            .ThenByDescending(x => x.Record.KayitTarihi)
            .ThenByDescending(x => x.Record.KayitID)
            .ToList();

        var courseItems = orderedResolved
            .Select(x =>
            {
                var coeff = LetterGradeScale.GetCoefficient(x.EffectiveLetter);
                var included = activeGradedKayitIds.Contains(x.Record.KayitID);
                decimal? weightedPoints = coeff.HasValue ? Math.Round(coeff.Value * x.Record.Kredi, 2, MidpointRounding.AwayFromZero) : null;
                var durum = x.EffectiveLetter is null
                    ? "Not Girilmedi"
                    : (LetterGradeScale.IsPassing(x.EffectiveLetter) ? "Geçti" : "Kaldı");

                string? tekrarDurumu = null;
                if (x.EffectiveLetter is not null && retakenCourseIds.Contains(x.Record.DersID))
                    tekrarDurumu = included ? "Tekrar (Geçerli)" : "Tekrarlandı";

                return new TranscriptCourseItem(
                    x.Record.KayitID,
                    x.Record.DersID,
                    x.Record.DonemID,
                    x.TermName,
                    x.Record.DonemAktif,
                    x.Record.DersKodu,
                    x.Record.DersAdi,
                    x.Record.Kredi,
                    x.Record.AKTS,
                    x.Record.KayitTarihi,
                    x.Record.VizeNotu,
                    x.Record.FinalNotu,
                    x.SuccessScore,
                    x.EffectiveLetter,
                    coeff,
                    weightedPoints,
                    durum,
                    included,
                    tekrarDurumu);
            })
            .ToList();

        var termGroups = new List<TermTranscriptGroup>();
        var runningLatestByCourse = new Dictionary<int, (TranscriptCourseItem Item, short SortYear, byte SortSem, DateTime KayitTarihi, int KayitID)>();

        var groupedByTerm = orderedResolved
            .GroupBy(x => new { x.Record.DonemID, x.Record.AkademikYil, x.Record.Yil, x.Record.Yariyil, x.TermName, x.Record.DonemAktif })
            .OrderBy(g => g.Key.Yil ?? short.MaxValue)
            .ThenBy(g => g.Key.Yariyil ?? byte.MaxValue)
            .ThenBy(g => g.Key.DonemID ?? int.MaxValue);

        var itemByKayitId = courseItems.ToDictionary(c => c.KayitID);
        var resolvedByKayitId = orderedResolved.ToDictionary(x => x.Record.KayitID);

        static int CompareRecency(
            (short SortYear, byte SortSem, DateTime KayitTarihi, int KayitID) a,
            (short SortYear, byte SortSem, DateTime KayitTarihi, int KayitID) b)
        {
            var cmp = a.SortYear.CompareTo(b.SortYear);
            if (cmp != 0) return cmp;
            cmp = a.SortSem.CompareTo(b.SortSem);
            if (cmp != 0) return cmp;
            cmp = a.KayitTarihi.CompareTo(b.KayitTarihi);
            if (cmp != 0) return cmp;
            return a.KayitID.CompareTo(b.KayitID);
        }

        foreach (var tg in groupedByTerm)
        {
            var termCourses = tg
                .Select(x => itemByKayitId[x.Record.KayitID])
                .OrderBy(c => c.DersKodu, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var termGraded = termCourses.Where(c => c.HarfNotu is not null && c.Kredi > 0).ToList();
            var termGradedCredits = termGraded.Sum(c => c.Kredi);
            decimal? termGpa = null;
            if (termGradedCredits > 0)
            {
                var termWeighted = termGraded.Sum(c => (c.Katsayi ?? 0m) * c.Kredi);
                termGpa = Math.Round(termWeighted / termGradedCredits, 2, MidpointRounding.AwayFromZero);
            }

            foreach (var c in termGraded)
            {
                var meta = resolvedByKayitId[c.KayitID];
                var candidateKey = (meta.TermSortYear, meta.TermSortSem, meta.Record.KayitTarihi, meta.Record.KayitID);
                if (!runningLatestByCourse.TryGetValue(c.DersID, out var existingEntry) ||
                    CompareRecency(candidateKey, (existingEntry.SortYear, existingEntry.SortSem, existingEntry.KayitTarihi, existingEntry.KayitID)) >= 0)
                {
                    runningLatestByCourse[c.DersID] = (c, meta.TermSortYear, meta.TermSortSem, meta.Record.KayitTarihi, meta.Record.KayitID);
                }
            }

            decimal? cumulativeGano = null;
            var cumCredits = runningLatestByCourse.Values.Sum(entry => entry.Item.Kredi);
            if (cumCredits > 0)
            {
                var cumWeighted = runningLatestByCourse.Values.Sum(entry => (entry.Item.Katsayi ?? 0m) * entry.Item.Kredi);
                cumulativeGano = Math.Round(cumWeighted / cumCredits, 2, MidpointRounding.AwayFromZero);
            }

            termGroups.Add(new TermTranscriptGroup(
                tg.Key.DonemID,
                tg.Key.AkademikYil,
                tg.Key.Yil,
                tg.Key.Yariyil,
                tg.Key.TermName,
                tg.Key.DonemAktif,
                termCourses,
                ToplamKredi: termCourses.Sum(c => c.Kredi),
                ToplamAKTS: termCourses.Sum(c => c.AKTS),
                HesaplananKredi: termGradedCredits,
                TamamlananKredi: termGraded.Where(c => LetterGradeScale.IsPassing(c.HarfNotu)).Sum(c => c.Kredi),
                TamamlananAKTS: termGraded.Where(c => LetterGradeScale.IsPassing(c.HarfNotu)).Sum(c => c.AKTS),
                DonemOrtalamasi: termGpa,
                KumulatifGano: cumulativeGano));
        }

        var includedItems = courseItems.Where(c => c.GanoHesabinaDahil).ToList();
        var gradedCount = includedItems.Count;
        var ungradedCount = courseItems.Count(c => c.HarfNotu is null);
        var activeTermCount = courseItems.Count(c => c.DonemAktif);
        var totalCredits = courseItems.Sum(c => c.Kredi);
        var totalAkts = courseItems.Sum(c => c.AKTS);
        var gradedCredits = includedItems.Sum(c => c.Kredi);
        var completedCredits = includedItems.Where(c => LetterGradeScale.IsPassing(c.HarfNotu)).Sum(c => c.Kredi);
        var completedAkts = includedItems.Where(c => LetterGradeScale.IsPassing(c.HarfNotu)).Sum(c => c.AKTS);

        decimal? gano = null;
        if (gradedCredits > 0)
        {
            var weightedTotal = includedItems.Sum(c => (c.Katsayi ?? 0m) * c.Kredi);
            gano = Math.Round(weightedTotal / gradedCredits, 2, MidpointRounding.AwayFromZero);
        }

        var hasGradeData = gradedCount > 0 && gano.HasValue;
        var ganoDescription = hasGradeData
            ? $"{gradedCount} kesinleşmiş ders üzerinden ({gradedCredits} kredi)"
            : NoGradeMessage;

        var hasInconsistency = student.Sinif is >= 2 && gradedCount == 0;
        string? inconsistencyMessage = hasInconsistency && student.Sinif is { } sinifNo
            ? $"Öğrenci {sinifNo}. sınıf olarak kayıtlı olmasına rağmen sistemde henüz kesinleşmiş geçmiş dönem ders notu bulunmamaktadır."
            : null;

        var summary = new GanoSummary(
            student.OgrenciID,
            student.OgrenciNo,
            $"{student.Ad} {student.Soyad}".Trim(),
            student.Sinif,
            student.BolumAdi,
            student.FakulteAdi,
            ToplamDersSayisi: courseItems.Count,
            AktifDonemDersSayisi: activeTermCount,
            NotlandirilmisDersSayisi: gradedCount,
            NotuGirilmemisDersSayisi: ungradedCount,
            ToplamKredi: totalCredits,
            ToplamAKTS: totalAkts,
            HesaplananKredi: gradedCredits,
            TamamlananKredi: completedCredits,
            TamamlananAKTS: completedAkts,
            GANO: gano,
            NotBilgisiVar: hasGradeData,
            GanoAciklama: ganoDescription,
            AkademikGecmisTutarsizligi: hasInconsistency,
            TutarsizlikMesaji: inconsistencyMessage);

        return new StudentTranscriptResult(student, courseItems, termGroups, summary);
    }
}

public sealed class SqlGanoRepository : IGanoRepository
{
    private readonly SqlConnectionFactory _factory;

    public SqlGanoRepository(SqlConnectionFactory factory)
    {
        _factory = factory;
    }

    public async Task<StudentAcademicInfo?> GetStudentAsync(int ogrenciId)
    {
        await using var db = _factory.Create();
        return await db.QuerySingleOrDefaultAsync<StudentAcademicInfo>(@"
            SELECT
                o.OgrenciID,
                o.OgrenciNo,
                o.Ad,
                o.Soyad,
                o.Sinif,
                o.Email,
                o.Telefon,
                o.KayitTarihi,
                b.BolumAdi,
                f.FakulteAdi
            FROM dbo.OGRENCI o
            LEFT JOIN dbo.BOLUM b ON b.BolumID = o.BolumID
            LEFT JOIN dbo.FAKULTE f ON f.FakulteID = b.FakulteID
            WHERE o.OgrenciID = @ogrenciId",
            new { ogrenciId });
    }

    public async Task<int?> FindStudentIdByNumberAsync(string ogrenciNo)
    {
        await using var db = _factory.Create();
        return await db.QuerySingleOrDefaultAsync<int?>(
            "SELECT OgrenciID FROM dbo.OGRENCI WHERE OgrenciNo = @ogrenciNo",
            new { ogrenciNo });
    }

    public async Task<IReadOnlyList<CourseEnrollmentRecord>> GetStudentEnrollmentsAsync(int ogrenciId)
    {
        await using var db = _factory.Create();
        var rows = await db.QueryAsync<CourseEnrollmentRecord>(@"
            SELECT
                dk.KayitID,
                d.DersID,
                d.DersKodu,
                d.DersAdi,
                CAST(d.Kredi AS INT) AS Kredi,
                CAST(d.AKTS AS INT) AS AKTS,
                dk.KayitTarihi,
                dk.VizeNotu,
                dk.FinalNotu,
                dk.HarfNotu,
                dk.DonemID,
                dm.AkademikYil,
                dm.Yil,
                dm.Yariyil,
                CONVERT(bit, ISNULL(dm.Aktif, 0)) AS DonemAktif
            FROM dbo.DERS_KAYIT dk
            INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
            LEFT JOIN dbo.DONEM dm ON dm.DonemID = dk.DonemID
            WHERE dk.OgrenciID = @ogrenciId
            ORDER BY ISNULL(dm.Yil, 9999), ISNULL(dm.Yariyil, 9), d.DersKodu, dk.KayitTarihi DESC, dk.KayitID DESC",
            new { ogrenciId });
        return rows.ToList();
    }
}

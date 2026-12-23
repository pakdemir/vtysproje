using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;

namespace OBS.Api.Security;

public sealed record TokenValidationDecision(bool IsValid, string? FailureReason);

public static class TokenVersionValidator
{
    public static TokenValidationDecision Validate(string? tokenVersionClaim, bool isActive, int dbTokenVersion)
    {
        if (!isActive)
            return new(false, "Kullanıcı hesabı pasif veya bulunamadı.");

        if (!int.TryParse(tokenVersionClaim, out var claimVersion))
            return new(false, "Oturum sürümü bilgisi eksik veya geçersiz.");

        if (dbTokenVersion != claimVersion)
            return new(false, "Oturum sürümü geçersiz kılındı. Lütfen yeniden giriş yapın.");

        return new(true, null);
    }
}

public static class JwtKeyResolver
{
    public const string DevOnlyKeyMarker = "DO-NOT-USE-IN-PROD";
    public const string LegacyInsecureDefaultKey = "OBS-DEGIS-TIR-BU-UZUN-GIZLI-ANAHTAR-2026-OBS";

    public static string ResolveSigningKey(IConfiguration configuration, string? environmentName = null)
    {
        var configured = configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(configured))
            configured = Environment.GetEnvironmentVariable("OBS_JWT_KEY");

        var trimmed = (configured ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            throw new InvalidOperationException(
                "Jwt:Key yapılandırılmamış. Lütfen ortam değişkeni ('Jwt__Key' veya 'OBS_JWT_KEY') ya da User Secrets üzerinden en az 32 bayt uzunluğunda güvenli bir anahtar tanımlayın.");
        }

        if (string.Equals(trimmed, LegacyInsecureDefaultKey, StringComparison.Ordinal))
        {
            throw new InvalidOperationException(
                "Jwt:Key varsayılan güvensiz değerde bırakılamaz. Lütfen benzersiz ve güçlü bir anahtar tanımlayın.");
        }

        var isDevelopment = string.Equals(environmentName, "Development", StringComparison.OrdinalIgnoreCase);
        if (!isDevelopment && trimmed.Contains(DevOnlyKeyMarker, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "Geliştirme ortamına özel Jwt:Key değeri Development dışındaki ortamlarda kullanılamaz.");
        }

        if (Encoding.UTF8.GetByteCount(trimmed) < 32)
        {
            throw new InvalidOperationException(
                "Jwt:Key en az 32 bayt (256 bit) uzunluğunda olmalıdır.");
        }

        return trimmed;
    }
}

public interface IStartupAccountRepository
{
    Task<UserAccount?> FindByUsernameAsync(string normalizedUsername);
    Task CreateUserAsync(string normalizedUsername, string passwordHash, string role);
}

public sealed class SqlStartupAccountRepository : IStartupAccountRepository
{
    private readonly SqlConnectionFactory _factory;
    public SqlStartupAccountRepository(SqlConnectionFactory factory) => _factory = factory;

    public async Task<UserAccount?> FindByUsernameAsync(string normalizedUsername)
    {
        if (string.IsNullOrEmpty(normalizedUsername)) return null;
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.QueryFirstOrDefaultAsync<UserAccount>(@"
            SELECT TOP 1
                KullaniciID,
                KullaniciAdi,
                SifreHash,
                Rol,
                Aktif,
                CONVERT(bit, ISNULL(MustChangePassword, 0)) AS MustChangePassword,
                OgrenciID,
                ISNULL(TokenVersion, 1) AS TokenVersion
            FROM dbo.KULLANICI
            WHERE LTRIM(RTRIM(KullaniciAdi)) COLLATE Turkish_CI_AS = @username
               OR LTRIM(RTRIM(KullaniciAdi)) COLLATE Latin1_General_CI_AS = @username
            ORDER BY CASE WHEN KullaniciAdi = @username THEN 0 ELSE 1 END, KullaniciID",
            new { username = normalizedUsername });
    }

    public async Task CreateUserAsync(string normalizedUsername, string passwordHash, string role)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        await db.ExecuteAsync(
            "INSERT INTO dbo.KULLANICI (KullaniciAdi, SifreHash, Rol, Aktif) VALUES (@username, @hash, @role, 1)",
            new { username = normalizedUsername, hash = passwordHash, role });
    }
}

public sealed class StartupAccountSeeder
{
    private readonly IStartupAccountRepository _repository;
    public StartupAccountSeeder(IStartupAccountRepository repository) => _repository = repository;

    public async Task<bool> EnsureAccountExistsAsync(string username, string defaultPassword, string role)
    {
        var normalizedUsername = PasswordService.NormalizeUsername(username);
        var normalizedPassword = PasswordService.NormalizePassword(defaultPassword);
        if (string.IsNullOrEmpty(normalizedUsername) || string.IsNullOrEmpty(normalizedPassword))
            return false;

        var existing = await _repository.FindByUsernameAsync(normalizedUsername);
        if (existing is not null)
            return false;

        var hash = PasswordService.HashPassword(normalizedPassword);
        await _repository.CreateUserAsync(normalizedUsername, hash, role);
        return true;
    }
}

public sealed record UserCreationOutcome(bool Succeeded, int StatusCode, int? KullaniciID = null, string? ErrorMessage = null);

public interface IUserCreationRepository
{
    Task<bool> UsernameExistsAsync(string normalizedUsername);
    Task<int?> FindStudentIdByIdAsync(int ogrenciId);
    Task<int?> FindStudentIdByNumberAsync(string ogrenciNo);
    Task<bool> StudentAccountExistsAsync(int ogrenciId);
    Task<int> CreateUserAsync(string normalizedUsername, string passwordHash, string role, int? ogrenciId, bool mustChangePassword);
}

public sealed class SqlUserCreationRepository : IUserCreationRepository
{
    private readonly SqlConnectionFactory _factory;
    public SqlUserCreationRepository(SqlConnectionFactory factory) => _factory = factory;

    public async Task<bool> UsernameExistsAsync(string normalizedUsername)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        var count = await db.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.KULLANICI WHERE LTRIM(RTRIM(KullaniciAdi)) COLLATE Turkish_CI_AS = @username OR LTRIM(RTRIM(KullaniciAdi)) COLLATE Latin1_General_CI_AS = @username",
            new { username = normalizedUsername });
        return count > 0;
    }

    public async Task<int?> FindStudentIdByIdAsync(int ogrenciId)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.QuerySingleOrDefaultAsync<int?>(
            "SELECT OgrenciID FROM dbo.OGRENCI WHERE OgrenciID = @ogrenciId",
            new { ogrenciId });
    }

    public async Task<int?> FindStudentIdByNumberAsync(string ogrenciNo)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.QuerySingleOrDefaultAsync<int?>(
            "SELECT OgrenciID FROM dbo.OGRENCI WHERE OgrenciNo = @ogrenciNo",
            new { ogrenciNo });
    }

    public async Task<bool> StudentAccountExistsAsync(int ogrenciId)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        var count = await db.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.KULLANICI WHERE OgrenciID = @ogrenciId",
            new { ogrenciId });
        return count > 0;
    }

    public async Task<int> CreateUserAsync(string normalizedUsername, string passwordHash, string role, int? ogrenciId, bool mustChangePassword)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.ExecuteScalarAsync<int>(@"
            INSERT INTO dbo.KULLANICI (KullaniciAdi, SifreHash, Rol, Aktif, OgrenciID, MustChangePassword)
            VALUES (@username, @hash, @role, 1, @ogrenciId, @mustChange);
            SELECT CAST(SCOPE_IDENTITY() AS int);",
            new { username = normalizedUsername, hash = passwordHash, role, ogrenciId, mustChange = mustChangePassword });
    }
}

public sealed class UserCreationService
{
    private readonly IUserCreationRepository _repository;
    public UserCreationService(IUserCreationRepository repository) => _repository = repository;

    public async Task<UserCreationOutcome> CreateAsync(string? rawUsername, string? rawPassword, string? rawRole, int? ogrenciId = null)
    {
        var username = PasswordService.NormalizeUsername(rawUsername);
        var role = (rawRole ?? string.Empty).Trim();

        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(rawPassword) || role is not ("Admin" or "Staff" or "Student"))
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Kullanıcı adı, parola ve geçerli rol (Admin, Staff, Student) girin.");

        var policy = PasswordService.ValidateNewPassword(rawPassword);
        if (!policy.IsValid)
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: policy.ErrorMessage);

        if (await _repository.UsernameExistsAsync(username))
            return new(false, StatusCodes.Status409Conflict, ErrorMessage: "Bu kullanıcı adı zaten kullanılıyor.");

        int? resolvedOgrenciId = null;
        if (string.Equals(role, "Student", StringComparison.Ordinal))
        {
            if (ogrenciId.HasValue)
            {
                if (ogrenciId.Value <= 0)
                    return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Geçerli bir OgrenciID giriniz.");
                resolvedOgrenciId = await _repository.FindStudentIdByIdAsync(ogrenciId.Value);
            }
            else
            {
                resolvedOgrenciId = await _repository.FindStudentIdByNumberAsync(username);
            }

            if (!resolvedOgrenciId.HasValue)
                return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Student rolü için geçerli bir OgrenciID veya sistemde kayıtlı öğrenci numarası zorunludur.");

            if (await _repository.StudentAccountExistsAsync(resolvedOgrenciId.Value))
                return new(false, StatusCodes.Status409Conflict, ErrorMessage: "Bu öğrenci için zaten bir kullanıcı hesabı bulunuyor.");
        }

        var hash = PasswordService.HashPassword(rawPassword);
        var id = await _repository.CreateUserAsync(
            username,
            hash,
            role,
            resolvedOgrenciId,
            mustChangePassword: string.Equals(role, "Student", StringComparison.Ordinal));

        return new(true, StatusCodes.Status200OK, KullaniciID: id);
    }
}

public sealed record StudentExistingValues(
    int OgrenciID,
    string OgrenciNo,
    int BolumID,
    string Ad,
    string Soyad,
    string Email,
    string? Telefon,
    string? Adres,
    byte? Sinif);

public sealed record ValidatedStudentData(
    string OgrenciNo,
    int BolumID,
    string Ad,
    string Soyad,
    string Email,
    string? Telefon,
    string? Adres,
    byte? Sinif);

public sealed record StudentValidationOutcome(
    bool IsValid,
    int StatusCode,
    ValidatedStudentData? Data = null,
    string? ErrorMessage = null);

public interface IStudentValidationRepository
{
    Task<bool> DepartmentExistsAsync(int bolumId);
    Task<bool> StudentNumberExistsAsync(string ogrenciNo, int? excludeOgrenciId);
    Task<bool> UsernameExistsForOtherStudentAsync(string ogrenciNo, int? excludeOgrenciId);
    Task<bool> EmailExistsAsync(string email, int? excludeOgrenciId);
}

public sealed class SqlStudentValidationRepository : IStudentValidationRepository
{
    private readonly SqlConnectionFactory _factory;
    public SqlStudentValidationRepository(SqlConnectionFactory factory) => _factory = factory;

    public async Task<bool> DepartmentExistsAsync(int bolumId)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.BOLUM WHERE BolumID = @bolumId", new { bolumId }) > 0;
    }

    public async Task<bool> StudentNumberExistsAsync(string ogrenciNo, int? excludeOgrenciId)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.OGRENCI WHERE OgrenciNo = @ogrenciNo AND (@excludeId IS NULL OR OgrenciID <> @excludeId)",
            new { ogrenciNo, excludeId = excludeOgrenciId }) > 0;
    }

    public async Task<bool> UsernameExistsForOtherStudentAsync(string ogrenciNo, int? excludeOgrenciId)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.KULLANICI WHERE LTRIM(RTRIM(KullaniciAdi)) = @ogrenciNo AND (@excludeId IS NULL OR OgrenciID IS NULL OR OgrenciID <> @excludeId)",
            new { ogrenciNo, excludeId = excludeOgrenciId }) > 0;
    }

    public async Task<bool> EmailExistsAsync(string email, int? excludeOgrenciId)
    {
        await using var db = _factory.Create();
        await db.OpenAsync();
        return await db.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.OGRENCI WHERE LOWER(Email) = LOWER(@email) AND (@excludeId IS NULL OR OgrenciID <> @excludeId)",
            new { email, excludeId = excludeOgrenciId }) > 0;
    }
}

public sealed class StudentCrudValidator
{
    private readonly IStudentValidationRepository _repository;
    public StudentCrudValidator(IStudentValidationRepository repository) => _repository = repository;

    public static object? UnwrapJsonValue(object? val)
    {
        if (val is null) return null;
        if (val is JsonElement je)
        {
            return je.ValueKind switch
            {
                JsonValueKind.Null or JsonValueKind.Undefined => null,
                JsonValueKind.String => je.GetString(),
                JsonValueKind.Number => je.TryGetInt32(out var i) ? i : (je.TryGetDecimal(out var dec) ? dec : je.GetDouble()),
                JsonValueKind.True => true,
                JsonValueKind.False => false,
                _ => je.ToString()
            };
        }
        return val;
    }

    public static bool TryGetField(Dictionary<string, object?> body, string key, out object? value)
    {
        foreach (var kv in body)
        {
            if (kv.Key.Equals(key, StringComparison.OrdinalIgnoreCase))
            {
                value = UnwrapJsonValue(kv.Value);
                return true;
            }
        }
        value = null;
        return false;
    }

    public static string? ToTrimmedString(object? val)
    {
        var s = val?.ToString()?.Trim();
        return string.IsNullOrEmpty(s) ? null : s;
    }

    public async Task<StudentValidationOutcome> ValidateAsync(
        Dictionary<string, object?> body,
        StudentExistingValues? existing = null)
    {
        var excludeId = existing?.OgrenciID;

        var ogrenciNo = TryGetField(body, "OgrenciNo", out var rawNo)
            ? (ToTrimmedString(rawNo) ?? string.Empty)
            : (existing?.OgrenciNo ?? string.Empty);
        if (!Regex.IsMatch(ogrenciNo, @"^231002\d{3}$"))
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Öğrenci numarası 231002 önekiyle başlayan 9 haneli rakam olmalıdır.");

        int bolumId;
        if (TryGetField(body, "BolumID", out var rawBolum))
        {
            if (rawBolum is null || !int.TryParse(rawBolum.ToString()?.Trim(), out bolumId) || bolumId <= 0)
                return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Geçerli bir Bölüm ID giriniz.");
        }
        else if (existing is not null)
        {
            bolumId = existing.BolumID;
        }
        else
        {
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Geçerli bir Bölüm ID giriniz.");
        }

        if (!await _repository.DepartmentExistsAsync(bolumId))
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Seçilen Bölüm ID veritabanında bulunamadı.");

        var ad = TryGetField(body, "Ad", out var rawAd)
            ? (ToTrimmedString(rawAd) ?? string.Empty)
            : (existing?.Ad ?? string.Empty);
        if (string.IsNullOrEmpty(ad) || ad.Length > 60)
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Ad alanı zorunludur (en fazla 60 karakter).");

        var soyad = TryGetField(body, "Soyad", out var rawSoyad)
            ? (ToTrimmedString(rawSoyad) ?? string.Empty)
            : (existing?.Soyad ?? string.Empty);
        if (string.IsNullOrEmpty(soyad) || soyad.Length > 60)
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Soyad alanı zorunludur (en fazla 60 karakter).");

        var email = TryGetField(body, "Email", out var rawEmail)
            ? (ToTrimmedString(rawEmail) ?? string.Empty)
            : (existing?.Email ?? string.Empty);
        if (string.IsNullOrEmpty(email) || email.Length > 160 || !Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Geçerli bir e-posta adresi giriniz.");

        string? telefon = existing?.Telefon;
        if (TryGetField(body, "Telefon", out var rawTel))
        {
            telefon = ToTrimmedString(rawTel);
            if (telefon is not null && !Regex.IsMatch(telefon, @"^05\d{9}$"))
                return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Telefon numarası 05 ile başlayan 11 haneli rakam olmalı veya boş bırakılmalıdır.");
        }

        string? adres = existing?.Adres;
        if (TryGetField(body, "Adres", out var rawAdres))
        {
            adres = ToTrimmedString(rawAdres);
            if (adres is not null && adres.Length > 300)
                return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Adres en fazla 300 karakter olabilir.");
        }

        byte? sinif = existing?.Sinif;
        if (TryGetField(body, "Sinif", out var rawSinif))
        {
            var sinifStr = ToTrimmedString(rawSinif);
            if (sinifStr is null)
                sinif = null;
            else if (!byte.TryParse(sinifStr, out var parsedSinif) || parsedSinif < 1 || parsedSinif > 6)
                return new(false, StatusCodes.Status400BadRequest, ErrorMessage: "Sınıf 1 ile 6 arasında bir sayı olmalıdır.");
            else
                sinif = parsedSinif;
        }

        if (await _repository.StudentNumberExistsAsync(ogrenciNo, excludeId))
            return new(false, StatusCodes.Status409Conflict, ErrorMessage: "Bu öğrenci numarası başka bir öğrencide zaten kullanılıyor.");

        if (await _repository.UsernameExistsForOtherStudentAsync(ogrenciNo, excludeId))
            return new(false, StatusCodes.Status409Conflict, ErrorMessage: "Bu öğrenci numarası başka bir kullanıcı hesabında zaten kullanılıyor.");

        if (await _repository.EmailExistsAsync(email, excludeId))
            return new(false, StatusCodes.Status409Conflict, ErrorMessage: "Bu e-posta adresi başka bir öğrencide zaten kullanılıyor.");

        return new(
            true,
            StatusCodes.Status200OK,
            new ValidatedStudentData(ogrenciNo, bolumId, ad, soyad, email, telefon, adres, sinif));
    }
}

public sealed record DersKayitInsertPlan(
    bool IsValid,
    string? ErrorMessage,
    string? Sql = null,
    int OgrenciID = 0,
    int DersID = 0,
    int? DonemID = null,
    IReadOnlyList<(string Column, object? Value)>? MatchedColumns = null);

public static class DersKayitCrudHelper
{
    public static readonly string[] AllowedColumns = ["OgrenciID", "DersID", "DonemID", "VizeNotu", "FinalNotu"];

    public static DersKayitInsertPlan BuildInsertPlan(Dictionary<string, object?> body)
    {
        var matched = new List<(string Column, object? Value)>();
        foreach (var col in AllowedColumns)
        {
            if (StudentCrudValidator.TryGetField(body, col, out var val))
                matched.Add((col, val));
        }

        if (!StudentCrudValidator.TryGetField(body, "OgrenciID", out var rawOgr) ||
            !int.TryParse(rawOgr?.ToString()?.Trim(), out var ogrenciId) || ogrenciId <= 0)
            return new(false, "Geçerli bir OgrenciID zorunludur.");

        if (!StudentCrudValidator.TryGetField(body, "DersID", out var rawDers) ||
            !int.TryParse(rawDers?.ToString()?.Trim(), out var dersId) || dersId <= 0)
            return new(false, "Geçerli bir DersID zorunludur.");

        int? donemId = null;
        if (StudentCrudValidator.TryGetField(body, "DonemID", out var rawDonem) &&
            rawDonem is not null && !string.IsNullOrWhiteSpace(rawDonem.ToString()))
        {
            if (!int.TryParse(rawDonem.ToString()?.Trim(), out var parsedDonem) || parsedDonem <= 0)
                return new(false, "Geçerli bir DonemID giriniz.");
            donemId = parsedDonem;
        }

        var sql = $@"
DECLARE @ResolvedDonemID int = @LookupDonemID;
IF @ResolvedDonemID IS NULL
    SELECT TOP 1 @ResolvedDonemID = DonemID
    FROM dbo.DONEM
    WHERE Aktif = 1
    ORDER BY Yil DESC, Yariyil DESC, DonemID DESC;
IF @ResolvedDonemID IS NULL
    THROW 51001, 'Aktif dönem bulunamadı; ders kaydı oluşturulamadı.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.DONEM WHERE DonemID = @ResolvedDonemID)
    THROW 51002, 'Gönderilen DonemID veritabanında bulunamadı.', 1;
INSERT INTO dbo.DERS_KAYIT (OgrenciID, DersID, DonemID, VizeNotu, FinalNotu)
OUTPUT inserted.KayitID
VALUES (@LookupOgrenciID, @LookupDersID, @ResolvedDonemID, @VizeNotu, @FinalNotu);";

        return new(true, null, sql, ogrenciId, dersId, donemId, matched);
    }
}

public static class CsvLineParser
{
    public static bool TryParseLine(string line, char delimiter, out string[] fields)
    {
        var inQuotes = false;
        var fieldStarted = false;
        for (var i = 0; i < line.Length; i++)
        {
            var ch = line[i];
            if (ch == '"')
            {
                if (inQuotes && i + 1 < line.Length && line[i + 1] == '"') { i++; continue; }
                if (inQuotes) inQuotes = false;
                else if (!fieldStarted) { inQuotes = true; fieldStarted = true; }
                else { fields = []; return false; }
            }
            else if (!inQuotes && ch == delimiter) fieldStarted = false;
            else if (!inQuotes) fieldStarted = true;
        }

        if (inQuotes) { fields = []; return false; }
        fields = ParseLine(line, delimiter);
        return true;
    }

    public static char DetectDelimiter(string line)
    {
        if (string.IsNullOrEmpty(line)) return ';';
        int tabs = 0, semicolons = 0, commas = 0;
        var inQuotes = false;
        for (var i = 0; i < line.Length; i++)
        {
            var ch = line[i];
            if (ch == '"')
            {
                if (inQuotes && i + 1 < line.Length && line[i + 1] == '"') { i++; continue; }
                inQuotes = !inQuotes;
            }
            else if (!inQuotes)
            {
                if (ch == '\t') tabs++;
                else if (ch == ';') semicolons++;
                else if (ch == ',') commas++;
            }
        }
        if (tabs > 0 && tabs >= semicolons && tabs >= commas) return '\t';
        return semicolons >= commas ? ';' : ',';
    }

    public static string[] ParseLine(string line, char delimiter)
    {
        var fields = new List<string>();
        var current = new StringBuilder();
        var inQuotes = false;

        for (var i = 0; i < line.Length; i++)
        {
            var ch = line[i];
            if (inQuotes)
            {
                if (ch == '"')
                {
                    if (i + 1 < line.Length && line[i + 1] == '"')
                    {
                        current.Append('"');
                        i++;
                    }
                    else
                    {
                        inQuotes = false;
                    }
                }
                else
                {
                    current.Append(ch);
                }
            }
            else
            {
                if (ch == '"' && current.Length == 0)
                {
                    inQuotes = true;
                }
                else if (ch == delimiter)
                {
                    fields.Add(current.ToString().Trim());
                    current.Clear();
                }
                else
                {
                    current.Append(ch);
                }
            }
        }

        fields.Add(current.ToString().Trim());
        return fields.ToArray();
    }
}

public static class ImportErrorMapper
{
    public static string ToSafeMessage(Exception exception)
    {
        if (exception is SqlException sqlEx)
        {
            return sqlEx.Number switch
            {
                2627 or 2601 => "Bu öğrenci numarası veya e-posta adresi zaten kayıtlı.",
                547 => "Geçersiz bölüm veya ilişkili kayıt bilgisi.",
                515 => "Zorunlu alanlardan biri eksik.",
                2628 or 8152 => "Bir veya daha fazla alan uzunluk sınırını aşıyor.",
                _ => "Kayıt eklenirken bir veritabanı hatası oluştu."
            };
        }

        return "Kayıt eklenirken bir hata oluştu.";
    }
}

using Dapper;
using Microsoft.Data.SqlClient;

namespace OBS.Api.Security;

public sealed class SqlConnectionFactory
{
    private readonly string _connectionString;
    public SqlConnectionFactory(string connectionString) => _connectionString = connectionString;
    public SqlConnection Create() => new(_connectionString);
}

public sealed class SqlAuthUserRepository : IAuthUserRepository
{
    private readonly SqlConnectionFactory _factory;
    public SqlAuthUserRepository(SqlConnectionFactory factory) => _factory = factory;

    public async Task<UserAccount?> FindUserByUsernameAsync(string normalizedUsername)
    {
        if (string.IsNullOrEmpty(normalizedUsername)) return null;
        await using var db = _factory.Create();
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
}

public sealed class SqlStudentPasswordRepository : IStudentPasswordRepository
{
    private readonly SqlConnectionFactory _factory;
    public SqlStudentPasswordRepository(SqlConnectionFactory factory) => _factory = factory;

    public async Task<StudentRecord?> FindStudentByIdAsync(int ogrenciId)
    {
        await using var db = _factory.Create();
        return await db.QuerySingleOrDefaultAsync<StudentRecord>(@"
            SELECT OgrenciID, OgrenciNo, Ad, Soyad
            FROM dbo.OGRENCI
            WHERE OgrenciID = @ogrenciId",
            new { ogrenciId });
    }

    public async Task<UserAccount?> FindStudentUserAsync(int ogrenciId, string ogrenciNo)
    {
        await using var db = _factory.Create();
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
            WHERE OgrenciID = @ogrenciId
               OR (Rol = 'Student' AND LTRIM(RTRIM(KullaniciAdi)) = @ogrenciNo)
            ORDER BY CASE WHEN OgrenciID = @ogrenciId THEN 0 ELSE 1 END, KullaniciID",
            new { ogrenciId, ogrenciNo = ogrenciNo.Trim() });
    }

    public async Task UpsertStudentPasswordAsync(
        StudentRecord student,
        UserAccount? existingUser,
        string passwordHash,
        bool mustChangePassword)
    {
        await using var db = _factory.Create();
        var adSoyad = $"{student.Ad} {student.Soyad}".Trim();
        if (existingUser is not null)
        {
            await db.ExecuteAsync(@"
                UPDATE dbo.KULLANICI
                SET KullaniciAdi       = @ogrenciNo,
                    SifreHash          = @hash,
                    Aktif              = 1,
                    AdSoyad            = @adSoyad,
                    OgrenciID          = @ogrenciId,
                    MustChangePassword = @mustChange,
                    TokenVersion       = ISNULL(TokenVersion, 0) + 1
                WHERE KullaniciID = @kullaniciId",
                new
                {
                    ogrenciNo = student.OgrenciNo.Trim(),
                    hash = passwordHash,
                    adSoyad,
                    ogrenciId = student.OgrenciID,
                    mustChange = mustChangePassword,
                    kullaniciId = existingUser.KullaniciID
                });
        }
        else
        {
            await db.ExecuteAsync(@"
                INSERT INTO dbo.KULLANICI (KullaniciAdi, SifreHash, Rol, Aktif, AdSoyad, OgrenciID, MustChangePassword, TokenVersion)
                VALUES (@ogrenciNo, @hash, 'Student', 1, @adSoyad, @ogrenciId, @mustChange, 1)",
                new
                {
                    ogrenciNo = student.OgrenciNo.Trim(),
                    hash = passwordHash,
                    adSoyad,
                    ogrenciId = student.OgrenciID,
                    mustChange = mustChangePassword
                });
        }
    }

    public async Task ClearStudentPasswordAsync(StudentRecord student, UserAccount? existingUser)
    {
        await using var db = _factory.Create();
        if (existingUser is not null)
        {
            await db.ExecuteAsync(@"
                UPDATE dbo.KULLANICI
                SET SifreHash          = NULL,
                    MustChangePassword = 0,
                    TokenVersion       = ISNULL(TokenVersion, 0) + 1
                WHERE KullaniciID = @kullaniciId",
                new { kullaniciId = existingUser.KullaniciID });
        }
        else
        {
            var adSoyad = $"{student.Ad} {student.Soyad}".Trim();
            await db.ExecuteAsync(@"
                INSERT INTO dbo.KULLANICI (KullaniciAdi, SifreHash, Rol, Aktif, AdSoyad, OgrenciID, MustChangePassword, TokenVersion)
                VALUES (@ogrenciNo, NULL, 'Student', 1, @adSoyad, @ogrenciId, 0, 1)",
                new
                {
                    ogrenciNo = student.OgrenciNo.Trim(),
                    adSoyad,
                    ogrenciId = student.OgrenciID
                });
        }
    }
}

public sealed class SqlAuditLogWriter : IAuditLogWriter
{
    private readonly SqlConnectionFactory _factory;
    public SqlAuditLogWriter(SqlConnectionFactory factory) => _factory = factory;

    public async Task WriteAsync(AuditEntry entry)
    {
        await using var db = _factory.Create();
        var detay = entry.Detay.Length > 500 ? entry.Detay[..500] : entry.Detay;
        await db.ExecuteAsync(@"
            INSERT INTO dbo.GUVENLIK_AUDIT_LOG
                (OlayTipi, KullaniciID, KullaniciAdi, Rol, Endpoint, HttpMethod, StatusCode, Detay, IpAdresi, OlusturmaTarihi)
            VALUES
                (@OlayTipi, @KullaniciID, @KullaniciAdi, @Rol, @Endpoint, @HttpMethod, @StatusCode, @Detay, @IpAdresi, @OlusturmaTarihi)",
            new
            {
                entry.OlayTipi,
                entry.KullaniciID,
                entry.KullaniciAdi,
                entry.Rol,
                entry.Endpoint,
                entry.HttpMethod,
                entry.StatusCode,
                Detay = detay,
                entry.IpAdresi,
                entry.OlusturmaTarihi
            });
    }
}

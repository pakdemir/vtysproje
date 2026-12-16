using System.Text.RegularExpressions;
using Dapper;
using Microsoft.Data.SqlClient;

namespace OBS.Api.Data;

public class DbInitializer
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly ILogger<DbInitializer> _logger;
    private readonly IWebHostEnvironment _env;

    public static bool SqlServerErisilebilir { get; private set; } = false;
    public static bool VeritabaniVar { get; private set; } = false;
    public static string? SonHata { get; private set; } = null;

    public DbInitializer(
        IDbConnectionFactory connectionFactory, 
        ILogger<DbInitializer> logger,
        IWebHostEnvironment env)
    {
        _connectionFactory = connectionFactory;
        _logger = logger;
        _env = env;
    }

    public async Task InitializeAsync()
    {
        _logger.LogInformation("Veritabanı başlatma ve doğrulama süreci başlıyor...");

        // 1. SQL Server bağlantısını kontrol et
        try
        {
            using var masterConn = _connectionFactory.CreateMasterConnection();
            await masterConn.OpenAsync();
            SqlServerErisilebilir = true;
            _logger.LogInformation("SQL Server bağlantısı başarılı.");

            // 2. OBSDB veritabanı var mı kontrol et
            var dbExists = await masterConn.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM sys.databases WHERE name = 'OBSDB'"
            ) > 0;

            if (!dbExists)
            {
                _logger.LogInformation("OBSDB veritabanı bulunamadı, oluşturuluyor...");
                await masterConn.ExecuteAsync("CREATE DATABASE OBSDB COLLATE Turkish_CI_AS;");
                _logger.LogInformation("OBSDB veritabanı başarıyla oluşturuldu.");
            }

            VeritabaniVar = true;
        }
        catch (Exception ex)
        {
            SqlServerErisilebilir = false;
            VeritabaniVar = false;
            SonHata = ex.Message;
            _logger.LogWarning(ex, "SQL Server bağlantısı kurulamadı. Backend servis çalışmaya devam edecek.");
            return;
        }

        // 3. Tablolar ve şema kontrolü
        try
        {
            using var appConn = _connectionFactory.CreateConnection();
            await appConn.OpenAsync();

            var tableCount = await appConn.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM sys.tables WHERE name IN ('FAKULTE','BOLUM','OGRENCI','DERS','DERS_KAYIT','KULLANICI')"
            );

            if (tableCount < 6)
            {
                _logger.LogInformation("Eksik tablolar tespit edildi, SQL betikleri uygulanıyor...");
                await ApplySqlScriptsAsync(appConn);
            }

            // 3b. Geriye uyumlu şema güncellemeleri (DONEM.Aktif, KULLANICI.AdSoyad)
            await EnsureSchemaUpdatesAsync(appConn);

            // 4. Admin kullanıcısı kontrolü ve BCrypt ile oluşturulması
            await EnsureAdminUserAsync(appConn);
            await EnsureDemoUserAsync(appConn);

            _logger.LogInformation("Veritabanı başlatma tamamlandı.");
        }
        catch (Exception ex)
        {
            SonHata = ex.Message;
            _logger.LogError(ex, "OBSDB şema veya kullanıcı başlatılırken hata oluştu.");
        }
    }

    private async Task ApplySqlScriptsAsync(SqlConnection connection)
    {
        string[] scriptFiles = ["01_schema.sql", "02_triggers.sql", "03_procedures.sql", "04_seed.sql"];
        
        // Find database directory (relative to project or solution)
        string baseDir = AppContext.BaseDirectory;
        string projectRoot = Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", ".."));
        string dbFolder = Path.Combine(projectRoot, "database");

        if (!Directory.Exists(dbFolder))
        {
            dbFolder = @"C:\Projects\OBS\database";
        }

        foreach (var file in scriptFiles)
        {
            var filePath = Path.Combine(dbFolder, file);
            if (!File.Exists(filePath))
            {
                _logger.LogWarning("SQL dosyası bulunamadı: {FilePath}", filePath);
                continue;
            }

            _logger.LogInformation("SQL betiği uygulanıyor: {File}", file);
            var content = await File.ReadAllTextAsync(filePath);
            var batches = Regex.Split(content, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase);

            foreach (var batch in batches)
            {
                var trimmed = batch.Trim();
                if (!string.IsNullOrWhiteSpace(trimmed))
                {
                    try
                    {
                        await connection.ExecuteAsync(trimmed);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Betiğin bir bölümü çalıştırılırken hata: {BatchSnippet}", 
                            trimmed.Length > 100 ? trimmed.Substring(0, 100) : trimmed);
                    }
                }
            }
        }
    }

    private async Task EnsureSchemaUpdatesAsync(SqlConnection connection)
    {
        await connection.ExecuteAsync(@"
            IF COL_LENGTH('DONEM', 'Aktif') IS NULL
            BEGIN
                ALTER TABLE DONEM ADD Aktif BIT NOT NULL CONSTRAINT DF_DONEM_Aktif DEFAULT 0;
            END
            IF COL_LENGTH('KULLANICI', 'AdSoyad') IS NULL
            BEGIN
                ALTER TABLE KULLANICI ADD AdSoyad NVARCHAR(100) NULL;
            END");

        // En az bir aktif dönem olduğundan emin ol (bugünün tarihine denk gelen veya en güncel dönem)
        var hasActiveDonem = await connection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM DONEM WHERE Aktif = 1") > 0;
        if (!hasActiveDonem)
        {
            await connection.ExecuteAsync(@"
                DECLARE @ActiveId INT = (
                    SELECT TOP 1 DonemID FROM DONEM
                    WHERE CAST(GETDATE() AS DATE) BETWEEN BaslangicTarihi AND BitisTarihi
                    ORDER BY Yil DESC, Yariyil DESC
                );
                IF @ActiveId IS NULL
                BEGIN
                    SET @ActiveId = (SELECT TOP 1 DonemID FROM DONEM ORDER BY Yil DESC, Yariyil DESC);
                END
                IF @ActiveId IS NOT NULL
                BEGIN
                    UPDATE DONEM SET Aktif = CASE WHEN DonemID = @ActiveId THEN 1 ELSE 0 END;
                END");
        }
    }

    private async Task EnsureAdminUserAsync(SqlConnection connection)
    {
        var adminExists = await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM KULLANICI WHERE KullaniciAdi = 'admin'"
        ) > 0;

        string adminHash = BCrypt.Net.BCrypt.HashPassword("Admin123!");

        int adminId;
        if (!adminExists)
        {
            adminId = await connection.QuerySingleAsync<int>(
                @"INSERT INTO KULLANICI (KullaniciAdi, AdSoyad, SifreHash, Rol, Aktif)
                  OUTPUT INSERTED.KullaniciID
                  VALUES ('admin', N'Sistem Yöneticisi', @hash, 'Admin', 1)",
                new { hash = adminHash }
            );
            _logger.LogInformation("admin kullanıcısı BCrypt şifresiyle oluşturuldu.");
        }
        else
        {
            adminId = await connection.QuerySingleAsync<int>(
                "SELECT KullaniciID FROM KULLANICI WHERE KullaniciAdi = 'admin'"
            );
            // Şifreyi ve boşsa görünen adı güncelle
            await connection.ExecuteAsync(
                "UPDATE KULLANICI SET SifreHash = @hash, Rol = 'Admin', Aktif = 1, AdSoyad = COALESCE(NULLIF(LTRIM(RTRIM(AdSoyad)), N''), N'Sistem Yöneticisi') WHERE KullaniciID = @id",
                new { hash = adminHash, id = adminId }
            );
        }

        // Admin için tüm tablolara tam yetki ver
        string[] allTables = 
        {
            "FAKULTE", "BOLUM", "AKADEMISYEN", "OGRENCI", "DERS", 
            "DONEM", "DERS_PROGRAMI", "DERS_KAYIT", "KULLANICI", 
            "KULLANICI_YETKI", "SILINEN_KAYITLAR"
        };

        foreach (var table in allTables)
        {
            await connection.ExecuteAsync(
                @"IF NOT EXISTS (SELECT 1 FROM KULLANICI_YETKI WHERE KullaniciID = @userId AND TabloAdi = @table)
                  BEGIN
                      INSERT INTO KULLANICI_YETKI (KullaniciID, TabloAdi, Okuma, Ekleme, Guncelleme, Silme)
                      VALUES (@userId, @table, 1, 1, 1, 1)
                  END
                  ELSE
                  BEGIN
                      UPDATE KULLANICI_YETKI 
                      SET Okuma = 1, Ekleme = 1, Guncelleme = 1, Silme = 1
                      WHERE KullaniciID = @userId AND TabloAdi = @table
                  END",
                new { userId = adminId, table }
            );
        }
    }

    private async Task EnsureDemoUserAsync(SqlConnection connection)
    {
        var demoExists = await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM KULLANICI WHERE KullaniciAdi = 'kullanici'"
        ) > 0;

        string demoHash = BCrypt.Net.BCrypt.HashPassword("Kullanici123!");

        int demoId;
        if (!demoExists)
        {
            demoId = await connection.QuerySingleAsync<int>(
                @"INSERT INTO KULLANICI (KullaniciAdi, AdSoyad, SifreHash, Rol, Aktif)
                  OUTPUT INSERTED.KullaniciID
                  VALUES ('kullanici', N'Standart Kullanıcı', @hash, 'Kullanici', 1)",
                new { hash = demoHash }
            );
            _logger.LogInformation("kullanici (kısıtlı rol) BCrypt şifresiyle oluşturuldu.");
        }
        else
        {
            demoId = await connection.QuerySingleAsync<int>(
                "SELECT KullaniciID FROM KULLANICI WHERE KullaniciAdi = 'kullanici'"
            );
            await connection.ExecuteAsync(
                "UPDATE KULLANICI SET SifreHash = @hash, Rol = 'Kullanici', Aktif = 1, AdSoyad = COALESCE(NULLIF(LTRIM(RTRIM(AdSoyad)), N''), N'Standart Kullanıcı') WHERE KullaniciID = @id",
                new { hash = demoHash, id = demoId }
            );
        }

        // Demo kullanıcı için sadece Okuma yetkisi ver (Ekleme, Güncelleme, Silme kapalı)
        string[] allTables = 
        {
            "FAKULTE", "BOLUM", "AKADEMISYEN", "OGRENCI", "DERS", 
            "DONEM", "DERS_PROGRAMI", "DERS_KAYIT", "SILINEN_KAYITLAR"
        };

        foreach (var table in allTables)
        {
            await connection.ExecuteAsync(
                @"IF NOT EXISTS (SELECT 1 FROM KULLANICI_YETKI WHERE KullaniciID = @userId AND TabloAdi = @table)
                  BEGIN
                      INSERT INTO KULLANICI_YETKI (KullaniciID, TabloAdi, Okuma, Ekleme, Guncelleme, Silme)
                      VALUES (@userId, @table, 1, 0, 0, 0)
                  END
                  ELSE
                  BEGIN
                      UPDATE KULLANICI_YETKI 
                      SET Okuma = 1, Ekleme = 0, Guncelleme = 0, Silme = 0
                      WHERE KullaniciID = @userId AND TabloAdi = @table
                  END",
                new { userId = demoId, table }
            );
        }
    }
}

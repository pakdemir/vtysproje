using Dapper;
using Microsoft.Data.SqlClient;
using OBS.Api.Data;
using OBS.Api.Models;

namespace OBS.Api.Services;

public interface IDatabaseBackupService
{
    Task<BackupFileInfo> BackupDatabaseAsync();
    List<BackupFileInfo> GetBackupFiles();
    Task RestoreDatabaseAsync(string fileName);
}

public class DatabaseBackupService : IDatabaseBackupService
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<DatabaseBackupService> _logger;
    private readonly string _backupFolder;

    public DatabaseBackupService(
        IDbConnectionFactory connectionFactory, 
        IConfiguration configuration,
        ILogger<DatabaseBackupService> logger)
    {
        _connectionFactory = connectionFactory;
        _configuration = configuration;
        _logger = logger;
        _backupFolder = _configuration["BackupPath"] ?? @"C:\OBS_Yedek";

        if (!Directory.Exists(_backupFolder))
        {
            Directory.CreateDirectory(_backupFolder);
        }
    }

    public async Task<BackupFileInfo> BackupDatabaseAsync()
    {
        string timestamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
        string fileName = $"OBSDB_Yedek_{timestamp}.bak";
        string filePath = Path.Combine(_backupFolder, fileName);

        _logger.LogInformation("Veritabanı yedekleniyor: {FilePath}", filePath);

        using var connection = _connectionFactory.CreateMasterConnection();
        await connection.OpenAsync();

        string sql = $"BACKUP DATABASE OBSDB TO DISK = @filePath WITH INIT, FORMAT, MEDIANAME = 'OBS_Backup', NAME = 'Full OBSDB Backup';";
        await connection.ExecuteAsync(sql, new { filePath });

        var fileInfo = new FileInfo(filePath);
        return new BackupFileInfo
        {
            DosyaAdi = fileName,
            DosyaYolu = filePath,
            BoyutByte = fileInfo.Length,
            OlusturmaTarihi = fileInfo.CreationTime
        };
    }

    public List<BackupFileInfo> GetBackupFiles()
    {
        if (!Directory.Exists(_backupFolder)) return new List<BackupFileInfo>();

        var dir = new DirectoryInfo(_backupFolder);
        return dir.GetFiles("*.bak")
            .OrderByDescending(f => f.CreationTime)
            .Select(f => new BackupFileInfo
            {
                DosyaAdi = f.Name,
                DosyaYolu = f.FullName,
                BoyutByte = f.Length,
                OlusturmaTarihi = f.CreationTime
            })
            .ToList();
    }

    public async Task RestoreDatabaseAsync(string fileName)
    {
        string safeFileName = Path.GetFileName(fileName);
        if (string.IsNullOrWhiteSpace(safeFileName) || safeFileName != fileName || !safeFileName.EndsWith(".bak", StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException("Geçersiz yedek dosya adı.");
        }

        string filePath = Path.Combine(_backupFolder, safeFileName);
        if (!File.Exists(filePath))
        {
            throw new FileNotFoundException($"Belirtilen yedek dosyası bulunamadı: {safeFileName}");
        }

        _logger.LogInformation("Veritabanı geri yükleniyor: {FilePath}", filePath);
        SqlConnection.ClearAllPools();

        using var connection = _connectionFactory.CreateMasterConnection();
        await connection.OpenAsync();

        try
        {
            // Veritabanını tek kullanıcı moduna alarak tüm aktif bağlantıları sonlandır
            await connection.ExecuteAsync("ALTER DATABASE OBSDB SET SINGLE_USER WITH ROLLBACK IMMEDIATE;");

            // Geri yükleme işlemini gerçekleştir
            string restoreSql = "RESTORE DATABASE OBSDB FROM DISK = @filePath WITH REPLACE;";
            await connection.ExecuteAsync(restoreSql, new { filePath });
        }
        finally
        {
            // Her durumda çoklu kullanıcı moduna geri döndür
            try
            {
                await connection.ExecuteAsync("ALTER DATABASE OBSDB SET MULTI_USER;");
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "MULTI_USER komutu çalıştırılırken uyarı oluştu.");
            }
            SqlConnection.ClearAllPools();
        }

        _logger.LogInformation("Veritabanı başarıyla geri yüklendi.");
    }
}

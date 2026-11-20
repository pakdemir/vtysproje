using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public class VeritabaniController : BaseApiController
{
    private readonly IDatabaseBackupService _backupService;
    private readonly IConfiguration _configuration;
    private readonly ILogger<VeritabaniController> _logger;

    public VeritabaniController(
        IDatabaseBackupService backupService,
        IConfiguration configuration,
        ILogger<VeritabaniController> logger)
    {
        _backupService = backupService;
        _configuration = configuration;
        _logger = logger;
    }

    [HttpGet("ayarlar")]
    public IActionResult GetSettings()
    {
        var backupPath = _configuration["BackupPath"] ?? @"C:\OBS_Yedek";
        return Ok(new
        {
            backupPath
        });
    }

    [HttpPost("yedekle")]
    public async Task<IActionResult> Backup()
    {
        try
        {
            var result = await _backupService.BackupDatabaseAsync();
            return Ok(new
            {
                basarili = true,
                mesaj = $"Veritabanı yedeği başarıyla oluşturuldu: {result.DosyaAdi}",
                yedek = result
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Veritabanı yedekleme hatası");
            return StatusCode(500, new
            {
                basarili = false,
                mesaj = $"Yedekleme sırasında hata oluştu: {ex.Message}"
            });
        }
    }

    [HttpGet("yedekler")]
    public IActionResult GetBackups()
    {
        try
        {
            var files = _backupService.GetBackupFiles();
            return Ok(files);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Yedek listesi getirme hatası");
            return StatusCode(500, new { mesaj = $"Yedekler listelenirken hata oluştu: {ex.Message}" });
        }
    }

    [HttpPost("yedekten-don")]
    public async Task<IActionResult> Restore([FromBody] RestoreRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.DosyaAdi))
        {
            return BadRequest(new { mesaj = "Lütfen geri yüklenecek yedek dosyasını belirtin." });
        }

        try
        {
            await _backupService.RestoreDatabaseAsync(request.DosyaAdi);
            return Ok(new
            {
                basarili = true,
                mesaj = $"Veritabanı '{request.DosyaAdi}' dosyasından başarıyla geri yüklendi."
            });
        }
        catch (FileNotFoundException ex)
        {
            return NotFound(new { basarili = false, mesaj = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Veritabanı geri yükleme hatası");
            return StatusCode(500, new
            {
                basarili = false,
                mesaj = $"Geri yükleme sırasında hata oluştu: {ex.Message}"
            });
        }
    }
}

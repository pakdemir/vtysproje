using System.Text;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Route("api/ders-kayit")]
[Authorize]
public class DersKayitController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;
    private readonly IExcelReportService _excelReportService;
    private readonly ILogger<DersKayitController> _logger;

    public DersKayitController(
        IDbConnectionFactory connectionFactory,
        IAuthService authService,
        IExcelReportService excelReportService,
        ILogger<DersKayitController> logger)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
        _excelReportService = excelReportService;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? ogrenciId = null,
        [FromQuery] int? dersId = null)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_KAYIT", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        string sql = @"
            SELECT dk.*, o.OgrenciNo, (o.Ad + ' ' + o.Soyad) as OgrenciAdSoyad,
                   d.DersKodu, d.DersAdi, d.Kredi, d.AKTS,
                   CASE 
                       WHEN dk.FinalNotu IS NOT NULL 
                       THEN ROUND(ISNULL(dk.VizeNotu, 0) * 0.40 + dk.FinalNotu * 0.60, 2)
                       ELSE NULL 
                   END as BasariNotu
            FROM DERS_KAYIT dk
            INNER JOIN OGRENCI o ON dk.OgrenciID = o.OgrenciID
            INNER JOIN DERS d ON dk.DersID = d.DersID
            WHERE (@ogrenciId IS NULL OR dk.OgrenciID = @ogrenciId)
              AND (@dersId IS NULL OR dk.DersID = @dersId)
            ORDER BY dk.KayitID DESC";

        var list = await connection.QueryAsync<DersKayit>(sql, new { ogrenciId, dersId });
        return Ok(list);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_KAYIT", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var item = await connection.QuerySingleOrDefaultAsync<DersKayit>(@"
            SELECT dk.*, o.OgrenciNo, (o.Ad + ' ' + o.Soyad) as OgrenciAdSoyad,
                   d.DersKodu, d.DersAdi, d.Kredi, d.AKTS,
                   CASE 
                       WHEN dk.FinalNotu IS NOT NULL 
                       THEN ROUND(ISNULL(dk.VizeNotu, 0) * 0.40 + dk.FinalNotu * 0.60, 2)
                       ELSE NULL 
                   END as BasariNotu
            FROM DERS_KAYIT dk
            INNER JOIN OGRENCI o ON dk.OgrenciID = o.OgrenciID
            INNER JOIN DERS d ON dk.DersID = d.DersID
            WHERE dk.KayitID = @id", new { id });

        if (item == null) return NotFound(new { mesaj = "Ders kaydı bulunamadı." });
        return Ok(item);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] DersKayit model)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_KAYIT", "Ekleme"))
        {
            return StatusCode(403, new { mesaj = "Ders kaydı ekleme yetkiniz bulunmamaktadır." });
        }

        if (model.OgrenciID <= 0 || model.DersID <= 0)
        {
            return BadRequest(new { mesaj = "Öğrenci ve Ders seçimi zorunludur." });
        }

        try
        {
            using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
            
            // trg_DersKayit_InsteadOfInsert tetikleyicisi mükerrerliği kontrol eder ve notu hesaplar
            await connection.ExecuteAsync(@"
                INSERT INTO DERS_KAYIT (OgrenciID, DersID, VizeNotu, FinalNotu)
                VALUES (@OgrenciID, @DersID, @VizeNotu, @FinalNotu)", 
                model
            );

            // Eklenen kaydı getir
            var created = await connection.QuerySingleOrDefaultAsync<DersKayit>(@"
                SELECT TOP 1 dk.*, o.OgrenciNo, (o.Ad + ' ' + o.Soyad) as OgrenciAdSoyad, d.DersKodu, d.DersAdi
                FROM DERS_KAYIT dk
                INNER JOIN OGRENCI o ON dk.OgrenciID = o.OgrenciID
                INNER JOIN DERS d ON dk.DersID = d.DersID
                WHERE dk.OgrenciID = @OgrenciID AND dk.DersID = @DersID
                ORDER BY dk.KayitID DESC",
                new { model.OgrenciID, model.DersID }
            );

            return Ok(created);
        }
        catch (SqlException ex)
        {
            _logger.LogWarning(ex, "Ders kaydı ekleme sırasında SQL hatası");
            return BadRequest(new { mesaj = ex.Message });
        }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] DersKayit model)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_KAYIT", "Guncelleme"))
        {
            return StatusCode(403, new { mesaj = "Ders kaydı güncelleme yetkiniz bulunmamaktadır." });
        }

        if (model.VizeNotu.HasValue && (model.VizeNotu < 0 || model.VizeNotu > 100))
        {
            return BadRequest(new { mesaj = "Vize notu 0 ile 100 arasında olmalıdır." });
        }

        if (model.FinalNotu.HasValue && (model.FinalNotu < 0 || model.FinalNotu > 100))
        {
            return BadRequest(new { mesaj = "Final notu 0 ile 100 arasında olmalıdır." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        model.KayitID = id;

        // trg_DersKayit_HarfNotuHesapla tetikleyicisi HarfNotunu otomatik günceller
        var affected = await connection.ExecuteAsync(@"
            UPDATE DERS_KAYIT 
            SET VizeNotu = @VizeNotu,
                FinalNotu = @FinalNotu
            WHERE KayitID = @KayitID", 
            model
        );

        if (affected == 0) return NotFound(new { mesaj = "Ders kaydı bulunamadı." });

        var updated = await connection.QuerySingleOrDefaultAsync<DersKayit>(@"
            SELECT dk.*, o.OgrenciNo, (o.Ad + ' ' + o.Soyad) as OgrenciAdSoyad, d.DersKodu, d.DersAdi,
                   CASE 
                       WHEN dk.FinalNotu IS NOT NULL 
                       THEN ROUND(ISNULL(dk.VizeNotu, 0) * 0.40 + dk.FinalNotu * 0.60, 2)
                       ELSE NULL 
                   END as BasariNotu
            FROM DERS_KAYIT dk
            INNER JOIN OGRENCI o ON dk.OgrenciID = o.OgrenciID
            INNER JOIN DERS d ON dk.DersID = d.DersID
            WHERE dk.KayitID = @id", new { id });

        return Ok(updated);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_KAYIT", "Silme"))
        {
            return StatusCode(403, new { mesaj = "Ders kaydı silme yetkiniz bulunmamaktadır." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        // trg_DersKayit_AfterDelete tetikleyicisi SILINEN_KAYITLAR'a log atar
        var affected = await connection.ExecuteAsync("DELETE FROM DERS_KAYIT WHERE KayitID = @id", new { id });
        if (affected == 0) return NotFound(new { mesaj = "Ders kaydı bulunamadı." });

        return Ok(new { mesaj = "Ders kaydı silindi ve arşivlendi." });
    }

    [HttpGet("export-csv")]
    public async Task<IActionResult> ExportCsv()
    {
        if (!await CheckPermissionAsync(_authService, "DERS_KAYIT", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<DersKayit>(@"
            SELECT dk.*, o.OgrenciNo, (o.Ad + ' ' + o.Soyad) as OgrenciAdSoyad,
                   d.DersKodu, d.DersAdi,
                   CASE 
                       WHEN dk.FinalNotu IS NOT NULL 
                       THEN ROUND(ISNULL(dk.VizeNotu, 0) * 0.40 + dk.FinalNotu * 0.60, 2)
                       ELSE NULL 
                   END as BasariNotu
            FROM DERS_KAYIT dk
            INNER JOIN OGRENCI o ON dk.OgrenciID = o.OgrenciID
            INNER JOIN DERS d ON dk.DersID = d.DersID
            ORDER BY o.OgrenciNo, d.DersKodu"
        )).ToList();

        var sb = new StringBuilder();
        sb.AppendLine("OgrenciNo;OgrenciAdSoyad;DersKodu;DersAdi;VizeNotu;FinalNotu;HarfNotu;BasariNotu;KayitTarihi");
        foreach (var k in list)
        {
            sb.AppendLine($"{k.OgrenciNo};{k.OgrenciAdSoyad};{k.DersKodu};{k.DersAdi};{k.VizeNotu};{k.FinalNotu};{k.HarfNotu};{k.BasariNotu};{k.KayitTarihi:yyyy-MM-dd}");
        }

        byte[] bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        return File(bytes, "text/csv; charset=utf-8", $"ders_kayitlari_{DateTime.Now:yyyyMMdd_HHmm}.csv");
    }

    [HttpGet("export-xlsx")]
    public async Task<IActionResult> ExportXlsx()
    {
        if (!await CheckPermissionAsync(_authService, "DERS_KAYIT", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<DersKayit>(@"
            SELECT dk.*, o.OgrenciNo, (o.Ad + ' ' + o.Soyad) as OgrenciAdSoyad,
                   d.DersKodu, d.DersAdi,
                   CASE 
                       WHEN dk.FinalNotu IS NOT NULL 
                       THEN ROUND(ISNULL(dk.VizeNotu, 0) * 0.40 + dk.FinalNotu * 0.60, 2)
                       ELSE NULL 
                   END as BasariNotu
            FROM DERS_KAYIT dk
            INNER JOIN OGRENCI o ON dk.OgrenciID = o.OgrenciID
            INNER JOIN DERS d ON dk.DersID = d.DersID
            ORDER BY o.OgrenciNo, d.DersKodu"
        )).ToList();

        byte[] bytes = _excelReportService.GenerateDersKayitListExcel(list);
        return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"ders_kayitlari_{DateTime.Now:yyyyMMdd_HHmm}.xlsx");
    }
}

using System.Data;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize]
public class RaporlarController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IPdfReportService _pdfReportService;
    private readonly IExcelReportService _excelReportService;
    private readonly ILogger<RaporlarController> _logger;

    public RaporlarController(
        IDbConnectionFactory connectionFactory,
        IPdfReportService pdfReportService,
        IExcelReportService excelReportService,
        ILogger<RaporlarController> logger)
    {
        _connectionFactory = connectionFactory;
        _pdfReportService = pdfReportService;
        _excelReportService = excelReportService;
        _logger = logger;
    }

    // ==========================================
    // 1. RAPOR: ÖĞRENCİ ARAMA RAPORU
    // ==========================================
    [HttpGet("ogrenci-ara")]
    public async Task<IActionResult> OgrenciAra([FromQuery] string? ad = null, [FromQuery] string? soyad = null)
    {
        using var connection = _connectionFactory.CreateConnection();
        var parameters = new DynamicParameters();
        string spName = "sp_OgrenciAraAdSoyad";

        if (!string.IsNullOrWhiteSpace(ad) && string.IsNullOrWhiteSpace(soyad))
        {
            spName = "sp_OgrenciAraAd";
            parameters.Add("Ad", ad.Trim());
        }
        else if (string.IsNullOrWhiteSpace(ad) && !string.IsNullOrWhiteSpace(soyad))
        {
            spName = "sp_OgrenciAraSoyad";
            parameters.Add("Soyad", soyad.Trim());
        }
        else
        {
            parameters.Add("Ad", string.IsNullOrWhiteSpace(ad) ? null : ad.Trim());
            parameters.Add("Soyad", string.IsNullOrWhiteSpace(soyad) ? null : soyad.Trim());
        }

        var list = (await connection.QueryAsync<OgrenciAramaSonuc>(
            spName, 
            parameters, 
            commandType: CommandType.StoredProcedure
        )).ToList();

        return Ok(list);
    }

    [HttpGet("ogrenci-ara/pdf")]
    public async Task<IActionResult> OgrenciAraPdf([FromQuery] string? ad = null, [FromQuery] string? soyad = null)
    {
        using var connection = _connectionFactory.CreateConnection();
        var parameters = new DynamicParameters();
        parameters.Add("Ad", string.IsNullOrWhiteSpace(ad) ? null : ad.Trim());
        parameters.Add("Soyad", string.IsNullOrWhiteSpace(soyad) ? null : soyad.Trim());

        var list = (await connection.QueryAsync<OgrenciAramaSonuc>(
            "sp_OgrenciAraAdSoyad", 
            parameters, 
            commandType: CommandType.StoredProcedure
        )).ToList();

        string filtre = $"Ad: {ad ?? "Tümü"}, Soyad: {soyad ?? "Tümü"}";
        byte[] pdfBytes = _pdfReportService.GenerateOgrenciAramaPdf(list, filtre);

        return File(pdfBytes, "application/pdf", $"ogrenci_arama_{DateTime.Now:yyyyMMdd_HHmm}.pdf");
    }

    [HttpGet("ogrenci-ara/xlsx")]
    public async Task<IActionResult> OgrenciAraXlsx([FromQuery] string? ad = null, [FromQuery] string? soyad = null)
    {
        using var connection = _connectionFactory.CreateConnection();
        var parameters = new DynamicParameters();
        parameters.Add("Ad", string.IsNullOrWhiteSpace(ad) ? null : ad.Trim());
        parameters.Add("Soyad", string.IsNullOrWhiteSpace(soyad) ? null : soyad.Trim());

        var list = (await connection.QueryAsync<OgrenciAramaSonuc>(
            "sp_OgrenciAraAdSoyad", 
            parameters, 
            commandType: CommandType.StoredProcedure
        )).ToList();

        byte[] xlsxBytes = _excelReportService.GenerateOgrenciAramaExcel(list);
        return File(xlsxBytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"ogrenci_arama_{DateTime.Now:yyyyMMdd_HHmm}.xlsx");
    }

    // ==========================================
    // 2. RAPOR: ÖĞRENCİ TRANSKRİPTİ VE GANO
    // ==========================================
    [HttpGet("transkript/{ogrenciId}")]
    public async Task<IActionResult> Transkript(int ogrenciId)
    {
        var model = await GetTranskriptModelAsync(ogrenciId);
        if (model == null) return NotFound(new { mesaj = "Öğrenci bulunamadı." });
        return Ok(model);
    }

    [HttpGet("transkript/{ogrenciId}/pdf")]
    public async Task<IActionResult> TranskriptPdf(int ogrenciId)
    {
        var model = await GetTranskriptModelAsync(ogrenciId);
        if (model == null) return NotFound(new { mesaj = "Öğrenci bulunamadı." });

        byte[] pdfBytes = _pdfReportService.GenerateTranskriptPdf(model);
        return File(pdfBytes, "application/pdf", $"transkript_{model.Ozet.OgrenciNo}_{DateTime.Now:yyyyMMdd}.pdf");
    }

    [HttpGet("transkript/{ogrenciId}/xlsx")]
    public async Task<IActionResult> TranskriptXlsx(int ogrenciId)
    {
        var model = await GetTranskriptModelAsync(ogrenciId);
        if (model == null) return NotFound(new { mesaj = "Öğrenci bulunamadı." });

        byte[] xlsxBytes = _excelReportService.GenerateTranskriptExcel(model);
        return File(xlsxBytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"transkript_{model.Ozet.OgrenciNo}_{DateTime.Now:yyyyMMdd}.xlsx");
    }

    private async Task<TranskriptRaporu?> GetTranskriptModelAsync(int ogrenciId)
    {
        using var connection = _connectionFactory.CreateConnection();
        using var multi = await connection.QueryMultipleAsync(
            "sp_NotOrtalamasi",
            new { OgrenciID = ogrenciId },
            commandType: CommandType.StoredProcedure
        );

        var ozet = await multi.ReadSingleOrDefaultAsync<TranskriptOzet>();
        if (ozet == null) return null;

        var dersler = (await multi.ReadAsync<TranskriptDers>()).ToList();

        return new TranskriptRaporu
        {
            Ozet = ozet,
            Dersler = dersler
        };
    }

    // ==========================================
    // 3. RAPOR: BÖLÜM BAZLI İSTATİSTİK
    // ==========================================
    [HttpGet("bolum-istatistik")]
    public async Task<IActionResult> BolumIstatistik()
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<BolumIstatistikRaporu>(
            "sp_BolumIstatistik",
            commandType: CommandType.StoredProcedure
        )).ToList();

        return Ok(list);
    }

    [HttpGet("bolum-istatistik/pdf")]
    public async Task<IActionResult> BolumIstatistikPdf()
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<BolumIstatistikRaporu>(
            "sp_BolumIstatistik",
            commandType: CommandType.StoredProcedure
        )).ToList();

        byte[] pdfBytes = _pdfReportService.GenerateBolumIstatistikPdf(list);
        return File(pdfBytes, "application/pdf", $"bolum_istatistik_{DateTime.Now:yyyyMMdd}.pdf");
    }

    [HttpGet("bolum-istatistik/xlsx")]
    public async Task<IActionResult> BolumIstatistikXlsx()
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<BolumIstatistikRaporu>(
            "sp_BolumIstatistik",
            commandType: CommandType.StoredProcedure
        )).ToList();

        byte[] xlsxBytes = _excelReportService.GenerateBolumIstatistikExcel(list);
        return File(xlsxBytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"bolum_istatistik_{DateTime.Now:yyyyMMdd}.xlsx");
    }

    // ==========================================
    // 4. RAPOR: DERS BAZLI BAŞARI RAPORU
    // ==========================================
    [HttpGet("ders-basari")]
    public async Task<IActionResult> DersBasari()
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<DersBasariRaporu>(
            "sp_DersBasari",
            commandType: CommandType.StoredProcedure
        )).ToList();

        return Ok(list);
    }

    [HttpGet("ders-basari/pdf")]
    public async Task<IActionResult> DersBasariPdf()
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<DersBasariRaporu>(
            "sp_DersBasari",
            commandType: CommandType.StoredProcedure
        )).ToList();

        byte[] pdfBytes = _pdfReportService.GenerateDersBasariPdf(list);
        return File(pdfBytes, "application/pdf", $"ders_basari_{DateTime.Now:yyyyMMdd}.pdf");
    }

    [HttpGet("ders-basari/xlsx")]
    public async Task<IActionResult> DersBasariXlsx()
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<DersBasariRaporu>(
            "sp_DersBasari",
            commandType: CommandType.StoredProcedure
        )).ToList();

        byte[] xlsxBytes = _excelReportService.GenerateDersBasariExcel(list);
        return File(xlsxBytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"ders_basari_{DateTime.Now:yyyyMMdd}.xlsx");
    }

    // ==========================================
    // 5. RAPOR: AKADEMİSYEN DERS PROGRAMI
    // ==========================================
    [HttpGet("akademisyen-program")]
    public async Task<IActionResult> AkademisyenProgram([FromQuery] int? donemId = null)
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<AkademisyenProgramRaporu>(
            "sp_AkademisyenProgram",
            new { DonemID = donemId },
            commandType: CommandType.StoredProcedure
        )).ToList();

        return Ok(list);
    }

    [HttpGet("akademisyen-program/pdf")]
    public async Task<IActionResult> AkademisyenProgramPdf([FromQuery] int? donemId = null)
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<AkademisyenProgramRaporu>(
            "sp_AkademisyenProgram",
            new { DonemID = donemId },
            commandType: CommandType.StoredProcedure
        )).ToList();

        string donemAdi = "Tüm Dönemler";
        if (donemId.HasValue && donemId.Value > 0)
        {
            var donem = await connection.QuerySingleOrDefaultAsync<Donem>("SELECT * FROM DONEM WHERE DonemID = @id", new { id = donemId.Value });
            if (donem != null) donemAdi = donem.DonemAdi;
        }

        byte[] pdfBytes = _pdfReportService.GenerateAkademisyenProgramPdf(list, donemAdi);
        return File(pdfBytes, "application/pdf", $"akademisyen_program_{DateTime.Now:yyyyMMdd}.pdf");
    }

    [HttpGet("akademisyen-program/xlsx")]
    public async Task<IActionResult> AkademisyenProgramXlsx([FromQuery] int? donemId = null)
    {
        using var connection = _connectionFactory.CreateConnection();
        var list = (await connection.QueryAsync<AkademisyenProgramRaporu>(
            "sp_AkademisyenProgram",
            new { DonemID = donemId },
            commandType: CommandType.StoredProcedure
        )).ToList();

        byte[] xlsxBytes = _excelReportService.GenerateAkademisyenProgramExcel(list);
        return File(xlsxBytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"akademisyen_program_{DateTime.Now:yyyyMMdd}.xlsx");
    }
}

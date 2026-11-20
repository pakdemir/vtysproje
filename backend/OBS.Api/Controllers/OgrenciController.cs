using System.Globalization;
using System.Text;
using ClosedXML.Excel;
using CsvHelper;
using CsvHelper.Configuration;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize]
public class OgrenciController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;
    private readonly IExcelReportService _excelReportService;
    private readonly ILogger<OgrenciController> _logger;

    public OgrenciController(
        IDbConnectionFactory connectionFactory,
        IAuthService authService,
        IExcelReportService excelReportService,
        ILogger<OgrenciController> logger)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
        _excelReportService = excelReportService;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? search = null,
        [FromQuery] int? bolumId = null)
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();

        var builder = new StringBuilder(@"
            SELECT o.*, b.BolumAdi, f.FakulteAdi
            FROM OGRENCI o
            INNER JOIN BOLUM b ON o.BolumID = b.BolumID
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            WHERE 1=1 ");

        var countBuilder = new StringBuilder(@"
            SELECT COUNT(*)
            FROM OGRENCI o
            WHERE 1=1 ");

        var parameters = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(search))
        {
            builder.Append(" AND (o.Ad LIKE @search OR o.Soyad LIKE @search OR o.OgrenciNo LIKE @search OR o.Email LIKE @search) ");
            countBuilder.Append(" AND (o.Ad LIKE @search OR o.Soyad LIKE @search OR o.OgrenciNo LIKE @search OR o.Email LIKE @search) ");
            parameters.Add("search", $"%{search}%");
        }

        if (bolumId.HasValue && bolumId.Value > 0)
        {
            builder.Append(" AND o.BolumID = @bolumId ");
            countBuilder.Append(" AND o.BolumID = @bolumId ");
            parameters.Add("bolumId", bolumId.Value);
        }

        int totalCount = await connection.ExecuteScalarAsync<int>(countBuilder.ToString(), parameters);

        builder.Append(" ORDER BY o.OgrenciID DESC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;");
        parameters.Add("offset", (page - 1) * pageSize);
        parameters.Add("pageSize", pageSize);

        var items = (await connection.QueryAsync<Ogrenci>(builder.ToString(), parameters)).ToList();

        return Ok(new PagedResult<Ogrenci>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = page,
            PageSize = pageSize
        });
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();
        var ogrenci = await connection.QuerySingleOrDefaultAsync<Ogrenci>(@"
            SELECT o.*, b.BolumAdi, f.FakulteAdi
            FROM OGRENCI o
            INNER JOIN BOLUM b ON o.BolumID = b.BolumID
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            WHERE o.OgrenciID = @id",
            new { id }
        );

        if (ogrenci == null) return NotFound(new { mesaj = "Öğrenci bulunamadı." });
        return Ok(ogrenci);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Ogrenci model)
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Ekleme"))
        {
            return StatusCode(403, new { mesaj = "Bu işlem için 'Ekleme' yetkiniz bulunmamaktadır." });
        }

        if (string.IsNullOrWhiteSpace(model.OgrenciNo) || string.IsNullOrWhiteSpace(model.Ad) || string.IsNullOrWhiteSpace(model.Soyad))
        {
            return BadRequest(new { mesaj = "Öğrenci No, Ad ve Soyad alanları zorunludur." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);

        // Mükerrer öğrenci no kontrolü
        var exists = await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM OGRENCI WHERE OgrenciNo = @no",
            new { no = model.OgrenciNo }
        ) > 0;

        if (exists)
        {
            return BadRequest(new { mesaj = "Bu öğrenci numarası zaten kayıtlıdır." });
        }

        var newId = await connection.QuerySingleAsync<int>(@"
            INSERT INTO OGRENCI (OgrenciNo, BolumID, Ad, Soyad, Email, Telefon, KayitTarihi)
            OUTPUT INSERTED.OgrenciID
            VALUES (@OgrenciNo, @BolumID, @Ad, @Soyad, @Email, @Telefon, GETDATE())",
            model
        );

        model.OgrenciID = newId;
        return CreatedAtAction(nameof(GetById), new { id = newId }, model);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Ogrenci model)
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Guncelleme"))
        {
            return StatusCode(403, new { mesaj = "Bu işlem için 'Güncelleme' yetkiniz bulunmamaktadır." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);

        var existing = await connection.QuerySingleOrDefaultAsync<Ogrenci>(
            "SELECT * FROM OGRENCI WHERE OgrenciID = @id",
            new { id }
        );

        if (existing == null) return NotFound(new { mesaj = "Öğrenci bulunamadı." });

        // Eğer öğrenci no değiştirildiyse başkasıyla çakışıyor mu?
        if (existing.OgrenciNo != model.OgrenciNo)
        {
            var conflict = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM OGRENCI WHERE OgrenciNo = @no AND OgrenciID <> @id",
                new { no = model.OgrenciNo, id }
            ) > 0;

            if (conflict)
            {
                return BadRequest(new { mesaj = "Bu öğrenci numarası başka bir öğrenciye aittir." });
            }
        }

        model.OgrenciID = id;
        await connection.ExecuteAsync(@"
            UPDATE OGRENCI 
            SET OgrenciNo = @OgrenciNo,
                BolumID = @BolumID,
                Ad = @Ad,
                Soyad = @Soyad,
                Email = @Email,
                Telefon = @Telefon
            WHERE OgrenciID = @OgrenciID",
            model
        );

        return Ok(model);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Silme"))
        {
            return StatusCode(403, new { mesaj = "Bu işlem için 'Silme' yetkiniz bulunmamaktadır." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);

        var existing = await connection.QuerySingleOrDefaultAsync<Ogrenci>(
            "SELECT * FROM OGRENCI WHERE OgrenciID = @id",
            new { id }
        );

        if (existing == null) return NotFound(new { mesaj = "Öğrenci bulunamadı." });

        // Tetikleyici (trg_Ogrenci_InsteadOfDelete) çalışacak ve SILINEN_KAYITLAR'a loglayacaktır.
        await connection.ExecuteAsync("DELETE FROM OGRENCI WHERE OgrenciID = @id", new { id });

        return Ok(new { mesaj = "Öğrenci ve ilişkili tüm kayıtları başarıyla silindi ve arşivlendi." });
    }

    [HttpPost("import-csv")]
    public async Task<IActionResult> ImportCsv(IFormFile file)
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Ekleme"))
        {
            return StatusCode(403, new { mesaj = "Öğrenci ekleme yetkiniz bulunmamaktadır." });
        }

        if (file == null || file.Length == 0)
        {
            return BadRequest(new { mesaj = "Lütfen geçerli bir CSV dosyası seçin." });
        }

        var result = new OgrenciImportResult();
        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);

        // Mevcut bölümleri al
        var bolumIds = (await connection.QueryAsync<int>("SELECT BolumID FROM BOLUM")).ToHashSet();
        // Mevcut öğrenci numaralarını al
        var existingNos = (await connection.QueryAsync<string>("SELECT OgrenciNo FROM OGRENCI")).ToHashSet(StringComparer.OrdinalIgnoreCase);

        using var memoryStream = new MemoryStream();
        await file.CopyToAsync(memoryStream);
        byte[] fileBytes = memoryStream.ToArray();

        var records = new List<OgrenciImportRow>();

        // Önce noktalı virgül (;), olmazsa virgül (,) ile dene
        try
        {
            var config = new CsvConfiguration(CultureInfo.InvariantCulture)
            {
                HasHeaderRecord = true,
                Delimiter = ";",
                MissingFieldFound = null,
                BadDataFound = null,
                HeaderValidated = null
            };
            using var reader = new StreamReader(new MemoryStream(fileBytes), Encoding.UTF8, detectEncodingFromByteOrderMarks: true);
            using var csv = new CsvReader(reader, config);
            records = csv.GetRecords<OgrenciImportRow>().ToList();
        }
        catch
        {
            var commaConfig = new CsvConfiguration(CultureInfo.InvariantCulture)
            {
                HasHeaderRecord = true,
                Delimiter = ",",
                MissingFieldFound = null,
                BadDataFound = null,
                HeaderValidated = null
            };
            using var reader2 = new StreamReader(new MemoryStream(fileBytes), Encoding.UTF8, detectEncodingFromByteOrderMarks: true);
            using var csv2 = new CsvReader(reader2, commaConfig);
            records = csv2.GetRecords<OgrenciImportRow>().ToList();
        }

        result.ToplamSatir = records.Count;

        int rowNum = 1;
        var batchToInsert = new List<OgrenciImportRow>();

        foreach (var r in records)
        {
            rowNum++;
            string no = r.OgrenciNo?.Trim() ?? string.Empty;
            string ad = r.Ad?.Trim() ?? string.Empty;
            string soyad = r.Soyad?.Trim() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(no))
            {
                result.HataliSayisi++;
                result.Hatalar.Add($"Satır {rowNum}: Öğrenci numarası boş olamaz.");
                continue;
            }

            if (existingNos.Contains(no))
            {
                result.HataliSayisi++;
                result.Hatalar.Add($"Satır {rowNum}: '{no}' numaralı öğrenci sistemde zaten mevcut.");
                continue;
            }

            if (string.IsNullOrWhiteSpace(ad) || string.IsNullOrWhiteSpace(soyad))
            {
                result.HataliSayisi++;
                result.Hatalar.Add($"Satır {rowNum}: Ad ve soyad boş olamaz ({no}).");
                continue;
            }

            if (!bolumIds.Contains(r.BolumID))
            {
                result.HataliSayisi++;
                result.Hatalar.Add($"Satır {rowNum}: Bölüm ID ({r.BolumID}) veritabanında bulunamadı ({no}).");
                continue;
            }

            existingNos.Add(no); // Aynı dosyadaki tekrarları engelle
            batchToInsert.Add(new OgrenciImportRow
            {
                OgrenciNo = no,
                BolumID = r.BolumID,
                Ad = ad,
                Soyad = soyad,
                Email = string.IsNullOrWhiteSpace(r.Email) ? $"{no.ToLower()}@ogr.obs.edu.tr" : r.Email.Trim(),
                Telefon = string.IsNullOrWhiteSpace(r.Telefon) ? "05000000000" : r.Telefon.Trim()
            });
        }

        // Geçerli kayıtları gerçekten INSERT et
        foreach (var item in batchToInsert)
        {
            try
            {
                await connection.ExecuteAsync(@"
                    INSERT INTO OGRENCI (OgrenciNo, BolumID, Ad, Soyad, Email, Telefon, KayitTarihi)
                    VALUES (@OgrenciNo, @BolumID, @Ad, @Soyad, @Email, @Telefon, GETDATE())",
                    item
                );
                result.BasariliSayisi++;
            }
            catch (Exception ex)
            {
                result.HataliSayisi++;
                result.Hatalar.Add($"Veritabanına eklenirken hata ({item.OgrenciNo}): {ex.Message}");
            }
        }

        return Ok(result);
    }

    [HttpGet("export-csv")]
    public async Task<IActionResult> ExportCsv()
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();
        var ogrenciler = (await connection.QueryAsync<Ogrenci>(@"
            SELECT o.*, b.BolumAdi, f.FakulteAdi
            FROM OGRENCI o
            INNER JOIN BOLUM b ON o.BolumID = b.BolumID
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            ORDER BY o.OgrenciNo"
        )).ToList();

        var sb = new StringBuilder();
        sb.AppendLine("OgrenciNo;Ad;Soyad;BolumAdi;FakulteAdi;Email;Telefon;KayitTarihi");
        foreach (var o in ogrenciler)
        {
            sb.AppendLine($"{o.OgrenciNo};{o.Ad};{o.Soyad};{o.BolumAdi};{o.FakulteAdi};{o.Email};{o.Telefon};{o.KayitTarihi:yyyy-MM-dd}");
        }

        byte[] bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        return File(bytes, "text/csv; charset=utf-8", $"ogrenci_listesi_{DateTime.Now:yyyyMMdd_HHmm}.csv");
    }

    [HttpGet("csv-template")]
    public async Task<IActionResult> DownloadCsvTemplate()
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();
        var firstBolumId = await connection.ExecuteScalarAsync<int?>("SELECT TOP 1 BolumID FROM BOLUM ORDER BY BolumID") ?? 1;

        var sb = new StringBuilder();
        sb.AppendLine("OgrenciNo;BolumID;Ad;Soyad;Email;Telefon");
        sb.AppendLine($"2026001;{firstBolumId};Örnek;Öğrenci;ornek.ogrenci1@ogr.obs.edu.tr;05320000001");
        sb.AppendLine($"2026002;{firstBolumId};Deneme;Kullanıcı;ornek.ogrenci2@ogr.obs.edu.tr;05320000002");

        byte[] bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        return File(bytes, "text/csv; charset=utf-8", "ornek_ogrenci_sablonu.csv");
    }

    [HttpGet("export-xlsx")]
    public async Task<IActionResult> ExportXlsx()
    {
        if (!await CheckPermissionAsync(_authService, "OGRENCI", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();
        var ogrenciler = (await connection.QueryAsync<Ogrenci>(@"
            SELECT o.*, b.BolumAdi, f.FakulteAdi
            FROM OGRENCI o
            INNER JOIN BOLUM b ON o.BolumID = b.BolumID
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            ORDER BY o.OgrenciNo"
        )).ToList();

        byte[] bytes = _excelReportService.GenerateOgrenciListExcel(ogrenciler);
        return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"ogrenci_listesi_{DateTime.Now:yyyyMMdd_HHmm}.xlsx");
    }
}

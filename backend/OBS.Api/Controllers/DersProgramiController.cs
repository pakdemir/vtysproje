using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Route("api/ders-programi")]
[Authorize]
public class DersProgramiController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;

    public DersProgramiController(IDbConnectionFactory connectionFactory, IAuthService authService)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int? donemId = null, [FromQuery] int? akademisyenId = null)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_PROGRAMI", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        string sql = @"
            SELECT dp.ProgramID, dp.Derslik, dp.AkademisyenID, dp.DonemID, dp.Gun, 
                   CONVERT(varchar(5), dp.Saat, 108) as Saat,
                   (a.Unvan + N' ' + a.Ad + N' ' + a.Soyad) as AkademisyenAdSoyad,
                   CONCAT(don.Yil, N' - ', CASE don.Yariyil WHEN 1 THEN N'Güz' WHEN 2 THEN N'Bahar' WHEN 3 THEN N'Yaz' ELSE CAST(don.Yariyil AS NVARCHAR(10)) END) as DonemAdi,
                   d.DersKodu,
                   d.DersAdi
            FROM DERS_PROGRAMI dp
            INNER JOIN AKADEMISYEN a ON dp.AkademisyenID = a.AkademisyenID
            INNER JOIN DONEM don ON dp.DonemID = don.DonemID
            LEFT JOIN DERS d ON d.ProgramID = dp.ProgramID
            WHERE (@donemId IS NULL OR dp.DonemID = @donemId)
              AND (@akademisyenId IS NULL OR dp.AkademisyenID = @akademisyenId)
            ORDER BY dp.Gun, dp.Saat";

        var list = await connection.QueryAsync<DersProgrami>(sql, new { donemId, akademisyenId });
        return Ok(list);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_PROGRAMI", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var item = await connection.QuerySingleOrDefaultAsync<DersProgrami>(@"
            SELECT dp.ProgramID, dp.Derslik, dp.AkademisyenID, dp.DonemID, dp.Gun, 
                   CONVERT(varchar(5), dp.Saat, 108) as Saat,
                   (a.Unvan + N' ' + a.Ad + N' ' + a.Soyad) as AkademisyenAdSoyad,
                   CONCAT(don.Yil, N' - ', CASE don.Yariyil WHEN 1 THEN N'Güz' WHEN 2 THEN N'Bahar' WHEN 3 THEN N'Yaz' ELSE CAST(don.Yariyil AS NVARCHAR(10)) END) as DonemAdi,
                   d.DersKodu,
                   d.DersAdi
            FROM DERS_PROGRAMI dp
            INNER JOIN AKADEMISYEN a ON dp.AkademisyenID = a.AkademisyenID
            INNER JOIN DONEM don ON dp.DonemID = don.DonemID
            LEFT JOIN DERS d ON d.ProgramID = dp.ProgramID
            WHERE dp.ProgramID = @id", new { id });

        if (item == null) return NotFound(new { mesaj = "Ders programı bulunamadı." });
        return Ok(item);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] DersProgrami model)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_PROGRAMI", "Ekleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var id = await connection.QuerySingleAsync<int>(@"
            INSERT INTO DERS_PROGRAMI (Derslik, AkademisyenID, DonemID, Gun, Saat)
            OUTPUT INSERTED.ProgramID
            VALUES (@Derslik, @AkademisyenID, @DonemID, @Gun, @Saat)", model);

        model.ProgramID = id;
        return CreatedAtAction(nameof(GetById), new { id }, model);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] DersProgrami model)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_PROGRAMI", "Guncelleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        model.ProgramID = id;
        var affected = await connection.ExecuteAsync(@"
            UPDATE DERS_PROGRAMI 
            SET Derslik = @Derslik,
                AkademisyenID = @AkademisyenID,
                DonemID = @DonemID,
                Gun = @Gun,
                Saat = @Saat
            WHERE ProgramID = @ProgramID", model);

        if (affected == 0) return NotFound(new { mesaj = "Ders programı bulunamadı." });
        return Ok(model);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DERS_PROGRAMI", "Silme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        try
        {
            using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
            var affected = await connection.ExecuteAsync("DELETE FROM DERS_PROGRAMI WHERE ProgramID = @id", new { id });
            if (affected == 0) return NotFound(new { mesaj = "Ders programı bulunamadı." });
            return Ok(new { mesaj = "Ders programı silindi." });
        }
        catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 547)
        {
            return BadRequest(new { mesaj = "Bu ders programı kaydına bağlı dersler bulunduğu için silinemez." });
        }
    }
}

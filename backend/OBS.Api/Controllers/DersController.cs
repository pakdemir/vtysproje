using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize]
public class DersController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;

    public DersController(IDbConnectionFactory connectionFactory, IAuthService authService)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int? bolumId = null)
    {
        if (!await CheckPermissionAsync(_authService, "DERS", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        string sql = @"
            SELECT d.*, b.BolumAdi, dp.Derslik, dp.Gun, CONVERT(varchar(5), dp.Saat) as Saat
            FROM DERS d
            INNER JOIN BOLUM b ON d.BolumID = b.BolumID
            LEFT JOIN DERS_PROGRAMI dp ON d.ProgramID = dp.ProgramID
            WHERE (@bolumId IS NULL OR d.BolumID = @bolumId)
            ORDER BY d.DersKodu";

        var list = await connection.QueryAsync<Ders>(sql, new { bolumId });
        return Ok(list);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DERS", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var item = await connection.QuerySingleOrDefaultAsync<Ders>(@"
            SELECT d.*, b.BolumAdi, dp.Derslik, dp.Gun, CONVERT(varchar(5), dp.Saat) as Saat
            FROM DERS d
            INNER JOIN BOLUM b ON d.BolumID = b.BolumID
            LEFT JOIN DERS_PROGRAMI dp ON d.ProgramID = dp.ProgramID
            WHERE d.DersID = @id", new { id });

        if (item == null) return NotFound(new { mesaj = "Ders bulunamadı." });
        return Ok(item);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Ders model)
    {
        if (!await CheckPermissionAsync(_authService, "DERS", "Ekleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        if (string.IsNullOrWhiteSpace(model.DersKodu) || string.IsNullOrWhiteSpace(model.DersAdi))
        {
            return BadRequest(new { mesaj = "Ders kodu ve ders adı zorunludur." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var exists = await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM DERS WHERE DersKodu = @code", new { code = model.DersKodu }
        ) > 0;

        if (exists) return BadRequest(new { mesaj = "Bu ders koduyla zaten bir ders bulunmaktadır." });

        var id = await connection.QuerySingleAsync<int>(@"
            INSERT INTO DERS (BolumID, DersKodu, DersAdi, AKTS, Kredi, ProgramID)
            OUTPUT INSERTED.DersID
            VALUES (@BolumID, @DersKodu, @DersAdi, @AKTS, @Kredi, @ProgramID)", model);

        model.DersID = id;
        return CreatedAtAction(nameof(GetById), new { id }, model);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Ders model)
    {
        if (!await CheckPermissionAsync(_authService, "DERS", "Guncelleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        model.DersID = id;

        var conflict = await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM DERS WHERE DersKodu = @code AND DersID <> @id",
            new { code = model.DersKodu, id }
        ) > 0;

        if (conflict) return BadRequest(new { mesaj = "Bu ders kodu başka bir derse aittir." });

        var affected = await connection.ExecuteAsync(@"
            UPDATE DERS 
            SET BolumID = @BolumID,
                DersKodu = @DersKodu,
                DersAdi = @DersAdi,
                AKTS = @AKTS,
                Kredi = @Kredi,
                ProgramID = @ProgramID
            WHERE DersID = @DersID", model);

        if (affected == 0) return NotFound(new { mesaj = "Ders bulunamadı." });
        return Ok(model);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DERS", "Silme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        try
        {
            using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
            var affected = await connection.ExecuteAsync("DELETE FROM DERS WHERE DersID = @id", new { id });
            if (affected == 0) return NotFound(new { mesaj = "Ders bulunamadı." });
            return Ok(new { mesaj = "Ders silindi." });
        }
        catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 547)
        {
            return BadRequest(new { mesaj = "Bu derse ait öğrenci not kayıtları bulunduğu için silinemez. Önce ilişkili ders kayıtlarını silmelisiniz." });
        }
    }
}

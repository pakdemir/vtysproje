using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize]
public class AkademisyenController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;

    public AkademisyenController(IDbConnectionFactory connectionFactory, IAuthService authService)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int? bolumId = null)
    {
        if (!await CheckPermissionAsync(_authService, "AKADEMISYEN", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();
        string sql = @"
            SELECT a.*, b.BolumAdi, f.FakulteAdi
            FROM AKADEMISYEN a
            INNER JOIN BOLUM b ON a.BolumID = b.BolumID
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            WHERE (@bolumId IS NULL OR a.BolumID = @bolumId)
            ORDER BY a.Soyad, a.Ad";

        var list = await connection.QueryAsync<Akademisyen>(sql, new { bolumId });
        return Ok(list);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "AKADEMISYEN", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();
        var item = await connection.QuerySingleOrDefaultAsync<Akademisyen>(@"
            SELECT a.*, b.BolumAdi, f.FakulteAdi
            FROM AKADEMISYEN a
            INNER JOIN BOLUM b ON a.BolumID = b.BolumID
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            WHERE a.AkademisyenID = @id",
            new { id }
        );

        if (item == null) return NotFound(new { mesaj = "Akademisyen bulunamadı." });
        return Ok(item);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Akademisyen model)
    {
        if (!await CheckPermissionAsync(_authService, "AKADEMISYEN", "Ekleme"))
        {
            return StatusCode(403, new { mesaj = "Akademisyen ekleme yetkiniz bulunmamaktadır." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var id = await connection.QuerySingleAsync<int>(@"
            INSERT INTO AKADEMISYEN (BolumID, Ad, Soyad, Unvan, Email)
            OUTPUT INSERTED.AkademisyenID
            VALUES (@BolumID, @Ad, @Soyad, @Unvan, @Email)",
            model
        );

        model.AkademisyenID = id;
        return CreatedAtAction(nameof(GetById), new { id }, model);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Akademisyen model)
    {
        if (!await CheckPermissionAsync(_authService, "AKADEMISYEN", "Guncelleme"))
        {
            return StatusCode(403, new { mesaj = "Akademisyen güncelleme yetkiniz bulunmamaktadır." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        model.AkademisyenID = id;
        var affected = await connection.ExecuteAsync(@"
            UPDATE AKADEMISYEN 
            SET BolumID = @BolumID,
                Ad = @Ad,
                Soyad = @Soyad,
                Unvan = @Unvan,
                Email = @Email
            WHERE AkademisyenID = @AkademisyenID",
            model
        );

        if (affected == 0) return NotFound(new { mesaj = "Akademisyen bulunamadı." });
        return Ok(model);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "AKADEMISYEN", "Silme"))
        {
            return StatusCode(403, new { mesaj = "Akademisyen silme yetkiniz bulunmamaktadır." });
        }

        try
        {
            using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
            var affected = await connection.ExecuteAsync("DELETE FROM AKADEMISYEN WHERE AkademisyenID = @id", new { id });
            if (affected == 0) return NotFound(new { mesaj = "Akademisyen bulunamadı." });
            return Ok(new { mesaj = "Akademisyen kaydı silindi." });
        }
        catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 547)
        {
            return BadRequest(new { mesaj = "Bu akademisyene atanmış dersler veya haftalık ders programı kayıtları bulunduğu için silinemez." });
        }
    }
}

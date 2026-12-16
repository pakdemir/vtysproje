using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize]
public class BolumController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;

    public BolumController(IDbConnectionFactory connectionFactory, IAuthService authService)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int? fakulteId = null)
    {
        if (!await CheckPermissionAsync(_authService, "BOLUM", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        string sql = @"
            SELECT b.*, f.FakulteAdi
            FROM BOLUM b
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            WHERE (@fakulteId IS NULL OR b.FakulteID = @fakulteId)
            ORDER BY b.BolumAdi";

        var list = await connection.QueryAsync<Bolum>(sql, new { fakulteId });
        return Ok(list);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "BOLUM", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var item = await connection.QuerySingleOrDefaultAsync<Bolum>(@"
            SELECT b.*, f.FakulteAdi
            FROM BOLUM b
            INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
            WHERE b.BolumID = @id", new { id });

        if (item == null) return NotFound(new { mesaj = "Bölüm bulunamadı." });
        return Ok(item);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Bolum model)
    {
        if (!await CheckPermissionAsync(_authService, "BOLUM", "Ekleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        if (string.IsNullOrWhiteSpace(model.BolumAdi) || model.FakulteID <= 0)
        {
            return BadRequest(new { mesaj = "Bölüm adı ve bağlı Fakülte zorunludur." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var id = await connection.QuerySingleAsync<int>(@"
            INSERT INTO BOLUM (FakulteID, BolumAdi)
            OUTPUT INSERTED.BolumID
            VALUES (@FakulteID, @BolumAdi)", model);

        model.BolumID = id;
        return CreatedAtAction(nameof(GetById), new { id }, model);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Bolum model)
    {
        if (!await CheckPermissionAsync(_authService, "BOLUM", "Guncelleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        model.BolumID = id;
        var affected = await connection.ExecuteAsync(@"
            UPDATE BOLUM 
            SET FakulteID = @FakulteID,
                BolumAdi = @BolumAdi
            WHERE BolumID = @BolumID", model);

        if (affected == 0) return NotFound(new { mesaj = "Bölüm bulunamadı." });
        return Ok(model);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "BOLUM", "Silme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        try
        {
            using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
            var affected = await connection.ExecuteAsync("DELETE FROM BOLUM WHERE BolumID = @id", new { id });
            if (affected == 0) return NotFound(new { mesaj = "Bölüm bulunamadı." });
            return Ok(new { mesaj = "Bölüm silindi." });
        }
        catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 547)
        {
            return BadRequest(new { mesaj = "Bu bölüme bağlı öğrenci, ders veya akademisyen kayıtları bulunduğu için silinemez." });
        }
    }
}

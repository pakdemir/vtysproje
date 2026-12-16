using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize]
public class FakulteController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;

    public FakulteController(IDbConnectionFactory connectionFactory, IAuthService authService)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        if (!await CheckPermissionAsync(_authService, "FAKULTE", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var list = await connection.QueryAsync<Fakulte>("SELECT * FROM FAKULTE ORDER BY FakulteAdi");
        return Ok(list);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "FAKULTE", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var item = await connection.QuerySingleOrDefaultAsync<Fakulte>("SELECT * FROM FAKULTE WHERE FakulteID = @id", new { id });
        if (item == null) return NotFound(new { mesaj = "Fakülte bulunamadı." });
        return Ok(item);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Fakulte model)
    {
        if (!await CheckPermissionAsync(_authService, "FAKULTE", "Ekleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        if (string.IsNullOrWhiteSpace(model.FakulteAdi)) return BadRequest(new { mesaj = "Fakülte adı zorunludur." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var id = await connection.QuerySingleAsync<int>(@"
            INSERT INTO FAKULTE (FakulteAdi)
            OUTPUT INSERTED.FakulteID
            VALUES (@FakulteAdi)", model);

        model.FakulteID = id;
        return CreatedAtAction(nameof(GetById), new { id }, model);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Fakulte model)
    {
        if (!await CheckPermissionAsync(_authService, "FAKULTE", "Guncelleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        model.FakulteID = id;
        var affected = await connection.ExecuteAsync("UPDATE FAKULTE SET FakulteAdi = @FakulteAdi WHERE FakulteID = @FakulteID", model);
        if (affected == 0) return NotFound(new { mesaj = "Fakülte bulunamadı." });
        return Ok(model);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "FAKULTE", "Silme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        try
        {
            using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
            var childCount = await connection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM BOLUM WHERE FakulteID = @id", new { id });
            if (childCount > 0)
            {
                return BadRequest(new { mesaj = "Bu fakülteye bağlı akademik bölümler bulunduğu için silinemez. Önce bağlı bölümleri kaldırmalısınız." });
            }

            var affected = await connection.ExecuteAsync("DELETE FROM FAKULTE WHERE FakulteID = @id", new { id });
            if (affected == 0) return NotFound(new { mesaj = "Fakülte bulunamadı." });
            return Ok(new { mesaj = "Fakülte silindi." });
        }
        catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 547)
        {
            return BadRequest(new { mesaj = "Bu fakülteye bağlı akademik bölümler bulunduğu için silinemez. Önce bağlı bölümleri kaldırmalısınız." });
        }
    }
}

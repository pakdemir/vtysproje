using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize]
public class DonemController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;

    public DonemController(IDbConnectionFactory connectionFactory, IAuthService authService)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        if (!await CheckPermissionAsync(_authService, "DONEM", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var list = await connection.QueryAsync<Donem>("SELECT * FROM DONEM ORDER BY Aktif DESC, Yil DESC, Yariyil DESC");
        return Ok(list);
    }

    [HttpGet("aktif")]
    public async Task<IActionResult> GetAktif()
    {
        if (!await CheckPermissionAsync(_authService, "DONEM", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var aktif = await connection.QuerySingleOrDefaultAsync<Donem>(@"
            SELECT TOP 1 * FROM DONEM
            ORDER BY
                Aktif DESC,
                CASE WHEN CAST(GETDATE() AS DATE) BETWEEN BaslangicTarihi AND BitisTarihi THEN 1 ELSE 0 END DESC,
                Yil DESC,
                Yariyil DESC");

        if (aktif == null) return NotFound(new { mesaj = "Aktif dönem bulunamadı." });
        return Ok(aktif);
    }

    [HttpPut("{id}/aktif-yap")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> SetAktif(int id)
    {
        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var exists = await connection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM DONEM WHERE DonemID = @id", new { id }) > 0;
        if (!exists) return NotFound(new { mesaj = "Dönem bulunamadı." });

        await connection.ExecuteAsync("UPDATE DONEM SET Aktif = CASE WHEN DonemID = @id THEN 1 ELSE 0 END", new { id });
        var updated = await connection.QuerySingleAsync<Donem>("SELECT * FROM DONEM WHERE DonemID = @id", new { id });
        return Ok(updated);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DONEM", "Okuma")) return Forbid();

        using var connection = _connectionFactory.CreateConnection();
        var item = await connection.QuerySingleOrDefaultAsync<Donem>("SELECT * FROM DONEM WHERE DonemID = @id", new { id });
        if (item == null) return NotFound(new { mesaj = "Dönem bulunamadı." });
        return Ok(item);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Donem model)
    {
        if (!await CheckPermissionAsync(_authService, "DONEM", "Ekleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        if (model.Yariyil < 1 || model.Yariyil > 3)
            return BadRequest(new { mesaj = "Yarıyıl 1 (Güz), 2 (Bahar) veya 3 (Yaz) olmalıdır." });
        if (model.BitisTarihi <= model.BaslangicTarihi)
            return BadRequest(new { mesaj = "Bitiş tarihi başlangıç tarihinden sonra olmalıdır." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        if (model.Aktif)
        {
            await connection.ExecuteAsync("UPDATE DONEM SET Aktif = 0");
        }
        var id = await connection.QuerySingleAsync<int>(@"
            INSERT INTO DONEM (Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif)
            OUTPUT INSERTED.DonemID
            VALUES (@Yil, @Yariyil, @BaslangicTarihi, @BitisTarihi, @Aktif)", model);

        model.DonemID = id;
        return CreatedAtAction(nameof(GetById), new { id }, model);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Donem model)
    {
        if (!await CheckPermissionAsync(_authService, "DONEM", "Guncelleme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        if (model.Yariyil < 1 || model.Yariyil > 3)
            return BadRequest(new { mesaj = "Yarıyıl 1 (Güz), 2 (Bahar) veya 3 (Yaz) olmalıdır." });
        if (model.BitisTarihi <= model.BaslangicTarihi)
            return BadRequest(new { mesaj = "Bitiş tarihi başlangıç tarihinden sonra olmalıdır." });

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        if (model.Aktif)
        {
            await connection.ExecuteAsync("UPDATE DONEM SET Aktif = 0 WHERE DonemID <> @id", new { id });
        }
        model.DonemID = id;
        var affected = await connection.ExecuteAsync(@"
            UPDATE DONEM 
            SET Yil = @Yil,
                Yariyil = @Yariyil,
                BaslangicTarihi = @BaslangicTarihi,
                BitisTarihi = @BitisTarihi,
                Aktif = @Aktif
            WHERE DonemID = @DonemID", model);

        if (affected == 0) return NotFound(new { mesaj = "Dönem bulunamadı." });
        return Ok(model);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!await CheckPermissionAsync(_authService, "DONEM", "Silme")) return StatusCode(403, new { mesaj = "Yetkisiz işlem." });

        try
        {
            using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
            var affected = await connection.ExecuteAsync("DELETE FROM DONEM WHERE DonemID = @id", new { id });
            if (affected == 0) return NotFound(new { mesaj = "Dönem bulunamadı." });
            return Ok(new { mesaj = "Dönem silindi." });
        }
        catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 547)
        {
            return BadRequest(new { mesaj = "Bu akademik döneme ait ders programları veya kayıtlar bulunduğu için silinemez." });
        }
    }
}

using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Route("api/silinen-kayitlar")]
[Authorize]
public class SilinenKayitlarController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IAuthService _authService;

    public SilinenKayitlarController(IDbConnectionFactory connectionFactory, IAuthService authService)
    {
        _connectionFactory = connectionFactory;
        _authService = authService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? tabloAdi = null)
    {
        if (!await CheckPermissionAsync(_authService, "SILINEN_KAYITLAR", "Okuma"))
        {
            return Forbid();
        }

        using var connection = _connectionFactory.CreateConnection();
        string sql = @"
            SELECT * FROM SILINEN_KAYITLAR 
            WHERE (@tabloAdi IS NULL OR TabloAdi = @tabloAdi)
            ORDER BY SilinenID DESC";

        var list = await connection.QueryAsync<SilinenKayit>(sql, new { tabloAdi });
        return Ok(list);
    }
}

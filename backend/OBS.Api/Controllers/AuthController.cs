using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Models;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
public class AuthController : BaseApiController
{
    private readonly IAuthService _authService;
    private readonly ILogger<AuthController> _logger;

    public AuthController(IAuthService authService, ILogger<AuthController> logger)
    {
        _authService = authService;
        _logger = logger;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.KullaniciAdi) || string.IsNullOrWhiteSpace(request.Sifre))
        {
            return BadRequest(new { mesaj = "Kullanıcı adı ve şifre gereklidir." });
        }

        try
        {
            var response = await _authService.LoginAsync(request.KullaniciAdi, request.Sifre);
            return Ok(response);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { mesaj = ex.Message });
        }
        catch (ApplicationException ex)
        {
            return StatusCode(503, new { mesaj = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Giriş işlemi sırasında beklenmeyen hata");
            return StatusCode(500, new { mesaj = "Sunucuya ulaşılamıyor veya sistemsel bir hata oluştu." });
        }
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetMe()
    {
        var user = await _authService.GetCurrentUserAsync(CurrentUserId);
        if (user == null)
        {
            return NotFound(new { mesaj = "Kullanıcı bulunamadı." });
        }

        var yetkiler = await _authService.GetUserPermissionsAsync(CurrentUserId);
        return Ok(new
        {
            kullanici = user,
            yetkiler
        });
    }
}

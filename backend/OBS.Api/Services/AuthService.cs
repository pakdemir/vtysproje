using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Dapper;
using Microsoft.IdentityModel.Tokens;
using OBS.Api.Data;
using OBS.Api.Models;

namespace OBS.Api.Services;

public interface IAuthService
{
    Task<LoginResponse> LoginAsync(string username, string password);
    Task<UserDto?> GetCurrentUserAsync(int userId);
    Task<List<KullaniciYetki>> GetUserPermissionsAsync(int userId);
    Task<bool> HasPermissionAsync(int userId, string role, string tableName, string action);
}

public class AuthService : IAuthService
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AuthService> _logger;

    public AuthService(
        IDbConnectionFactory connectionFactory, 
        IConfiguration configuration,
        ILogger<AuthService> logger)
    {
        _connectionFactory = connectionFactory;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<LoginResponse> LoginAsync(string username, string password)
    {
        using var connection = _connectionFactory.CreateConnection();
        try
        {
            await connection.OpenAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Veritabanı bağlantı hatası");
            throw new ApplicationException("Veritabanı hazır değil veya bağlantı kurulamıyor.");
        }

        var user = await connection.QuerySingleOrDefaultAsync<Kullanici>(
            "SELECT * FROM KULLANICI WHERE KullaniciAdi = @username",
            new { username }
        );

        if (user == null)
        {
            throw new UnauthorizedAccessException("Kullanıcı adı veya şifre hatalı.");
        }

        if (!user.Aktif)
        {
            throw new UnauthorizedAccessException("Bu kullanıcı hesabı devre dışı bırakılmıştır.");
        }

        bool isPasswordValid = false;
        try
        {
            isPasswordValid = BCrypt.Net.BCrypt.Verify(password, user.SifreHash);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Şifre doğrulama hatası");
            throw new UnauthorizedAccessException("Kullanıcı adı veya şifre hatalı.");
        }

        if (!isPasswordValid)
        {
            throw new UnauthorizedAccessException("Kullanıcı adı veya şifre hatalı.");
        }

        // Kullanıcı yetkilerini getir
        var yetkiler = (await connection.QueryAsync<KullaniciYetki>(
            "SELECT * FROM KULLANICI_YETKI WHERE KullaniciID = @userId",
            new { userId = user.KullaniciID }
        )).ToList();

        // JWT token üret
        var token = GenerateJwtToken(user);

        return new LoginResponse
        {
            Token = token,
            Kullanici = new UserDto
            {
                KullaniciID = user.KullaniciID,
                KullaniciAdi = user.KullaniciAdi,
                AdSoyad = user.AdSoyad,
                Rol = user.Rol,
                Aktif = user.Aktif
            },
            Yetkiler = yetkiler
        };
    }

    public async Task<UserDto?> GetCurrentUserAsync(int userId)
    {
        using var connection = _connectionFactory.CreateConnection();
        return await connection.QuerySingleOrDefaultAsync<UserDto>(
            "SELECT KullaniciID, KullaniciAdi, AdSoyad, Rol, Aktif FROM KULLANICI WHERE KullaniciID = @userId",
            new { userId }
        );
    }

    public async Task<List<KullaniciYetki>> GetUserPermissionsAsync(int userId)
    {
        using var connection = _connectionFactory.CreateConnection();
        return (await connection.QueryAsync<KullaniciYetki>(
            "SELECT * FROM KULLANICI_YETKI WHERE KullaniciID = @userId",
            new { userId }
        )).ToList();
    }

    public async Task<bool> HasPermissionAsync(int userId, string role, string tableName, string action)
    {
        // Admin her şeyi yapabilir
        if (string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        using var connection = _connectionFactory.CreateConnection();
        var permission = await connection.QuerySingleOrDefaultAsync<KullaniciYetki>(
            "SELECT * FROM KULLANICI_YETKI WHERE KullaniciID = @userId AND TabloAdi = @tableName",
            new { userId, tableName }
        );

        if (permission == null) return false;

        return action.ToLowerInvariant() switch
        {
            "okuma" or "read" => permission.Okuma,
            "ekleme" or "create" or "insert" => permission.Ekleme,
            "guncelleme" or "update" => permission.Guncelleme,
            "silme" or "delete" => permission.Silme,
            _ => false
        };
    }

    private string GenerateJwtToken(Kullanici user)
    {
        var jwtSettings = _configuration.GetSection("Jwt");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(
            jwtSettings["Key"] ?? "OBS_Guvenli_Gizli_Anahtar_1234567890_OBS_API_2026_Yuksek_Guvenlik"
        ));

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.KullaniciID.ToString()),
            new(ClaimTypes.Name, user.KullaniciAdi),
            new(ClaimTypes.Role, user.Rol)
        };

        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expires = DateTime.UtcNow.AddDays(Convert.ToDouble(jwtSettings["ExpireDays"] ?? "7"));

        var token = new JwtSecurityToken(
            issuer: jwtSettings["Issuer"] ?? "OBS.Api",
            audience: jwtSettings["Audience"] ?? "OBS.Web",
            claims: claims,
            expires: expires,
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

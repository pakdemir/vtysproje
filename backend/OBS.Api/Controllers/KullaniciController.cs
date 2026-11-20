using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;
using OBS.Api.Models;

namespace OBS.Api.Controllers;

[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public class KullaniciController : BaseApiController
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly ILogger<KullaniciController> _logger;

    public KullaniciController(IDbConnectionFactory connectionFactory, ILogger<KullaniciController> logger)
    {
        _connectionFactory = connectionFactory;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        using var connection = _connectionFactory.CreateConnection();
        var users = (await connection.QueryAsync<UserDto>(
            "SELECT KullaniciID, KullaniciAdi, AdSoyad, Rol, Aktif FROM KULLANICI ORDER BY KullaniciID"
        )).ToList();

        // Her kullanıcının yetkilerini getir
        var allPermissions = (await connection.QueryAsync<KullaniciYetki>(
            "SELECT * FROM KULLANICI_YETKI"
        )).GroupBy(x => x.KullaniciID).ToDictionary(g => g.Key, g => g.ToList());

        var result = users.Select(u => new
        {
            u.KullaniciID,
            u.KullaniciAdi,
            u.AdSoyad,
            u.Rol,
            u.Aktif,
            Yetkiler = allPermissions.TryGetValue(u.KullaniciID, out var yetkiler) ? yetkiler : new List<KullaniciYetki>()
        });

        return Ok(result);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        using var connection = _connectionFactory.CreateConnection();
        var user = await connection.QuerySingleOrDefaultAsync<UserDto>(
            "SELECT KullaniciID, KullaniciAdi, AdSoyad, Rol, Aktif FROM KULLANICI WHERE KullaniciID = @id",
            new { id }
        );

        if (user == null) return NotFound(new { mesaj = "Kullanıcı bulunamadı." });

        var yetkiler = (await connection.QueryAsync<KullaniciYetki>(
            "SELECT * FROM KULLANICI_YETKI WHERE KullaniciID = @id",
            new { id }
        )).ToList();

        return Ok(new
        {
            user.KullaniciID,
            user.KullaniciAdi,
            user.AdSoyad,
            user.Rol,
            user.Aktif,
            Yetkiler = yetkiler
        });
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateUserRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.KullaniciAdi) || string.IsNullOrWhiteSpace(request.Sifre))
        {
            return BadRequest(new { mesaj = "Kullanıcı adı ve şifre zorunludur." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);

        var exists = await connection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM KULLANICI WHERE KullaniciAdi = @username",
            new { username = request.KullaniciAdi }
        ) > 0;

        if (exists) return BadRequest(new { mesaj = "Bu kullanıcı adı zaten kullanılıyor." });

        string hash = BCrypt.Net.BCrypt.HashPassword(request.Sifre);
        string? adSoyad = string.IsNullOrWhiteSpace(request.AdSoyad) ? null : request.AdSoyad.Trim();

        var newUserId = await connection.QuerySingleAsync<int>(@"
            INSERT INTO KULLANICI (KullaniciAdi, AdSoyad, SifreHash, Rol, Aktif)
            OUTPUT INSERTED.KullaniciID
            VALUES (@KullaniciAdi, @adSoyad, @hash, @Rol, @Aktif)",
            new { request.KullaniciAdi, adSoyad, hash, request.Rol, request.Aktif }
        );

        // Yetkileri kaydet
        if (request.Yetkiler != null && request.Yetkiler.Count > 0)
        {
            foreach (var y in request.Yetkiler)
            {
                await connection.ExecuteAsync(@"
                    INSERT INTO KULLANICI_YETKI (KullaniciID, TabloAdi, Okuma, Ekleme, Guncelleme, Silme)
                    VALUES (@userId, @TabloAdi, @Okuma, @Ekleme, @Guncelleme, @Silme)",
                    new { userId = newUserId, y.TabloAdi, y.Okuma, y.Ekleme, y.Guncelleme, y.Silme }
                );
            }
        }
        else
        {
            // Standart tablolar için varsayılan yetki kaydı aç
            string[] tables = { "FAKULTE", "BOLUM", "AKADEMISYEN", "OGRENCI", "DERS", "DONEM", "DERS_PROGRAMI", "DERS_KAYIT", "SILINEN_KAYITLAR" };
            bool isNewAdmin = string.Equals(request.Rol, "Admin", StringComparison.OrdinalIgnoreCase);
            foreach (var t in tables)
            {
                await connection.ExecuteAsync(@"
                    INSERT INTO KULLANICI_YETKI (KullaniciID, TabloAdi, Okuma, Ekleme, Guncelleme, Silme)
                    VALUES (@userId, @table, @read, @insert, @update, @delete)",
                    new { userId = newUserId, table = t, read = true, insert = isNewAdmin, update = isNewAdmin, delete = isNewAdmin }
                );
            }
        }

        return CreatedAtAction(nameof(GetById), new { id = newUserId }, new { id = newUserId, request.KullaniciAdi, request.Rol });
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateUserRequest request)
    {
        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);

        var user = await connection.QuerySingleOrDefaultAsync<Kullanici>(
            "SELECT * FROM KULLANICI WHERE KullaniciID = @id", new { id }
        );
        if (user == null) return NotFound(new { mesaj = "Kullanıcı bulunamadı." });

        string? adSoyad = string.IsNullOrWhiteSpace(request.AdSoyad) ? user.AdSoyad : request.AdSoyad.Trim();

        if (!string.IsNullOrWhiteSpace(request.Sifre))
        {
            string hash = BCrypt.Net.BCrypt.HashPassword(request.Sifre);
            await connection.ExecuteAsync(
                "UPDATE KULLANICI SET AdSoyad = @adSoyad, SifreHash = @hash, Rol = @Rol, Aktif = @Aktif WHERE KullaniciID = @id",
                new { adSoyad, hash, request.Rol, request.Aktif, id }
            );
        }
        else
        {
            await connection.ExecuteAsync(
                "UPDATE KULLANICI SET AdSoyad = @adSoyad, Rol = @Rol, Aktif = @Aktif WHERE KullaniciID = @id",
                new { adSoyad, request.Rol, request.Aktif, id }
            );
        }

        if (request.Yetkiler != null)
        {
            await connection.ExecuteAsync("DELETE FROM KULLANICI_YETKI WHERE KullaniciID = @id", new { id });
            foreach (var y in request.Yetkiler)
            {
                await connection.ExecuteAsync(@"
                    INSERT INTO KULLANICI_YETKI (KullaniciID, TabloAdi, Okuma, Ekleme, Guncelleme, Silme)
                    VALUES (@id, @TabloAdi, @Okuma, @Ekleme, @Guncelleme, @Silme)",
                    new { id, y.TabloAdi, y.Okuma, y.Ekleme, y.Guncelleme, y.Silme }
                );
            }
        }

        return Ok(new { mesaj = "Kullanıcı güncellendi." });
    }

    [HttpPut("{id}/toggle-aktif")]
    public async Task<IActionResult> ToggleAktif(int id)
    {
        if (id == CurrentUserId)
        {
            return BadRequest(new { mesaj = "Kendi hesabınızı pasifleştiremezsiniz." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var current = await connection.ExecuteScalarAsync<bool>(
            "SELECT Aktif FROM KULLANICI WHERE KullaniciID = @id", new { id }
        );

        bool newStatus = !current;
        await connection.ExecuteAsync(
            "UPDATE KULLANICI SET Aktif = @status WHERE KullaniciID = @id",
            new { status = newStatus, id }
        );

        return Ok(new { mesaj = $"Kullanıcı durumu {(newStatus ? "Aktif" : "Pasif")} yapıldı.", aktif = newStatus });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (id == CurrentUserId)
        {
            return BadRequest(new { mesaj = "Kendi hesabınızı silemezsiniz." });
        }

        using var connection = await _connectionFactory.CreateOpenConnectionAsync(CurrentUserName);
        var userName = await connection.ExecuteScalarAsync<string>(
            "SELECT KullaniciAdi FROM KULLANICI WHERE KullaniciID = @id", new { id }
        );

        if (string.Equals(userName, "admin", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new { mesaj = "Ana 'admin' hesabı silinemez." });
        }

        await connection.ExecuteAsync("DELETE FROM KULLANICI_YETKI WHERE KullaniciID = @id", new { id });
        await connection.ExecuteAsync("DELETE FROM KULLANICI WHERE KullaniciID = @id", new { id });

        return Ok(new { mesaj = "Kullanıcı başarıyla silindi." });
    }
}

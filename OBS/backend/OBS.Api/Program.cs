using System.Data;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.RateLimiting;
using ClosedXML.Excel;
using Dapper;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Data.SqlClient;
using Microsoft.IdentityModel.Tokens;
using OBS.Api.Academic;
using OBS.Api.Security;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

var builder=WebApplication.CreateBuilder(args);
// Windows Event Log yazma izni olmayan ortamlarda logger'ın startup'ı düşürmesini önle.
builder.Logging.ClearProviders();
builder.Logging.AddConsole();
builder.WebHost.UseUrls("http://localhost:5280");
builder.Services.AddCors(o=>o.AddDefaultPolicy(p=>p.WithOrigins("http://localhost:5273").AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
var key=builder.Configuration["Jwt:Key"]!;
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o=>
{
    o.TokenValidationParameters=new TokenValidationParameters{ValidateIssuer=true,ValidateAudience=true,ValidateLifetime=true,ValidateIssuerSigningKey=true,ValidIssuer=builder.Configuration["Jwt:Issuer"],ValidAudience=builder.Configuration["Jwt:Audience"],IssuerSigningKey=new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key))};
    o.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            if (string.IsNullOrEmpty(context.Token) && context.Request.Cookies.TryGetValue("obs_auth", out var cookieToken))
                context.Token = cookieToken;
            return Task.CompletedTask;
        },
        OnTokenValidated = async context =>
        {
            var uidStr = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            var verStr = context.Principal?.FindFirstValue("token_version");
            if (!int.TryParse(uidStr, out var uid))
            {
                context.Fail("Geçersiz kullanıcı kimliği.");
                return;
            }
            var factory = context.HttpContext.RequestServices.GetRequiredService<SqlConnectionFactory>();
            await using var db = factory.Create();
            var state = await db.QuerySingleOrDefaultAsync<(bool Aktif, int TokenVersion)?>(
                "SELECT Aktif, ISNULL(TokenVersion, 1) AS TokenVersion FROM dbo.KULLANICI WHERE KullaniciID = @uid",
                new { uid });
            if (state is null || !state.Value.Aktif)
            {
                context.Fail("Kullanıcı hesabı pasif veya bulunamadı.");
                return;
            }
            if (int.TryParse(verStr, out var claimVer) && state.Value.TokenVersion != claimVer)
            {
                context.Fail("Oturum sürümü geçersiz kılındı. Lütfen yeniden giriş yapın.");
            }
        }
    };
});
builder.Services.AddAuthorization(o =>
{
    o.AddPolicy("AdminOnly", p => p.RequireRole("Admin"));
    o.AddPolicy("StaffOrAdmin", p => p.RequireRole("Admin", "Staff", "Kullanici"));
    o.AddPolicy("StudentOnly", p => p.RequireRole("Student"));
});
var adminPermitLimit = builder.Configuration.GetValue("RateLimiting:AdminPermitLimit", 20);
var adminWindowSeconds = builder.Configuration.GetValue("RateLimiting:AdminWindowSeconds", 60);
var loginPermitLimit = builder.Configuration.GetValue("RateLimiting:LoginPermitLimit", 30);
var loginWindowSeconds = builder.Configuration.GetValue("RateLimiting:LoginWindowSeconds", 60);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            context.HttpContext.Response.Headers.RetryAfter = ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString();
        context.HttpContext.Response.ContentType = "application/json; charset=utf-8";
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { code = AuthErrorCodes.RateLimited, hata = "Çok fazla istek gönderildi. Lütfen kısa bir süre sonra tekrar deneyin." },
            cancellationToken);
    };
    options.AddPolicy("AdminApiPolicy", httpContext =>
    {
        var partitionKey = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? httpContext.Connection.RemoteIpAddress?.ToString()
            ?? "anonymous";
        return RateLimitPartition.GetFixedWindowLimiter(partitionKey, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = Math.Max(1, adminPermitLimit),
            Window = TimeSpan.FromSeconds(Math.Max(1, adminWindowSeconds)),
            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
            QueueLimit = 0,
            AutoReplenishment = true
        });
    });
    options.AddPolicy("AuthLoginPolicy", httpContext =>
    {
        var partitionKey = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(partitionKey, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = Math.Max(1, loginPermitLimit),
            Window = TimeSpan.FromSeconds(Math.Max(1, loginWindowSeconds)),
            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
            QueueLimit = 0,
            AutoReplenishment = true
        });
    });
});
builder.Services.AddSingleton(_ => new SqlConnectionFactory(builder.Configuration.GetConnectionString("OBSDB")!));
builder.Services.AddScoped<IAuthUserRepository, SqlAuthUserRepository>();
builder.Services.AddScoped<IStudentPasswordRepository, SqlStudentPasswordRepository>();
builder.Services.AddScoped<IAuditLogWriter, SqlAuditLogWriter>();
builder.Services.AddScoped<AuthenticationService>();
builder.Services.AddScoped<AdminStudentPasswordService>();
builder.Services.AddScoped<IGanoRepository, SqlGanoRepository>();
builder.Services.AddScoped<GanoCalculationService>();
var app=builder.Build();
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var feature = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>();
    if (feature?.Error is { } exception)
        app.Logger.LogError(exception, "İşlenmeyen API hatası. İstek: {Path}", context.Request.Path);
    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    context.Response.ContentType = "application/json; charset=utf-8";
    await context.Response.WriteAsJsonAsync(new { hata = "Sunucu hatası oluştu.", izlemeKodu = context.TraceIdentifier });
}));
app.UseCors(); app.UseAuthentication(); app.UseAuthorization(); app.UseRateLimiter();
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", service = "OBS.Api" }));
app.MapGet("/api/health/database", async () =>
{
    try
    {
        var configured = new SqlConnectionStringBuilder(builder.Configuration.GetConnectionString("OBSDB"));
        configured.InitialCatalog = "master";
        await using var connection = new SqlConnection(configured.ConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT DB_ID(N'OBSDB')";
        var result = await command.ExecuteScalarAsync();
        var exists = result is not null and not DBNull;
        var tables = 0;
        if (exists)
        {
            await using var tableCommand = connection.CreateCommand();
            tableCommand.CommandText = "SELECT COUNT(*) FROM OBSDB.sys.tables WHERE is_ms_shipped=0";
            tables = Convert.ToInt32(await tableCommand.ExecuteScalarAsync());
        }
        return Results.Ok(new { sqlServerErisilebilir = true, veritabaniVar = exists, tabloSayisi = tables });
    }
    catch (Exception exception)
    {
        app.Logger.LogError(exception, "Veritabanı sağlık denetimi başarısız.");
        // Sunucuya hiç ulaşılamadıysa veritabanının varlığı bilinemez; false olarak raporlanmamalı.
        return Results.Json(new { sqlServerErisilebilir = false, veritabaniVar = (bool?)null }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }
});
SqlConnection Db()=>new(builder.Configuration.GetConnectionString("OBSDB"));
async Task<UserAccount?> FindUserByUsername(SqlConnection db, string normalizedUsername)
{
    if (string.IsNullOrEmpty(normalizedUsername)) return null;
    return await db.QueryFirstOrDefaultAsync<UserAccount>(@"
        SELECT TOP 1 KullaniciID, KullaniciAdi, SifreHash, Rol, Aktif, CONVERT(bit, ISNULL(MustChangePassword, 0)) AS MustChangePassword, OgrenciID, ISNULL(TokenVersion, 1) AS TokenVersion
        FROM dbo.KULLANICI
        WHERE LTRIM(RTRIM(KullaniciAdi)) COLLATE Turkish_CI_AS = @username
           OR LTRIM(RTRIM(KullaniciAdi)) COLLATE Latin1_General_CI_AS = @username
        ORDER BY CASE WHEN KullaniciAdi = @username THEN 0 ELSE 1 END, KullaniciID",
        new { username = normalizedUsername });
}
async Task EnsureAccount(string username, string password, string role)
{
    var normalizedUsername = PasswordService.NormalizeUsername(username);
    var normalizedPassword = PasswordService.NormalizePassword(password);
    using var db = Db();
    var user = await FindUserByUsername(db, normalizedUsername);
    var passwordMatches = user is not null && PasswordService.VerifyPassword(normalizedPassword, user.SifreHash);

    if (user is null)
    {
        await db.ExecuteAsync("INSERT dbo.KULLANICI(KullaniciAdi,SifreHash,Rol,Aktif) VALUES(@username,@hash,@role,1)",
            new { username = normalizedUsername, hash = PasswordService.HashPassword(normalizedPassword), role });
    }
    else if (!passwordMatches || !string.Equals(user.Rol, role, StringComparison.Ordinal) || !user.Aktif || (user.SifreHash?.Length ?? 0) == 64)
    {
        await db.ExecuteAsync("UPDATE dbo.KULLANICI SET SifreHash=@hash,Rol=@role,Aktif=1 WHERE KullaniciID=@id",
            new { id = user.KullaniciID, hash = PasswordService.HashPassword(normalizedPassword), role });
    }
}

try
{
    using var metaDb = Db();
    var roleConstraint = await metaDb.ExecuteScalarAsync<string?>(
        "SELECT definition FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'dbo.KULLANICI') AND name = N'CK_KULLANICI_Rol'") ?? string.Empty;
    var staffRole = roleConstraint.Contains("'Staff'", StringComparison.OrdinalIgnoreCase) ? "Staff" : "Kullanici";

    await EnsureAccount("admin", "Admin123!", "Admin");
    await EnsureAccount("kullanici", "Admin123!", staffRole);
    using var rightsDb = Db();
    await rightsDb.ExecuteAsync("MERGE dbo.KULLANICI_YETKI AS t USING (SELECT k.KullaniciID,v.TabloAdi FROM dbo.KULLANICI k CROSS JOIN (VALUES(N'OGRENCI'),(N'AKADEMISYEN'),(N'FAKULTE'),(N'BOLUM'),(N'DERS'),(N'DONEM'),(N'DERS_PROGRAMI'),(N'DERS_KAYIT')) v(TabloAdi) WHERE k.KullaniciAdi=N'kullanici') s ON t.KullaniciID=s.KullaniciID AND t.TabloAdi=s.TabloAdi WHEN NOT MATCHED THEN INSERT(KullaniciID,TabloAdi,Okuma,Ekleme,Guncelleme,Silme) VALUES(s.KullaniciID,s.TabloAdi,1,1,0,0);");
}
catch (Exception ex)
{
    app.Logger.LogError(ex, "Örnek kullanıcılar hazırlanamadı. SQL Server bağlantısını ve OBSDB şemasını kontrol edin.");
}
async Task<IResult> HandleLogin(Login req, HttpContext httpCtx, AuthenticationService authService)
{
    var outcome = await authService.AuthenticateAsync(req.KullaniciAdi, req.Sifre);
    if (!outcome.Succeeded || outcome.User is null)
    {
        return Results.Json(
            new { code = outcome.ErrorCode ?? AuthErrorCodes.AuthFailed, hata = outcome.ErrorMessage ?? "Kimlik doğrulama başarısız." },
            statusCode: StatusCodes.Status401Unauthorized);
    }

    var u = outcome.User;
    using var db = Db();
    var claimList = new List<Claim>
    {
        new(ClaimTypes.NameIdentifier, u.KullaniciID.ToString()),
        new(ClaimTypes.Name, u.KullaniciAdi),
        new(ClaimTypes.Role, u.Rol),
        new("token_version", u.TokenVersion.ToString())
    };
    if (u.OgrenciID.HasValue)
        claimList.Add(new Claim("ogrenci_id", u.OgrenciID.Value.ToString()));
    var token = new JwtSecurityToken(builder.Configuration["Jwt:Issuer"], builder.Configuration["Jwt:Audience"], claimList, expires: DateTime.UtcNow.AddHours(8), signingCredentials: new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)), SecurityAlgorithms.HmacSha256));
    var tokenString = new JwtSecurityTokenHandler().WriteToken(token);
    httpCtx.Response.Cookies.Append("obs_auth", tokenString, new CookieOptions
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Lax,
        Secure = httpCtx.Request.IsHttps,
        Path = "/",
        Expires = DateTimeOffset.UtcNow.AddHours(8)
    });
    var rights = await db.QueryAsync("SELECT TabloAdi,Okuma,Ekleme,Guncelleme,Silme FROM dbo.KULLANICI_YETKI WHERE KullaniciID=@id", new { id = u.KullaniciID });
    return Results.Ok(new { token = tokenString, kullanici = u.KullaniciAdi, rol = u.Rol, mustChangePassword = u.MustChangePassword, yetkiler = rights });
}
app.MapPost("/api/auth/login", HandleLogin).RequireRateLimiting("AuthLoginPolicy");
async Task<bool> Allowed(HttpContext ctx,string table,string action){if(ctx.User.IsInRole("Admin"))return true;if(!int.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier),out var uid))return false;using var d=Db();return await d.ExecuteScalarAsync<bool>($"SELECT CONVERT(bit,ISNULL((SELECT {action} FROM dbo.KULLANICI_YETKI WHERE KullaniciID=@uid AND TabloAdi=@table),0))",new{uid,table});}
app.MapPost("/api/auth/giris", HandleLogin).RequireRateLimiting("AuthLoginPolicy");
app.MapPost("/api/auth/logout", (HttpContext httpCtx) =>
{
    httpCtx.Response.Cookies.Delete("obs_auth", new CookieOptions
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Lax,
        Secure = httpCtx.Request.IsHttps,
        Path = "/"
    });
    return Results.Ok(new { mesaj = "Oturum kapatıldı." });
});
app.MapGet("/api/auth/me", async (HttpContext ctx) =>
{
    if (!int.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid))
        return Results.Unauthorized();
    using var db = Db();
    var u = await db.QuerySingleOrDefaultAsync<UserAccount>(
        "SELECT KullaniciID, KullaniciAdi, SifreHash, Rol, Aktif, CONVERT(bit, ISNULL(MustChangePassword, 0)) AS MustChangePassword, OgrenciID, ISNULL(TokenVersion, 1) AS TokenVersion FROM dbo.KULLANICI WHERE KullaniciID=@uid",
        new { uid });
    if (u is null || !u.Aktif)
        return Results.Unauthorized();
    var rights = await db.QueryAsync("SELECT TabloAdi,Okuma,Ekleme,Guncelleme,Silme FROM dbo.KULLANICI_YETKI WHERE KullaniciID=@id", new { id = u.KullaniciID });
    return Results.Ok(new { kullanici = u.KullaniciAdi, rol = u.Rol, mustChangePassword = u.MustChangePassword, yetkiler = rights });
}).RequireAuthorization();
app.MapPost("/api/auth/sifre-degistir", async (ChangePasswordReq req, HttpContext ctx) =>
{
    if (!int.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid))
        return Results.Unauthorized();
    var current = PasswordService.NormalizePassword(req.MevcutSifre);
    var next = PasswordService.NormalizePassword(req.YeniSifre);
    if (string.IsNullOrEmpty(current))
        return Results.BadRequest(new { hata = "Mevcut parola zorunludur." });
    var policy = PasswordService.ValidateNewPassword(next);
    if (!policy.IsValid)
        return Results.BadRequest(new { hata = policy.ErrorMessage });
    if (string.Equals(current, next, StringComparison.Ordinal))
        return Results.BadRequest(new { hata = "Yeni parola mevcut paroladan farklı olmalıdır." });

    using var db = Db();
    var u = await db.QuerySingleOrDefaultAsync<UserAccount>(
        "SELECT KullaniciID, KullaniciAdi, SifreHash, Rol, Aktif, CONVERT(bit, ISNULL(MustChangePassword, 0)) AS MustChangePassword, OgrenciID, ISNULL(TokenVersion, 1) AS TokenVersion FROM dbo.KULLANICI WHERE KullaniciID=@uid",
        new { uid });
    if (u is null || !u.Aktif || !PasswordService.VerifyPassword(current, u.SifreHash))
        return Results.Unauthorized();

    await db.ExecuteAsync(
        "UPDATE dbo.KULLANICI SET SifreHash=@hash, MustChangePassword=0, TokenVersion=ISNULL(TokenVersion,0)+1 WHERE KullaniciID=@uid",
        new { uid, hash = PasswordService.HashPassword(next) });
    var updatedVer = await db.ExecuteScalarAsync<int>("SELECT ISNULL(TokenVersion, 1) FROM dbo.KULLANICI WHERE KullaniciID=@uid", new { uid });
    var refreshedClaims = new List<Claim>
    {
        new(ClaimTypes.NameIdentifier, u.KullaniciID.ToString()),
        new(ClaimTypes.Name, u.KullaniciAdi),
        new(ClaimTypes.Role, u.Rol),
        new("token_version", updatedVer.ToString())
    };
    if (u.OgrenciID.HasValue)
        refreshedClaims.Add(new Claim("ogrenci_id", u.OgrenciID.Value.ToString()));
    var refreshedToken = new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
        builder.Configuration["Jwt:Issuer"],
        builder.Configuration["Jwt:Audience"],
        refreshedClaims,
        expires: DateTime.UtcNow.AddHours(8),
        signingCredentials: new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)), SecurityAlgorithms.HmacSha256)));
    ctx.Response.Cookies.Append("obs_auth", refreshedToken, new CookieOptions
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Lax,
        Secure = ctx.Request.IsHttps,
        Path = "/",
        Expires = DateTimeOffset.UtcNow.AddHours(8)
    });
    app.Logger.LogInformation("Parola güncellendi. KullaniciID={UserId}, KullaniciAdi='{Username}'", u.KullaniciID, u.KullaniciAdi);
    return Results.Ok(new { mesaj = "Parolanız başarıyla güncellendi.", mustChangePassword = false, token = refreshedToken });
}).RequireAuthorization();

// Öğrenciye özel (/api/me/*) uçları — OgrenciID yalnızca JWT claim'inden okunur.
bool TryGetStudentScope(HttpContext ctx, out int ogrenciId)
{
    ogrenciId = 0;
    var claim = ctx.User.FindFirstValue("ogrenci_id");
    if (!int.TryParse(claim, out ogrenciId) || ogrenciId <= 0)
        return false;
    foreach (var keyName in new[] { "ogrenciId", "studentId", "id" })
    {
        if (ctx.Request.Query.TryGetValue(keyName, out var qVal) && !string.IsNullOrWhiteSpace(qVal))
        {
            if (!int.TryParse(qVal.ToString(), out var parsed) || parsed != ogrenciId)
                return false;
        }
    }
    return true;
}

app.MapGet("/api/me/ozet", async (HttpContext ctx, GanoCalculationService ganoService) =>
{
    if (!TryGetStudentScope(ctx, out var oid)) return Results.Forbid();
    using var d = Db();
    var profil = await d.QuerySingleOrDefaultAsync(@"
        SELECT o.OgrenciID, o.OgrenciNo, o.Ad, o.Soyad, o.Sinif, o.Sube, o.Email, o.Telefon,
               b.BolumAdi, f.FakulteAdi
        FROM dbo.OGRENCI o
        LEFT JOIN dbo.BOLUM b ON b.BolumID = o.BolumID
        LEFT JOIN dbo.FAKULTE f ON f.FakulteID = b.FakulteID
        WHERE o.OgrenciID = @oid", new { oid });
    if (profil is null) return Results.NotFound();
    var aktifDonem = await d.QueryFirstOrDefaultAsync(@"
        SELECT TOP 1 DonemID, AkademikYil, Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif
        FROM dbo.DONEM
        ORDER BY Aktif DESC, Yil DESC, Yariyil DESC");
    var transcript = await ganoService.GetStudentTranscriptAsync(oid);
    var gano = transcript?.Gano;
    var aktifDonemDersSayisi = gano?.AktifDonemDersSayisi ?? 0;
    var toplamDersSayisi = gano?.ToplamDersSayisi ?? 0;
    var dersSayisi = aktifDonemDersSayisi > 0 ? aktifDonemDersSayisi : toplamDersSayisi;
    return Results.Ok(new
    {
        profil,
        aktifDonem,
        dersSayisi,
        aktifDonemDersSayisi,
        toplamDersSayisi,
        kesinlesmisNotSayisi = gano?.NotlandirilmisDersSayisi ?? 0,
        bekleyenNotSayisi = gano?.NotuGirilmemisDersSayisi ?? 0,
        gano,
        duyuruDestegi = false
    });
}).RequireAuthorization("StudentOnly");

app.MapGet("/api/me/profil", async (HttpContext ctx) =>
{
    if (!TryGetStudentScope(ctx, out var oid)) return Results.Forbid();
    using var d = Db();
    var profil = await d.QuerySingleOrDefaultAsync(@"
        SELECT o.OgrenciNo, o.Ad, o.Soyad, o.Sinif, o.Sube, o.Email, o.Telefon, o.KayitTarihi,
               b.BolumAdi, f.FakulteAdi
        FROM dbo.OGRENCI o
        LEFT JOIN dbo.BOLUM b ON b.BolumID = o.BolumID
        LEFT JOIN dbo.FAKULTE f ON f.FakulteID = b.FakulteID
        WHERE o.OgrenciID = @oid", new { oid });
    return profil is null ? Results.NotFound() : Results.Ok(profil);
}).RequireAuthorization("StudentOnly");

app.MapPut("/api/me/profil", async (StudentProfileUpdate req, HttpContext ctx) =>
{
    if (!TryGetStudentScope(ctx, out var oid)) return Results.Forbid();
    var email = (req.Email ?? string.Empty).Trim();
    var telefon = string.IsNullOrWhiteSpace(req.Telefon) ? null : req.Telefon.Trim();
    if (!string.IsNullOrEmpty(email) && !email.Contains('@'))
        return Results.BadRequest(new { hata = "Geçerli bir e-posta adresi giriniz." });
    if (email.Length > 160 || (telefon?.Length ?? 0) > 25)
        return Results.BadRequest(new { hata = "E-posta veya telefon uzunluk sınırını aşıyor." });

    using var d = Db();
    if (!string.IsNullOrEmpty(email))
    {
        var exists = await d.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.OGRENCI WHERE Email = @email AND OgrenciID <> @oid",
            new { email, oid });
        if (exists > 0)
            return Results.Conflict(new { hata = "Bu e-posta adresi başka bir kayıtta kullanılıyor." });
    }
    await d.ExecuteAsync(
        "UPDATE dbo.OGRENCI SET Email = @email, Telefon = @telefon WHERE OgrenciID = @oid",
        new { email, telefon, oid });
    return Results.Ok(new { mesaj = "İletişim bilgileriniz güncellendi.", email, telefon });
}).RequireAuthorization("StudentOnly");

app.MapGet("/api/me/ders-programi", async (int? donemId, HttpContext ctx) =>
{
    if (!TryGetStudentScope(ctx, out var oid)) return Results.Forbid();
    using var d = Db();
    var donemler = (await d.QueryAsync("SELECT DonemID, AkademikYil, Yil, Yariyil, Aktif FROM dbo.DONEM ORDER BY Aktif DESC, Yil DESC, Yariyil DESC")).ToList();
    int? aktifDonemId = donemId;
    if (!aktifDonemId.HasValue && donemler.Count > 0)
        aktifDonemId = (int)donemler[0].DonemID;

    var program = await d.QueryAsync(@"
        SELECT d.DersKodu, d.DersAdi, d.Kredi, d.AKTS, dp.Gun, dp.Saat, dp.BitisSaati, dp.Derslik,
               CONCAT(a.Unvan, N' ', a.Ad, N' ', a.Soyad) AS Akademisyen,
               dm.DonemID, dm.AkademikYil, dm.Yil, dm.Yariyil
        FROM dbo.DERS_KAYIT dk
        JOIN dbo.DERS d ON d.DersID = dk.DersID
        JOIN dbo.DERS_PROGRAMI dp ON dp.DersID = d.DersID AND (dk.DonemID IS NULL OR dk.DonemID = dp.DonemID)
        JOIN dbo.DONEM dm ON dm.DonemID = dp.DonemID
        JOIN dbo.AKADEMISYEN a ON a.AkademisyenID = dp.AkademisyenID
        WHERE dk.OgrenciID = @oid AND (@did IS NULL OR dp.DonemID = @did)
        ORDER BY CASE dp.Gun
            WHEN N'Pazartesi' THEN 1 WHEN N'Salı' THEN 2 WHEN N'Çarşamba' THEN 3
            WHEN N'Perşembe' THEN 4 WHEN N'Cuma' THEN 5 ELSE 6 END, dp.Saat",
        new { oid, did = aktifDonemId });
    return Results.Ok(new { aktifDonemId, donemler, program });
}).RequireAuthorization("StudentOnly");

app.MapGet("/api/me/notlar", async (HttpContext ctx, GanoCalculationService ganoService) =>
{
    if (!TryGetStudentScope(ctx, out var oid)) return Results.Forbid();
    var transcript = await ganoService.GetStudentTranscriptAsync(oid);
    if (transcript is null) return Results.NotFound();
    return Results.Ok(new { dersler = transcript.Dersler, donemler = transcript.Donemler, gano = transcript.Gano });
}).RequireAuthorization("StudentOnly");

app.MapGet("/api/me/transkript", async (HttpContext ctx, GanoCalculationService ganoService) =>
{
    if (!TryGetStudentScope(ctx, out var oid)) return Results.Forbid();
    var transcript = await ganoService.GetStudentTranscriptAsync(oid);
    if (transcript is null) return Results.NotFound();
    return Results.Ok(new { dersler = transcript.Dersler, donemler = transcript.Donemler, gano = transcript.Gano });
}).RequireAuthorization("StudentOnly");

static AdminActor BuildAdminActor(HttpContext ctx)
{
    int? userId = int.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier), out var parsed) ? parsed : null;
    var username = ctx.User.FindFirstValue(ClaimTypes.Name) ?? "unknown";
    var role = ctx.User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
    return new AdminActor(userId, username, role);
}

static AuditRequestContext BuildAuditContext(HttpContext ctx) =>
    new(ctx.Request.Path.Value ?? string.Empty, ctx.Request.Method, ctx.Connection.RemoteIpAddress?.ToString());

static IResult ToAdminPasswordResult(AdminPasswordOperationOutcome outcome)
{
    if (!outcome.Succeeded)
        return Results.Json(new { hata = outcome.ErrorMessage ?? "İşlem tamamlanamadı." }, statusCode: outcome.StatusCode);

    return Results.Ok(new
    {
        mesaj = outcome.Message,
        ogrenciId = outcome.OgrenciID,
        ogrenciNo = outcome.OgrenciNo,
        mustChangePassword = outcome.MustChangePassword,
        sifreTanimli = outcome.SifreTanimli
    });
}

// Yönetici öğrenci şifre güncelleme ve sıfırlama uçları (yalnızca Admin + rate limit + audit log)
app.MapPut("/api/admin/ogrenciler/{ogrenciId:int}/sifre", async (
    int ogrenciId,
    AdminUpdateStudentPasswordReq req,
    HttpContext ctx,
    AdminStudentPasswordService passwordService) =>
{
    var outcome = await passwordService.UpdateStudentPasswordAsync(
        BuildAdminActor(ctx),
        ogrenciId,
        req.YeniSifre,
        req.YeniSifreTekrar,
        req.MustChangePassword,
        BuildAuditContext(ctx));
    return ToAdminPasswordResult(outcome);
}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");

app.MapDelete("/api/admin/ogrenciler/{ogrenciId:int}/sifre", async (
    int ogrenciId,
    HttpContext ctx,
    AdminStudentPasswordService passwordService) =>
{
    var outcome = await passwordService.ResetStudentPasswordAsync(
        BuildAdminActor(ctx),
        ogrenciId,
        BuildAuditContext(ctx));
    return ToAdminPasswordResult(outcome);
}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");

app.MapPost("/api/admin/ogrenciler/{ogrenciId:int}/sifre-sifirla", async (
    int ogrenciId,
    HttpContext ctx,
    AdminStudentPasswordService passwordService) =>
{
    var outcome = await passwordService.ResetStudentPasswordAsync(
        BuildAdminActor(ctx),
        ogrenciId,
        BuildAuditContext(ctx));
    return ToAdminPasswordResult(outcome);
}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");

// Yönetici/Personel alan korumaları (öğrenci token'ı 403 alır)
app.Map("/api/admin/{**rest}", () => Results.NotFound()).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.Map("/api/staff/{**rest}", () => Results.NotFound()).RequireAuthorization("StaffOrAdmin");

app.MapGet("/api/meta", async () =>
{
    using var d = Db();
    var bolumler = await d.QueryAsync("SELECT * FROM dbo.BOLUM");
    var donemler = (await d.QueryAsync("SELECT DonemID, AkademikYil, Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif FROM dbo.DONEM ORDER BY Aktif DESC, Yil DESC, Yariyil DESC")).ToList();
    var aktifDonem = donemler.FirstOrDefault(x => (bool?)x.Aktif == true) ?? donemler.FirstOrDefault();
    return Results.Ok(new { bolumler, donemler, aktifDonem });
}).RequireAuthorization("StaffOrAdmin");
// Rapor sorguları Personel ve Yönetici (StaffOrAdmin) erişimine açıktır.
app.MapGet("/api/rapor/ogrenciler", async (string? ad, string? soyad) =>
{
    using var d = Db();
    var p = new DynamicParameters(); p.Add("Ad", ad); p.Add("Soyad", soyad);
    var rows = await d.QueryAsync("dbo.sp_OgrenciAraAdSoyad", p, commandType: CommandType.StoredProcedure);
    return Results.Ok(rows);
}).RequireAuthorization("StaffOrAdmin");
app.MapGet("/api/rapor/transkript/{ogrenciNo}", async (string ogrenciNo, GanoCalculationService ganoService) =>
{
    var trimmed = (ogrenciNo ?? string.Empty).Trim();
    if (string.IsNullOrEmpty(trimmed))
        return Results.BadRequest(new { hata = "Öğrenci numarası giriniz." });
    var transcript = await ganoService.GetStudentTranscriptByNumberAsync(trimmed);
    if (transcript is null)
        return Results.NotFound(new { hata = "Bu numarada öğrenci bulunamadı." });
    return Results.Ok(new { dersler = transcript.Dersler, donemler = transcript.Donemler, gano = transcript.Gano });
}).RequireAuthorization("StaffOrAdmin");
static string EscapeCsvCell(object? val)
{
    var s = val?.ToString() ?? string.Empty;
    if (s.Contains('"') || s.Contains(',') || s.Contains(';') || s.Contains('\n') || s.Contains('\r'))
        return $"\"{s.Replace("\"", "\"\"")}\"";
    return s;
}
static byte[] BuildCsvBytes(IReadOnlyList<Dictionary<string, object?>> rows)
{
    var sb = new StringBuilder();
    if (rows.Count > 0)
    {
        var cols = rows[0].Keys.ToList();
        sb.AppendLine(string.Join(";", cols.Select(EscapeCsvCell)));
        foreach (var row in rows)
            sb.AppendLine(string.Join(";", cols.Select(c => EscapeCsvCell(row.GetValueOrDefault(c)))));
    }
    var bom = Encoding.UTF8.GetPreamble();
    var body = Encoding.UTF8.GetBytes(sb.ToString());
    var output = new byte[bom.Length + body.Length];
    Buffer.BlockCopy(bom, 0, output, 0, bom.Length);
    Buffer.BlockCopy(body, 0, output, bom.Length, body.Length);
    return output;
}
app.MapGet("/api/rapor/ders-kayit", async (int? donemId, int? bolumId) => { using var d = Db(); return Results.Ok(await d.QueryAsync("dbo.sp_DersKayitRapor", new { DonemID = donemId, BolumID = bolumId }, commandType: CommandType.StoredProcedure)); }).RequireAuthorization("StaffOrAdmin");
app.MapGet("/api/rapor/bolum", async () => { using var d = Db(); return Results.Ok(await d.QueryAsync("dbo.sp_BolumIstatistik", commandType: CommandType.StoredProcedure)); }).RequireAuthorization("StaffOrAdmin");
app.MapGet("/api/rapor/ders-basari", async () => { using var d = Db(); return Results.Ok(await d.QueryAsync("dbo.sp_DersBasari", commandType: CommandType.StoredProcedure)); }).RequireAuthorization("StaffOrAdmin");
app.MapGet("/api/rapor/akademisyen-programi", async (int? donemId) => { using var d = Db(); return Results.Ok(await d.QueryAsync("dbo.sp_AkademisyenProgram", new { DonemID = donemId }, commandType: CommandType.StoredProcedure)); }).RequireAuthorization("StaffOrAdmin");
// Ekrandaki rapor satırları POST gövdesiyle PDF, XLSX veya CSV olarak export edilir.
app.MapPost("/api/export/{format}", (string format, List<Dictionary<string, object?>> rows) =>
{
    var fmt = (format ?? string.Empty).Trim().ToLowerInvariant();
    if (fmt == "csv")
        return Results.File(BuildCsvBytes(rows), "text/csv; charset=utf-8", "rapor.csv");
    if (fmt == "xlsx")
    {
        using var wb = new XLWorkbook();
        var ws = wb.AddWorksheet("Rapor");
        if (rows.Count > 0)
        {
            var cols = rows[0].Keys.ToList();
            for (var c = 0; c < cols.Count; c++) ws.Cell(1, c + 1).Value = cols[c];
            for (var r = 0; r < rows.Count; r++) for (var c = 0; c < cols.Count; c++) ws.Cell(r + 2, c + 1).Value = rows[r].GetValueOrDefault(cols[c])?.ToString();
            ws.Columns().AdjustToContents();
        }
        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        return Results.File(ms.ToArray(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "rapor.xlsx");
    }
    if (fmt == "pdf")
    {
        QuestPDF.Settings.License = LicenseType.Community;
        var pdf = Document.Create(container => container.Page(page =>
        {
            page.Size(PageSizes.A4.Landscape());
            page.Margin(24);
            page.Content().Column(col =>
            {
                if (rows.Count > 0)
                {
                    var cols = rows[0].Keys.ToList();
                    col.Item().Row(r => { foreach (var c in cols) r.RelativeItem().Text(c).SemiBold(); });
                    foreach (var row in rows) col.Item().Row(r => { foreach (var c in cols) r.RelativeItem().Text(row.GetValueOrDefault(c)?.ToString() ?? ""); });
                }
                else col.Item().Text("Rapor verisi bulunamadı.");
            });
        })).GeneratePdf();
        return Results.File(pdf, "application/pdf", "rapor.pdf");
    }
    return Results.BadRequest(new { hata = "Desteklenen dışa aktarma biçimleri: pdf, xlsx, csv." });
}).RequireAuthorization("StaffOrAdmin");
app.MapGet("/api/kullanicilar",async()=>{using var d=Db();return Results.Ok(await d.QueryAsync("SELECT KullaniciID,KullaniciAdi,Rol,Aktif FROM dbo.KULLANICI"));}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapPost("/api/kullanicilar",async(LoginCreate req)=>{if(string.IsNullOrWhiteSpace(req.KullaniciAdi)||string.IsNullOrWhiteSpace(req.Sifre)||req.Rol is not("Admin" or "Staff" or "Student"))return Results.BadRequest(new{hata="Kullanıcı adı, parola ve geçerli rol (Admin, Staff, Student) girin."});using var d=Db();var insertSql=req.Rol=="Student"?"INSERT dbo.KULLANICI(KullaniciAdi,SifreHash,Rol,MustChangePassword) VALUES(@k,@h,@r,1); SELECT CAST(SCOPE_IDENTITY() AS int)":"INSERT dbo.KULLANICI(KullaniciAdi,SifreHash,Rol) VALUES(@k,@h,@r); SELECT CAST(SCOPE_IDENTITY() AS int)";var id=await d.ExecuteScalarAsync<int>(insertSql,new{k=req.KullaniciAdi.Trim(),h=PasswordService.HashPassword(req.Sifre),r=req.Rol});return Results.Ok(new{KullaniciID=id});}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapPatch("/api/kullanicilar/{id:int}/aktif",async(int id)=>{using var d=Db();await d.ExecuteAsync("UPDATE dbo.KULLANICI SET Aktif=1-Aktif WHERE KullaniciID=@id",new{id});return Results.Ok();}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapDelete("/api/kullanicilar/{id:int}",async(int id)=>{using var d=Db();await d.ExecuteAsync("DELETE dbo.KULLANICI WHERE KullaniciID=@id",new{id});return Results.Ok();}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapGet("/api/kullanicilar/{id:int}/yetkiler",async(int id)=>{using var d=Db();return Results.Ok(await d.QueryAsync("SELECT TabloAdi,Okuma,Ekleme,Guncelleme,Silme FROM dbo.KULLANICI_YETKI WHERE KullaniciID=@id",new{id}));}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapPut("/api/kullanicilar/{id:int}/yetkiler",async(int id,List<RightInput> rights)=>{await using var d=Db();await d.OpenAsync();using var tx=d.BeginTransaction();foreach(var r in rights)await d.ExecuteAsync("MERGE dbo.KULLANICI_YETKI AS t USING(SELECT @id KullaniciID,@tab TabloAdi) s ON s.KullaniciID=t.KullaniciID AND s.TabloAdi=t.TabloAdi WHEN MATCHED THEN UPDATE SET Okuma=@o,Ekleme=@e,Guncelleme=@g,Silme=@s WHEN NOT MATCHED THEN INSERT(KullaniciID,TabloAdi,Okuma,Ekleme,Guncelleme,Silme) VALUES(@id,@tab,@o,@e,@g,@s);",new{id,tab=r.TabloAdi,o=r.Okuma,e=r.Ekleme,g=r.Guncelleme,s=r.Silme},tx);tx.Commit();return Results.Ok();}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
var tables=new Dictionary<string,(string table,string id,string cols)>(StringComparer.OrdinalIgnoreCase){["ogrenci"]=("OGRENCI","OgrenciID","OgrenciNo,BolumID,Ad,Soyad,Email,Telefon,Adres,Sinif"),["akademisyen"]=("AKADEMISYEN","AkademisyenID","BolumID,Ad,Soyad,Unvan,Email"),["fakulte"]=("FAKULTE","FakulteID","FakulteAdi"),["bolum"]=("BOLUM","BolumID","FakulteID,BolumAdi"),["ders"]=("DERS","DersID","BolumID,DersKodu,DersAdi,AKTS,Kredi"),["donem"]=("DONEM","DonemID","AkademikYil,Yil,Yariyil,BaslangicTarihi,BitisTarihi,Aktif"),["dersprogrami"]=("DERS_PROGRAMI","ProgramID","DersID,Derslik,AkademisyenID,DonemID,Gun,Saat,BitisSaati"),["derskayit"]=("DERS_KAYIT","KayitID","OgrenciID,DersID,VizeNotu,FinalNotu")};
app.MapGet("/api/crud/{name}", async (string name, int? donemId, HttpContext ctx) =>
{
    if (!tables.TryGetValue(name, out var t)) return Results.BadRequest();
    if (!await Allowed(ctx, t.table, "Okuma")) return Results.Forbid();
    using var d = Db();
    if (donemId.HasValue)
    {
        if (name.Equals("ders", StringComparison.OrdinalIgnoreCase))
            return Results.Ok(await d.QueryAsync("SELECT DISTINCT d.* FROM dbo.DERS d JOIN dbo.DERS_PROGRAMI dp ON dp.DersID = d.DersID WHERE dp.DonemID = @donemId ORDER BY d.DersID DESC", new { donemId }));
        if (name.Equals("dersprogrami", StringComparison.OrdinalIgnoreCase))
            return Results.Ok(await d.QueryAsync("SELECT * FROM dbo.DERS_PROGRAMI WHERE DonemID = @donemId ORDER BY ProgramID DESC", new { donemId }));
        if (name.Equals("derskayit", StringComparison.OrdinalIgnoreCase))
            return Results.Ok(await d.QueryAsync("SELECT * FROM dbo.DERS_KAYIT WHERE DonemID = @donemId ORDER BY KayitID DESC", new { donemId }));
    }
    if (name.Equals("donem", StringComparison.OrdinalIgnoreCase))
        return Results.Ok(await d.QueryAsync("SELECT DonemID, AkademikYil, Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif FROM dbo.DONEM ORDER BY Aktif DESC, Yil DESC, Yariyil DESC"));
    return Results.Ok(await d.QueryAsync($"SELECT * FROM dbo.{t.table} ORDER BY {t.id} DESC"));
}).RequireAuthorization("StaffOrAdmin");
app.MapGet("/api/crud/{name}/export-csv", async (string name, HttpContext ctx) =>
{
    if (!tables.TryGetValue(name, out var t)) return Results.BadRequest(new { hata = "Geçersiz tablo adı." });
    if (!await Allowed(ctx, t.table, "Okuma")) return Results.Forbid();
    using var d = Db();
    var rawRows = await d.QueryAsync($"SELECT * FROM dbo.{t.table} ORDER BY {t.id} DESC");
    var dicts = rawRows
        .Select(r => ((IDictionary<string, object?>)r).ToDictionary(kv => kv.Key, kv => kv.Value))
        .ToList();
    return Results.File(BuildCsvBytes(dicts), "text/csv; charset=utf-8", $"{name}.csv");
}).RequireAuthorization("StaffOrAdmin");
static object? UnwrapJsonValue(object? val)
{
    if (val is null) return null;
    if (val is JsonElement je)
    {
        return je.ValueKind switch
        {
            JsonValueKind.Null or JsonValueKind.Undefined => null,
            JsonValueKind.String => je.GetString(),
            JsonValueKind.Number => je.TryGetInt32(out var i) ? i : (je.TryGetDecimal(out var dec) ? dec : je.GetDouble()),
            JsonValueKind.True => true,
            JsonValueKind.False => false,
            _ => je.ToString()
        };
    }
    return val;
}
static bool TryGetField(Dictionary<string, object?> body, string key, out object? value)
{
    foreach (var kv in body)
    {
        if (kv.Key.Equals(key, StringComparison.OrdinalIgnoreCase))
        {
            value = UnwrapJsonValue(kv.Value);
            return true;
        }
    }
    value = null;
    return false;
}
static string? ToTrimmedString(object? val)
{
    var s = val?.ToString()?.Trim();
    return string.IsNullOrEmpty(s) ? null : s;
}
app.MapPost("/api/crud/{name}",async(string name,Dictionary<string,object?> body,HttpContext ctx)=>{if(!tables.TryGetValue(name,out var t))return Results.BadRequest();if(!await Allowed(ctx,t.table,"Ekleme"))return Results.Forbid();using var d=Db();var cols=t.cols.Split(',').Where(c=>body.ContainsKey(c)).ToArray();if(cols.Length==0)return Results.BadRequest("Alan bulunamadı.");var args=new DynamicParameters();foreach(var c in cols)args.Add(c,UnwrapJsonValue(body[c]));if(name.Equals("derskayit",StringComparison.OrdinalIgnoreCase)){var dkSql=$"INSERT dbo.{t.table} ({string.Join(',',cols)}) VALUES ({string.Join(',',cols.Select(c=>"@"+c))}); SELECT KayitID FROM dbo.DERS_KAYIT WHERE OgrenciID=@OgrenciID AND DersID=@DersID";return Results.Ok(new{id=await d.ExecuteScalarAsync<int?>(dkSql,args)??0});}var sql=$"INSERT dbo.{t.table} ({string.Join(',',cols)}) VALUES ({string.Join(',',cols.Select(c=>"@"+c))}); SELECT CAST(SCOPE_IDENTITY() AS int)";return Results.Ok(new{id=await d.ExecuteScalarAsync<int>(sql,args)});}).RequireAuthorization("StaffOrAdmin");
app.MapPut("/api/crud/{name}/{id:int}", async (string name, int id, Dictionary<string, object?> body, HttpContext ctx) =>
{
    if (!tables.TryGetValue(name, out var t)) return Results.BadRequest();
    if (!await Allowed(ctx, t.table, "Guncelleme")) return Results.Forbid();

    if (name.Equals("ogrenci", StringComparison.OrdinalIgnoreCase))
    {
        await using var d = Db();
        await d.OpenAsync();
        var current = await d.QuerySingleOrDefaultAsync<StudentEditRow>(
            "SELECT OgrenciID, OgrenciNo, BolumID, Ad, Soyad, Email, Telefon, Adres, Sinif FROM dbo.OGRENCI WHERE OgrenciID = @id",
            new { id });
        if (current is null)
            return Results.NotFound(new { hata = "Öğrenci kaydı bulunamadı." });

        var ogrenciNo = TryGetField(body, "OgrenciNo", out var rawNo) ? (ToTrimmedString(rawNo) ?? string.Empty) : current.OgrenciNo;
        if (!Regex.IsMatch(ogrenciNo, @"^231002\d{3}$"))
            return Results.BadRequest(new { hata = "Öğrenci numarası 231002 önekiyle başlayan 9 haneli rakam olmalıdır." });

        int bolumId = current.BolumID;
        if (TryGetField(body, "BolumID", out var rawBolum))
        {
            if (rawBolum is null || !int.TryParse(rawBolum.ToString()?.Trim(), out bolumId) || bolumId <= 0)
                return Results.BadRequest(new { hata = "Geçerli bir Bölüm ID giriniz." });
        }
        var bolumExists = await d.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.BOLUM WHERE BolumID = @bolumId", new { bolumId });
        if (bolumExists == 0)
            return Results.BadRequest(new { hata = "Seçilen Bölüm ID veritabanında bulunamadı." });

        var ad = TryGetField(body, "Ad", out var rawAd) ? (ToTrimmedString(rawAd) ?? string.Empty) : current.Ad;
        if (string.IsNullOrEmpty(ad) || ad.Length > 60)
            return Results.BadRequest(new { hata = "Ad alanı zorunludur (en fazla 60 karakter)." });

        var soyad = TryGetField(body, "Soyad", out var rawSoyad) ? (ToTrimmedString(rawSoyad) ?? string.Empty) : current.Soyad;
        if (string.IsNullOrEmpty(soyad) || soyad.Length > 60)
            return Results.BadRequest(new { hata = "Soyad alanı zorunludur (en fazla 60 karakter)." });

        var email = TryGetField(body, "Email", out var rawEmail) ? (ToTrimmedString(rawEmail) ?? string.Empty) : current.Email;
        if (string.IsNullOrEmpty(email) || email.Length > 160 || !Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            return Results.BadRequest(new { hata = "Geçerli bir e-posta adresi giriniz." });

        string? telefon = current.Telefon;
        if (TryGetField(body, "Telefon", out var rawTel))
        {
            telefon = ToTrimmedString(rawTel);
            if (telefon is not null && !Regex.IsMatch(telefon, @"^05\d{9}$"))
                return Results.BadRequest(new { hata = "Telefon numarası 05 ile başlayan 11 haneli rakam olmalı veya boş bırakılmalıdır." });
        }

        string? adres = current.Adres;
        if (TryGetField(body, "Adres", out var rawAdres))
        {
            adres = ToTrimmedString(rawAdres);
            if (adres is not null && adres.Length > 300)
                return Results.BadRequest(new { hata = "Adres en fazla 300 karakter olabilir." });
        }

        byte? sinif = current.Sinif;
        if (TryGetField(body, "Sinif", out var rawSinif))
        {
            var sinifStr = ToTrimmedString(rawSinif);
            if (sinifStr is null)
                sinif = null;
            else if (!byte.TryParse(sinifStr, out var parsedSinif) || parsedSinif < 1 || parsedSinif > 6)
                return Results.BadRequest(new { hata = "Sınıf 1 ile 6 arasında bir sayı olmalıdır." });
            else
                sinif = parsedSinif;
        }

        var noConflictStudent = await d.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.OGRENCI WHERE OgrenciNo = @ogrenciNo AND OgrenciID <> @id",
            new { ogrenciNo, id });
        if (noConflictStudent > 0)
            return Results.Conflict(new { hata = "Bu öğrenci numarası başka bir öğrencide zaten kullanılıyor." });

        var noConflictUser = await d.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.KULLANICI WHERE LTRIM(RTRIM(KullaniciAdi)) = @ogrenciNo AND (OgrenciID IS NULL OR OgrenciID <> @id)",
            new { ogrenciNo, id });
        if (noConflictUser > 0)
            return Results.Conflict(new { hata = "Bu öğrenci numarası başka bir kullanıcı hesabında zaten kullanılıyor." });

        var emailConflict = await d.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.OGRENCI WHERE LOWER(Email) = LOWER(@email) AND OgrenciID <> @id",
            new { email, id });
        if (emailConflict > 0)
            return Results.Conflict(new { hata = "Bu e-posta adresi başka bir öğrencide zaten kullanılıyor." });

        using var tx = d.BeginTransaction();
        await d.ExecuteAsync(@"
            UPDATE dbo.OGRENCI
            SET OgrenciNo = @ogrenciNo,
                BolumID   = @bolumId,
                Ad        = @ad,
                Soyad     = @soyad,
                Email     = @email,
                Telefon   = @telefon,
                Adres     = @adres,
                Sinif     = @sinif
            WHERE OgrenciID = @id",
            new { ogrenciNo, bolumId, ad, soyad, email, telefon, adres, sinif, id }, tx);

        // Öğrenci numarası veya ad-soyad değiştiğinde bağlı KULLANICI kaydını parola hash'ine dokunmadan senkronize et.
        if (!string.Equals(current.OgrenciNo, ogrenciNo, StringComparison.Ordinal) ||
            !string.Equals(current.Ad, ad, StringComparison.Ordinal) ||
            !string.Equals(current.Soyad, soyad, StringComparison.Ordinal))
        {
            await d.ExecuteAsync(@"
                UPDATE dbo.KULLANICI
                SET KullaniciAdi = @ogrenciNo,
                    AdSoyad      = @adSoyad
                WHERE OgrenciID = @id AND Rol = 'Student'",
                new { ogrenciNo, adSoyad = $"{ad} {soyad}", id }, tx);
        }

        tx.Commit();
        var updated = await d.QuerySingleAsync("SELECT * FROM dbo.OGRENCI WHERE OgrenciID = @id", new { id });
        return Results.Ok(updated);
    }

    using var db = Db();
    var cols = t.cols.Split(',').Where(c => body.ContainsKey(c)).ToArray();
    if (cols.Length == 0) return Results.BadRequest(new { hata = "Güncellenecek alan bulunamadı." });
    var args = new DynamicParameters();
    args.Add("id", id);
    foreach (var c in cols) args.Add(c, UnwrapJsonValue(body[c]));
    var n = await db.ExecuteAsync($"UPDATE dbo.{t.table} SET {string.Join(',', cols.Select(c => $"{c}=@{c}"))} WHERE {t.id}=@id", args);
    return n > 0 ? Results.Ok() : Results.NotFound();
}).RequireAuthorization("StaffOrAdmin");
app.MapDelete("/api/crud/{name}/{id:int}",async(string name,int id,ClaimsPrincipal user,HttpContext ctx)=>{if(!tables.TryGetValue(name,out var t))return Results.BadRequest();if(!await Allowed(ctx,t.table,"Silme"))return Results.Forbid();using var d=Db();await d.ExecuteAsync("EXEC dbo.sp_SilmeIslemi @TabloAdi,@KayitID,@SilenKullanici",new{TabloAdi=t.table,KayitID=id,SilenKullanici=user.Identity?.Name});return Results.Ok();}).RequireAuthorization("StaffOrAdmin");
app.MapGet("/api/silinmis",async()=>{using var d=Db();return Results.Ok(await d.QueryAsync("SELECT TOP 500 * FROM dbo.SILINEN_KAYITLAR ORDER BY SilinmeTarihi DESC"));}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
string? ResolveValidatedBackupDir(string? requestedDir)
{
    var raw = string.IsNullOrWhiteSpace(requestedDir) ? builder.Configuration["Yedekleme:Klasor"] : requestedDir;
    if (string.IsNullOrWhiteSpace(raw)) return null;
    var trimmed = raw.Trim().Replace('/', '\\');
    if (trimmed.Contains("..") || trimmed.Contains(';') || trimmed.Contains('\'') || trimmed.Contains('"') || trimmed.Contains("--") || trimmed.Contains("/*") || trimmed.Contains("*/"))
        return null;
    if (!Regex.IsMatch(trimmed, @"^[A-Za-z]:\\[^<>:""|?*\r\n]+$"))
        return null;
    try { return Path.GetFullPath(trimmed); }
    catch { return null; }
}
static bool IsValidBackupFileName(string? name)
{
    if (string.IsNullOrWhiteSpace(name)) return false;
    var trimmed = name.Trim();
    if (!trimmed.EndsWith(".bak", StringComparison.OrdinalIgnoreCase)) return false;
    if (trimmed.Contains('/') || trimmed.Contains('\\') || trimmed.Contains("..") || trimmed.Contains(':') || trimmed.Contains('\'') || trimmed.Contains(';')) return false;
    return string.Equals(Path.GetFileName(trimmed), trimmed, StringComparison.Ordinal);
}
app.MapGet("/api/yedekler", (string? klasor) =>
{
    var dir = ResolveValidatedBackupDir(klasor);
    if (dir is null)
        return Results.BadRequest(new { hata = "Geçersiz yedekleme klasörü yolu. Örn: C:\\OBS\\Yedekler" });
    if (!Directory.Exists(dir))
        return Results.Ok(new { klasor = dir, dosyalar = Array.Empty<object>() });
    var files = Directory.GetFiles(dir, "*.bak", SearchOption.TopDirectoryOnly)
        .Select(f => new FileInfo(f))
        .OrderByDescending(fi => fi.LastWriteTimeUtc)
        .Select(fi => new { dosyaAdi = fi.Name, boyutByte = fi.Length, tarih = fi.LastWriteTime })
        .ToList();
    return Results.Ok(new { klasor = dir, dosyalar = files });
}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapPost("/api/yedekle", async (BackupReq? req) =>
{
    var dir = ResolveValidatedBackupDir(req?.Klasor);
    if (dir is null)
        return Results.BadRequest(new { hata = "Geçersiz yedekleme klasörü yolu. Yalnızca yerel mutlak klasör yolu (örn. C:\\OBS\\Yedekler) giriniz." });
    Directory.CreateDirectory(dir);
    var fileName = $"OBSDB_{DateTime.Now:yyyyMMdd_HHmmss}.bak";
    var fullPath = Path.Combine(dir, fileName);
    await using var d = Db();
    await d.OpenAsync();
    await d.ExecuteAsync("BACKUP DATABASE [OBSDB] TO DISK = @yol WITH INIT, FORMAT", new { yol = fullPath }, commandTimeout: 120);
    return Results.Ok(new { mesaj = $"Veritabanı yedeği alındı: {fullPath}", dosyaAdi = fileName, klasor = dir });
}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapPost("/api/yedekten-don", async (RestoreReq req) =>
{
    var dir = ResolveValidatedBackupDir(req.Klasor);
    if (dir is null)
        return Results.BadRequest(new { hata = "Geçersiz yedekleme klasörü yolu." });
    if (!IsValidBackupFileName(req.DosyaAdi))
        return Results.BadRequest(new { hata = "Geçersiz yedek dosya adı. Yalnızca .bak uzantılı dosya adı girilmelidir." });
    var fileName = req.DosyaAdi!.Trim();
    var fullPath = Path.GetFullPath(Path.Combine(dir, fileName));
    if (!fullPath.StartsWith(dir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { hata = "Geçersiz yedek dosya yolu." });
    if (!File.Exists(fullPath))
        return Results.NotFound(new { hata = "Seçilen yedek dosyası bulunamadı." });

    var masterCs = new SqlConnectionStringBuilder(builder.Configuration.GetConnectionString("OBSDB")) { InitialCatalog = "master" }.ConnectionString;
    SqlConnection.ClearAllPools();
    await using var master = new SqlConnection(masterCs);
    await master.OpenAsync();
    try
    {
        await master.ExecuteAsync("ALTER DATABASE [OBSDB] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;", commandTimeout: 120);
        await master.ExecuteAsync("RESTORE DATABASE [OBSDB] FROM DISK = @yol WITH REPLACE;", new { yol = fullPath }, commandTimeout: 180);
    }
    finally
    {
        try { await master.ExecuteAsync("ALTER DATABASE [OBSDB] SET MULTI_USER;", commandTimeout: 60); }
        catch (Exception ex) { app.Logger.LogError(ex, "OBSDB MULTI_USER moduna alınırken hata oluştu."); }
        SqlConnection.ClearAllPools();
    }
    return Results.Ok(new { mesaj = $"Veritabanı '{fileName}' yedeğinden başarıyla geri yüklendi.", dosyaAdi = fileName, klasor = dir });
}).RequireAuthorization("AdminOnly").RequireRateLimiting("AdminApiPolicy");
app.MapPost("/api/ogrenci/import", async (HttpRequest request, HttpContext ctx) =>
{
    if (!await Allowed(ctx, "OGRENCI", "Ekleme")) return Results.Forbid();
    if (!request.HasFormContentType) return Results.BadRequest(new { hata = "Dosya yükleme içeriği bekleniyor (multipart/form-data)." });
    var file = request.Form.Files.FirstOrDefault();
    if (file is null || file.Length == 0) return Results.BadRequest(new { hata = "Lütfen boş olmayan bir .csv veya .txt dosyası seçiniz." });
    var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
    if (ext is not (".csv" or ".txt"))
        return Results.BadRequest(new { hata = "Yalnızca .csv veya .txt uzantılı dosyalar desteklenir." });

    using var reader = new StreamReader(file.OpenReadStream(), Encoding.UTF8, detectEncodingFromByteOrderMarks: true);
    var lines = new List<string>();
    while (await reader.ReadLineAsync() is { } line) lines.Add(line);
    if (lines.Count < 2)
        return Results.BadRequest(new { hata = "Dosya en az bir başlık satırı ve bir veri satırı içermelidir." });

    var header = lines[0];
    var defaultDelimiter = header.Contains('\t') ? '\t' : (header.Count(c => c == ';') >= header.Count(c => c == ',') ? ';' : ',');
    using var db = Db();
    var ok = 0;
    var errors = new List<object>();
    for (var i = 1; i < lines.Count; i++)
    {
        if (string.IsNullOrWhiteSpace(lines[i])) continue;
        var sep = lines[i].Contains('\t') ? '\t' : (lines[i].Contains(';') && !lines[i].Contains(',') ? ';' : defaultDelimiter);
        var p = lines[i].Split(sep);
        if (p.Length < 6)
        {
            errors.Add(new { satir = i + 1, hata = "6 alan bekleniyor (OgrenciNo;Ad;Soyad;Email;Telefon;BolumID)." });
            continue;
        }
        var no = p[0].Trim().Trim('"');
        var ad = p[1].Trim().Trim('"');
        var soyad = p[2].Trim().Trim('"');
        var email = p[3].Trim().Trim('"');
        var tel = p[4].Trim().Trim('"');
        var bolumStr = p[5].Trim().Trim('"');
        if (string.IsNullOrEmpty(no) || string.IsNullOrEmpty(ad) || string.IsNullOrEmpty(soyad) || !email.Contains('@'))
        {
            errors.Add(new { satir = i + 1, hata = "Zorunlu alanlar (OgrenciNo, Ad, Soyad, geçerli Email) eksik." });
            continue;
        }
        if (!int.TryParse(bolumStr, out var bolumId) || bolumId <= 0)
        {
            errors.Add(new { satir = i + 1, hata = "BolumID pozitif bir tam sayı olmalıdır." });
            continue;
        }
        try
        {
            await db.ExecuteAsync(
                "INSERT dbo.OGRENCI(OgrenciNo,Ad,Soyad,Email,Telefon,BolumID) VALUES(@no,@ad,@soyad,@email,@tel,@bolum)",
                new { no, ad, soyad, email, tel = string.IsNullOrEmpty(tel) ? null : tel, bolum = bolumId });
            ok++;
        }
        catch (Exception ex)
        {
            errors.Add(new { satir = i + 1, hata = ex.Message });
        }
    }
    return Results.Ok(new { eklenen = ok, hatalar = errors });
}).RequireAuthorization("StaffOrAdmin");
app.Run();
record Login(string? KullaniciAdi,string? Sifre);
record ChangePasswordReq(string? MevcutSifre,string? YeniSifre);
record AdminUpdateStudentPasswordReq(string? YeniSifre,string? YeniSifreTekrar,bool MustChangePassword = false);
record StudentProfileUpdate(string? Email,string? Telefon);
record LoginCreate(string KullaniciAdi,string Sifre,string Rol);
record RightInput(string TabloAdi,bool Okuma,bool Ekleme,bool Guncelleme,bool Silme);
record StudentEditRow(int OgrenciID,string OgrenciNo,int BolumID,string Ad,string Soyad,string Email,string? Telefon,string? Adres,byte? Sinif);
record BackupReq(string? Klasor);
record RestoreReq(string? DosyaAdi,string? Klasor = null);

public partial class Program { }

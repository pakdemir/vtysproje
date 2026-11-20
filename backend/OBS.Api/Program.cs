using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using OBS.Api.Data;
using OBS.Api.Services;
using QuestPDF.Infrastructure;

// 1. QuestPDF Topluluk Lisansı
QuestPDF.Settings.License = LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);

// Port ayarı: Sabit 5280
builder.WebHost.UseUrls("http://localhost:5280");

// 2. Servis Bağımlılıkları (DI)
builder.Services.AddSingleton<IDbConnectionFactory, DbConnectionFactory>();
builder.Services.AddScoped<DbInitializer>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddSingleton<IPdfReportService, PdfReportService>();
builder.Services.AddSingleton<IExcelReportService, ExcelReportService>();
builder.Services.AddScoped<IDatabaseBackupService, DatabaseBackupService>();

// 3. CORS Yapılandırması (Frontend Portu: 5273 - localhost ve 127.0.0.1)
var corsOrigin = builder.Configuration["CorsOrigin"] ?? "http://localhost:5273";
var allowedOrigins = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
{
    corsOrigin,
    "http://localhost:5273",
    "http://127.0.0.1:5273"
};
builder.Services.AddCors(options =>
{
    options.AddPolicy("OBSCorsPolicy", policy =>
    {
        policy.WithOrigins(allowedOrigins.ToArray())
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// 4. JWT Kimlik Doğrulama
var jwtSettings = builder.Configuration.GetSection("Jwt");
var secretKey = Encoding.UTF8.GetBytes(
    jwtSettings["Key"] ?? "OBS_Guvenli_Gizli_Anahtar_1234567890_OBS_API_2026_Yuksek_Guvenlik"
);

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(secretKey),
        ValidateIssuer = true,
        ValidIssuer = jwtSettings["Issuer"] ?? "OBS.Api",
        ValidateAudience = true,
        ValidAudience = jwtSettings["Audience"] ?? "OBS.Web",
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };

    options.Events = new JwtBearerEvents
    {
        OnChallenge = context =>
        {
            context.HandleResponse();
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.ContentType = "application/json; charset=utf-8";
            return context.Response.WriteAsync("{\"mesaj\": \"Yetkisiz erişim. Lütfen giriş yapınız.\"}");
        },
        OnForbidden = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            context.Response.ContentType = "application/json; charset=utf-8";
            return context.Response.WriteAsync("{\"mesaj\": \"Bu işlem için yetkiniz bulunmamaktadır.\"}");
        }
    };
});

builder.Services.AddAuthorization();

// 5. Denetleyiciler, Swagger ve JSON
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.DictionaryKeyPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    });

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Öğrenci Bilgi Sistemi (OBS) API",
        Version = "v1",
        Description = "Üniversite Öğrenci Bilgi Sistemi REST API dokümantasyonu"
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "JWT Bearer token giriniz. Örnek: eyJhbGciOi..."
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/swagger/v1/swagger.json", "OBS API v1");
    options.RoutePrefix = "swagger";
});

app.UseCors("OBSCorsPolicy");

// 6. Global Hata Yakalama Middleware'i
app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (Exception ex)
    {
        var logger = context.RequestServices.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "Beklenmeyen sunucu hatası oluştu.");

        if (!context.Response.HasStarted)
        {
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            context.Response.ContentType = "application/json; charset=utf-8";
            await context.Response.WriteAsync("{\"mesaj\": \"Sunucuda beklenmeyen bir hata oluştu. Lütfen tekrar deneyiniz.\"}");
        }
    }
});

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// 7. Uygulama Başlarken Veritabanı ve Admin Kontrolü
using (var scope = app.Services.CreateScope())
{
    var initializer = scope.ServiceProvider.GetRequiredService<DbInitializer>();
    await initializer.InitializeAsync();
}

app.Run();

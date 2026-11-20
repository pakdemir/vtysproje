using Microsoft.AspNetCore.Mvc;
using OBS.Api.Data;

namespace OBS.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    private readonly IDbConnectionFactory _connectionFactory;

    public HealthController(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    [HttpGet]
    public async Task<IActionResult> GetHealth()
    {
        bool sqlServerErisilebilir = false;
        bool veritabaniVar = false;

        try
        {
            using var masterConn = _connectionFactory.CreateMasterConnection();
            await masterConn.OpenAsync();
            sqlServerErisilebilir = true;

            using var appConn = _connectionFactory.CreateConnection();
            await appConn.OpenAsync();
            veritabaniVar = true;
        }
        catch
        {
            // Bağlantı başarısız olursa backend çökmez
        }

        return Ok(new
        {
            sqlServerErisilebilir,
            veritabaniVar,
            durum = (sqlServerErisilebilir && veritabaniVar) ? "Hazır" : "Veritabanı Bekleniyor",
            zaman = DateTime.Now
        });
    }
}

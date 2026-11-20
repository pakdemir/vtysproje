using System.Data;
using Microsoft.Data.SqlClient;
using Dapper;

namespace OBS.Api.Data;

public interface IDbConnectionFactory
{
    SqlConnection CreateConnection();
    Task<SqlConnection> CreateOpenConnectionAsync(string? currentUser = null);
    SqlConnection CreateMasterConnection();
}

public class DbConnectionFactory : IDbConnectionFactory
{
    private readonly string _connectionString;
    private readonly string _masterConnectionString;

    public DbConnectionFactory(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? "Server=.;Database=OBSDB;Trusted_Connection=True;TrustServerCertificate=True;Encrypt=False;";
        _masterConnectionString = configuration.GetConnectionString("MasterConnection") 
            ?? "Server=.;Database=master;Trusted_Connection=True;TrustServerCertificate=True;Encrypt=False;";
    }

    public SqlConnection CreateConnection()
    {
        return new SqlConnection(_connectionString);
    }

    public SqlConnection CreateMasterConnection()
    {
        return new SqlConnection(_masterConnectionString);
    }

    public async Task<SqlConnection> CreateOpenConnectionAsync(string? currentUser = null)
    {
        var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        if (!string.IsNullOrWhiteSpace(currentUser))
        {
            // Triggers read SESSION_CONTEXT(N'CurrentUser') or SESSION_CONTEXT(N'SilenKullanici')
            await connection.ExecuteAsync(
                "EXEC sp_set_session_context N'CurrentUser', @user; EXEC sp_set_session_context N'SilenKullanici', @user;", 
                new { user = currentUser }
            );
        }

        return connection;
    }
}

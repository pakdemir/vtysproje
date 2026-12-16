using OBS.Api.Security;
using Xunit;

namespace OBS.Api.Tests;

public sealed class AdminStudentPasswordServiceTests
{
    private sealed class InMemoryStudentPasswordRepo : IStudentPasswordRepository, IAuthUserRepository
    {
        public Dictionary<int, StudentRecord> Students { get; } = new();
        public Dictionary<int, UserAccount> UsersByStudentId { get; } = new();
        private int _nextUserId = 100;

        public Task<StudentRecord?> FindStudentByIdAsync(int ogrenciId)
        {
            Students.TryGetValue(ogrenciId, out var student);
            return Task.FromResult(student);
        }

        public Task<UserAccount?> FindStudentUserAsync(int ogrenciId, string ogrenciNo)
        {
            UsersByStudentId.TryGetValue(ogrenciId, out var user);
            return Task.FromResult(user);
        }

        public Task<UserAccount?> FindUserByUsernameAsync(string normalizedUsername)
        {
            var found = UsersByStudentId.Values.FirstOrDefault(
                u => string.Equals(u.KullaniciAdi, normalizedUsername, StringComparison.OrdinalIgnoreCase));
            return Task.FromResult(found);
        }

        public Task UpsertStudentPasswordAsync(StudentRecord student, UserAccount? existingUser, string passwordHash, bool mustChangePassword)
        {
            var userId = existingUser?.KullaniciID ?? ++_nextUserId;
            UsersByStudentId[student.OgrenciID] = new UserAccount(
                userId, student.OgrenciNo, passwordHash, "Student", true, mustChangePassword, student.OgrenciID);
            return Task.CompletedTask;
        }

        public Task ClearStudentPasswordAsync(StudentRecord student, UserAccount? existingUser)
        {
            var userId = existingUser?.KullaniciID ?? ++_nextUserId;
            UsersByStudentId[student.OgrenciID] = new UserAccount(
                userId, student.OgrenciNo, null, "Student", true, false, student.OgrenciID);
            return Task.CompletedTask;
        }
    }

    private sealed class InMemoryAuditWriter : IAuditLogWriter
    {
        public List<AuditEntry> Entries { get; } = new();

        public Task WriteAsync(AuditEntry entry)
        {
            Entries.Add(entry);
            return Task.CompletedTask;
        }
    }

    private static readonly AdminActor AdminUser = new(1, "admin", "Admin");
    private static readonly AdminActor StaffUser = new(2, "kullanici", "Staff");
    private static readonly AdminActor StudentUser = new(5, "231002057", "Student");
    private static readonly AuditRequestContext ReqCtx = new("/api/admin/ogrenciler/66/sifre", "PUT", "127.0.0.1");

    [Theory]
    [InlineData("Staff")]
    [InlineData("Student")]
    public async Task UpdateStudentPassword_RejectsNonAdmin_With403AndAuditLog(string role)
    {
        var repo = new InMemoryStudentPasswordRepo();
        repo.Students[66] = new StudentRecord(66, "231002057", "Ayça", "Kurt");
        var audit = new InMemoryAuditWriter();
        var svc = new AdminStudentPasswordService(repo, audit);
        var actor = role == "Staff" ? StaffUser : StudentUser;

        var result = await svc.UpdateStudentPasswordAsync(actor, 66, "YeniSifre2026", "YeniSifre2026", true, ReqCtx);

        Assert.False(result.Succeeded);
        Assert.Equal(403, result.StatusCode);
        Assert.Empty(repo.UsersByStudentId);
        Assert.Single(audit.Entries);
        Assert.Equal("ADMIN_STUDENT_PASSWORD_FORBIDDEN", audit.Entries[0].OlayTipi);
        Assert.DoesNotContain("YeniSifre2026", audit.Entries[0].Detay);
    }

    [Fact]
    public async Task UpdateStudentPassword_RejectsMismatch_AndWeakPassword()
    {
        var repo = new InMemoryStudentPasswordRepo();
        repo.Students[66] = new StudentRecord(66, "231002057", "Ayça", "Kurt");
        var audit = new InMemoryAuditWriter();
        var svc = new AdminStudentPasswordService(repo, audit);

        var mismatch = await svc.UpdateStudentPasswordAsync(AdminUser, 66, "YeniSifre2026", "FarkliSifre2026", false, ReqCtx);
        var weak = await svc.UpdateStudentPasswordAsync(AdminUser, 66, "zayif", "zayif", false, ReqCtx);

        Assert.False(mismatch.Succeeded);
        Assert.Equal(400, mismatch.StatusCode);
        Assert.False(weak.Succeeded);
        Assert.Equal(400, weak.StatusCode);
        Assert.Empty(audit.Entries);
    }

    [Fact]
    public async Task UpdateStudentPassword_HashesWithBcrypt_WritesAuditLog_WithoutPlaintextLeak_AndAllowsLogin()
    {
        const string newPassword = "GuvenliParola2026";
        var repo = new InMemoryStudentPasswordRepo();
        repo.Students[66] = new StudentRecord(66, "231002057", "Ayça", "Kurt");
        var audit = new InMemoryAuditWriter();
        var svc = new AdminStudentPasswordService(repo, audit);

        var result = await svc.UpdateStudentPasswordAsync(AdminUser, 66, newPassword, newPassword, mustChangePassword: true, ReqCtx);

        Assert.True(result.Succeeded);
        Assert.Equal(200, result.StatusCode);
        Assert.Equal(66, result.OgrenciID);
        Assert.Equal("231002057", result.OgrenciNo);
        Assert.True(result.MustChangePassword);
        Assert.True(result.SifreTanimli);
        Assert.DoesNotContain(newPassword, result.Message ?? string.Empty);

        var storedUser = repo.UsersByStudentId[66];
        Assert.NotNull(storedUser.SifreHash);
        Assert.StartsWith("$2", storedUser.SifreHash);
        Assert.NotEqual(newPassword, storedUser.SifreHash);
        Assert.True(storedUser.MustChangePassword);

        Assert.Single(audit.Entries);
        var log = audit.Entries[0];
        Assert.Equal("ADMIN_STUDENT_PASSWORD_UPDATE", log.OlayTipi);
        Assert.Equal("admin", log.KullaniciAdi);
        Assert.Contains("231002057", log.Detay);
        Assert.Contains("OgrenciID=66", log.Detay);
        Assert.DoesNotContain(newPassword, log.Detay);
        Assert.DoesNotContain(storedUser.SifreHash!, log.Detay);

        var auth = new AuthenticationService(repo);
        var loginOutcome = await auth.AuthenticateAsync("231002057", newPassword);
        Assert.True(loginOutcome.Succeeded);
        Assert.True(loginOutcome.User!.MustChangePassword);
    }

    [Fact]
    public async Task ResetStudentPassword_ClearsHash_WritesAuditLog_AndPreventsLogin()
    {
        var repo = new InMemoryStudentPasswordRepo();
        repo.Students[66] = new StudentRecord(66, "231002057", "Ayça", "Kurt");
        repo.UsersByStudentId[66] = new UserAccount(5, "231002057", PasswordService.HashPassword("EskiSifre2026"), "Student", true, true, 66);
        var audit = new InMemoryAuditWriter();
        var svc = new AdminStudentPasswordService(repo, audit);

        var reset = await svc.ResetStudentPasswordAsync(AdminUser, 66, new AuditRequestContext("/api/admin/ogrenciler/66/sifre", "DELETE", "127.0.0.1"));

        Assert.True(reset.Succeeded);
        Assert.Equal(200, reset.StatusCode);
        Assert.False(reset.SifreTanimli);
        Assert.False(reset.MustChangePassword);
        Assert.Null(repo.UsersByStudentId[66].SifreHash);
        Assert.False(repo.UsersByStudentId[66].MustChangePassword);

        Assert.Single(audit.Entries);
        Assert.Equal("ADMIN_STUDENT_PASSWORD_RESET", audit.Entries[0].OlayTipi);
        Assert.Equal("admin", audit.Entries[0].KullaniciAdi);
        Assert.Contains("231002057", audit.Entries[0].Detay);

        var auth = new AuthenticationService(repo);
        var loginAfterReset = await auth.AuthenticateAsync("231002057", "EskiSifre2026");
        Assert.False(loginAfterReset.Succeeded);
        Assert.Equal(AuthErrorCodes.AuthFailed, loginAfterReset.ErrorCode);
    }

    [Fact]
    public async Task ResetStudentPassword_RejectsNonAdmin_With403()
    {
        var repo = new InMemoryStudentPasswordRepo();
        repo.Students[66] = new StudentRecord(66, "231002057", "Ayça", "Kurt");
        var audit = new InMemoryAuditWriter();
        var svc = new AdminStudentPasswordService(repo, audit);

        var reset = await svc.ResetStudentPasswordAsync(StaffUser, 66, new AuditRequestContext("/api/admin/ogrenciler/66/sifre", "DELETE", "127.0.0.1"));

        Assert.False(reset.Succeeded);
        Assert.Equal(403, reset.StatusCode);
        Assert.Single(audit.Entries);
        Assert.Equal("ADMIN_STUDENT_PASSWORD_FORBIDDEN", audit.Entries[0].OlayTipi);
    }
}

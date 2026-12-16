using Microsoft.Extensions.Logging;

namespace OBS.Api.Security;

public static class AuthErrorCodes
{
    public const string AuthFailed = "AUTH_FAILED";
    public const string RateLimited = "RATE_LIMITED";
}

public sealed record UserAccount(
    int KullaniciID,
    string KullaniciAdi,
    string? SifreHash,
    string Rol,
    bool Aktif,
    bool MustChangePassword,
    int? OgrenciID,
    int TokenVersion = 1);

public sealed record StudentRecord(
    int OgrenciID,
    string OgrenciNo,
    string Ad,
    string Soyad);

public sealed record AdminActor(
    int? KullaniciID,
    string KullaniciAdi,
    string Rol);

public sealed record AuditRequestContext(
    string Endpoint,
    string HttpMethod,
    string? IpAdresi);

public sealed record AuditEntry(
    string OlayTipi,
    int? KullaniciID,
    string? KullaniciAdi,
    string? Rol,
    string Endpoint,
    string HttpMethod,
    int StatusCode,
    string Detay,
    string? IpAdresi,
    DateTime OlusturmaTarihi);

public sealed record AuthenticationOutcome(
    bool Succeeded,
    string? ErrorCode,
    string? ErrorMessage,
    UserAccount? User);

public sealed record AdminPasswordOperationOutcome(
    bool Succeeded,
    int StatusCode,
    string? ErrorMessage,
    int? OgrenciID = null,
    string? OgrenciNo = null,
    bool? MustChangePassword = null,
    bool? SifreTanimli = null,
    string? Message = null);

public interface IAuthUserRepository
{
    Task<UserAccount?> FindUserByUsernameAsync(string normalizedUsername);
}

public interface IStudentPasswordRepository
{
    Task<StudentRecord?> FindStudentByIdAsync(int ogrenciId);
    Task<UserAccount?> FindStudentUserAsync(int ogrenciId, string ogrenciNo);
    Task UpsertStudentPasswordAsync(StudentRecord student, UserAccount? existingUser, string passwordHash, bool mustChangePassword);
    Task ClearStudentPasswordAsync(StudentRecord student, UserAccount? existingUser);
}

public interface IAuditLogWriter
{
    Task WriteAsync(AuditEntry entry);
}

public sealed class AuthenticationService
{
    private const string GenericAuthErrorMessage = "Kimlik doğrulama başarısız.";

    private readonly IAuthUserRepository _users;
    private readonly ILogger<AuthenticationService>? _logger;

    public AuthenticationService(IAuthUserRepository users, ILogger<AuthenticationService>? logger = null)
    {
        _users = users;
        _logger = logger;
    }

    public async Task<AuthenticationOutcome> AuthenticateAsync(string? rawUsername, string? rawPassword)
    {
        var username = PasswordService.NormalizeUsername(rawUsername);
        var password = PasswordService.NormalizePassword(rawPassword);

        if (string.IsNullOrEmpty(username) || string.IsNullOrEmpty(password))
        {
            _logger?.LogWarning("Giriş reddedildi: kullanıcı adı veya şifre boş. KullaniciAdi='{Username}'", username);
            return new(false, AuthErrorCodes.AuthFailed, GenericAuthErrorMessage, null);
        }

        var user = await _users.FindUserByUsernameAsync(username);
        if (user is null)
        {
            PasswordService.PerformDummyVerify();
            _logger?.LogWarning("Giriş reddedildi: geçersiz kimlik bilgisi. KullaniciAdi='{Username}'", username);
            return new(false, AuthErrorCodes.AuthFailed, GenericAuthErrorMessage, null);
        }

        if (!user.Aktif)
        {
            PasswordService.PerformDummyVerify();
            _logger?.LogWarning("Giriş reddedildi: kullanıcı pasif. KullaniciID={UserId}, KullaniciAdi='{Username}', Rol='{Role}'", user.KullaniciID, user.KullaniciAdi, user.Rol);
            return new(false, AuthErrorCodes.AuthFailed, GenericAuthErrorMessage, null);
        }

        if (string.IsNullOrWhiteSpace(user.SifreHash))
        {
            PasswordService.PerformDummyVerify();
            _logger?.LogWarning("Giriş reddedildi: kullanıcı için şifre tanımlı değil. KullaniciID={UserId}, KullaniciAdi='{Username}', Rol='{Role}'", user.KullaniciID, user.KullaniciAdi, user.Rol);
            return new(false, AuthErrorCodes.AuthFailed, GenericAuthErrorMessage, null);
        }

        if (!PasswordService.VerifyPassword(password, user.SifreHash))
        {
            _logger?.LogWarning("Giriş reddedildi: şifre doğrulanamadı. KullaniciID={UserId}, KullaniciAdi='{Username}', Rol='{Role}'", user.KullaniciID, user.KullaniciAdi, user.Rol);
            return new(false, AuthErrorCodes.AuthFailed, GenericAuthErrorMessage, null);
        }

        _logger?.LogInformation("Giriş başarılı. KullaniciID={UserId}, KullaniciAdi='{Username}', Rol='{Role}'", user.KullaniciID, user.KullaniciAdi, user.Rol);
        return new(true, null, null, user);
    }
}

public sealed class AdminStudentPasswordService
{
    private readonly IStudentPasswordRepository _repo;
    private readonly IAuditLogWriter _audit;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<AdminStudentPasswordService>? _logger;

    public AdminStudentPasswordService(
        IStudentPasswordRepository repo,
        IAuditLogWriter audit,
        TimeProvider? timeProvider = null,
        ILogger<AdminStudentPasswordService>? logger = null)
    {
        _repo = repo;
        _audit = audit;
        _timeProvider = timeProvider ?? TimeProvider.System;
        _logger = logger;
    }

    public async Task<AdminPasswordOperationOutcome> UpdateStudentPasswordAsync(
        AdminActor actor,
        int ogrenciId,
        string? newPassword,
        string? confirmPassword,
        bool mustChangePassword,
        AuditRequestContext reqCtx)
    {
        if (!string.Equals(actor.Rol, "Admin", StringComparison.Ordinal))
        {
            await _audit.WriteAsync(new AuditEntry(
                "ADMIN_STUDENT_PASSWORD_FORBIDDEN",
                actor.KullaniciID,
                actor.KullaniciAdi,
                actor.Rol,
                reqCtx.Endpoint,
                reqCtx.HttpMethod,
                StatusCodes.Status403Forbidden,
                $"Yetkisiz şifre güncelleme denemesi. OgrenciID={ogrenciId}",
                reqCtx.IpAdresi,
                _timeProvider.GetLocalNow().DateTime));
            return new(false, StatusCodes.Status403Forbidden, "Bu işlem yalnızca yetkili yöneticiler tarafından yapılabilir.");
        }

        if (confirmPassword is not null &&
            !string.Equals(PasswordService.NormalizePassword(newPassword), PasswordService.NormalizePassword(confirmPassword), StringComparison.Ordinal))
        {
            return new(false, StatusCodes.Status400BadRequest, "Yeni şifre ve tekrar alanı eşleşmiyor.");
        }

        var policy = PasswordService.ValidateNewPassword(newPassword);
        if (!policy.IsValid)
            return new(false, StatusCodes.Status400BadRequest, policy.ErrorMessage);

        var student = await _repo.FindStudentByIdAsync(ogrenciId);
        if (student is null)
            return new(false, StatusCodes.Status404NotFound, "Öğrenci kaydı bulunamadı.");

        var existingUser = await _repo.FindStudentUserAsync(student.OgrenciID, student.OgrenciNo);
        var hash = PasswordService.HashPassword(newPassword!);
        await _repo.UpsertStudentPasswordAsync(student, existingUser, hash, mustChangePassword);

        var detail = $"Öğrenci şifresi güncellendi. OgrenciID={student.OgrenciID}; OgrenciNo={student.OgrenciNo}; AdSoyad={student.Ad} {student.Soyad}; MustChangePassword={mustChangePassword}";
        await _audit.WriteAsync(new AuditEntry(
            "ADMIN_STUDENT_PASSWORD_UPDATE",
            actor.KullaniciID,
            actor.KullaniciAdi,
            actor.Rol,
            reqCtx.Endpoint,
            reqCtx.HttpMethod,
            StatusCodes.Status200OK,
            detail,
            reqCtx.IpAdresi,
            _timeProvider.GetLocalNow().DateTime));

        _logger?.LogInformation(
            "Yönetici öğrenci şifresini güncelledi. Admin='{Admin}', OgrenciID={OgrenciId}, OgrenciNo='{OgrenciNo}', MustChangePassword={MustChange}",
            actor.KullaniciAdi, student.OgrenciID, student.OgrenciNo, mustChangePassword);

        return new(
            Succeeded: true,
            StatusCode: StatusCodes.Status200OK,
            ErrorMessage: null,
            OgrenciID: student.OgrenciID,
            OgrenciNo: student.OgrenciNo,
            MustChangePassword: mustChangePassword,
            SifreTanimli: true,
            Message: $"{student.OgrenciNo} ({student.Ad} {student.Soyad}) öğrencisinin şifresi başarıyla güncellendi.");
    }

    public async Task<AdminPasswordOperationOutcome> ResetStudentPasswordAsync(
        AdminActor actor,
        int ogrenciId,
        AuditRequestContext reqCtx)
    {
        if (!string.Equals(actor.Rol, "Admin", StringComparison.Ordinal))
        {
            await _audit.WriteAsync(new AuditEntry(
                "ADMIN_STUDENT_PASSWORD_FORBIDDEN",
                actor.KullaniciID,
                actor.KullaniciAdi,
                actor.Rol,
                reqCtx.Endpoint,
                reqCtx.HttpMethod,
                StatusCodes.Status403Forbidden,
                $"Yetkisiz şifre sıfırlama denemesi. OgrenciID={ogrenciId}",
                reqCtx.IpAdresi,
                _timeProvider.GetLocalNow().DateTime));
            return new(false, StatusCodes.Status403Forbidden, "Bu işlem yalnızca yetkili yöneticiler tarafından yapılabilir.");
        }

        var student = await _repo.FindStudentByIdAsync(ogrenciId);
        if (student is null)
            return new(false, StatusCodes.Status404NotFound, "Öğrenci kaydı bulunamadı.");

        var existingUser = await _repo.FindStudentUserAsync(student.OgrenciID, student.OgrenciNo);
        await _repo.ClearStudentPasswordAsync(student, existingUser);

        var detail = $"Öğrenci şifresi sıfırlandı (şifresiz duruma getirildi). OgrenciID={student.OgrenciID}; OgrenciNo={student.OgrenciNo}; AdSoyad={student.Ad} {student.Soyad}";
        await _audit.WriteAsync(new AuditEntry(
            "ADMIN_STUDENT_PASSWORD_RESET",
            actor.KullaniciID,
            actor.KullaniciAdi,
            actor.Rol,
            reqCtx.Endpoint,
            reqCtx.HttpMethod,
            StatusCodes.Status200OK,
            detail,
            reqCtx.IpAdresi,
            _timeProvider.GetLocalNow().DateTime));

        _logger?.LogInformation(
            "Yönetici öğrenci şifresini sıfırladı. Admin='{Admin}', OgrenciID={OgrenciId}, OgrenciNo='{OgrenciNo}'",
            actor.KullaniciAdi, student.OgrenciID, student.OgrenciNo);

        return new(
            Succeeded: true,
            StatusCode: StatusCodes.Status200OK,
            ErrorMessage: null,
            OgrenciID: student.OgrenciID,
            OgrenciNo: student.OgrenciNo,
            MustChangePassword: false,
            SifreTanimli: false,
            Message: $"{student.OgrenciNo} ({student.Ad} {student.Soyad}) öğrencisinin şifresi sıfırlandı. Öğrenci artık şifresiz durumdadır.");
    }
}

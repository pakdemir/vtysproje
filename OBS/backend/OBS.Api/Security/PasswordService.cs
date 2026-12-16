using System.Security.Cryptography;
using System.Text;

namespace OBS.Api.Security;

public sealed record PasswordPolicyResult(bool IsValid, string? ErrorMessage);

public static class PasswordService
{
    // Sabit maliyetli zamanlama eşitlemesi (kullanıcı adı taramasına karşı)
    private static readonly string DummyBcryptHash = BCrypt.Net.BCrypt.HashPassword("ObsDummyTimingGuard#2026");

    public static string NormalizeUsername(string? value) =>
        (value ?? string.Empty).Trim().Normalize(NormalizationForm.FormC);

    public static string NormalizePassword(string? value) =>
        (value ?? string.Empty).Normalize(NormalizationForm.FormC);

    public static PasswordPolicyResult ValidateNewPassword(string? password)
    {
        var normalized = NormalizePassword(password);
        if (normalized.Length < 8)
            return new(false, "Yeni şifre en az 8 karakter olmalıdır.");
        if (!normalized.Any(char.IsUpper))
            return new(false, "Yeni şifre en az bir büyük harf içermelidir.");
        if (!normalized.Any(char.IsLower))
            return new(false, "Yeni şifre en az bir küçük harf içermelidir.");
        if (!normalized.Any(char.IsDigit))
            return new(false, "Yeni şifre en az bir rakam içermelidir.");
        return new(true, null);
    }

    public static string HashPassword(string password)
    {
        var normalized = NormalizePassword(password);
        return BCrypt.Net.BCrypt.HashPassword(normalized);
    }

    public static void PerformDummyVerify()
    {
        try
        {
            BCrypt.Net.BCrypt.Verify("ObsDummyTimingCheck#0000", DummyBcryptHash);
        }
        catch
        {
            // Yalnızca zamanlama eşitlemesi için kullanılır.
        }
    }

    public static bool VerifyPassword(string? password, string? storedHash)
    {
        if (string.IsNullOrEmpty(password) || string.IsNullOrWhiteSpace(storedHash))
        {
            PerformDummyVerify();
            return false;
        }

        var normalized = NormalizePassword(password);
        if (storedHash.Length == 64 && storedHash.All(Uri.IsHexDigit))
        {
            var sha = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(normalized)));
            return CryptographicOperations.FixedTimeEquals(
                Encoding.ASCII.GetBytes(sha.ToUpperInvariant()),
                Encoding.ASCII.GetBytes(storedHash.ToUpperInvariant()));
        }

        try
        {
            return BCrypt.Net.BCrypt.Verify(normalized, storedHash);
        }
        catch
        {
            return false;
        }
    }
}

using OBS.Api.Security;
using Xunit;

namespace OBS.Api.Tests;

public sealed class PasswordServiceTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Abc1234")]      // 7 karakter
    [InlineData("parola123")]    // büyük harf yok
    [InlineData("PAROLA123")]    // küçük harf yok
    [InlineData("ParolaTest")]   // rakam yok
    public void ValidateNewPassword_RejectsWeakPasswords(string? candidate)
    {
        var result = PasswordService.ValidateNewPassword(candidate);
        Assert.False(result.IsValid);
        Assert.False(string.IsNullOrWhiteSpace(result.ErrorMessage));
    }

    [Theory]
    [InlineData("Parola123")]
    [InlineData("GucluSifre2026!")]
    [InlineData("Örnek1234")]
    public void ValidateNewPassword_AcceptsCompliantPasswords(string candidate)
    {
        var result = PasswordService.ValidateNewPassword(candidate);
        Assert.True(result.IsValid);
        Assert.Null(result.ErrorMessage);
    }

    [Fact]
    public void HashPassword_UsesBcryptAndNeverStoresPlaintext()
    {
        const string plain = "DuzceObs2026";
        var hash = PasswordService.HashPassword(plain);

        Assert.NotEqual(plain, hash);
        Assert.DoesNotContain(plain, hash, StringComparison.OrdinalIgnoreCase);
        Assert.StartsWith("$2", hash);
        Assert.True(PasswordService.VerifyPassword(plain, hash));
        Assert.False(PasswordService.VerifyPassword("YanlisParola1", hash));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void VerifyPassword_ReturnsFalse_WhenStoredHashIsMissingOrNull(string? storedHash)
    {
        Assert.False(PasswordService.VerifyPassword("Herhangi1", storedHash));
    }
}

using OBS.Api.Security;
using Xunit;

namespace OBS.Api.Tests;

public sealed class AuthenticationServiceTests
{
    private sealed class InMemoryAuthUserRepo : IAuthUserRepository
    {
        private readonly Dictionary<string, UserAccount> _users = new(StringComparer.OrdinalIgnoreCase);

        public void Add(UserAccount user) => _users[user.KullaniciAdi] = user;

        public Task<UserAccount?> FindUserByUsernameAsync(string normalizedUsername)
        {
            _users.TryGetValue(normalizedUsername, out var user);
            return Task.FromResult(user);
        }
    }

    [Fact]
    public async Task Authenticate_FailsWithGenericCode_WhenPasswordIsEmpty()
    {
        var repo = new InMemoryAuthUserRepo();
        repo.Add(new UserAccount(10, "231002057", PasswordService.HashPassword("Ogrenci123"), "Student", true, false, 66));
        var svc = new AuthenticationService(repo);

        var outcome = await svc.AuthenticateAsync("231002057", "");

        Assert.False(outcome.Succeeded);
        Assert.Equal(AuthErrorCodes.AuthFailed, outcome.ErrorCode);
        Assert.Null(outcome.User);
    }

    [Fact]
    public async Task Authenticate_FailsWithGenericCode_WhenStudentHasNoPasswordDefined()
    {
        var repo = new InMemoryAuthUserRepo();
        repo.Add(new UserAccount(11, "231002060", null, "Student", true, false, 1));
        var svc = new AuthenticationService(repo);

        var outcome = await svc.AuthenticateAsync("231002060", "Herhangi1");

        Assert.False(outcome.Succeeded);
        Assert.Equal(AuthErrorCodes.AuthFailed, outcome.ErrorCode);
        Assert.Null(outcome.User);
    }

    [Fact]
    public async Task Authenticate_ReturnsIdenticalError_ForNonExistent_Passwordless_Inactive_AndWrongPassword()
    {
        var repo = new InMemoryAuthUserRepo();
        repo.Add(new UserAccount(1, "231002060", null, "Student", true, false, 1));
        repo.Add(new UserAccount(2, "231002061", PasswordService.HashPassword("DogruSifre1"), "Student", true, false, 2));
        repo.Add(new UserAccount(3, "231002062", PasswordService.HashPassword("DogruSifre1"), "Student", false, false, 3));
        var svc = new AuthenticationService(repo);

        var missingUser = await svc.AuthenticateAsync("999999999", "Yanlis123");
        var passwordlessUser = await svc.AuthenticateAsync("231002060", "Yanlis123");
        var wrongPassword = await svc.AuthenticateAsync("231002061", "Yanlis123");
        var inactiveUser = await svc.AuthenticateAsync("231002062", "DogruSifre1");

        Assert.All(new[] { missingUser, passwordlessUser, wrongPassword, inactiveUser }, o =>
        {
            Assert.False(o.Succeeded);
            Assert.Equal(AuthErrorCodes.AuthFailed, o.ErrorCode);
            Assert.Equal(wrongPassword.ErrorMessage, o.ErrorMessage);
        });
    }

    [Fact]
    public async Task Authenticate_Succeeds_WhenCredentialsAreValid()
    {
        var repo = new InMemoryAuthUserRepo();
        repo.Add(new UserAccount(5, "231002057", PasswordService.HashPassword("Duzce2026"), "Student", true, true, 66));
        var svc = new AuthenticationService(repo);

        var outcome = await svc.AuthenticateAsync("  231002057  ", "Duzce2026");

        Assert.True(outcome.Succeeded);
        Assert.NotNull(outcome.User);
        Assert.Equal("231002057", outcome.User!.KullaniciAdi);
        Assert.True(outcome.User.MustChangePassword);
    }
}

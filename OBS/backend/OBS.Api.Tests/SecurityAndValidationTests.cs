using Microsoft.Extensions.Configuration;
using OBS.Api.Security;
using Xunit;

namespace OBS.Api.Tests;

public sealed class SecurityAndValidationTests
{
    // --- 1.4 DersKayitCrudHelper ---

    [Fact]
    public void DersKayitCrudHelper_IncludesDonemId_AndBuildsTermScopedKayitIdLookup()
    {
        Assert.Contains("DonemID", DersKayitCrudHelper.AllowedColumns);

        var body = new Dictionary<string, object?>
        {
            ["OgrenciID"] = 66,
            ["DersID"] = 3,
            ["DonemID"] = 5,
            ["VizeNotu"] = 80,
            ["FinalNotu"] = 90
        };

        var plan = DersKayitCrudHelper.BuildInsertPlan(body);

        Assert.True(plan.IsValid);
        Assert.Equal(66, plan.OgrenciID);
        Assert.Equal(3, plan.DersID);
        Assert.Equal(5, plan.DonemID);
        Assert.NotNull(plan.Sql);
        Assert.Contains("DonemID", plan.Sql);
        Assert.Contains("@LookupDonemID", plan.Sql);
        Assert.Contains("OUTPUT inserted.KayitID", plan.Sql);
        Assert.DoesNotContain("SCOPE_IDENTITY()", plan.Sql);
    }

    [Fact]
    public void DersKayitCrudHelper_RejectsMissingRequiredFields_OrInvalidDonemId()
    {
        var missingDers = DersKayitCrudHelper.BuildInsertPlan(new Dictionary<string, object?> { ["OgrenciID"] = 66 });
        Assert.False(missingDers.IsValid);

        var invalidDonem = DersKayitCrudHelper.BuildInsertPlan(new Dictionary<string, object?>
        {
            ["OgrenciID"] = 66,
            ["DersID"] = 3,
            ["DonemID"] = "abc"
        });
        Assert.False(invalidDonem.IsValid);
    }

    [Fact]
    public void DersKayitCrudHelper_UsesOneResolvedTermForInsert_AndReturnsInsertedId()
    {
        var explicitTerm = DersKayitCrudHelper.BuildInsertPlan(new Dictionary<string, object?>
        {
            ["OgrenciID"] = 66, ["DersID"] = 3, ["DonemID"] = 5, ["VizeNotu"] = 70
        });
        var implicitTerm = DersKayitCrudHelper.BuildInsertPlan(new Dictionary<string, object?>
        {
            ["OgrenciID"] = 66, ["DersID"] = 3, ["FinalNotu"] = 80
        });

        Assert.Equal(5, explicitTerm.DonemID);
        Assert.Null(implicitTerm.DonemID);
        Assert.Contains("WHERE Aktif = 1", implicitTerm.Sql);
        Assert.Contains("VALUES (@LookupOgrenciID, @LookupDersID, @ResolvedDonemID", implicitTerm.Sql);
        Assert.Contains("OUTPUT inserted.KayitID", implicitTerm.Sql);
        Assert.Contains("THROW 51001", implicitTerm.Sql);
        Assert.Contains("THROW 51002", implicitTerm.Sql);
        Assert.DoesNotContain("SELECT TOP 1 KayitID", implicitTerm.Sql);
    }

    [Fact]
    public void CsvLineParser_RejectsMalformedQuotes_AndParsesOptionalSeventhField()
    {
        Assert.False(CsvLineParser.TryParseLine("231002088;Ali;Yilmaz;ali@example.com;05551234567;3;\"2", ';', out _));
        Assert.True(CsvLineParser.TryParseLine("231002088;Ali;Yilmaz;ali@example.com;05551234567;3;2", ';', out var fields));
        Assert.Equal(7, fields.Length);
        Assert.Equal("2", fields[6]);
    }

    // --- 2.1 TokenVersionValidator ---

    [Fact]
    public void TokenVersionValidator_AcceptsMatchingActiveToken()
    {
        var decision = TokenVersionValidator.Validate("3", isActive: true, dbTokenVersion: 3);
        Assert.True(decision.IsValid);
        Assert.Null(decision.FailureReason);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-a-number")]
    public void TokenVersionValidator_RejectsMissingOrUnparseableTokenVersion(string? claimValue)
    {
        var decision = TokenVersionValidator.Validate(claimValue, isActive: true, dbTokenVersion: 1);
        Assert.False(decision.IsValid);
        Assert.False(string.IsNullOrWhiteSpace(decision.FailureReason));
    }

    [Fact]
    public void TokenVersionValidator_RejectsStaleTokenVersion_AndInactiveUser()
    {
        var stale = TokenVersionValidator.Validate("1", isActive: true, dbTokenVersion: 2);
        Assert.False(stale.IsValid);

        var inactive = TokenVersionValidator.Validate("2", isActive: false, dbTokenVersion: 2);
        Assert.False(inactive.IsValid);
    }

    // --- 2.2 StartupAccountSeeder ---

    private sealed class InMemoryStartupAccountRepo : IStartupAccountRepository
    {
        public Dictionary<string, UserAccount> Users { get; } = new(StringComparer.OrdinalIgnoreCase);
        public int CreateCalls { get; private set; }

        public Task<UserAccount?> FindByUsernameAsync(string normalizedUsername)
        {
            Users.TryGetValue(normalizedUsername, out var user);
            return Task.FromResult(user);
        }

        public Task CreateUserAsync(string normalizedUsername, string passwordHash, string role)
        {
            CreateCalls++;
            Users[normalizedUsername] = new UserAccount(Users.Count + 1, normalizedUsername, passwordHash, role, true, false, null);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task StartupAccountSeeder_CreatesMissingAccount_AndPreservesExistingPassword()
    {
        var repo = new InMemoryStartupAccountRepo();
        var customHash = PasswordService.HashPassword("OzelAdminParola2026!");
        repo.Users["admin"] = new UserAccount(1, "admin", customHash, "Admin", true, false, null);

        var seeder = new StartupAccountSeeder(repo);

        var adminCreated = await seeder.EnsureAccountExistsAsync("admin", "Admin123!", "Admin");
        var staffCreated = await seeder.EnsureAccountExistsAsync("kullanici", "Admin123!", "Staff");

        Assert.False(adminCreated);
        Assert.Equal(customHash, repo.Users["admin"].SifreHash);
        Assert.True(PasswordService.VerifyPassword("OzelAdminParola2026!", repo.Users["admin"].SifreHash));

        Assert.True(staffCreated);
        Assert.Equal(1, repo.CreateCalls);
        Assert.True(repo.Users.ContainsKey("kullanici"));
        Assert.True(PasswordService.VerifyPassword("Admin123!", repo.Users["kullanici"].SifreHash));
    }

    // --- 2.5 UserCreationService ---

    private sealed class InMemoryUserCreationRepo : IUserCreationRepository
    {
        public HashSet<string> ExistingUsernames { get; } = new(StringComparer.OrdinalIgnoreCase);
        public Dictionary<int, string> StudentsById { get; } = new();
        public HashSet<int> ExistingStudentAccounts { get; } = new();
        public List<(string Username, string Role, int? OgrenciId, bool MustChange)> Created { get; } = new();

        public Task<bool> UsernameExistsAsync(string normalizedUsername) =>
            Task.FromResult(ExistingUsernames.Contains(normalizedUsername));

        public Task<int?> FindStudentIdByIdAsync(int ogrenciId) =>
            Task.FromResult<int?>(StudentsById.ContainsKey(ogrenciId) ? ogrenciId : null);

        public Task<int?> FindStudentIdByNumberAsync(string ogrenciNo)
        {
            var match = StudentsById.FirstOrDefault(kv => string.Equals(kv.Value, ogrenciNo, StringComparison.OrdinalIgnoreCase));
            return Task.FromResult<int?>(match.Key > 0 ? match.Key : null);
        }

        public Task<bool> StudentAccountExistsAsync(int ogrenciId) =>
            Task.FromResult(ExistingStudentAccounts.Contains(ogrenciId));

        public Task<int> CreateUserAsync(string normalizedUsername, string passwordHash, string role, int? ogrenciId, bool mustChangePassword)
        {
            ExistingUsernames.Add(normalizedUsername);
            if (ogrenciId.HasValue) ExistingStudentAccounts.Add(ogrenciId.Value);
            Created.Add((normalizedUsername, role, ogrenciId, mustChangePassword));
            return Task.FromResult(Created.Count + 10);
        }
    }

    [Fact]
    public async Task UserCreationService_EnforcesPasswordPolicy_DuplicateCheck_AndStudentLink()
    {
        var repo = new InMemoryUserCreationRepo();
        repo.ExistingUsernames.Add("mevcut");
        repo.StudentsById[66] = "231002057";
        var svc = new UserCreationService(repo);

        var weak = await svc.CreateAsync("yeniuser", "zayif", "Staff");
        Assert.False(weak.Succeeded);
        Assert.Equal(400, weak.StatusCode);

        var duplicate = await svc.CreateAsync("mevcut", "GucluParola2026", "Staff");
        Assert.False(duplicate.Succeeded);
        Assert.Equal(409, duplicate.StatusCode);

        var orphanStudent = await svc.CreateAsync("231002999", "GucluParola2026", "Student");
        Assert.False(orphanStudent.Succeeded);
        Assert.Equal(400, orphanStudent.StatusCode);

        var validStudent = await svc.CreateAsync("231002057", "GucluParola2026", "Student");
        Assert.True(validStudent.Succeeded);
        Assert.Equal(200, validStudent.StatusCode);
        Assert.Single(repo.Created);
        Assert.Equal(66, repo.Created[0].OgrenciId);
        Assert.True(repo.Created[0].MustChange);

        var secondAccountForSameStudent = await svc.CreateAsync("baska_ad", "GucluParola2026", "Student", ogrenciId: 66);
        Assert.False(secondAccountForSameStudent.Succeeded);
        Assert.Equal(409, secondAccountForSameStudent.StatusCode);
    }

    // --- 2.6 StudentCrudValidator ---

    private sealed class InMemoryStudentValidationRepo : IStudentValidationRepository
    {
        public HashSet<int> Departments { get; } = new() { 1, 3 };
        public List<(int Id, string No, string Email)> Students { get; } = new()
        {
            (66, "231002057", "ayca@ogr.duzce.edu.tr")
        };
        public List<(int? OgrenciId, string Username)> Users { get; } = new()
        {
            (66, "231002057"),
            (null, "231002099")
        };

        public Task<bool> DepartmentExistsAsync(int bolumId) => Task.FromResult(Departments.Contains(bolumId));

        public Task<bool> StudentNumberExistsAsync(string ogrenciNo, int? excludeOgrenciId) =>
            Task.FromResult(Students.Any(s => s.No == ogrenciNo && (!excludeOgrenciId.HasValue || s.Id != excludeOgrenciId.Value)));

        public Task<bool> UsernameExistsForOtherStudentAsync(string ogrenciNo, int? excludeOgrenciId) =>
            Task.FromResult(Users.Any(u => u.Username == ogrenciNo && (!excludeOgrenciId.HasValue || u.OgrenciId != excludeOgrenciId.Value)));

        public Task<bool> EmailExistsAsync(string email, int? excludeOgrenciId) =>
            Task.FromResult(Students.Any(s => string.Equals(s.Email, email, StringComparison.OrdinalIgnoreCase) && (!excludeOgrenciId.HasValue || s.Id != excludeOgrenciId.Value)));
    }

    [Fact]
    public async Task StudentCrudValidator_RejectsInvalidAndConflictingFields_AndAllowsValidCreateOrSelfUpdate()
    {
        var repo = new InMemoryStudentValidationRepo();
        var validator = new StudentCrudValidator(repo);

        var badNo = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "12345",
            ["BolumID"] = 3,
            ["Ad"] = "Ali",
            ["Soyad"] = "Yılmaz",
            ["Email"] = "ali@ogr.duzce.edu.tr"
        });
        Assert.False(badNo.IsValid);
        Assert.Equal(400, badNo.StatusCode);

        var badPhone = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002088",
            ["BolumID"] = 3,
            ["Ad"] = "Ali",
            ["Soyad"] = "Yılmaz",
            ["Email"] = "ali@ogr.duzce.edu.tr",
            ["Telefon"] = "12345"
        });
        Assert.False(badPhone.IsValid);
        Assert.Equal(400, badPhone.StatusCode);

        var dupNo = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002057",
            ["BolumID"] = 3,
            ["Ad"] = "Ali",
            ["Soyad"] = "Yılmaz",
            ["Email"] = "ali@ogr.duzce.edu.tr"
        });
        Assert.False(dupNo.IsValid);
        Assert.Equal(409, dupNo.StatusCode);

        var validCreate = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002088",
            ["BolumID"] = 3,
            ["Ad"] = "Ali",
            ["Soyad"] = "Yılmaz",
            ["Email"] = "ali@ogr.duzce.edu.tr",
            ["Telefon"] = "05551234567",
            ["Sinif"] = 2
        });
        Assert.True(validCreate.IsValid);
        Assert.Equal("231002088", validCreate.Data!.OgrenciNo);
        Assert.Equal((byte)2, validCreate.Data.Sinif);

        var existing = new StudentExistingValues(66, "231002057", 3, "Ayça", "Kurt", "ayca@ogr.duzce.edu.tr", null, null, 3);
        var selfUpdate = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002057",
            ["Email"] = "ayca@ogr.duzce.edu.tr",
            ["Ad"] = "Ayça Melek"
        }, existing);
        Assert.True(selfUpdate.IsValid);
        var overlongName = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002089", ["BolumID"] = 3, ["Ad"] = new string('A', 61),
            ["Soyad"] = "Test", ["Email"] = "new@ogr.duzce.edu.tr", ["Sinif"] = 2
        });
        Assert.False(overlongName.IsValid);

        var badEmail = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002089", ["BolumID"] = 3, ["Ad"] = "Ali",
            ["Soyad"] = "Test", ["Email"] = "not-an-email"
        });
        Assert.False(badEmail.IsValid);

        var badClass = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002089", ["BolumID"] = 3, ["Ad"] = "Ali",
            ["Soyad"] = "Test", ["Email"] = "new@ogr.duzce.edu.tr", ["Sinif"] = 7
        });
        Assert.False(badClass.IsValid);

        var duplicateEmail = await validator.ValidateAsync(new Dictionary<string, object?>
        {
            ["OgrenciNo"] = "231002089", ["BolumID"] = 3, ["Ad"] = "Ali",
            ["Soyad"] = "Test", ["Email"] = "AYCA@OGR.DUZCE.EDU.TR"
        });
        Assert.False(duplicateEmail.IsValid);
        Assert.Equal(409, duplicateEmail.StatusCode);
        Assert.Equal("Ayça Melek", selfUpdate.Data!.Ad);
    }

    // --- 2.7 CsvLineParser & ImportErrorMapper ---

    [Fact]
    public void CsvLineParser_ParsesQuotedDelimitersAndEscapedQuotes()
    {
        var line = "\"231002088\";\"Ali;Veli\";\"Yılmaz \"\"Jr\"\"\";\"ali@ogr.duzce.edu.tr\";\"05551234567\";\"3\"";
        var delimiter = CsvLineParser.DetectDelimiter("OgrenciNo;Ad;Soyad;Email;Telefon;BolumID");
        var cols = CsvLineParser.ParseLine(line, delimiter);

        Assert.Equal(';', delimiter);
        Assert.Equal(6, cols.Length);
        Assert.Equal("231002088", cols[0]);
        Assert.Equal("Ali;Veli", cols[1]);
        Assert.Equal("Yılmaz \"Jr\"", cols[2]);
        Assert.Equal("ali@ogr.duzce.edu.tr", cols[3]);
        Assert.Equal("05551234567", cols[4]);
        Assert.Equal("3", cols[5]);
    }

    [Fact]
    public void ImportErrorMapper_HidesRawExceptionDetails_AndReturnsSafeMessage()
    {
        var ex = new InvalidOperationException("Violation of UNIQUE KEY constraint 'UQ_OGRENCI_Email' on table dbo.OGRENCI.");
        var safeMsg = ImportErrorMapper.ToSafeMessage(ex);

        Assert.DoesNotContain("UQ_OGRENCI_Email", safeMsg);
        Assert.DoesNotContain("dbo.OGRENCI", safeMsg);
        Assert.False(string.IsNullOrWhiteSpace(safeMsg));
    }

    // --- 3.1 JwtKeyResolver ---

    [Fact]
    public void JwtKeyResolver_ReadsKeyFromConfiguration_AndRejectsMissingOrInsecureValues()
    {
        var validConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "SuperSecretRandomKeyFromEnvVar_2026_AtLeast32Bytes!"
            })
            .Build();

        var resolved = JwtKeyResolver.ResolveSigningKey(validConfig, "Production");
        Assert.Equal("SuperSecretRandomKeyFromEnvVar_2026_AtLeast32Bytes!", resolved);

        var emptyConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Key"] = "" })
            .Build();
        Assert.Throws<InvalidOperationException>(() => JwtKeyResolver.ResolveSigningKey(emptyConfig, "Production"));

        var shortConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Key"] = "too-short" })
            .Build();
        Assert.Throws<InvalidOperationException>(() => JwtKeyResolver.ResolveSigningKey(shortConfig, "Production"));

        var devMarkerInProd = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Key"] = "OBS-LOCAL-DEV-ONLY-DO-NOT-USE-IN-PROD-2026" })
            .Build();
        Assert.Throws<InvalidOperationException>(() => JwtKeyResolver.ResolveSigningKey(devMarkerInProd, "Production"));
        Assert.Equal("OBS-LOCAL-DEV-ONLY-DO-NOT-USE-IN-PROD-2026", JwtKeyResolver.ResolveSigningKey(devMarkerInProd, "Development"));
    }
}

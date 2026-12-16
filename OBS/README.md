# Öğrenci Bilgi Sistemi (OBS)

ASP.NET Core Web API (.NET 8), Dapper ile SQL Server erişimi ve React/Vite arayüzü kullanan dönem projesi.

## Gereksinimler

- .NET 8 SDK
- Node.js ve npm
- SQL Server varsayılan instance (`MSSQLSERVER`) veya uygun yerel instance ve Windows kimlik doğrulama
- `sqlcmd` veya SQL Server Management Studio

## Kurulum ve çalıştırma

1. SQL Server hizmetinin çalıştığını doğrulayın. Bu bilgisayarda `MSSQLSERVER` hizmeti kullanılıyor. Connection string `backend/OBS.Api/appsettings.json` içinde `Server=localhost;Database=OBSDB;Trusted_Connection=True;TrustServerCertificate=True;` şeklindedir.
2. Proje kökünden veritabanı scriptlerini bu sırayla, her dosya için ayrı komutla çalıştırın:

   ```powershell
   sqlcmd -S localhost -f 65001 -E -b -i database/01_schema.sql
   sqlcmd -S localhost -f 65001 -E -b -i database/02_triggers.sql
   sqlcmd -S localhost -f 65001 -E -b -i database/03_procedures.sql
   sqlcmd -S localhost -f 65001 -E -b -i database/04_seed.sql
   ```

   Şema ve seed scriptleri tekrar çalıştırılabilir. `-b` SQL hatasında sıfır dışı çıkış kodu üretir.
3. Backend'i başlatın:

   ```powershell
   cd backend/OBS.Api
   dotnet restore
   dotnet run
   ```

   API `http://localhost:5280` adresinde dinler. HTTP denetimi `GET /api/health`, SQL/OBSDB denetimi `GET /api/health/database`, giriş `POST /api/auth/login` adresindedir. SQL sağlık denetimi bağlantı dizesi veya sunucu ayrıntısı döndürmez; hata ayrıntıları backend konsoluna yazılır. API hata yanıtları stack trace içermez.
4. İkinci terminalde frontend'i başlatın:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Arayüz `http://localhost:5273` adresindedir. Vite `strictPort` ile sabitlenmiştir; port doluysa başlangıç hata verir ve başka porta geçmez. API adresi `frontend/.env` içindeki `VITE_API_URL` ile belirlenir. CORS yalnızca `http://localhost:5273` kaynağına açıktır.


### Tek komutla arka planda başlatma

Proje kökünde `.\baslat.ps1` çalıştırın. Script önce 5273 ve 5280 portlarını kontrol eder; dolu portları kullanan hiçbir süreci kapatmaz. Backend ve frontend'i gizli süreçler olarak başlatır, PID'leri `logs/processes.json` dosyasına ve çıktıları `logs/*.log` dosyalarına yazar. Sağlık kontrolü backend HTTP'ini doğrular; SQL erişimi ve admin login için ayrıca veritabanı bağlantısı gerekir.

## Örnek giriş ve API

- Yönetici: `admin / Admin123!`
- Normal kullanıcı: `kullanici / Admin123!`
- Giriş gövdesi: `{"kullaniciAdi":"admin","sifre":"Admin123!"}`
- CSV örneği: `docs/ornek_ogrenci.csv`

İlk kurulumdan sonra yönetici parolasını değiştirin ve `Jwt:Key` değerini güvenli, rastgele bir anahtarla değiştirin. Seed hesapları backend açılışında BCrypt ile oluşturulur veya doğrulanır; kullanıcı yönetiminden oluşturulan parolalar da BCrypt biçiminde saklanır.

## SQL tasarım notları

- Script sırası: `01_schema.sql` (veritabanı, tablolar, ilişkiler ve indeksler), `02_triggers.sql`, `03_procedures.sql`, `04_seed.sql`.
- ER tanımında `DERS.ProgramID`, `DERS_PROGRAMI.ProgramID` alanına bağlanır; bu nedenle bir ders programı satırı, ders satırından önce oluşturulmalıdır.
- Seed verileri doğal anahtarlarla eşleşen satırları tekrar eklemez. Admin ve örnek kullanıcı BCrypt ile backend başlangıcında oluşturulur/doğrulanır.
- SQL yedekleme klasörü `Yedekleme:Klasor` ayarındadır. SQL Server servis hesabının klasöre yazma/okuma izni olmalıdır.

## Port çakışması

OBS yalnızca frontend `http://localhost:5273`, backend `http://localhost:5280` portlarını kullanır. Diğer projeler de kendi sabit port çiftlerini kullanmalıdır; aynı origin/portu paylaşmayın. OBS bu portlardan biri doluysa alternatif porta kaçmaz ve başlangıcı hata ile durdurur.

Port sahiplerini PowerShell'de `Get-NetTCPConnection -State Listen -LocalPort 5280,5273` ile kontrol edin. OBS başka uygulamanın işlemini otomatik kapatmaz. Vite 5273 doluysa `strictPort` nedeniyle hata verir; portu kullanan uygulamayı siz durdurduktan sonra yeniden başlatın.
## Bu çalışma ortamındaki test sonuçları

- Frontend 
pm run build: başarılı.
- Backend dotnet run: NuGet kaynağı TLS/kimlik doğrulama hatası (NU1301) nedeniyle paketleri geri yükleyemedi.
- SQL Server: MSSQLSERVER hizmeti çalışıyor; yerel sqlcmd/SqlClient bağlantısı bu ortamda TLS/credential hatası verdi. Bu nedenle OBSDB scriptleri ve giriş/list API testleri tamamlanamadı.

## Son bağlantı tanısı

2026-11-19 tarihli yerel kontrolde `dotnet build --no-restore` başarılı oldu (0 uyarı, 0 hata) ve API `http://localhost:5280` adresinde çalıştı. Giriş isteğinin önceki backend logundaki gerçek SQL hatası `4060`: `Cannot open database "OBSDB" requested by the login`. Bu hata OBSDB'nin bulunmaması veya Windows kimliğinin veritabanını açma yetkisinin olmaması durumlarından kaynaklanabilir. Ardından yapılan yeni `master` sağlık denetiminde SQL istemcisi `The instance of SQL Server ... requires encryption but this machine does not support it` hatası verdi; `sqlcmd` ODBC 17 istemcisi de TLS/credential hatasıyla bağlanamadı. Dolayısıyla bu ortamda OBSDB'nin varlığı, tabloları ve admin satırı bağımsız sorguyla doğrulanamadı; scriptler çalıştırılmadı ve mevcut veriye dokunulmadı. SQL Server Configuration Manager'da çalışan instance'ın TLS/sertifika (Force Encryption) yapılandırmasını ve Windows kullanıcısının OBSDB erişimini düzeltip `GET /api/health/database` yanıtı `sqlServerErisilebilir:true` olana kadar login kullanılamaz. Veritabanı sağlık denetimi bağlantı yokken veritabanı varlığını `null` (bilinmiyor) döndürür. Son testte login 500 yanıtı stack trace göstermiyor; ayrıntı yalnızca `logs/api.out.log` içinde tutuluyor.
- Kullanıcı/parola doğrulaması, CRUD, rapor, import/export ve yedekleme için backend ve veritabanı erişimi gerekir.

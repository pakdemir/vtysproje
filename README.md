# Öğrenci Bilgi Sistemi (OBS) - Veritabanı Dönem Projesi

Bu proje, üniversite düzeyinde öğrenci, akademisyen, bölüm, ders kayıtları, haftalık programlar, notlandırma, raporlama ve veritabanı yönetim süreçlerini kapsayan, **sıfırdan geliştirilmiş, üretime hazır ve eksiksiz bir Öğrenci Bilgi Sistemi (OBS)** uygulamasıdır.

---

## 📌 Hızlı Başlangıç

Sistemi tek tıkla başlatmak için `baslat.bat` dosyasına çift tıklayabilir veya proje kök dizininde PowerShell betiğini çalıştırabilirsiniz:

```powershell
# Proje kök dizininde (C:\Projects\OBS)
.\baslat.ps1
```

Visual Studio / Rider üzerinden backend projesini açmak için kök dizindeki `OBS.sln` çözüm dosyasını kullanabilirsiniz.

Bu betik sırasıyla:
1. SQL Server (`MSSQLSERVER`) servisinin durumunu kontrol eder ve gerekiyorsa başlatır.
2. Port çakışmalarını önler (Backend: `5280`, Frontend: `5273`).
3. Frontend bağımlılıklarını (`node_modules`) kontrol eder.
4. Backend API'yi ayrı bir pencerede başlatır.
5. React/Vite arayüzünü ayrı bir pencerede başlatır.
6. Hem Backend hem Frontend servislerinin hazır olduğunu doğrulayıp varsayılan tarayıcınızda `http://localhost:5273` adresini açar.

### Uygulamayı Durdurma
Uygulamayı güvenli şekilde sonlandırmak için `durdur.bat` dosyasına çift tıklayabilir veya aşağıdaki komutu çalıştırabilirsiniz:
```powershell
.\durdur.ps1
```
> **Önemli Not:** `durdur.ps1` betiği yalnızca OBS projesine ait olan **5280** ve **5273** portlarındaki süreçleri kapatır. Bilgisayarınızdaki diğer portlara (örneğin 5173 veya 5000) kesinlikle dokunmaz.

---

## 🔑 Varsayılan Kullanıcı Hesapları

Sistemde iki farklı rol ve yetki seviyesi tanımlanmıştır:

| Rol | Kullanıcı Adı | Şifre | Yetkiler |
| :--- | :--- | :--- | :--- |
| **Yönetici (Admin)** | `admin` | `Admin123!` | Tüm modüllerde tam yetki (Ekleme, Silme, Güncelleme, Okuma), Kullanıcı Yönetimi, Veritabanı Yedekleme & Geri Yükleme. |
| **Standart Kullanıcı** | `kullanici` | `Kullanici123!` | Bilgi görüntüleme, filtreleme ve rapor alma (Salt Okunur). Kayıt ekleme veya silme hakları kısıtlanmıştır. |

---

## 🌐 Sabit Port ve URL Bilgileri

* **Önyüz (Frontend):** [http://localhost:5273](http://localhost:5273)
* **Sunucu (Backend API):** [http://localhost:5280/api](http://localhost:5280/api)
* **Swagger API Dokümantasyonu:** [http://localhost:5280/swagger](http://localhost:5280/swagger)
* **Veritabanı Yedek Dizini:** `C:\OBS_Yedek\`

---

## 🛠 Kullanılan Teknolojiler

### 1. Veritabanı Katmanı (Database)
- **Microsoft SQL Server 2025 Developer Edition**
- Doğrudan T-SQL ile tasarlanmış 11 ilişkisel tablo, Birincil ve Yabancı Anahtarlar (PK/FK), Kontrol Kısıtlamaları (CHECK), Benzersizlik Kısıtlamaları (UNIQUE) ve İndeksler (Indexes).
- İş mantığını yürüten 4 adet **Tetikleyici (Trigger)** ve 8 adet **Saklı Yordam (Stored Procedure)**.

### 2. Sunucu Katmanı (Backend)
- **.NET 8.0 ASP.NET Core Web API**
- **Dapper & Microsoft.Data.SqlClient:** Saf SQL ve saklı yordam çağrıları (ORM/EF Core kullanılmamıştır).
- **Kimlik Doğrulama:** JWT (JSON Web Token) & `BCrypt.Net-Next` ile tuzlanmış parola güvenliği.
- **Raporlama:**
  - `QuestPDF (2024.12.1)`: Türkçe karakter destekli profesyonel PDF transkript ve çizelge üretimi.
  - `ClosedXML (0.105.1)`: Şekillendirilmiş, başlıklı Excel (.xlsx) dosya üretimi.
- **Veri Aktarımı:** `CsvHelper (33.0.1)`: Toplu öğrenci yükleme ve veri doğrulama motoru.

### 3. İstemci Katmanı (Frontend)
- **React 18** + **Vite 6** (Modern, hızlı SPA mimarisi).
- **React Router v6**: Korumalı (Protected) rotalar ve rol tabanlı yönlendirme.
- **Axios**: Yetkilendirme token'ı enjeksiyonu ve merkezi hata yakalama mekanizması.
- **Lucide React**: Kurumsal ve akademik arayüz simgeleri.
- **@fontsource/inter**: Yerel yüklenen, Türkçe (latin-ext) destekli tipografi.

---

## 🗄 Veritabanı Mimarisi

### Tablolar (11 Adet)
1. `FAKULTE`: Üniversite fakülte bilgileri.
2. `BOLUM`: Fakültelere bağlı akademik bölümler.
3. `AKADEMISYEN`: Bölüm öğretim elemanları ve unvanları.
4. `OGRENCI`: Öğrenci temel kayıtları, TCKN, sınıf ve danışman bilgileri.
5. `DONEM`: Akademik yıl ve yarıyıllar (Güz, Bahar, Yaz).
6. `DERS`: Açılan dersler, kredileri, AKTS değerleri ve kontenjanlar.
7. `DERS_PROGRAMI`: Haftalık gün, saat aralığı ve derslik çizelgesi.
8. `DERS_KAYIT`: Öğrenci ders seçimleri, sınav notları (Vize, Final) ve harf notları.
9. `KULLANICI`: Sistem kullanıcıları, rol tanımları ve şifre hash'leri.
10. `KULLANICI_YETKI`: Modül bazlı granüler CRUD yetkileri.
11. `SILINEN_KAYITLAR`: Denetim izi (Audit log); silinen tüm öğrenci, ders ve kayıtların JSON yedeği.

### Tetikleyiciler (Triggers - 4 Adet)
1. **`trg_DersKayit_HarfNotuHesapla`** (AFTER INSERT, UPDATE):
   - Vize notunun %40'ı ile Final notunun %60'ını toplayarak ağırlıklı ortalamayı bulur.
   - 100'lük sistemi harf notuna (`AA`, `BA`, `BB`, `CB`, `CC`, `DC`, `DD`, `FF`) ve katsayıya (`4.00`, `3.50`... `0.00`) otomatik çevirir.
2. **`trg_DersKayit_InsteadOfInsert`** (INSTEAD OF INSERT):
   - Bir öğrencinin aynı yarıyılda aynı derse birden fazla kayıt yapmasını engeller (Mükerrer kayıt önleyici).
3. **`trg_Ogrenci_InsteadOfDelete`** (INSTEAD OF DELETE):
   - Bir öğrenci silinmek istendiğinde, bağlı ders kayıtlarını ve öğrenci verilerini `SILINEN_KAYITLAR` tablosuna `SESSION_CONTEXT(N'CurrentUser')` bilgisiyle JSON olarak arşivler; ardından ilişkili verileri kaskadlı olarak temizler.
4. **`trg_DersKayit_AfterDelete` & `trg_Ders_AfterDelete`** (AFTER DELETE):
   - Silinen ders ve kayıt bilgilerini denetim tablosuna loglar.

### Saklı Yordamlar (Stored Procedures - 8 Adet)
1. `sp_OgrenciAraAd`: Ada göre öğrenci arama ve filtreleme.
2. `sp_OgrenciAraSoyad`: Soyada göre öğrenci arama ve filtreleme.
3. `sp_OgrenciAraAdSoyad`: Ad ve soyada göre dinamik arama.
4. `sp_DersKayitRapor`: Dönem bazlı ders kayıt ve not listesi.
5. `sp_NotOrtalamasi`: Öğrencinin aldığı derslerin katsayı ve kredilerini ağırlıklandırarak **GANO (Genel Akademik Not Ortalaması)** hesaplar; iki sonuç kümesiyle transkript döner.
6. `sp_BolumIstatistik`: Bölüm bazında toplam öğrenci, akademisyen, açılan ders sayıları ve bölüm not ortalamasını hesaplar.
7. `sp_DersBasari`: Ders bazında geçen/kalan öğrenci sayılarını, sınıf ortalamasını ve yüzde cinsinden başarı oranını raporlar.
8. `sp_AkademisyenProgram`: Akademisyenlerin dönemlik haftalık ders programını gün ve saat sırasıyla listeler.

---

## 📊 5 Temel Rapor Modülü

1. **Öğrenci Arama ve Filtreleme Raporu:** Dinamik ada/soyada göre anlık listeleme, PDF ve Excel dışa aktarım.
2. **Öğrenci Transkripti ve GANO Raporu:** Öğrencinin aldığı dersler, notları, kredileri ve hesaplanmış GANO derecesi (Onur, Başarılı, vb.), tek tıkla resmi PDF transkript çıktısı.
3. **Bölüm Bazlı İstatistik Raporu:** Fakülte ve bölüm hiyerarşisinde öğrenci-öğretim elemanı oranları, açılan dersler ve akademik başarı ortalamaları.
4. **Ders Bazlı Başarı Raporu:** Derslerin başarı yüzdeleri, geçen ve kalan öğrenci sayıları, görsel başarı çubukları ile analiz.
5. **Akademisyen Haftalık Program Raporu:** Öğretim elemanlarının gün, saat ve derslik çizelgesi.

---

## 💾 Yedekleme ve Geri Yükleme

Uygulamanın **Veritabanı Yönetimi** ekranından:
- **Tek Tıkla Yedekleme:** SQL Server üzerinden anlık `.bak` yedeği alınır ve `C:\OBS_Yedek\` klasörüne zaman damgalı olarak kaydedilir.
- **Yedek Listesi & Bilgileri:** Mevcut yedek dosyalarının boyutu ve oluşturulma tarihleri listelenir.
- **Geri Yükleme (Restore):** Seçilen `.bak` dosyasından veritabanı aktif bağlantıları kapatılarak `WITH REPLACE` yöntemiyle güvenle geri yüklenir.

---

## 📂 Proje Dizin Yapısı

```
C:\Projects\OBS\
├── backend\
│   └── OBS.Api\
│       ├── Controllers\         # 14 adet Web API Denetleyicisi
│       ├── Data\                # Veritabanı bağlantı fabrikası ve tohumlayıcı
│       ├── Models\              # DTO ve varlık modelleri
│       ├── Services\            # PDF, Excel, CsvHelper ve Backup servisleri
│       ├── Properties\          # launchSettings.json (Port: 5280)
│       └── appsettings.json     # SQL bağlantı dizesi ve JWT ayarları
├── database\
│   ├── 01_schema.sql            # 11 tablo, PK/FK, kısıtlar ve indeksler
│   ├── 02_triggers.sql          # 4 iş mantığı tetikleyicisi
│   ├── 03_procedures.sql        # 8 saklı yordam
│   └── 04_seed.sql              # Gerçekçi Türkçe örnek veriler
├── frontend\
│   ├── src\
│   │   ├── api\client.js        # Axios istemcisi ve hata yakalama
│   │   ├── components\common\   # Navbar, Sidebar, Modal, Toast, Loading
│   │   ├── context\             # AuthContext (Oturum ve yetki yönetimi)
│   │   ├── pages\               # 10 CRUD sayfası, Kullanıcılar, Yedekleme
│   │   └── pages\reports\       # 5 Rapor sayfası (Transkript, İstatistikler)
│   ├── vite.config.js           # Sabit Port 5273 konfigürasyonu
│   └── package.json
├── docs\
│   ├── ER_SEMASI.md             # Mermaid şeması ve veri sözlüğü
│   ├── TEST_SONUCLARI.md        # 69 test maddesinin doğrulama tablosu
│   └── ornek_ogrenci.csv        # Örnek CSV içe aktarma şablonu
├── baslat.ps1                   # Sistemi otomatik başlatan betik
├── durdur.ps1                   # Port 5280 ve 5273 süreçlerini durduran betik
└── README.md                    # Bu dokümantasyon
```

---

## ❓ Sorun Giderme (FAQ)

1. **SQL Server SSPI / Bağlantı Hatası:**
   - SQL Server Developer sürümünde `localhost` yerine `.` kullanılması gerekmektedir. `appsettings.json` dosyasındaki bağlantı dizesi `Server=.;Database=OBSDB;Trusted_Connection=True;TrustServerCertificate=True;Encrypt=False;` olarak yapılandırılmıştır.
2. **PowerShell Betik İzni (Execution Policy):**
   - Betiklerin çalıştırılması engellenirse terminalde `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` komutunu çalıştırmanız yeterlidir.
3. **Port Kullanımı:**
   - Sistem portları sabit olarak Backend için **5280**, Frontend için **5273** olarak ayarlanmıştır. Portlar meşgulse `.\durdur.ps1` betiği bunları temizler.

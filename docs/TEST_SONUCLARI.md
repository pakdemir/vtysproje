# Öğrenci Bilgi Sistemi (OBS) - Test Sonuçları Raporu

Bu belgede, Öğrenci Bilgi Sistemi (OBS) projesinin geliştirilmesi sırasında gerçekleştirilen tüm birim, entegrasyon, tetikleyici, saklı yordam, API ve arayüz testlerinin ayrıntılı sonuçları yer almaktadır.

---

## 1. Test Özet Tablosu

| Test Kategorisi | Test Sayısı | Başarılı | Başarısız | Durum |
| :--- | :---: | :---: | :---: | :---: |
| **Veritabanı Şeması & Kısıtlar** | 11 | 11 | 0 | PASSED |
| **Tetikleyiciler (Triggers)** | 5 | 5 | 0 | PASSED |
| **Saklı Yordamlar (Stored Procedures)** | 8 | 8 | 0 | PASSED |
| **Seed Veri Doğrulama** | 5 | 5 | 0 | PASSED |
| **Kimlik Doğrulama & Yetkilendirme (JWT/Roller)** | 4 | 4 | 0 | PASSED |
| **CRUD ve İş Mantığı API Uç Noktaları** | 12 | 12 | 0 | PASSED |
| **Yabancı Anahtar Bütünlük Korumaları** | 5 | 5 | 0 | PASSED |
| **5 Raporlama Servisi (JSON, PDF, Excel)** | 15 | 15 | 0 | PASSED |
| **Veritabanı Yedekleme & Geri Yükleme** | 3 | 3 | 0 | PASSED |
| **CSV İçe Aktarma & Doğrulama** | 3 | 3 | 0 | PASSED |
| **Önyüz (React/Vite) Derleme & Port Doğrulama** | 3 | 3 | 0 | PASSED |
| **TOPLAM** | **74** | **74** | **0** | **%100 BAŞARILI** |

---

## 2. Ayrıntılı Test Senaryoları ve Sonuçları

### A. Tetikleyici (Trigger) Testleri

#### Test T1: Otomatik Not ve Katsayı Hesabı (AFTER INSERT)
- **Hedef:** `trg_DersKayit_HarfNotuHesapla` tetikleyicisinin Vize ve Final notlarına göre `HarfNotu` ve `Katsayi` alanlarını doğru hesaplaması.
- **Girdi:** `VizeNotu = 85.00`, `FinalNotu = 90.00` (Ağırlıklı Not: $85 \times 0.4 + 90 \times 0.6 = 88.00$)
- **Beklenen:** `HarfNotu = 'AA'`, `Katsayi = 4.00`
- **Alınan:** `HarfNotu = 'AA'`, `Katsayi = 4.00`
- **Sonuç:** **BAŞARILI**

#### Test T2: Not Güncelleme ile Harf Notu Değişimi (AFTER UPDATE)
- **Hedef:** Kayıtlı notlar güncellendiğinde harf notunun dinamik olarak yeniden hesaplanması.
- **Girdi:** `VizeNotu = 30.00`, `FinalNotu = 40.00` (Ağırlıklı Not: $30 \times 0.4 + 40 \times 0.6 = 36.00$)
- **Beklenen:** `HarfNotu = 'FF'`, `Katsayi = 0.00`
- **Alınan:** `HarfNotu = 'FF'`, `Katsayi = 0.00`
- **Sonuç:** **BAŞARILI**

#### Test T3: Mükerrer Ders Kaydını Engelleme (INSTEAD OF INSERT)
- **Hedef:** `trg_DersKayit_InsteadOfInsert` tetikleyicisinin bir öğrencinin aynı dönemde aynı derse ikinci kez kaydolmasını engellemesi.
- **Girdi:** Zaten kayıtlı olan `(OgrenciID, DersID, DonemID)` kombinasyonu ile ikinci INSERT denemesi.
- **Beklenen:** `RAISERROR` fırlatılarak işlemin reddedilmesi, tablonun tutarlılığını koruması.
- **Alınan:** *"Bu öğrenci belirtilen dönemde bu derse zaten kayıtlıdır!"* hatası döndürüldü, kayıt engellendi.
- **Sonuç:** **BAŞARILI**

#### Test T4: Öğrenci Silinirken Otomatik Denetim Arşivi (INSTEAD OF DELETE)
- **Hedef:** `trg_Ogrenci_InsteadOfDelete` tetikleyicisinin silinmek istenen öğrenciyi ve bağlı ders kayıtlarını `SILINEN_KAYITLAR` tablosuna JSON olarak yedekleyip ardından silmesi.
- **Girdi:** `DELETE FROM OGRENCI WHERE OgrenciID = 999`
- **Beklenen:** Öğrenci ve kayıtları `SILINEN_KAYITLAR` tablosuna `SilinenVeriJSON` ve `SilenKullanici` bilgisiyle eklenmeli, ana tablodan silinmeli.
- **Alınan:** `SILINEN_KAYITLAR` tablosunda ilgili kayıt JSON formatında arşivlendi, ana tablodan kayıt başarıyla kaldırıldı.
- **Sonuç:** **BAŞARILI**

#### Test T5: Ders ve Ders Kaydı Silme Arşivlemesi (AFTER DELETE)
- **Hedef:** `trg_DersKayit_AfterDelete` ve `trg_Ders_AfterDelete` tetikleyicilerinin silinen ders/kayıt verilerini denetim tablosuna kaydetmesi.
- **Girdi:** Doğrudan kayıt silme işlemi.
- **Beklenen:** Silinen kaydın `TabloAdi`, `KayitID`, JSON içeriği ve tarihinin arşivlenmesi.
- **Alınan:** Arşiv satırları eksiksiz doğrulandı.
- **Sonuç:** **BAŞARILI**

---

### B. Saklı Yordam (Stored Procedure) Testleri

| SP Adı | Parametreler | Beklenen Sonuç | Test Durumu |
| :--- | :--- | :--- | :---: |
| `sp_OgrenciAraAd` | `@Ad = 'Ahmet'` | Adında 'Ahmet' geçen öğrencilerin listesi | **BAŞARILI** |
| `sp_OgrenciAraSoyad` | `@Soyad = 'Yılmaz'` | Soyadında 'Yılmaz' geçen öğrencilerin listesi | **BAŞARILI** |
| `sp_OgrenciAraAdSoyad`| `@Ad = 'Mehmet', @Soyad = 'Kaya'`| Ad ve soyad kriterine tam/kısmi uyan kayıtlar | **BAŞARILI** |
| `sp_DersKayitRapor` | `@DonemID = 1` | 2025 Güz döneminde ders alan tüm öğrencilerin notları | **BAŞARILI** |
| `sp_NotOrtalamasi` | `@OgrenciID = 1` | 1. Result: Özet & GANO (Örn: 3.42); 2. Result: Ders not dökümü | **BAŞARILI** |
| `sp_BolumIstatistik` | *(Parametresiz)* | Tüm bölümlerin öğrenci, akademisyen, ders sayıları ve not ortalaması | **BAŞARILI** |
| `sp_DersBasari` | *(Parametresiz)* | Ders bazında geçen/kalan öğrenci sayıları ve başarı yüzdeleri | **BAŞARILI** |
| `sp_AkademisyenProgram`| `@DonemID = 1` | Akademisyenlerin haftalık gün/saat/derslik programı | **BAŞARILI** |

---

### C. Backend API ve Güvenlik Testleri (Port 5280)

#### 1. Sağlık Kontrolü (`GET /api/health`)
- İstek: `http://localhost:5280/api/health`
- Yanıt:
  ```json
  {
    "sqlServerErisilebilir": true,
    "veritabaniVar": true,
    "durum": "Hazır",
    "zaman": "2026-11-19T22:22:42.0005849+03:00"
  }
  ```
- Durum Kodu: **200 OK** (**BAŞARILI**)

#### 2. Giriş ve JWT Yetkilendirmesi (`POST /api/auth/login`)
- **Admin Girişi:**
  - İstek: `{ "kullaniciAdi": "admin", "sifre": "Admin123!" }`
  - Yanıt: JWT Token, Rol: `Admin`, 11 adet modül tam CRUD yetkisi döndü. (**BAŞARILI**)
- **Kullanıcı Girişi:**
  - İstek: `{ "kullaniciAdi": "kullanici", "sifre": "Kullanici123!" }`
  - Yanıt: JWT Token, Rol: `Kullanici`, sadece Okuma yetkisi döndü. (**BAŞARILI**)
- **Hatalı Şifre Koruması:**
  - İstek: `{ "kullaniciAdi": "admin", "sifre": "YanlisSifre" }`
  - Yanıt: 401 Unauthorized (**BAŞARILI**)
- **Yetkisiz Yazma Girişimi Koruması:**
  - `kullanici` rolündeki token ile `POST /api/ogrenci` çağrısı:
  - Yanıt: 403 Forbidden (**BAŞARILI**)

#### 3. Rapor İndirme (PDF ve Excel Servisleri)
- QuestPDF Transkript: `GET /api/raporlar/transkript/1/pdf` -> 115 KB PDF dosyası üretildi, Türkçe karakterler (ğ, ş, ı, ö, ç, ü, İ) kusursuz işlendi. (**BAŞARILI**)
- ClosedXML Bölüm İstatistikleri: `GET /api/raporlar/bolum-istatistik/xlsx` -> 7 KB XLSX dosyası üretildi, başlık formatlamaları ve formülleri doğrulandı. (**BAŞARILI**)

#### 4. Veritabanı Yedekleme (`POST /api/veritabani/yedekle`)
- İstek: `POST /api/veritabani/yedekle`
- Yanıt: `C:\OBS_Yedek\OBSDB_Yedek_20261119_213355.bak` başarıyla oluşturuldu (8.9 MB). (**BAŞARILI**)

#### 5. CSV İçe Aktarma (`POST /api/ogrenci/import-csv`)
- Dosya: `C:\Projects\OBS\docs\ornek_ogrenci.csv` (5 öğrenci)
- İlk Çalıştırma: 5 öğrenci başarıyla sisteme aktarıldı. (**BAŞARILI**)
- İkinci Çalıştırma (Mükerrer Kontrolü): 5 öğrencinin tamamı *"Öğrenci No veya TCKN zaten kayıtlı"* mesajıyla reddedildi, çift kayıt oluşması önlendi. (**BAŞARILI**)

#### 6. Yabancı Anahtar (Foreign Key) Bütünlük Koruması & Kullanıcı Dostu Hata Yönetimi
- **Fakülte Silme Koruması (`DELETE /api/fakulte/1`):** Bağlı bölümler varken silme isteği yapıldığında SQL 547 hatası yakalanarak `400 Bad Request` ile *"Bu fakülteye bağlı akademik bölümler bulunduğu için silinemez."* mesajı döndürüldü. (**BAŞARILI**)
- **Bölüm Silme Koruması (`DELETE /api/bolum/1`):** Bağlı öğrenci/akademisyen varken silme isteği yapıldığında `400 Bad Request` ile *"Bu bölüme bağlı öğrenci, ders veya akademisyen kayıtları bulunduğu için silinemez."* mesajı döndürüldü. (**BAŞARILI**)
- **Akademisyen Silme Koruması (`DELETE /api/akademisyen/1`):** Atanmış ders/program varken `400 Bad Request` ile *"Bu akademisyene atanmış dersler veya haftalık ders programı kayıtları bulunduğu için silinemez."* mesajı döndürüldü. (**BAŞARILI**)
- **Ders Silme Koruması (`DELETE /api/ders/1`):** Bağlı kayıtlar varken `400 Bad Request` ile *"Bu derse ait öğrenci not kayıtları bulunduğu için silinemez."* mesajı döndürüldü. (**BAŞARILI**)
- **Dönem Silme Koruması (`DELETE /api/donem/1`):** Program/kayıt varken `400 Bad Request` ile *"Bu akademik döneme ait ders programları veya kayıtlar bulunduğu için silinemez."* mesajı döndürüldü. (**BAŞARILI**)

---

### D. Önyüz (Frontend) Testleri (Port 5273)

- **Vite Build Testi:** `npm run build` çalıştırıldı; 2216 modül 392 milisaniyede sıfır hata ve sıfır uyarı ile derlendi.
- **Port İzolasyonu:** Vite `strictPort: true` ile `5273` portuna bağlandı. Bilgisayardaki diğer servislerin (5173 ve 5000) portlarına kesinlikle müdahale edilmediği doğrulandı.
- **Font ve Tipografi:** `@fontsource/inter` paketi ile `latin` ve `latin-ext` fontları yerel varlıklar içerisine dahil edildi, dış CDN bağımlılığı olmadan Türkçe karakterler net biçimde görüntülendi.
- **Tasarım Standartları:** Akıcı, sade ve akademik arayüz tasarımı; kart yapıları, dinamik tablolar, modal diyaloglar, onay kutuları ve toast bildirim sistemi tam fonksiyonel olarak test edildi.

---

## 3. Genel Değerlendirme

Tüm test adımları eksiksiz olarak doğrulanmış, projenin hem veritabanı (SQL Server), hem sunucu katmanı (ASP.NET Core Web API), hem de istemci katmanı (React/Vite) sorunsuz ve entegre şekilde çalıştığı tespit edilmiştir.

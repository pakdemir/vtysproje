# Öğrenci Bilgi Sistemi (OBS) - Varlık-İlişki (ER) Şeması ve Veri Sözlüğü

Bu dokümanda **OBSDB** veritabanında yer alan 11 tablonun gerçek yapısı, ilişkileri, birincil ve yabancı anahtarları, kısıtlamaları (constraints) ve ER diyagramı açıklanmıştır.

---

## 1. Varlık-İlişki (ER) Diyagramı

```mermaid
erDiagram
    FAKULTE ||--o{ BOLUM : "barindirir (1:N)"
    BOLUM ||--o{ AKADEMISYEN : "calistirir (1:N)"
    BOLUM ||--o{ OGRENCI : "kayitlidir (1:N)"
    BOLUM ||--o{ DERS : "acar (1:N)"
    AKADEMISYEN ||--o{ DERS_PROGRAMI : "ders verir (1:N)"
    DONEM ||--o{ DERS_PROGRAMI : "kapsar (1:N)"
    DERS_PROGRAMI ||--o{ DERS : "cizelgeler (1:N)"
    OGRENCI ||--o{ DERS_KAYIT : "kaydolur (1:N)"
    DERS ||--o{ DERS_KAYIT : "secilir (1:N)"
    KULLANICI ||--o{ KULLANICI_YETKI : "yetkilere sahiptir (1:N)"

    FAKULTE {
        int FakulteID PK
        nvarchar FakulteAdi
    }

    BOLUM {
        int BolumID PK
        int FakulteID FK
        nvarchar BolumAdi
    }

    AKADEMISYEN {
        int AkademisyenID PK
        int BolumID FK
        nvarchar Ad
        nvarchar Soyad
        nvarchar Unvan
        nvarchar Email
    }

    OGRENCI {
        int OgrenciID PK
        nvarchar OgrenciNo UK
        int BolumID FK
        nvarchar Ad
        nvarchar Soyad
        nvarchar Email
        nvarchar Telefon
        datetime KayitTarihi
    }

    DONEM {
        int DonemID PK
        smallint Yil
        tinyint Yariyil
        date BaslangicTarihi
        date BitisTarihi
    }

    DERS_PROGRAMI {
        int ProgramID PK
        nvarchar Derslik
        int AkademisyenID FK
        int DonemID FK
        nvarchar Gun
        time Saat
    }

    DERS {
        int DersID PK
        int BolumID FK
        nvarchar DersKodu UK
        nvarchar DersAdi
        int AKTS
        int Kredi
        int ProgramID FK
    }

    DERS_KAYIT {
        int KayitID PK
        int OgrenciID FK
        int DersID FK
        datetime KayitTarihi
        decimal VizeNotu
        decimal FinalNotu
        nvarchar HarfNotu
    }

    KULLANICI {
        int KullaniciID PK
        nvarchar KullaniciAdi UK
        nvarchar SifreHash
        nvarchar Rol
        bit Aktif
    }

    KULLANICI_YETKI {
        int YetkiID PK
        int KullaniciID FK
        nvarchar TabloAdi
        bit Okuma
        bit Ekleme
        bit Guncelleme
        bit Silme
    }

    SILINEN_KAYITLAR {
        int SilinenID PK
        nvarchar TabloAdi
        int KayitID
        nvarchar Aciklama
        nvarchar SilenKullanici
        datetime SilinmeTarihi
    }
```

---

## 2. Tablo Detayları ve Kısıtlamalar (Constraints)

### 1. `FAKULTE` (Fakülteler)
- **FakulteID**: `INT IDENTITY(1,1)` (PK)
- **FakulteAdi**: `NVARCHAR(150) NOT NULL`

### 2. `BOLUM` (Bölümler)
- **BolumID**: `INT IDENTITY(1,1)` (PK)
- **FakulteID**: `INT NOT NULL` (FK -> `FAKULTE.FakulteID`)
- **BolumAdi**: `NVARCHAR(150) NOT NULL`

### 3. `AKADEMISYEN` (Öğretim Elemanları)
- **AkademisyenID**: `INT IDENTITY(1,1)` (PK)
- **BolumID**: `INT NOT NULL` (FK -> `BOLUM.BolumID`)
- **Ad**: `NVARCHAR(50) NOT NULL`
- **Soyad**: `NVARCHAR(50) NOT NULL`
- **Unvan**: `NVARCHAR(50) NOT NULL`
- **Email**: `NVARCHAR(100) NOT NULL`

### 4. `OGRENCI` (Öğrenciler)
- **OgrenciID**: `INT IDENTITY(1,1)` (PK)
- **OgrenciNo**: `NVARCHAR(20) NOT NULL` (UNIQUE)
- **BolumID**: `INT NOT NULL` (FK -> `BOLUM.BolumID`)
- **Ad**: `NVARCHAR(50) NOT NULL`
- **Soyad**: `NVARCHAR(50) NOT NULL`
- **Email**: `NVARCHAR(100) NOT NULL`
- **Telefon**: `NVARCHAR(20) NOT NULL`
- **KayitTarihi**: `DATETIME NOT NULL DEFAULT GETDATE()`

### 5. `DONEM` (Akademik Yarıyıllar)
- **DonemID**: `INT IDENTITY(1,1)` (PK)
- **Yil**: `SMALLINT NOT NULL` (örn. 2025)
- **Yariyil**: `TINYINT NOT NULL` (`CHECK (Yariyil IN (1, 2, 3))` -> 1=Güz, 2=Bahar, 3=Yaz)
- **BaslangicTarihi**: `DATE NOT NULL`
- **BitisTarihi**: `DATE NOT NULL`

### 6. `DERS_PROGRAMI` (Haftalık Ders Çizelgesi)
- **ProgramID**: `INT IDENTITY(1,1)` (PK)
- **Derslik**: `NVARCHAR(50) NOT NULL`
- **AkademisyenID**: `INT NOT NULL` (FK -> `AKADEMISYEN.AkademisyenID`)
- **DonemID**: `INT NOT NULL` (FK -> `DONEM.DonemID`)
- **Gun**: `NVARCHAR(20) NOT NULL`
- **Saat**: `TIME NOT NULL`

### 7. `DERS` (Ders Tanımları)
- **DersID**: `INT IDENTITY(1,1)` (PK)
- **BolumID**: `INT NOT NULL` (FK -> `BOLUM.BolumID`)
- **DersKodu**: `NVARCHAR(20) NOT NULL` (UNIQUE)
- **DersAdi**: `NVARCHAR(150) NOT NULL`
- **AKTS**: `INT NOT NULL` (`CHECK (AKTS > 0)`)
- **Kredi**: `INT NOT NULL` (`CHECK (Kredi >= 0)`)
- **ProgramID**: `INT NULL` (FK -> `DERS_PROGRAMI.ProgramID` ON DELETE SET NULL)

### 8. `DERS_KAYIT` (Öğrenci Ders Kayıtları ve Notlar)
- **KayitID**: `INT IDENTITY(1,1)` (PK)
- **OgrenciID**: `INT NOT NULL` (FK -> `OGRENCI.OgrenciID`)
- **DersID**: `INT NOT NULL` (FK -> `DERS.DersID`)
- **KayitTarihi**: `DATETIME NOT NULL DEFAULT GETDATE()`
- **VizeNotu**: `DECIMAL(5,2) NULL` (`CHECK (VizeNotu >= 0 AND VizeNotu <= 100)`)
- **FinalNotu**: `DECIMAL(5,2) NULL` (`CHECK (FinalNotu >= 0 AND FinalNotu <= 100)`)
- **HarfNotu**: `NVARCHAR(5) NULL` (`trg_DersKayit_HarfNotuHesapla` tetikleyicisi ile otomatik hesaplanır)

### 9. `KULLANICI` (Sistem Kullanıcıları)
- **KullaniciID**: `INT IDENTITY(1,1)` (PK)
- **KullaniciAdi**: `NVARCHAR(50) NOT NULL` (UNIQUE)
- **SifreHash**: `NVARCHAR(255) NOT NULL` (BCrypt hash)
- **Rol**: `NVARCHAR(20) NOT NULL` (`CHECK (Rol IN ('Admin','Kullanici'))`)
- **Aktif**: `BIT NOT NULL DEFAULT 1`

### 10. `KULLANICI_YETKI` (Tablo Bazlı CRUD Yetkileri)
- **YetkiID**: `INT IDENTITY(1,1)` (PK)
- **KullaniciID**: `INT NOT NULL` (FK -> `KULLANICI.KullaniciID` ON DELETE CASCADE)
- **TabloAdi**: `NVARCHAR(50) NOT NULL`
- **Okuma / Ekleme / Guncelleme / Silme**: `BIT NOT NULL DEFAULT 0`
- **Kısıt**: `UNIQUE (KullaniciID, TabloAdi)`

### 11. `SILINEN_KAYITLAR` (Denetim İzi / Audit Log)
- **SilinenID**: `INT IDENTITY(1,1)` (PK)
- **TabloAdi**: `NVARCHAR(50) NOT NULL`
- **KayitID**: `INT NOT NULL`
- **Aciklama**: `NVARCHAR(500) NOT NULL`
- **SilenKullanici**: `NVARCHAR(100) NULL`
- **SilinmeTarihi**: `DATETIME NOT NULL DEFAULT GETDATE()`

---

## 3. İndeksler
- `IX_OGRENCI_Ad_Soyad` ON `OGRENCI (Ad, Soyad)`
- `IX_DERS_KAYIT_Ogrenci_Ders` ON `DERS_KAYIT (OgrenciID, DersID)`
- `IX_AKADEMISYEN_BolumID` ON `AKADEMISYEN (BolumID)`
- `IX_DERS_BolumID` ON `DERS (BolumID)`

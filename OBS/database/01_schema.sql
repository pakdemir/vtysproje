IF DB_ID(N'OBSDB') IS NULL
BEGIN
    CREATE DATABASE OBSDB;
END;
GO

USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.FAKULTE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.FAKULTE (
        FakulteID  int IDENTITY(1,1) NOT NULL CONSTRAINT PK_FAKULTE PRIMARY KEY,
        FakulteAdi nvarchar(120)     NOT NULL CONSTRAINT UQ_FAKULTE_FakulteAdi UNIQUE
    );
END;
GO

IF OBJECT_ID(N'dbo.BOLUM', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BOLUM (
        BolumID   int IDENTITY(1,1) NOT NULL CONSTRAINT PK_BOLUM PRIMARY KEY,
        FakulteID int               NOT NULL,
        BolumAdi  nvarchar(120)     NOT NULL,
        CONSTRAINT FK_BOLUM_FAKULTE FOREIGN KEY (FakulteID) REFERENCES dbo.FAKULTE (FakulteID),
        CONSTRAINT UQ_BOLUM_Fakulte_Adi UNIQUE (FakulteID, BolumAdi)
    );
END;
GO

IF OBJECT_ID(N'dbo.AKADEMISYEN', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AKADEMISYEN (
        AkademisyenID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_AKADEMISYEN PRIMARY KEY,
        BolumID       int               NOT NULL,
        Ad            nvarchar(60)      NOT NULL,
        Soyad         nvarchar(60)      NOT NULL,
        Unvan         nvarchar(60)      NOT NULL,
        Email         nvarchar(160)     NOT NULL CONSTRAINT UQ_AKADEMISYEN_Email UNIQUE,
        CONSTRAINT FK_AKADEMISYEN_BOLUM FOREIGN KEY (BolumID) REFERENCES dbo.BOLUM (BolumID)
    );
END;
GO

IF OBJECT_ID(N'dbo.OGRENCI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.OGRENCI (
        OgrenciID   int IDENTITY(1,1) NOT NULL CONSTRAINT PK_OGRENCI PRIMARY KEY,
        OgrenciNo   varchar(20)       NOT NULL CONSTRAINT UQ_OGRENCI_OgrenciNo UNIQUE,
        BolumID     int               NOT NULL,
        Ad          nvarchar(60)      NOT NULL,
        Soyad       nvarchar(60)      NOT NULL,
        Email       nvarchar(160)     NOT NULL CONSTRAINT UQ_OGRENCI_Email UNIQUE,
        Telefon     varchar(25)       NULL,
        Adres       nvarchar(300)     NULL,
        Sinif       tinyint           NULL,
        Sube        nvarchar(10)      NULL,
        KayitTarihi datetime2         NOT NULL CONSTRAINT DF_OGRENCI_KayitTarihi DEFAULT (GETDATE()),
        CONSTRAINT FK_OGRENCI_BOLUM FOREIGN KEY (BolumID) REFERENCES dbo.BOLUM (BolumID),
        CONSTRAINT CK_OGRENCI_Sinif CHECK (Sinif IS NULL OR Sinif BETWEEN 1 AND 6)
    );
END;
GO

IF OBJECT_ID(N'dbo.DONEM', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DONEM (
        DonemID         int IDENTITY(1,1) NOT NULL CONSTRAINT PK_DONEM PRIMARY KEY,
        AkademikYil     nvarchar(12)      NULL,
        Yil             smallint          NOT NULL,
        Yariyil         tinyint           NOT NULL,
        BaslangicTarihi date              NOT NULL,
        BitisTarihi     date              NOT NULL,
        Aktif           bit               NOT NULL CONSTRAINT DF_DONEM_Aktif DEFAULT (0),
        CONSTRAINT CK_DONEM_Yariyil CHECK (Yariyil IN (1, 2, 3)),
        CONSTRAINT CK_DONEM_Tarih   CHECK (BitisTarihi > BaslangicTarihi),
        CONSTRAINT UQ_DONEM         UNIQUE (Yil, Yariyil)
    );
END;
GO

IF OBJECT_ID(N'dbo.DERSLIK', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DERSLIK (
        DerslikID  int IDENTITY(1,1) NOT NULL CONSTRAINT PK_DERSLIK PRIMARY KEY,
        DerslikAdi nvarchar(50)      NOT NULL CONSTRAINT UQ_DERSLIK_DerslikAdi UNIQUE,
        Kapasite   int               NULL,
        Konum      nvarchar(100)     NULL,
        CONSTRAINT CK_DERSLIK_Kapasite CHECK (Kapasite IS NULL OR Kapasite > 0)
    );
END;
GO

IF OBJECT_ID(N'dbo.DERS_PROGRAMI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DERS_PROGRAMI (
        ProgramID     int IDENTITY(1,1) NOT NULL CONSTRAINT PK_DERS_PROGRAMI PRIMARY KEY,
        DersID        int               NULL,
        Derslik       nvarchar(50)      NOT NULL,
        AkademisyenID int               NOT NULL,
        DonemID       int               NOT NULL,
        Gun           nvarchar(12)      NOT NULL,
        Saat          time              NOT NULL,
        BitisSaati    time              NULL,
        CONSTRAINT FK_DP_AKADEMISYEN FOREIGN KEY (AkademisyenID) REFERENCES dbo.AKADEMISYEN (AkademisyenID),
        CONSTRAINT FK_DP_DONEM       FOREIGN KEY (DonemID)       REFERENCES dbo.DONEM (DonemID),
        CONSTRAINT CK_DP_Saat        CHECK (BitisSaati IS NULL OR BitisSaati > Saat)
    );
END;
GO

IF OBJECT_ID(N'dbo.DERS', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DERS (
        DersID    int IDENTITY(1,1) NOT NULL CONSTRAINT PK_DERS PRIMARY KEY,
        BolumID   int               NOT NULL,
        DersKodu  varchar(20)       NOT NULL CONSTRAINT UQ_DERS_DersKodu UNIQUE,
        DersAdi   nvarchar(140)     NOT NULL,
        AKTS      tinyint           NOT NULL,
        Kredi     tinyint           NOT NULL,
        ProgramID int               NULL,
        CONSTRAINT FK_DERS_BOLUM FOREIGN KEY (BolumID) REFERENCES dbo.BOLUM (BolumID),
        CONSTRAINT CK_DERS_AKTS  CHECK (AKTS > 0),
        CONSTRAINT CK_DERS_Kredi CHECK (Kredi > 0)
    );
END;
GO

IF COL_LENGTH(N'dbo.DERS', N'ProgramID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_DERS_PROGRAM')
BEGIN
    ALTER TABLE dbo.DERS
        ADD CONSTRAINT FK_DERS_PROGRAM FOREIGN KEY (ProgramID) REFERENCES dbo.DERS_PROGRAMI (ProgramID);
END;
GO

IF COL_LENGTH(N'dbo.DERS_PROGRAMI', N'DersID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_DP_DERS')
BEGIN
    ALTER TABLE dbo.DERS_PROGRAMI
        ADD CONSTRAINT FK_DP_DERS FOREIGN KEY (DersID) REFERENCES dbo.DERS (DersID);
END;
GO

IF OBJECT_ID(N'dbo.DERS_KAYIT', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DERS_KAYIT (
        KayitID     int IDENTITY(1,1) NOT NULL CONSTRAINT PK_DERS_KAYIT PRIMARY KEY,
        OgrenciID   int               NOT NULL,
        DersID      int               NOT NULL,
        DonemID     int               NULL,
        KayitTarihi datetime2         NOT NULL CONSTRAINT DF_DK_KayitTarihi DEFAULT (GETDATE()),
        VizeNotu    decimal(5,2)      NULL,
        FinalNotu   decimal(5,2)      NULL,
        HarfNotu    varchar(2)        NULL,
        CONSTRAINT FK_DK_OGRENCI FOREIGN KEY (OgrenciID) REFERENCES dbo.OGRENCI (OgrenciID),
        CONSTRAINT FK_DK_DERS    FOREIGN KEY (DersID)    REFERENCES dbo.DERS (DersID),
        CONSTRAINT FK_DK_DONEM   FOREIGN KEY (DonemID)   REFERENCES dbo.DONEM (DonemID),
        CONSTRAINT CK_DK_Vize    CHECK (VizeNotu  IS NULL OR VizeNotu  BETWEEN 0 AND 100),
        CONSTRAINT CK_DK_Final   CHECK (FinalNotu IS NULL OR FinalNotu BETWEEN 0 AND 100),
        CONSTRAINT CK_DK_Harf    CHECK (HarfNotu  IS NULL OR HarfNotu IN ('AA','BA','BB','CB','CC','DC','DD','FF'))
    );
END;
GO

IF OBJECT_ID(N'dbo.KULLANICI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.KULLANICI (
        KullaniciID        int IDENTITY(1,1) NOT NULL CONSTRAINT PK_KULLANICI PRIMARY KEY,
        KullaniciAdi       nvarchar(60)      NOT NULL CONSTRAINT UQ_KULLANICI_KullaniciAdi UNIQUE,
        SifreHash          varchar(256)      NULL,
        Rol                varchar(20)       NOT NULL,
        Aktif              bit               NOT NULL CONSTRAINT DF_KULLANICI_Aktif DEFAULT (1),
        AdSoyad            nvarchar(100)     NULL,
        OgrenciID          int               NULL,
        AkademisyenID      int               NULL,
        MustChangePassword bit               NOT NULL CONSTRAINT DF_KULLANICI_MustChangePassword DEFAULT (0),
        TokenVersion       int               NOT NULL CONSTRAINT DF_KULLANICI_TokenVersion DEFAULT (1),
        CONSTRAINT FK_KULLANICI_OGRENCI     FOREIGN KEY (OgrenciID)     REFERENCES dbo.OGRENCI (OgrenciID),
        CONSTRAINT FK_KULLANICI_AKADEMISYEN FOREIGN KEY (AkademisyenID) REFERENCES dbo.AKADEMISYEN (AkademisyenID),
        CONSTRAINT CK_KULLANICI_Rol         CHECK (Rol IN ('Admin', 'Kullanici', 'Staff', 'Student'))
    );
END;
GO

IF OBJECT_ID(N'dbo.KULLANICI_YETKI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.KULLANICI_YETKI (
        KullaniciID int     NOT NULL,
        TabloAdi    sysname NOT NULL,
        Okuma       bit     NOT NULL CONSTRAINT DF_KY_Okuma      DEFAULT (0),
        Ekleme      bit     NOT NULL CONSTRAINT DF_KY_Ekleme     DEFAULT (0),
        Guncelleme  bit     NOT NULL CONSTRAINT DF_KY_Guncelleme DEFAULT (0),
        Silme       bit     NOT NULL CONSTRAINT DF_KY_Silme      DEFAULT (0),
        CONSTRAINT PK_KULLANICI_YETKI PRIMARY KEY (KullaniciID, TabloAdi),
        CONSTRAINT FK_KY_KULLANICI FOREIGN KEY (KullaniciID) REFERENCES dbo.KULLANICI (KullaniciID) ON DELETE CASCADE
    );
END;
GO

IF OBJECT_ID(N'dbo.SILINEN_KAYITLAR', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.SILINEN_KAYITLAR (
        SilinenID      int IDENTITY(1,1) NOT NULL CONSTRAINT PK_SILINEN PRIMARY KEY,
        TabloAdi       sysname           NOT NULL,
        KayitID        int               NOT NULL,
        Aciklama       nvarchar(500)     NULL,
        SilenKullanici nvarchar(100)     NULL,
        SilinmeTarihi  datetime2         NOT NULL CONSTRAINT DF_SILINEN_Tarih DEFAULT (GETDATE())
    );
END;
GO

IF OBJECT_ID(N'dbo.GUVENLIK_AUDIT_LOG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GUVENLIK_AUDIT_LOG (
        AuditID         int IDENTITY(1,1) NOT NULL CONSTRAINT PK_GUVENLIK_AUDIT_LOG PRIMARY KEY,
        OlayTipi        nvarchar(50)      NOT NULL,
        KullaniciID     int               NULL,
        KullaniciAdi    nvarchar(100)     NULL,
        Rol             nvarchar(30)      NULL,
        Endpoint        nvarchar(255)     NULL,
        HttpMethod      nvarchar(10)      NULL,
        StatusCode      int               NULL,
        Detay           nvarchar(500)     NULL,
        IpAdresi        nvarchar(50)      NULL,
        OlusturmaTarihi datetime2         NOT NULL CONSTRAINT DF_GUVENLIK_AUDIT_LOG_Tarih DEFAULT (GETDATE())
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_OGRENCI_AdSoyad' AND object_id = OBJECT_ID(N'dbo.OGRENCI'))
    CREATE INDEX IX_OGRENCI_AdSoyad
        ON dbo.OGRENCI (Ad, Soyad)
        INCLUDE (OgrenciNo, BolumID, Email);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_AKADEMISYEN_AdSoyad' AND object_id = OBJECT_ID(N'dbo.AKADEMISYEN'))
    CREATE INDEX IX_AKADEMISYEN_AdSoyad
        ON dbo.AKADEMISYEN (Ad, Soyad);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DERS_BolumID' AND object_id = OBJECT_ID(N'dbo.DERS'))
    CREATE INDEX IX_DERS_BolumID
        ON dbo.DERS (BolumID);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DK_OgrenciID' AND object_id = OBJECT_ID(N'dbo.DERS_KAYIT'))
    CREATE INDEX IX_DK_OgrenciID
        ON dbo.DERS_KAYIT (OgrenciID);

IF COL_LENGTH(N'dbo.DERS_KAYIT', N'DonemID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_DERS_KAYIT_Ogrenci_Ders_Donem' AND object_id = OBJECT_ID(N'dbo.DERS_KAYIT'))
    CREATE UNIQUE INDEX UX_DERS_KAYIT_Ogrenci_Ders_Donem
        ON dbo.DERS_KAYIT (OgrenciID, DersID, DonemID);

IF COL_LENGTH(N'dbo.DERS_KAYIT', N'DonemID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DERS_KAYIT_Ogrenci_Donem' AND object_id = OBJECT_ID(N'dbo.DERS_KAYIT'))
    CREATE INDEX IX_DERS_KAYIT_Ogrenci_Donem
        ON dbo.DERS_KAYIT (OgrenciID, DonemID)
        INCLUDE (DersID, VizeNotu, FinalNotu, HarfNotu);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DP_DonemID' AND object_id = OBJECT_ID(N'dbo.DERS_PROGRAMI'))
    CREATE INDEX IX_DP_DonemID
        ON dbo.DERS_PROGRAMI (DonemID);

IF COL_LENGTH(N'dbo.DERS_PROGRAMI', N'DersID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DP_DersID' AND object_id = OBJECT_ID(N'dbo.DERS_PROGRAMI'))
    CREATE INDEX IX_DP_DersID
        ON dbo.DERS_PROGRAMI (DersID);

IF COL_LENGTH(N'dbo.KULLANICI', N'OgrenciID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_KULLANICI_OgrenciID' AND object_id = OBJECT_ID(N'dbo.KULLANICI'))
    CREATE INDEX IX_KULLANICI_OgrenciID
        ON dbo.KULLANICI (OgrenciID);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_SILINEN_KAYITLAR_Tarih' AND object_id = OBJECT_ID(N'dbo.SILINEN_KAYITLAR'))
    CREATE INDEX IX_SILINEN_KAYITLAR_Tarih
        ON dbo.SILINEN_KAYITLAR (SilinmeTarihi DESC);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_GUVENLIK_AUDIT_LOG_Olay_Tarih' AND object_id = OBJECT_ID(N'dbo.GUVENLIK_AUDIT_LOG'))
    CREATE INDEX IX_GUVENLIK_AUDIT_LOG_Olay_Tarih
        ON dbo.GUVENLIK_AUDIT_LOG (OlayTipi, OlusturmaTarihi DESC);
GO

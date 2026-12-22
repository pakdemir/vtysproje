USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH(N'dbo.DONEM', N'AkademikYil') IS NULL
    ALTER TABLE dbo.DONEM ADD AkademikYil nvarchar(12) NULL;

IF COL_LENGTH(N'dbo.DONEM', N'Aktif') IS NULL
    ALTER TABLE dbo.DONEM ADD Aktif bit NOT NULL CONSTRAINT DF_DONEM_Aktif DEFAULT (0);
GO

UPDATE dbo.DONEM
SET AkademikYil = CONCAT(Yil, N'-', Yil + 1)
WHERE AkademikYil IS NULL OR LTRIM(RTRIM(AkademikYil)) = N'';

IF EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.DONEM')
      AND name = N'CK_DONEM_Yariyil'
      AND definition NOT LIKE N'%3%'
)
BEGIN
    ALTER TABLE dbo.DONEM DROP CONSTRAINT CK_DONEM_Yariyil;
    ALTER TABLE dbo.DONEM ADD CONSTRAINT CK_DONEM_Yariyil CHECK (Yariyil IN (1, 2, 3));
END;
GO

IF COL_LENGTH(N'dbo.OGRENCI', N'Adres') IS NULL
    ALTER TABLE dbo.OGRENCI ADD Adres nvarchar(300) NULL;

IF COL_LENGTH(N'dbo.OGRENCI', N'Sinif') IS NULL
    ALTER TABLE dbo.OGRENCI ADD Sinif tinyint NULL;

IF COL_LENGTH(N'dbo.OGRENCI', N'Sube') IS NULL
    ALTER TABLE dbo.OGRENCI ADD Sube nvarchar(10) NULL;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.OGRENCI')
      AND name = N'CK_OGRENCI_Sinif'
)
BEGIN
    ALTER TABLE dbo.OGRENCI
        ADD CONSTRAINT CK_OGRENCI_Sinif CHECK (Sinif IS NULL OR Sinif BETWEEN 1 AND 6);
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

IF COL_LENGTH(N'dbo.DERS_PROGRAMI', N'DersID') IS NULL
    ALTER TABLE dbo.DERS_PROGRAMI ADD DersID int NULL;

IF COL_LENGTH(N'dbo.DERS_PROGRAMI', N'BitisSaati') IS NULL
    ALTER TABLE dbo.DERS_PROGRAMI ADD BitisSaati time NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_DP_DERS')
BEGIN
    ALTER TABLE dbo.DERS_PROGRAMI
        ADD CONSTRAINT FK_DP_DERS FOREIGN KEY (DersID) REFERENCES dbo.DERS (DersID);
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.DERS_PROGRAMI')
      AND name = N'CK_DP_Saat'
)
BEGIN
    ALTER TABLE dbo.DERS_PROGRAMI
        ADD CONSTRAINT CK_DP_Saat CHECK (BitisSaati IS NULL OR BitisSaati > Saat);
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_DP_DersID'
      AND object_id = OBJECT_ID(N'dbo.DERS_PROGRAMI')
)
BEGIN
    CREATE INDEX IX_DP_DersID ON dbo.DERS_PROGRAMI (DersID);
END;
GO

IF COL_LENGTH(N'dbo.DERS_KAYIT', N'DonemID') IS NULL
    ALTER TABLE dbo.DERS_KAYIT ADD DonemID int NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_DK_DONEM')
BEGIN
    ALTER TABLE dbo.DERS_KAYIT
        ADD CONSTRAINT FK_DK_DONEM FOREIGN KEY (DonemID) REFERENCES dbo.DONEM (DonemID);
END;

IF EXISTS (
    SELECT 1
    FROM sys.key_constraints
    WHERE name = N'UQ_DK_Ogrenci_Ders'
      AND parent_object_id = OBJECT_ID(N'dbo.DERS_KAYIT')
)
BEGIN
    ALTER TABLE dbo.DERS_KAYIT DROP CONSTRAINT UQ_DK_Ogrenci_Ders;
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'UX_DERS_KAYIT_Ogrenci_Ders_Donem'
      AND object_id = OBJECT_ID(N'dbo.DERS_KAYIT')
)
BEGIN
    CREATE UNIQUE INDEX UX_DERS_KAYIT_Ogrenci_Ders_Donem
        ON dbo.DERS_KAYIT (OgrenciID, DersID, DonemID);
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_DERS_KAYIT_Ogrenci_Donem'
      AND object_id = OBJECT_ID(N'dbo.DERS_KAYIT')
)
BEGIN
    CREATE INDEX IX_DERS_KAYIT_Ogrenci_Donem
        ON dbo.DERS_KAYIT (OgrenciID, DonemID)
        INCLUDE (DersID, VizeNotu, FinalNotu, HarfNotu);
END;
GO

IF EXISTS (
    SELECT 1
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = N'dbo'
      AND TABLE_NAME   = N'KULLANICI'
      AND COLUMN_NAME  = N'SifreHash'
      AND IS_NULLABLE  = 'NO'
)
    ALTER TABLE dbo.KULLANICI ALTER COLUMN SifreHash varchar(256) NULL;

IF COL_LENGTH(N'dbo.KULLANICI', N'AdSoyad') IS NULL
    ALTER TABLE dbo.KULLANICI ADD AdSoyad nvarchar(100) NULL;

IF COL_LENGTH(N'dbo.KULLANICI', N'OgrenciID') IS NULL
    ALTER TABLE dbo.KULLANICI ADD OgrenciID int NULL;

IF COL_LENGTH(N'dbo.KULLANICI', N'AkademisyenID') IS NULL
    ALTER TABLE dbo.KULLANICI ADD AkademisyenID int NULL;

IF COL_LENGTH(N'dbo.KULLANICI', N'MustChangePassword') IS NULL
    ALTER TABLE dbo.KULLANICI
        ADD MustChangePassword bit NOT NULL
            CONSTRAINT DF_KULLANICI_MustChangePassword DEFAULT (0);

IF COL_LENGTH(N'dbo.KULLANICI', N'TokenVersion') IS NULL
    ALTER TABLE dbo.KULLANICI
        ADD TokenVersion int NOT NULL
            CONSTRAINT DF_KULLANICI_TokenVersion DEFAULT (1);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_KULLANICI_OGRENCI')
BEGIN
    ALTER TABLE dbo.KULLANICI
        ADD CONSTRAINT FK_KULLANICI_OGRENCI FOREIGN KEY (OgrenciID) REFERENCES dbo.OGRENCI (OgrenciID);
END;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_KULLANICI_AKADEMISYEN')
BEGIN
    ALTER TABLE dbo.KULLANICI
        ADD CONSTRAINT FK_KULLANICI_AKADEMISYEN FOREIGN KEY (AkademisyenID) REFERENCES dbo.AKADEMISYEN (AkademisyenID);
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_KULLANICI_OgrenciID'
      AND object_id = OBJECT_ID(N'dbo.KULLANICI')
)
BEGIN
    CREATE INDEX IX_KULLANICI_OgrenciID
        ON dbo.KULLANICI (OgrenciID);
END;

IF EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.KULLANICI')
      AND name = N'CK_KULLANICI_Rol'
      AND (definition NOT LIKE N'%Student%' OR definition NOT LIKE N'%Staff%')
)
BEGIN
    ALTER TABLE dbo.KULLANICI DROP CONSTRAINT CK_KULLANICI_Rol;
    ALTER TABLE dbo.KULLANICI
        ADD CONSTRAINT CK_KULLANICI_Rol CHECK (Rol IN ('Admin', 'Kullanici', 'Staff', 'Student'));
END;
GO

IF EXISTS (
    SELECT 1
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = N'dbo'
      AND TABLE_NAME   = N'SILINEN_KAYITLAR'
      AND COLUMN_NAME  = N'SilenKullanici'
      AND CHARACTER_MAXIMUM_LENGTH < 100
)
BEGIN
    ALTER TABLE dbo.SILINEN_KAYITLAR ALTER COLUMN SilenKullanici nvarchar(100) NULL;
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_SILINEN_KAYITLAR_Tarih'
      AND object_id = OBJECT_ID(N'dbo.SILINEN_KAYITLAR')
)
BEGIN
    CREATE INDEX IX_SILINEN_KAYITLAR_Tarih
        ON dbo.SILINEN_KAYITLAR (SilinmeTarihi DESC);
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

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_GUVENLIK_AUDIT_LOG_Olay_Tarih'
      AND object_id = OBJECT_ID(N'dbo.GUVENLIK_AUDIT_LOG')
)
BEGIN
    CREATE INDEX IX_GUVENLIK_AUDIT_LOG_Olay_Tarih
        ON dbo.GUVENLIK_AUDIT_LOG (OlayTipi, OlusturmaTarihi DESC);
END;
GO

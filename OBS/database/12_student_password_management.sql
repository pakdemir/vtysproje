-- Migration 12:
-- 1) dbo.KULLANICI.SifreHash alanını şifresiz (ilk giriş / sıfırlanmış) öğrenciler için NULL kabul edecek şekilde günceller.
-- 2) dbo.KULLANICI üzerinde MustChangePassword, OgrenciID, AdSoyad ve TokenVersion kolonlarının varlığını güvence altına alır.
-- 3) Yönetici şifre güncelleme / sıfırlama denetim kayıtları için dbo.GUVENLIK_AUDIT_LOG tablosu ve indeksini güvence altına alır.
-- Idempotent: tekrar çalıştırılabilir.

USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

BEGIN TRANSACTION;

-- 1) SifreHash alanını NULL yapılabilir hale getir (şifre sıfırlama ve şifresiz ilk durum için)
IF EXISTS (
    SELECT 1
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = N'dbo'
      AND TABLE_NAME = N'KULLANICI'
      AND COLUMN_NAME = N'SifreHash'
      AND IS_NULLABLE = 'NO'
)
BEGIN
    ALTER TABLE dbo.KULLANICI ALTER COLUMN SifreHash VARCHAR(256) NULL;
END;

-- 2) MustChangePassword alanı yoksa ekle
IF COL_LENGTH(N'dbo.KULLANICI', N'MustChangePassword') IS NULL
BEGIN
    ALTER TABLE dbo.KULLANICI
        ADD MustChangePassword BIT NOT NULL
            CONSTRAINT DF_KULLANICI_MustChangePassword DEFAULT (0);
END;

-- 3) OgrenciID alanı yoksa ekle
IF COL_LENGTH(N'dbo.KULLANICI', N'OgrenciID') IS NULL
BEGIN
    ALTER TABLE dbo.KULLANICI ADD OgrenciID INT NULL;
END;

-- 4) AdSoyad alanı yoksa ekle
IF COL_LENGTH(N'dbo.KULLANICI', N'AdSoyad') IS NULL
BEGIN
    ALTER TABLE dbo.KULLANICI ADD AdSoyad NVARCHAR(100) NULL;
END;

-- 5) TokenVersion alanı yoksa ekle
IF COL_LENGTH(N'dbo.KULLANICI', N'TokenVersion') IS NULL
BEGIN
    ALTER TABLE dbo.KULLANICI
        ADD TokenVersion INT NOT NULL
            CONSTRAINT DF_KULLANICI_TokenVersion DEFAULT (1);
END;

-- 6) GUVENLIK_AUDIT_LOG tablosu yoksa oluştur
IF OBJECT_ID(N'dbo.GUVENLIK_AUDIT_LOG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GUVENLIK_AUDIT_LOG (
        AuditID INT IDENTITY(1, 1) CONSTRAINT PK_GUVENLIK_AUDIT_LOG PRIMARY KEY,
        OlayTipi NVARCHAR(50) NOT NULL,
        KullaniciID INT NULL,
        KullaniciAdi NVARCHAR(100) NULL,
        Rol NVARCHAR(30) NULL,
        Endpoint NVARCHAR(255) NULL,
        HttpMethod NVARCHAR(10) NULL,
        StatusCode INT NULL,
        Detay NVARCHAR(500) NULL,
        IpAdresi NVARCHAR(50) NULL,
        OlusturmaTarihi DATETIME2 NOT NULL CONSTRAINT DF_GUVENLIK_AUDIT_LOG_Tarih DEFAULT (GETDATE())
    );
END;

-- 7) Denetim kayıtlarının olay tipine ve tarihe göre hızlı sorgulanması için indeks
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

COMMIT TRANSACTION;
GO

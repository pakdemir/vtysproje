USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

-- 1. Test verisi olarak doldurulan e-posta, telefon, adres ve sınıf alanlarını geri al (gerçek kayıtlara dokunmaz)
UPDATE dbo.OGRENCI
SET Email = N''
WHERE OgrenciID IN (68, 69, 70) AND Email LIKE N'%@example.com';

UPDATE dbo.OGRENCI
SET Telefon = N''
WHERE OgrenciID IN (68, 69, 70) AND Telefon LIKE '0555000%';

UPDATE dbo.OGRENCI
SET Adres = NULL
WHERE Adres LIKE N'Test Mahallesi, Örnek Sokak No: %, Düzce';

UPDATE dbo.OGRENCI
SET Sinif = NULL
WHERE OgrenciID NOT IN (66, 68, 69, 70);

COMMIT TRANSACTION;
GO

IF COL_LENGTH(N'dbo.DONEM', N'AkademikYil') IS NOT NULL
BEGIN
    ALTER TABLE dbo.DONEM DROP COLUMN AkademikYil;
END;
GO

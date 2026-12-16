USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

IF COL_LENGTH(N'dbo.DONEM', N'AkademikYil') IS NULL
BEGIN
    ALTER TABLE dbo.DONEM ADD AkademikYil nvarchar(12) NULL;
END;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

UPDATE dbo.DONEM
SET AkademikYil = CONCAT(Yil, N'-', Yil + 1)
WHERE AkademikYil IS NULL OR LTRIM(RTRIM(AkademikYil)) = N'';

DECLARE @FilledEmail int = 0, @FilledPhone int = 0, @FilledAddress int = 0, @FilledSinif int = 0;

UPDATE dbo.OGRENCI
SET Email = CONCAT(OgrenciNo, N'@example.com')
WHERE Email IS NULL OR LTRIM(RTRIM(Email)) IN (N'', N'—', N'-');
SET @FilledEmail = @@ROWCOUNT;

UPDATE dbo.OGRENCI
SET Telefon = CONCAT('0555000', RIGHT('0000' + CAST(1000 + OgrenciID AS varchar(10)), 4))
WHERE Telefon IS NULL OR LTRIM(RTRIM(Telefon)) IN (N'', N'—', N'-');
SET @FilledPhone = @@ROWCOUNT;

UPDATE dbo.OGRENCI
SET Adres = CONCAT(N'Test Mahallesi, Örnek Sokak No: ', ((OgrenciID * 17) % 99) + 1, N', Düzce')
WHERE Adres IS NULL OR LTRIM(RTRIM(Adres)) IN (N'', N'—', N'-');
SET @FilledAddress = @@ROWCOUNT;

UPDATE dbo.OGRENCI
SET Sinif = CAST(((OgrenciID + BolumID) % 4) + 1 AS tinyint)
WHERE Sinif IS NULL;
SET @FilledSinif = @@ROWCOUNT;

COMMIT TRANSACTION;

SELECT
  @FilledEmail   AS DoldurulanEmail,
  @FilledPhone   AS DoldurulanTelefon,
  @FilledAddress AS DoldurulanAdres,
  @FilledSinif   AS DoldurulanSinif;
GO

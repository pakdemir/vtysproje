USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

UPDATE dbo.DERS_PROGRAMI SET Derslik = N'Zemin 1'       WHERE Derslik = N'Z-1';
UPDATE dbo.DERSLIK       SET DerslikAdi = N'Zemin 1'    WHERE DerslikAdi = N'Z-1';

UPDATE dbo.DERS_PROGRAMI SET Derslik = N'Birinci Kat 1' WHERE Derslik = N'1K-1';
UPDATE dbo.DERSLIK       SET DerslikAdi = N'Birinci Kat 1' WHERE DerslikAdi = N'1K-1';

UPDATE dbo.DERS_PROGRAMI SET Derslik = N'İkinci Kat 1'  WHERE Derslik = N'2K-1';
UPDATE dbo.DERSLIK       SET DerslikAdi = N'İkinci Kat 1'  WHERE DerslikAdi = N'2K-1';

COMMIT TRANSACTION;
GO

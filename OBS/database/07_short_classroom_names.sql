USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

-- Çakışma ve varlık kontrolleri
IF EXISTS (SELECT 1 FROM dbo.DERS_PROGRAMI WHERE Derslik IN (N'Z-1', N'1K-1', N'2K-1'))
   OR EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi IN (N'Z-1', N'1K-1', N'2K-1'))
    THROW 53001, N'Hedef derslik adlarından biri (Z-1, 1K-1 veya 2K-1) zaten kullanımda.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.DERS_PROGRAMI WHERE Derslik = N'Zemin 1')
   OR NOT EXISTS (SELECT 1 FROM dbo.DERS_PROGRAMI WHERE Derslik = N'Birinci Kat 1')
   OR NOT EXISTS (SELECT 1 FROM dbo.DERS_PROGRAMI WHERE Derslik = N'İkinci Kat 1')
    THROW 53002, N'Eski derslik adlarından biri DERS_PROGRAMI tablosunda bulunamadı.', 1;

-- 1. Zemin 1 -> Z-1
UPDATE dbo.DERS_PROGRAMI SET Derslik = N'Z-1' WHERE Derslik = N'Zemin 1';
DECLARE @DpZ1 int = @@ROWCOUNT;
UPDATE dbo.DERSLIK SET DerslikAdi = N'Z-1' WHERE DerslikAdi = N'Zemin 1';
DECLARE @DlZ1 int = @@ROWCOUNT;

-- 2. Birinci Kat 1 -> 1K-1
UPDATE dbo.DERS_PROGRAMI SET Derslik = N'1K-1' WHERE Derslik = N'Birinci Kat 1';
DECLARE @Dp1K1 int = @@ROWCOUNT;
UPDATE dbo.DERSLIK SET DerslikAdi = N'1K-1' WHERE DerslikAdi = N'Birinci Kat 1';
DECLARE @Dl1K1 int = @@ROWCOUNT;

-- 3. İkinci Kat 1 -> 2K-1
UPDATE dbo.DERS_PROGRAMI SET Derslik = N'2K-1' WHERE Derslik = N'İkinci Kat 1';
DECLARE @Dp2K1 int = @@ROWCOUNT;
UPDATE dbo.DERSLIK SET DerslikAdi = N'2K-1' WHERE DerslikAdi = N'İkinci Kat 1';
DECLARE @Dl2K1 int = @@ROWCOUNT;

COMMIT TRANSACTION;

SELECT
  @DpZ1  AS DP_Zemin1_to_Z1,
  @DlZ1  AS DL_Zemin1_to_Z1,
  @Dp1K1 AS DP_1Kat1_to_1K1,
  @Dl1K1 AS DL_1Kat1_to_1K1,
  @Dp2K1 AS DP_2Kat1_to_2K1,
  @Dl2K1 AS DL_2Kat1_to_2K1;
GO

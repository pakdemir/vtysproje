USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

DECLARE @DpZ1  int = 0, @DlZ1  int = 0;
DECLARE @Dp1K1 int = 0, @Dl1K1 int = 0;
DECLARE @Dp2K1 int = 0, @Dl2K1 int = 0;

UPDATE dbo.DERS_PROGRAMI SET Derslik = N'Z-1' WHERE Derslik = N'Zemin 1';
SET @DpZ1 = @@ROWCOUNT;

IF EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'Zemin 1')
   AND NOT EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'Z-1')
BEGIN
    UPDATE dbo.DERSLIK SET DerslikAdi = N'Z-1' WHERE DerslikAdi = N'Zemin 1';
    SET @DlZ1 = @@ROWCOUNT;
END;

UPDATE dbo.DERS_PROGRAMI SET Derslik = N'1K-1' WHERE Derslik = N'Birinci Kat 1';
SET @Dp1K1 = @@ROWCOUNT;

IF EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'Birinci Kat 1')
   AND NOT EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'1K-1')
BEGIN
    UPDATE dbo.DERSLIK SET DerslikAdi = N'1K-1' WHERE DerslikAdi = N'Birinci Kat 1';
    SET @Dl1K1 = @@ROWCOUNT;
END;

UPDATE dbo.DERS_PROGRAMI SET Derslik = N'2K-1' WHERE Derslik = N'İkinci Kat 1';
SET @Dp2K1 = @@ROWCOUNT;

IF EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'İkinci Kat 1')
   AND NOT EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'2K-1')
BEGIN
    UPDATE dbo.DERSLIK SET DerslikAdi = N'2K-1' WHERE DerslikAdi = N'İkinci Kat 1';
    SET @Dl2K1 = @@ROWCOUNT;
END;

COMMIT TRANSACTION;

SELECT
    @DpZ1  AS DP_Zemin1_to_Z1,
    @DlZ1  AS DL_Zemin1_to_Z1,
    @Dp1K1 AS DP_1Kat1_to_1K1,
    @Dl1K1 AS DL_1Kat1_to_1K1,
    @Dp2K1 AS DP_2Kat1_to_2K1,
    @Dl2K1 AS DL_2Kat1_to_2K1;
GO

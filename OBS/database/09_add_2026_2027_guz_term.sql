USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

DECLARE @NewDonemId int = (SELECT TOP 1 DonemID FROM dbo.DONEM WHERE Yil = 2026 AND Yariyil = 1);

IF @NewDonemId IS NULL
BEGIN
    UPDATE dbo.DONEM SET Aktif = 0 WHERE Aktif = 1;

    INSERT INTO dbo.DONEM (AkademikYil, Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif)
    VALUES (N'2026-2027', 2026, 1, CONVERT(date, '2026-09-14'), CONVERT(date, '2027-01-15'), 1);

    SET @NewDonemId = CAST(SCOPE_IDENTITY() AS int);
END
ELSE
BEGIN
    UPDATE dbo.DONEM
    SET AkademikYil = COALESCE(NULLIF(LTRIM(RTRIM(AkademikYil)), N''), N'2026-2027')
    WHERE DonemID = @NewDonemId;
END;

DECLARE @PrevBaharId int = (SELECT TOP 1 DonemID FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 2);
DECLARE @PrevGuzId   int = (SELECT TOP 1 DonemID FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 1);

DECLARE @CopiedBm int = 0;
DECLARE @CopiedOther int = 0;

IF @PrevBaharId IS NOT NULL
BEGIN
    INSERT INTO dbo.DERS_PROGRAMI (AkademisyenID, DonemID, Gun, Saat, DersID, Derslik, BitisSaati)
    SELECT dp.AkademisyenID, @NewDonemId, dp.Gun, dp.Saat, dp.DersID, dp.Derslik, dp.BitisSaati
    FROM dbo.DERS_PROGRAMI dp
    WHERE dp.DonemID = @PrevBaharId
      AND dp.DersID IS NOT NULL
      AND NOT EXISTS (
          SELECT 1
          FROM dbo.DERS_PROGRAMI cur
          WHERE cur.DonemID = @NewDonemId
            AND cur.DersID  = dp.DersID
      );
    SET @CopiedBm = @@ROWCOUNT;
END;

IF @PrevGuzId IS NOT NULL
BEGIN
    INSERT INTO dbo.DERS_PROGRAMI (AkademisyenID, DonemID, Gun, Saat, DersID, Derslik, BitisSaati)
    SELECT dp.AkademisyenID, @NewDonemId, dp.Gun, dp.Saat, dp.DersID, dp.Derslik, dp.BitisSaati
    FROM dbo.DERS_PROGRAMI dp
    WHERE dp.DonemID = @PrevGuzId
      AND dp.DersID IS NOT NULL
      AND NOT EXISTS (
          SELECT 1
          FROM dbo.DERS_PROGRAMI cur
          WHERE cur.DonemID = @NewDonemId
            AND cur.DersID  = dp.DersID
      );
    SET @CopiedOther = @@ROWCOUNT;
END;

COMMIT TRANSACTION;

SELECT
    @NewDonemId  AS YeniDonemID,
    @CopiedBm    AS KopyalananBmProgram,
    @CopiedOther AS KopyalananDigerBolumProgram;
GO

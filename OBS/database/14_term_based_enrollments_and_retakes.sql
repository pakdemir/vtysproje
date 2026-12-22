USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;
GO

IF COL_LENGTH(N'dbo.DERS_KAYIT', N'DonemID') IS NULL
BEGIN
    ALTER TABLE dbo.DERS_KAYIT ADD DonemID int NULL;
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_DK_DONEM')
BEGIN
    ALTER TABLE dbo.DERS_KAYIT
        ADD CONSTRAINT FK_DK_DONEM FOREIGN KEY (DonemID) REFERENCES dbo.DONEM (DonemID);
END;
GO

IF EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'UX_DERS_KAYIT_Ogrenci_Ders_Donem'
      AND object_id = OBJECT_ID(N'dbo.DERS_KAYIT')
      AND has_filter = 1
)
BEGIN
    DROP INDEX UX_DERS_KAYIT_Ogrenci_Ders_Donem ON dbo.DERS_KAYIT;
END;
GO

UPDATE dk
SET dk.DonemID = COALESCE(
    (
        SELECT TOP 1 dp.DonemID
        FROM dbo.DERS_PROGRAMI dp
        INNER JOIN dbo.DONEM dm ON dm.DonemID = dp.DonemID
        WHERE dp.DersID = dk.DersID
        ORDER BY
            CASE WHEN dk.HarfNotu IS NULL THEN dm.Aktif ELSE 1 - dm.Aktif END DESC,
            dm.Yil ASC,
            dm.Yariyil ASC
    ),
    (SELECT TOP 1 DonemID FROM dbo.DONEM ORDER BY Aktif DESC, Yil DESC, Yariyil DESC)
)
FROM dbo.DERS_KAYIT dk
WHERE dk.DonemID IS NULL;
GO

IF EXISTS (
    SELECT 1
    FROM sys.key_constraints
    WHERE name = N'UQ_DK_Ogrenci_Ders'
      AND parent_object_id = OBJECT_ID(N'dbo.DERS_KAYIT')
)
BEGIN
    ALTER TABLE dbo.DERS_KAYIT DROP CONSTRAINT UQ_DK_Ogrenci_Ders;
END;
GO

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
GO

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

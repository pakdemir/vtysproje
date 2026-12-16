-- Migration 14:
-- 1) dbo.DERS_KAYIT tablosuna dönem bazlı kayıt ve ders tekrarı desteği için DonemID kolonu ve FK ekler.
-- 2) Mevcut benzersiz kısıtı (OgrenciID, DersID) yerine dönem bazlı (OgrenciID, DersID, DonemID) benzersiz indeksi ile günceller.
-- 3) trg_DersKayit_InsteadOfInsert tetikleyicisini aynı dönemde mükerrer kaydı engelleyip farklı dönemde ders tekrarına izin verecek şekilde günceller.
-- 4) dbo.sp_NotOrtalamasi saklı yordamını DonemID ve BasariNotu desteğiyle günceller.
-- Idempotent: tekrar çalıştırılabilir.

USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

-- 1) DERS_KAYIT.DonemID kolonu
IF COL_LENGTH(N'dbo.DERS_KAYIT', N'DonemID') IS NULL
BEGIN
    ALTER TABLE dbo.DERS_KAYIT ADD DonemID INT NULL;
END;
GO

-- 2) FK_DK_DONEM
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_DK_DONEM')
BEGIN
    ALTER TABLE dbo.DERS_KAYIT
        ADD CONSTRAINT FK_DK_DONEM FOREIGN KEY (DonemID) REFERENCES dbo.DONEM(DonemID);
END;
GO

-- 2.5) Varsa eski filtered indeksi kaldır ve harf notu tetikleyicisini QUOTED_IDENTIFIER ON ile yenile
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

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.trg_DersKayit_HarfNotuHesapla
ON dbo.DERS_KAYIT
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF TRIGGER_NESTLEVEL() > 1 RETURN;

    UPDATE dk
    SET dk.HarfNotu = CASE
        WHEN i.VizeNotu IS NULL OR i.FinalNotu IS NULL THEN NULL
        ELSE
            CASE
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 90 THEN 'AA'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 85 THEN 'BA'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 80 THEN 'BB'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 75 THEN 'CB'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 70 THEN 'CC'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 65 THEN 'DC'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 60 THEN 'DD'
                ELSE 'FF'
            END
    END
    FROM dbo.DERS_KAYIT dk
    INNER JOIN inserted i ON dk.KayitID = i.KayitID;
END;
GO

-- 3) Mevcut DonemID IS NULL satırlarını en uygun mevcut dönemle doldur (mevcut verilere zarar vermeden)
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

-- 4) Eski (OgrenciID, DersID) tekil kısıtını kaldırıp dönem bazlı (OgrenciID, DersID, DonemID) tekillik ekle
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

-- Harf notu hesaplama tetikleyicisini QUOTED_IDENTIFIER ON ile yenile
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.trg_DersKayit_HarfNotuHesapla
ON dbo.DERS_KAYIT
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF TRIGGER_NESTLEVEL() > 1 RETURN;

    UPDATE dk
    SET dk.HarfNotu = CASE
        WHEN i.VizeNotu IS NULL OR i.FinalNotu IS NULL THEN NULL
        ELSE
            CASE
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 90 THEN 'AA'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 85 THEN 'BA'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 80 THEN 'BB'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 75 THEN 'CB'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 70 THEN 'CC'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 65 THEN 'DC'
                WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 60 THEN 'DD'
                ELSE 'FF'
            END
    END
    FROM dbo.DERS_KAYIT dk
    INNER JOIN inserted i ON dk.KayitID = i.KayitID;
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

-- 5) Mükerrer ders kaydı tetikleyicisini aynı dönem bazlı (farklı dönemde ders tekrarına izin veren) yapıya güncelle
CREATE OR ALTER TRIGGER dbo.trg_DersKayit_InsteadOfInsert
ON dbo.DERS_KAYIT
INSTEAD OF INSERT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @AktifDonemID INT = (
        SELECT TOP 1 DonemID
        FROM dbo.DONEM
        ORDER BY Aktif DESC, Yil DESC, Yariyil DESC
    );

    ;WITH Normalized AS (
        SELECT
            OgrenciID,
            DersID,
            ISNULL(DonemID, @AktifDonemID) AS DonemID,
            ISNULL(KayitTarihi, GETDATE()) AS KayitTarihi,
            VizeNotu,
            FinalNotu,
            HarfNotu
        FROM inserted
    )
    SELECT *
    INTO #InsNorm
    FROM Normalized;

    IF EXISTS (
        SELECT 1
        FROM #InsNorm i
        INNER JOIN dbo.DERS_KAYIT dk
            ON i.OgrenciID = dk.OgrenciID
           AND i.DersID = dk.DersID
           AND ISNULL(dk.DonemID, -1) = ISNULL(i.DonemID, -1)
    ) OR EXISTS (
        SELECT 1
        FROM #InsNorm
        GROUP BY OgrenciID, DersID, DonemID
        HAVING COUNT(*) > 1
    )
    BEGIN
        DROP TABLE #InsNorm;
        RAISERROR(N'Bu öğrenci belirtilen dönemde bu derse zaten kayıtlıdır!', 16, 1);
        RETURN;
    END;

    INSERT INTO dbo.DERS_KAYIT (OgrenciID, DersID, DonemID, KayitTarihi, VizeNotu, FinalNotu, HarfNotu)
    SELECT
        OgrenciID,
        DersID,
        DonemID,
        KayitTarihi,
        VizeNotu,
        FinalNotu,
        CASE
            WHEN VizeNotu IS NULL OR FinalNotu IS NULL THEN NULL
            ELSE
                CASE
                    WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 90 THEN 'AA'
                    WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 85 THEN 'BA'
                    WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 80 THEN 'BB'
                    WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 75 THEN 'CB'
                    WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 70 THEN 'CC'
                    WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 65 THEN 'DC'
                    WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 60 THEN 'DD'
                    ELSE 'FF'
                END
        END
    FROM #InsNorm;

    DROP TABLE #InsNorm;
END;
GO

-- 6) sp_NotOrtalamasi: DonemID ve BasariNotu alanları + tekrar derslerinde en güncel dönem esaslı sıralama
CREATE OR ALTER PROCEDURE dbo.sp_NotOrtalamasi
    @OgrenciID INT
AS
BEGIN
    SET NOCOUNT ON;

    ;WITH HamKayitlar AS (
        SELECT
            dk.KayitID,
            dk.OgrenciID,
            dk.DersID,
            dk.DonemID,
            dm.AkademikYil,
            dm.Yil,
            dm.Yariyil,
            ISNULL(dm.Aktif, 0) AS DonemAktif,
            d.DersKodu,
            d.DersAdi,
            d.Kredi,
            d.AKTS,
            dk.KayitTarihi,
            dk.VizeNotu,
            dk.FinalNotu,
            CASE
                WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL
                    THEN CAST(ROUND(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60, 2) AS DECIMAL(5, 2))
                ELSE NULL
            END AS BasariNotu,
            CASE
                WHEN NULLIF(LTRIM(RTRIM(dk.HarfNotu)), '') IS NOT NULL
                    THEN UPPER(LTRIM(RTRIM(dk.HarfNotu)))
                WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL THEN
                    CASE
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 90 THEN 'AA'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 85 THEN 'BA'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 80 THEN 'BB'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 75 THEN 'CB'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 70 THEN 'CC'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 65 THEN 'DC'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 60 THEN 'DD'
                        ELSE 'FF'
                    END
                ELSE NULL
            END AS EtkinHarfNotu
        FROM dbo.DERS_KAYIT dk
        INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
        LEFT JOIN dbo.DONEM dm ON dm.DonemID = dk.DonemID
        WHERE dk.OgrenciID = @OgrenciID
    ),
    TekilNotluKayitlar AS (
        SELECT
            *,
            ROW_NUMBER() OVER (
                PARTITION BY DersID
                ORDER BY ISNULL(Yil, 0) DESC, ISNULL(Yariyil, 0) DESC, KayitTarihi DESC, KayitID DESC
            ) AS DersSiraNo
        FROM HamKayitlar
        WHERE EtkinHarfNotu IS NOT NULL
    ),
    GanoIstatistik AS (
        SELECT
            COUNT(*) AS NotlandirilmisDersSayisi,
            ISNULL(SUM(CAST(Kredi AS INT)), 0) AS HesaplananKredi,
            ISNULL(SUM(CASE WHEN EtkinHarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN CAST(Kredi AS INT) ELSE 0 END), 0) AS TamamlananKredi,
            ISNULL(SUM(CASE WHEN EtkinHarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN CAST(AKTS AS INT) ELSE 0 END), 0) AS TamamlananAKTS,
            SUM(
                CAST(Kredi AS DECIMAL(10, 4)) *
                CASE EtkinHarfNotu
                    WHEN 'AA' THEN 4.0000
                    WHEN 'BA' THEN 3.5000
                    WHEN 'BB' THEN 3.0000
                    WHEN 'CB' THEN 2.5000
                    WHEN 'CC' THEN 2.0000
                    WHEN 'DC' THEN 1.5000
                    WHEN 'DD' THEN 1.0000
                    ELSE 0.0000
                END
            ) AS ToplamAgirlikliPuan
        FROM TekilNotluKayitlar
        WHERE DersSiraNo = 1 AND Kredi > 0
    ),
    KayitOzet AS (
        SELECT
            COUNT(*) AS ToplamDersSayisi,
            ISNULL(SUM(CAST(Kredi AS INT)), 0) AS ToplamKredi,
            ISNULL(SUM(CAST(AKTS AS INT)), 0) AS ToplamAKTS
        FROM HamKayitlar
    )
    SELECT
        o.OgrenciID,
        o.OgrenciNo,
        (o.Ad + N' ' + o.Soyad) AS OgrenciAdSoyad,
        o.Sinif,
        o.Email,
        o.Telefon,
        o.KayitTarihi,
        b.BolumAdi,
        f.FakulteAdi,
        ko.ToplamDersSayisi,
        gi.NotlandirilmisDersSayisi,
        ko.ToplamKredi,
        ko.ToplamAKTS,
        gi.HesaplananKredi,
        gi.TamamlananKredi,
        gi.TamamlananAKTS,
        CASE
            WHEN gi.HesaplananKredi > 0
                THEN CAST(ROUND(gi.ToplamAgirlikliPuan / CAST(gi.HesaplananKredi AS DECIMAL(10, 4)), 2) AS DECIMAL(4, 2))
            ELSE CAST(NULL AS DECIMAL(4, 2))
        END AS GANO
    FROM dbo.OGRENCI o
    INNER JOIN dbo.BOLUM b ON o.BolumID = b.BolumID
    INNER JOIN dbo.FAKULTE f ON b.FakulteID = f.FakulteID
    CROSS JOIN KayitOzet ko
    CROSS JOIN GanoIstatistik gi
    WHERE o.OgrenciID = @OgrenciID;

    SELECT
        dk.KayitID,
        d.DersID,
        dk.DonemID,
        dm.AkademikYil,
        dm.Yil,
        dm.Yariyil,
        d.DersKodu,
        d.DersAdi,
        d.Kredi,
        d.AKTS,
        dk.KayitTarihi,
        dk.VizeNotu,
        dk.FinalNotu,
        CASE
            WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL
                THEN CAST(ROUND(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60, 2) AS DECIMAL(5, 2))
            ELSE NULL
        END AS BasariNotu,
        ef.EtkinHarfNotu AS HarfNotu,
        CASE ef.EtkinHarfNotu
            WHEN 'AA' THEN 4.0
            WHEN 'BA' THEN 3.5
            WHEN 'BB' THEN 3.0
            WHEN 'CB' THEN 2.5
            WHEN 'CC' THEN 2.0
            WHEN 'DC' THEN 1.5
            WHEN 'DD' THEN 1.0
            WHEN 'FF' THEN 0.0
            ELSE NULL
        END AS Katsayi,
        CASE
            WHEN ef.EtkinHarfNotu IS NOT NULL THEN
                (CASE ef.EtkinHarfNotu
                    WHEN 'AA' THEN 4.0
                    WHEN 'BA' THEN 3.5
                    WHEN 'BB' THEN 3.0
                    WHEN 'CB' THEN 2.5
                    WHEN 'CC' THEN 2.0
                    WHEN 'DC' THEN 1.5
                    WHEN 'DD' THEN 1.0
                    ELSE 0.0
                END) * d.Kredi
            ELSE NULL
        END AS AgirlikliPuan,
        CASE
            WHEN ef.EtkinHarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN N'Geçti'
            WHEN ef.EtkinHarfNotu = 'FF' THEN N'Kaldı'
            ELSE N'Not Girilmedi'
        END AS Durum
    FROM dbo.DERS_KAYIT dk
    INNER JOIN dbo.DERS d ON dk.DersID = d.DersID
    LEFT JOIN dbo.DONEM dm ON dm.DonemID = dk.DonemID
    CROSS APPLY (
        SELECT
            CASE
                WHEN NULLIF(LTRIM(RTRIM(dk.HarfNotu)), '') IS NOT NULL
                    THEN UPPER(LTRIM(RTRIM(dk.HarfNotu)))
                WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL THEN
                    CASE
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 90 THEN 'AA'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 85 THEN 'BA'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 80 THEN 'BB'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 75 THEN 'CB'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 70 THEN 'CC'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 65 THEN 'DC'
                        WHEN (dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60) >= 60 THEN 'DD'
                        ELSE 'FF'
                    END
                ELSE NULL
            END AS EtkinHarfNotu
    ) ef
    WHERE dk.OgrenciID = @OgrenciID
    ORDER BY ISNULL(dm.Yil, 9999), ISNULL(dm.Yariyil, 9), d.DersKodu, dk.KayitTarihi DESC;
END;
GO

-- Migration 13:
-- dbo.sp_NotOrtalamasi saklı yordamını gerçek kredi ağırlıklı GANO kurallarına göre düzeltir:
-- 1) Henüz kesinleşmiş notu olmayan dersler GANO pay ve paydasına dahil edilmez.
-- 2) Hiç kesinleşmiş notu olmayan öğrencilerde yanıltıcı 0.00 yerine NULL döner.
-- 3) Vize ve Final notu dolu olup HarfNotu NULL kalmış olası kayıtlarda %40 Vize + %60 Final kuralıyla harf notunu türetir.
-- 4) Aynı ders için birden fazla kayıt bulunması halinde (ders tekrarı) yalnızca en güncel kesinleşmiş kayıt GANO'ya dahil edilir.
-- 5) NotlandirilmisDersSayisi, HesaplananKredi ve Sinif alanlarını da döndürür.

USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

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
            d.DersKodu,
            d.DersAdi,
            d.Kredi,
            d.AKTS,
            dk.KayitTarihi,
            dk.VizeNotu,
            dk.FinalNotu,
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
        WHERE dk.OgrenciID = @OgrenciID
    ),
    TekilNotluKayitlar AS (
        SELECT
            *,
            ROW_NUMBER() OVER (
                PARTITION BY DersID
                ORDER BY KayitTarihi DESC, KayitID DESC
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

    -- Tablo 2: Ders Detayları
    SELECT
        dk.KayitID,
        d.DersID,
        d.DersKodu,
        d.DersAdi,
        d.Kredi,
        d.AKTS,
        dk.KayitTarihi,
        dk.VizeNotu,
        dk.FinalNotu,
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
    ORDER BY d.DersKodu, dk.KayitTarihi DESC;
END;
GO

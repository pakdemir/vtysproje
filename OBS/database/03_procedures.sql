USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraAd
    @Ad nvarchar(60) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT *
    FROM dbo.OGRENCI
    WHERE NULLIF(LTRIM(RTRIM(@Ad)), N'') IS NULL
       OR Ad LIKE N'%' + @Ad + N'%'
    ORDER BY Soyad, Ad;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraSoyad
    @Soyad nvarchar(60) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT *
    FROM dbo.OGRENCI
    WHERE NULLIF(LTRIM(RTRIM(@Soyad)), N'') IS NULL
       OR Soyad LIKE N'%' + @Soyad + N'%'
    ORDER BY Soyad, Ad;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraAdSoyad
    @Ad    nvarchar(60) = NULL,
    @Soyad nvarchar(60) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        o.*,
        b.BolumAdi,
        f.FakulteID,
        f.FakulteAdi
    FROM dbo.OGRENCI o
    LEFT JOIN dbo.BOLUM b ON b.BolumID = o.BolumID
    LEFT JOIN dbo.FAKULTE f ON f.FakulteID = b.FakulteID
    WHERE (NULLIF(LTRIM(RTRIM(@Ad)),    N'') IS NULL OR o.Ad    LIKE N'%' + @Ad    + N'%')
      AND (NULLIF(LTRIM(RTRIM(@Soyad)), N'') IS NULL OR o.Soyad LIKE N'%' + @Soyad + N'%')
    ORDER BY o.Soyad, o.Ad;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_DersKayitRapor
    @DonemID int = NULL,
    @BolumID int = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        dk.KayitID,
        o.OgrenciID,
        o.OgrenciNo,
        CONCAT(o.Ad, N' ', o.Soyad) AS OgrenciAdSoyad,
        b.BolumID,
        b.BolumAdi,
        f.FakulteAdi,
        d.DersID,
        d.DersKodu,
        d.DersAdi,
        d.Kredi,
        d.AKTS,
        ISNULL(don.DonemID, 0) AS DonemID,
        CASE
            WHEN don.DonemID IS NULL THEN N'Belirtilmemiş'
            ELSE CONCAT(
                ISNULL(don.AkademikYil, CONCAT(don.Yil, N'-', don.Yil + 1)),
                N' ',
                CASE don.Yariyil
                    WHEN 1 THEN N'Güz'
                    WHEN 2 THEN N'Bahar'
                    WHEN 3 THEN N'Yaz'
                    ELSE CAST(don.Yariyil AS nvarchar(10))
                END
            )
        END AS DonemAdi,
        dk.KayitTarihi,
        dk.VizeNotu,
        dk.FinalNotu,
        dk.HarfNotu,
        CASE
            WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL
                THEN ROUND(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60, 2)
            ELSE NULL
        END AS BasariNotu
    FROM dbo.DERS_KAYIT dk
    INNER JOIN dbo.OGRENCI o ON o.OgrenciID = dk.OgrenciID
    INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
    INNER JOIN dbo.BOLUM b ON b.BolumID = d.BolumID
    INNER JOIN dbo.FAKULTE f ON f.FakulteID = b.FakulteID
    LEFT JOIN dbo.DONEM don ON don.DonemID = dk.DonemID
    WHERE (@DonemID IS NULL OR @DonemID = 0 OR don.DonemID = @DonemID)
      AND (@BolumID IS NULL OR @BolumID = 0 OR b.BolumID = @BolumID)
    ORDER BY b.BolumAdi, ISNULL(don.Yil, 9999), ISNULL(don.Yariyil, 9), d.DersKodu, o.Ad, o.Soyad;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_NotOrtalamasi
    @OgrenciID int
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
                    THEN CAST(ROUND(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60, 2) AS decimal(5,2))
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
            ISNULL(SUM(CAST(Kredi AS int)), 0) AS HesaplananKredi,
            ISNULL(SUM(CASE WHEN EtkinHarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN CAST(Kredi AS int) ELSE 0 END), 0) AS TamamlananKredi,
            ISNULL(SUM(CASE WHEN EtkinHarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN CAST(AKTS AS int) ELSE 0 END), 0) AS TamamlananAKTS,
            SUM(
                CAST(Kredi AS decimal(10,4)) *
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
            ISNULL(SUM(CAST(Kredi AS int)), 0) AS ToplamKredi,
            ISNULL(SUM(CAST(AKTS AS int)), 0) AS ToplamAKTS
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
                THEN CAST(ROUND(gi.ToplamAgirlikliPuan / CAST(gi.HesaplananKredi AS decimal(10,4)), 2) AS decimal(4,2))
            ELSE CAST(NULL AS decimal(4,2))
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
                THEN CAST(ROUND(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60, 2) AS decimal(5,2))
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

CREATE OR ALTER PROCEDURE dbo.sp_BolumIstatistik
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        b.BolumID,
        b.BolumAdi,
        f.FakulteID,
        f.FakulteAdi,
        COUNT(DISTINCT o.OgrenciID) AS ToplamOgrenciSayisi,
        COUNT(DISTINCT d.DersID) AS ToplamDersSayisi,
        COUNT(DISTINCT a.AkademisyenID) AS ToplamAkademisyenSayisi,
        ISNULL(ks.ToplamKayitSayisi, 0) AS ToplamKayitSayisi,
        ks.BolumOrtalamasi
    FROM dbo.BOLUM b
    INNER JOIN dbo.FAKULTE f ON b.FakulteID = f.FakulteID
    LEFT JOIN dbo.OGRENCI o ON b.BolumID = o.BolumID
    LEFT JOIN dbo.DERS d ON b.BolumID = d.BolumID
    LEFT JOIN dbo.AKADEMISYEN a ON b.BolumID = a.BolumID
    LEFT JOIN (
        SELECT
            dr.BolumID,
            COUNT(dk.KayitID) AS ToplamKayitSayisi,
            ROUND(AVG(CASE
                WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL
                    THEN CAST(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60 AS float)
                ELSE NULL
            END), 2) AS BolumOrtalamasi
        FROM dbo.DERS dr
        INNER JOIN dbo.DERS_KAYIT dk ON dr.DersID = dk.DersID
        GROUP BY dr.BolumID
    ) ks ON b.BolumID = ks.BolumID
    GROUP BY b.BolumID, b.BolumAdi, f.FakulteID, f.FakulteAdi, ks.ToplamKayitSayisi, ks.BolumOrtalamasi
    ORDER BY f.FakulteAdi, b.BolumAdi;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_DersBasari
AS
BEGIN
    SET NOCOUNT ON;

    ;WITH DersIstatistik AS (
        SELECT
            dk.DersID,
            COUNT(dk.KayitID) AS KayitliOgrenciSayisi,
            ROUND(AVG(CAST(dk.VizeNotu AS float)), 2) AS VizeOrtalamasi,
            ROUND(AVG(CAST(dk.FinalNotu AS float)), 2) AS FinalOrtalamasi,
            ROUND(AVG(CASE
                WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL
                    THEN CAST(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60 AS float)
                ELSE NULL
            END), 2) AS GenelOrtalama,
            SUM(CASE WHEN dk.HarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN 1 ELSE 0 END) AS GecenOgrenciSayisi,
            SUM(CASE WHEN dk.HarfNotu = 'FF' THEN 1 ELSE 0 END) AS KalanOgrenciSayisi,
            COUNT(CASE WHEN dk.HarfNotu IS NOT NULL THEN 1 END) AS NotlandirilmisSayisi
        FROM dbo.DERS_KAYIT dk
        GROUP BY dk.DersID
    )
    SELECT
        d.DersID,
        d.DersKodu,
        d.DersAdi,
        b.BolumAdi,
        ISNULL(hoca.AkademisyenAdi, N'Atanmadı') AS AkademisyenAdi,
        d.Kredi,
        d.AKTS,
        ISNULL(di.KayitliOgrenciSayisi, 0) AS KayitliOgrenciSayisi,
        di.VizeOrtalamasi,
        di.FinalOrtalamasi,
        di.GenelOrtalama,
        ISNULL(di.GecenOgrenciSayisi, 0) AS GecenOgrenciSayisi,
        ISNULL(di.KalanOgrenciSayisi, 0) AS KalanOgrenciSayisi,
        ROUND(
            CASE
                WHEN ISNULL(di.NotlandirilmisSayisi, 0) > 0
                    THEN (CAST(di.GecenOgrenciSayisi AS float) / CAST(di.NotlandirilmisSayisi AS float)) * 100.0
                ELSE 0.0
            END, 2) AS BasariYuzdesi
    FROM dbo.DERS d
    INNER JOIN dbo.BOLUM b ON d.BolumID = b.BolumID
    LEFT JOIN DersIstatistik di ON di.DersID = d.DersID
    OUTER APPLY (
        SELECT TOP 1
            CONCAT(a.Unvan, N' ', a.Ad, N' ', a.Soyad) AS AkademisyenAdi
        FROM dbo.DERS_PROGRAMI dp
        INNER JOIN dbo.AKADEMISYEN a ON a.AkademisyenID = dp.AkademisyenID
        LEFT JOIN dbo.DONEM dm ON dm.DonemID = dp.DonemID
        WHERE dp.DersID = d.DersID
        ORDER BY ISNULL(dm.Aktif, 0) DESC, ISNULL(dm.Yil, 0) DESC, ISNULL(dm.Yariyil, 0) DESC, dp.ProgramID DESC
    ) hoca
    ORDER BY d.DersKodu;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_AkademisyenProgram
    @DonemID int = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        dp.ProgramID,
        dp.Derslik,
        dp.Gun,
        CONVERT(varchar(5), dp.Saat, 108) AS Saat,
        CASE WHEN dp.BitisSaati IS NOT NULL THEN CONVERT(varchar(5), dp.BitisSaati, 108) ELSE NULL END AS BitisSaati,
        a.AkademisyenID,
        CONCAT(a.Unvan, N' ', a.Ad, N' ', a.Soyad) AS AkademisyenAdSoyad,
        a.Unvan,
        a.Email,
        b.BolumAdi,
        f.FakulteAdi,
        d.DersID,
        d.DersKodu,
        d.DersAdi,
        d.Kredi,
        d.AKTS,
        don.DonemID,
        don.AkademikYil,
        don.Yil,
        don.Yariyil,
        CONCAT(
            ISNULL(don.AkademikYil, CONCAT(don.Yil, N'-', don.Yil + 1)),
            N' ',
            CASE don.Yariyil
                WHEN 1 THEN N'Güz'
                WHEN 2 THEN N'Bahar'
                WHEN 3 THEN N'Yaz'
                ELSE CAST(don.Yariyil AS nvarchar(10))
            END
        ) AS DonemAdi
    FROM dbo.DERS_PROGRAMI dp
    INNER JOIN dbo.AKADEMISYEN a ON dp.AkademisyenID = a.AkademisyenID
    INNER JOIN dbo.BOLUM b ON a.BolumID = b.BolumID
    INNER JOIN dbo.FAKULTE f ON b.FakulteID = f.FakulteID
    INNER JOIN dbo.DONEM don ON dp.DonemID = don.DonemID
    LEFT JOIN dbo.DERS d ON d.DersID = dp.DersID
    WHERE (@DonemID IS NULL OR @DonemID = 0 OR dp.DonemID = @DonemID)
    ORDER BY don.Yil DESC, don.Yariyil DESC, a.Soyad,
        CASE dp.Gun
            WHEN N'Pazartesi' THEN 1
            WHEN N'Salı'      THEN 2
            WHEN N'Çarşamba'  THEN 3
            WHEN N'Perşembe'  THEN 4
            WHEN N'Cuma'      THEN 5
            WHEN N'Cumartesi' THEN 6
            WHEN N'Pazar'     THEN 7
            ELSE 8
        END,
        dp.Saat;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_SilmeIslemi
    @TabloAdi       sysname,
    @KayitID        int,
    @SilenKullanici nvarchar(100)
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @TabloTemiz sysname = UPPER(LTRIM(RTRIM(@TabloAdi)));
    DECLARE @IdKolon    sysname;
    DECLARE @Sql        nvarchar(max);
    DECLARE @ErrMsg     nvarchar(4000);
    DECLARE @ErrSev     int;
    DECLARE @ErrState   int;

    IF @TabloTemiz NOT IN (
        N'OGRENCI', N'DERS', N'DERS_KAYIT', N'AKADEMISYEN',
        N'FAKULTE', N'BOLUM', N'DONEM', N'DERS_PROGRAMI', N'DERSLIK'
    )
    BEGIN
        RAISERROR(N'Geçersiz tablo adı belirtildi.', 16, 1);
        RETURN;
    END;

    SET @IdKolon = CASE @TabloTemiz
        WHEN N'OGRENCI'       THEN N'OgrenciID'
        WHEN N'DERS'          THEN N'DersID'
        WHEN N'DERS_KAYIT'    THEN N'KayitID'
        WHEN N'AKADEMISYEN'   THEN N'AkademisyenID'
        WHEN N'FAKULTE'       THEN N'FakulteID'
        WHEN N'BOLUM'         THEN N'BolumID'
        WHEN N'DONEM'         THEN N'DonemID'
        WHEN N'DERSLIK'       THEN N'DerslikID'
        ELSE N'ProgramID'
    END;

    BEGIN TRY
        BEGIN TRANSACTION;

        EXEC sys.sp_set_session_context @key = N'SilenKullanici', @value = @SilenKullanici;

        SET @Sql = N'DELETE FROM dbo.' + QUOTENAME(@TabloTemiz) + N' WHERE ' + QUOTENAME(@IdKolon) + N' = @id;';
        EXEC sp_executesql @Sql, N'@id int', @id = @KayitID;

        EXEC sys.sp_set_session_context @key = N'SilenKullanici', @value = NULL;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        EXEC sys.sp_set_session_context @key = N'SilenKullanici', @value = NULL;

        SELECT
            @ErrMsg   = ERROR_MESSAGE(),
            @ErrSev   = ERROR_SEVERITY(),
            @ErrState = ERROR_STATE();

        IF @ErrState = 0 SET @ErrState = 1;
        RAISERROR(@ErrMsg, @ErrSev, @ErrState);
    END CATCH;
END;
GO

-- ========================================================
-- 03_procedures.sql - Ogrenci Bilgi Sistemi (OBS) Sakli Yordamlari
-- ========================================================

USE OBSDB;
GO

-- 1. sp_OgrenciAraAd
CREATE OR ALTER PROCEDURE sp_OgrenciAraAd
    @Ad NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        o.OgrenciID,
        o.OgrenciNo,
        o.Ad,
        o.Soyad,
        o.Email,
        o.Telefon,
        o.KayitTarihi,
        b.BolumID,
        b.BolumAdi,
        f.FakulteID,
        f.FakulteAdi
    FROM OGRENCI o
    INNER JOIN BOLUM b ON o.BolumID = b.BolumID
    INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
    WHERE (@Ad IS NULL OR LTRIM(RTRIM(@Ad)) = '' OR o.Ad LIKE '%' + @Ad + '%')
    ORDER BY o.Ad, o.Soyad;
END;
GO

-- 2. sp_OgrenciAraSoyad
CREATE OR ALTER PROCEDURE sp_OgrenciAraSoyad
    @Soyad NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        o.OgrenciID,
        o.OgrenciNo,
        o.Ad,
        o.Soyad,
        o.Email,
        o.Telefon,
        o.KayitTarihi,
        b.BolumID,
        b.BolumAdi,
        f.FakulteID,
        f.FakulteAdi
    FROM OGRENCI o
    INNER JOIN BOLUM b ON o.BolumID = b.BolumID
    INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
    WHERE (@Soyad IS NULL OR LTRIM(RTRIM(@Soyad)) = '' OR o.Soyad LIKE '%' + @Soyad + '%')
    ORDER BY o.Soyad, o.Ad;
END;
GO

-- 3. sp_OgrenciAraAdSoyad
CREATE OR ALTER PROCEDURE sp_OgrenciAraAdSoyad
    @Ad NVARCHAR(50) = NULL,
    @Soyad NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        o.OgrenciID,
        o.OgrenciNo,
        o.Ad,
        o.Soyad,
        o.Email,
        o.Telefon,
        o.KayitTarihi,
        b.BolumID,
        b.BolumAdi,
        f.FakulteID,
        f.FakulteAdi
    FROM OGRENCI o
    INNER JOIN BOLUM b ON o.BolumID = b.BolumID
    INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
    WHERE (@Ad IS NULL OR LTRIM(RTRIM(@Ad)) = '' OR o.Ad LIKE '%' + @Ad + '%')
      AND (@Soyad IS NULL OR LTRIM(RTRIM(@Soyad)) = '' OR o.Soyad LIKE '%' + @Soyad + '%')
    ORDER BY o.Ad, o.Soyad;
END;
GO

-- 4. sp_DersKayitRapor
CREATE OR ALTER PROCEDURE sp_DersKayitRapor
    @DonemID INT = NULL,
    @BolumID INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        dk.KayitID,
        o.OgrenciID,
        o.OgrenciNo,
        (o.Ad + ' ' + o.Soyad) AS OgrenciAdSoyad,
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
            ELSE CONCAT(don.Yil, N' - ', CASE don.Yariyil WHEN 1 THEN N'Güz' WHEN 2 THEN N'Bahar' WHEN 3 THEN N'Yaz' ELSE CAST(don.Yariyil AS NVARCHAR(10)) END)
        END AS DonemAdi,
        dk.KayitTarihi,
        dk.VizeNotu,
        dk.FinalNotu,
        dk.HarfNotu,
        CASE 
            WHEN dk.FinalNotu IS NOT NULL 
            THEN ROUND(ISNULL(dk.VizeNotu, 0) * 0.40 + dk.FinalNotu * 0.60, 2)
            ELSE NULL 
        END AS BasariNotu
    FROM DERS_KAYIT dk
    INNER JOIN OGRENCI o ON dk.OgrenciID = o.OgrenciID
    INNER JOIN DERS d ON dk.DersID = d.DersID
    INNER JOIN BOLUM b ON d.BolumID = b.BolumID
    INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
    LEFT JOIN DERS_PROGRAMI dp ON d.ProgramID = dp.ProgramID
    LEFT JOIN DONEM don ON dp.DonemID = don.DonemID
    WHERE (@DonemID IS NULL OR @DonemID = 0 OR don.DonemID = @DonemID)
      AND (@BolumID IS NULL OR @BolumID = 0 OR b.BolumID = @BolumID)
    ORDER BY b.BolumAdi, d.DersKodu, o.Ad, o.Soyad;
END;
GO

-- 5. sp_NotOrtalamasi (Öğrenci Transkripti ve GANO)
CREATE OR ALTER PROCEDURE sp_NotOrtalamasi
    @OgrenciID INT
AS
BEGIN
    SET NOCOUNT ON;

    -- Tablo 1: Öğrenci ve Genel İstatistik Bilgileri
    SELECT 
        o.OgrenciID,
        o.OgrenciNo,
        (o.Ad + ' ' + o.Soyad) AS OgrenciAdSoyad,
        o.Email,
        o.Telefon,
        o.KayitTarihi,
        b.BolumAdi,
        f.FakulteAdi,
        COUNT(dk.KayitID) AS ToplamDersSayisi,
        ISNULL(SUM(d.Kredi), 0) AS ToplamKredi,
        ISNULL(SUM(d.AKTS), 0) AS ToplamAKTS,
        ISNULL(SUM(CASE WHEN dk.HarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN d.Kredi ELSE 0 END), 0) AS TamamlananKredi,
        ISNULL(SUM(CASE WHEN dk.HarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN d.AKTS ELSE 0 END), 0) AS TamamlananAKTS,
        ROUND(
            CASE 
                WHEN SUM(CASE WHEN dk.HarfNotu IS NOT NULL THEN d.Kredi ELSE 0 END) > 0 
                THEN CAST(SUM(CASE 
                    WHEN dk.HarfNotu = 'AA' THEN 4.0 * d.Kredi
                    WHEN dk.HarfNotu = 'BA' THEN 3.5 * d.Kredi
                    WHEN dk.HarfNotu = 'BB' THEN 3.0 * d.Kredi
                    WHEN dk.HarfNotu = 'CB' THEN 2.5 * d.Kredi
                    WHEN dk.HarfNotu = 'CC' THEN 2.0 * d.Kredi
                    WHEN dk.HarfNotu = 'DC' THEN 1.5 * d.Kredi
                    WHEN dk.HarfNotu = 'DD' THEN 1.0 * d.Kredi
                    ELSE 0.0 END) AS FLOAT) / 
                     CAST(SUM(CASE WHEN dk.HarfNotu IS NOT NULL THEN d.Kredi ELSE 0 END) AS FLOAT)
                ELSE 0.0 
            END, 2) AS GANO
    FROM OGRENCI o
    INNER JOIN BOLUM b ON o.BolumID = b.BolumID
    INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
    LEFT JOIN DERS_KAYIT dk ON o.OgrenciID = dk.OgrenciID
    LEFT JOIN DERS d ON dk.DersID = d.DersID
    WHERE o.OgrenciID = @OgrenciID
    GROUP BY o.OgrenciID, o.OgrenciNo, o.Ad, o.Soyad, o.Email, o.Telefon, o.KayitTarihi, b.BolumAdi, f.FakulteAdi;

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
        dk.HarfNotu,
        CASE 
            WHEN dk.HarfNotu = 'AA' THEN 4.0
            WHEN dk.HarfNotu = 'BA' THEN 3.5
            WHEN dk.HarfNotu = 'BB' THEN 3.0
            WHEN dk.HarfNotu = 'CB' THEN 2.5
            WHEN dk.HarfNotu = 'CC' THEN 2.0
            WHEN dk.HarfNotu = 'DC' THEN 1.5
            WHEN dk.HarfNotu = 'DD' THEN 1.0
            WHEN dk.HarfNotu = 'FF' THEN 0.0
            ELSE NULL 
        END AS Katsayi,
        CASE 
            WHEN dk.HarfNotu IS NOT NULL THEN 
                (CASE 
                    WHEN dk.HarfNotu = 'AA' THEN 4.0
                    WHEN dk.HarfNotu = 'BA' THEN 3.5
                    WHEN dk.HarfNotu = 'BB' THEN 3.0
                    WHEN dk.HarfNotu = 'CB' THEN 2.5
                    WHEN dk.HarfNotu = 'CC' THEN 2.0
                    WHEN dk.HarfNotu = 'DC' THEN 1.5
                    WHEN dk.HarfNotu = 'DD' THEN 1.0
                    ELSE 0.0 
                END) * d.Kredi
            ELSE NULL 
        END AS AgirlikliPuan,
        CASE 
            WHEN dk.HarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN N'Geçti'
            WHEN dk.HarfNotu = 'FF' THEN N'Kaldı'
            ELSE N'Devam Ediyor'
        END AS Durum
    FROM DERS_KAYIT dk
    INNER JOIN DERS d ON dk.DersID = d.DersID
    WHERE dk.OgrenciID = @OgrenciID
    ORDER BY d.DersKodu;
END;
GO

-- 6. sp_BolumIstatistik
CREATE OR ALTER PROCEDURE sp_BolumIstatistik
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
    FROM BOLUM b
    INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
    LEFT JOIN OGRENCI o ON b.BolumID = o.BolumID
    LEFT JOIN DERS d ON b.BolumID = d.BolumID
    LEFT JOIN AKADEMISYEN a ON b.BolumID = a.BolumID
    LEFT JOIN (
        SELECT 
            dr.BolumID,
            COUNT(dk.KayitID) AS ToplamKayitSayisi,
            ROUND(AVG(CASE 
                WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL 
                THEN CAST(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60 AS FLOAT)
                ELSE NULL 
            END), 2) AS BolumOrtalamasi
        FROM DERS dr
        INNER JOIN DERS_KAYIT dk ON dr.DersID = dk.DersID
        GROUP BY dr.BolumID
    ) ks ON b.BolumID = ks.BolumID
    GROUP BY b.BolumID, b.BolumAdi, f.FakulteID, f.FakulteAdi, ks.ToplamKayitSayisi, ks.BolumOrtalamasi
    ORDER BY f.FakulteAdi, b.BolumAdi;
END;
GO

-- 7. sp_DersBasari
CREATE OR ALTER PROCEDURE sp_DersBasari
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        d.DersID,
        d.DersKodu,
        d.DersAdi,
        b.BolumAdi,
        ISNULL(a.Unvan + N' ' + a.Ad + N' ' + a.Soyad, N'Atanmadı') AS AkademisyenAdi,
        d.Kredi,
        d.AKTS,
        COUNT(dk.KayitID) AS KayitliOgrenciSayisi,
        ROUND(AVG(dk.VizeNotu), 2) AS VizeOrtalamasi,
        ROUND(AVG(dk.FinalNotu), 2) AS FinalOrtalamasi,
        ROUND(AVG(CASE WHEN dk.FinalNotu IS NOT NULL THEN (ISNULL(dk.VizeNotu, 0) * 0.40 + dk.FinalNotu * 0.60) ELSE NULL END), 2) AS GenelOrtalama,
        SUM(CASE WHEN dk.HarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN 1 ELSE 0 END) AS GecenOgrenciSayisi,
        SUM(CASE WHEN dk.HarfNotu = 'FF' THEN 1 ELSE 0 END) AS KalanOgrenciSayisi,
        ROUND(
            CASE 
                WHEN COUNT(CASE WHEN dk.HarfNotu IS NOT NULL THEN 1 END) > 0 
                THEN (CAST(SUM(CASE WHEN dk.HarfNotu IN ('AA','BA','BB','CB','CC','DC','DD') THEN 1 ELSE 0 END) AS FLOAT) / 
                     CAST(COUNT(CASE WHEN dk.HarfNotu IS NOT NULL THEN 1 END) AS FLOAT)) * 100.0
                ELSE 0.0 
            END, 2) AS BasariYuzdesi
    FROM DERS d
    INNER JOIN BOLUM b ON d.BolumID = b.BolumID
    LEFT JOIN DERS_PROGRAMI dp ON d.ProgramID = dp.ProgramID
    LEFT JOIN AKADEMISYEN a ON dp.AkademisyenID = a.AkademisyenID
    LEFT JOIN DERS_KAYIT dk ON d.DersID = dk.DersID
    GROUP BY d.DersID, d.DersKodu, d.DersAdi, b.BolumAdi, a.Unvan, a.Ad, a.Soyad, d.Kredi, d.AKTS
    ORDER BY d.DersKodu;
END;
GO

-- 8. sp_AkademisyenProgram
CREATE OR ALTER PROCEDURE sp_AkademisyenProgram
    @DonemID INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        dp.ProgramID,
        dp.Derslik,
        dp.Gun,
        CONVERT(VARCHAR(5), dp.Saat, 108) AS Saat,
        a.AkademisyenID,
        (a.Unvan + N' ' + a.Ad + N' ' + a.Soyad) AS AkademisyenAdSoyad,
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
        don.Yil,
        don.Yariyil,
        CONCAT(don.Yil, N' - ', CASE don.Yariyil WHEN 1 THEN N'Güz' WHEN 2 THEN N'Bahar' WHEN 3 THEN N'Yaz' ELSE CAST(don.Yariyil AS NVARCHAR(10)) END) AS DonemAdi
    FROM DERS_PROGRAMI dp
    INNER JOIN AKADEMISYEN a ON dp.AkademisyenID = a.AkademisyenID
    INNER JOIN BOLUM b ON a.BolumID = b.BolumID
    INNER JOIN FAKULTE f ON b.FakulteID = f.FakulteID
    INNER JOIN DONEM don ON dp.DonemID = don.DonemID
    LEFT JOIN DERS d ON d.ProgramID = dp.ProgramID
    WHERE (@DonemID IS NULL OR @DonemID = 0 OR dp.DonemID = @DonemID)
    ORDER BY don.DonemID DESC, a.Soyad, dp.Gun, dp.Saat;
END;
GO

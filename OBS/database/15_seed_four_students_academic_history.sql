USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

BEGIN TRANSACTION;

DECLARE @BmBolumID INT = (SELECT TOP 1 BolumID FROM dbo.BOLUM WHERE BolumAdi = N'Bilgisayar Mühendisliği');
IF @BmBolumID IS NULL
BEGIN
    DECLARE @MuhFakulteID INT = (SELECT TOP 1 FakulteID FROM dbo.FAKULTE WHERE FakulteAdi = N'Mühendislik Fakültesi');
    IF @MuhFakulteID IS NULL
    BEGIN
        INSERT INTO dbo.FAKULTE (FakulteAdi) VALUES (N'Mühendislik Fakültesi');
        SET @MuhFakulteID = CAST(SCOPE_IDENTITY() AS INT);
    END;
    INSERT INTO dbo.BOLUM (FakulteID, BolumAdi) VALUES (@MuhFakulteID, N'Bilgisayar Mühendisliği');
    SET @BmBolumID = CAST(SCOPE_IDENTITY() AS INT);
END;

DECLARE @HedefOgrenciler TABLE (
    OgrenciNo VARCHAR(20) PRIMARY KEY,
    Ad NVARCHAR(60) NOT NULL,
    Soyad NVARCHAR(60) NOT NULL,
    Email NVARCHAR(160) NOT NULL
);

INSERT INTO @HedefOgrenciler (OgrenciNo, Ad, Soyad, Email)
VALUES
    ('231002040', N'Halime Sude', N'Pakdemir', N'halime.pakdemir@ogr.duzce.edu.tr'),
    ('231002036', N'Yaren Naz',   N'Bildik',   N'yaren.bildik@ogr.duzce.edu.tr'),
    ('231002059', N'Sümeyye',     N'Doğan',    N'sumeyye.dogan@ogr.duzce.edu.tr'),
    ('231002057', N'Ayça Melek',  N'Kurt',     N'aycakrt53@gmail.com');

INSERT INTO dbo.OGRENCI (OgrenciNo, BolumID, Ad, Soyad, Email, Sinif)
SELECT h.OgrenciNo, @BmBolumID, h.Ad, h.Soyad, h.Email, 3
FROM @HedefOgrenciler h
WHERE NOT EXISTS (SELECT 1 FROM dbo.OGRENCI o WHERE o.OgrenciNo = h.OgrenciNo);

UPDATE o
SET o.BolumID = @BmBolumID,
    o.Sinif   = 3
FROM dbo.OGRENCI o
INNER JOIN @HedefOgrenciler h ON h.OgrenciNo = o.OgrenciNo
WHERE o.BolumID <> @BmBolumID OR ISNULL(o.Sinif, 0) <> 3;

DECLARE @IdHalime INT = (SELECT OgrenciID FROM dbo.OGRENCI WHERE OgrenciNo = '231002040');
DECLARE @IdYaren  INT = (SELECT OgrenciID FROM dbo.OGRENCI WHERE OgrenciNo = '231002036');
DECLARE @IdSumeyye INT = (SELECT OgrenciID FROM dbo.OGRENCI WHERE OgrenciNo = '231002059');
DECLARE @IdAyca   INT = (SELECT OgrenciID FROM dbo.OGRENCI WHERE OgrenciNo = '231002057');

IF NOT EXISTS (SELECT 1 FROM dbo.DONEM WHERE Yil = 2024 AND Yariyil = 1)
    INSERT INTO dbo.DONEM (Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif, AkademikYil)
    VALUES (2024, 1, '2024-09-16', '2025-01-17', 0, N'2024-2025');

IF NOT EXISTS (SELECT 1 FROM dbo.DONEM WHERE Yil = 2024 AND Yariyil = 2)
    INSERT INTO dbo.DONEM (Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif, AkademikYil)
    VALUES (2024, 2, '2025-02-17', '2025-06-20', 0, N'2024-2025');

IF NOT EXISTS (SELECT 1 FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 1)
    INSERT INTO dbo.DONEM (Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif, AkademikYil)
    VALUES (2025, 1, '2025-09-15', '2026-01-15', 0, N'2025-2026');

IF NOT EXISTS (SELECT 1 FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 2)
    INSERT INTO dbo.DONEM (Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif, AkademikYil)
    VALUES (2025, 2, '2026-02-16', '2026-06-19', 0, N'2025-2026');

IF NOT EXISTS (SELECT 1 FROM dbo.DONEM WHERE Yil = 2026 AND Yariyil = 1)
    INSERT INTO dbo.DONEM (Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif, AkademikYil)
    VALUES (2026, 1, '2026-09-14', '2027-01-15', 1, N'2026-2027');

UPDATE dbo.DONEM SET Aktif = CASE WHEN Yil = 2026 AND Yariyil = 1 THEN 1 ELSE 0 END;

DECLARE @D24Guz   INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2024 AND Yariyil = 1);
DECLARE @D24Bahar INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2024 AND Yariyil = 2);
DECLARE @D25Guz   INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 1);
DECLARE @D25Bahar INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 2);
DECLARE @D26Guz   INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2026 AND Yariyil = 1);

DECLARE @Dersler TABLE (
    DersKodu VARCHAR(20) PRIMARY KEY,
    DersAdi NVARCHAR(140) NOT NULL,
    Kredi TINYINT NOT NULL,
    AKTS TINYINT NOT NULL
);

INSERT INTO @Dersler (DersKodu, DersAdi, Kredi, AKTS)
VALUES

    ('BM101',  N'Bilgisayar Mühendisliğine Giriş',       3, 5),
    ('BM103',  N'Programlama Temelleri (C#)',             4, 6),
    ('MAT101', N'Matematik I',                            4, 6),
    ('FIZ101', N'Fizik I',                                3, 5),

    ('BM104',  N'Algoritmalar ve Programlama',            4, 6),
    ('MAT102', N'Matematik II',                           4, 6),
    ('BM106',  N'Ayrık Matematik',                        3, 5),
    ('BM108',  N'Lineer Cebir',                           3, 5),

    ('BM201',  N'Veri Yapıları',                          4, 6),
    ('BM203',  N'Nesne Yönelimli Programlama',            4, 6),
    ('BM205',  N'Bilgisayar Organizasyonu',               3, 5),
    ('BM207',  N'Olasılık ve İstatistik',                 3, 5),

    ('BM204',  N'Mikroişlemciler',                        3, 5),
    ('BM206',  N'Biçimsel Diller ve Otomata',             3, 5),
    ('BM208',  N'Web Programlama',                        4, 6),
    ('BM210',  N'Sayısal Analiz',                         4, 6),

    ('BM301',  N'Bilgisayar Ağları',                      5, 5),
    ('BM202',  N'Veri Tabanı Yönetim Sistemleri',         4, 6),
    ('BM303',  N'İşletim Sistemleri',                     4, 6),
    ('BM305',  N'Yazılım Mühendisliği',                   3, 5),
    ('BM307',  N'Algoritma Analizi',                      3, 5),
    ('BM309',  N'Seçmeli Ders: Yapay Zekaya Giriş',       2, 4);

INSERT INTO dbo.DERS (BolumID, DersKodu, DersAdi, AKTS, Kredi)
SELECT @BmBolumID, s.DersKodu, s.DersAdi, s.AKTS, s.Kredi
FROM @Dersler s
WHERE NOT EXISTS (SELECT 1 FROM dbo.DERS d WHERE d.DersKodu = s.DersKodu);

IF NOT EXISTS (SELECT 1 FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID)
BEGIN
    INSERT INTO dbo.AKADEMISYEN (BolumID, Unvan, Ad, Soyad, Email)
    VALUES (@BmBolumID, N'Dr.', N'Büşra', N'Takgil', N'busratakgil@duzce.edu.tr');
END;

DECLARE @Hoca1 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID ORDER BY AkademisyenID);
DECLARE @Hoca2 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID AND AkademisyenID > @Hoca1 ORDER BY AkademisyenID);
DECLARE @Hoca3 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID AND AkademisyenID > ISNULL(@Hoca2, @Hoca1) ORDER BY AkademisyenID);
DECLARE @Hoca4 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID AND AkademisyenID > ISNULL(@Hoca3, ISNULL(@Hoca2, @Hoca1)) ORDER BY AkademisyenID);
SET @Hoca2 = ISNULL(@Hoca2, @Hoca1);
SET @Hoca3 = ISNULL(@Hoca3, @Hoca2);
SET @Hoca4 = ISNULL(@Hoca4, @Hoca3);

DECLARE @Programlar TABLE (
    DersKodu VARCHAR(20) NOT NULL,
    DonemID INT NOT NULL,
    AkademisyenID INT NOT NULL,
    Gun NVARCHAR(12) NOT NULL,
    Saat TIME NOT NULL,
    BitisSaati TIME NOT NULL,
    Derslik NVARCHAR(40) NOT NULL,
    PRIMARY KEY (DersKodu, DonemID)
);

INSERT INTO @Programlar (DersKodu, DonemID, AkademisyenID, Gun, Saat, BitisSaati, Derslik)
VALUES

    ('BM101',  @D24Guz,   @Hoca1, N'Pazartesi', '09:00', '12:00', N'Z-1'),
    ('MAT101', @D24Guz,   @Hoca2, N'Salı',      '09:00', '13:00', N'AMFİ-2'),
    ('BM103',  @D24Guz,   @Hoca1, N'Çarşamba',  '13:00', '17:00', N'LAB-101'),
    ('FIZ101', @D24Guz,   @Hoca4, N'Perşembe',  '10:00', '13:00', N'B-101'),

    ('BM104',  @D24Bahar, @Hoca1, N'Pazartesi', '13:00', '17:00', N'LAB-101'),
    ('MAT102', @D24Bahar, @Hoca2, N'Salı',      '09:00', '13:00', N'AMFİ-2'),
    ('BM106',  @D24Bahar, @Hoca3, N'Çarşamba',  '09:00', '12:00', N'2K-1'),
    ('BM108',  @D24Bahar, @Hoca4, N'Cuma',      '10:00', '13:00', N'B-102'),

    ('BM201',  @D25Guz,   @Hoca2, N'Salı',      '10:00', '14:00', N'2K-1'),
    ('BM203',  @D25Guz,   @Hoca3, N'Pazartesi', '13:00', '17:00', N'LAB-102'),
    ('BM205',  @D25Guz,   @Hoca1, N'Çarşamba',  '09:00', '12:00', N'1K-1'),
    ('BM207',  @D25Guz,   @Hoca4, N'Perşembe',  '09:00', '12:00', N'D-202'),
    ('MAT101', @D25Guz,   @Hoca2, N'Cuma',      '09:00', '13:00', N'AMFİ-2'),
    ('FIZ101', @D25Guz,   @Hoca4, N'Cuma',      '14:00', '17:00', N'B-101'),

    ('BM204',  @D25Bahar, @Hoca1, N'Pazartesi', '09:00', '12:00', N'B-101'),
    ('BM206',  @D25Bahar, @Hoca3, N'Salı',      '13:00', '16:00', N'D-202'),
    ('BM208',  @D25Bahar, @Hoca2, N'Çarşamba',  '13:00', '17:00', N'LAB-102'),
    ('BM210',  @D25Bahar, @Hoca4, N'Perşembe',  '09:00', '13:00', N'2K-1'),
    ('BM106',  @D25Bahar, @Hoca3, N'Cuma',      '14:00', '17:00', N'B-102'),

    ('BM305',  @D26Guz,   @Hoca3, N'Pazartesi', '09:00', '12:00', N'Z-1'),
    ('BM307',  @D26Guz,   @Hoca1, N'Salı',      '10:00', '13:00', N'2K-1'),
    ('BM303',  @D26Guz,   @Hoca3, N'Çarşamba',  '13:00', '17:00', N'LAB-101'),
    ('BM202',  @D26Guz,   @Hoca2, N'Perşembe',  '13:00', '17:00', N'LAB-102'),
    ('BM301',  @D26Guz,   @Hoca4, N'Cuma',      '09:00', '13:00', N'1K-1'),
    ('BM309',  @D26Guz,   @Hoca1, N'Cuma',      '14:00', '16:00', N'D-202');

UPDATE dp
SET dp.AkademisyenID = p.AkademisyenID,
    dp.Gun           = p.Gun,
    dp.Saat          = p.Saat,
    dp.BitisSaati    = p.BitisSaati,
    dp.Derslik       = p.Derslik
FROM dbo.DERS_PROGRAMI dp
INNER JOIN dbo.DERS d ON d.DersID = dp.DersID
INNER JOIN @Programlar p ON p.DersKodu = d.DersKodu AND p.DonemID = dp.DonemID;

INSERT INTO dbo.DERS_PROGRAMI (DersID, Derslik, AkademisyenID, DonemID, Gun, Saat, BitisSaati)
SELECT d.DersID, p.Derslik, p.AkademisyenID, p.DonemID, p.Gun, p.Saat, p.BitisSaati
FROM @Programlar p
INNER JOIN dbo.DERS d ON d.DersKodu = p.DersKodu
WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.DERS_PROGRAMI dp
    WHERE dp.DersID = d.DersID AND dp.DonemID = p.DonemID
);

UPDATE dk
SET dk.DonemID = @D24Guz
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
WHERE dk.OgrenciID IN (@IdHalime, @IdYaren, @IdSumeyye, @IdAyca)
  AND d.DersKodu IN ('BM101', 'BM103')
  AND ISNULL(dk.DonemID, -1) <> @D24Guz
  AND NOT EXISTS (
      SELECT 1 FROM dbo.DERS_KAYIT x
      WHERE x.OgrenciID = dk.OgrenciID AND x.DersID = dk.DersID AND x.DonemID = @D24Guz
  );

UPDATE dk
SET dk.DonemID = @D25Guz
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
WHERE dk.OgrenciID IN (@IdHalime, @IdYaren, @IdSumeyye, @IdAyca)
  AND d.DersKodu = 'BM201'
  AND ISNULL(dk.DonemID, -1) <> @D25Guz
  AND NOT EXISTS (
      SELECT 1 FROM dbo.DERS_KAYIT x
      WHERE x.OgrenciID = dk.OgrenciID AND x.DersID = dk.DersID AND x.DonemID = @D25Guz
  );

UPDATE dk
SET dk.DonemID = @D26Guz
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
WHERE dk.OgrenciID IN (@IdHalime, @IdYaren, @IdSumeyye, @IdAyca)
  AND d.DersKodu IN ('BM202', 'BM301')
  AND ISNULL(dk.DonemID, -1) <> @D26Guz
  AND NOT EXISTS (
      SELECT 1 FROM dbo.DERS_KAYIT x
      WHERE x.OgrenciID = dk.OgrenciID AND x.DersID = dk.DersID AND x.DonemID = @D26Guz
  );

DECLARE @Kayitlar TABLE (
    OgrenciID INT NOT NULL,
    DersKodu VARCHAR(20) NOT NULL,
    DonemID INT NOT NULL,
    KayitTarihi DATETIME2 NOT NULL,
    VizeNotu DECIMAL(5, 2) NULL,
    FinalNotu DECIMAL(5, 2) NULL,
    PRIMARY KEY (OgrenciID, DersKodu, DonemID)
);

INSERT INTO @Kayitlar VALUES
    (@IdHalime, 'BM101',  @D24Guz,   '2024-09-20', 92, 94),
    (@IdHalime, 'BM103',  @D24Guz,   '2024-09-20', 85, 88),
    (@IdHalime, 'MAT101', @D24Guz,   '2024-09-20', 80, 82),
    (@IdHalime, 'FIZ101', @D24Guz,   '2024-09-20', 75, 78),

    (@IdHalime, 'BM104',  @D24Bahar, '2025-02-20', 86, 89),
    (@IdHalime, 'MAT102', @D24Bahar, '2025-02-20', 74, 78),
    (@IdHalime, 'BM106',  @D24Bahar, '2025-02-20', 44, 52),
    (@IdHalime, 'BM108',  @D24Bahar, '2025-02-20', 81, 84),

    (@IdHalime, 'BM201',  @D25Guz,   '2025-09-18', 90, 94),
    (@IdHalime, 'BM203',  @D25Guz,   '2025-09-18', 79, 83),
    (@IdHalime, 'BM205',  @D25Guz,   '2025-09-18', 84, 89),
    (@IdHalime, 'BM207',  @D25Guz,   '2025-09-18', 71, 72),

    (@IdHalime, 'BM106',  @D25Bahar, '2026-02-19', 86, 88),
    (@IdHalime, 'BM204',  @D25Bahar, '2026-02-19', 80, 83),
    (@IdHalime, 'BM206',  @D25Bahar, '2026-02-19', 70, 74),
    (@IdHalime, 'BM208',  @D25Bahar, '2026-02-19', 85, 89),
    (@IdHalime, 'BM210',  @D25Bahar, '2026-02-19', 75, 78),

    (@IdHalime, 'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

INSERT INTO @Kayitlar VALUES
    (@IdYaren,  'BM101',  @D24Guz,   '2024-09-20', 78, 84),
    (@IdYaren,  'BM103',  @D24Guz,   '2024-09-20', 74, 79),
    (@IdYaren,  'MAT101', @D24Guz,   '2024-09-20', 70, 74),
    (@IdYaren,  'FIZ101', @D24Guz,   '2024-09-20', 45, 50),

    (@IdYaren,  'BM104',  @D24Bahar, '2025-02-20', 82, 83),
    (@IdYaren,  'MAT102', @D24Bahar, '2025-02-20', 68, 74),
    (@IdYaren,  'BM106',  @D24Bahar, '2025-02-20', 75, 77),
    (@IdYaren,  'BM108',  @D24Bahar, '2025-02-20', 79, 82),

    (@IdYaren,  'FIZ101', @D25Guz,   '2025-09-18', 80, 84),
    (@IdYaren,  'BM201',  @D25Guz,   '2025-09-18', 86, 88),
    (@IdYaren,  'BM203',  @D25Guz,   '2025-09-18', 82, 81),
    (@IdYaren,  'BM205',  @D25Guz,   '2025-09-18', 69, 73),
    (@IdYaren,  'BM207',  @D25Guz,   '2025-09-18', 85, 88),

    (@IdYaren,  'BM204',  @D25Bahar, '2026-02-19', 82, 80),
    (@IdYaren,  'BM206',  @D25Bahar, '2026-02-19', 77, 76),
    (@IdYaren,  'BM208',  @D25Bahar, '2026-02-19', 90, 94),
    (@IdYaren,  'BM210',  @D25Bahar, '2026-02-19', 76, 77),

    (@IdYaren,  'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

INSERT INTO @Kayitlar VALUES
    (@IdSumeyye, 'BM101',  @D24Guz,   '2024-09-20', 84, 88),
    (@IdSumeyye, 'BM103',  @D24Guz,   '2024-09-20', 91, 95),
    (@IdSumeyye, 'MAT101', @D24Guz,   '2024-09-20', 79, 84),
    (@IdSumeyye, 'FIZ101', @D24Guz,   '2024-09-20', 81, 82),

    (@IdSumeyye, 'BM104',  @D24Bahar, '2025-02-20', 92, 94),
    (@IdSumeyye, 'MAT102', @D24Bahar, '2025-02-20', 80, 85),
    (@IdSumeyye, 'BM106',  @D24Bahar, '2025-02-20', 85, 88),
    (@IdSumeyye, 'BM108',  @D24Bahar, '2025-02-20', 73, 78),

    (@IdSumeyye, 'BM201',  @D25Guz,   '2025-09-18', 85, 89),
    (@IdSumeyye, 'BM203',  @D25Guz,   '2025-09-18', 92, 93),
    (@IdSumeyye, 'BM205',  @D25Guz,   '2025-09-18', 80, 84),
    (@IdSumeyye, 'BM207',  @D25Guz,   '2025-09-18', 87, 86),

    (@IdSumeyye, 'BM204',  @D25Bahar, '2026-02-19', 91, 92),
    (@IdSumeyye, 'BM206',  @D25Bahar, '2026-02-19', 81, 82),
    (@IdSumeyye, 'BM208',  @D25Bahar, '2026-02-19', 82, 84),
    (@IdSumeyye, 'BM210',  @D25Bahar, '2026-02-19', 71, 73),

    (@IdSumeyye, 'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

INSERT INTO @Kayitlar VALUES
    (@IdAyca,    'BM101',  @D24Guz,   '2024-09-20', 95, 85),
    (@IdAyca,    'BM103',  @D24Guz,   '2024-09-20', 82, 80),
    (@IdAyca,    'MAT101', @D24Guz,   '2024-09-20', 42, 48),
    (@IdAyca,    'FIZ101', @D24Guz,   '2024-09-20', 71, 73),

    (@IdAyca,    'BM104',  @D24Bahar, '2025-02-20', 76, 77),
    (@IdAyca,    'MAT102', @D24Bahar, '2025-02-20', 65, 68),
    (@IdAyca,    'BM106',  @D24Bahar, '2025-02-20', 80, 83),
    (@IdAyca,    'BM108',  @D24Bahar, '2025-02-20', 72, 70),

    (@IdAyca,    'MAT101', @D25Guz,   '2025-09-18', 72, 74),
    (@IdAyca,    'BM201',  @D25Guz,   '2025-09-18', 78, 84),
    (@IdAyca,    'BM203',  @D25Guz,   '2025-09-18', 86, 87),
    (@IdAyca,    'BM205',  @D25Guz,   '2025-09-18', 76, 78),
    (@IdAyca,    'BM207',  @D25Guz,   '2025-09-18', 82, 81),

    (@IdAyca,    'BM204',  @D25Bahar, '2026-02-19', 74, 79),
    (@IdAyca,    'BM206',  @D25Bahar, '2026-02-19', 40, 48),
    (@IdAyca,    'BM208',  @D25Bahar, '2026-02-19', 86, 88),
    (@IdAyca,    'BM210',  @D25Bahar, '2026-02-19', 79, 83),

    (@IdAyca,    'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

UPDATE dk
SET dk.VizeNotu  = k.VizeNotu,
    dk.FinalNotu = k.FinalNotu
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
INNER JOIN @Kayitlar k
    ON k.OgrenciID = dk.OgrenciID
   AND k.DersKodu  = d.DersKodu
   AND k.DonemID   = dk.DonemID;

INSERT INTO dbo.DERS_KAYIT (OgrenciID, DersID, DonemID, KayitTarihi, VizeNotu, FinalNotu)
SELECT k.OgrenciID, d.DersID, k.DonemID, k.KayitTarihi, k.VizeNotu, k.FinalNotu
FROM @Kayitlar k
INNER JOIN dbo.DERS d ON d.DersKodu = k.DersKodu
WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.DERS_KAYIT dk
    WHERE dk.OgrenciID = k.OgrenciID
      AND dk.DersID    = d.DersID
      AND dk.DonemID   = k.DonemID
);

COMMIT TRANSACTION;
GO

-- Seed 15:
-- Düzce Üniversitesi Bilgisayar Mühendisliği 3. sınıf dört öğrencisi için gerçekçi, ilişkisel ve idempotent akademik veri seti:
--   1) Halime Sude Pakdemir (231002040)
--   2) Yaren Naz Bildik     (231002036)
--   3) Sümeyye Doğan        (231002059)
--   4) Ayça Melek Kurt      (231002057)
-- Kapsam:
--   - 5 akademik dönem (2024-2025 Güz, 2024-2025 Bahar, 2025-2026 Güz, 2025-2026 Bahar, 2026-2027 Güz [Aktif])
--   - Bilgisayar Mühendisliği (BolumID=3) için 22 derslik ortak 5 dönem müfredatı (mevcut 5 ders korunarak)
--   - Tüm dönemler ve özellikle aktif 2026-2027 Güz dönemi (6 ortak ders) için çakışmasız ortak sınıf ders programı
--   - Her öğrenci için geçmiş 4 dönemde birbirinden farklı vize/final notları, ders tekrarı ve başarısız ders senaryoları
--   - Aktif 2026-2027 Güz döneminde dört öğrencinin tamamı için aynı 6 ortak ders kaydı (notları henüz girilmemiş)
-- Idempotent: Tekrar çalıştırıldığında mükerrer öğrenci, ders, dönem, ders programı veya not kaydı oluşturmaz.

USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

BEGIN TRANSACTION;

-- 1) Bölüm doğrulama (Bilgisayar Mühendisliği)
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

-- 2) Dört öğrenciyi mevcut numaralarıyla doğrula (yoksa ekle; varsa BolumID ve Sinif=3 tutarlılığını koru)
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

-- 3) 5 Akademik Dönem (2024-2025 Güz .. 2026-2027 Güz [Aktif])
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

-- Aktif dönem yalnızca 2026-2027 Güz olsun
UPDATE dbo.DONEM SET Aktif = CASE WHEN Yil = 2026 AND Yariyil = 1 THEN 1 ELSE 0 END;

DECLARE @D24Guz   INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2024 AND Yariyil = 1);
DECLARE @D24Bahar INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2024 AND Yariyil = 2);
DECLARE @D25Guz   INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 1);
DECLARE @D25Bahar INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2025 AND Yariyil = 2);
DECLARE @D26Guz   INT = (SELECT DonemID FROM dbo.DONEM WHERE Yil = 2026 AND Yariyil = 1);

-- 4) Bilgisayar Mühendisliği 22 derslik müfredat (mevcut BM101, BM103, BM201, BM202, BM301 korunur)
DECLARE @Dersler TABLE (
    DersKodu VARCHAR(20) PRIMARY KEY,
    DersAdi NVARCHAR(140) NOT NULL,
    Kredi TINYINT NOT NULL,
    AKTS TINYINT NOT NULL
);

INSERT INTO @Dersler (DersKodu, DersAdi, Kredi, AKTS)
VALUES
    -- 2024-2025 Güz (1. Sınıf 1. Dönem)
    ('BM101',  N'Bilgisayar Mühendisliğine Giriş',       3, 5),
    ('BM103',  N'Programlama Temelleri (C#)',             4, 6),
    ('MAT101', N'Matematik I',                            4, 6),
    ('FIZ101', N'Fizik I',                                3, 5),
    -- 2024-2025 Bahar (1. Sınıf 2. Dönem)
    ('BM104',  N'Algoritmalar ve Programlama',            4, 6),
    ('MAT102', N'Matematik II',                           4, 6),
    ('BM106',  N'Ayrık Matematik',                        3, 5),
    ('BM108',  N'Lineer Cebir',                           3, 5),
    -- 2025-2026 Güz (2. Sınıf 1. Dönem)
    ('BM201',  N'Veri Yapıları',                          4, 6),
    ('BM203',  N'Nesne Yönelimli Programlama',            4, 6),
    ('BM205',  N'Bilgisayar Organizasyonu',               3, 5),
    ('BM207',  N'Olasılık ve İstatistik',                 3, 5),
    -- 2025-2026 Bahar (2. Sınıf 2. Dönem)
    ('BM204',  N'Mikroişlemciler',                        3, 5),
    ('BM206',  N'Biçimsel Diller ve Otomata',             3, 5),
    ('BM208',  N'Web Programlama',                        4, 6),
    ('BM210',  N'Sayısal Analiz',                         4, 6),
    -- 2026-2027 Güz (3. Sınıf 1. Dönem - Aktif)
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

-- 5) Bilgisayar Mühendisliği öğretim elemanları (mevcut 4 akademisyen kullanılır)
DECLARE @Hoca1 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID ORDER BY AkademisyenID);
DECLARE @Hoca2 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID AND AkademisyenID > @Hoca1 ORDER BY AkademisyenID);
DECLARE @Hoca3 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID AND AkademisyenID > ISNULL(@Hoca2, @Hoca1) ORDER BY AkademisyenID);
DECLARE @Hoca4 INT = (SELECT TOP 1 AkademisyenID FROM dbo.AKADEMISYEN WHERE BolumID = @BmBolumID AND AkademisyenID > ISNULL(@Hoca3, ISNULL(@Hoca2, @Hoca1)) ORDER BY AkademisyenID);
SET @Hoca2 = ISNULL(@Hoca2, @Hoca1);
SET @Hoca3 = ISNULL(@Hoca3, @Hoca2);
SET @Hoca4 = ISNULL(@Hoca4, @Hoca3);

-- 6) Ortak Ders Programı (5 dönemin tamamı için çakışmasız Pazartesi-Cuma yerleşimi)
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
    -- 2024-2025 Güz
    ('BM101',  @D24Guz,   @Hoca1, N'Pazartesi', '09:00', '12:00', N'Z-1'),
    ('MAT101', @D24Guz,   @Hoca2, N'Salı',      '09:00', '13:00', N'AMFİ-2'),
    ('BM103',  @D24Guz,   @Hoca1, N'Çarşamba',  '13:00', '17:00', N'LAB-101'),
    ('FIZ101', @D24Guz,   @Hoca4, N'Perşembe',  '10:00', '13:00', N'B-101'),
    -- 2024-2025 Bahar
    ('BM104',  @D24Bahar, @Hoca1, N'Pazartesi', '13:00', '17:00', N'LAB-101'),
    ('MAT102', @D24Bahar, @Hoca2, N'Salı',      '09:00', '13:00', N'AMFİ-2'),
    ('BM106',  @D24Bahar, @Hoca3, N'Çarşamba',  '09:00', '12:00', N'2K-1'),
    ('BM108',  @D24Bahar, @Hoca4, N'Cuma',      '10:00', '13:00', N'B-102'),
    -- 2025-2026 Güz
    ('BM201',  @D25Guz,   @Hoca2, N'Salı',      '10:00', '14:00', N'2K-1'),
    ('BM203',  @D25Guz,   @Hoca3, N'Pazartesi', '13:00', '17:00', N'LAB-102'),
    ('BM205',  @D25Guz,   @Hoca1, N'Çarşamba',  '09:00', '12:00', N'1K-1'),
    ('BM207',  @D25Guz,   @Hoca4, N'Perşembe',  '09:00', '12:00', N'D-202'),
    ('MAT101', @D25Guz,   @Hoca2, N'Cuma',      '09:00', '13:00', N'AMFİ-2'),
    ('FIZ101', @D25Guz,   @Hoca4, N'Cuma',      '14:00', '17:00', N'B-101'),
    -- 2025-2026 Bahar
    ('BM204',  @D25Bahar, @Hoca1, N'Pazartesi', '09:00', '12:00', N'B-101'),
    ('BM206',  @D25Bahar, @Hoca3, N'Salı',      '13:00', '16:00', N'D-202'),
    ('BM208',  @D25Bahar, @Hoca2, N'Çarşamba',  '13:00', '17:00', N'LAB-102'),
    ('BM210',  @D25Bahar, @Hoca4, N'Perşembe',  '09:00', '13:00', N'2K-1'),
    ('BM106',  @D25Bahar, @Hoca3, N'Cuma',      '14:00', '17:00', N'B-102'),
    -- 2026-2027 Güz (Aktif Dönem — Dört öğrenci için ortak çakışmasız haftalık ders programı)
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

-- 7) Dört öğrencinin eski dönemsiz/yanlış dönemle backfilled ilk 5 kaydını doğru dönemlerine taşı
--    (yalnızca bu 4 öğrenci ve yalnızca henüz doğru dönem kaydı yoksa — veri kaybı olmaz)
UPDATE dk
SET dk.DonemID = @D24Guz,
    dk.KayitTarihi = '2024-09-20 10:00:00'
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
WHERE dk.OgrenciID IN (@IdHalime, @IdYaren, @IdSumeyye, @IdAyca)
  AND d.DersKodu IN ('BM101', 'BM103')
  AND dk.DonemID <> @D24Guz
  AND NOT EXISTS (
      SELECT 1 FROM dbo.DERS_KAYIT x
      WHERE x.OgrenciID = dk.OgrenciID AND x.DersID = dk.DersID AND x.DonemID = @D24Guz
  );

UPDATE dk
SET dk.DonemID = @D25Guz,
    dk.KayitTarihi = '2025-09-18 10:00:00'
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
WHERE dk.OgrenciID IN (@IdHalime, @IdYaren, @IdSumeyye, @IdAyca)
  AND d.DersKodu = 'BM201'
  AND dk.DonemID <> @D25Guz
  AND NOT EXISTS (
      SELECT 1 FROM dbo.DERS_KAYIT x
      WHERE x.OgrenciID = dk.OgrenciID AND x.DersID = dk.DersID AND x.DonemID = @D25Guz
  );

UPDATE dk
SET dk.DonemID = @D26Guz,
    dk.KayitTarihi = '2026-09-16 10:00:00'
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
WHERE dk.OgrenciID IN (@IdHalime, @IdYaren, @IdSumeyye, @IdAyca)
  AND d.DersKodu IN ('BM202', 'BM301')
  AND dk.DonemID <> @D26Guz
  AND NOT EXISTS (
      SELECT 1 FROM dbo.DERS_KAYIT x
      WHERE x.OgrenciID = dk.OgrenciID AND x.DersID = dk.DersID AND x.DonemID = @D26Guz
  );

-- 8) Dört öğrenci için tüm 5 dönem ders kayıtları ve bireysel gerçekçi notlar
DECLARE @Kayitlar TABLE (
    OgrenciID INT NOT NULL,
    DersKodu VARCHAR(20) NOT NULL,
    DonemID INT NOT NULL,
    KayitTarihi DATETIME2 NOT NULL,
    VizeNotu DECIMAL(5, 2) NULL,
    FinalNotu DECIMAL(5, 2) NULL,
    PRIMARY KEY (OgrenciID, DersKodu, DonemID)
);

-- === 1) Halime Sude Pakdemir (231002040) — Hedef GANO: 2.85 - 3.15 (Hesaplanan: 3.08, 1 tekrar ders: BM106) ===
INSERT INTO @Kayitlar VALUES
    (@IdHalime, 'BM101',  @D24Guz,   '2024-09-20', 92, 94), -- AA (4.0)
    (@IdHalime, 'BM103',  @D24Guz,   '2024-09-20', 85, 88), -- BA (3.5)
    (@IdHalime, 'MAT101', @D24Guz,   '2024-09-20', 80, 82), -- BB (3.0)
    (@IdHalime, 'FIZ101', @D24Guz,   '2024-09-20', 75, 78), -- CB (2.5)

    (@IdHalime, 'BM104',  @D24Bahar, '2025-02-20', 86, 89), -- BA (3.5)
    (@IdHalime, 'MAT102', @D24Bahar, '2025-02-20', 74, 78), -- CB (2.5)
    (@IdHalime, 'BM106',  @D24Bahar, '2025-02-20', 44, 52), -- FF (0.0) -> 2025-2026 Bahar'da tekrar
    (@IdHalime, 'BM108',  @D24Bahar, '2025-02-20', 81, 84), -- BB (3.0)

    (@IdHalime, 'BM201',  @D25Guz,   '2025-09-18', 90, 94), -- AA (4.0)
    (@IdHalime, 'BM203',  @D25Guz,   '2025-09-18', 79, 83), -- BB (3.0)
    (@IdHalime, 'BM205',  @D25Guz,   '2025-09-18', 84, 89), -- BA (3.5)
    (@IdHalime, 'BM207',  @D25Guz,   '2025-09-18', 71, 72), -- CC (2.0)

    (@IdHalime, 'BM106',  @D25Bahar, '2026-02-19', 86, 88), -- BA (3.5) [Tekrar]
    (@IdHalime, 'BM204',  @D25Bahar, '2026-02-19', 80, 83), -- BB (3.0)
    (@IdHalime, 'BM206',  @D25Bahar, '2026-02-19', 70, 74), -- CC (2.0)
    (@IdHalime, 'BM208',  @D25Bahar, '2026-02-19', 85, 89), -- BA (3.5)
    (@IdHalime, 'BM210',  @D25Bahar, '2026-02-19', 75, 78), -- CB (2.5)

    -- Aktif Dönem (2026-2027 Güz — 6 ortak ders, henüz not girilmedi)
    (@IdHalime, 'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdHalime, 'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

-- === 2) Yaren Naz Bildik (231002036) — Hedef GANO: 2.60 - 3.00 (Hesaplanan: 2.81, 1 tekrar ders: FIZ101) ===
INSERT INTO @Kayitlar VALUES
    (@IdYaren,  'BM101',  @D24Guz,   '2024-09-20', 78, 84), -- BB (3.0)
    (@IdYaren,  'BM103',  @D24Guz,   '2024-09-20', 74, 79), -- CB (2.5)
    (@IdYaren,  'MAT101', @D24Guz,   '2024-09-20', 70, 74), -- CC (2.0)
    (@IdYaren,  'FIZ101', @D24Guz,   '2024-09-20', 45, 50), -- FF (0.0) -> 2025-2026 Güz'de tekrar

    (@IdYaren,  'BM104',  @D24Bahar, '2025-02-20', 82, 83), -- BB (3.0)
    (@IdYaren,  'MAT102', @D24Bahar, '2025-02-20', 68, 74), -- CC (2.0)
    (@IdYaren,  'BM106',  @D24Bahar, '2025-02-20', 75, 77), -- CB (2.5)
    (@IdYaren,  'BM108',  @D24Bahar, '2025-02-20', 79, 82), -- BB (3.0)

    (@IdYaren,  'FIZ101', @D25Guz,   '2025-09-18', 80, 84), -- BB (3.0) [Tekrar]
    (@IdYaren,  'BM201',  @D25Guz,   '2025-09-18', 86, 88), -- BA (3.5)
    (@IdYaren,  'BM203',  @D25Guz,   '2025-09-18', 82, 81), -- BB (3.0)
    (@IdYaren,  'BM205',  @D25Guz,   '2025-09-18', 69, 73), -- CC (2.0)
    (@IdYaren,  'BM207',  @D25Guz,   '2025-09-18', 85, 88), -- BA (3.5)

    (@IdYaren,  'BM204',  @D25Bahar, '2026-02-19', 82, 80), -- BB (3.0)
    (@IdYaren,  'BM206',  @D25Bahar, '2026-02-19', 77, 76), -- CB (2.5)
    (@IdYaren,  'BM208',  @D25Bahar, '2026-02-19', 90, 94), -- AA (4.0)
    (@IdYaren,  'BM210',  @D25Bahar, '2026-02-19', 76, 77), -- CB (2.5)

    -- Aktif Dönem (2026-2027 Güz — 6 ortak ders)
    (@IdYaren,  'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdYaren,  'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

-- === 3) Sümeyye Doğan (231002059) — Hedef GANO: 2.90 - 3.30 (Hesaplanan: 3.29) ===
INSERT INTO @Kayitlar VALUES
    (@IdSumeyye, 'BM101',  @D24Guz,   '2024-09-20', 84, 88), -- BA (3.5)
    (@IdSumeyye, 'BM103',  @D24Guz,   '2024-09-20', 91, 95), -- AA (4.0)
    (@IdSumeyye, 'MAT101', @D24Guz,   '2024-09-20', 79, 84), -- BB (3.0)
    (@IdSumeyye, 'FIZ101', @D24Guz,   '2024-09-20', 81, 82), -- BB (3.0)

    (@IdSumeyye, 'BM104',  @D24Bahar, '2025-02-20', 92, 94), -- AA (4.0)
    (@IdSumeyye, 'MAT102', @D24Bahar, '2025-02-20', 80, 85), -- BB (3.0)
    (@IdSumeyye, 'BM106',  @D24Bahar, '2025-02-20', 85, 88), -- BA (3.5)
    (@IdSumeyye, 'BM108',  @D24Bahar, '2025-02-20', 73, 78), -- CB (2.5)

    (@IdSumeyye, 'BM201',  @D25Guz,   '2025-09-18', 85, 89), -- BA (3.5)
    (@IdSumeyye, 'BM203',  @D25Guz,   '2025-09-18', 92, 93), -- AA (4.0)
    (@IdSumeyye, 'BM205',  @D25Guz,   '2025-09-18', 80, 84), -- BB (3.0)
    (@IdSumeyye, 'BM207',  @D25Guz,   '2025-09-18', 87, 86), -- BA (3.5)

    (@IdSumeyye, 'BM204',  @D25Bahar, '2026-02-19', 91, 92), -- AA (4.0)
    (@IdSumeyye, 'BM206',  @D25Bahar, '2026-02-19', 81, 82), -- BB (3.0)
    (@IdSumeyye, 'BM208',  @D25Bahar, '2026-02-19', 82, 84), -- BB (3.0)
    (@IdSumeyye, 'BM210',  @D25Bahar, '2026-02-19', 71, 73), -- CC (2.0)

    -- Aktif Dönem (2026-2027 Güz — 6 ortak ders)
    (@IdSumeyye, 'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdSumeyye, 'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

-- === 4) Ayça Melek Kurt (231002057) — Hedef GANO: 2.50 - 2.90 (Hesaplanan: 2.56, 1 tekrar: MAT101, 1 kalan: BM206) ===
INSERT INTO @Kayitlar VALUES
    (@IdAyca,    'BM101',  @D24Guz,   '2024-09-20', 95, 85), -- BA (3.5) [Mevcut not korundu]
    (@IdAyca,    'BM103',  @D24Guz,   '2024-09-20', 82, 80), -- BB (3.0)
    (@IdAyca,    'MAT101', @D24Guz,   '2024-09-20', 42, 48), -- FF (0.0) -> 2025-2026 Güz'de tekrar
    (@IdAyca,    'FIZ101', @D24Guz,   '2024-09-20', 71, 73), -- CC (2.0)

    (@IdAyca,    'BM104',  @D24Bahar, '2025-02-20', 76, 77), -- CB (2.5)
    (@IdAyca,    'MAT102', @D24Bahar, '2025-02-20', 65, 68), -- DC (1.5)
    (@IdAyca,    'BM106',  @D24Bahar, '2025-02-20', 80, 83), -- BB (3.0)
    (@IdAyca,    'BM108',  @D24Bahar, '2025-02-20', 72, 70), -- CC (2.0)

    (@IdAyca,    'MAT101', @D25Guz,   '2025-09-18', 72, 74), -- CC (2.0) [Tekrar]
    (@IdAyca,    'BM201',  @D25Guz,   '2025-09-18', 78, 84), -- BB (3.0)
    (@IdAyca,    'BM203',  @D25Guz,   '2025-09-18', 86, 87), -- BA (3.5)
    (@IdAyca,    'BM205',  @D25Guz,   '2025-09-18', 76, 78), -- CB (2.5)
    (@IdAyca,    'BM207',  @D25Guz,   '2025-09-18', 82, 81), -- BB (3.0)

    (@IdAyca,    'BM204',  @D25Bahar, '2026-02-19', 74, 79), -- CB (2.5)
    (@IdAyca,    'BM206',  @D25Bahar, '2026-02-19', 40, 48), -- FF (0.0) [Başarısız ders]
    (@IdAyca,    'BM208',  @D25Bahar, '2026-02-19', 86, 88), -- BA (3.5)
    (@IdAyca,    'BM210',  @D25Bahar, '2026-02-19', 79, 83), -- BB (3.0)

    -- Aktif Dönem (2026-2027 Güz — 6 ortak ders)
    (@IdAyca,    'BM301',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM202',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM303',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM305',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM307',  @D26Guz,   '2026-09-16', NULL, NULL),
    (@IdAyca,    'BM309',  @D26Guz,   '2026-09-16', NULL, NULL);

-- Mevcut kayıtları (OgrenciID, DersID, DonemID) üzerinden idempotent güncelle
UPDATE dk
SET dk.KayitTarihi = k.KayitTarihi,
    dk.VizeNotu    = k.VizeNotu,
    dk.FinalNotu   = k.FinalNotu
FROM dbo.DERS_KAYIT dk
INNER JOIN dbo.DERS d ON d.DersID = dk.DersID
INNER JOIN @Kayitlar k
    ON k.OgrenciID = dk.OgrenciID
   AND k.DersKodu  = d.DersKodu
   AND k.DonemID   = dk.DonemID;

-- Eksik kayıtları ekle (trigger harf notlarını otomatik hesaplar)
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

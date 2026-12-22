USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

IF (SELECT COUNT(*) FROM dbo.OGRENCI WHERE OgrenciID IN (68, 69, 70)) < 3
BEGIN
    PRINT N'Eski veri setine ait hedef öğrenci ID''leri (68, 69, 70) bulunamadı; 11_student_email_and_number_updates.sql atlandı.';
    RETURN;
END;

BEGIN TRANSACTION;

DECLARE @EmailUpdates TABLE (
    OgrenciID INT PRIMARY KEY,
    YeniEmail NVARCHAR(160) NOT NULL UNIQUE
);

INSERT INTO @EmailUpdates (OgrenciID, YeniEmail)
VALUES
    (68, N'yaren.bildik@ogr.duzce.edu.tr'),
    (69, N'halime.pakdemir@ogr.duzce.edu.tr'),
    (70, N'sumeyye.dogan@ogr.duzce.edu.tr');

IF EXISTS (
    SELECT 1
    FROM @EmailUpdates u
    JOIN dbo.OGRENCI o ON LOWER(o.Email) = LOWER(u.YeniEmail) AND o.OgrenciID <> u.OgrenciID
)
BEGIN
    THROW 51001, 'Hedef e-posta adreslerinden biri başka bir öğrencide zaten kullanılıyor.', 1;
END

DECLARE @NoUpdates TABLE (
    OgrenciID INT PRIMARY KEY,
    YeniOgrenciNo VARCHAR(20) NOT NULL UNIQUE
);

INSERT INTO @NoUpdates (OgrenciID, YeniOgrenciNo)
VALUES
    (1,  '231002060'),
    (2,  '231002061'),
    (8,  '231002062'),
    (9,  '231002063'),
    (11, '231002064'),
    (14, '231002065'),
    (15, '231002066'),
    (20, '231002067'),
    (21, '231002068'),
    (23, '231002069'),
    (26, '231002070'),
    (29, '231002071'),
    (31, '231002072'),
    (32, '231002073'),
    (37, '231002074'),
    (38, '231002075');

IF EXISTS (SELECT 1 FROM @NoUpdates WHERE OgrenciID IN (66, 68, 69, 70))
BEGIN
    THROW 51002, 'Korunan 4 öğrencinin numarası değiştirilemez.', 1;
END

IF EXISTS (
    SELECT 1
    FROM @NoUpdates u
    JOIN dbo.OGRENCI o ON o.OgrenciNo = u.YeniOgrenciNo AND o.OgrenciID <> u.OgrenciID
)
BEGIN
    THROW 51003, 'Hedef öğrenci numaralarından biri OGRENCI tablosunda zaten mevcut.', 1;
END

IF EXISTS (
    SELECT 1
    FROM @NoUpdates u
    JOIN dbo.KULLANICI k ON k.KullaniciAdi = u.YeniOgrenciNo AND (k.OgrenciID IS NULL OR k.OgrenciID <> u.OgrenciID)
)
BEGIN
    THROW 51004, 'Hedef öğrenci numaralarından biri KULLANICI tablosunda zaten mevcut.', 1;
END

UPDATE o
SET o.Email = u.YeniEmail
FROM dbo.OGRENCI o
JOIN @EmailUpdates u ON u.OgrenciID = o.OgrenciID;

DECLARE @GuncellenenEmail INT = @@ROWCOUNT;

UPDATE o
SET o.OgrenciNo = u.YeniOgrenciNo
FROM dbo.OGRENCI o
JOIN @NoUpdates u ON u.OgrenciID = o.OgrenciID;

DECLARE @GuncellenenOgrenciNo INT = @@ROWCOUNT;

UPDATE k
SET k.KullaniciAdi = u.YeniOgrenciNo
FROM dbo.KULLANICI k
JOIN @NoUpdates u ON u.OgrenciID = k.OgrenciID
WHERE k.Rol = 'Student';

DECLARE @GuncellenenKullaniciAdi INT = @@ROWCOUNT;

COMMIT TRANSACTION;

SELECT
    @GuncellenenEmail AS GuncellenenEmail,
    @GuncellenenOgrenciNo AS GuncellenenOgrenciNo,
    @GuncellenenKullaniciAdi AS GuncellenenKullaniciAdi;

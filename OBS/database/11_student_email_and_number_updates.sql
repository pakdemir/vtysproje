-- Migration 11:
-- 1) Korunan 3 öğrencinin (Yaren Naz Bildik, Halime Sude Pakdemir, Sümeyye Doğan) e-posta güncellemesi
--    (Ayça Melek Kurt ID=66 e-postası kullanıcı teyidi beklendiği için bilinçli olarak değiştirilmez.)
-- 2) Korunan 4 öğrenci dışındaki 16 öğrencinin 231002 önekli 9 haneli benzersiz numaralara güncellenmesi
--    ve bağlı KULLANICI.KullaniciAdi kayıtlarının parola hash'ine dokunmadan senkronize edilmesi.
-- Tam yedek: C:\OBS\Yedekler\OBSDB_pre_student_updates_20261213.bak
-- Geri alma: C:\OBS\Yedekler\11_student_email_and_number_updates_rollback.sql

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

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

-- E-posta benzersizlik ön kontrolü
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

-- Korunan 4 öğrenciden hiçbiri numara güncelleme listesinde olmamalı
IF EXISTS (SELECT 1 FROM @NoUpdates WHERE OgrenciID IN (66, 68, 69, 70))
BEGIN
    THROW 51002, 'Korunan 4 öğrencinin numarası değiştirilemez.', 1;
END

-- Öğrenci numarası benzersizlik ön kontrolü (OGRENCI ve KULLANICI)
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

-- 1) 3 korunan öğrencinin e-postasını güncelle (Ayça ID=66 hariç)
UPDATE o
SET o.Email = u.YeniEmail
FROM dbo.OGRENCI o
JOIN @EmailUpdates u ON u.OgrenciID = o.OgrenciID;

DECLARE @GuncellenenEmail INT = @@ROWCOUNT;

-- 2) 16 öğrencinin numarasını güncelle
UPDATE o
SET o.OgrenciNo = u.YeniOgrenciNo
FROM dbo.OGRENCI o
JOIN @NoUpdates u ON u.OgrenciID = o.OgrenciID;

DECLARE @GuncellenenOgrenciNo INT = @@ROWCOUNT;

-- 3) Bağlı KULLANICI.KullaniciAdi senkronizasyonu (SifreHash'e dokunulmaz)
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

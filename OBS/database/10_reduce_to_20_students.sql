USE OBSDB; --öğrenci sayısını azalttık
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

IF (SELECT COUNT(*) FROM dbo.OGRENCI) <= 20
   OR (SELECT COUNT(*) FROM dbo.OGRENCI WHERE OgrenciID IN (66, 68, 69, 70)) < 4
BEGIN
    PRINT N'Mevcut veritabanı eski 51 öğrencilik veri seti değil (veya zaten 20 öğrenciye indirgenmiş); 10_reduce_to_20_students.sql atlandı.';
    RETURN;
END;

BEGIN TRANSACTION;

DECLARE @DeleteIds TABLE (OgrenciID int PRIMARY KEY);
INSERT INTO @DeleteIds (OgrenciID)
VALUES (3),(4),(5),(6),(7),(10),(12),(13),(16),(17),(18),(19),(22),(24),(25),
       (27),(28),(30),(33),(34),(35),(36),(39),(40),(41),(42),(61),(62),(63),(64),(65);

IF EXISTS (SELECT 1 FROM @DeleteIds WHERE OgrenciID IN (66, 68, 69, 70))
    THROW 55001, N'Korunan 4 öğrenciden biri silme listesinde; işlem iptal edildi.', 1;

DELETE dk
FROM dbo.DERS_KAYIT dk
JOIN @DeleteIds d ON d.OgrenciID = dk.OgrenciID;
DECLARE @DelDersKayit int = @@ROWCOUNT;

DELETE ky
FROM dbo.KULLANICI_YETKI ky
JOIN dbo.KULLANICI k ON k.KullaniciID = ky.KullaniciID
JOIN @DeleteIds d ON d.OgrenciID = k.OgrenciID
WHERE k.Rol = 'Student';
DECLARE @DelYetki int = @@ROWCOUNT;

DELETE k
FROM dbo.KULLANICI k
JOIN @DeleteIds d ON d.OgrenciID = k.OgrenciID
WHERE k.Rol = 'Student';
DECLARE @DelKullanici int = @@ROWCOUNT;

DELETE o
FROM dbo.OGRENCI o
JOIN @DeleteIds d ON d.OgrenciID = o.OgrenciID;
DECLARE @DelOgrenci int = @@ROWCOUNT;

DECLARE @RemainingOgrenci int = (SELECT COUNT(*) FROM dbo.OGRENCI);
DECLARE @ProtectedOk int = (SELECT COUNT(*) FROM dbo.OGRENCI WHERE OgrenciID IN (66, 68, 69, 70) AND BolumID = 3 AND Sinif = 3);
DECLARE @ProtectedUsersOk int = (SELECT COUNT(*) FROM dbo.KULLANICI WHERE KullaniciID IN (5, 52, 53, 54) AND Rol = 'Student' AND Aktif = 1);

IF @RemainingOgrenci <> 20 OR @ProtectedOk <> 4 OR @ProtectedUsersOk <> 4
BEGIN
    ROLLBACK TRANSACTION;
    THROW 55002, N'Silme sonrası beklenen 20 öğrenci veya korunan 4 kayıt doğrulanamadı; işlem geri alındı.', 1;
END;

COMMIT TRANSACTION;

SELECT
    @DelDersKayit     AS SilinenDersKayit,
    @DelYetki         AS SilinenKullaniciYetki,
    @DelKullanici     AS SilinenKullanici,
    @DelOgrenci       AS SilinenOgrenci,
    @RemainingOgrenci AS KalanOgrenci;
GO

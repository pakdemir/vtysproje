USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER dbo.trg_Ogrenci_InsteadOfDelete
ON dbo.OGRENCI
INSTEAD OF DELETE
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SilenKullanici NVARCHAR(100) = COALESCE(
        CAST(SESSION_CONTEXT(N'CurrentUser') AS NVARCHAR(100)),
        CAST(SESSION_CONTEXT(N'SilenKullanici') AS NVARCHAR(100)),
        SUSER_SNAME(),
        N'Sistem'
    );

    EXEC sp_set_session_context N'CascadeDeleteFromOgrenci', 1;

    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        'DERS_KAYIT',
        dk.KayitID,
        CONCAT(N'Öğrenci silinmesiyle silindi. Öğrenci: ', d.Ad, N' ', d.Soyad, N' (', d.OgrenciNo, N'), Ders ID: ', dk.DersID),
        @SilenKullanici,
        GETDATE()
    FROM deleted d
    INNER JOIN dbo.DERS_KAYIT dk ON d.OgrenciID = dk.OgrenciID;

    DELETE dk
    FROM dbo.DERS_KAYIT dk
    INNER JOIN deleted d ON dk.OgrenciID = d.OgrenciID;

    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        'OGRENCI',
        d.OgrenciID,
        CONCAT(N'Öğrenci silindi: ', d.Ad, N' ', d.Soyad, N' (No: ', d.OgrenciNo, N')'),
        @SilenKullanici,
        GETDATE()
    FROM deleted d;

    DELETE o
    FROM dbo.OGRENCI o
    INNER JOIN deleted d ON o.OgrenciID = d.OgrenciID;

    EXEC sp_set_session_context N'CascadeDeleteFromOgrenci', NULL;
END;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @DeleteIds TABLE (OgrenciID int PRIMARY KEY);
INSERT INTO @DeleteIds (OgrenciID)
VALUES (3),(4),(5),(6),(7),(10),(12),(13),(16),(17),(18),(19),(22),(24),(25),
       (27),(28),(30),(33),(34),(35),(36),(39),(40),(41),(42),(61),(62),(63),(64),(65);

-- Korunan 4 öğrenciye asla dokunulmadığını doğrula
IF EXISTS (SELECT 1 FROM @DeleteIds WHERE OgrenciID IN (66, 68, 69, 70))
    THROW 55001, N'Korunan 4 öğrenciden biri silme listesinde; işlem iptal edildi.', 1;

-- 1. Alt kayıtlar: DERS_KAYIT
DELETE dk
FROM dbo.DERS_KAYIT dk
JOIN @DeleteIds d ON d.OgrenciID = dk.OgrenciID;
DECLARE @DelDersKayit int = @@ROWCOUNT;

-- 2. Bağlı kullanıcı yetkileri: KULLANICI_YETKI
DELETE ky
FROM dbo.KULLANICI_YETKI ky
JOIN dbo.KULLANICI k ON k.KullaniciID = ky.KullaniciID
JOIN @DeleteIds d ON d.OgrenciID = k.OgrenciID
WHERE k.Rol = 'Student';
DECLARE @DelYetki int = @@ROWCOUNT;

-- 3. Bağlı öğrenci hesapları: KULLANICI (Rol = 'Student')
DELETE k
FROM dbo.KULLANICI k
JOIN @DeleteIds d ON d.OgrenciID = k.OgrenciID
WHERE k.Rol = 'Student';
DECLARE @DelKullanici int = @@ROWCOUNT;

-- 4. Öğrenci kayıtları: OGRENCI
DELETE o
FROM dbo.OGRENCI o
JOIN @DeleteIds d ON d.OgrenciID = o.OgrenciID;
DECLARE @DelOgrenci int = @@ROWCOUNT;

-- Son durum güvenceleri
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
  @DelDersKayit AS SilinenDersKayit,
  @DelYetki AS SilinenKullaniciYetki,
  @DelKullanici AS SilinenKullanici,
  @DelOgrenci AS SilinenOgrenci,
  @RemainingOgrenci AS KalanOgrenci;
GO

-- ========================================================
-- 02_triggers.sql - Ogrenci Bilgi Sistemi (OBS) Tetikleyicileri
-- ========================================================

USE OBSDB;
GO

-- Eski veya çakışan tetikleyicileri temizle
DROP TRIGGER IF EXISTS dbo.trg_DERS_KAYIT_NotHesapla;
DROP TRIGGER IF EXISTS dbo.trg_DERS_KAYIT_Sil;
DROP TRIGGER IF EXISTS dbo.trg_DERS_Sil;
DROP TRIGGER IF EXISTS dbo.trg_DERS_KAYIT_Tekil;
DROP TRIGGER IF EXISTS dbo.trg_OGRENCI_Sil;
DROP TRIGGER IF EXISTS dbo.trg_DersKayit_HarfNotuHesapla;
DROP TRIGGER IF EXISTS dbo.trg_DersKayit_AfterDelete;
DROP TRIGGER IF EXISTS dbo.trg_Ders_AfterDelete;
DROP TRIGGER IF EXISTS dbo.trg_Ogrenci_InsteadOfDelete;
DROP TRIGGER IF EXISTS dbo.trg_DersKayit_InsteadOfInsert;
GO

-- 1. TRIGGER: Harf Notu Otomatik Hesaplama (AFTER INSERT, UPDATE ON DERS_KAYIT)
CREATE TRIGGER trg_DersKayit_HarfNotuHesapla
ON DERS_KAYIT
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
    FROM DERS_KAYIT dk
    INNER JOIN inserted i ON dk.KayitID = i.KayitID;
END;
GO

-- 2. TRIGGER: Mükerrer Ders Kaydı Engelleme (INSTEAD OF INSERT ON DERS_KAYIT)
CREATE TRIGGER trg_DersKayit_InsteadOfInsert
ON DERS_KAYIT
INSTEAD OF INSERT
AS
BEGIN
    SET NOCOUNT ON;

    -- Öğrencinin aynı derse mükerrer kayıt kontrolü
    IF EXISTS (
        SELECT 1 
        FROM inserted i
        INNER JOIN DERS_KAYIT dk ON i.OgrenciID = dk.OgrenciID AND i.DersID = dk.DersID
    ) OR EXISTS (
        SELECT 1
        FROM inserted
        GROUP BY OgrenciID, DersID
        HAVING COUNT(*) > 1
    )
    BEGIN
        RAISERROR(N'Bu öğrenci belirtilen derse zaten kayıtlıdır!', 16, 1);
        RETURN;
    END

    -- Kaydı gerçekleştir ve harf notunu hesapla
    INSERT INTO DERS_KAYIT (OgrenciID, DersID, KayitTarihi, VizeNotu, FinalNotu, HarfNotu)
    SELECT 
        OgrenciID, 
        DersID, 
        ISNULL(KayitTarihi, GETDATE()), 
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
    FROM inserted;
END;
GO

-- 3. TRIGGER: Ogrenci Silme ve Loglama (INSTEAD OF DELETE ON OGRENCI)
CREATE TRIGGER trg_Ogrenci_InsteadOfDelete
ON OGRENCI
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

    -- Cascade bayrağı koyarak AFTER DELETE tetikleyicisinin tekrar log atmasını engelle
    EXEC sp_set_session_context N'CascadeDeleteFromOgrenci', 1;

    -- 1. Bağlı ders kayıtlarını SILINEN_KAYITLAR'a logla
    INSERT INTO SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT 
        'DERS_KAYIT',
        dk.KayitID,
        CONCAT(N'Öğrenci silinmesiyle silindi. Öğrenci: ', d.Ad, N' ', d.Soyad, N' (', d.OgrenciNo, N'), Ders ID: ', dk.DersID),
        @SilenKullanici,
        GETDATE()
    FROM deleted d
    INNER JOIN DERS_KAYIT dk ON d.OgrenciID = dk.OgrenciID;

    -- 2. Bağlı ders kayıtlarını sil
    DELETE dk
    FROM DERS_KAYIT dk
    INNER JOIN deleted d ON dk.OgrenciID = d.OgrenciID;

    -- 3. Öğrenciyi SILINEN_KAYITLAR'a logla
    INSERT INTO SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT 
        'OGRENCI',
        d.OgrenciID,
        CONCAT(N'Öğrenci silindi: ', d.Ad, N' ', d.Soyad, N' (No: ', d.OgrenciNo, N')'),
        @SilenKullanici,
        GETDATE()
    FROM deleted d;

    -- 4. Öğrenci kaydını sil
    DELETE o
    FROM OGRENCI o
    INNER JOIN deleted d ON o.OgrenciID = d.OgrenciID;

    -- Cascade bayrağını temizle
    EXEC sp_set_session_context N'CascadeDeleteFromOgrenci', NULL;
END;
GO

-- 4. TRIGGER: Ders Kaydı Silme Loglama (AFTER DELETE ON DERS_KAYIT)
CREATE TRIGGER trg_DersKayit_AfterDelete
ON DERS_KAYIT
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    -- Eğer öğrenci INSTEAD OF DELETE tetikleyicisinden geldiyse zaten loglandı
    IF CAST(SESSION_CONTEXT(N'CascadeDeleteFromOgrenci') AS INT) = 1 RETURN;

    DECLARE @SilenKullanici NVARCHAR(100) = COALESCE(
        CAST(SESSION_CONTEXT(N'CurrentUser') AS NVARCHAR(100)),
        CAST(SESSION_CONTEXT(N'SilenKullanici') AS NVARCHAR(100)),
        SUSER_SNAME(),
        N'Sistem'
    );

    INSERT INTO SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT 
        'DERS_KAYIT',
        d.KayitID,
        CONCAT(N'Ders kaydı silindi (Öğrenci ID: ', d.OgrenciID, N', Ders ID: ', d.DersID, N', Harf: ', ISNULL(d.HarfNotu, N'-'), N')'),
        @SilenKullanici,
        GETDATE()
    FROM deleted d;
END;
GO

-- 5. TRIGGER: Ders Silme Loglama (AFTER DELETE ON DERS)
CREATE TRIGGER trg_Ders_AfterDelete
ON DERS
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SilenKullanici NVARCHAR(100) = COALESCE(
        CAST(SESSION_CONTEXT(N'CurrentUser') AS NVARCHAR(100)),
        CAST(SESSION_CONTEXT(N'SilenKullanici') AS NVARCHAR(100)),
        SUSER_SNAME(),
        N'Sistem'
    );

    INSERT INTO SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT 
        'DERS',
        d.DersID,
        CONCAT(N'Ders silindi: ', d.DersKodu, N' - ', d.DersAdi),
        @SilenKullanici,
        GETDATE()
    FROM deleted d;
END;
GO

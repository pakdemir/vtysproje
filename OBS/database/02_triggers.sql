USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.trg_DersKayit_HarfNotuHesapla
ON dbo.DERS_KAYIT
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF TRIGGER_NESTLEVEL() > 1 RETURN;

    UPDATE dk
    SET dk.HarfNotu = CASE
        WHEN i.VizeNotu IS NULL OR i.FinalNotu IS NULL THEN NULL
        WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 90 THEN 'AA'
        WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 85 THEN 'BA'
        WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 80 THEN 'BB'
        WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 75 THEN 'CB'
        WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 70 THEN 'CC'
        WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 65 THEN 'DC'
        WHEN (i.VizeNotu * 0.40 + i.FinalNotu * 0.60) >= 60 THEN 'DD'
        ELSE 'FF'
    END
    FROM dbo.DERS_KAYIT dk
    INNER JOIN inserted i ON dk.KayitID = i.KayitID;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DersKayit_InsteadOfInsert
ON dbo.DERS_KAYIT
INSTEAD OF INSERT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @AktifDonemID int = (
        SELECT TOP 1 DonemID
        FROM dbo.DONEM
        ORDER BY Aktif DESC, Yil DESC, Yariyil DESC
    );

    SELECT
        OgrenciID,
        DersID,
        ISNULL(DonemID, @AktifDonemID) AS DonemID,
        ISNULL(KayitTarihi, GETDATE()) AS KayitTarihi,
        VizeNotu,
        FinalNotu,
        HarfNotu
    INTO #InsNorm
    FROM inserted;

    IF EXISTS (
        SELECT 1
        FROM #InsNorm i
        INNER JOIN dbo.DERS_KAYIT dk
            ON i.OgrenciID = dk.OgrenciID
           AND i.DersID = dk.DersID
           AND ISNULL(dk.DonemID, -1) = ISNULL(i.DonemID, -1)
    ) OR EXISTS (
        SELECT 1
        FROM #InsNorm
        GROUP BY OgrenciID, DersID, DonemID
        HAVING COUNT(*) > 1
    )
    BEGIN
        DROP TABLE #InsNorm;
        RAISERROR(N'Bu öğrenci belirtilen dönemde bu derse zaten kayıtlıdır!', 16, 1);
        RETURN;
    END;

    INSERT INTO dbo.DERS_KAYIT (OgrenciID, DersID, DonemID, KayitTarihi, VizeNotu, FinalNotu, HarfNotu)
    SELECT
        OgrenciID,
        DersID,
        DonemID,
        KayitTarihi,
        VizeNotu,
        FinalNotu,
        CASE
            WHEN VizeNotu IS NULL OR FinalNotu IS NULL THEN NULL
            WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 90 THEN 'AA'
            WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 85 THEN 'BA'
            WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 80 THEN 'BB'
            WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 75 THEN 'CB'
            WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 70 THEN 'CC'
            WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 65 THEN 'DC'
            WHEN (VizeNotu * 0.40 + FinalNotu * 0.60) >= 60 THEN 'DD'
            ELSE 'FF'
        END
    FROM #InsNorm;

    DROP TABLE #InsNorm;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DERS_KAYIT_Update
ON dbo.DERS_KAYIT
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF TRIGGER_NESTLEVEL() > 1 RETURN;

    IF UPDATE(KayitTarihi)
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM inserted i
            INNER JOIN deleted d ON d.KayitID = i.KayitID
            WHERE i.KayitTarihi <> d.KayitTarihi
        )
        BEGIN
            RAISERROR(N'Ders kaydının KayitTarihi alanı değiştirilemez.', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END;
    END;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DONEM_Delete
ON dbo.DONEM
INSTEAD OF DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (SELECT 1 FROM deleted WHERE Aktif = 1)
    BEGIN
        RAISERROR(N'Aktif dönem (Aktif = 1) silinemez.', 16, 1);
        RETURN;
    END;

    DELETE dm
    FROM dbo.DONEM dm
    INNER JOIN deleted d ON d.DonemID = dm.DonemID;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_Ogrenci_InsteadOfDelete
ON dbo.OGRENCI
INSTEAD OF DELETE
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SilenKullanici nvarchar(100) = COALESCE(
        CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')),
        CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')),
        CONVERT(nvarchar(100), SUSER_SNAME()),
        N'Sistem'
    );

    EXEC sys.sp_set_session_context N'CascadeDeleteFromOgrenci', 1;

    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'DERS_KAYIT',
        dk.KayitID,
        CONCAT(N'Öğrenci silinmesiyle silindi. Öğrenci: ', d.Ad, N' ', d.Soyad, N' (', d.OgrenciNo, N'), Ders ID: ', dk.DersID),
        @SilenKullanici,
        GETDATE()
    FROM deleted d
    INNER JOIN dbo.DERS_KAYIT dk ON d.OgrenciID = dk.OgrenciID;

    DELETE dk
    FROM dbo.DERS_KAYIT dk
    INNER JOIN deleted d ON dk.OgrenciID = d.OgrenciID;

    UPDATE k
    SET k.OgrenciID    = NULL,
        k.Aktif        = 0,
        k.TokenVersion = ISNULL(k.TokenVersion, 0) + 1
    FROM dbo.KULLANICI k
    INNER JOIN deleted d ON k.OgrenciID = d.OgrenciID;

    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'OGRENCI',
        d.OgrenciID,
        CONCAT(N'Öğrenci silindi: ', d.Ad, N' ', d.Soyad, N' (No: ', d.OgrenciNo, N')'),
        @SilenKullanici,
        GETDATE()
    FROM deleted d;

    DELETE o
    FROM dbo.OGRENCI o
    INNER JOIN deleted d ON o.OgrenciID = d.OgrenciID;

    EXEC sys.sp_set_session_context N'CascadeDeleteFromOgrenci', NULL;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DersKayit_AfterDelete
ON dbo.DERS_KAYIT
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF CAST(SESSION_CONTEXT(N'CascadeDeleteFromOgrenci') AS int) = 1 RETURN;

    DECLARE @SilenKullanici nvarchar(100) = COALESCE(
        CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')),
        CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')),
        CONVERT(nvarchar(100), SUSER_SNAME()),
        N'Sistem'
    );

    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'DERS_KAYIT',
        d.KayitID,
        CONCAT(N'Ders kaydı silindi (Öğrenci ID: ', d.OgrenciID, N', Ders ID: ', d.DersID, N', Harf: ', ISNULL(d.HarfNotu, N'-'), N')'),
        @SilenKullanici,
        GETDATE()
    FROM deleted d;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_Ders_AfterDelete
ON dbo.DERS
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SilenKullanici nvarchar(100) = COALESCE(
        CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')),
        CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')),
        CONVERT(nvarchar(100), SUSER_SNAME()),
        N'Sistem'
    );

    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'DERS',
        d.DersID,
        CONCAT(N'Ders silindi: ', d.DersKodu, N' - ', d.DersAdi),
        @SilenKullanici,
        GETDATE()
    FROM deleted d;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_AKADEMISYEN_Sil
ON dbo.AKADEMISYEN
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'AKADEMISYEN',
        AkademisyenID,
        CONCAT(Unvan, N' ', Ad, N' ', Soyad),
        COALESCE(CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')), CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')), CONVERT(nvarchar(100), SUSER_SNAME()), N'Sistem'),
        GETDATE()
    FROM deleted;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_FAKULTE_Sil
ON dbo.FAKULTE
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'FAKULTE',
        FakulteID,
        FakulteAdi,
        COALESCE(CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')), CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')), CONVERT(nvarchar(100), SUSER_SNAME()), N'Sistem'),
        GETDATE()
    FROM deleted;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_BOLUM_Sil
ON dbo.BOLUM
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'BOLUM',
        BolumID,
        BolumAdi,
        COALESCE(CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')), CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')), CONVERT(nvarchar(100), SUSER_SNAME()), N'Sistem'),
        GETDATE()
    FROM deleted;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DONEM_Sil
ON dbo.DONEM
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'DONEM',
        DonemID,
        CONCAT(ISNULL(AkademikYil, CONCAT(Yil, N'-', Yil + 1)), N' - ', Yariyil, N'. Yarıyıl'),
        COALESCE(CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')), CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')), CONVERT(nvarchar(100), SUSER_SNAME()), N'Sistem'),
        GETDATE()
    FROM deleted;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DERS_PROGRAMI_Sil
ON dbo.DERS_PROGRAMI
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'DERS_PROGRAMI',
        ProgramID,
        CONCAT(Derslik, N' ', Gun, N' ', CONVERT(varchar(5), Saat, 108), CASE WHEN BitisSaati IS NOT NULL THEN N'-' + CONVERT(varchar(5), BitisSaati, 108) ELSE N'' END),
        COALESCE(CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')), CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')), CONVERT(nvarchar(100), SUSER_SNAME()), N'Sistem'),
        GETDATE()
    FROM deleted;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DERSLIK_Sil
ON dbo.DERSLIK
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.SILINEN_KAYITLAR (TabloAdi, KayitID, Aciklama, SilenKullanici, SilinmeTarihi)
    SELECT
        N'DERSLIK',
        DerslikID,
        DerslikAdi,
        COALESCE(CONVERT(nvarchar(100), SESSION_CONTEXT(N'SilenKullanici')), CONVERT(nvarchar(100), SESSION_CONTEXT(N'CurrentUser')), CONVERT(nvarchar(100), SUSER_SNAME()), N'Sistem'),
        GETDATE()
    FROM deleted;
END;
GO

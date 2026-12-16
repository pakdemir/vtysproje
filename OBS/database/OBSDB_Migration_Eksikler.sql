USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_SILINEN_KAYITLAR_Tarih'
      AND object_id = OBJECT_ID(N'dbo.SILINEN_KAYITLAR')
)
BEGIN
    CREATE INDEX IX_SILINEN_KAYITLAR_Tarih
        ON dbo.SILINEN_KAYITLAR (SilinmeTarihi DESC);
END;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.trg_DersKayit_AfterDelete
ON dbo.DERS_KAYIT
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF CAST(SESSION_CONTEXT(N'CascadeDeleteFromOgrenci') AS INT) = 1
    BEGIN
        RETURN;
    END;

    DECLARE @SilenKullanici NVARCHAR(60) = COALESCE(
        CONVERT(NVARCHAR(60), SESSION_CONTEXT(N'SilenKullanici')),
        CONVERT(NVARCHAR(60), SESSION_CONTEXT(N'CurrentUser')),
        CONVERT(NVARCHAR(60), SUSER_SNAME()),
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

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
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

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.trg_DERS_KAYIT_Update
ON dbo.DERS_KAYIT
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF TRIGGER_NESTLEVEL() > 1
    BEGIN
        RETURN;
    END;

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

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.trg_Ders_AfterDelete
ON dbo.DERS
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SilenKullanici NVARCHAR(60) = COALESCE(
        CONVERT(NVARCHAR(60), SESSION_CONTEXT(N'SilenKullanici')),
        CONVERT(NVARCHAR(60), SESSION_CONTEXT(N'CurrentUser')),
        CONVERT(NVARCHAR(60), SUSER_SNAME()),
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

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_SilmeIslemi
    @TabloAdi sysname,
    @KayitID INT,
    @SilenKullanici NVARCHAR(60)
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @TabloTemiz sysname = UPPER(LTRIM(RTRIM(@TabloAdi)));
    DECLARE @IdKolon sysname;
    DECLARE @Sql NVARCHAR(MAX);
    DECLARE @ErrMsg NVARCHAR(4000);
    DECLARE @ErrSev INT;
    DECLARE @ErrState INT;

    IF @TabloTemiz NOT IN (N'OGRENCI', N'DERS', N'DERS_KAYIT', N'AKADEMISYEN', N'FAKULTE', N'BOLUM', N'DONEM', N'DERS_PROGRAMI')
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
        ELSE N'ProgramID'
    END;

    BEGIN TRY
        BEGIN TRANSACTION;

        EXEC sys.sp_set_session_context @key = N'SilenKullanici', @value = @SilenKullanici;

        SET @Sql = N'DELETE FROM dbo.' + QUOTENAME(@TabloTemiz) + N' WHERE ' + QUOTENAME(@IdKolon) + N' = @id;';
        EXEC sys.sp_executesql @Sql, N'@id INT', @id = @KayitID;

        EXEC sys.sp_set_session_context @key = N'SilenKullanici', @value = NULL;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
        BEGIN
            ROLLBACK TRANSACTION;
        END;

        EXEC sys.sp_set_session_context @key = N'SilenKullanici', @value = NULL;

        SELECT
            @ErrMsg = ERROR_MESSAGE(),
            @ErrSev = ERROR_SEVERITY(),
            @ErrState = ERROR_STATE();

        IF @ErrState = 0 SET @ErrState = 1;
        RAISERROR(@ErrMsg, @ErrSev, @ErrState);
    END CATCH;
END;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_DersBasari
AS
BEGIN
    SET NOCOUNT ON;

    ;WITH DersIstatistik AS (
        SELECT
            dk.DersID,
            COUNT(dk.KayitID) AS KayitliOgrenciSayisi,
            ROUND(AVG(CAST(dk.VizeNotu AS FLOAT)), 2) AS VizeOrtalamasi,
            ROUND(AVG(CAST(dk.FinalNotu AS FLOAT)), 2) AS FinalOrtalamasi,
            ROUND(AVG(CASE
                WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL
                    THEN CAST(dk.VizeNotu * 0.40 + dk.FinalNotu * 0.60 AS FLOAT)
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
                    THEN (CAST(di.GecenOgrenciSayisi AS FLOAT) / CAST(di.NotlandirilmisSayisi AS FLOAT)) * 100.0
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

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_DersKayitRapor
    @DonemID INT = NULL,
    @BolumID INT = NULL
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
                CASE don.Yariyil WHEN 1 THEN N'Güz' WHEN 2 THEN N'Bahar' WHEN 3 THEN N'Yaz' ELSE CAST(don.Yariyil AS NVARCHAR(10)) END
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
    INNER JOIN dbo.OGRENCI o ON dk.OgrenciID = o.OgrenciID
    INNER JOIN dbo.DERS d ON dk.DersID = d.DersID
    INNER JOIN dbo.BOLUM b ON d.BolumID = b.BolumID
    INNER JOIN dbo.FAKULTE f ON b.FakulteID = f.FakulteID
    LEFT JOIN dbo.DONEM don ON don.DonemID = dk.DonemID
    WHERE (@DonemID IS NULL OR @DonemID = 0 OR don.DonemID = @DonemID)
      AND (@BolumID IS NULL OR @BolumID = 0 OR b.BolumID = @BolumID)
    ORDER BY b.BolumAdi, ISNULL(don.Yil, 9999), ISNULL(don.Yariyil, 9), d.DersKodu, o.Ad, o.Soyad;
END;
GO

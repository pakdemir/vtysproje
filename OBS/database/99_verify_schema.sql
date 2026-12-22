USE OBSDB;
GO

SET NOCOUNT ON;

DECLARE @EksikSayisi int = 0;

DECLARE @BeklenenTablolar TABLE (TabloAdi sysname PRIMARY KEY);
INSERT INTO @BeklenenTablolar (TabloAdi)
VALUES
    (N'FAKULTE'), (N'BOLUM'), (N'AKADEMISYEN'), (N'OGRENCI'),
    (N'DONEM'), (N'DERSLIK'), (N'DERS_PROGRAMI'), (N'DERS'),
    (N'DERS_KAYIT'), (N'KULLANICI'), (N'KULLANICI_YETKI'),
    (N'SILINEN_KAYITLAR'), (N'GUVENLIK_AUDIT_LOG');

SELECT
    N'TABLO' AS Kategori,
    t.TabloAdi AS Nesne,
    CASE WHEN OBJECT_ID(N'dbo.' + t.TabloAdi, N'U') IS NOT NULL THEN N'OK' ELSE N'EKSIK' END AS Durum
FROM @BeklenenTablolar t
ORDER BY t.TabloAdi;

SELECT @EksikSayisi += COUNT(*)
FROM @BeklenenTablolar t
WHERE OBJECT_ID(N'dbo.' + t.TabloAdi, N'U') IS NULL;

DECLARE @BeklenenKolonlar TABLE (TabloAdi sysname, KolonAdi sysname, PRIMARY KEY (TabloAdi, KolonAdi));
INSERT INTO @BeklenenKolonlar (TabloAdi, KolonAdi)
VALUES
    (N'DONEM',         N'Aktif'),
    (N'DONEM',         N'AkademikYil'),
    (N'DERS_KAYIT',    N'DonemID'),
    (N'OGRENCI',       N'Sube'),
    (N'OGRENCI',       N'Adres'),
    (N'OGRENCI',       N'Sinif'),
    (N'DERSLIK',       N'DerslikID'),
    (N'DERSLIK',       N'DerslikAdi'),
    (N'DERS_PROGRAMI', N'DersID'),
    (N'DERS_PROGRAMI', N'BitisSaati'),
    (N'KULLANICI',     N'MustChangePassword'),
    (N'KULLANICI',     N'OgrenciID'),
    (N'KULLANICI',     N'AkademisyenID'),
    (N'KULLANICI',     N'AdSoyad'),
    (N'KULLANICI',     N'TokenVersion');

SELECT
    N'KOLON' AS Kategori,
    c.TabloAdi + N'.' + c.KolonAdi AS Nesne,
    CASE WHEN COL_LENGTH(N'dbo.' + c.TabloAdi, c.KolonAdi) IS NOT NULL THEN N'OK' ELSE N'EKSIK' END AS Durum
FROM @BeklenenKolonlar c
ORDER BY c.TabloAdi, c.KolonAdi;

SELECT @EksikSayisi += COUNT(*)
FROM @BeklenenKolonlar c
WHERE COL_LENGTH(N'dbo.' + c.TabloAdi, c.KolonAdi) IS NULL;

DECLARE @BeklenenFK TABLE (FkAdi sysname PRIMARY KEY, KaynakTablo sysname, HedefTablo sysname);
INSERT INTO @BeklenenFK (FkAdi, KaynakTablo, HedefTablo)
VALUES
    (N'FK_BOLUM_FAKULTE',     N'BOLUM',           N'FAKULTE'),
    (N'FK_AKADEMISYEN_BOLUM', N'AKADEMISYEN',     N'BOLUM'),
    (N'FK_OGRENCI_BOLUM',     N'OGRENCI',         N'BOLUM'),
    (N'FK_DP_AKADEMISYEN',    N'DERS_PROGRAMI',   N'AKADEMISYEN'),
    (N'FK_DP_DONEM',          N'DERS_PROGRAMI',   N'DONEM'),
    (N'FK_DP_DERS',               N'DERS_PROGRAMI',   N'DERS'),
    (N'FK_DERS_BOLUM',            N'DERS',            N'BOLUM'),
    (N'FK_DK_OGRENCI',            N'DERS_KAYIT',      N'OGRENCI'),
    (N'FK_DK_DERS',               N'DERS_KAYIT',      N'DERS'),
    (N'FK_DK_DONEM',              N'DERS_KAYIT',      N'DONEM'),
    (N'FK_KULLANICI_OGRENCI',     N'KULLANICI',       N'OGRENCI'),
    (N'FK_KULLANICI_AKADEMISYEN', N'KULLANICI',       N'AKADEMISYEN'),
    (N'FK_KY_KULLANICI',          N'KULLANICI_YETKI', N'KULLANICI');

IF COL_LENGTH(N'dbo.DERS', N'ProgramID') IS NOT NULL
    INSERT INTO @BeklenenFK (FkAdi, KaynakTablo, HedefTablo)
    VALUES (N'FK_DERS_PROGRAM', N'DERS', N'DERS_PROGRAMI');

SELECT
    N'FOREIGN_KEY' AS Kategori,
    f.FkAdi + N' (' + f.KaynakTablo + N' -> ' + f.HedefTablo + N')' AS Nesne,
    CASE WHEN sfk.object_id IS NOT NULL THEN N'OK' ELSE N'EKSIK' END AS Durum
FROM @BeklenenFK f
LEFT JOIN sys.foreign_keys sfk
    ON sfk.name = f.FkAdi
   AND OBJECT_NAME(sfk.parent_object_id) = f.KaynakTablo
   AND OBJECT_NAME(sfk.referenced_object_id) = f.HedefTablo
ORDER BY f.FkAdi;

SELECT @EksikSayisi += COUNT(*)
FROM @BeklenenFK f
LEFT JOIN sys.foreign_keys sfk
    ON sfk.name = f.FkAdi
   AND OBJECT_NAME(sfk.parent_object_id) = f.KaynakTablo
   AND OBJECT_NAME(sfk.referenced_object_id) = f.HedefTablo
WHERE sfk.object_id IS NULL;

DECLARE @BeklenenTrigger TABLE (TriggerAdi sysname PRIMARY KEY);
INSERT INTO @BeklenenTrigger (TriggerAdi)
VALUES
    (N'trg_DersKayit_HarfNotuHesapla'),
    (N'trg_DersKayit_InsteadOfInsert'),
    (N'trg_DERS_KAYIT_Update'),
    (N'trg_DONEM_Delete'),
    (N'trg_Ogrenci_InsteadOfDelete'),
    (N'trg_DersKayit_AfterDelete'),
    (N'trg_Ders_AfterDelete'),
    (N'trg_AKADEMISYEN_Sil'),
    (N'trg_FAKULTE_Sil'),
    (N'trg_BOLUM_Sil'),
    (N'trg_DONEM_Sil'),
    (N'trg_DERS_PROGRAMI_Sil'),
    (N'trg_DERSLIK_Sil');

SELECT
    N'TRIGGER' AS Kategori,
    tr.TriggerAdi AS Nesne,
    CASE
        WHEN st.object_id IS NULL THEN N'EKSIK'
        WHEN st.is_disabled = 1   THEN N'DEVRE_DISI'
        ELSE N'OK'
    END AS Durum
FROM @BeklenenTrigger tr
LEFT JOIN sys.triggers st ON st.name = tr.TriggerAdi
ORDER BY tr.TriggerAdi;

SELECT @EksikSayisi += COUNT(*)
FROM @BeklenenTrigger tr
LEFT JOIN sys.triggers st ON st.name = tr.TriggerAdi
WHERE st.object_id IS NULL OR st.is_disabled = 1;

DECLARE @BeklenenProc TABLE (ProcAdi sysname PRIMARY KEY);
INSERT INTO @BeklenenProc (ProcAdi)
VALUES
    (N'sp_OgrenciAraAd'),
    (N'sp_OgrenciAraSoyad'),
    (N'sp_OgrenciAraAdSoyad'),
    (N'sp_DersKayitRapor'),
    (N'sp_NotOrtalamasi'),
    (N'sp_BolumIstatistik'),
    (N'sp_DersBasari'),
    (N'sp_AkademisyenProgram'),
    (N'sp_SilmeIslemi');

SELECT
    N'PROCEDURE' AS Kategori,
    p.ProcAdi AS Nesne,
    CASE WHEN OBJECT_ID(N'dbo.' + p.ProcAdi, N'P') IS NOT NULL THEN N'OK' ELSE N'EKSIK' END AS Durum
FROM @BeklenenProc p
ORDER BY p.ProcAdi;

SELECT @EksikSayisi += COUNT(*)
FROM @BeklenenProc p
WHERE OBJECT_ID(N'dbo.' + p.ProcAdi, N'P') IS NULL;

DECLARE @ModAdi nvarchar(300);
DECLARE curMod CURSOR LOCAL FAST_FORWARD FOR
    SELECT QUOTENAME(SCHEMA_NAME(o.schema_id)) + N'.' + QUOTENAME(o.name)
    FROM sys.objects o
    WHERE o.type IN ('P', 'TR')
      AND o.is_ms_shipped = 0;

OPEN curMod;
FETCH NEXT FROM curMod INTO @ModAdi;
WHILE @@FETCH_STATUS = 0
BEGIN
    EXEC sys.sp_refreshsqlmodule @name = @ModAdi;
    FETCH NEXT FROM curMod INTO @ModAdi;
END;
CLOSE curMod;
DEALLOCATE curMod;

SELECT
    (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0) AS TabloSayisi,
    (SELECT COUNT(*) FROM sys.foreign_keys)                   AS FkSayisi,
    (SELECT COUNT(*) FROM sys.triggers WHERE is_ms_shipped = 0) AS TriggerSayisi,
    (SELECT COUNT(*) FROM sys.procedures WHERE is_ms_shipped = 0) AS ProcedureSayisi,
    @EksikSayisi                                              AS EksikNesneSayisi;

IF @EksikSayisi > 0
    THROW 59999, N'Şema doğrulamasında eksik veya devre dışı nesne tespit edildi!', 1;

PRINT N'BASARILI: Tüm tablo, kolon, FK, tetikleyici ve saklı yordam kontrolleri geçti.';
GO

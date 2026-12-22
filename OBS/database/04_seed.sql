USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

IF EXISTS (SELECT 1 FROM dbo.OGRENCI)
BEGIN
    PRINT N'OBSDB zaten öğrenci verisi içeriyor; mevcut kayıtları korumak için 04_seed.sql atlandı.';
    RETURN;
END;

BEGIN TRANSACTION;

MERGE dbo.FAKULTE AS t
USING (VALUES (N'Mühendislik Fakültesi'), (N'İktisadi ve İdari Bilimler Fakültesi')) s(FakulteAdi)
ON t.FakulteAdi = s.FakulteAdi
WHEN NOT MATCHED THEN
    INSERT (FakulteAdi) VALUES (s.FakulteAdi);

MERGE dbo.BOLUM AS t
USING (VALUES
    (N'Mühendislik Fakültesi', N'Bilgisayar Mühendisliği'),
    (N'Mühendislik Fakültesi', N'Elektrik-Elektronik Mühendisliği'),
    (N'İktisadi ve İdari Bilimler Fakültesi', N'İşletme')
) s(FakulteAdi, BolumAdi)
ON t.BolumAdi = s.BolumAdi
   AND t.FakulteID = (SELECT TOP 1 FakulteID FROM dbo.FAKULTE WHERE FakulteAdi = s.FakulteAdi)
WHEN NOT MATCHED THEN
    INSERT (FakulteID, BolumAdi)
    VALUES ((SELECT TOP 1 FakulteID FROM dbo.FAKULTE WHERE FakulteAdi = s.FakulteAdi), s.BolumAdi);

MERGE dbo.DONEM AS t
USING (VALUES
    (N'2025-2026', 2025, 1, CONVERT(date, '2025-09-15'), CONVERT(date, '2026-01-15'), CAST(0 AS bit)),
    (N'2025-2026', 2025, 2, CONVERT(date, '2026-02-16'), CONVERT(date, '2026-06-19'), CAST(1 AS bit))
) s(AkademikYil, Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif)
ON t.Yil = s.Yil AND t.Yariyil = s.Yariyil
WHEN NOT MATCHED THEN
    INSERT (AkademikYil, Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif)
    VALUES (s.AkademikYil, s.Yil, s.Yariyil, s.BaslangicTarihi, s.BitisTarihi, s.Aktif);

IF NOT EXISTS (SELECT 1 FROM dbo.DERSLIK)
BEGIN
    INSERT INTO dbo.DERSLIK (DerslikAdi, Kapasite, Konum)
    VALUES
        (N'AMFİ-1', 120, N'Zemin Kat'),
        (N'D-101',   60, N'1. Kat'),
        (N'D-201',   60, N'2. Kat');
END;

COMMIT TRANSACTION;
GO

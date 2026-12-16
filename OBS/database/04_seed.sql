-- ============================================================================
-- 04_seed.sql — İlk kurulum başlangıç verileri (Mevcut verileri korur, tekrar çalıştırılabilir)
-- Not: OBSDB zaten öğrenci verisi içeriyorsa mevcut kayıtları korumak için atlanır.
-- ============================================================================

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
WHEN NOT MATCHED THEN INSERT (FakulteAdi) VALUES (s.FakulteAdi);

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
    (2025, 1, CONVERT(date, '2025-09-15'), CONVERT(date, '2026-01-15')),
    (2025, 2, CONVERT(date, '2026-02-16'), CONVERT(date, '2026-06-19'))
) s(Yil, Yariyil, BaslangicTarihi, BitisTarihi)
ON t.Yil = s.Yil AND t.Yariyil = s.Yariyil
WHEN NOT MATCHED THEN
    INSERT (Yil, Yariyil, BaslangicTarihi, BitisTarihi)
    VALUES (s.Yil, s.Yariyil, s.BaslangicTarihi, s.BitisTarihi);

COMMIT TRANSACTION;
GO

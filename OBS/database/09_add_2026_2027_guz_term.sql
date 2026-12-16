USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

IF EXISTS (SELECT 1 FROM dbo.DONEM WHERE Yil = 2026 AND Yariyil = 1)
    THROW 54001, N'2026-2027 Güz dönemi (Yil=2026, Yariyil=1) zaten mevcut.', 1;

-- 1. Mevcut aktif dönemleri pasif yap (2025-2026 Bahar dahil)
UPDATE dbo.DONEM SET Aktif = 0 WHERE Aktif = 1;

-- 2. 2026-2027 Güz dönemini ekle ve aktif yap
INSERT INTO dbo.DONEM (AkademikYil, Yil, Yariyil, BaslangicTarihi, BitisTarihi, Aktif)
VALUES (N'2026-2027', 2026, 1, CONVERT(date, '2026-09-14'), CONVERT(date, '2027-01-15'), 1);
DECLARE @NewDonemId int = CAST(SCOPE_IDENTITY() AS int);

-- 3. Bilgisayar Mühendisliği 5 güncel ders programını (BM101, BM103, BM201, BM202, BM301) 2026-2027 Güz'e kopyala
INSERT INTO dbo.DERS_PROGRAMI (AkademisyenID, DonemID, Gun, Saat, DersID, Derslik, BitisSaati)
SELECT dp.AkademisyenID, @NewDonemId, dp.Gun, dp.Saat, dp.DersID, dp.Derslik, dp.BitisSaati
FROM dbo.DERS_PROGRAMI dp
WHERE dp.DonemID = 2;
DECLARE @CopiedBm int = @@ROWCOUNT;

-- 4. Diğer bölümlerin Güz (DonemID=1) ders programlarını 2026-2027 Güz'e kopyala (mükerrer ders olmadan)
INSERT INTO dbo.DERS_PROGRAMI (AkademisyenID, DonemID, Gun, Saat, DersID, Derslik, BitisSaati)
SELECT dp.AkademisyenID, @NewDonemId, dp.Gun, dp.Saat, dp.DersID, dp.Derslik, dp.BitisSaati
FROM dbo.DERS_PROGRAMI dp
WHERE dp.DonemID = 1
  AND dp.DersID NOT IN (SELECT DersID FROM dbo.DERS_PROGRAMI WHERE DonemID = @NewDonemId);
DECLARE @CopiedOther int = @@ROWCOUNT;

COMMIT TRANSACTION;

SELECT
  @NewDonemId AS YeniDonemID,
  @CopiedBm AS KopyalananBmProgram,
  @CopiedOther AS KopyalananDigerBolumProgram;
GO

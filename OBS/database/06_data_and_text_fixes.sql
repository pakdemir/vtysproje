USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

-- 0. Güvenlik kontrolleri
IF EXISTS (SELECT 1 FROM dbo.DERS WHERE DersKodu = 'BM301')
    THROW 52001, N'BM301 ders kodu zaten kullanımda.', 1;

IF EXISTS (SELECT 1 FROM dbo.AKADEMISYEN WHERE Email = N'busratakgil@duzce.edu.tr')
    THROW 52002, N'busratakgil@duzce.edu.tr e-posta adresi zaten kullanımda.', 1;

DECLARE @OldBm309Id int = (SELECT DersID FROM dbo.DERS WHERE DersKodu = 'BM309');
IF @OldBm309Id IS NULL
    THROW 52003, N'BM309 dersi bulunamadı.', 1;

IF EXISTS (
    SELECT 1 FROM dbo.DERS_KAYIT
    WHERE DersID = @OldBm309Id
      AND (VizeNotu IS NOT NULL OR FinalNotu IS NOT NULL OR HarfNotu IS NOT NULL)
)
    THROW 52004, N'BM309 için not girilmiş kayıt var; işlem durduruldu.', 1;

IF EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi IN (N'Zemin 1', N'Birinci Kat 1', N'İkinci Kat 1'))
   OR EXISTS (SELECT 1 FROM dbo.DERS_PROGRAMI WHERE Derslik IN (N'Zemin 1', N'Birinci Kat 1', N'İkinci Kat 1'))
    THROW 52005, N'Yeni derslik adlarından biri zaten kullanımda (çakışma riski).', 1;

-- 1. Şube temizliği (tüm öğrencilerde Sube = NULL, Sinif korunur)
UPDATE dbo.OGRENCI
SET Sube = NULL
WHERE Sube IS NOT NULL;
DECLARE @CleanedSubeCount int = @@ROWCOUNT;

-- 2. Yeni öğretim elemanı: Dr. Büşra Takgil (BolumID = 3)
INSERT INTO dbo.AKADEMISYEN (BolumID, Unvan, Ad, Soyad, Email)
VALUES (3, N'Dr.', N'Büşra', N'Takgil', N'busratakgil@duzce.edu.tr');
DECLARE @NewAkademisyenId int = CAST(SCOPE_IDENTITY() AS int);

-- 3. Yeni ders: Bilgisayar Ağları (BM301, Kredi=5, AKTS=5, BolumID=3)
INSERT INTO dbo.DERS (BolumID, DersKodu, DersAdi, AKTS, Kredi)
VALUES (3, 'BM301', N'Bilgisayar Ağları', 5, 5);
DECLARE @NewDersId int = CAST(SCOPE_IDENTITY() AS int);

-- 4. BM309 ders programını (Cuma 09:00-14:00, DonemID=2) yeni derse ve Dr. Büşra Takgil'e bağla
UPDATE dbo.DERS_PROGRAMI
SET DersID = @NewDersId,
    AkademisyenID = @NewAkademisyenId
WHERE DersID = @OldBm309Id;
DECLARE @UpdatedPrograms int = @@ROWCOUNT;

-- 5. BM309 DERS_KAYIT satırlarını silmeden doğrudan yeni derse güncelle
UPDATE dbo.DERS_KAYIT
SET DersID = @NewDersId
WHERE DersID = @OldBm309Id;
DECLARE @UpdatedEnrollments int = @@ROWCOUNT;

-- 6. BM309 dersinin kendisini sil
DELETE FROM dbo.DERS
WHERE DersID = @OldBm309Id;

-- 7. Yalnızca onaylanan 3 dersliği yeniden adlandır (1'e 1)
UPDATE dbo.DERSLIK
SET DerslikAdi = CASE DerslikAdi
    WHEN N'AMFİ-1' THEN N'Zemin 1'
    WHEN N'D-101'  THEN N'Birinci Kat 1'
    WHEN N'D-201'  THEN N'İkinci Kat 1'
    ELSE DerslikAdi
END
WHERE DerslikAdi IN (N'AMFİ-1', N'D-101', N'D-201');
DECLARE @UpdatedDerslik int = @@ROWCOUNT;

UPDATE dbo.DERS_PROGRAMI
SET Derslik = CASE Derslik
    WHEN N'AMFİ-1' THEN N'Zemin 1'
    WHEN N'D-101'  THEN N'Birinci Kat 1'
    WHEN N'D-201'  THEN N'İkinci Kat 1'
    ELSE Derslik
END
WHERE Derslik IN (N'AMFİ-1', N'D-101', N'D-201');
DECLARE @UpdatedProgramRooms int = @@ROWCOUNT;

COMMIT TRANSACTION;

SELECT
  @CleanedSubeCount AS SubeTemizlenenOgrenci,
  @NewAkademisyenId AS YeniAkademisyenID,
  @NewDersId AS YeniDersID,
  @UpdatedPrograms AS GuncellenenProgramSayisi,
  @UpdatedEnrollments AS GuncellenenDersKayitSayisi,
  @UpdatedDerslik AS GuncellenenDerslikTablosu,
  @UpdatedProgramRooms AS GuncellenenProgramDerslikSatiri;
GO

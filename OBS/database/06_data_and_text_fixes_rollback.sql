USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

-- 1. Onaylanan 3 dersliği eski adlarına döndür
UPDATE dbo.DERSLIK
SET DerslikAdi = CASE DerslikAdi
    WHEN N'Zemin 1'       THEN N'AMFİ-1'
    WHEN N'Birinci Kat 1' THEN N'D-101'
    WHEN N'İkinci Kat 1'  THEN N'D-201'
    ELSE DerslikAdi
END
WHERE DerslikAdi IN (N'Zemin 1', N'Birinci Kat 1', N'İkinci Kat 1');

UPDATE dbo.DERS_PROGRAMI
SET Derslik = CASE Derslik
    WHEN N'Zemin 1'       THEN N'AMFİ-1'
    WHEN N'Birinci Kat 1' THEN N'D-101'
    WHEN N'İkinci Kat 1'  THEN N'D-201'
    ELSE Derslik
END
WHERE Derslik IN (N'Zemin 1', N'Birinci Kat 1', N'İkinci Kat 1');

-- 2. BM309 dersini orijinal ID (23) ile geri ekle
DECLARE @NewDersId int = (SELECT DersID FROM dbo.DERS WHERE DersKodu = 'BM301');
IF NOT EXISTS (SELECT 1 FROM dbo.DERS WHERE DersKodu = 'BM309')
BEGIN
    SET IDENTITY_INSERT dbo.DERS ON;
    INSERT INTO dbo.DERS (DersID, BolumID, DersKodu, DersAdi, AKTS, Kredi)
    VALUES (23, 3, 'BM309', N'VERİTABANI YÖNETİM SİSTEMLERİ', 6, 5);
    SET IDENTITY_INSERT dbo.DERS OFF;
END;

-- 3. DERS_KAYIT ve DERS_PROGRAMI satırlarını BM309 ve Doç. Dr. Fatih KAYAALP (AkademisyenID=13) kaydına geri bağla
IF @NewDersId IS NOT NULL
BEGIN
    UPDATE dbo.DERS_KAYIT
    SET DersID = 23
    WHERE DersID = @NewDersId AND KayitID IN (104, 105, 106, 107);

    UPDATE dbo.DERS_PROGRAMI
    SET DersID = 23,
        AkademisyenID = 13
    WHERE DersID = @NewDersId AND ProgramID = 41;

    DELETE FROM dbo.DERS WHERE DersID = @NewDersId;
END;

-- 4. Dr. Büşra Takgil kaydını kaldır
DELETE FROM dbo.AKADEMISYEN WHERE Email = N'busratakgil@duzce.edu.tr';

-- 5. Dört öğrencinin Sube = 'A' değerini geri yükle
UPDATE dbo.OGRENCI
SET Sube = N'A'
WHERE OgrenciID IN (66, 68, 69, 70);

COMMIT TRANSACTION;
GO

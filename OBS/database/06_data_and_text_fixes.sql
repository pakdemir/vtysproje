USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

UPDATE dbo.OGRENCI
SET Sube = NULL
WHERE Sube IS NOT NULL;
DECLARE @CleanedSubeCount int = @@ROWCOUNT;

DECLARE @BmBolumID int = (
    SELECT TOP 1 BolumID
    FROM dbo.BOLUM
    WHERE BolumAdi = N'Bilgisayar Mühendisliği'
    ORDER BY BolumID
);

DECLARE @AkademisyenId int = (
    SELECT TOP 1 AkademisyenID
    FROM dbo.AKADEMISYEN
    WHERE Email = N'busratakgil@duzce.edu.tr'
);

IF @AkademisyenId IS NULL AND @BmBolumID IS NOT NULL
BEGIN
    INSERT INTO dbo.AKADEMISYEN (BolumID, Unvan, Ad, Soyad, Email)
    VALUES (@BmBolumID, N'Dr.', N'Büşra', N'Takgil', N'busratakgil@duzce.edu.tr');
    SET @AkademisyenId = CAST(SCOPE_IDENTITY() AS int);
END;

DECLARE @OldBm309Id int = (SELECT TOP 1 DersID FROM dbo.DERS WHERE DersKodu = 'BM309');
DECLARE @NewDersId  int = (SELECT TOP 1 DersID FROM dbo.DERS WHERE DersKodu = 'BM301');
DECLARE @UpdatedPrograms int = 0;
DECLARE @UpdatedEnrollments int = 0;

IF @NewDersId IS NULL AND @BmBolumID IS NOT NULL
BEGIN
    DECLARE @Bm309HasGrades bit = CASE
        WHEN @OldBm309Id IS NOT NULL AND EXISTS (
            SELECT 1
            FROM dbo.DERS_KAYIT
            WHERE DersID = @OldBm309Id
              AND (VizeNotu IS NOT NULL OR FinalNotu IS NOT NULL OR HarfNotu IS NOT NULL)
        ) THEN 1 ELSE 0
    END;

    INSERT INTO dbo.DERS (BolumID, DersKodu, DersAdi, AKTS, Kredi)
    VALUES (@BmBolumID, 'BM301', N'Bilgisayar Ağları', 5, 5);
    SET @NewDersId = CAST(SCOPE_IDENTITY() AS int);

    IF @OldBm309Id IS NOT NULL AND @Bm309HasGrades = 0
    BEGIN
        UPDATE dbo.DERS_PROGRAMI
        SET DersID        = @NewDersId,
            AkademisyenID = COALESCE(@AkademisyenId, AkademisyenID)
        WHERE DersID = @OldBm309Id;
        SET @UpdatedPrograms = @@ROWCOUNT;

        UPDATE dbo.DERS_KAYIT
        SET DersID = @NewDersId
        WHERE DersID = @OldBm309Id;
        SET @UpdatedEnrollments = @@ROWCOUNT;

        DELETE FROM dbo.DERS
        WHERE DersID = @OldBm309Id;
    END;
END;

DECLARE @UpdatedDerslik int = 0;

IF EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'AMFİ-1')
   AND NOT EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'Zemin 1')
BEGIN
    UPDATE dbo.DERSLIK SET DerslikAdi = N'Zemin 1' WHERE DerslikAdi = N'AMFİ-1';
    SET @UpdatedDerslik += @@ROWCOUNT;
END;

IF EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'D-101')
   AND NOT EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'Birinci Kat 1')
BEGIN
    UPDATE dbo.DERSLIK SET DerslikAdi = N'Birinci Kat 1' WHERE DerslikAdi = N'D-101';
    SET @UpdatedDerslik += @@ROWCOUNT;
END;

IF EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'D-201')
   AND NOT EXISTS (SELECT 1 FROM dbo.DERSLIK WHERE DerslikAdi = N'İkinci Kat 1')
BEGIN
    UPDATE dbo.DERSLIK SET DerslikAdi = N'İkinci Kat 1' WHERE DerslikAdi = N'D-201';
    SET @UpdatedDerslik += @@ROWCOUNT;
END;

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
    @CleanedSubeCount    AS SubeTemizlenenOgrenci,
    @AkademisyenId       AS AkademisyenID,
    @NewDersId           AS BM301DersID,
    @UpdatedPrograms     AS GuncellenenProgramSayisi,
    @UpdatedEnrollments  AS GuncellenenDersKayitSayisi,
    @UpdatedDerslik      AS GuncellenenDerslikTablosu,
    @UpdatedProgramRooms AS GuncellenenProgramDerslikSatiri;
GO

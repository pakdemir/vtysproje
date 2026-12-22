USE OBSDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

DECLARE @SifreHash varchar(256) = '$2a$11$Ksd7Q0Fjsp28jetxVpAWZ.s1K25RpSNYEhcFTbjEMqnGkfBQOGA3i';
DECLARE @OgrenciID int = (SELECT TOP 1 OgrenciID FROM dbo.OGRENCI WHERE OgrenciNo = '231002057');
DECLARE @AdSoyad nvarchar(100) = (
    SELECT TOP 1 CONCAT(Ad, N' ', Soyad)
    FROM dbo.OGRENCI
    WHERE OgrenciID = @OgrenciID
);

IF EXISTS (
    SELECT 1
    FROM dbo.KULLANICI
    WHERE KullaniciAdi = N'231002057'
      AND Rol = 'Student'
)
BEGIN
    UPDATE dbo.KULLANICI
    SET SifreHash          = @SifreHash,
        MustChangePassword = 1,
        Aktif              = 1,
        OgrenciID          = COALESCE(OgrenciID, @OgrenciID),
        AdSoyad            = COALESCE(AdSoyad, @AdSoyad)
    WHERE KullaniciAdi = N'231002057'
      AND Rol = 'Student';

    PRINT N'231002057 öğrenci kullanıcısının parolası sıfırlandı (MustChangePassword = 1).';
END
ELSE IF @OgrenciID IS NOT NULL
BEGIN
    INSERT INTO dbo.KULLANICI (KullaniciAdi, SifreHash, Rol, Aktif, AdSoyad, OgrenciID, MustChangePassword, TokenVersion)
    VALUES (N'231002057', @SifreHash, 'Student', 1, @AdSoyad, @OgrenciID, 1, 1);

    PRINT N'231002057 öğrenci kullanıcısı oluşturuldu ve geçici parola atandı (MustChangePassword = 1).';
END
ELSE
BEGIN
    PRINT N'231002057 öğrenci/kullanıcı kaydı henüz mevcut değil; parola sıfırlama atlandı.';
END;

COMMIT TRANSACTION;
GO

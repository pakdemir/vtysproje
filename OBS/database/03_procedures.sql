USE OBSDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraAd @Ad nvarchar(60)=NULL AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.OGRENCI WHERE NULLIF(LTRIM(RTRIM(@Ad)),'') IS NULL OR Ad LIKE '%'+@Ad+'%' ORDER BY Soyad,Ad; END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraSoyad @Soyad nvarchar(60)=NULL AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.OGRENCI WHERE NULLIF(LTRIM(RTRIM(@Soyad)),'') IS NULL OR Soyad LIKE '%'+@Soyad+'%' ORDER BY Soyad,Ad; END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraAdSoyad @Ad nvarchar(60)=NULL,@Soyad nvarchar(60)=NULL AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.OGRENCI WHERE (NULLIF(LTRIM(RTRIM(@Ad)),'') IS NULL OR Ad LIKE '%'+@Ad+'%') AND (NULLIF(LTRIM(RTRIM(@Soyad)),'') IS NULL OR Soyad LIKE '%'+@Soyad+'%') ORDER BY Soyad,Ad; END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DersKayitRapor @DonemID int=NULL,@BolumID int=NULL AS
BEGIN
 SET NOCOUNT ON;
 SELECT dk.KayitID,o.OgrenciID,o.OgrenciNo,CONCAT(o.Ad,N' ',o.Soyad) AS OgrenciAdSoyad,b.BolumID,b.BolumAdi,f.FakulteAdi,d.DersID,d.DersKodu,d.DersAdi,d.Kredi,d.AKTS,
        ISNULL(don.DonemID,0) AS DonemID,
        CASE WHEN don.DonemID IS NULL THEN N'Belirtilmemiş' ELSE CONCAT(ISNULL(don.AkademikYil,CONCAT(don.Yil,N'-',don.Yil+1)),N' ',CASE don.Yariyil WHEN 1 THEN N'Güz' WHEN 2 THEN N'Bahar' WHEN 3 THEN N'Yaz' ELSE CAST(don.Yariyil AS nvarchar(10)) END) END AS DonemAdi,
        dk.KayitTarihi,dk.VizeNotu,dk.FinalNotu,dk.HarfNotu,
        CASE WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL THEN ROUND(dk.VizeNotu*0.40+dk.FinalNotu*0.60,2) ELSE NULL END AS BasariNotu
 FROM dbo.DERS_KAYIT dk JOIN dbo.OGRENCI o ON o.OgrenciID=dk.OgrenciID JOIN dbo.DERS d ON d.DersID=dk.DersID JOIN dbo.BOLUM b ON b.BolumID=d.BolumID JOIN dbo.FAKULTE f ON f.FakulteID=b.FakulteID LEFT JOIN dbo.DONEM don ON don.DonemID=dk.DonemID
 WHERE (@DonemID IS NULL OR @DonemID=0 OR don.DonemID=@DonemID) AND (@BolumID IS NULL OR @BolumID=0 OR b.BolumID=@BolumID)
 ORDER BY b.BolumAdi,ISNULL(don.Yil,9999),ISNULL(don.Yariyil,9),d.DersKodu,o.Ad,o.Soyad;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_NotOrtalamasi @OgrenciID int AS
BEGIN
 SET NOCOUNT ON;
 ;WITH HamKayitlar AS (
  SELECT dk.KayitID,dk.DersID,d.Kredi,d.AKTS,dk.KayitTarihi,
         CASE WHEN NULLIF(LTRIM(RTRIM(dk.HarfNotu)),'') IS NOT NULL THEN UPPER(LTRIM(RTRIM(dk.HarfNotu)))
              WHEN dk.VizeNotu IS NOT NULL AND dk.FinalNotu IS NOT NULL THEN
               CASE WHEN dk.VizeNotu*0.40+dk.FinalNotu*0.60>=90 THEN 'AA' WHEN dk.VizeNotu*0.40+dk.FinalNotu*0.60>=85 THEN 'BA' WHEN dk.VizeNotu*0.40+dk.FinalNotu*0.60>=80 THEN 'BB' WHEN dk.VizeNotu*0.40+dk.FinalNotu*0.60>=75 THEN 'CB' WHEN dk.VizeNotu*0.40+dk.FinalNotu*0.60>=70 THEN 'CC' WHEN dk.VizeNotu*0.40+dk.FinalNotu*0.60>=65 THEN 'DC' WHEN dk.VizeNotu*0.40+dk.FinalNotu*0.60>=60 THEN 'DD' ELSE 'FF' END
              ELSE NULL END AS EtkinHarfNotu
  FROM dbo.DERS_KAYIT dk JOIN dbo.DERS d ON d.DersID=dk.DersID WHERE dk.OgrenciID=@OgrenciID
 ),
 TekilNotlu AS (
  SELECT *,ROW_NUMBER() OVER(PARTITION BY DersID ORDER BY KayitTarihi DESC,KayitID DESC) AS rn FROM HamKayitlar WHERE EtkinHarfNotu IS NOT NULL
 ),
 GanoStat AS (
  SELECT COUNT(*) AS NotlandirilmisDersSayisi,
         ISNULL(SUM(CAST(Kredi AS int)),0) AS HesaplananKredi,
         ISNULL(SUM(CASE WHEN EtkinHarfNotu IN('AA','BA','BB','CB','CC','DC','DD') THEN CAST(Kredi AS int) ELSE 0 END),0) AS TamamlananKredi,
         ISNULL(SUM(CASE WHEN EtkinHarfNotu IN('AA','BA','BB','CB','CC','DC','DD') THEN CAST(AKTS AS int) ELSE 0 END),0) AS TamamlananAKTS,
         SUM(CAST(Kredi AS decimal(10,4))*CASE EtkinHarfNotu WHEN 'AA' THEN 4.0000 WHEN 'BA' THEN 3.5000 WHEN 'BB' THEN 3.0000 WHEN 'CB' THEN 2.5000 WHEN 'CC' THEN 2.0000 WHEN 'DC' THEN 1.5000 WHEN 'DD' THEN 1.0000 ELSE 0.0000 END) AS ToplamPuan
  FROM TekilNotlu WHERE rn=1 AND Kredi>0
 ),
 KayitOzet AS (SELECT COUNT(*) AS ToplamDersSayisi,ISNULL(SUM(CAST(Kredi AS int)),0) AS ToplamKredi,ISNULL(SUM(CAST(AKTS AS int)),0) AS ToplamAKTS FROM HamKayitlar)
 SELECT o.OgrenciID,o.OgrenciNo,(o.Ad+N' '+o.Soyad) AS OgrenciAdSoyad,b.BolumAdi,f.FakulteAdi,ko.ToplamDersSayisi,gs.NotlandirilmisDersSayisi,ko.ToplamKredi,ko.ToplamAKTS,gs.HesaplananKredi,gs.TamamlananKredi,gs.TamamlananAKTS,
        CASE WHEN gs.HesaplananKredi>0 THEN CAST(ROUND(gs.ToplamPuan/CAST(gs.HesaplananKredi AS decimal(10,4)),2) AS decimal(4,2)) ELSE CAST(NULL AS decimal(4,2)) END AS GANO
 FROM dbo.OGRENCI o JOIN dbo.BOLUM b ON b.BolumID=o.BolumID JOIN dbo.FAKULTE f ON f.FakulteID=b.FakulteID CROSS JOIN KayitOzet ko CROSS JOIN GanoStat gs WHERE o.OgrenciID=@OgrenciID;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_SilmeIslemi @TabloAdi sysname,@KayitID int,@SilenKullanici nvarchar(60) AS
BEGIN
 SET NOCOUNT ON;
 DECLARE @TabloTemiz sysname=UPPER(LTRIM(RTRIM(@TabloAdi))),@IdKolon sysname,@sql nvarchar(max),@ErrMsg nvarchar(4000),@ErrSev int,@ErrState int;
 IF @TabloTemiz NOT IN(N'OGRENCI',N'DERS',N'DERS_KAYIT',N'AKADEMISYEN',N'FAKULTE',N'BOLUM',N'DONEM',N'DERS_PROGRAMI') BEGIN RAISERROR(N'Geçersiz tablo adı belirtildi.',16,1); RETURN; END;
 SET @IdKolon=CASE @TabloTemiz WHEN N'OGRENCI' THEN N'OgrenciID' WHEN N'DERS' THEN N'DersID' WHEN N'DERS_KAYIT' THEN N'KayitID' WHEN N'AKADEMISYEN' THEN N'AkademisyenID' WHEN N'FAKULTE' THEN N'FakulteID' WHEN N'BOLUM' THEN N'BolumID' WHEN N'DONEM' THEN N'DonemID' ELSE N'ProgramID' END;
 BEGIN TRY
  BEGIN TRANSACTION;
  EXEC sys.sp_set_session_context @key=N'SilenKullanici',@value=@SilenKullanici;
  SET @sql=N'DELETE FROM dbo.'+QUOTENAME(@TabloTemiz)+N' WHERE '+QUOTENAME(@IdKolon)+N'=@id;';
  EXEC sp_executesql @sql,N'@id int',@id=@KayitID;
  EXEC sys.sp_set_session_context @key=N'SilenKullanici',@value=NULL;
  COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
  EXEC sys.sp_set_session_context @key=N'SilenKullanici',@value=NULL;
  SELECT @ErrMsg=ERROR_MESSAGE(),@ErrSev=ERROR_SEVERITY(),@ErrState=ERROR_STATE();
  IF @ErrState=0 SET @ErrState=1;
  RAISERROR(@ErrMsg,@ErrSev,@ErrState);
 END CATCH;
END;
GO

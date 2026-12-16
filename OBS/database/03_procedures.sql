USE OBSDB;
GO
CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraAd @Ad nvarchar(60)=NULL AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.OGRENCI WHERE NULLIF(LTRIM(RTRIM(@Ad)),'') IS NULL OR Ad LIKE '%'+@Ad+'%' ORDER BY Soyad,Ad; END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraSoyad @Soyad nvarchar(60)=NULL AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.OGRENCI WHERE NULLIF(LTRIM(RTRIM(@Soyad)),'') IS NULL OR Soyad LIKE '%'+@Soyad+'%' ORDER BY Soyad,Ad; END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_OgrenciAraAdSoyad @Ad nvarchar(60)=NULL,@Soyad nvarchar(60)=NULL AS BEGIN SET NOCOUNT ON; SELECT * FROM dbo.OGRENCI WHERE (NULLIF(LTRIM(RTRIM(@Ad)),'') IS NULL OR Ad LIKE '%'+@Ad+'%') AND (NULLIF(LTRIM(RTRIM(@Soyad)),'') IS NULL OR Soyad LIKE '%'+@Soyad+'%') ORDER BY Soyad,Ad; END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DersKayitRapor @DonemID int=NULL,@BolumID int=NULL AS BEGIN SET NOCOUNT ON; SELECT o.OgrenciNo,o.Ad,o.Soyad,b.BolumAdi,d.DersKodu,d.DersAdi,dp.DonemID,dk.VizeNotu,dk.FinalNotu,dk.HarfNotu FROM dbo.DERS_KAYIT dk JOIN dbo.OGRENCI o ON o.OgrenciID=dk.OgrenciID JOIN dbo.BOLUM b ON b.BolumID=o.BolumID JOIN dbo.DERS d ON d.DersID=dk.DersID LEFT JOIN dbo.DERS_PROGRAMI dp ON dp.ProgramID=d.ProgramID WHERE (@DonemID IS NULL OR dp.DonemID=@DonemID) AND (@BolumID IS NULL OR o.BolumID=@BolumID); END;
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
BEGIN SET NOCOUNT ON; EXEC sys.sp_set_session_context @key=N'SilenKullanici',@value=@SilenKullanici; DECLARE @sql nvarchar(max); IF @TabloAdi NOT IN('OGRENCI','DERS','DERS_KAYIT','AKADEMISYEN','FAKULTE','BOLUM','DONEM','DERS_PROGRAMI') THROW 51002,'Silme tablosu geçersiz.',1; SET @sql=N'DELETE dbo.'+QUOTENAME(@TabloAdi)+N' WHERE '+CASE @TabloAdi WHEN 'OGRENCI' THEN 'OgrenciID' WHEN 'DERS' THEN 'DersID' WHEN 'DERS_KAYIT' THEN 'KayitID' WHEN 'AKADEMISYEN' THEN 'AkademisyenID' WHEN 'FAKULTE' THEN 'FakulteID' WHEN 'BOLUM' THEN 'BolumID' WHEN 'DONEM' THEN 'DonemID' ELSE 'ProgramID' END+N'=@id'; EXEC sp_executesql @sql,N'@id int',@id=@KayitID; EXEC sys.sp_set_session_context @key=N'SilenKullanici',@value=NULL; END;
GO

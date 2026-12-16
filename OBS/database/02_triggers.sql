USE OBSDB;
GO
CREATE OR ALTER TRIGGER dbo.trg_DERS_KAYIT_NotHesapla ON dbo.DERS_KAYIT AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF TRIGGER_NESTLEVEL()>1 RETURN;
 UPDATE dk SET HarfNotu=CASE WHEN i.VizeNotu IS NULL OR i.FinalNotu IS NULL THEN NULL WHEN i.VizeNotu*.4+i.FinalNotu*.6>=90 THEN 'AA' WHEN i.VizeNotu*.4+i.FinalNotu*.6>=85 THEN 'BA' WHEN i.VizeNotu*.4+i.FinalNotu*.6>=80 THEN 'BB' WHEN i.VizeNotu*.4+i.FinalNotu*.6>=75 THEN 'CB' WHEN i.VizeNotu*.4+i.FinalNotu*.6>=70 THEN 'CC' WHEN i.VizeNotu*.4+i.FinalNotu*.6>=65 THEN 'DC' WHEN i.VizeNotu*.4+i.FinalNotu*.6>=60 THEN 'DD' ELSE 'FF' END FROM dbo.DERS_KAYIT dk JOIN inserted i ON i.KayitID=dk.KayitID;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_DERS_KAYIT_Tekil ON dbo.DERS_KAYIT INSTEAD OF INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.DERS_KAYIT d ON d.OgrenciID=i.OgrenciID AND d.DersID=i.DersID) OR EXISTS(SELECT 1 FROM inserted a JOIN inserted b ON a.OgrenciID=b.OgrenciID AND a.DersID=b.DersID AND a.KayitID<>b.KayitID)
 BEGIN THROW 51001,'Öğrenci aynı dersi ikinci kez alamaz.',1; END;
 INSERT dbo.DERS_KAYIT(OgrenciID,DersID,KayitTarihi,VizeNotu,FinalNotu,HarfNotu) SELECT OgrenciID,DersID,ISNULL(KayitTarihi,GETDATE()),VizeNotu,FinalNotu,HarfNotu FROM inserted;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_OGRENCI_Sil ON dbo.OGRENCI INSTEAD OF DELETE AS
BEGIN
 SET NOCOUNT ON;
 DECLARE @silen nvarchar(60)=CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici'));
 DELETE dk FROM dbo.DERS_KAYIT dk JOIN deleted x ON x.OgrenciID=dk.OgrenciID;
 INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'OGRENCI',OgrenciID,CONCAT(Ad,' ',Soyad),@silen FROM deleted;
 DELETE o FROM dbo.OGRENCI o JOIN deleted x ON x.OgrenciID=o.OgrenciID;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_DERS_KAYIT_Sil ON dbo.DERS_KAYIT AFTER DELETE AS
BEGIN SET NOCOUNT ON; INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'DERS_KAYIT',KayitID,CONCAT('ÖğrenciID=',OgrenciID,'; DersID=',DersID),CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici')) FROM deleted; END;
GO
CREATE OR ALTER TRIGGER dbo.trg_DERS_Sil ON dbo.DERS AFTER DELETE AS
BEGIN SET NOCOUNT ON; INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'DERS',DersID,DersAdi,CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici')) FROM deleted; END;
GO
CREATE OR ALTER TRIGGER dbo.trg_AKADEMISYEN_Sil ON dbo.AKADEMISYEN AFTER DELETE AS
BEGIN SET NOCOUNT ON; INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'AKADEMISYEN',AkademisyenID,CONCAT(Ad,' ',Soyad),CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici')) FROM deleted; END;
GO
CREATE OR ALTER TRIGGER dbo.trg_FAKULTE_Sil ON dbo.FAKULTE AFTER DELETE AS
BEGIN SET NOCOUNT ON; INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'FAKULTE',FakulteID,FakulteAdi,CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici')) FROM deleted; END;
GO
CREATE OR ALTER TRIGGER dbo.trg_BOLUM_Sil ON dbo.BOLUM AFTER DELETE AS
BEGIN SET NOCOUNT ON; INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'BOLUM',BolumID,BolumAdi,CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici')) FROM deleted; END;
GO
CREATE OR ALTER TRIGGER dbo.trg_DONEM_Sil ON dbo.DONEM AFTER DELETE AS
BEGIN SET NOCOUNT ON; INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'DONEM',DonemID,CONCAT(Yil,'-',Yariyil),CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici')) FROM deleted; END;
GO
CREATE OR ALTER TRIGGER dbo.trg_DERS_PROGRAMI_Sil ON dbo.DERS_PROGRAMI AFTER DELETE AS
BEGIN SET NOCOUNT ON; INSERT dbo.SILINEN_KAYITLAR(TabloAdi,KayitID,Aciklama,SilenKullanici) SELECT 'DERS_PROGRAMI',ProgramID,CONCAT(Derslik,' ',Gun,' ',Saat),CONVERT(nvarchar(60),SESSION_CONTEXT(N'SilenKullanici')) FROM deleted; END;
GO
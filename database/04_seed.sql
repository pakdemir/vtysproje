-- ========================================================
-- 04_seed.sql - Ogrenci Bilgi Sistemi (OBS) Baslangic Verileri
-- ========================================================

USE OBSDB;
GO

-- 1. FAKULTE VERILERI
IF NOT EXISTS (SELECT 1 FROM FAKULTE)
BEGIN
    INSERT INTO FAKULTE (FakulteAdi) VALUES 
    (N'Mühendislik Fakültesi'),
    (N'İktisadi ve İdari Bilimler Fakültesi'),
    (N'Sağlık Bilimleri Fakültesi');
END
GO

-- 2. BOLUM VERILERI
IF NOT EXISTS (SELECT 1 FROM BOLUM)
BEGIN
    DECLARE @MuhendislikID INT = (SELECT TOP 1 FakulteID FROM FAKULTE WHERE FakulteAdi = N'Mühendislik Fakültesi');
    DECLARE @IktisatFakID INT = (SELECT TOP 1 FakulteID FROM FAKULTE WHERE FakulteAdi = N'İktisadi ve İdari Bilimler Fakültesi');
    DECLARE @SaglikFakID INT = (SELECT TOP 1 FakulteID FROM FAKULTE WHERE FakulteAdi = N'Sağlık Bilimleri Fakültesi');

    INSERT INTO BOLUM (FakulteID, BolumAdi) VALUES
    (@MuhendislikID, N'Bilgisayar Mühendisliği'),
    (@MuhendislikID, N'Elektrik-Elektronik Mühendisliği'),
    (@MuhendislikID, N'Yazılım Mühendisliği'),
    (@IktisatFakID, N'İşletme'),
    (@IktisatFakID, N'İktisat'),
    (@SaglikFakID, N'Hemşirelik'),
    (@SaglikFakID, N'Fizyoterapi ve Rehabilitasyon');
END
GO

-- 3. DONEM VERILERI
IF NOT EXISTS (SELECT 1 FROM DONEM)
BEGIN
    INSERT INTO DONEM (Yil, Yariyil, BaslangicTarihi, BitisTarihi) VALUES
    (2025, 1, '2025-09-15', '2026-01-15'),
    (2025, 2, '2026-02-16', '2026-06-19');
END
GO

-- 4. AKADEMISYEN VERILERI
IF NOT EXISTS (SELECT 1 FROM AKADEMISYEN)
BEGIN
    DECLARE @BolumCeng INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Bilgisayar Mühendisliği');
    DECLARE @BolumEee INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Elektrik-Elektronik Mühendisliği');
    DECLARE @BolumSe INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Yazılım Mühendisliği');
    DECLARE @BolumIsletme INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'İşletme');
    DECLARE @BolumIktisat INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'İktisat');
    DECLARE @BolumHemsirelik INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Hemşirelik');
    DECLARE @BolumFtr INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Fizyoterapi ve Rehabilitasyon');

    INSERT INTO AKADEMISYEN (BolumID, Ad, Soyad, Unvan, Email) VALUES
    (@BolumCeng, N'Ahmet', N'Yılmaz', N'Prof. Dr.', N'ahmet.yilmaz@obs.edu.tr'),
    (@BolumCeng, N'Ayşe', N'Demir', N'Doç. Dr.', N'ayse.demir@obs.edu.tr'),
    (@BolumSe, N'Mehmet', N'Kaya', N'Dr. Öğr. Üyesi', N'mehmet.kaya@obs.edu.tr'),
    (@BolumSe, N'Zeynep', N'Çelik', N'Doç. Dr.', N'zeynep.celik@obs.edu.tr'),
    (@BolumEee, N'Mustafa', N'Şahin', N'Prof. Dr.', N'mustafa.sahin@obs.edu.tr'),
    (@BolumEee, N'Fatma', N'Yıldız', N'Dr. Öğr. Üyesi', N'fatma.yildiz@obs.edu.tr'),
    (@BolumIsletme, N'Emre', N'Öztürk', N'Prof. Dr.', N'emre.ozturk@obs.edu.tr'),
    (@BolumIsletme, N'Burak', N'Koç', N'Dr. Öğr. Üyesi', N'burak.koc@obs.edu.tr'),
    (@BolumIktisat, N'Canan', N'Arslan', N'Doç. Dr.', N'canan.arslan@obs.edu.tr'),
    (@BolumIktisat, N'Kemal', N'Güneş', N'Prof. Dr.', N'kemal.gunes@obs.edu.tr'),
    (@BolumHemsirelik, N'Elif', N'Aydın', N'Prof. Dr.', N'elif.aydin@obs.edu.tr'),
    (@BolumFtr, N'Murat', N'Aksoy', N'Doç. Dr.', N'murat.aksoy@obs.edu.tr');
END
GO

-- 5. DERS_PROGRAMI VERILERI
IF NOT EXISTS (SELECT 1 FROM DERS_PROGRAMI)
BEGIN
    DECLARE @Akad1 INT = (SELECT TOP 1 AkademisyenID FROM AKADEMISYEN WHERE Email = N'ahmet.yilmaz@obs.edu.tr');
    DECLARE @Akad2 INT = (SELECT TOP 1 AkademisyenID FROM AKADEMISYEN WHERE Email = N'ayse.demir@obs.edu.tr');
    DECLARE @Akad3 INT = (SELECT TOP 1 AkademisyenID FROM AKADEMISYEN WHERE Email = N'mehmet.kaya@obs.edu.tr');
    DECLARE @Akad5 INT = (SELECT TOP 1 AkademisyenID FROM AKADEMISYEN WHERE Email = N'mustafa.sahin@obs.edu.tr');
    DECLARE @Donem1 INT = (SELECT TOP 1 DonemID FROM DONEM WHERE Yil = 2025 AND Yariyil = 1);
    DECLARE @Donem2 INT = (SELECT TOP 1 DonemID FROM DONEM WHERE Yil = 2025 AND Yariyil = 2);

    INSERT INTO DERS_PROGRAMI (Derslik, AkademisyenID, DonemID, Gun, Saat) VALUES
    (N'AMFİ-1', @Akad1, @Donem1, N'Pazartesi', '09:00:00'),
    (N'LAB-101', @Akad1, @Donem1, N'Çarşamba', '13:00:00'),
    (N'D-201', @Akad2, @Donem1, N'Salı', '10:00:00'),
    (N'LAB-102', @Akad2, @Donem1, N'Perşembe', '14:00:00'),
    (N'D-202', @Akad3, @Donem1, N'Pazartesi', '11:00:00'),
    (N'EE-LAB1', @Akad5, @Donem1, N'Pazartesi', '13:00:00'),
    (N'EE-AMFİ', @Akad5, @Donem1, N'Çarşamba', '09:00:00'),
    (N'AMFİ-2', @Akad1, @Donem2, N'Pazartesi', '14:00:00');
END
GO

-- 6. DERS VERILERI
IF NOT EXISTS (SELECT 1 FROM DERS)
BEGIN
    DECLARE @BCeng INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Bilgisayar Mühendisliği');
    DECLARE @BEee INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Elektrik-Elektronik Mühendisliği');
    DECLARE @BSe INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Yazılım Mühendisliği');
    DECLARE @BIsletme INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'İşletme');
    DECLARE @BIktisat INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'İktisat');
    DECLARE @BHemsirelik INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Hemşirelik');
    DECLARE @BFtr INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Fizyoterapi ve Rehabilitasyon');

    DECLARE @P1 INT = (SELECT TOP 1 ProgramID FROM DERS_PROGRAMI WHERE Derslik = N'AMFİ-1');
    DECLARE @P2 INT = (SELECT TOP 1 ProgramID FROM DERS_PROGRAMI WHERE Derslik = N'LAB-101');
    DECLARE @P3 INT = (SELECT TOP 1 ProgramID FROM DERS_PROGRAMI WHERE Derslik = N'D-201');
    DECLARE @P4 INT = (SELECT TOP 1 ProgramID FROM DERS_PROGRAMI WHERE Derslik = N'LAB-102');
    DECLARE @P5 INT = (SELECT TOP 1 ProgramID FROM DERS_PROGRAMI WHERE Derslik = N'D-202');
    DECLARE @P6 INT = (SELECT TOP 1 ProgramID FROM DERS_PROGRAMI WHERE Derslik = N'EE-LAB1');
    DECLARE @P7 INT = (SELECT TOP 1 ProgramID FROM DERS_PROGRAMI WHERE Derslik = N'EE-AMFİ');

    INSERT INTO DERS (BolumID, DersKodu, DersAdi, AKTS, Kredi, ProgramID) VALUES
    (@BCeng, N'BM101', N'Bilgisayar Mühendisliğine Giriş', 5, 3, @P1),
    (@BCeng, N'BM103', N'Programlama Temelleri (C#)', 6, 4, @P2),
    (@BCeng, N'BM201', N'Veri Yapıları ve Algoritmalar', 6, 4, @P3),
    (@BCeng, N'BM202', N'Veri Tabanı Yönetim Sistemleri', 6, 4, @P4),
    (@BSe, N'YM101', N'Yazılım Mühendisliğine Giriş', 5, 3, @P5),
    (@BSe, N'YM201', N'Nesne Yönelimli Analiz ve Tasarım', 6, 4, NULL),
    (@BSe, N'YM301', N'Yazılım Kalite ve Testi', 5, 3, NULL),
    (@BEee, N'EE101', N'Devre Analizi I', 6, 4, @P6),
    (@BEee, N'EE102', N'Elektromanyetik Alanlar', 5, 3, @P7),
    (@BEee, N'EE201', N'Elektronik Devreler', 6, 4, NULL),
    (@BEee, N'EE202', N'Sinyaller ve Sistemler', 5, 3, NULL),
    (@BIsletme, N'ISL101', N'İşletme Bilimine Giriş', 5, 3, NULL),
    (@BIsletme, N'ISL103', N'Finansal Muhasebe', 6, 4, NULL),
    (@BIsletme, N'ISL201', N'Pazarlama Yönetimi', 5, 3, NULL),
    (@BIktisat, N'IKT101', N'Mikro İktisat', 6, 4, NULL),
    (@BIktisat, N'IKT102', N'Makro İktisat', 6, 4, NULL),
    (@BIktisat, N'IKT201', N'Ekonometriye Giriş', 6, 3, NULL),
    (@BHemsirelik, N'HEM101', N'Hemşirelik Esasları', 8, 5, NULL),
    (@BHemsirelik, N'HEM103', N'Anatomi', 6, 4, NULL),
    (@BFtr, N'FTR101', N'Fizyoterapiye Giriş', 5, 3, NULL),
    (@BFtr, N'FTR103', N'Kinezyoloji', 6, 4, NULL),
    (@BCeng, N'MAT101', N'Matematik I', 6, 4, NULL);
END
GO

-- 7. OGRENCI VERILERI
IF NOT EXISTS (SELECT 1 FROM OGRENCI)
BEGIN
    DECLARE @BCeng INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Bilgisayar Mühendisliği');
    DECLARE @BEee INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Elektrik-Elektronik Mühendisliği');
    DECLARE @BSe INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Yazılım Mühendisliği');
    DECLARE @BIsletme INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'İşletme');
    DECLARE @BIktisat INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'İktisat');
    DECLARE @BHemsirelik INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Hemşirelik');
    DECLARE @BFtr INT = (SELECT TOP 1 BolumID FROM BOLUM WHERE BolumAdi = N'Fizyoterapi ve Rehabilitasyon');

    INSERT INTO OGRENCI (OgrenciNo, BolumID, Ad, Soyad, Email, Telefon) VALUES
    (N'2025001', @BCeng, N'Ahmet', N'Korkmaz', N'ahmet.korkmaz@ogrenci.edu.tr', N'05321000001'),
    (N'2025002', @BCeng, N'Ayşe', N'Demirtaş', N'ayse.demirtas@ogrenci.edu.tr', N'05321000002'),
    (N'2025003', @BCeng, N'Mehmet', N'Öztürk', N'mehmet.ozturk@ogrenci.edu.tr', N'05321000003'),
    (N'2025004', @BCeng, N'Fatma', N'Çelik', N'fatma.celik@ogrenci.edu.tr', N'05321000004'),
    (N'2025005', @BCeng, N'Mustafa', N'Aydın', N'mustafa.aydin@ogrenci.edu.tr', N'05321000005'),
    (N'2025006', @BCeng, N'Zeynep', N'Koç', N'zeynep.koc@ogrenci.edu.tr', N'05321000006'),
    (N'2025007', @BCeng, N'Emre', N'Arslan', N'emre.arslan@ogrenci.edu.tr', N'05321000007'),
    (N'2025008', @BCeng, N'Elif', N'Güneş', N'elif.gunes@ogrenci.edu.tr', N'05321000008'),
    (N'2025009', @BCeng, N'Burak', N'Yıldız', N'burak.yildiz@ogrenci.edu.tr', N'05321000009'),
    (N'2025010', @BSe, N'Ali', N'Eren', N'ali.eren@ogrenci.edu.tr', N'05321000010'),
    (N'2025011', @BSe, N'Selin', N'Kurt', N'selin.kurt@ogrenci.edu.tr', N'05321000011'),
    (N'2025012', @BSe, N'Can', N'Aksoy', N'can.aksoy@ogrenci.edu.tr', N'05321000012'),
    (N'2025013', @BSe, N'Gamze', N'Tekin', N'gamze.tekin@ogrenci.edu.tr', N'05321000013'),
    (N'2025014', @BSe, N'Oğuz', N'Güler', N'oguz.guler@ogrenci.edu.tr', N'05321000014'),
    (N'2025015', @BSe, N'Büşra', N'Şen', N'busra.sen@ogrenci.edu.tr', N'05321000015'),
    (N'2025016', @BEee, N'Kadir', N'Yalçın', N'kadir.yalcin@ogrenci.edu.tr', N'05321000016'),
    (N'2025017', @BEee, N'Merve', N'Bulut', N'merve.bulut@ogrenci.edu.tr', N'05321000017'),
    (N'2025018', @BEee, N'Uğur', N'Keskin', N'ugur.keskin@ogrenci.edu.tr', N'05321000018'),
    (N'2025019', @BEee, N'Seda', N'Taş', N'seda.tas@ogrenci.edu.tr', N'05321000019'),
    (N'2025020', @BEee, N'Tolga', N'Kara', N'tolga.kara@ogrenci.edu.tr', N'05321000020'),
    (N'2025021', @BEee, N'Derya', N'Acar', N'derya.acar@ogrenci.edu.tr', N'05321000021'),
    (N'2025022', @BIsletme, N'Serkan', N'Öz', N'serkan.oz@ogrenci.edu.tr', N'05321000022'),
    (N'2025023', @BIsletme, N'Pınar', N'Duman', N'pinar.duman@ogrenci.edu.tr', N'05321000023'),
    (N'2025024', @BIsletme, N'Gökhan', N'Kılıç', N'gokhan.kilic@ogrenci.edu.tr', N'05321000024'),
    (N'2025025', @BIsletme, N'Ece', N'Erdoğan', N'ece.erdogan@ogrenci.edu.tr', N'05321000025'),
    (N'2025026', @BIsletme, N'Onur', N'Gül', N'onur.gul@ogrenci.edu.tr', N'05321000026'),
    (N'2025027', @BIktisat, N'Tuğba', N'Polat', N'tugba.polat@ogrenci.edu.tr', N'05321000027'),
    (N'2025028', @BIktisat, N'Kerem', N'Vural', N'kerem.vural@ogrenci.edu.tr', N'05321000028'),
    (N'2025029', @BIktisat, N'Hande', N'Toprak', N'hande.toprak@ogrenci.edu.tr', N'05321000029'),
    (N'2025030', @BIktisat, N'Barış', N'Turan', N'baris.turan@ogrenci.edu.tr', N'05321000030'),
    (N'2025031', @BHemsirelik, N'İrem', N'Kaya', N'irem.kaya@ogrenci.edu.tr', N'05321000031'),
    (N'2025032', @BHemsirelik, N'Volkan', N'Demir', N'volkan.demir@ogrenci.edu.tr', N'05321000032'),
    (N'2025033', @BHemsirelik, N'Deniz', N'Şahin', N'deniz.sahin@ogrenci.edu.tr', N'05321000033'),
    (N'2025034', @BHemsirelik, N'Ceren', N'Öztürk', N'ceren.ozturk@ogrenci.edu.tr', N'05321000034'),
    (N'2025035', @BFtr, N'Berna', N'Tan', N'berna.tan@ogrenci.edu.tr', N'05321000035'),
    (N'2025036', @BFtr, N'Kaan', N'Uçar', N'kaan.ucar@ogrenci.edu.tr', N'05321000036'),
    (N'2025037', @BFtr, N'Damla', N'Sönmez', N'damla.sonmez@ogrenci.edu.tr', N'05321000037'),
    (N'2025038', @BFtr, N'Sinan', N'Koçyiğit', N'sinan.kocyigit@ogrenci.edu.tr', N'05321000038'),
    (N'2025039', @BCeng, N'Ezgi', N'Çetin', N'ezgi.cetin@ogrenci.edu.tr', N'05321000039'),
    (N'2025040', @BSe, N'Cem', N'Doğan', N'cem.dogan@ogrenci.edu.tr', N'05321000040');
END
GO

-- 8. DERS_KAYIT VE NOT VERILERI
IF NOT EXISTS (SELECT 1 FROM DERS_KAYIT)
BEGIN
    DECLARE @D1 INT = (SELECT TOP 1 DersID FROM DERS WHERE DersKodu = N'BM101');
    DECLARE @D2 INT = (SELECT TOP 1 DersID FROM DERS WHERE DersKodu = N'BM103');
    DECLARE @D3 INT = (SELECT TOP 1 DersID FROM DERS WHERE DersKodu = N'BM201');
    DECLARE @D4 INT = (SELECT TOP 1 DersID FROM DERS WHERE DersKodu = N'BM202');

    DECLARE @O1 INT = (SELECT TOP 1 OgrenciID FROM OGRENCI WHERE OgrenciNo = N'2025001');
    DECLARE @O2 INT = (SELECT TOP 1 OgrenciID FROM OGRENCI WHERE OgrenciNo = N'2025002');
    DECLARE @O3 INT = (SELECT TOP 1 OgrenciID FROM OGRENCI WHERE OgrenciNo = N'2025003');

    INSERT INTO DERS_KAYIT (OgrenciID, DersID, VizeNotu, FinalNotu) VALUES
    (@O1, @D1, 88.00, 92.00),
    (@O1, @D2, 75.00, 85.00),
    (@O1, @D3, 65.00, 70.00),
    (@O1, @D4, 90.00, 95.00),
    (@O2, @D1, 80.00, 85.00),
    (@O2, @D2, 70.00, 75.00),
    (@O3, @D1, 60.00, 50.00);
END
GO

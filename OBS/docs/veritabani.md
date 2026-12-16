# OBSDB şeması ve veritabanı nesneleri

`01_schema.sql` OBSDB veritabanını, 10 tabloyu, PK/FK, UNIQUE, CHECK ve DEFAULT kısıtlarını ve nonclustered indeksleri oluşturur. Fakülte-bölüm ilişkisi 1-N; bölüm-öğrenci, bölüm-akademisyen ve bölüm-ders ilişkileri 1-N; öğrenci-ders ilişkisi `DERS_KAYIT` üzerinden N-N'dir. ER tanımına uygun olarak `DERS.ProgramID`, `DERS_PROGRAMI.ProgramID` değerine FK verir ve nullable tanımlıdır.

## Triggerlar (`02_triggers.sql`)

- `trg_DERS_KAYIT_NotHesapla`: INSERT/UPDATE sonrası vize %40 ve final %60 ağırlıkla harf notu hesaplar.
- `trg_DERS_KAYIT_Tekil`: aynı öğrenci-ders eşleşmesinin tekrar eklenmesini engeller.
- `trg_OGRENCI_Sil`: öğrenciyi ve bağlı ders kayıtlarını silme günlüğüne alır, sonra öğrenciyi siler.
- `trg_DERS_KAYIT_Sil`, `trg_DERS_Sil`, `trg_AKADEMISYEN_Sil`, `trg_FAKULTE_Sil`, `trg_BOLUM_Sil`, `trg_DONEM_Sil`, `trg_DERS_PROGRAMI_Sil`: silinen satırları `SILINEN_KAYITLAR` tablosuna yazar.

Silme prosedürü `SilenKullanici` bilgisini SQL Server `SESSION_CONTEXT` üzerinden trigger'lara aktarır.

## Stored procedure'ler (`03_procedures.sql`)

- `sp_OgrenciAraAd`, `sp_OgrenciAraSoyad`, `sp_OgrenciAraAdSoyad`: NULL/boş giriş destekli LIKE araması.
- `sp_DersKayitRapor`: dönem ve bölüm filtreli ders kayıtları.
- `sp_NotOrtalamasi`: öğrenci GANO ve ders adedi.
- `sp_SilmeIslemi`: izinli tablo adlarıyla parametrik silme ve kullanıcı bilgisini context'e aktarma.

## Seed hesapları

`04_seed.sql` tekrar çalıştırılabilir örnek fakülte, bölüm, akademisyen, dönem, program, ders, öğrenci ve ders kayıtlarını ekler. Backend açılışında admin ve örnek kullanıcı BCrypt ile eklenir veya parolası doğrulanıp gerekli durumda güncellenir. Giriş bilgileri: `admin / Admin123!` ve `kullanici / Admin123!`.
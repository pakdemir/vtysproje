using OBS.Api.Models;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace OBS.Api.Services;

public interface IPdfReportService
{
    byte[] GenerateOgrenciAramaPdf(List<OgrenciAramaSonuc> data, string filtreAciklama);
    byte[] GenerateTranskriptPdf(TranskriptRaporu transkript);
    byte[] GenerateBolumIstatistikPdf(List<BolumIstatistikRaporu> data);
    byte[] GenerateDersBasariPdf(List<DersBasariRaporu> data);
    byte[] GenerateAkademisyenProgramPdf(List<AkademisyenProgramRaporu> data, string donemAdi);
}

public class PdfReportService : IPdfReportService
{
    public PdfReportService()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public byte[] GenerateOgrenciAramaPdf(List<OgrenciAramaSonuc> data, string filtreAciklama)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(20);
                page.DefaultTextStyle(x => x.FontFamily("Arial").FontSize(10));

                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Text("ÖĞRENCİ BİLGİ SİSTEMİ (OBS)").Bold().FontSize(16).FontColor(Colors.Blue.Darken2);
                        row.RelativeItem().AlignRight().Text($"Rapor Tarihi: {DateTime.Now:dd.MM.yyyy HH:mm}").FontSize(9);
                    });
                    col.Item().Text($"Öğrenci Arama ve Listeleme Raporu ({filtreAciklama})").FontSize(12).SemiBold().FontColor(Colors.Grey.Darken2);
                    col.Item().PaddingTop(5).LineHorizontal(1).LineColor(Colors.Grey.Lighten1);
                });

                page.Content().PaddingTop(10).Table(table =>
                {
                    table.ColumnsDefinition(cols =>
                    {
                        cols.ConstantColumn(30);  // No
                        cols.ConstantColumn(80);  // Öğrenci No
                        cols.RelativeColumn(2);   // Ad Soyad
                        cols.RelativeColumn(2);   // Bölüm
                        cols.RelativeColumn(2);   // Fakülte
                        cols.RelativeColumn(2);   // E-posta
                        cols.ConstantColumn(80);  // Telefon
                        cols.ConstantColumn(70);  // Kayıt Tarihi
                    });

                    // Başlık satırı
                    table.Header(header =>
                    {
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("#").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Öğrenci No").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Adı Soyadı").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Bölüm").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Fakülte").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("E-posta").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Telefon").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Kayıt Tarihi").Bold();
                    });

                    // Veri satırları
                    int index = 1;
                    foreach (var item in data)
                    {
                        var bg = (index % 2 == 0) ? Colors.Grey.Lighten4 : Colors.White;
                        table.Cell().Background(bg).Padding(4).Text(index.ToString());
                        table.Cell().Background(bg).Padding(4).Text(item.OgrenciNo);
                        table.Cell().Background(bg).Padding(4).Text($"{item.Ad} {item.Soyad}").SemiBold();
                        table.Cell().Background(bg).Padding(4).Text(item.BolumAdi);
                        table.Cell().Background(bg).Padding(4).Text(item.FakulteAdi);
                        table.Cell().Background(bg).Padding(4).Text(item.Email);
                        table.Cell().Background(bg).Padding(4).Text(item.Telefon);
                        table.Cell().Background(bg).Padding(4).Text(item.KayitTarihi.ToString("dd.MM.yyyy"));
                        index++;
                    }
                });

                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text($"Toplam Kayıt: {data.Count}").FontSize(9).Italic();
                    row.RelativeItem().AlignRight().Text(x =>
                    {
                        x.Span("Sayfa ");
                        x.CurrentPageNumber();
                        x.Span(" / ");
                        x.TotalPages();
                    });
                });
            });
        });

        return document.GeneratePdf();
    }

    public byte[] GenerateTranskriptPdf(TranskriptRaporu transkript)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(25);
                page.DefaultTextStyle(x => x.FontFamily("Arial").FontSize(10));

                page.Header().Column(col =>
                {
                    col.Item().AlignCenter().Text("T.C. ÜNİVERSİTESİ").Bold().FontSize(15);
                    col.Item().AlignCenter().Text("ÖĞRENCİ BİLGİ SİSTEMİ - RESMİ NOT DÖKÜMÜ (TRANSKRİPT)").Bold().FontSize(12).FontColor(Colors.Blue.Darken2);
                    col.Item().PaddingTop(5).LineHorizontal(1.5f).LineColor(Colors.Blue.Darken2);
                });

                page.Content().PaddingTop(10).Column(col =>
                {
                    // Öğrenci Bilgi Tablosu
                    col.Item().Border(1).BorderColor(Colors.Grey.Lighten1).Padding(8).Row(row =>
                    {
                        row.RelativeItem().Column(c =>
                        {
                            c.Item().Text($"Öğrenci No: {transkript.Ozet.OgrenciNo}").Bold();
                            c.Item().Text($"Adı Soyadı: {transkript.Ozet.OgrenciAdSoyad}").Bold();
                            c.Item().Text($"Kayıt Tarihi: {transkript.Ozet.KayitTarihi:dd.MM.yyyy}");
                        });
                        row.RelativeItem().Column(c =>
                        {
                            c.Item().Text($"Fakülte: {transkript.Ozet.FakulteAdi}");
                            c.Item().Text($"Bölüm: {transkript.Ozet.BolumAdi}");
                            c.Item().Text($"E-posta: {transkript.Ozet.Email}");
                        });
                    });

                    col.Item().PaddingTop(15).Text("ALINAN DERSLER").Bold().FontSize(11).FontColor(Colors.Blue.Darken3);

                    // Dersler tablosu
                    col.Item().PaddingTop(5).Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(25);  // #
                            cols.ConstantColumn(65);  // Ders Kodu
                            cols.RelativeColumn(3);   // Ders Adı
                            cols.ConstantColumn(40);  // Kredi
                            cols.ConstantColumn(40);  // AKTS
                            cols.ConstantColumn(45);  // Vize
                            cols.ConstantColumn(45);  // Final
                            cols.ConstantColumn(45);  // Harf
                            cols.ConstantColumn(45);  // Katsayı
                            cols.ConstantColumn(50);  // Durum
                        });

                        table.Header(header =>
                        {
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("#").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Kod").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Ders Adı").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Kredi").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("AKTS").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Vize").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Final").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Harf").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Kat.").Bold();
                            header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Durum").Bold();
                        });

                        int i = 1;
                        foreach (var ders in transkript.Dersler)
                        {
                            var bg = (i % 2 == 0) ? Colors.Grey.Lighten4 : Colors.White;
                            table.Cell().Background(bg).Padding(3).Text(i.ToString());
                            table.Cell().Background(bg).Padding(3).Text(ders.DersKodu).Bold();
                            table.Cell().Background(bg).Padding(3).Text(ders.DersAdi);
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(ders.Kredi.ToString());
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(ders.AKTS.ToString());
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(ders.VizeNotu?.ToString("F1") ?? "-");
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(ders.FinalNotu?.ToString("F1") ?? "-");
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(ders.HarfNotu ?? "-").Bold();
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(ders.Katsayi?.ToString("F1") ?? "-");
                            
                            var statusColor = ders.Durum == "Geçti" ? Colors.Green.Darken2 : (ders.Durum == "Kaldı" ? Colors.Red.Darken2 : Colors.Grey.Darken1);
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(ders.Durum).FontColor(statusColor).Bold();
                            i++;
                        }
                    });

                    // Özet İstatistik ve GANO Kutusu
                    col.Item().PaddingTop(15).Border(1.5f).BorderColor(Colors.Blue.Darken2).Background(Colors.Blue.Lighten5).Padding(10).Row(row =>
                    {
                        row.RelativeItem().Column(c =>
                        {
                            c.Item().Text($"Toplam Alınan Ders: {transkript.Ozet.ToplamDersSayisi}").SemiBold();
                            c.Item().Text($"Alınan Toplam Kredi / AKTS: {transkript.Ozet.ToplamKredi} / {transkript.Ozet.ToplamAKTS}");
                            c.Item().Text($"Tamamlanan Kredi / AKTS: {transkript.Ozet.TamamlananKredi} / {transkript.Ozet.TamamlananAKTS}");
                        });

                        row.RelativeItem().AlignRight().Column(c =>
                        {
                            c.Item().Text("GENEL AKADEMİK NOT ORTALAMASI (GANO)").FontSize(9).Bold().FontColor(Colors.Blue.Darken3);
                            c.Item().Text(transkript.Ozet.GANO.ToString("F2")).FontSize(26).Bold().FontColor(Colors.Blue.Darken3);
                        });
                    });
                });

                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text($"Belge Üretim: {DateTime.Now:dd.MM.yyyy HH:mm:ss}").FontSize(8).Italic();
                    row.RelativeItem().AlignRight().Text("Bu belge sistem tarafından otomatik üretilmiştir.").FontSize(8).Italic();
                });
            });
        });

        return document.GeneratePdf();
    }

    public byte[] GenerateBolumIstatistikPdf(List<BolumIstatistikRaporu> data)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(25);
                page.DefaultTextStyle(x => x.FontFamily("Arial").FontSize(10));

                page.Header().Column(col =>
                {
                    col.Item().Text("ÖĞRENCİ BİLGİ SİSTEMİ (OBS)").Bold().FontSize(16).FontColor(Colors.Blue.Darken2);
                    col.Item().Text("Bölüm Bazlı Öğrenci, Ders ve Akademisyen Sayıları İstatistik Raporu").FontSize(12).SemiBold().FontColor(Colors.Grey.Darken2);
                    col.Item().PaddingTop(5).LineHorizontal(1).LineColor(Colors.Grey.Lighten1);
                });

                page.Content().PaddingTop(10).Table(table =>
                {
                    table.ColumnsDefinition(cols =>
                    {
                        cols.ConstantColumn(25);  // #
                        cols.RelativeColumn(3);   // Fakülte
                        cols.RelativeColumn(3);   // Bölüm
                        cols.ConstantColumn(55);  // Öğrenci
                        cols.ConstantColumn(45);  // Ders
                        cols.ConstantColumn(70);  // Akademisyen
                        cols.ConstantColumn(55);  // Kayıt
                        cols.ConstantColumn(60);  // Ortalama
                    });

                    table.Header(header =>
                    {
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("#").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Fakülte").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).Text("Bölüm").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).AlignCenter().Text("Öğrenci").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).AlignCenter().Text("Ders").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).AlignCenter().Text("Akademisyen").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).AlignCenter().Text("Kayıt").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(4).AlignCenter().Text("Ort.").Bold();
                    });

                    int i = 1;
                    foreach (var item in data)
                    {
                        var bg = (i % 2 == 0) ? Colors.Grey.Lighten4 : Colors.White;
                        table.Cell().Background(bg).Padding(4).Text(i.ToString());
                        table.Cell().Background(bg).Padding(4).Text(item.FakulteAdi);
                        table.Cell().Background(bg).Padding(4).Text(item.BolumAdi).SemiBold();
                        table.Cell().Background(bg).Padding(4).AlignCenter().Text(item.ToplamOgrenciSayisi.ToString());
                        table.Cell().Background(bg).Padding(4).AlignCenter().Text(item.ToplamDersSayisi.ToString());
                        table.Cell().Background(bg).Padding(4).AlignCenter().Text(item.ToplamAkademisyenSayisi.ToString());
                        table.Cell().Background(bg).Padding(4).AlignCenter().Text(item.ToplamKayitSayisi.ToString());
                        table.Cell().Background(bg).Padding(4).AlignCenter().Text(item.BolumOrtalamasi?.ToString("F2") ?? "-").Bold();
                        i++;
                    }

                    // Genel Toplam Satırı
                    var validOrts = data.Where(x => x.BolumOrtalamasi.HasValue).Select(x => x.BolumOrtalamasi!.Value).ToList();
                    var avgOrt = validOrts.Count > 0 ? validOrts.Average().ToString("F2") : "-";

                    table.Cell().ColumnSpan(3).Background(Colors.Blue.Lighten3).Padding(4).Text("GENEL TOPLAM / ORT.").Bold();
                    table.Cell().Background(Colors.Blue.Lighten3).Padding(4).AlignCenter().Text(data.Sum(x => x.ToplamOgrenciSayisi).ToString()).Bold();
                    table.Cell().Background(Colors.Blue.Lighten3).Padding(4).AlignCenter().Text(data.Sum(x => x.ToplamDersSayisi).ToString()).Bold();
                    table.Cell().Background(Colors.Blue.Lighten3).Padding(4).AlignCenter().Text(data.Sum(x => x.ToplamAkademisyenSayisi).ToString()).Bold();
                    table.Cell().Background(Colors.Blue.Lighten3).Padding(4).AlignCenter().Text(data.Sum(x => x.ToplamKayitSayisi).ToString()).Bold();
                    table.Cell().Background(Colors.Blue.Lighten3).Padding(4).AlignCenter().Text(avgOrt).Bold();
                });

                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text($"Rapor Tarihi: {DateTime.Now:dd.MM.yyyy HH:mm}").FontSize(9);
                    row.RelativeItem().AlignRight().Text(x =>
                    {
                        x.Span("Sayfa ");
                        x.CurrentPageNumber();
                        x.Span(" / ");
                        x.TotalPages();
                    });
                });
            });
        });

        return document.GeneratePdf();
    }

    public byte[] GenerateDersBasariPdf(List<DersBasariRaporu> data)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(20);
                page.DefaultTextStyle(x => x.FontFamily("Arial").FontSize(9.5f));

                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Text("ÖĞRENCİ BİLGİ SİSTEMİ (OBS)").Bold().FontSize(15).FontColor(Colors.Blue.Darken2);
                        row.RelativeItem().AlignRight().Text($"Rapor Tarihi: {DateTime.Now:dd.MM.yyyy HH:mm}").FontSize(9);
                    });
                    col.Item().Text("Ders Bazlı Başarı Analizi ve Not İstatistikleri Raporu").FontSize(11).SemiBold().FontColor(Colors.Grey.Darken2);
                    col.Item().PaddingTop(4).LineHorizontal(1).LineColor(Colors.Grey.Lighten1);
                });

                page.Content().PaddingTop(8).Table(table =>
                {
                    table.ColumnsDefinition(cols =>
                    {
                        cols.ConstantColumn(22);  // #
                        cols.ConstantColumn(55);  // Kod
                        cols.RelativeColumn(3);   // Ders Adı
                        cols.RelativeColumn(2);   // Akademisyen
                        cols.RelativeColumn(2);   // Bölüm
                        cols.ConstantColumn(40);  // Kayıt
                        cols.ConstantColumn(40);  // Vize Ort
                        cols.ConstantColumn(40);  // Final Ort
                        cols.ConstantColumn(42);  // Gen. Ort
                        cols.ConstantColumn(38);  // Geçen
                        cols.ConstantColumn(38);  // Kalan
                        cols.ConstantColumn(52);  // Başarı %
                    });

                    table.Header(header =>
                    {
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("#").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Kod").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Ders Adı").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Öğretim Elemanı").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Bölüm").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).AlignCenter().Text("Kayıt").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).AlignCenter().Text("Vize").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).AlignCenter().Text("Final").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).AlignCenter().Text("Genel").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).AlignCenter().Text("Geçen").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).AlignCenter().Text("Kalan").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).AlignCenter().Text("Başarı %").Bold();
                    });

                    int i = 1;
                    foreach (var item in data)
                    {
                        var bg = (i % 2 == 0) ? Colors.Grey.Lighten4 : Colors.White;
                        table.Cell().Background(bg).Padding(3).Text(i.ToString());
                        table.Cell().Background(bg).Padding(3).Text(item.DersKodu).Bold();
                        table.Cell().Background(bg).Padding(3).Text(item.DersAdi);
                        table.Cell().Background(bg).Padding(3).Text(item.AkademisyenAdi ?? "Atanmadı");
                        table.Cell().Background(bg).Padding(3).Text(item.BolumAdi);
                        table.Cell().Background(bg).Padding(3).AlignCenter().Text(item.KayitliOgrenciSayisi.ToString());
                        table.Cell().Background(bg).Padding(3).AlignCenter().Text(item.VizeOrtalamasi?.ToString("F1") ?? "-");
                        table.Cell().Background(bg).Padding(3).AlignCenter().Text(item.FinalOrtalamasi?.ToString("F1") ?? "-");
                        table.Cell().Background(bg).Padding(3).AlignCenter().Text(item.GenelOrtalama?.ToString("F1") ?? "-").Bold();
                        table.Cell().Background(bg).Padding(3).AlignCenter().Text(item.GecenOgrenciSayisi.ToString()).FontColor(Colors.Green.Darken2);
                        table.Cell().Background(bg).Padding(3).AlignCenter().Text(item.KalanOgrenciSayisi.ToString()).FontColor(Colors.Red.Darken2);
                        
                        var rateColor = item.BasariYuzdesi >= 70 ? Colors.Green.Darken2 : (item.BasariYuzdesi >= 50 ? Colors.Orange.Darken2 : Colors.Red.Darken2);
                        table.Cell().Background(bg).Padding(3).AlignCenter().Text($"%{item.BasariYuzdesi:F1}").FontColor(rateColor).Bold();
                        i++;
                    }
                });

                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text($"Toplam Listelenen Ders: {data.Count}").FontSize(8).Italic();
                    row.RelativeItem().AlignRight().Text(x =>
                    {
                        x.Span("Sayfa ");
                        x.CurrentPageNumber();
                        x.Span(" / ");
                        x.TotalPages();
                    });
                });
            });
        });

        return document.GeneratePdf();
    }

    public byte[] GenerateAkademisyenProgramPdf(List<AkademisyenProgramRaporu> data, string donemAdi)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(20);
                page.DefaultTextStyle(x => x.FontFamily("Arial").FontSize(9.5f));

                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Text("ÖĞRENCİ BİLGİ SİSTEMİ (OBS)").Bold().FontSize(15).FontColor(Colors.Blue.Darken2);
                        row.RelativeItem().AlignRight().Text($"Rapor Tarihi: {DateTime.Now:dd.MM.yyyy HH:mm}").FontSize(9);
                    });
                    col.Item().Text($"Akademisyen Haftalık Ders Programı Raporu ({donemAdi})").FontSize(11).SemiBold().FontColor(Colors.Grey.Darken2);
                    col.Item().PaddingTop(4).LineHorizontal(1).LineColor(Colors.Grey.Lighten1);
                });

                page.Content().PaddingTop(8).Table(table =>
                {
                    table.ColumnsDefinition(cols =>
                    {
                        cols.ConstantColumn(25);  // #
                        cols.RelativeColumn(3);   // Akademisyen
                        cols.RelativeColumn(2);   // Bölüm
                        cols.ConstantColumn(60);  // Ders Kodu
                        cols.RelativeColumn(3);   // Ders Adı
                        cols.ConstantColumn(70);  // Derslik
                        cols.ConstantColumn(65);  // Gün
                        cols.ConstantColumn(75);  // Saat
                        cols.ConstantColumn(75);  // Dönem
                    });

                    table.Header(header =>
                    {
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("#").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Akademisyen").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Bölüm").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Kod").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Ders Adı").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Derslik").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Gün").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Saat").Bold();
                        header.Cell().Background(Colors.Blue.Lighten4).Padding(3).Text("Dönem").Bold();
                    });

                    int i = 1;
                    foreach (var item in data)
                    {
                        var bg = (i % 2 == 0) ? Colors.Grey.Lighten4 : Colors.White;
                        table.Cell().Background(bg).Padding(3).Text(i.ToString());
                        table.Cell().Background(bg).Padding(3).Text(item.AkademisyenAdSoyad).SemiBold();
                        table.Cell().Background(bg).Padding(3).Text(item.BolumAdi);
                        table.Cell().Background(bg).Padding(3).Text(item.DersKodu ?? "-");
                        table.Cell().Background(bg).Padding(3).Text(item.DersAdi ?? "-");
                        table.Cell().Background(bg).Padding(3).Text(item.Derslik);
                        table.Cell().Background(bg).Padding(3).Text(item.Gun);
                        table.Cell().Background(bg).Padding(3).Text(item.Saat?.ToString() ?? "-");
                        table.Cell().Background(bg).Padding(3).Text(item.DonemAdi);
                        i++;
                    }
                });

                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text($"Toplam Program Kaydı: {data.Count}").FontSize(8).Italic();
                    row.RelativeItem().AlignRight().Text(x =>
                    {
                        x.Span("Sayfa ");
                        x.CurrentPageNumber();
                        x.Span(" / ");
                        x.TotalPages();
                    });
                });
            });
        });

        return document.GeneratePdf();
    }
}

using ClosedXML.Excel;
using OBS.Api.Models;

namespace OBS.Api.Services;

public interface IExcelReportService
{
    byte[] GenerateOgrenciAramaExcel(List<OgrenciAramaSonuc> data);
    byte[] GenerateTranskriptExcel(TranskriptRaporu transkript);
    byte[] GenerateBolumIstatistikExcel(List<BolumIstatistikRaporu> data);
    byte[] GenerateDersBasariExcel(List<DersBasariRaporu> data);
    byte[] GenerateAkademisyenProgramExcel(List<AkademisyenProgramRaporu> data);
    byte[] GenerateOgrenciListExcel(List<Ogrenci> data);
    byte[] GenerateDersKayitListExcel(List<DersKayit> data);
}

public class ExcelReportService : IExcelReportService
{
    public byte[] GenerateOgrenciAramaExcel(List<OgrenciAramaSonuc> data)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Ogrenci_Arama_Raporu");

        // Başlık
        ws.Cell(1, 1).Value = "ÖĞRENCİ BİLGİ SİSTEMİ - ÖĞRENCİ ARAMA RAPORU";
        ws.Range(1, 1, 1, 8).Merge().Style.Font.SetBold().Font.SetFontSize(14).Font.SetFontColor(XLColor.DarkBlue);

        // Kolon başlıkları
        string[] headers = { "#", "Öğrenci No", "Adı", "Soyadı", "Bölüm", "Fakülte", "E-posta", "Telefon", "Kayıt Tarihi" };
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(3, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#E2E8F0");
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        }

        int row = 4;
        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = item.OgrenciNo;
            ws.Cell(row, 3).Value = item.Ad;
            ws.Cell(row, 4).Value = item.Soyad;
            ws.Cell(row, 5).Value = item.BolumAdi;
            ws.Cell(row, 6).Value = item.FakulteAdi;
            ws.Cell(row, 7).Value = item.Email;
            ws.Cell(row, 8).Value = item.Telefon;
            ws.Cell(row, 9).Value = item.KayitTarihi.ToString("yyyy-MM-dd");

            for (int c = 1; c <= 9; c++)
            {
                ws.Cell(row, c).Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            }
            row++;
        }

        ws.Columns().AdjustToContents();
        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public byte[] GenerateTranskriptExcel(TranskriptRaporu transkript)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Transkript");

        // Başlık
        ws.Cell(1, 1).Value = "ÖĞRENCİ BİLGİ SİSTEMİ - RESMİ TRANSKRİPT";
        ws.Range(1, 1, 1, 9).Merge().Style.Font.SetBold().Font.SetFontSize(14).Font.SetFontColor(XLColor.DarkBlue);

        // Öğrenci Bilgileri
        ws.Cell(3, 1).Value = "Öğrenci No:";
        ws.Cell(3, 2).Value = transkript.Ozet.OgrenciNo;
        ws.Cell(3, 4).Value = "Fakülte:";
        ws.Cell(3, 5).Value = transkript.Ozet.FakulteAdi;

        ws.Cell(4, 1).Value = "Adı Soyadı:";
        ws.Cell(4, 2).Value = transkript.Ozet.OgrenciAdSoyad;
        ws.Cell(4, 4).Value = "Bölüm:";
        ws.Cell(4, 5).Value = transkript.Ozet.BolumAdi;

        ws.Cell(5, 1).Value = "GANO:";
        ws.Cell(5, 2).Value = (double)transkript.Ozet.GANO;
        ws.Cell(5, 2).Style.Font.SetBold().Font.SetFontSize(12).Font.SetFontColor(XLColor.DarkGreen);
        ws.Cell(5, 4).Value = "Toplam AKTS / Kredi:";
        ws.Cell(5, 5).Value = $"{transkript.Ozet.ToplamAKTS} / {transkript.Ozet.ToplamKredi}";

        string[] headers = { "#", "Ders Kodu", "Ders Adı", "Kredi", "AKTS", "Vize", "Final", "Harf Notu", "Katsayı", "Durum" };
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(7, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#E2E8F0");
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        }

        int row = 8;
        for (int i = 0; i < transkript.Dersler.Count; i++)
        {
            var d = transkript.Dersler[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = d.DersKodu;
            ws.Cell(row, 3).Value = d.DersAdi;
            ws.Cell(row, 4).Value = d.Kredi;
            ws.Cell(row, 5).Value = d.AKTS;
            ws.Cell(row, 6).Value = d.VizeNotu.HasValue ? (double)d.VizeNotu.Value : "-";
            ws.Cell(row, 7).Value = d.FinalNotu.HasValue ? (double)d.FinalNotu.Value : "-";
            ws.Cell(row, 8).Value = d.HarfNotu ?? "-";
            ws.Cell(row, 9).Value = d.Katsayi.HasValue ? (double)d.Katsayi.Value : "-";
            ws.Cell(row, 10).Value = d.Durum;

            for (int c = 1; c <= 10; c++)
            {
                ws.Cell(row, c).Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            }
            row++;
        }

        ws.Columns().AdjustToContents();
        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public byte[] GenerateBolumIstatistikExcel(List<BolumIstatistikRaporu> data)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Bolum_Istatistik");

        ws.Cell(1, 1).Value = "BÖLÜM BAZLI ÖĞRENCİ, DERS, AKADEMİSYEN VE NOT İSTATİSTİKLERİ";
        ws.Range(1, 1, 1, 8).Merge().Style.Font.SetBold().Font.SetFontSize(14).Font.SetFontColor(XLColor.DarkBlue);

        string[] headers = { "#", "Fakülte", "Bölüm", "Toplam Öğrenci", "Toplam Ders", "Toplam Akademisyen", "Toplam Ders Kaydı", "Bölüm Ortalaması" };
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(3, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#E2E8F0");
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        }

        int row = 4;
        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = item.FakulteAdi;
            ws.Cell(row, 3).Value = item.BolumAdi;
            ws.Cell(row, 4).Value = item.ToplamOgrenciSayisi;
            ws.Cell(row, 5).Value = item.ToplamDersSayisi;
            ws.Cell(row, 6).Value = item.ToplamAkademisyenSayisi;
            ws.Cell(row, 7).Value = item.ToplamKayitSayisi;
            ws.Cell(row, 8).Value = item.BolumOrtalamasi.HasValue ? (double)item.BolumOrtalamasi.Value : "-";

            for (int c = 1; c <= 8; c++)
            {
                ws.Cell(row, c).Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            }
            row++;
        }

        // Toplam satırı
        var validOrts = data.Where(x => x.BolumOrtalamasi.HasValue).Select(x => (double)x.BolumOrtalamasi!.Value).ToList();
        ws.Cell(row, 1).Value = "GENEL TOPLAM / ORT.";
        ws.Range(row, 1, row, 3).Merge().Style.Font.SetBold();
        ws.Cell(row, 4).Value = data.Sum(x => x.ToplamOgrenciSayisi);
        ws.Cell(row, 4).Style.Font.SetBold();
        ws.Cell(row, 5).Value = data.Sum(x => x.ToplamDersSayisi);
        ws.Cell(row, 5).Style.Font.SetBold();
        ws.Cell(row, 6).Value = data.Sum(x => x.ToplamAkademisyenSayisi);
        ws.Cell(row, 6).Style.Font.SetBold();
        ws.Cell(row, 7).Value = data.Sum(x => x.ToplamKayitSayisi);
        ws.Cell(row, 7).Style.Font.SetBold();
        ws.Cell(row, 8).Value = validOrts.Count > 0 ? Math.Round(validOrts.Average(), 2) : "-";
        ws.Cell(row, 8).Style.Font.SetBold();

        ws.Columns().AdjustToContents();
        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public byte[] GenerateDersBasariExcel(List<DersBasariRaporu> data)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Ders_Basari_Raporu");

        ws.Cell(1, 1).Value = "DERS BAZLI BAŞARI ANALİZİ VE NOT İSTATİSTİKLERİ";
        ws.Range(1, 1, 1, 12).Merge().Style.Font.SetBold().Font.SetFontSize(14).Font.SetFontColor(XLColor.DarkBlue);

        string[] headers = { "#", "Ders Kodu", "Ders Adı", "Öğretim Elemanı", "Bölüm", "Kayıtlı Öğrenci", "Vize Ort.", "Final Ort.", "Genel Ort.", "Geçen Sayısı", "Kalan Sayısı", "Başarı Yüzdesi (%)" };
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(3, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#E2E8F0");
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        }

        int row = 4;
        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = item.DersKodu;
            ws.Cell(row, 3).Value = item.DersAdi;
            ws.Cell(row, 4).Value = item.AkademisyenAdi ?? "Atanmadı";
            ws.Cell(row, 5).Value = item.BolumAdi;
            ws.Cell(row, 6).Value = item.KayitliOgrenciSayisi;
            ws.Cell(row, 7).Value = item.VizeOrtalamasi.HasValue ? (double)item.VizeOrtalamasi.Value : "-";
            ws.Cell(row, 8).Value = item.FinalOrtalamasi.HasValue ? (double)item.FinalOrtalamasi.Value : "-";
            ws.Cell(row, 9).Value = item.GenelOrtalama.HasValue ? (double)item.GenelOrtalama.Value : "-";
            ws.Cell(row, 10).Value = item.GecenOgrenciSayisi;
            ws.Cell(row, 11).Value = item.KalanOgrenciSayisi;
            ws.Cell(row, 12).Value = (double)item.BasariYuzdesi;

            for (int c = 1; c <= 12; c++)
            {
                ws.Cell(row, c).Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            }
            row++;
        }

        ws.Columns().AdjustToContents();
        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public byte[] GenerateAkademisyenProgramExcel(List<AkademisyenProgramRaporu> data)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Akademisyen_Program");

        ws.Cell(1, 1).Value = "AKADEMİSYEN HAFTALIK DERS PROGRAMI";
        ws.Range(1, 1, 1, 9).Merge().Style.Font.SetBold().Font.SetFontSize(14).Font.SetFontColor(XLColor.DarkBlue);

        string[] headers = { "#", "Akademisyen", "Ünvan", "Bölüm", "Ders Kodu", "Ders Adı", "Derslik", "Gün", "Saat", "Dönem" };
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(3, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#E2E8F0");
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        }

        int row = 4;
        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = item.AkademisyenAdSoyad;
            ws.Cell(row, 3).Value = item.Unvan;
            ws.Cell(row, 4).Value = item.BolumAdi;
            ws.Cell(row, 5).Value = item.DersKodu ?? "-";
            ws.Cell(row, 6).Value = item.DersAdi ?? "-";
            ws.Cell(row, 7).Value = item.Derslik;
            ws.Cell(row, 8).Value = item.Gun;
            ws.Cell(row, 9).Value = item.Saat?.ToString() ?? "-";
            ws.Cell(row, 10).Value = item.DonemAdi;

            for (int c = 1; c <= 10; c++)
            {
                ws.Cell(row, c).Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            }
            row++;
        }

        ws.Columns().AdjustToContents();
        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public byte[] GenerateOgrenciListExcel(List<Ogrenci> data)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Ogrenciler");

        string[] headers = { "#", "Öğrenci No", "Adı", "Soyadı", "Bölüm", "E-posta", "Telefon", "Kayıt Tarihi" };
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(1, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#E2E8F0");
        }

        int row = 2;
        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = item.OgrenciNo;
            ws.Cell(row, 3).Value = item.Ad;
            ws.Cell(row, 4).Value = item.Soyad;
            ws.Cell(row, 5).Value = item.BolumAdi ?? item.BolumID.ToString();
            ws.Cell(row, 6).Value = item.Email;
            ws.Cell(row, 7).Value = item.Telefon;
            ws.Cell(row, 8).Value = item.KayitTarihi.ToString("yyyy-MM-dd");
            row++;
        }

        ws.Columns().AdjustToContents();
        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public byte[] GenerateDersKayitListExcel(List<DersKayit> data)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Ders_Kayitlari");

        string[] headers = { "#", "Öğrenci No", "Öğrenci Adı Soyadı", "Ders Kodu", "Ders Adı", "Kayıt Tarihi", "Vize Notu", "Final Notu", "Harf Notu", "Başarı Notu" };
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(1, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#E2E8F0");
        }

        int row = 2;
        for (int i = 0; i < data.Count; i++)
        {
            var item = data[i];
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = item.OgrenciNo;
            ws.Cell(row, 3).Value = item.OgrenciAdSoyad;
            ws.Cell(row, 4).Value = item.DersKodu;
            ws.Cell(row, 5).Value = item.DersAdi;
            ws.Cell(row, 6).Value = item.KayitTarihi.ToString("yyyy-MM-dd");
            ws.Cell(row, 7).Value = item.VizeNotu.HasValue ? (double)item.VizeNotu.Value : "-";
            ws.Cell(row, 8).Value = item.FinalNotu.HasValue ? (double)item.FinalNotu.Value : "-";
            ws.Cell(row, 9).Value = item.HarfNotu ?? "-";
            ws.Cell(row, 10).Value = item.BasariNotu.HasValue ? (double)item.BasariNotu.Value : "-";
            row++;
        }

        ws.Columns().AdjustToContents();
        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }
}

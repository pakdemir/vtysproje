namespace OBS.Api.Models;

public class Fakulte
{
    public int FakulteID { get; set; }
    public string FakulteAdi { get; set; } = string.Empty;
}

public class Bolum
{
    public int BolumID { get; set; }
    public int FakulteID { get; set; }
    public string BolumAdi { get; set; } = string.Empty;
    public string? FakulteAdi { get; set; }
}

public class Akademisyen
{
    public int AkademisyenID { get; set; }
    public int BolumID { get; set; }
    public string Ad { get; set; } = string.Empty;
    public string Soyad { get; set; } = string.Empty;
    public string Unvan { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? BolumAdi { get; set; }
    public string? FakulteAdi { get; set; }
}

public class Ogrenci
{
    public int OgrenciID { get; set; }
    public string OgrenciNo { get; set; } = string.Empty;
    public int BolumID { get; set; }
    public string Ad { get; set; } = string.Empty;
    public string Soyad { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Telefon { get; set; } = string.Empty;
    public DateTime KayitTarihi { get; set; }
    public string? BolumAdi { get; set; }
    public string? FakulteAdi { get; set; }
}

public class Donem
{
    public int DonemID { get; set; }
    public int Yil { get; set; } = 2025;
    public int Yariyil { get; set; } = 1;
    public DateTime BaslangicTarihi { get; set; }
    public DateTime BitisTarihi { get; set; }
    public bool Aktif { get; set; }
    public string DonemAdi => $"{Yil}-{Yil + 1} {(Yariyil == 1 ? "Güz" : Yariyil == 2 ? "Bahar" : Yariyil == 3 ? "Yaz" : $"{Yariyil}. Dönem")}";
}

public class DersProgrami
{
    public int ProgramID { get; set; }
    public string Derslik { get; set; } = string.Empty;
    public int AkademisyenID { get; set; }
    public int DonemID { get; set; }
    public string Gun { get; set; } = string.Empty;
    public string Saat { get; set; } = string.Empty; // Supports time and string
    public string? AkademisyenAdSoyad { get; set; }
    public string? DonemAdi { get; set; }
    public string? DersKodu { get; set; }
    public string? DersAdi { get; set; }
}

public class Ders
{
    public int DersID { get; set; }
    public int BolumID { get; set; }
    public string DersKodu { get; set; } = string.Empty;
    public string DersAdi { get; set; } = string.Empty;
    public int AKTS { get; set; }
    public int Kredi { get; set; }
    public int? ProgramID { get; set; }
    public string? BolumAdi { get; set; }
    public string? Derslik { get; set; }
    public string? Gun { get; set; }
    public string? Saat { get; set; }
}

public class DersKayit
{
    public int KayitID { get; set; }
    public int OgrenciID { get; set; }
    public int DersID { get; set; }
    public DateTime KayitTarihi { get; set; }
    public decimal? VizeNotu { get; set; }
    public decimal? FinalNotu { get; set; }
    public string? HarfNotu { get; set; }
    public string? OgrenciNo { get; set; }
    public string? OgrenciAdSoyad { get; set; }
    public string? DersKodu { get; set; }
    public string? DersAdi { get; set; }
    public int? Kredi { get; set; }
    public int? AKTS { get; set; }
    public decimal? BasariNotu { get; set; }
}

public class Kullanici
{
    public int KullaniciID { get; set; }
    public string KullaniciAdi { get; set; } = string.Empty;
    public string? AdSoyad { get; set; }
    public string SifreHash { get; set; } = string.Empty;
    public string Rol { get; set; } = "Kullanici";
    public bool Aktif { get; set; } = true;
    public List<KullaniciYetki> Yetkiler { get; set; } = new();
}

public class KullaniciYetki
{
    public int? YetkiID { get; set; }
    public int KullaniciID { get; set; }
    public string TabloAdi { get; set; } = string.Empty;
    public bool Okuma { get; set; }
    public bool Ekleme { get; set; }
    public bool Guncelleme { get; set; }
    public bool Silme { get; set; }
}

public class SilinenKayit
{
    public int SilinenID { get; set; }
    public string TabloAdi { get; set; } = string.Empty;
    public int KayitID { get; set; }
    public string Aciklama { get; set; } = string.Empty;
    public string? SilenKullanici { get; set; }
    public DateTime SilinmeTarihi { get; set; }
}

public class PagedResult<T>
{
    public List<T> Items { get; set; } = new();
    public int TotalCount { get; set; }
    public int PageNumber { get; set; }
    public int PageSize { get; set; }
    public int TotalPages => (int)Math.Ceiling((double)TotalCount / (PageSize > 0 ? PageSize : 10));
}

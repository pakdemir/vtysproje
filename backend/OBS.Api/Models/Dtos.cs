namespace OBS.Api.Models;

public class LoginRequest
{
    public string KullaniciAdi { get; set; } = string.Empty;
    public string Sifre { get; set; } = string.Empty;
}

public class LoginResponse
{
    public string Token { get; set; } = string.Empty;
    public UserDto Kullanici { get; set; } = new();
    public List<KullaniciYetki> Yetkiler { get; set; } = new();
}

public class UserDto
{
    public int KullaniciID { get; set; }
    public string KullaniciAdi { get; set; } = string.Empty;
    public string? AdSoyad { get; set; }
    public string Rol { get; set; } = string.Empty;
    public bool Aktif { get; set; }
}

public class CreateUserRequest
{
    public string KullaniciAdi { get; set; } = string.Empty;
    public string? AdSoyad { get; set; }
    public string Sifre { get; set; } = string.Empty;
    public string Rol { get; set; } = "Kullanici";
    public bool Aktif { get; set; } = true;
    public List<KullaniciYetki>? Yetkiler { get; set; }
}

public class UpdateUserRequest
{
    public string? AdSoyad { get; set; }
    public string? Sifre { get; set; }
    public string Rol { get; set; } = "Kullanici";
    public bool Aktif { get; set; } = true;
    public List<KullaniciYetki>? Yetkiler { get; set; }
}

public class OgrenciAramaSonuc
{
    public int OgrenciID { get; set; }
    public string OgrenciNo { get; set; } = string.Empty;
    public string Ad { get; set; } = string.Empty;
    public string Soyad { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Telefon { get; set; } = string.Empty;
    public DateTime KayitTarihi { get; set; }
    public int BolumID { get; set; }
    public string BolumAdi { get; set; } = string.Empty;
    public int FakulteID { get; set; }
    public string FakulteAdi { get; set; } = string.Empty;
}

public class TranskriptOzet
{
    public int OgrenciID { get; set; }
    public string OgrenciNo { get; set; } = string.Empty;
    public string OgrenciAdSoyad { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Telefon { get; set; } = string.Empty;
    public DateTime KayitTarihi { get; set; }
    public string BolumAdi { get; set; } = string.Empty;
    public string FakulteAdi { get; set; } = string.Empty;
    public int ToplamDersSayisi { get; set; }
    public int ToplamKredi { get; set; }
    public int ToplamAKTS { get; set; }
    public int TamamlananKredi { get; set; }
    public int TamamlananAKTS { get; set; }
    public decimal GANO { get; set; }
}

public class TranskriptDers
{
    public int KayitID { get; set; }
    public int DersID { get; set; }
    public string DersKodu { get; set; } = string.Empty;
    public string DersAdi { get; set; } = string.Empty;
    public int Kredi { get; set; }
    public int AKTS { get; set; }
    public DateTime KayitTarihi { get; set; }
    public decimal? VizeNotu { get; set; }
    public decimal? FinalNotu { get; set; }
    public string? HarfNotu { get; set; }
    public decimal? Katsayi { get; set; }
    public decimal? AgirlikliPuan { get; set; }
    public string Durum { get; set; } = string.Empty;
}

public class TranskriptRaporu
{
    public TranskriptOzet Ozet { get; set; } = new();
    public List<TranskriptDers> Dersler { get; set; } = new();
}

public class BolumIstatistikRaporu
{
    public int BolumID { get; set; }
    public string BolumAdi { get; set; } = string.Empty;
    public int FakulteID { get; set; }
    public string FakulteAdi { get; set; } = string.Empty;
    public int ToplamOgrenciSayisi { get; set; }
    public int ToplamDersSayisi { get; set; }
    public int ToplamAkademisyenSayisi { get; set; }
    public int ToplamKayitSayisi { get; set; }
    public decimal? BolumOrtalamasi { get; set; }
}

public class DersBasariRaporu
{
    public int DersID { get; set; }
    public string DersKodu { get; set; } = string.Empty;
    public string DersAdi { get; set; } = string.Empty;
    public string BolumAdi { get; set; } = string.Empty;
    public string? AkademisyenAdi { get; set; }
    public int Kredi { get; set; }
    public int AKTS { get; set; }
    public int KayitliOgrenciSayisi { get; set; }
    public decimal? VizeOrtalamasi { get; set; }
    public decimal? FinalOrtalamasi { get; set; }
    public decimal? GenelOrtalama { get; set; }
    public int GecenOgrenciSayisi { get; set; }
    public int KalanOgrenciSayisi { get; set; }
    public decimal BasariYuzdesi { get; set; }
}

public class AkademisyenProgramRaporu
{
    public int ProgramID { get; set; }
    public string Derslik { get; set; } = string.Empty;
    public string Gun { get; set; } = string.Empty;
    public string? Saat { get; set; }
    public int AkademisyenID { get; set; }
    public string AkademisyenAdSoyad { get; set; } = string.Empty;
    public string Unvan { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string BolumAdi { get; set; } = string.Empty;
    public string FakulteAdi { get; set; } = string.Empty;
    public int? DersID { get; set; }
    public string? DersKodu { get; set; }
    public string? DersAdi { get; set; }
    public int? Kredi { get; set; }
    public int? AKTS { get; set; }
    public int DonemID { get; set; }
    public int Yil { get; set; } = 2025;
    public int Yariyil { get; set; } = 1;
    public string DonemAdi { get; set; } = string.Empty;
}

public class OgrenciImportRow
{
    public string OgrenciNo { get; set; } = string.Empty;
    public int BolumID { get; set; }
    public string Ad { get; set; } = string.Empty;
    public string Soyad { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Telefon { get; set; } = string.Empty;
}

public class OgrenciImportResult
{
    public int ToplamSatir { get; set; }
    public int BasariliSayisi { get; set; }
    public int HataliSayisi { get; set; }
    public List<string> Hatalar { get; set; } = new();
}

public class BackupFileInfo
{
    public string DosyaAdi { get; set; } = string.Empty;
    public string DosyaYolu { get; set; } = string.Empty;
    public long BoyutByte { get; set; }
    public string BoyutMB => $"{(BoyutByte / (1024.0 * 1024.0)):F2} MB";
    public DateTime OlusturmaTarihi { get; set; }
}

public class RestoreRequest
{
    public string DosyaAdi { get; set; } = string.Empty;
}

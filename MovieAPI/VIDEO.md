# Film ve dizi videolarını yükleme ve oynatma

## Yerel çalıştırma

1. API projesinin çalıştığı bilgisayarda H.264 (libx264), AAC ve HLS destekli FFmpeg ile FFprobe bulunsun. Windows'ta `ffmpeg.exe` ve `ffprobe.exe` dosyalarını `MovieAPI/App_Data/Tools/` içine koyabilir veya iki komutu da PATH'e ekleyebilirsin. Bu araçlar Git'e ve yayımlama paketine dahil edilmez.
2. Mevcut MovieDB kurulumuna dizi desteği eklerken veritabanını yedekle ve `Database/Series.sql` dosyasını aynı bağlantıda çalıştır. Örnek komut `sqlcmd -S . -E -C -b -f 65001 -d MovieDB -i Database/Series.sql`. Mevcut kayıtlar film olarak kalır.
3. MovieAPI'yi `https` veya `http` proje profiliyle başlat, ardından MovieProject'i aç.
4. **Admin Paneli → İçerikler → İçerik ekle** yolunu izle. **Film** veya **Dizi** seç.

## Video ekleme

- **Film** için **Video seç** ile dosyayı seçip kaydet. **Video yayında** göründüğünde detay sayfasından izleyebilirsin.
- **Dizi** kaydını oluşturduktan sonra **Sezonlar** ekranından sezon ve bölüm ekle. Videoyu bölüm formunda seçip kaydet. Hazırlık tamamlanınca bölüm satırında **Yayımla** düğmesine bas. **Yayından kaldır** bölümü tekrar taslağa alır. İzleyiciler yalnızca yayımlanmış bölümleri ve bu bölümlerin bulunduğu sezonları görebilir.
- Dosya aktarımı tamamlanana kadar sekmeyi açık tut. Kuyruğa girdikten sonra sekmeyi kapatabilirsin. Videoyu yenilemek için kaydı düzenleyip yeni dosya seç. İşlem hata verirse önceki video korunur.
- Oynatıcı detay sayfasında açılır. Dizi sayfası ilk yayımlanmış bölümü seçer. Belirli bir bölüme doğrudan `#film/{movieID}/bolum/{episodeID}` bağlantısıyla ulaşabilirsin. İzlemeyi başlattığında video yüklenir.

## Video silme ve tür değiştirme

- **Düzenle → Videoyu sil** komutu onaylandığı anda videoyu bütün kaliteleriyle kaldırır. Film kaydı kalır. Bölüm için **Sezonlar → Düzenle** yolunu kullan. Videosu silinen bölümün süresi temizlenir, bölüm taslağa döner. Yeni bir dosya seçtiysen mevcut videoyu silmek için önce dosya seçiminden vazgeç. Devam eden yüklemeyi iptal edebilir veya bitmesini bekleyebilirsin.
- **Düzenle** ekranında türü değiştirip **Kaydet** düğmesine bas. Son onaydan önce vazgeçebilirsin. Filmi diziye dönüştürmek film videosunu kaldırır. Diziyi filme dönüştürmek taslaklar dahil tüm sezonları, bölümleri, videolarını ve başka kayıtlarda kullanılmayan kapaklarını kaldırır. İlgili hazırlıklar iptal edilir. Ana kayıt kimliği ve yorumları korunur.
- Silme isteği `DELETE /Video/Delete?movieID=…` veya `DELETE /Video/Delete?episodeID=…` adresine, onaylanan video yolu JSON metni olarak gönderilir. API yalnızca veritabanında eşleşen kaydın kendi medya dizinini temizler. Harici bağlantılarda yalnızca kayıtlı adres kaldırılır.
- Tür değiştirirken `MovieSave` ve `MovieSaveWithPoster` isteklerinde `typeChange` alanı film için `videoPath`, dizi için `seasonIDs` ve bölüm numarası yerine benzersiz bölüm kimliğiyle eşleştirilen `episodeVideos` sözlüğünü içerir. Onaylanan liste değiştiyse API 409 döndürür. Kaydı yeniden açıp kontrol et.

## Hazırlığı iptal etme

**Admin Paneli → İçerikler** ekranında devam eden işlemler sayfa yenilense de görünür. Dosya aktarılırken **Yüklemeyi iptal et**, sırada beklerken veya kaliteler üretilirken **Hazırlığı iptal et** düğmesini kullan.

İptal, yalnızca seçilen yüklemenin geçici dosyalarını temizler. Film veya bölüm kaydı ve yayındaki sürüm korunur. İşlemin son adımında video kaydedilirken iptal kapanır. İptal edilmiş bir video için yeniden dosya seçmek gerekir.

## Sunucu ve depolama

| Ayar | Varsayılan veya işlev |
| --- | --- |
| `Videos__Directory` | API proje dizinine göre `App_Data/Videos`. Canlı ortamda kalıcı, yazılabilir, web kökünün dışında bir dizin seç. |
| `Videos__ffmpeg`, `Videos__ffprobe` | İsteğe bağlı, çalıştırılacak dosyaların tam yolları. Bunlar ayarlıysa yerel klasör ve PATH araması atlanır. |
| Dosya sınırı | MP4/M4V, MOV, MKV ve WebM. Tek HTTP isteği, en fazla 20 GiB ve 12 saat. IIS veya ters vekil kullanıyorsan gövde sınırını ve zaman aşımını ayrıca ayarla. Kesilen aktarım baştan başlar. |
| Kuyruk | Tek API örneği için en fazla dört yükleme veya iş. Aynı anda bir video işlenir. FFmpeg kaynağı tek geçişte okuyup tüm çözünürlükleri birlikte üretir. Yeniden başlatmada tamamlanmış yüklemeler diskten okunur, yarım kodlama baştan başlar. |
| `Videos__UseQuickSync` | Varsayılan olarak Intel Quick Sync denenir. Sürücü, donanım veya kaynak uygun değilse libx264 ile işlemcide çalışır. Donanım denemesini atlamak için `false` kullan. |

- Yönetici önce filmi kaydeder. Tarayıcı dönen film kimliğiyle dosyayı `PUT /Video/Upload?movieID=…` adresine ikili veri olarak gönderir. `GET /Video/Status?movieID=…` hazırlık durumunu, `GET /Video/Active` devam eden işlemleri döndürür. `POST /Video/Cancel?movieID=…&jobID=…` yalnızca verilen iş kimliğiyle eşleşen hazırlığı durdurur. Tüm bu işlemler yönetici yetkisi gerektirir.
- `work` altında geçici kaynak ve dönüştürülen dosyalar için boş alan gerekir. Dönüştürücü, görüntü oranını koruyarak en fazla 1920 × 1080, uygun olduğunda 720p ve 480p sürümlerini oluşturur. Yalnızca ilk ses kanal grubu kullanılır. Orijinal dosya iş bitiminde silinir. Arşiv için kendi kopyanı sakla.
- Çıktılar `media` dizininde saklanır. `Movies.VideoPath` sütununa yalnızca `/Video/Stream/{movieID}/{sürüm}/master.m3u8` adresi yazılır. Veritabanıyla birlikte medya dizinini de yedekle. Yeni sürüm yayına girince önceki sürümün parçaları silinir. Açık bir eski oturumda oynatmayı yenilemek gerekebilir.
- Film detay sayfası gibi yayın adresleri de herkese açıktır. Oynatıcı ilk istekte yerel `hls.js` 1.7.5 light sürümünü yükler. Yerleşik HLS kullanıldığında kaliteyi tarayıcı yönetir. Doğrudan MP4 adresleri de desteklenir.

- Bölümlerde yükleme, durum ve iptal isteklerinde `movieID` yerine `episodeID` kullanılır. Film ve bölüm numaraları aynı olsa bile işlemler ayrı tutulur. Hazır bölümün `Episodes.VideoPath` değeri `/Video/Episode/{episodeID}/{sürüm}/master.m3u8` olur. Taslak bölümün oynatma adresi ve video parçaları erişime kapalıdır.

## Oynatıcı kısayolları

Oynatıcı odaktayken Boşluk veya K oynatır ve duraklatır. Sol ve sağ oklar veya J ve L on saniye sarar. M sesi, F tam ekranı açıp kapatır. Esc açık ayar menüsünü kapatır veya tam ekrandan çıkar.

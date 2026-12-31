# Yönetmenler nasıl çalışıyor?

Örnek olarak 42 numaralı filme Deniz Kaya’yı ekleyelim. Deniz’in yönetmen numarası 7 olsun.

| Ekranda ne yapıyorsun? | Kod ne gönderiyor? | Hangi kayıt değişiyor? |
| --- | --- | --- |
| Yönetmenler → Yönetmen ekle → Kaydet | `directorsService.save(...)` ile ad, soyad, fotoğraf ve diğer profil bilgileri | `Directors` tablosundaki kişi |
| İçerikler → Düzenle → Ekip → Yönetmen seç → Uygula | Seçim film formunda tutuluyor | Henüz veritabanına yazılmıyor |
| Film formunda Kaydet | `moviesService.save(...)` ile film bilgilerinin içinde `directorIDs: [7]` | `MovieDirectors` tablosuna `MovieID = 42`, `DirectorID = 7` satırı ekleniyor |
| Film formunda Deniz’in yanındaki × → Kaydet | Başka yönetmen yoksa `directorIDs: []` | Film ile Deniz arasındaki bağlantı kalkıyor |
| Yönetmenler → Sil → Onayla | `directorsService.deleteDirector(7)` | Profil ve o kişinin tüm film bağlantıları siliniyor |

**Seçim penceresinden yeni profil oluşturursan** profilin kendi Kaydet düğmesi kişiyi hemen kaydeder. Filmi kaydetmeden kapatırsan kişi yönetmenler listesinde kalır. Film bağlantısı ancak film kaydıyla kurulur.

## Önce şu üç satırı izle

1. [Film formu açılırken](wwwroot/js/admin/movies.js#L225) `directorsPanel.loadSelection(movieID)` çalışır. 42 numaralı filme önceden kimlerin bağlandığını sorar.
2. [Uygula düğmesinde](wwwroot/js/admin/people.js#L395) `selection = draft` çalışır. `draft` seçim penceresindeki geçici liste, `selection` film formunun kabul ettiği listedir. Vazgeç düğmesi pencereyi kapatır ve önceki seçimi korur.
3. [Film formunu kaydederken](wwwroot/js/admin/movies.js#L320) `directorIDs: directorsPanel.getSelection()` çalışır. Deniz’i seçtiysen [getSelection](wwwroot/js/admin/people.js#L400) sana `[7]` verir. Aynı nesnede oyuncular da `cast` alanında gider. Oyuncuda karakter adı gerektiği için onun listesi biraz farklıdır.

Film isteğinin ilgili kısmı şöyle görünür.

```json
{
    "movieID": 42,
    "directorIDs": [7],
    "cast": [{ "actorID": 12, "characterName": "Ali" }]
}
```

İstek [admin/movies.js](wwwroot/js/admin/movies.js#L335) içinden [services/movies.js](wwwroot/js/services/movies.js#L19) dosyasına gider. Mevcut servis zaten tüm film nesnesini JSON’a çeviriyordu. Afiş eklendiğinde de aynı JSON’u formun `movie` alanına koyuyor.

## Dosyaları hangi sırayla değiştirdim?

### 1. Film kaydına yönetmenleri ekledim

Film ve yönetmen bağlantılarını tek işlemde kaydetmek için önce veritabanına ulaşan yolu hazırladım. Yeni film oluşturulurken gerçek film numarası, film kaydı tamamlandığında belli olur.

| Dosya | Ne ekledim ve neden? |
| --- | --- |
| [IMovieRepository.cs](../Core/IRepository/IMovieRepository.cs#L21) | Veritabanına kayıt yapan metodun kabul ettiği bilgilere isteğe bağlı `directorIDs` ekledim. |
| [lMovieService.cs](../Core/IService/lMovieService.cs#L21) | API’nin çağırdığı servis de bu listeyi kabul edebilsin diye aynı parametreyi tanımladım. |
| [MovieService.cs](../Service/MovieService.cs#L38) | API’den gelen listeyi repository’ye aktardım. |
| [MovieRepository.cs](../Repository/MovieRepository.cs#L82) | Film kaydından dönen `saved.Result` değerini film numarası olarak kullanıp [SaveDirectors](../Repository/MovieRepository.cs#L165) metodunu çağırdım. Film silinirken [bağlantıları da temizledim](../Repository/MovieRepository.cs#L260). |
| [MovieSaveModel.cs](../MovieAPI/Models/MovieSaveModel.cs#L20) | JS’in gönderdiği `directorIDs` alanını karşılamak için `int[]? DirectorIDs` ekledim. |
| [MovieController.cs](../MovieAPI/Controllers/MovieController.cs#L140) | Tekrarlanan veya 1’den küçük numaraları reddedip geçerli listeyi servise gönderdim. |

**SaveDirectors nasıl karar veriyor?** Filmde daha önce 7 ve 8 vardı. Şimdi 7 ve 9 seçildi. İki listede de bulunan 7 için işlem yapılmaz. 8 için `spMovieDirectorsDELETE`, 9 için `spMovieDirectorsSAVE` çalışır. Bu işlemler filmle aynı SQL işlemi içindedir. Birinde hata çıkarsa film kaydı da geri alınır.

### 2. Yönetmen profilinin bilgilerini tamamladım

| Dosya | Ne ekledim ve neden? |
| --- | --- |
| [DirectorDTO.cs](../Core/DTOs/DirectorDTO.cs#L11) | Düzenleme ekranı için `FirstName` ve `LastName`, profil için `Films` ekledim. |
| [DirectorRepository.cs](../Repository/DirectorRepository.cs#L38) | Adı ve soyadı veritabanından ayrı okuyorum. Böylece iki adı olan bir kişinin soyadını tahmin etmiyoruz. İkinci sorgu yönettiği yapımların numaralarını getiriyor. |
| [DirectorSaveModel.cs](../MovieAPI/Models/DirectorSaveModel.cs) | Ad ve soyadın zorunlu olmasını ve alan uzunluklarının tabloya uymasını sağladım. Fotoğraflı formda `Photo` dosyası da geliyor. |
| [DirectorController.cs](../MovieAPI/Controllers/DirectorController.cs#L53) | Normal kayıt ve fotoğraflı kayıt aynı kontrollerden geçiyor. Yönetici yetkisini ve doğum tarihini kontrol ediyorum. |

### 3. Bir filmin yönetmenlerini okuyan yolu kurdum

| Dosya | Ne ekledim ve neden? |
| --- | --- |
| [MovieDirectorListDTO.cs](../Core/DTOs/MovieDirectorListDTO.cs#L11) | Film detayında göstermek için isim ve fotoğraf yolu ekledim. |
| [IMovieDirectorRepository.cs](../Core/IRepository/IMovieDirectorRepository.cs#L12) | Liste sorgusunun isteğe bağlı film numarası almasını sağladım. |
| [IMovieDirectorService.cs](../Core/IService/IMovieDirectorService.cs#L12) | Servis üzerinden de aynı numaranın gönderilebilmesini tanımladım. |
| [MovieDirectorService.cs](../Service/MovieDirectorService.cs#L7) | Servis `IMovieDirectorRepository` alır ve film numarasını sorguya iletir. Burada `IMovieDirectorService` istersek servis kendisine bağımlı olur. API sorguya ulaşamadan 500 hatası verir. |
| [MovieDirectorRepository.cs](../Repository/MovieDirectorRepository.cs#L27) | Numara gelirse `MovieDirectors` ile `Directors` tablolarını birleştirip o filmin yönetmenlerini getiriyorum. Numara yoksa bütün bağlantıları döndüren mevcut prosedür çalışıyor. |
| [MovieDirectorController.cs](../MovieAPI/Controllers/MovieDirectorController.cs#L17) | API’nin `?movieID=42` parametresini kabul etmesini sağladım. |
| [DirectorsController.cs](Controllers/DirectorsController.cs#L16) | MVC’ye gelen `GET /ajax/directors/movies/42` adresini `MovieDirector/MovieDirectorList?movieID=42` adresine yönlendirdim. |
| [services/directors.js](wwwroot/js/services/directors.js#L19) | Yazdığın servise `forMovie(movieID)` ekledim. `forMovie(42)` filmdeki yönetmenleri getirir. `forMovie()` yönetim kartlarındaki içerik sayılarını hesaplamak için tüm bağlantıları getirir. |

Burada üç ismin görevi farklı. `forMovie` JS’te çağırdığın fonksiyon, `Movies` MVC’de adresi karşılayan metot, `MovieDirectorList` ise MovieAPI’deki metot. JS ile MVC’yi birbirine bağlayan kısım HTTP yöntemi ve adres. MVC ile API’yi bağlayan kısım `Send(...)` içine yazılan adres.

### 4. Yönetim ekranını ve film formunu bağladım

| Dosya | Ne ekledim ve neden? |
| --- | --- |
| [_AdminPeople.cshtml](Views/Admin/_AdminPeople.cshtml) | Eski `_AdminActors.cshtml` dosyasını ortak şablona çevirdim. Arama, kartlar, fotoğraf alanı ve seçim penceresi iki kişi türü için de kullanılıyor. |
| [_AdminPanel.cshtml](Views/Admin/_AdminPanel.cshtml#L27) | Yönetmenler sekmesini ekledim. Aynı şablonu bir kez `actor`, bir kez `director` değeriyle çağırdım. |
| [_AdminMovies.cshtml](Views/Admin/_AdminMovies.cshtml#L111) | Film formunda Ekip sekmesine Yönetmen seç ve Oyuncu seç düğmelerini koydum. Sekmeler arasında geçmek seçimleri değiştirmez. |
| [admin/people.js](wwwroot/js/admin/people.js#L23) | Eski `admin/actors.js` dosyasını ortaklaştırdım. `createDirectorsPanel` yönetmen servisini seçiyor. [Profil kaydı](wwwroot/js/admin/people.js#L203), [filmdeki seçimleri yükleme](wwwroot/js/admin/people.js#L286) ve [Uygula](wwwroot/js/admin/people.js#L395) burada. Her panel kendi seçim listesini tutuyor. |
| [admin/panel.js](wwwroot/js/admin/panel.js#L33) | İki paneli oluşturup film ekranına verdim. Yönetmenler sekmesi açılınca liste yükleniyor. |
| [admin/movies.js](wwwroot/js/admin/movies.js#L320) | Form açıldığında eski yönetmenleri okudum. Kaydet’e basıldığında seçilenlerin numaralarını film bilgilerine ekledim. |
| [navigation.js](wwwroot/js/navigation.js#L69) | Siteye `#yonetim/yonetmenler` ve `#ara/yonetmenler` adreslerini tanıttım. |

**Boş seçim ile yükleme hatası neden farklı?** Tüm yönetmenleri kendin kaldırırsan JS `[]` gönderir. Yükleme başarısızsa `getSelection()` değeri `undefined` olur. JSON’a bu alan eklenmez. API’de `DirectorIDs` boş değer olarak kalır ve mevcut bağlantılar korunur.

### 5. Ziyaretçinin gördüğü ekranları ekledim

| Dosya | Ne ekledim ve neden? |
| --- | --- |
| [_MovieDetail.cshtml](Views/Movies/_MovieDetail.cshtml) | Film başlığının altına yönetmenlerin görüneceği alanı ekledim. |
| [movies/cast.js](wwwroot/js/movies/cast.js#L40) | Yönetmenleri film numarasıyla getirip tıklanabilir portreler oluşturdum. Başka filme geçersen eski yanıt yeni filmi etkilemez. |
| [catalog/people.js](wwwroot/js/catalog/people.js#L42) | Eski `catalog/actors.js` profilini ortaklaştırdım. `directorID` varsa yönetmeni, `actorID` varsa oyuncuyu getiriyorum. |
| [catalog/filters.js](wwwroot/js/catalog/filters.js#L19) | Seçili kişinin adını ve fotoğrafını kaldırılabilir filtrede gösterdim. |
| [catalog/movies.js](wwwroot/js/catalog/movies.js#L106) | Tüm yapımları gör düğmesiyle kişinin film numaralarına göre kataloğu süzdüm. |
| [_ActorProfile.cshtml](Views/Catalog/_ActorProfile.cshtml) | Profilde adın üzerine Yönetmen veya Oyuncu bilgisini ekledim. |
| [_CatalogSearch.cshtml](Views/Catalog/_CatalogSearch.cshtml) | Aramaya ayrı bir Yönetmenler bölümü koydum. |
| [catalog/search.js](wwwroot/js/catalog/search.js#L51) | Oyuncu ve yönetmen sonuçlarını ayrı yükledim. İsme tıklayınca ilgili profil açılıyor. Yönetmenler sayfasındaki [kişi kartında](wwwroot/js/catalog/search.js#L213) yönettiği ilk iki yapımın adını da gösteriyorum. |
| [actors.css](wwwroot/css/actors.css#L178) | Portreleri, seçili yönetmenleri ve mobil menüyü sitenin mevcut renk ve yazı düzenine uyarladım. |

### 6. Davranışı test ettim

[ajax.test.mjs](../tests/mvc/ajax.test.mjs#L206) gerçek MVC uygulamasını ve jQuery’yi çalıştırıyor. Testte MovieAPI’yi geçici bir sunucu temsil ediyor. İlk test adresleri, dosya alanını ve afişli film kaydını denetliyor. [İkinci test](../tests/mvc/ajax.test.mjs#L234) aynı numaralı oyuncu ve yönetmeni seçiyor. Yönetmeni kaldırınca oyuncunun karakter adını koruduğunu ve yükleme hatasının mevcut bağlantıları silmediğini kontrol ediyor.

**Gerçek API’yi nasıl kontrol edersin?** MovieAPI ve MVC çalışırken tarayıcıda [2 numaralı filmin yönetmenlerini](https://localhost:7039/ajax/directors/movies/2) aç. HTTP 200 ve `data: []` görürsen sorgu çalışmıştır ve filmde kayıtlı yönetmen yoktur. Bir yönetmen seçip filmi kaydettikten sonra aynı adresi yenilersen listede o kişinin bilgilerini görürsün. Bu kontrol, otomatik testte devreye girmeyen gerçek servis ve veritabanı bağlantısını da sınar.

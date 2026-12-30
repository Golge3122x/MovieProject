# MovieProject arayüz mimarisi

Bir ekranın görünümü için `Views` klasöründen, kullanıcı bir düğmeye bastığında ne olduğunu incelemek için `wwwroot/js` klasöründen başla.

## Örnek akış — beğeni

1. [Film detayı](Views/Movies/_MovieDetail.cshtml) düğmeleri ve sayaçları tanımlar.
2. [Ekran kodu](wwwroot/js/movies/reactions.js) tıklamayı dinler. Kullanıcı seçili oya yeniden basarsa `clear(movieID)`, diğer durumlarda `save(movieID, isLike)` çağırır. İstek başarılı olunca sayaçları günceller.
3. [Beğeni servisi](wwwroot/js/services/reactions.js) jQuery ile isteği gönderir. Örneğin `save(9, false)` çağrısı `POST /ajax/reactions` adresine `{"movieID":9,"isLike":false}` gönderir.
4. [ReactionsController](Controllers/ReactionsController.cs) isteği MovieAPI içindeki `MovieReactions/MovieReactionSave` işlemine eşler. [AjaxController](Controllers/AjaxController.cs) gövdeyi ve varsa Bearer başlığını hazırlar. [MovieApiClient](Services/MovieApiClient.cs) HTTP çağrısını yapar ve yanıtı MVC'ye döndürür.
5. MovieAPI yetki kontrolünü yapar. İş kuralları ve veri erişimi mevcut `Service` ve `Repository` katmanlarında kalır.

### Bir isteği nasıl okurum?

```js
export function save(movieID, isLike) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "reactions",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ movieID, isLike })
    }).then(readData, requestFailed);
}
```

- `$` jQuery'nin kısa adıdır. `$.ajax` sayfayı yenilemeden sunucuya istek gönderir.
- `url` hedef adresi, `method` yapılacak işlemi belirtir.
- `...authenticatedRequest` ortak ayarları bu isteğe kopyalar. `beforeSend`, istek gönderilmeden hemen önce güncel oturum bilgisini okur ve `Authorization` başlığını ekler. Giriş gerektirmeyen çağrılarda `...publicRequest` kullanılır.
- `contentType` gönderilen verinin biçimini bildirir. `JSON.stringify` JavaScript nesnesini JSON metnine çevirir.
- `.then(readData, requestFailed)` başarılı yanıtı okur veya hatayı ekranın yakalayabileceği biçime çevirir. Bu iki fonksiyon ve oturum başlığı [core/ajax.js](wwwroot/js/core/ajax.js) içinde tanımlıdır.

`$.ajax` zaten beklenebilen bir sonuç döndürür. Servis bu sonucu doğrudan döndürür. Ekran kodunda `await reactionsService.save(movieID, isLike)` ile istek tamamlanana kadar beklersin.

Tarayıcıda F12 ile **Network → Fetch/XHR** bölümünü açıp `reactions` filtresini seç. İlk açılışta GET, oy verirken POST, oyu geri çekerken DELETE görürsün. **Payload** gönderilen veriyi, **Response** sunucudan gelen yanıtı gösterir.

## Sayfalar nasıl yükleniyor?

[Home/Index](Views/Home/Index.cshtml) ana sayfayı oluşturur. [site.js](wwwroot/js/site.js) ortak olayları bağlar. [navigation.js](wwwroot/js/navigation.js) adresin `#` sonrasındaki kısmına bakarak hangi ekranın açılacağını belirler.

| Ekran | Razor | JavaScript |
| --- | --- | --- |
| Katalog, arama ve filtreler | `Views/Catalog` | `wwwroot/js/catalog` |
| Film, dizi, oynatıcı ve yorumlar | `Views/Movies` | `wwwroot/js/movies` |
| Yönetim | `Views/Admin` | `wwwroot/js/admin` |
| Giriş, kayıt ve profil | `Views/Account` | `wwwroot/js/account.js` |

Film detayına ve yönetime ilk girişte ilgili HTML parçası (`/panels/movie` veya `/panels/admin`) ile JavaScript modülü paralel yüklenir. Sonraki geçişler aynı ekranı kullanır. Yönetim şablonu kullanıcı verisi içermez. Yetki gerektiren işlemleri MovieAPI denetler.

## Yeni bir işlem eklerken

- İlgili MVC controller'ında bir action tanımla. MovieAPI adresini action belirlesin. Sunucu adresleri `appsettings.json` içindeki `MovieApi` bölümünden okunur.
- `wwwroot/js/services` altındaki ilgili modülde `$.ajax({ ... })` kullan. Fotoğraf içeren formlar için [film kaydındaki](wwwroot/js/services/movies.js) gibi `FormData`, `contentType: false` ve `processData: false` kullan.
- Ekran modülünde servis fonksiyonunu çağır ve dönen veriyi göster. Hata durumunda kullanıcıya işlem sonucunu bildir.
- [Entegrasyon testlerine](../tests/mvc/ajax.test.mjs) isteğin metodunu, hedefini ve varsa gövdesini doğrulayan bir senaryo ekle.

**Medya aktarımı** için kapaklar, HLS parçaları ve büyük video yüklemeleri doğrudan MovieAPI adresini kullanır. [Video servisinde](wwwroot/js/services/videos.js) jQuery'nin `xhr` seçeneği yükleme yüzdesini bildirir. `request.abort()` devam eden aktarımı iptal eder.

## Kod düzeni ve testler

Site jQuery'yi `wwwroot/lib` içinden yükler. Node.js 22 veya üzeri, kod düzeni araçları ve testler için kullanılır. Depo kökünde `npm ci` ile geliştirme araçlarını kur. Aşağıdaki komutlar için .NET 9 SDK gerekir.

```sh
npm run lint
npm run format:check
dotnet build MovieProject/MovieProject.csproj
npm test
```

`npm run lint` kullanılmayan değişkenleri, iç içe koşullu ifadeleri ve gereksiz `async` bildirimlerini denetler. `npm run format:check` yalnızca biçimi kontrol eder. Dosyaları düzenlemek için `npm run format` çalıştır. Bu komutlar arayüz JavaScript dosyaları ve MVC testleriyle sınırlıdır.

Testler MVC uygulamasını geçici bir portta başlatır. MovieAPI yanıtlarını yerel bir test sunucusu üretir. Gerçek veritabanına kayıt yazılmaz.

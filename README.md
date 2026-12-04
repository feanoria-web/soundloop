# Soundloop: tasarım prototipi

GTA World TR için Spotify parodisi müzik platformunun tıklanabilir prototipi. Arka uç yok; bütün veri yerel sahte dosyalardan gelir. Veri erişimi tek bir API katmanında toplandığı için gerçek arka uca geçiş tek dosyalık bir değişiklik.

Kod sıfırdan yazıldı. Mevcut Soundloop sitesinin kodu, arayüzü ya da verisi kullanılmadı; özellik listesi brifteki maddelerden alındı.

## Çalıştırma

Node 20.19 veya üstü gerekir.

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # dist/ (normal yönlendirme, sunucuda SPA geri dönüşü gerekir)
npm run build:preview  # dist-preview/ (tek klasör: göreli yollar, bellek içi yönlendirme, gömülü fontlar)
```

Ayarlar için `.env.example` dosyasını `.env` olarak kopyala.

## Denemek için

Giriş sahte: "GTA World ile giriş yap" düğmesine bas, bir karakter seç.

| Karakter | Durum | Ne görmek için |
| --- | --- | --- |
| Deniz Arslan | Ücretsiz plan, 1/1 liste | Liste sınırı penceresi, üç şarkıda bir sesli reklam, sanatçı başvuru formu |
| Can Demir | Premium, sanatçı profili SNTOS | Sanatçı paneli: istatistikler, yayın yükleme (çoklu dosya) |
| Mike Hollister | Öğrenci planı | Öğrenci aboneliği, 10 liste sınırı |

Kullanıcı menüsünden karakter değiştirilebilir; "Prototip verisini sıfırla" her şeyi başa alır. Boşluk tuşu çalar ya da duraklatır. Değişiklikler (beğeniler, listeler, abonelik, başvuru) tarayıcıda saklanır.

## Nerede ne var

```
src/
  config.ts             APP_NAME ve genel ayarlar
  index.css             renkler (@theme bloğu), yazı tipleri
  api/
    types.ts            alan modeli ve Api arayüzü (arka ucun sözleşmesi)
    index.ts            mock / http seçimi (VITE_API_MODE)
    mock/               sahte uygulama, sahte veritabanı, radyo yayın akışı
      data/             katalog, sözler (LRC), karakterler, istasyonlar, planlar, reklamlar
    http/httpApi.ts     gerçek API için taslak istemci ve önerilen REST uç noktaları
  auth/                 AuthProvider arayüzü ve sahte GTA World girişi
  player/               oynatıcı deposu (sıra, karıştır, tekrar, radyo, reklam), Web Audio motoru, LRC çözücü
  hooks/                okuma ve yazma kancaları (TanStack Query)
  layout/               kabuk, kenar çubuğu, oynatıcı çubuğu, tam ekran oynatıcı, pencereler
  pages/                ekranlar
  ui/                   ortak bileşenler, SVG ile üretilen kapaklar ve avatarlar
```

Ekranlar: giriş ve karakter seçimi, ana sayfa, arama, tür, label, sanatçı, yayın (presave ve geri sayım dahil), şarkı (sözler ve krediler), çalma listesi, beğenilen şarkılar, kütüphane, radyo, Premium mağazası, profil, sanatçı paneli, sıra, tam ekran oynatıcı ve senkron sözler.

## Markayı değiştirmek

- **Ad:** `src/config.ts` içindeki `APP_NAME`. Metinlerde bu ada Türkçe ek getirilmedi ("X'e", "X'ta" gibi); ad değişince cümleler bozulmaz.
- **Logo:** Soundloop logosu PNG'den vektöre çevrildi: `src/ui/art.tsx` içindeki `LogoMark` (büyük boyutlarda `glow` ile yeşil parıltı) ve `public/favicon.svg`.
- **Renkler:** `src/index.css` içindeki `@theme` bloğu. Vurgu yeşili (`--color-brand`) logodan alındı; resmi renk kodları varsa yalnızca bu blok değişir. `src/config.ts` içindeki `BRAND_PALETTE` kapaksız sayfaların başlık rengi.

## Gerçek arka uca geçiş

- `src/api/types.ts` içindeki `Api` arayüzü arka ucun sözleşmesi. Fastify tarafı aynı şekilleri döndürdüğünde arayüzde değişiklik gerekmez.
- `VITE_API_MODE=http` ve `VITE_API_URL` verildiğinde taslak HTTP istemcisi devreye girer. Henüz bir sunucu olmadığı için denenmedi.
- Tiplerden çıkan tablo önerisi: `users` (GTA World hesabı), `characters`, `artists` (sahibi olan karakter), `labels`, `releases` (durum: yayında / planlandı / incelemede / reddedildi), `tracks` (R2 anahtarı, LRC sözler), `credits`, `playlists` ve `playlist_tracks` (sıra numarasıyla), `likes`, `saved_releases`, `presaves`, `follows` (sanatçı, liste, karakter), `plays` (karakter, şarkı, bağlam, zaman), `subscriptions`, `stations` ve `station_schedule`, `artist_applications`, `ad_spots`.
- **Kimlik:** `src/auth/types.ts` içindeki `AuthProvider`. GTA World OAuth uygulama kaydı onaylanınca bu arayüzü uygulayan gerçek bir sağlayıcı yazılacak; kodun geri kalanı değişmez.
- **Ses:** `src/player/engine.ts` şimdilik tarayıcıda ton üretiyor. Gerçek sistemde R2'den gelen dosya bir `<audio>` öğesiyle çalınacak; depo motora yalnızca başlat, durdur, sar ve ses düzeyi komutları gönderiyor.
- **Radyo:** `src/api/mock/radioSchedule.ts` AzuraCast'in "now playing" yanıtını taklit ediyor (`NowPlaying` tipi). Canlı yayın, yayın akışındaki programdan anlaşılıyor.

## Prototipte sahte olanlar

- Giriş, ödeme (oyun içi bakiye ekranda düşer ama para hareketi yok), admin onayı ("Başvuruyu onayla (demo)" düğmesi), dosya yükleme (dosyalar hiçbir yere gitmez; yalnızca adları ve süreleri okunur).
- Sesler tarayıcıda üretilen tonlar; gerçek müzik dosyası yok.
- Fiyatlar örnek: Premium $2.500, Öğrenci $1.250 (aylık). `src/api/mock/data/world.ts` içinde.
- Sanatçılar, şarkılar, sözler, label'lar ve istasyonlar uydurma.

## Gizlilik notu

Herkese açık sayfalarda yalnızca karakter bilgisi görünür. GTA World hesap adı yalnızca hesabın sahibine, karakter seçimi ekranında gösterilir.

## Sonraki aşamalar

Fastify ve PostgreSQL arka uç, GTA World OAuth, R2'ye yükleme ve admin onayı, AzuraCast ve istasyon kiralama, Fleeca ile ödeme, Jam / arkadaş etkinliği / yıl sonu özeti, Caduceus entegrasyonu.

## Lisanslar

Barlow ve Barlow Condensed yazı tipleri SIL Open Font License ile dağıtılır (`src/assets/fonts/OFL-LICENSE.txt`). İkonlar lucide-react paketinden.

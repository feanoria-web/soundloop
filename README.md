# Soundloop — Tam Yığın Müzik Platformu

GTA World TR için sıfırdan geliştirilmiş, gerçek ses yükleme/akış (HTTP Range 206), 16 ön ayarlı Web Audio API ekolayzer, canlı `SLP-XXXX` Jam odaları, FM radyo (Icecast/AzuraCast + AutoDJ), çok karakterli hesap sistemi, Sanatçı Stüdyosu ve Yönetim Paneli barındıran tam yığın müzik platformu.

Veritabanı **%100 sıfır (boş)** olarak başlar; sahte/mock katalog veya sentetik ses yoktur. Kayıt olan **ilk hesap otomatik olarak Yönetici (`admin`)** yetkisi alır.

---

## Gereksinimler ve Çalıştırma

Node.js **22.5+** (önerilen **Node 24 LTS**, yerleşik `node:sqlite` desteği için) gerekir.

```bash
npm install
npm run dev          # Fastify API + WebSocket (:3000) ve Vite istemci (:5173) birlikte başlar
npm run build        # Sunucu + istemci TypeScript kontrolü ve dist/ üretim paketi
npm start            # Tek portta (:3000) API, WebSocket, yüklemeler ve dist/ SPA sunar
```

İsteğe bağlı ortam değişkenleri için `.env.example` dosyasını `.env` olarak kopyalayabilirsin:

- `PORT`: Sunucu portu (varsayılan `3000`)
- `DATA_DIR`: SQLite veritabanı (`soundloop.sqlite`) ve yerel yüklemelerin (`uploads/audio`, `uploads/images`) saklandığı klasör (varsayılan `./data`)
- `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`: Doldurulduğunda ses ve görsel dosyaları yerel disk yerine otomatik olarak Cloudflare R2 / S3 uyumlu depolamaya yüklenir
- `GTAW_CLIENT_ID`, `GTAW_CLIENT_SECRET`, `GTAW_REDIRECT_URI`: Doldurulduğunda 1. adımda **GTA World UCP ile Giriş Yap** OAuth 2.0 akışı otomatik etkinleşir

---

## İlk Kurulum Akışı

1. `npm run dev` ile sistemi başlat ve `http://localhost:5173` adresini aç.
2. Tanıtım sayfasından **Hemen Dinle / Giriş Yap** ekranına (`/giris`) geç; oluşturacağın **ilk hesap** otomatik olarak `admin` rolü alır.
3. 2. adımda (`/giris/karakter`) karakterini oluşturup seç.
4. **Yönetim Paneli** (`/yonetim`) üzerinden:
   - Müzik türlerini ve abonelik planlarını (tek tıkla başlangıç seti veya özel tanımlarla) ekle,
   - Plak şirketlerini (Label), FM radyo istasyonlarını (harici canlı yayın URL'si veya AutoDJ), reklam spotlarını ve öne çıkan vitrin kartlarını yönet,
   - Sanatçı başvurularını ve yüklenen yayınları ses önizlemesiyle onayla.
5. **Sanatçı Stüdyosu** (`/sanatci-paneli`) üzerinden:
   - Sanatçı başvurusu yap (yöneticiler anında kendi stüdyosunu açabilir),
   - Gerçek ses dosyalarını (`MP3`, `WAV`, `FLAC`, `OGG`, `M4A`) ve yüksek çözünürlüklü kapak görsellerini yükle,
   - **Canlı LRC Senkronlayıcı** ile şarkıyı dinlerken satırlara tıklayarak saniyesi saniyesine senkronize sözler oluştur.

---

## Mimari Özeti

```
server/
  index.ts              Fastify sunucusu, statik SPA sunumu ve HTTP Range (206) akışı
  config.ts             .env yükleyici ve dizin yapılandırması
  db.ts                 Yerleşik SQLite (WAL) şeması (%100 boş başlangıç)
  storage.ts            Yerel disk + AWS Signature V4 (Cloudflare R2 / S3) yükleme sürücüsü
  auth.ts               scrypt parola doğrulama, oturum anahtarları ve yetki katmanları
  serializers.ts        DTO dönüştürücüler ve deterministik AutoDJ radyo zamanlayıcısı
  ws.ts                 WebSocket sunucusu: SLP-XXXX canlı Jam odaları ve Looped cihaz senkronu
  routes/               auth, uploads, catalog, artist ve admin REST uç noktaları

src/
  api/                  Gerçek HTTP istemcisi, XHR yükleme ilerlemesi ve tip sözleşmeleri
  auth/                 2 adımlı hesap + çoklu karakter oturum yönetimi ve GTAW OAuth
  player/               HTML5 Audio + Web Audio API 5 bantlı / 16 ön ayarlı EQ motoru, Jam ve Looped senkronu
  pages/                Landing, Login, Home, Search, Jam, Radio, ArtistPanel, Admin, Store, Library...
  layout/ & ui/         Soundloop cam efektli (glassmorphism) kabuk, yüzen kapsül oynatıcı, 16-EQ penceresi
```

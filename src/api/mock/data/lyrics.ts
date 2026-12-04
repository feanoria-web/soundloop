/**
 * Sahte senkron sözler (LRC). Sözler bu prototip için yazıldı.
 * Zaman damgaları, satırları şarkı süresine yayan küçük bir yardımcıyla üretiliyor;
 * gerçek sistemde sanatçı LRC dosyasını kendisi yükleyecek.
 */

interface LrcOptions {
  /** Şarkı süresi (sn). */
  duration: number
  /** İlk satırın başlangıcı (sn). */
  start?: number
  /** Bölümler arası enstrümantal ara (sn). */
  gap?: number
  /** Sona bırakılan boşluk (sn). */
  tail?: number
}

function stamp(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec - m * 60
  return `[${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}]`
}

function lrc(opts: LrcOptions, blocks: string[][]): string {
  const start = opts.start ?? 10
  const gap = opts.gap ?? 6
  const tail = opts.tail ?? 14
  const lineCount = blocks.reduce((n, b) => n + b.length, 0)
  const available = opts.duration - start - tail - gap * (blocks.length - 1)
  const per = Math.min(6.5, Math.max(3.2, available / lineCount))
  const out: string[] = []
  let t = start
  blocks.forEach((block, bi) => {
    for (const line of block) {
      out.push(`${stamp(t)}${line}`)
      t += per
    }
    if (bi < blocks.length - 1) {
      out.push(`${stamp(t)}`)
      t += gap
    }
  })
  out.push(`${stamp(t + 1)}`)
  return out.join('\n')
}

const vinewoodPre = ['Söyle bana, söyle bana', 'Bu gece kim kalacak ayakta?']
const vinewoodChorus = [
  'Vinewood ışıkları yanıp sönüyor',
  'Adımı tabelalar ezberliyor',
  'Düşsem de kalkarım, bu benim rolüm',
  'Vinewood ışıkları, gece bizim',
]

const davisHook = [
  "Davis'ten selam, selam, selam",
  'Sokaklar bizi tanır, bizi tanır',
  "Davis'ten selam, selam, selam",
  'Işıklar yanınca bu şehir bizimdir',
]

const iskeleChorus = [
  'Del Perro İskelesi, dönme dolap dönüyor',
  'Biz durduğumuz yerde büyüyoruz',
  'Tuzlu rüzgâr saçlarında',
  'Hiçbir şey bitmiyor, sadece değişiyor',
]

const alamoChorus = [
  'Alamo Gölü, sen bilirsin',
  'Kim gitti, kim kaldı bu kasabada',
  'Sularında ay yüzer, ben beklerim',
  "Sandy Shores'ta bir adam, bir de bağlama",
]

const kanalChorus = ["Vespucci'de akşam olur", 'Su yavaş yavaş kararır', 'Ben bu şarkıyı söylerim', 'Belki rüzgâr sana taşır']

const darChorus = [
  'Bu şehir bana dar, bu şehir bana dar',
  "Vinewood'un ışıkları gönlümü yakar",
  'Herkes bir yıldız olmuş, ben sönük bir fener',
  'Bu şehir bana dar, bu gece kim bilir',
]

const dalgaChorus = [
  'Dalgalar bizi bekler, hadi, hadi',
  'Güneş batmadan bir kere daha',
  'Dalgalar bizi bekler, hadi, hadi',
  "Chumash'ta yaz hiç bitmez sanki",
]

const morChorus = ['Mor saat, ne gündüz ne gece', 'Mor saat, sen de uyanık mısın?', 'Tavanda yıldız çıkartmaları', 'Mor saat, bir şey söyle bana']

const sundayHook = [
  "It's an old school Sunday, let the bass roll slow",
  'Grove Street summer, everybody that we know',
  'Old school Sunday, nowhere else to be',
  "Just the sound of the city, and the city's in me",
]

/** Anahtar: şarkı id'si. */
export const LYRICS: Record<string, string> = {
  'vinewood-isiklari-1': lrc({ duration: 204 }, [
    ['Bulvarda sıra sıra taksiler', 'Her köşede bir yıldız, bir hikâye', 'Ben de bir bavulla indim bu şehre', 'Cebimde bir şarkı, aklımda bir sahne'],
    vinewoodPre,
    vinewoodChorus,
    ['Kapıda flaşlar, kırmızı halı', 'Gülümse dediler, ben de güldüm', 'Kimse bilmez perde inince', "Rockford'da bir balkonda yalnız söylediğim"],
    vinewoodPre,
    vinewoodChorus,
    ['Işıklar söner, şarkı kalır', 'Bu şehir beni hatırlar'],
  ]),

  'forum-drive-1': lrc({ duration: 176, start: 6, gap: 4 }, [
    ['Davis… Forum Drive… ses kontrol, bir iki'],
    [
      'Sabah altı otobüs, cebimde iki dolar',
      'Bu sokakta büyüdük, duvarlar bile konuşur',
      'Annemin duası arkamda, defterim yanımda',
      'Her durakta bir dize, her kavşakta bir hikâye',
      "'Sen yapamazsın' dediler, şimdi radyoda adım",
      "Davis'ten Los Santos'a uzanıyor inadım",
      'Kapüşon başımda, yağmur yağsa da dinmem',
      'Mikrofonu verin bana, bu şehri susturayım',
    ],
    davisHook,
    [
      "Grove'dan Strawberry'ye aynı hikâye",
      'Kirası geciken ev, bitmeyen bir bekleyiş',
      "Ama bak, beat'ler benim, sözler benim",
      'Kimseye borcum yok, bu ses benim emeğim',
    ],
    davisHook,
  ]),

  'tuzlu-su-1': lrc({ duration: 232 }, [
    ['Paslı korkuluklara yaslanmışız', 'Martılar çalıyor patatesimizi', "Sen 'biraz daha kalalım' diyorsun", 'Ben okyanusa bakıp susuyorum'],
    iskeleChorus,
    ['Bilet kuyruğunda eski bir şarkı', 'Kulaklıkta yarım kalan bir yaz', 'Sahil boyu yürürüz, ışıklar yanar', 'Bir gün buradan gideceğiz, biliyorsun'],
    iskeleChorus,
    ['Dönme dolap dönüyor', 'Dönüyor, dönüyor'],
  ]),

  'neon-otoyol-1': lrc({ duration: 252, start: 32, gap: 28, tail: 40 }, [
    ['Gece yarısı, otoyol bomboş', 'Farlar çiziyor şehrin haritasını'],
    ['Neon otoyol, götür bizi', 'Sabah olmadan, eve dönmeden'],
    ['Neon otoyol', 'Neon otoyol'],
  ]),

  'col-postasi-1': lrc({ duration: 224 }, [
    ['Karavanın kapısı gıcırdar her sabah', "Alamo Gölü'nde güneş tozla doğar", 'Bir kahve, bir eski radyo, bir de ben', 'Benim servetim bu çöl, bu uzun yol'],
    alamoChorus,
    ["Route 68'de kamyonlar geçer", 'Her biri rüzgâra bir mektup bırakır', 'Okuyamam hiçbirini ama bilirim', "Hepsi aynı şeyi söyler: 'Dön buraya'"],
    alamoChorus,
  ]),

  'kanal-kenarinda-1': lrc({ duration: 266, start: 14, gap: 10 }, [
    ['Kanal kenarında bir bank var', 'Üstünde iki fincan kahve', 'Biri benim, biri senin', 'Ama sen yine gelmedin, sevgilim'],
    kanalChorus,
    ['Kulübün ışıkları yanar', 'Piyanist bizim şarkıyı çalar', 'Herkes dans eder, ben dururum', 'Kapı her açıldığında dönüp bakarım'],
    kanalChorus,
    ['Belki rüzgâr…', 'sana taşır'],
  ]),

  'bu-sehir-bana-dar-1': lrc({ duration: 288, start: 16, gap: 10 }, [
    [
      'Gökdelenler göğü örttü, yıldız göremez oldum',
      'Taksimetre döner durur, ben yerimde saydım',
      'Cebimde bir mektup var, köşeleri buruşmuş',
      "'Oğlum ne zaman döneceksin' diye yazmış anam",
    ],
    darChorus,
    [
      'Arka koltukta herkes bir derdi anlatır',
      'Kimi sevdiğini kaybetmiş, kimi yolunu',
      'Ben dinlerim, susarım, aynadan bakarım',
      "Kimse sormaz şoföre, 'senin derdin ne' diye",
    ],
    darChorus,
    ['Bu şehir bana dar…'],
  ]),

  'dalgalar-bizi-bekler-1': lrc({ duration: 186, start: 8, gap: 4 }, [
    [
      'Sabah beşte uyandık, tahtalar arabanın üstünde',
      'Kahvaltı kumda, şarkılar radyoda',
      'Otoyol boyu camlar sonuna kadar açık',
      'Saçlarımız tuz kokuyor, kalbimiz hafif',
    ],
    dalgaChorus,
    [
      'Cankurtaran kulesinde eski bir radyo',
      'Bizim şarkımızı çalınca bağırırız',
      'Kim ne derse desin, bu bizim sahilimiz',
      'Kumda adımız yazılı, dalga silene kadar',
    ],
    dalgaChorus,
  ]),

  'mor-saat-1': lrc({ duration: 201 }, [
    ['Saat üçü yirmi geçiyor', 'Ekranın ışığı yüzümde', 'Yazıp yazıp siliyorum', "'Uyudun mu?' diye bir mesaj"],
    morChorus,
    ['Komşunun kedisi yine pencerede', 'Şehir uyuyor, ben uyuyamıyorum', 'Son görülme: iki dakika önce', 'Demek ki sen de buradasın'],
    morChorus,
    ['Mor saat…', 'Sen de uyanık mısın?'],
  ]),

  'sunday-on-grove-1': lrc({ duration: 217, start: 8, gap: 4 }, [
    [
      "Sunday mornin', sun creepin' through the blinds",
      'Mama on the porch with the oldies on her mind',
      "Lowriders bouncin' slow down the avenue",
      "Every block got a story, every story's true",
    ],
    sundayHook,
    [
      'Uncle at the grill with the radio up loud',
      "Little cousins on the curb, actin' all proud",
      'I wrote this on the bus with a pencil and a dream',
      "Now the whole block's singin' it, know what I mean",
    ],
    sundayHook,
  ]),

  'kalp-atisi-1': lrc({ duration: 218, start: 24, gap: 22, tail: 30 }, [
    ['Kalp atışı, bas gibi', "Pillbox'ta çatıdayız bu gece"],
    ['Işıkları söndür, sesi aç', 'Şehir aşağıda, biz yukarıda'],
    ['Kalp atışı', 'Kalp atışı', 'Güneş doğana kadar'],
  ]),
}

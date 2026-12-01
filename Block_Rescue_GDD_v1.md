# BLOCK RESCUE — Game Design Document (GDD)

**Sürüm:** 1.0  
**Tarih:** 2 Kasım 2026  
**Hedef:** Playable Factory başvurusu için özgün HTML5 playable portföy demosu  
**Dil:** Oyun ekranları İngilizce; proje belgeleri Türkçe/İngilizce olabilir  
**Kapsam:** Tek seviye, iki kreatif varyasyonu, responsive standalone HTML5 demo

## 1. Creative brief

- **Oyun adı:** Block Rescue: Save the Cat!
- **Tür:** Casual, block-placement puzzle + rescue-themed framing.
- **Tek cümlelik vaat:** Blokları doğru yerleştir, satırları temizle, üç kilidi aç ve kediyi kurtar.
- **Referans mekanik:** Geleneksel grid tabanlı satır/sütun temizlemeli block puzzle (doğrudan görsel/asset kopyalamadan).
- **Reklam hedefi:** İlk 2–3 saniyede kavranabilir, ilk hamlede pozitif geri bildirim veren, yaklaşık 20–30 saniyelik akış.
- **Portföy hedefi:** Ayrı core game logic, mobil pointer kontrolü, polished animation, responsive portrait/landscape, MRAID adapter, tek dosyalık offline export ve QA kanıtı.
- **Kapsam dışı:** Backend, skor tabloları, seviyeler, hesap sistemi, IAP, online analytics, oyun ekonomisi, save/load, procedural level generation, Unity, 3D physics.

## 2. Oyun kuralları

- 8×8 sabit grid. Hücreler boş/dolu ikili mantıkla tutulur; renk yalnızca görsel amaçlıdır.
- Alttaki tepside üç farklı parça aynı anda gösterilir: L-triomino (`L3`), yatay domino (`I2`), yatay tetromino (`I4`). Parçalar döndürülemez.
- Oyuncu bir parçayı tek parmakla sürükleyip bırakır. Tahta sınırlarını aşan veya dolu karelere çakışan konum geçersizdir; parça tepsiye döner.
- Geçerli yerleştirmede parça atılır; tamamlanan bütün satırlar ve sütunlar tek atomik hamlede tespit edilip temizlenir. Aynı kare iki kez sayılmaz.
- Temizlenen her satır/sütun bir kilit açar. Kilit ilerlemesi `min(3, clearedLineCountTotal)` şeklindedir.
- 3 kilit açıldığında oyun kazanılır; kedi kafesten çıkar, kutlama oynatılır, endcard görünür.
- Bütün parçalar tüketilip 3 kilit açılamazsa oyun kaybedilir. Tekrar oynama seçeneği sunulur.
- Hatalı (çakışan) sürüklemeler parça tüketmez. Ancak kurallara uygun, stratejik olarak yanlış yere bırakılmış parça geri alınmaz.
- Drag işlemi sırasında preview gerçek grid kurallarına göre yeşil/kırmızı gösterilir, invalid drop sessizce başarı sayılmaz.
- Başarı animasyonları sırasında input kilitlenir; çift pointer/down-up event'leri tek hamleye dönüşmez.

## 3. Deterministik seviye (0-index koordinatlar)

`#` dolu hücre, `.` boş hücre.

```text
r0 ........
r1 .##...#.
r2 #..##..#
r3 ...#..#.
r4 ##..####
r5 #####..#
r6 ....####
r7 .#...#..
```

Üç hedef hamle:

1. `L3`: `(r3,c2), (r4,c2), (r4,c3)` → `r4` satırı tamamlanır ve temizlenir.
2. `I2`: `(r5,c5), (r5,c6)` → `r5` satırı tamamlanır ve temizlenir.
3. `I4`: `(r6,c0), (r6,c1), (r6,c2), (r6,c3)` → `r6` satırı tamamlanır ve temizlenir.

Hamle sırası gösterim amaçlıdır. Oyuncunun üç parçayı farklı sırayla yerleştirmesi de oyun kurallarınca değerlendirilir. Her yerleştirme sonrasında satır ve sütunlar yeniden taranır. Verilen örnek çözüm programatik olarak kontrol edilmiştir; üç adımda 1+1+1 satır temizlenir ve hiçbir ekstra sütun tamamlanmaz.

**Öğretici:** İlk 2 saniyede L3 parçasına ve `r3 c2` / `r4 c2–3` konumuna looping ghost-hand ve target highlight; gerçek sürüklemede kaybolur. Tutorial tercihen ilk hamleye yönlendirir, oyuncu zorla otomatik hareket ettirilmez.

## 4. Ekran akışı

```mermaid
flowchart TD
 A[İlk kare: oyun tahtası + kedi + CTA sloganı] --> B[Ghost hand + sürükleme öğreticisi]
 B --> C[Drag: hedef ve geçerlilik önizlemesi]
 C --> D{Geçerli konum mu?}
 D -- Hayır --> E[Parça tepsiye döner]
 E --> C
 D -- Evet --> F[Parçayı grid'e yerleştir]
 F --> G[Satır ve sütunları atomik temizle]
 G --> H[Kilidi güncelle + FX]
 H --> I{3 kilit açıldı mı?}
 I -- Evet --> J[Kedi kurtuldu + kutlama]
 J --> K[Başarı endcard]
 I -- Hayır --> L{Parça kaldı mı?}
 L -- Evet --> C
 L -- Hayır --> M[Başarısızlık endcard]
 M --> N[Replay]
 K --> N
```

Önerilen aktif oynama akışı:

| Zaman (hedef) | Sahne | Beklenen his |
|---|---|---|
| 0–3 sn | Kedi kafeste; `SAVE THE CAT!`; 0/3 kilit; ghost hand | Problem anlaşıldı |
| 3–7 sn | İlk drag + başarılı satır temizleme | `Bunu yapabiliyorum` |
| 7–18 sn | Diğer parçalar; kilit patlamaları ve kısa olumlu tepkiler | İlerleme |
| 18–25 sn | 3. kilit + kurtarma animasyonu | Başarı |
| 25–30 sn | Sonuç + tek birincil CTA | Sonraki adım |

Bu süreler zorla tetiklenen başarı olayları değildir. Oyuncunun gerçek ilerlemesi sonucu belirler. Uzun hareketsizlikte (örn. 6 sn) hint tekrar edilir; 35–45 sn boyunca hiçbir ilerleme olmazsa açıkça adlandırılmış `TRY AGAIN`/etkileşime yönlendiren ekran kullanılabilir. Oyuncu henüz gameplay ile etkileşmediyse burada mağaza yönlendirme CTA'sı etkinleştirilmez; ilk dokunuş hiçbir zaman mağaza açmaz. Reklam görünür değilken zamanlayıcı durur.

## 5. UI / UX ve görsel sistem

### Portrait referansı: 390×844

- `safeTop` ve `safeBottom` ad network overlay + cihaz safe-area için layout tarafından ayrılır; bu alanlar sabit 0 kabul edilmez.
- Üst: `SAVE THE CAT!` + 3 kilit ikonu, ortada kurtarılacak karakterin net silueti.
- Orta: 8×8 grid; hücreler kolay okunabilir, minimum 36–42 CSS px hedef, viewport'a göre ölçeklenir.
- Alt: tek satırlı parça tepsisi; parmakla tutmaya uygun görünür hit area.
- Yanlış drop: yumuşak geri sıçrama; doğru drop: grid snap + line-clear + kısa particle burst.
- Kedi animasyonu: blink, kulak hareketi, kafesin açılması, küçük sevinç sıçraması. Ağır rig/physics yok.
- Fontlar yerel ve inline/subset; remote Google Font yok.

### Landscape

Sol: karakter/hedef alanı; orta: 8×8 grid; sağ: parça tepsisi. Grid'i dikey ekrana göre körlemesine küçültmek yerine layout yeniden konumlandırılır. UI güvenli alanda kalır.

### Görsel palet (öneri)

- Arka plan: `#EDF3FF`
- Grid çevresi: `#20355C`
- Dolu blok: `#438AD8` (parlak üst kenar)
- Geçerli hover: `#73D6A3`
- Geçersiz hover: `#FF837A`
- Kurtarma karakteri: şeftali/turuncu tonları, özgün siluet
- Kilit vurgusu: `#F6C65B`
- Metin: koyu lacivert, yüksek kontrast

Renk dışı feedback: valid/invalid için sınır çizgisi ve küçük ikon farkı; yalnızca kırmızı/yeşil ayrımına dayanma. İlk görünüm ses kapalıyken eksiksiz anlaşılır olmalı.

## 6. Teknik mimari

**Stack:** TypeScript (strict), PixiJS v8, Vite, Vitest (core tests), Playwright (smoke), WebGL renderer. PixiJS v8 `Application` async `init` kullanır.

```text
src/
  main.ts
  app/GameApp.ts
  config/creativeConfig.ts
  game/
    types.ts
    pieces.ts
    level01.ts
    GridEngine.ts
    GameSession.ts
  scenes/
    GameplayScene.ts
    ResultScene.ts
  ui/
    BoardView.ts
    PieceTrayView.ts
    RescueHudView.ts
    TutorialView.ts
  input/DragController.ts
  fx/EffectsController.ts
  platform/
    AdBridge.ts
    UnityMraidBridge.ts
    DemoBridge.ts
  layout/ResponsiveLayout.ts
  utils/Disposable.ts
tests/
  GridEngine.test.ts
  GameSession.test.ts
  level01.test.ts
  adBridge.test.ts
```

**Sorumluluklar:**
- `GridEngine`: render bağımsız grid state, collision, placement, line scan/clear. PixiJS import etmemeli.
- `GameSession`: toplam temizleme sayısı, lock progresyonu, win/loss, aktif piece ID'leri, işlem sırası.
- `DragController`: pointerdown/move/up/cancel, capture, screen-to-grid, doğru snap, drag offset, touch scroll prevention yalnız oyun alanında.
- `BoardView`, `PieceTrayView`, `RescueHudView`: state'i gösterir; iş kuralı uygulamaz.
- `GameplayScene`: state/render/input orkestrasyonu; tek hamlede birden fazla işlem yürütülmesini önler.
- `ResponsiveLayout`: `resize` ve orientation değişiminde safe-area-aware konumlama.
- `AdBridge`: görünürlük/start/pause ve açıkça tıklanmış CTA için platform sözleşmesi. Demo ile Unity MRAID'i ayırır.
- `creativeConfig`: tek yerden varyasyon (`A` / `B`), tutorial ve endcard metni, animasyon güçleri. İş kuralını varyant config ile bozma.

**Hamle işleme işlemi:** `validatePlacement -> commitPlacement -> collectFullRowsAndCols -> clearOnce -> updateLockProgress -> determineOutcome -> emitPureResult -> animate`. İş mantığında animasyon süresine bağlı mutable karar verilmez.

## 7. Platform ve export sözleşmesi

İlk hedef Unity Ads uyumlu üretim profili; başka ağlarda adapter değişebilir.

- Tek, minify edilmiş `index.html`, bütün görseller/font/script inline; **Unity Ads sınırı 5 MB altı**, iç kalite hedefi **1 MB** (zorunlu limit değil).
- Çalışma sırasında CDN, remote asset, XHR, fetch veya telemetry yok.
- Aynı build hem portrait hem landscape, `resize` ve orientation change'e dayanıklı.
- Gerçek Unity Ads webview'inde MRAID injected gelir; **manuel `mraid.js` yüklenmez**.
- Oyun `mraid.ready` ve görünür olma koşulundan sonra başlar; `viewableChange(false)` olduğunda oyun, animasyon saati, ses ve idle timer durur.
- CTA sadece açık kullanıcı dokunuşuyla ve gameplay etkileşiminden sonra `mraid.open(gerçek_store_url)` çağırır; ilk dokunuş redirect yapamaz.
- **Portföy demosu:** Henüz yayınlanmış gerçek oyun olmadığı için sahte App Store / Google Play linki kullanılmaz. `DemoBridge` üzerinde `Play Again` ve istenirse `View Source` gibi dürüst eylemler kullanılır; bunlar reklam ağı build'iyle karıştırılmaz.
- Başlangıç sessiz; ilk etkileşim sonrasında isteğe bağlı küçük sesler; sessizde anlaşılabilirlik zorunlu.
- Oyun alanında reklam ağı close button veya sahte işletim sistemi bildirimi çizilmez.

Referanslar:
- https://docs.unity.com/en-us/user-acquisition/creatives/specifications/playable
- https://playablefactory.com/blog/how-to-create-kickass-puzzle-playable-ads
- https://playablefactory.com/careers
- https://pixijs.com/8.x/guides/components/application

## 8. Test / kalite kapıları

**Unit tests (render olmadan):**
1. Başlangıç grid'i 8×8 doğrulaması; yalnız `#` / `.`.
2. Ekran dışına ve dolu kare üzerine bırakma reddedilir, parça tüketilmez.
3. Geçerli bırakma gereken hücreleri doldurur, kullanılan parça kaldırılır.
4. Tek satır temizlenir; aynı hamlede birden fazla tamamlanan satır ve sütun birlikte işlenir.
5. Kesişimdeki hücreler iki kez yanlış state güncellemesi yapmaz.
6. Örnek üç hamle `[L3,I2,I4]` sırasıyla r4/r5/r6 temizler ve `WIN` üretir.
7. Stratejik yanlış ama geçerli hamleler yapıldığında false win olmaz.
8. Son parça bittikten sonra hedef tamamlanmamışsa `LOSE` oluşur.
9. Aynı pointer event çift işlendiğinde double score/lock oluşmaz.
10. Restart deterministic başlangıç state'ini sıfırlar.

**E2E / manual:**
- İlk ekran yüklenir; browser console exception yok.
- Portrait (390×844, 375×667, 360×800), landscape (844×390, 667×375), dar ekran, resize/orientation ve DPI.
- Touch/pointer capture ve `pointercancel` davranışı, invalid drop, scroll, no-input timeout.
- Win/lose/replay sonradan ikinci kez bozulmadan oynanır.
- MRAID mock: `loading`, `ready`, visible true/false, visibility roundtrip, CTA click.
- `dist/index.html` `file://` ve basit HTTP preview'da dış kaynak olmadan çalışır.
- Bundle analysis: tek HTML, byte count raporu, remote URL ve import path kalmadı.
- Gerçek mobil cihaz testleri: mid-range Android + mümkünse iOS Safari/WebView.

**Performans hedefleri (kabul eşiği değil, hedef):** 60 fps tipik cihazda, ilk input gecikmesi hissedilmeyecek düzeyde, mümkünse 1 MB altında export. Ölçüm yokken başarı iddiası yazılmaz.

## 9. Codex'e bölünecek aşamalar ve çıkış kriterleri

| Aşama | Görev | Çıkış kriteri |
|---|---|---|
| P0 | GDD sabitle, repo + config + strict TS + tests | `npm run build`, `npm run test` başlangıçta geçiyor |
| P1 | Headless grid engine ve deterministik Level01 | Yukarıdaki 10 logic senaryosu geçiyor; PixiJS bağımlılığı yok |
| P2 | PixiJS board + piece tray + gerçek drag-drop | Mouse/touch ile doğru/yanlış drop, ghost preview, responsive test |
| P3 | Cat/cage, lock HUD, tutorial, FX, win/lose/endcard | Sonuçlar state'e bağlı; replay çalışıyor; animasyon input kilidi |
| P4 | AdBridge, visibility, idle timeout, tek HTML export | Offline single-file, 5 MB altı, Unity MRAID lifecycle QA |
| P5 | Creative A/B + playtest + README + kısa video | İki ayrı varyant, QA raporu, canlı demo ve kaynak kodu |

Her aşamadan sonra Codex: `değiştirilen dosyalar`, `test komutları ve sonuçları`, `şu anki bilinen sorunlar`, `bir sonraki aşamaya geçiş için onay` raporu verir. Tek promptla bütün fazları birden kodlamaz.

## 10. Kreatif varyasyonlar

- **A / Rescue:** Kedi ve üç kilit görünür. `SAVE THE CAT!` hook; pozitif başarı vurgusu.
- **B / Near Miss:** Aynı temel bulmaca, oyuncuyu son üç parçalık çözümle karşılayan meydan okuma görünümü, `ONLY 3 MOVES!` hook; görsel vurgu ve tutorial metni değişir. Değişimin yalnız config kaynaklı olmasına dikkat edilir. A/B analizi için gerçek kampanya verisi olmadığından performans üstünlüğü iddia edilmez.

## 11. Portföy teslimleri

- `README.md`: hedef, kontrol, çözüm, ekran görüntüleri, teknik kararlar, testler, paket boyutu, demo vs reklam build farkı.
- İki varyant için tarayıcı demosu (gerçek erişim testinden sonra bağlantı paylaşılır).
- `dist/index.html` offline playable.
- Kaynak kod + testler + QA notları.
- Her varyant için ~20–30 saniyelik kısa ekran kaydı.
- Varlıklar özgün veya açık lisanslı; lisanslar `ASSETS.md` içinde.

## 12. Codex ilk görev (yalnız P0/P1)

```text
You are implementing Block Rescue, a professional HTML5 playable-ad portfolio project.
Read Block_Rescue_GDD_v1.md completely before writing code.
Only implement P0 and P1 in this iteration. Do not implement PixiJS scenes, art, audio, MRAID, end cards, or extra mechanics yet.

Stack: TypeScript strict + Vite + Vitest. Create a minimal maintainable project structure. Design a rendering-independent GridEngine and GameSession.
The level is an 8x8 fixed board with these rows:
........
.##...#.
#..##..#
...#..#.
##..####
#####..#
....####
.#...#..

Pieces: L3 [(0,0),(1,0),(1,1)] represented with row/column offsets relative to its topmost/leftmost anchor; I2 [(0,0),(0,1)]; I4 [(0,0),(0,1),(0,2),(0,3)]. No rotation. Example placement:
L3 at anchor r3 c2, I2 at r5 c5, I4 at r6 c0.
All lines completed during a single placement should clear atomically. Each cleared line opens one lock; win at 3 locks. Any invalid placement must be rejected without consuming a piece. All pieces consumed without unlocking 3 locks means lose.

Write comprehensive tests for bounds, occupied-cell collisions, row/column simultaneous clear, invalid placements, win, loss, reset, and the exact deterministic example solution.
Use simple, explicit code: avoid premature abstractions and external game frameworks. Do not add source files unrelated to these phases. Do not add agent-instruction or AI-attribution files.
Run the tests and production build, report exact results and list modified files. STOP after P1 and wait for my review. Do not claim tests passed unless they actually ran.
```

## 13. Kararlar ve riskler

1. **Sahte reklam vaadi riski:** Başka bir yayındaki oyunun markası/asset'i kullanılmaz; kendi orijinal kurtarma konseptimizi koruruz. Portföy demosunda gerçek store CTA yoktur.
2. **UI yığılması:** Kedi, 3 kilit, board ve tepsi dışındaki dekor azaltılır; first interaction her şeyden önceliklidir.
3. **Aşırı mühendislik:** OOP sınıfları yalnız gerçek ayrı sorumluluk olduğunda kullanılır; DI container, ECS, generic state machines yoktur.
4. **Rastgele çözümsüz puzzle:** Tamamen deterministik Level01 ve otomatik test kullanılır.
5. **Reklam ağları arası uyumsuzluk:** İlk gerçek export hedefi Unity Ads; diğer ağların CTA ve paket kuralları ayrı adapter/export gerektirir.
6. **Oyun süresi:** 20–30 saniye tasarım hedefidir, gerçek kullanıcı süreleri test edilmeden doğrulanmış metrik kabul edilmez.

# Dozi'yi TestFlight'a, App Store'a ve Android'e yüklemek

Dozi'nin telefon uygulaması (Expo / React Native) bu klasörde. Mantık (ilaç verisi, hatırlatma kuralları,
çeviriler) web uygulamasıyla ortaktır: `../js` olduğu gibi pakete girer (`metro.config.js`). Ekranlar
React Native ile yazılı. Reklam, hesap ve sunucu yoktur; hatırlatmalar telefonun kendi bildirimleridir (alınmayan doz için saat başı tekrar da dahil, Ayarlar'dan kapatılır).

```bash
cd app
npm install
npx expo start          # telefonda Expo Go ile ya da geliştirme build'iyle dene
npx expo export --platform android   # her şeyin derlendiğini denetler (ios için de aynısı)
```

## Bir kerelik hazırlık (iPhone)

1. **Apple Developer hesabı** (yıllık 99$): aynı hesap sınırsız uygulamaya yeter.
2. **App Store Connect'te uygulama kaydı:** My Apps → **+** → New App. Platform iOS, ad **Dozi**,
   Bundle ID **com.mifarosa.dozi**, SKU `dozi`.
3. Bilgisayarda: `cd app && npm install` ve `npx eas-cli login` (expo.dev hesabın), sonra bir kez
   `npx eas-cli init` (projeyi hesaba bağlar, `app.json`'a `extra.eas.projectId` yazar).
4. Kayıt açılınca **App Information → Apple ID** (sayı) alanını `eas.json` →
   `submit.production.ios.ascAppId` olarak ekle.

## Derleme ve yükleme

```bash
cd app
npx eas-cli build -p ios --profile production --auto-submit   # TestFlight'a kadar gider
```

GitHub'da almak için (EAS kotasını harcamaz): Actions → **iOS build** / **Android build** → Run workflow.
Gerekli gizli değişken: `EXPO_TOKEN` (expo.dev → Access tokens). Anahtarı kimseye gönderme, koda yazma.
Android deneme APK'sı: Actions → Android build → `preview` → Artifacts → `dozi-android-preview`.

## Güncellemeler

OTA yok: her değişiklik yeni build ve yeni inceleme ister (Apple kural 2.5.2).

## Apple incelemesi için notlar

- **Sağlık uygulaması:** ayarlar ekranında "tıbbi tavsiye değildir" uyarısı var. Açıklamada da yaz.
- **"Bana kahve ısmarla" bağlantısı** iOS sürümünde **yok** (dijital bağış için Apple uygulama içi satın alma ister).
- **Gizlilik:** veri yalnızca telefonda. Hesap yok, izleme yok, reklam yok. "App Privacy" formunda
  "Data Not Collected" seç. Yine de bir gizlilik politikası adresi gerekir.
- Bildirim izni yalnızca yerel hatırlatmalar içindir.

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

## Hesap girişi ve bulut yedeği (web ile aynı)

Telefon uygulaması web uygulamasıyla aynı Firebase projesini (`dozi-27dd5`) ve aynı belgeyi (`users/<uid>`) kullanır;
aynı Google hesabıyla girince veriler iki yerde de aynı olur. Giriş istemeyen kişi uygulamayı girmeden kullanır.

- **Apple ile giriş:** Apple, başka bir giriş sunan uygulamada bunu da ister. Kodda hazır. Gerekenler: Apple Developer'da
  `com.mifarosa.dozi` için _Sign in with Apple_ (EAS ilk derlemede açar) ve Firebase konsolunda _Authentication →
  Sign-in method → Apple_ etkin olmalı.
- **Google ile giriş:** Firebase projesinin üç kimliği `app/auth-config.json`'a yazılır (hiçbiri gizli değildir):
  `googleWebClientId` (Authentication → Sign-in method → Google → Web SDK yapılandırması), `googleIosClientId` ve
  `googleIosUrlScheme` (Firebase'e iOS uygulaması `com.mifarosa.dozi` olarak eklenince indirilen
  `GoogleService-Info.plist` içindeki `CLIENT_ID` ve `REVERSED_CLIENT_ID`). Android için Firebase'e Android uygulaması
  (`com.mifarosa.dozi`) ve imza anahtarının SHA-1 parmak izi eklenir. Kimlikler boşken Google düğmesi görünmez.
  `.plist` dosyasının kendisi depoya girmez.
- **Hesabı silme:** Ayarlar'da var (Apple şartı). Yeniden giriş ister, buluttaki belgeyi ve hesabı siler; telefondaki
  ilaçlar kalır.
- Firestore kuralları (`../firestore.rules`) zaten yalnızca kişinin kendi belgesine izin verir.

## Bildirimler

Hepsi telefonun kendi bildirimleri, sunucu yok: hatırlatma saatleri, alınmayan doz için saat başı tekrar (Ayarlar'dan
kapatılır) ve "iki gün üst üste aldın, bugün de alacak mısın?" sorusu. Plan her veri değişikliğinde ve uygulama öne
geldiğinde yeniden kurulur; bugün ve yarın için tekrarlar ve soru, 6 gün için hatırlatmalar planlanır.

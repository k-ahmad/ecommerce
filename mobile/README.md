# NovaStore Mobile App (Expo / React Native)

Yeh app live backend (`https://novastore-api.vercel.app/api`) se judi hui hai.
Customer aur Admin dono screens is mein hain.

## Apne Mac par chalane ka tareeqa

1. Phone mein **Expo Go** app install karein (Google Play se).
2. Mac ke terminal mein:
   ```bash
   cd mobile
   npm install
   npx expo start
   ```
3. Terminal mein QR code aayega. Expo Go kholein aur **Scan QR code** se scan karein.
   (Phone aur Mac ek hi WiFi par hone chahiye.)
4. Agar connect na ho: `npx expo start --tunnel` chalayein.

## Backend ka address badalna

Default live server hai. Apna local backend istemal karna ho to `mobile/.env` banayein:

```
EXPO_PUBLIC_API_URL=http://192.168.X.X:5002/api
```

(`192.168.X.X` aap ke Mac ka IP hai, `localhost` phone par kaam nahi karta.)

## Folder

- `src/app/` — screens (har file ek screen hai)
  - `(tabs)/` Home, Shop, Wishlist, Cart, Account
  - `product/[id]`, `checkout`, `orders/`, `login`, `register`, `forgot-password`, `contact`
  - `admin/` Dashboard, Orders, Products, Categories, Coupons, Customers, Messages
- `src/context/` login, cart (har user ka alag), wishlist
- `src/lib/api.ts` backend se baat karne ka code
- `src/constants/theme.ts` rang

## Aage: APK banana (baad mein)

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

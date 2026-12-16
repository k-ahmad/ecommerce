# NovaStore Mobile App (Expo / React Native)

This app is connected to the live backend (`https://novastore-api.vercel.app/api`).
It contains both the Customer and the Admin screens.

## Running it on your Mac

1. Install the **Expo Go** app on your phone (from Google Play).
2. In the Mac terminal:
   ```bash
   cd mobile
   npm install
   npx expo start
   ```
3. A QR code appears in the terminal. Open Expo Go and use **Scan QR code**.
   (Your phone and Mac must be on the same WiFi.)
4. If it won't connect, run `npx expo start --tunnel`.

## Changing the backend address

By default the live server is used. To use your own local backend, create `mobile/.env`:

```
EXPO_PUBLIC_API_URL=http://192.168.X.X:5002/api
```

(`192.168.X.X` is your Mac's IP address; `localhost` does not work on a phone.)

## Folders

- `src/app/` — screens (each file is one screen)
  - `(tabs)/` Home, Shop, Wishlist, Cart, Account
  - `product/[id]`, `checkout`, `orders/`, `login`, `register`, `forgot-password`, `contact`
  - `admin/` Dashboard, Orders, Products, Categories, Coupons, Customers, Messages
- `src/context/` login, cart (separate for each user), wishlist
- `src/lib/api.ts` code that talks to the backend
- `src/constants/theme.ts` colours

## Next: building the APK (later)

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

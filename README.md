# Blind Song Scanner

QR code scanner web application for playing Spotify songs without revealing
their identity:

- Sign in with Spotify.
- Scan a QR code containing a Spotify track link.
- Play the track without displaying its title, artist, or artwork.
- Scan another song when ready.

The scanner uses Spotify's Authorization Code with PKCE flow and Web Playback
SDK. No Spotify client secret or backend is used. A Spotify Premium account is
required for playback.

## Spotify developer app setup

1. Sign in to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
   and create an application.
2. In the app settings, add the exact local redirect URI
   `http://127.0.0.1:5173/` and your production HTTPS URI, for example
   `https://your-project.vercel.app/`. The URI must match exactly, including
   its trailing slash. Spotify does not accept `localhost`; use the explicit
   loopback IP for local development.
3. Copy the app's **Client ID**. It is a public identifier, not a client
   secret. Do not put a client secret in this frontend application.
4. If the app is in development mode, add your Spotify account under the app's
   **Users Management** settings. Spotify currently allows up to five
   development-mode users, and the app owner must have Premium. The account
   using playback also needs an eligible Premium subscription.
5. Grant the requested permissions at sign-in. They enable browser streaming
   and playback control.

Spotify's development-mode restrictions apply even if login itself succeeds:
accounts not on the app's allowlist can receive API `403` responses.

## Run locally

```sh
npm install
cp .env.example .env
```

Set the values in `.env`:

```dotenv
VITE_SPOTIFY_CLIENT_ID=your_spotify_client_id
VITE_SPOTIFY_REDIRECT_URI=http://127.0.0.1:5173/
```

Then start the local Vite server:

```sh
npm run dev
```

Open `http://127.0.0.1:5173/`, sign in, and allow camera access when prompted.
Keep the redirect URI in `.env` and the Spotify dashboard identical. The
`.env` file is ignored by Git.

## Deploy to Vercel

1. Push this repository to your GitHub account and import it in Vercel.
2. Select the **Vite** framework preset. Vercel normally detects it
   automatically. The build command is `npm run build`; the output directory
   is `dist`. No custom `vercel.json` or backend is needed.
3. Choose the production URL you will keep using (or connect a stable custom
   domain), then add that exact HTTPS URL with a trailing slash as a redirect
   URI in Spotify's app settings. The root URL works as the OAuth callback;
   the application processes the query parameters in the browser.
4. In Vercel, add these environment variables for the **Production**
   environment:

   ```text
   VITE_SPOTIFY_CLIENT_ID=your_spotify_client_id
   VITE_SPOTIFY_REDIRECT_URI=https://your-project.vercel.app/
   ```

   Replace the example hostname with your stable Vercel production URL. These
   Vite variables are included in browser code at build time; the Client ID is
   public and must never be replaced with a client secret.
   Preview deployments need their own exact Spotify redirect URI and matching
   Preview environment value; avoid dynamic preview URLs for normal use.
5. Redeploy after adding or changing environment variables. Environment
   changes do not update a deployment that has already been built.
6. Open the production HTTPS URL on your phone, sign in with the allowlisted
   Spotify Premium account, and grant camera access. HTTPS is required for
   mobile camera access. If Spotify/browser autoplay restrictions prevent the
   automatic start, tap **Play** on the scanner page.

Vercel's default SPA handling serves the application for the root OAuth
callback. Do not use a preview deployment as the registered redirect unless
you intend to keep that exact preview URL.

## Playback and troubleshooting

- **Configuration message on page:** Set both Vite environment variables and
  redeploy/restart. The redirect URI must be HTTPS in production and must
  exactly match the Spotify dashboard.
- **Spotify sign-in denied or cannot be verified:** Try logging in again and
  approve the request. The app validates OAuth `state`; stale authorization
  tabs are rejected.
- **HTTP 401:** The token expired or Spotify rejected it. Tokens are refreshed
  automatically; log out and sign in again if the error continues.
- **HTTP 403:** Confirm the account is allowlisted in development mode, has an
  eligible Premium plan, and granted playback permissions. Spotify's app
  owner must also have Premium while the app remains in development mode.
- **HTTP 404 / no device:** Keep the page open and make sure the browser player
  has connected. Open Spotify and select the **Blind Song Scanner** browser
  device, then retry. The Spotify Web Playback SDK supports mobile Safari and
  Chrome, but iOS may require a user gesture after playback is transferred.
- **HTTP 429:** Wait before making another playback request.
- **Camera unavailable:** Use the deployed HTTPS site, allow camera access in
  the browser, and reload if permission was previously denied.
- **Still not playing:** Spotify playback requires Premium and Spotify's
  development-mode allowlist. Check the browser's displayed error and verify
  the registered redirect and granted scopes. The app does not show track
  metadata in its interface.

## Checks

```sh
npm test
npm run lint
npm run build
```

The automated tests cover Spotify QR parsing, OAuth URL/state construction,
and playback error messages. Real Spotify login, token refresh against
Spotify, camera permissions, live playback, and phone/browser behavior require
your own Spotify app/account and device.

## Screenshots

<img align="left" src="screenshots/log_in_screen.jpeg" height="700px" alt="Log in screen" />
<img align="left" src="screenshots/scanning.jpeg" height="700px" alt="Scanning" />
<img align="left" src="screenshots/start_screen.jpeg" height="700px" alt="Start screen" />
<img align="left" src="screenshots/playing_track.jpeg" height="700px" alt="Playing a track" />
<img align="left" src="screenshots/invalid_code.jpeg" height="700px" alt="Invalid QR code" />

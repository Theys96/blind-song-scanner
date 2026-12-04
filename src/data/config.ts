export const SPOTIFY_CLIENT_ID =
  import.meta.env.VITE_SPOTIFY_CLIENT_ID?.trim() ?? "";
export const SPOTIFY_REDIRECT_URI =
  import.meta.env.VITE_SPOTIFY_REDIRECT_URI?.trim() ?? "";

export function getSpotifyConfigurationError(): string | null {
  if (!SPOTIFY_CLIENT_ID) {
    return "Set VITE_SPOTIFY_CLIENT_ID in your local .env file or deployment environment.";
  }

  if (!SPOTIFY_REDIRECT_URI) {
    return "Set VITE_SPOTIFY_REDIRECT_URI to this app's exact Spotify callback URL.";
  }

  let redirect: URL;
  try {
    redirect = new URL(SPOTIFY_REDIRECT_URI);
  } catch {
    return "VITE_SPOTIFY_REDIRECT_URI must be a valid absolute URL.";
  }

  const isLoopback =
    redirect.protocol === "http:" &&
    (redirect.hostname === "127.0.0.1" || redirect.hostname === "[::1]");

  if (redirect.hostname === "localhost") {
    return "Spotify does not allow localhost redirect URIs. Use http://127.0.0.1 for local development.";
  }

  if (redirect.protocol !== "https:" && !isLoopback) {
    return "The Spotify redirect URI must use HTTPS, except for explicit loopback IPs during local development.";
  }

  return null;
}

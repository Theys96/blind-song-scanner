export const SPOTIFY_SCOPES = [
  "streaming",
  "user-read-private",
  "user-read-email",
  "user-read-playback-state",
  "user-modify-playback-state",
].join(" ");

const SPOTIFY_TRACK_ID = /^[A-Za-z0-9]{22}$/;

export interface StoredSpotifyToken {
  accessToken: string;
  expiresAt: number;
  refreshToken: string | null;
}

export function normalizeSpotifyTokenResponse(
  value: unknown,
  existingRefreshToken: string | null,
  now: number,
): StoredSpotifyToken {
  if (!value || typeof value !== "object") {
    throw new Error("Spotify returned an invalid token response.");
  }

  const response = value as Record<string, unknown>;
  if (
    typeof response.access_token !== "string" ||
    typeof response.expires_in !== "number" ||
    !Number.isFinite(response.expires_in)
  ) {
    throw new Error("Spotify returned an invalid token response.");
  }

  return {
    accessToken: response.access_token,
    expiresAt: now + response.expires_in * 1000,
    refreshToken:
      typeof response.refresh_token === "string" && response.refresh_token
        ? response.refresh_token
        : existingRefreshToken,
  };
}

export function isSpotifyAccessTokenFresh(
  accessToken: string | null,
  expiresAt: number,
  now: number,
  bufferMs: number,
): boolean {
  return Boolean(
    accessToken && Number.isFinite(expiresAt) && expiresAt - now > bufferMs,
  );
}

export function parseSpotifyTrackUri(value: string): string | null {
  const input = value.trim();
  const uriMatch = /^spotify:track:([A-Za-z0-9]{22})$/.exec(input);
  if (uriMatch) {
    return `spotify:track:${uriMatch[1]}`;
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || url.hostname !== "open.spotify.com") {
    return null;
  }

  const path = url.pathname.split("/").filter(Boolean);
  if (path[0]?.startsWith("intl-")) {
    path.shift();
  }

  const id = path[1];
  if (
    path.length !== 2 ||
    path[0] !== "track" ||
    !id ||
    !SPOTIFY_TRACK_ID.test(id)
  ) {
    return null;
  }

  return `spotify:track:${id}`;
}

export function createSpotifyAuthorizationUrl(
  clientId: string,
  redirectUri: string,
  state: string,
  codeChallenge: string,
): string {
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: SPOTIFY_SCOPES,
    redirect_uri: redirectUri,
    state,
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
  }).toString();
  return url.toString();
}

export function isSpotifyOAuthStateValid(
  expectedState: string | null,
  receivedState: string | null,
): boolean {
  return Boolean(
    expectedState && receivedState && expectedState === receivedState,
  );
}

export function createSpotifyPlaybackRequest(
  trackUri: string,
  deviceId: string,
  accessToken: string,
): { url: string; init: RequestInit } {
  return {
    url: `https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(deviceId)}`,
    init: {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ uris: [trackUri] }),
    },
  };
}

export function playbackErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return "Spotify authorization expired or was rejected. Log out and sign in again.";
    case 403:
      return "Spotify denied playback. Check your Premium subscription, granted permissions, and that your account is on this app's development-mode user allowlist.";
    case 404:
      return "Spotify could not find a playback device. Open Spotify and select the Blind Song Scanner device, then try Play again.";
    case 429:
      return "Spotify is rate limiting playback requests. Wait a moment, then try again.";
    default:
      return `Spotify could not start playback (HTTP ${status}). Please try again.`;
  }
}

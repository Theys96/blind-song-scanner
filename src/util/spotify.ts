import {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_REDIRECT_URI,
  getSpotifyConfigurationError,
} from "../data/config.ts";
import {
  createSpotifyPlaybackRequest,
  createSpotifyAuthorizationUrl,
  isSpotifyAccessTokenFresh,
  isSpotifyOAuthStateValid,
  normalizeSpotifyTokenResponse,
  playbackErrorMessage,
} from "./spotifyCore.ts";
import { base64encode, generateRandomString, sha256 } from "./functions.ts";

const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
const ACCESS_TOKEN_KEY = "spotifyAccessToken";
const ACCESS_TOKEN_EXPIRES_KEY = "spotifyAccessTokenExpiresAt";
const REFRESH_TOKEN_KEY = "spotifyRefreshToken";
const CODE_VERIFIER_KEY = "spotifyCodeVerifier";
const OAUTH_STATE_KEY = "spotifyOAuthState";
const TOKEN_EXPIRY_BUFFER_MS = 60_000;

let refreshRequest: Promise<string> | null = null;

function assertSpotifyConfiguration(): void {
  const error = getSpotifyConfigurationError();
  if (error) {
    throw new Error(error);
  }
}

function clearOAuthState(): void {
  window.sessionStorage.removeItem(OAUTH_STATE_KEY);
  window.sessionStorage.removeItem(CODE_VERIFIER_KEY);
}

function clearCallbackParameters(): void {
  const callbackUrl = new URL(window.location.href);
  callbackUrl.searchParams.delete("code");
  callbackUrl.searchParams.delete("state");
  callbackUrl.searchParams.delete("error");
  callbackUrl.searchParams.delete("error_description");
  window.history.replaceState(
    {},
    document.title,
    `${callbackUrl.pathname}${callbackUrl.search}${callbackUrl.hash}`,
  );
}

function storeTokenResponse(data: unknown): string {
  const stored = normalizeSpotifyTokenResponse(
    data,
    window.localStorage.getItem(REFRESH_TOKEN_KEY),
    Date.now(),
  );

  window.localStorage.setItem(ACCESS_TOKEN_KEY, stored.accessToken);
  window.localStorage.setItem(
    ACCESS_TOKEN_EXPIRES_KEY,
    String(stored.expiresAt),
  );
  if (stored.refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, stored.refreshToken);
  }

  return stored.accessToken;
}

async function requestToken(body: URLSearchParams): Promise<string> {
  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  let data: unknown = {};
  try {
    data = await response.json();
  } catch {
    if (response.ok) {
      throw new Error("Spotify returned an unreadable token response.");
    }
  }

  if (!response.ok) {
    const description =
      data &&
      typeof data === "object" &&
      "error_description" in data &&
      typeof data.error_description === "string"
        ? `: ${data.error_description}`
        : "";
    throw new Error(
      `Spotify token request failed (HTTP ${response.status})${description}`,
    );
  }

  return storeTokenResponse(data);
}

export async function beginSpotifyAuthorization(): Promise<void> {
  assertSpotifyConfiguration();
  const verifier = generateRandomString(64);
  const state = generateRandomString(32);
  const challenge = base64encode(await sha256(verifier));

  window.sessionStorage.setItem(CODE_VERIFIER_KEY, verifier);
  window.sessionStorage.setItem(OAUTH_STATE_KEY, state);
  window.location.assign(
    createSpotifyAuthorizationUrl(
      SPOTIFY_CLIENT_ID,
      SPOTIFY_REDIRECT_URI,
      state,
      challenge,
    ),
  );
}

export async function processSpotifyCallback(): Promise<string | null> {
  const callback = new URLSearchParams(window.location.search);
  const code = callback.get("code");
  const error = callback.get("error");
  if (!code && !error) {
    return null;
  }

  const expectedState = window.sessionStorage.getItem(OAUTH_STATE_KEY);
  const receivedState = callback.get("state");
  const verifier = window.sessionStorage.getItem(CODE_VERIFIER_KEY);
  clearOAuthState();
  clearCallbackParameters();

  if (!isSpotifyOAuthStateValid(expectedState, receivedState)) {
    return "Spotify sign-in could not be verified. Please try logging in again.";
  }

  if (error) {
    return error === "access_denied"
      ? "Spotify authorization was denied. Allow access to continue."
      : `Spotify sign-in failed (${error}). Please try again.`;
  }

  if (!code || !verifier) {
    return "Spotify sign-in did not return a usable authorization code. Please try again.";
  }

  try {
    assertSpotifyConfiguration();
    await requestToken(
      new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: SPOTIFY_REDIRECT_URI,
        client_id: SPOTIFY_CLIENT_ID,
        code_verifier: verifier,
      }),
    );
    return null;
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "Spotify sign-in failed. Please try again.";
  }
}

async function refreshSpotifyAccessToken(): Promise<string> {
  if (refreshRequest) {
    return refreshRequest;
  }

  const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    throw new Error("Spotify sign-in has expired. Please log in again.");
  }

  assertSpotifyConfiguration();
  refreshRequest = requestToken(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: SPOTIFY_CLIENT_ID,
    }),
  ).finally(() => {
    refreshRequest = null;
  });
  return refreshRequest;
}

export async function getValidSpotifyAccessToken(): Promise<string | null> {
  const accessToken = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  const expiresAt = Number(
    window.localStorage.getItem(ACCESS_TOKEN_EXPIRES_KEY),
  );

  if (
    isSpotifyAccessTokenFresh(
      accessToken,
      expiresAt,
      Date.now(),
      TOKEN_EXPIRY_BUFFER_MS,
    )
  ) {
    return accessToken;
  }

  if (!window.localStorage.getItem(REFRESH_TOKEN_KEY)) {
    if (accessToken) {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY);
      window.localStorage.removeItem(ACCESS_TOKEN_EXPIRES_KEY);
    }
    return null;
  }

  return refreshSpotifyAccessToken();
}

export async function startSpotifyPlayback(
  trackUri: string,
  deviceId: string,
): Promise<void> {
  let accessToken = await getValidSpotifyAccessToken();
  if (!accessToken) {
    throw new Error("Spotify sign-in has expired. Please log in again.");
  }

  const requestPlayback = (token: string) => {
    const request = createSpotifyPlaybackRequest(trackUri, deviceId, token);
    return fetch(request.url, request.init);
  };

  let response = await requestPlayback(accessToken);
  if (response.status === 401) {
    accessToken = await refreshSpotifyAccessToken();
    response = await requestPlayback(accessToken);
  }

  if (!response.ok) {
    throw new Error(playbackErrorMessage(response.status));
  }
}

export function logoutSpotify(): void {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(ACCESS_TOKEN_EXPIRES_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  clearOAuthState();
}

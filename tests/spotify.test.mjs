import assert from "node:assert/strict";
import test from "node:test";
import {
  createSpotifyPlaybackRequest,
  createSpotifyAuthorizationUrl,
  isSpotifyAccessTokenFresh,
  isSpotifyOAuthStateValid,
  normalizeSpotifyTokenResponse,
  parseSpotifyTrackUri,
  playbackErrorMessage,
} from "../src/util/spotifyCore.ts";

test("parses standard and localized Spotify track links into track URIs", () => {
  const id = "4PTG3Z6ehGkBFwjybzWkR8";

  assert.equal(
    parseSpotifyTrackUri(`https://open.spotify.com/track/${id}?si=example`),
    `spotify:track:${id}`,
  );
  assert.equal(
    parseSpotifyTrackUri(`https://open.spotify.com/intl-de/track/${id}`),
    `spotify:track:${id}`,
  );
  assert.equal(
    parseSpotifyTrackUri(`spotify:track:${id}`),
    `spotify:track:${id}`,
  );
});

test("rejects non-track links, invalid IDs, and untrusted hosts", () => {
  assert.equal(
    parseSpotifyTrackUri(
      "https://open.spotify.com/album/4PTG3Z6ehGkBFwjybzWkR8",
    ),
    null,
  );
  assert.equal(
    parseSpotifyTrackUri(
      "https://open.spotify.com.evil.example/track/4PTG3Z6ehGkBFwjybzWkR8",
    ),
    null,
  );
  assert.equal(
    parseSpotifyTrackUri("https://open.spotify.com/track/not-a-track-id"),
    null,
  );
});

test("authorization URL includes PKCE, state, scopes, and exact redirect", () => {
  const url = new URL(
    createSpotifyAuthorizationUrl(
      "client-id",
      "https://scanner.example/",
      "random-state",
      "challenge",
    ),
  );

  assert.equal(url.origin, "https://accounts.spotify.com");
  assert.equal(url.pathname, "/authorize");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("client_id"), "client-id");
  assert.equal(
    url.searchParams.get("redirect_uri"),
    "https://scanner.example/",
  );
  assert.equal(url.searchParams.get("state"), "random-state");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("code_challenge"), "challenge");
  assert.match(url.searchParams.get("scope"), /streaming/);
  assert.match(url.searchParams.get("scope"), /user-modify-playback-state/);
});

test("OAuth state validation rejects missing and mismatched state", () => {
  assert.equal(isSpotifyOAuthStateValid("expected", "expected"), true);
  assert.equal(isSpotifyOAuthStateValid("expected", "other"), false);
  assert.equal(isSpotifyOAuthStateValid(null, "expected"), false);
  assert.equal(isSpotifyOAuthStateValid("expected", null), false);
});

test("expired access tokens are stale and refresh responses preserve refresh tokens", () => {
  assert.equal(isSpotifyAccessTokenFresh("token", 61_000, 0, 60_000), true);
  assert.equal(isSpotifyAccessTokenFresh("token", 60_000, 0, 60_000), false);
  assert.equal(isSpotifyAccessTokenFresh(null, 100_000, 0, 60_000), false);

  assert.deepEqual(
    normalizeSpotifyTokenResponse(
      { access_token: "new-access", expires_in: 3600 },
      "existing-refresh",
      1000,
    ),
    {
      accessToken: "new-access",
      expiresAt: 3_601_000,
      refreshToken: "existing-refresh",
    },
  );
});

test("playback request targets the selected device with a track URI", () => {
  const request = createSpotifyPlaybackRequest(
    "spotify:track:4PTG3Z6ehGkBFwjybzWkR8",
    "device id",
    "access-token",
  );

  assert.equal(
    request.url,
    "https://api.spotify.com/v1/me/player/play?device_id=device%20id",
  );
  assert.equal(request.init.method, "PUT");
  assert.deepEqual(request.init.headers, {
    Authorization: "Bearer access-token",
    "Content-Type": "application/json",
  });
  assert.deepEqual(JSON.parse(request.init.body), {
    uris: ["spotify:track:4PTG3Z6ehGkBFwjybzWkR8"],
  });
});

test("playback errors explain authentication, access, device, and rate failures", () => {
  assert.match(playbackErrorMessage(401), /Log out and sign in again/);
  assert.match(playbackErrorMessage(403), /allowlist/);
  assert.match(playbackErrorMessage(404), /playback device/);
  assert.match(playbackErrorMessage(429), /rate limiting/);
});

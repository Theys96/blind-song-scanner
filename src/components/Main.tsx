import { useCallback, useEffect, useRef, useState } from "react";
import { QrScanner } from "@yudiel/react-qr-scanner";
import { ScanButton } from "./ScanButton.tsx";
import { PlayingView } from "./PlayingView.tsx";
import { ErrorView } from "./ErrorView.tsx";
import { LoadingIcon } from "./icons/LoadingIcon.tsx";
import { parseSpotifyTrackUri } from "../util/spotifyCore.ts";
import {
  getValidSpotifyAccessToken,
  startSpotifyPlayback,
} from "../util/spotify.ts";

interface MainProps {
  resetTrigger: number;
  isActive: (active: boolean) => void;
  onLogout: () => void;
}

function Main({ resetTrigger, isActive, onLogout }: MainProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [scannedTrackUri, setScannedTrackUri] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [spotifyPlayer, setSpotifyPlayer] = useState<Spotify.Player | null>(
    null,
  );
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const scanHandled = useRef(false);

  useEffect(() => {
    isActive(isScanning || isError || scannedTrackUri !== null);
  }, [isActive, isScanning, isError, scannedTrackUri]);

  useEffect(() => {
    let active = true;
    const player = new window.Spotify.Player({
      name: "Blind Song Scanner",
      getOAuthToken: async (callback: (token: string) => void) => {
        try {
          const token = await getValidSpotifyAccessToken();
          if (!token) {
            throw new Error(
              "Spotify sign-in has expired. Please log in again.",
            );
          }
          callback(token);
        } catch (error) {
          if (active) {
            setDeviceError(
              error instanceof Error
                ? error.message
                : "Unable to authenticate the Spotify player.",
            );
          }
        }
      },
      volume: 0.5,
    });

    player.addListener("ready", ({ device_id }) => {
      if (active) {
        setDeviceId(device_id);
        setDeviceError(null);
      }
    });

    player.addListener("not_ready", () => {
      if (active) {
        setDeviceId(null);
        setDeviceError(
          "The Spotify playback device is offline. Open Spotify and reconnect the Blind Song Scanner device.",
        );
      }
    });

    player.addListener("initialization_error", ({ message }) => {
      if (active) {
        setDeviceError(
          `Spotify could not initialize its browser player: ${message}`,
        );
      }
    });

    player.addListener("authentication_error", ({ message }) => {
      if (active) {
        setDeviceError(`Spotify player authentication failed: ${message}`);
      }
    });

    player.addListener("account_error", () => {
      if (active) {
        setDeviceError(
          "Spotify browser playback requires an eligible Spotify Premium account. Check that the signed-in account is allowlisted for this development-mode app.",
        );
      }
    });

    player.addListener("playback_error", ({ message }) => {
      if (active) {
        setPlaybackError(`Spotify could not play this track: ${message}`);
        setIsPlaying(false);
      }
    });

    setSpotifyPlayer(player);
    void player
      .connect()
      .then((connected) => {
        if (active && !connected) {
          setDeviceError(
            "Spotify could not connect a browser playback device. Open Spotify and check your Premium account, then retry.",
          );
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setDeviceError(
            error instanceof Error
              ? `Unable to connect Spotify playback: ${error.message}`
              : "Unable to connect Spotify playback.",
          );
        }
      });

    return () => {
      active = false;
      void player.disconnect();
    };
  }, []);

  const playScannedTrack = useCallback(async () => {
    if (!scannedTrackUri || !deviceId) {
      return;
    }

    setPlaybackError(null);
    setIsPlaying(true);
    try {
      await startSpotifyPlayback(scannedTrackUri, deviceId);
      setIsPlaying(false);
    } catch (error) {
      setPlaybackError(
        error instanceof Error
          ? error.message
          : "Spotify could not start playback. Please try again.",
      );
      setIsPlaying(false);
    }
  }, [deviceId, scannedTrackUri]);

  useEffect(() => {
    if (scannedTrackUri && deviceId) {
      void playScannedTrack();
    }
  }, [deviceId, playScannedTrack, scannedTrackUri]);

  const resetToStart = useCallback(() => {
    scanHandled.current = false;
    setScannedTrackUri(null);
    setIsError(false);
    setIsScanning(false);
    setPlaybackError(null);
    if (spotifyPlayer) {
      void spotifyPlayer.pause();
    }
  }, [spotifyPlayer]);

  const resetScanner = useCallback(() => {
    scanHandled.current = false;
    setScannedTrackUri(null);
    setIsError(false);
    setDeviceError(null);
    setPlaybackError(null);
    setIsScanning(true);
    if (spotifyPlayer) {
      void spotifyPlayer.pause();
    }
  }, [spotifyPlayer]);

  useEffect(() => {
    if (resetTrigger > 0) {
      resetToStart();
    }
  }, [resetTrigger, resetToStart]);

  const handleScan = (result: string) => {
    if (scanHandled.current) {
      return;
    }
    scanHandled.current = true;
    setDeviceError(null);
    const trackUri = parseSpotifyTrackUri(result);
    if (trackUri) {
      setScannedTrackUri(trackUri);
      setIsScanning(false);
    } else {
      setIsError(true);
      setIsScanning(false);
    }
  };

  const handleScanError = (error: Error) => {
    setDeviceError(`Camera error: ${error.message}`);
    setIsError(true);
    setIsScanning(false);
  };

  const content = isError ? (
    <ErrorView onRetry={resetScanner} error={deviceError} />
  ) : scannedTrackUri ? (
    <PlayingView
      onReset={resetToStart}
      onScanAgain={resetScanner}
      onPlay={() => void playScannedTrack()}
      isPlaying={isPlaying}
      error={playbackError ?? deviceError}
    />
  ) : isScanning ? (
    <div className="w-full max-w-md rounded-lg overflow-hidden shadow-2xl shadow-[#1DB954]/20">
      <QrScanner
        onDecode={handleScan}
        onError={handleScanError}
        scanDelay={500}
        hideCount
        audio={false}
        constraints={{
          facingMode: "environment",
        }}
      />
    </div>
  ) : deviceId ? (
    <ScanButton
      onClick={() => {
        if (spotifyPlayer) {
          void spotifyPlayer.activateElement().catch((error: unknown) => {
            setDeviceError(
              error instanceof Error
                ? `Could not activate Spotify playback: ${error.message}`
                : "Could not activate Spotify playback.",
            );
          });
        }
        setIsScanning(true);
      }}
    />
  ) : (
    <div className="flex flex-col items-center text-center max-w-md">
      <LoadingIcon />
      <p className="text-gray-400 mt-4">
        {deviceError ??
          "Connecting to Spotify. Keep this page open and make sure your Spotify Premium account is available."}
      </p>
    </div>
  );

  return (
    <div className="flex flex-col items-center">
      {content}
      <button
        type="button"
        onClick={onLogout}
        className="text-gray-500 hover:text-gray-300 text-sm mt-8"
      >
        Log out of Spotify
      </button>
    </div>
  );
}

export default Main;

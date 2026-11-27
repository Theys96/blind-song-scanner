import { Header } from "./components/Header.tsx";
import { SpotifyLogin } from "./components/SpotifyLogin.tsx";
import {
  getValidSpotifyAccessToken,
  logoutSpotify,
  processSpotifyCallback,
} from "./util/spotify.ts";
import { getSpotifyConfigurationError } from "./data/config.ts";
import { useCallback, useEffect, useState } from "react";
import Main from "./components/Main.tsx";

function App() {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSpotifySDKReady, setIsSpotifySDKReady] = useState<boolean>(false);
  const [resetTrigger, setResetTrigger] = useState<number>(0);
  const [showSmallHeader, setShowSmallHeader] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sdkLoadError, setSdkLoadError] = useState<string | null>(null);
  const configurationError = getSpotifyConfigurationError();

  useEffect(() => {
    let active = true;
    if (configurationError) {
      setAuthError(configurationError);
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    void (async () => {
      try {
        const callbackError = await processSpotifyCallback();
        const token = await getValidSpotifyAccessToken();
        if (active) {
          setAuthError(callbackError);
          setAccessToken(token);
        }
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error
              ? error.message
              : "Unable to restore your Spotify sign-in.",
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [configurationError]);

  useEffect(() => {
    if (configurationError) {
      return;
    }

    let active = true;
    const previousReadyHandler = window.onSpotifyWebPlaybackSDKReady;
    window.onSpotifyWebPlaybackSDKReady = () => {
      if (active) {
        setIsSpotifySDKReady(true);
        setSdkLoadError(null);
      }
    };
    const script = document.createElement("script");
    script.src = "https://sdk.scdn.co/spotify-player.js";
    script.async = true;
    script.onerror = () => {
      if (active) {
        setSdkLoadError("Unable to load Spotify's browser playback SDK.");
      }
    };
    document.body.appendChild(script);

    return () => {
      active = false;
      script.remove();
      window.onSpotifyWebPlaybackSDKReady = previousReadyHandler;
    };
  }, [configurationError]);

  const handleLogout = useCallback(() => {
    logoutSpotify();
    setAccessToken(null);
    setAuthError(null);
    setShowSmallHeader(false);
  }, []);

  return (
    <>
      <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4">
        <Header
          onLogoClick={() => {
            setResetTrigger((prev) => prev + 1);
          }}
          small={showSmallHeader}
        />
        {!isLoading && !accessToken ? <SpotifyLogin error={authError} /> : null}
        {accessToken && !isSpotifySDKReady ? (
          <div className="text-center text-gray-400">
            {sdkLoadError ?? "Loading Spotify playback..."}
            {sdkLoadError ? (
              <button
                type="button"
                onClick={handleLogout}
                className="block mx-auto text-gray-500 hover:text-gray-300 text-sm mt-4"
              >
                Log out of Spotify
              </button>
            ) : null}
          </div>
        ) : null}
        {accessToken && isSpotifySDKReady ? (
          <Main
            resetTrigger={resetTrigger}
            onLogout={handleLogout}
            isActive={(active) => {
              setShowSmallHeader(active);
            }}
          />
        ) : null}
      </div>
    </>
  );
}

export default App;

import React, { useState } from "react";
import { beginSpotifyAuthorization } from "../util/spotify.ts";
import { LoginButton } from "./LoginButton.tsx";

interface SpotifyLoginProps {
  error: string | null;
}

export const SpotifyLogin: React.FC<SpotifyLoginProps> = ({ error }) => {
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoginError(null);
    try {
      await beginSpotifyAuthorization();
    } catch (error) {
      setLoginError(
        error instanceof Error
          ? error.message
          : "Unable to start Spotify login.",
      );
    }
  };

  return (
    <div className="flex flex-col items-center">
      {error || loginError ? (
        <p role="alert" className="text-red-400 text-center max-w-md mb-6">
          {loginError ?? error}
        </p>
      ) : null}
      <LoginButton onClick={() => void handleLogin()} />
    </div>
  );
};

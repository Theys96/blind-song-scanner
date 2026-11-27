import React from "react";
import { Equalizer } from "./Equalizer";
import spotifyLogo from "../assets/img/Spotify_Full_Logo_RGB_Green.png";

interface PlayingViewProps {
  onReset: () => void;
  onScanAgain: () => void;
  onPlay: () => void;
  isPlaying: boolean;
  error: string | null;
}

export const PlayingView: React.FC<PlayingViewProps> = ({
  onReset,
  onScanAgain,
  onPlay,
  isPlaying,
  error,
}) => (
  <div className="bg-black flex flex-col items-center justify-center p-4">
    <div className="flex flex-col items-center relative">
      <img
        src={spotifyLogo}
        alt="Spotify Logo"
        className="w-32 mb-4 cursor-pointer hover:scale-105 transition-transform"
        onClick={onReset}
      />
      <Equalizer />
      <div className="absolute inset-0 bg-gradient-radial-t from-transparent via-black/50 to-black pointer-events-none" />
    </div>
    {error ? (
      <p role="alert" className="text-red-400 text-center max-w-md mb-6">
        {error}
      </p>
    ) : null}
    <button
      type="button"
      onClick={onPlay}
      disabled={isPlaying}
      className="bg-[#1DB954] text-black font-bold py-3 px-8 rounded-full hover:bg-[#1ed760] transition-colors disabled:opacity-60 mb-4"
    >
      {isPlaying ? "Starting playback..." : "Play"}
    </button>
    <button
      type="button"
      onClick={onScanAgain}
      className="bg-[#1DB954] text-black font-bold py-3 px-8 rounded-full hover:bg-[#1ed760] transition-colors transform hover:scale-105 active:scale-95"
    >
      Scan again
    </button>
  </div>
);

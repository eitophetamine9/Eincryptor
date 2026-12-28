"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_BGM_VOLUME,
  clampVolume,
  readStoredVolume,
  writeStoredVolume,
} from "@/lib/bgm-prefs";

export const BGM_TRACK_SRC = "/audio/detective-noir.mp3";

export interface DetectiveBgmState {
  readonly isPlaying: boolean;
  readonly volume: number;
  readonly error: string | null;
  readonly togglePlay: () => void;
  readonly setVolume: (next: number) => void;
}

export function useDetectiveBgm(): DetectiveBgmState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volume, setVolumeState] = useState<number>(DEFAULT_BGM_VOLUME);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initialVolume = readStoredVolume();
    setVolumeState(initialVolume);

    if (typeof Audio === "undefined") {
      return;
    }

    let audio: HTMLAudioElement;
    try {
      audio = new Audio();
      audio.preload = "none";
      audio.loop = true;
      audio.volume = initialVolume;
      audio.src = BGM_TRACK_SRC;
    } catch {
      return;
    }

    audioRef.current = audio;

    const handlePlay = () => {
      setIsPlaying(true);
      setError(null);
    };
    const handlePause = () => {
      setIsPlaying(false);
    };
    const handleError = () => {
      setIsPlaying(false);
      setError("Audio track could not be loaded.");
    };

    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("error", handleError);

    return () => {
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("error", handleError);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, []);

  const setVolume = useCallback((next: number) => {
    const safe = clampVolume(next);
    setVolumeState(safe);
    writeStoredVolume(safe);
    if (audioRef.current) {
      audioRef.current.volume = safe;
    }
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      setError("Audio playback is unavailable in this browser.");
      return;
    }
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setError(null);
    if (audio.error) {
      audio.src = BGM_TRACK_SRC;
      audio.load();
    }
    audio.volume = clampVolume(volume);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setIsPlaying(false);
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setError("Browser blocked playback. Tap Play again.");
          return;
        }
        setError("Audio track could not be loaded.");
      });
    }
  }, [volume]);

  return {
    isPlaying,
    volume,
    error,
    togglePlay,
    setVolume,
  };
}

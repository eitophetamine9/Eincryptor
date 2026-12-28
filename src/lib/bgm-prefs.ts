export const BGM_STORAGE_KEY = "eincryptor-bgm-volume";
export const DEFAULT_BGM_VOLUME = 0.35;

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_BGM_VOLUME;
  }
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

export function readStoredVolume(): number {
  if (typeof window === "undefined") {
    return DEFAULT_BGM_VOLUME;
  }
  try {
    const raw = window.localStorage.getItem(BGM_STORAGE_KEY);
    if (raw === null || raw.trim() === "") {
      return DEFAULT_BGM_VOLUME;
    }
    const parsed = Number(raw);
    return clampVolume(parsed);
  } catch {
    return DEFAULT_BGM_VOLUME;
  }
}

export function writeStoredVolume(volume: number): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(BGM_STORAGE_KEY, String(clampVolume(volume)));
  } catch {
    return;
  }
}

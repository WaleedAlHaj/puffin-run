const KEY = 'puffin-run-best';

// Browser storage can be unavailable (private mode, embedded frames), so never let it crash the game.
export function readBestScore(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): boolean {
  try {
    if (score > readBestScore()) {
      localStorage.setItem(KEY, String(score));
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

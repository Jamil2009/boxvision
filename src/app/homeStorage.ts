const STORAGE_KEY = 'boxvision.home.seen';

/**
 * The cover is the first screen of a first visit. Someone who has opened the app before
 * trains every day and lands straight on training; the logo still leads back to the cover.
 */
export function hasSeenHome(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markHomeSeen(): void {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // Private mode: the cover shows again next visit, which is harmless.
  }
}

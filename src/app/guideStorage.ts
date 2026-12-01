const STORAGE_KEY = 'boxvision.setupGuide.dismissed';

/** Whether the athlete asked not to see the camera set-up guide before every round. */
export function isGuideDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuideDismissed(dismissed: boolean): void {
  try {
    if (dismissed) localStorage.setItem(STORAGE_KEY, '1');
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode: the guide will simply show again next time.
  }
}

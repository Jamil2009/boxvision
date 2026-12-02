import { useEffect, useRef } from 'react';

/**
 * Moves focus to a view's heading when the view appears (report, history, labeller), so
 * keyboard and screen-reader users start there instead of on a button that just vanished.
 */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}

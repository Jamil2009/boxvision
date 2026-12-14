import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import './styles/features.css';
import './styles/labeler.css';
import './styles/workout.css';
import './styles/home.css';
import './styles/skills.css';
import './styles/course.css';
import '@fontsource-variable/oswald';
import { I18nProvider } from './i18n/I18nProvider';
import { App } from './ui/App';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);

// Offline support (public/sw.js). Production only: in development a cache would serve stale
// modules and hide changes.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`./sw.js?v=${__BUILD_ID__}`)
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        // The files this first visit loaded before the worker existed: hand them over so
        // the app also opens offline after a single visit.
        const urls = [
          window.location.href,
          ...performance
            .getEntriesByType('resource')
            .map((e) => e.name)
            .filter((u) => u.startsWith(window.location.origin)),
        ];
        registration.active?.postMessage({ type: 'precache', urls });
      })
      .catch(() => {
        // Unsupported context (http, private mode): the app still works online.
      });
  });
}

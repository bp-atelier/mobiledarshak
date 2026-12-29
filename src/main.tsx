import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { APP_CONFIG } from './config/app.config';
import { initPwaInstallListener } from './utils/pwaInstall';
import './index.css';

// Capture `beforeinstallprompt` as early as possible before first render.
initPwaInstallListener();

// Ensure initial DOM theme & elder mode attributes match localStorage cleanly.
try {
  const savedTheme = localStorage.getItem(APP_CONFIG.storageKeys.theme);
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const theme =
    savedTheme === 'light' || savedTheme === 'dark'
      ? savedTheme
      : prefersDark
        ? 'dark'
        : 'light';
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.backgroundColor = APP_CONFIG.themeColors[theme];
  const meta = document.getElementById('meta-theme-color');
  if (meta) {
    meta.setAttribute('content', APP_CONFIG.themeColors[theme]);
  }
  const savedElder = localStorage.getItem(APP_CONFIG.storageKeys.elder);
  if (savedElder === 'true') {
    document.documentElement.dataset.elder = 'true';
  }
} catch {
  // Ignore storage restrictions.
}

// Track visits so the PWA install prompt never interrupts a first-time visitor.
try {
  const visitKey = 'mobiledarshak_visit_count';
  const prevVisits = Number(localStorage.getItem(visitKey) || '0');
  const nextVisits = (Number.isFinite(prevVisits) ? prevVisits : 0) + 1;
  localStorage.setItem(visitKey, String(nextVisits));
} catch {
  // Ignore storage restrictions.
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Fade out the initial inline splash progress screen smoothly after hydration.
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const splash = document.getElementById('md-splash');
    if (splash) {
      splash.classList.add('md-splash-hide');
      window.setTimeout(() => splash.remove(), 340);
    }
  });
});

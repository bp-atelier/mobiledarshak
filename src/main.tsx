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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

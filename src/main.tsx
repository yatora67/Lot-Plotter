import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Quota & Auth Listener
(window as any).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origError = console.error;
console.error = (...args: unknown[]) => {
  origError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

// Safe error catcher for cross-origin third-party scripts
window.addEventListener('error', (event) => {
  if (event.message === 'Script error.') {
    // Cross-origin script error from external script (such as map tiles or external scripts)
    event.preventDefault();
  }
});
window.addEventListener('unhandledrejection', (event) => {
  // Prevent unhandled promise rejection crashes
  if (event.reason?.message?.includes?.('OverQuotaMapError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);


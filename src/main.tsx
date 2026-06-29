import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { APP_NAME } from '@/lib/brand'

// Debug: show any errors directly on screen
window.addEventListener('error', (e) => {
  const root = document.getElementById('root');
  if (root && !root.hasChildNodes()) {
    root.innerHTML = `<div style="color:white;padding:40px;background:#1a1a2e;font-family:monospace;min-height:100vh">
      <h1 style="color:#ff6b6b">${APP_NAME} - JS Error</h1>
      <pre>${e.message}\n${e.error?.stack || ''}</pre></div>`;
  }
});

window.addEventListener('unhandledrejection', (e) => {
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `<div style="color:white;padding:40px;background:#1a1a2e;font-family:monospace;min-height:100vh">
      <h1 style="color:#ff6b6b">${APP_NAME} - Unhandled Promise Rejection</h1>
      <pre>${String(e.reason)}</pre></div>`;
  }
});

const root = document.getElementById('root')!;
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

import React from 'react';
import ReactDOM from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { App } from './App';
import './src/index.css';

// Service Worker Kaydı (Yalnızca Web ortamında)
if ('serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service worker registration skipped
    });
  });
}

try {
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error("Kök element 'root' bulunamadı.");
  }

  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} catch (error) {
  console.error('Uygulama başlatma hatası:', error);
  const container = document.createElement('div');
  container.style.cssText = 'padding:20px;color:#b91c1c;font-family:sans-serif;';
  const title = document.createElement('h3');
  title.textContent = 'Uygulama Başlatılamadı';
  const desc = document.createElement('p');
  desc.textContent = 'Bir hata oluştu:';
  const pre = document.createElement('pre');
  pre.style.cssText = 'background:#f5f5f5;padding:10px;overflow:auto;';
  pre.textContent = error instanceof Error ? error.message : String(error ?? 'Bilinmeyen hata');
  container.append(title, desc, pre);
  document.body.replaceChildren(container);
}


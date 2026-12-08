import React from 'react';
import ReactDOM from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { App } from './App';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/fraunces/400.css';
import '@fontsource/fraunces/500.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import { registerSW } from 'virtual:pwa-register';
import './src/index.css';

// Service Worker Kaydı (Yalnızca Web ortamında)
if ('serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
  registerSW({
    immediate: true,
    onRegisteredSW() {
      // SW registered
    },
    onRegisterError() {
      // Service worker registration skipped
    },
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


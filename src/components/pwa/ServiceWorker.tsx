'use client';

/** Service Worker（public/sw.js）の登録。オフラインでも開けるようにするためのもの */
import { useEffect } from 'react';

export const ServiceWorker = () => {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch((error) => {
        console.error('Service Worker registration failed:', error);
      });
      return;
    }
    // 開発中はキャッシュが動作確認の邪魔になるので、登録済みのものがあれば外す
    void navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => registrations.forEach((registration) => registration.unregister()));
  }, []);
  return null;
};

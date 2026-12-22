'use client';

import { useEffect, useState } from 'react';
import { Button, Text, Stack, Group } from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
import { IconDownload, IconX } from '@/components/icons';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export const PWAInstaller = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // ブラウザ環境でのみ実行
    if (typeof window === 'undefined') return;
    
    // Service Worker登録（本番のみ。開発中はキャッシュがHMR・動作確認を妨げるため、
    // 逆に登録済みのSWがあれば解除して古いキャッシュの影響を排除する）
    if ('serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker
          .register('/sw.js')
          .then((registration) => {
            console.log('SW registered: ', registration);
          })
          .catch((registrationError) => {
            console.log('SW registration failed: ', registrationError);
          });
      } else {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          registrations.forEach((registration) => registration.unregister());
        });
      }
    }

    // 24時間以内に「後で」を選んだ場合は再表示しない
    const isRecentlyDismissed = () => {
      const dismissed = localStorage.getItem('pwa-dismissed');
      if (!dismissed) return false;
      const hoursPassed = (Date.now() - parseInt(dismissed, 10)) / (1000 * 60 * 60);
      return hoursPassed < 24;
    };

    // PWAインストールプロンプトの処理
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!isRecentlyDismissed()) {
        setShowInstallPrompt(true);
      }
    };

    // アプリがインストール済みかチェック
    const checkIfInstalled = () => {
      if (window.matchMedia('(display-mode: standalone)').matches) {
        setIsInstalled(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setShowInstallPrompt(false);
    });

    checkIfInstalled();

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setShowInstallPrompt(false);
    }
  };

  const handleDismiss = () => {
    setShowInstallPrompt(false);
    // 24時間後に再表示
    localStorage.setItem('pwa-dismissed', Date.now().toString());
  };

  if (isInstalled || !showInstallPrompt) {
    return null;
  }

  return (
    <AppModal
      opened={showInstallPrompt}
      onClose={handleDismiss}
      title="アプリをインストール"
      centered
      size="sm"
    >
      <Stack gap="md">
        <Text size="sm">
          家計簿アプリをホーム画面に追加して、より快適にご利用いただけます。
        </Text>
        
        <Stack gap="xs">
          <Text size="xs" c="dimmed">📱 ホーム画面からワンタップで起動</Text>
          <Text size="xs" c="dimmed">⚡ 高速な動作</Text>
          <Text size="xs" c="dimmed">📴 オフラインでも記録・閲覧できます（一度オンラインで開いた後）</Text>
        </Stack>

        <Group justify="flex-end" gap="xs">
          <Button
            variant="light"
            color="gray"
            onClick={handleDismiss}
            leftSection={<IconX size={16} />}
          >
            後で
          </Button>
          <Button
            onClick={handleInstallClick}
            leftSection={<IconDownload size={16} />}
          >
            インストール
          </Button>
        </Group>
      </Stack>
    </AppModal>
  );
};
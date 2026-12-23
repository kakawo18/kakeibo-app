'use client';

/**
 * 表示の明るさ・バックアップ・インストール・ログアウト
 *
 * デスクトップでは右上の「⋮」（AppMenu）にも同じ操作がある。モバイルはここだけに置く。
 */
import { Button, Group, Paper, SegmentedControl, Stack, Text, useMantineColorScheme } from '@mantine/core';
import { useMounted } from '@mantine/hooks';
import { IconDownload, IconFileImport, IconLogout } from '@/components/icons';
import { useInstallPrompt } from '@/components/pwa/installPrompt';
import { useAuth } from '@/contexts/AuthContext';

export const AppSection = ({ onOpenBackup }: { onOpenBackup: () => void }) => {
  const { user, logout } = useAuth();
  const { canInstall, needsManualInstall, install } = useInstallPrompt();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  // 保存した明るさはブラウザにしか無いので、サーバーの描画と食い違わないよう表示後に反映する
  const mounted = useMounted();

  return (
    <Paper className="ledger-card" p="lg" component="section" aria-label="アプリとアカウント">
      <Text className="section-title" mb="md">アプリとアカウント</Text>
      <Stack gap="md">
        <div>
          <Text size="sm" mb={6}>表示の明るさ</Text>
          <SegmentedControl
            fullWidth
            aria-label="表示の明るさ"
            data={[
              { label: '端末に合わせる', value: 'auto' },
              { label: 'ライト', value: 'light' },
              { label: 'ダーク', value: 'dark' },
            ]}
            value={mounted ? colorScheme : 'auto'}
            onChange={(value) => setColorScheme(value as 'auto' | 'light' | 'dark')}
            styles={{ label: { minHeight: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' } }}
          />
        </div>
        <Button variant="default" h={44} leftSection={<IconFileImport size={17} />} onClick={onOpenBackup}>
          バックアップ・CSV
        </Button>
        {canInstall && (
          <Button variant="default" h={44} leftSection={<IconDownload size={17} />} onClick={() => void install()}>
            アプリとしてインストール
          </Button>
        )}
        {needsManualInstall && (
          <Text size="sm" c="dimmed">
            ブラウザの共有メニューから「ホーム画面に追加」を選ぶと、アプリとして開けます。
          </Text>
        )}
        <Group justify="space-between" wrap="nowrap" gap="sm">
          <Text size="sm" c="dimmed" truncate>{user?.email}</Text>
          <Button
            variant="default"
            h={44}
            leftSection={<IconLogout size={17} />}
            onClick={() => void logout()}
            style={{ flexShrink: 0 }}
          >
            ログアウト
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
};

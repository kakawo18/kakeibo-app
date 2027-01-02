'use client';

/** 表示の明るさ・データの書き出し・インストール・ログアウト・アカウントの削除 */
import { Button, Group, SegmentedControl, Stack, Text, useMantineColorScheme } from '@mantine/core';
import { useMounted } from '@mantine/hooks';
import { useInstallPrompt } from '@/components/pwa/installPrompt';
import { Section } from '@/components/ui/Section';
import { useAuth } from '@/contexts/AuthContext';

export const AppSection = ({ onOpenData, onDeleteAccount }: { onOpenData: () => void; onDeleteAccount: () => void }) => {
  const { user, logout } = useAuth();
  const { canInstall, needsManualInstall, install } = useInstallPrompt();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  // 保存した明るさはブラウザにしか無いので、サーバーの描画と食い違わないよう表示後に反映する
  const mounted = useMounted();

  return (
    <Section title="アプリとアカウント">
      <Stack gap="md">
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
          styles={{ label: { minHeight: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' } }}
        />
        <Button variant="default" h={44} onClick={onOpenData}>データの書き出しと読み込み</Button>
        {canInstall && (
          <Button variant="default" h={44} onClick={() => void install()}>アプリとしてインストール</Button>
        )}
        {needsManualInstall && (
          <Text fz={14} c="dimmed">
            ブラウザの共有メニューから「ホーム画面に追加」を選ぶと、アプリとして開けます。
          </Text>
        )}
        <Group justify="space-between" wrap="nowrap" gap="sm">
          <Text fz={14} truncate>{user?.email}</Text>
          <Button variant="default" h={44} onClick={() => void logout()} style={{ flexShrink: 0 }}>
            ログアウト
          </Button>
        </Group>
        <Button variant="subtle" color="red" h={44} px={0} style={{ alignSelf: 'flex-start' }} onClick={onDeleteAccount}>
          アカウントを削除
        </Button>
      </Stack>
    </Section>
  );
};

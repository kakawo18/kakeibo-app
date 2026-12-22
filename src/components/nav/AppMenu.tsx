'use client';

/** 右上の「⋮」メニュー。使う頻度の低い操作と、ログイン中のアカウントをまとめる */
import { ActionIcon, Menu, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import {
  IconDotsVertical,
  IconFileImport,
  IconLogout,
  IconMoon,
  IconRepeat,
  IconSun,
} from '@tabler/icons-react';
import { useAuth } from '@/contexts/AuthContext';

export interface AppMenuProps {
  onOpenRecurringManager: () => void;
  onOpenCsvModal: () => void;
}

export const AppMenu: React.FC<AppMenuProps> = ({ onOpenRecurringManager, onOpenCsvModal }) => {
  const { user, logout } = useAuth();
  const { setColorScheme } = useMantineColorScheme();
  // useMantineColorScheme().colorScheme は、ユーザーが明示的に選ぶまで 'auto' のまま。
  // 'dark' と比較すると OS がダークでも false になり、最初の1回だけ押しても変わらなくなるので、
  // 'auto' を実際の light/dark に解決する useComputedColorScheme を使う
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';

  return (
    <Menu width={230} position="bottom-end">
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray" size={44} aria-label="メニュー" c="var(--ink-1)">
          <IconDotsVertical size={20} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item h={44} leftSection={<IconRepeat size={16} />} onClick={onOpenRecurringManager}>
          定期取引
        </Menu.Item>
        <Menu.Item h={44} leftSection={<IconFileImport size={16} />} onClick={onOpenCsvModal}>
          バックアップ・CSV
        </Menu.Item>
        <Menu.Item
          h={44}
          leftSection={isDark ? <IconSun size={16} /> : <IconMoon size={16} />}
          onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
        >
          {isDark ? 'ライト表示にする' : 'ダーク表示にする'}
        </Menu.Item>
        <Menu.Divider />
        {user?.email && (
          <Menu.Label style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</Menu.Label>
        )}
        <Menu.Item h={44} leftSection={<IconLogout size={16} />} onClick={logout}>
          ログアウト
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};

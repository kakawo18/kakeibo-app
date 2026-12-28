'use client';

/** デスクトップの右上の「⋮」メニュー。表示の明るさとログアウト（モバイルでは設定の下にある） */
import { ActionIcon, Menu, useMantineColorScheme } from '@mantine/core';
import { useIsDark } from '@/hooks/useIsDark';
import { IconDotsVertical } from '@/components/icons';
import { useAuth } from '@/contexts/AuthContext';

export const AppMenu = () => {
  const { user, logout } = useAuth();
  const { setColorScheme } = useMantineColorScheme();
  // useMantineColorScheme().colorScheme は、ユーザーが明示的に選ぶまで 'auto' のまま。
  // 'dark' と比較すると OS がダークでも false になり、最初の1回だけ押しても変わらなくなるので、
  // 'auto' を実際の light/dark に解決する useComputedColorScheme を使う
  const isDark = useIsDark();

  return (
    <Menu width={220} position="bottom-end">
      <Menu.Target>
        <ActionIcon variant="subtle" size={44} mr={-20} aria-label="メニュー">
          <IconDotsVertical size={20} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {user?.email && (
          <Menu.Label style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</Menu.Label>
        )}
        <Menu.Item h={44} onClick={() => setColorScheme(isDark ? 'light' : 'dark')}>
          {isDark ? 'ライト表示にする' : 'ダーク表示にする'}
        </Menu.Item>
        <Menu.Item h={44} onClick={logout}>ログアウト</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};

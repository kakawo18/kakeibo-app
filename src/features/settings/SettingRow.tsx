import { Box, Group, Text } from '@mantine/core';
import { IconChevronRight } from '@/components/icons';
import { pressable } from '@/components/ui/pressable';

interface SettingRowProps {
  name: string;
  color: string;
  onEdit: () => void;
  /** 名前の下に添える説明 */
  children?: React.ReactNode;
  /** 行の右に置くボタン（並べ替えなど）。押しても編集は開かない */
  actions?: React.ReactNode;
}

/** 設定の一覧の1行。押すと編集を開く（削除は編集画面の中に置く。定期取引の管理と同じ） */
export const SettingRow = ({ name, color, onEdit, children, actions }: SettingRowProps) => (
  <Group gap={0} wrap="nowrap" style={{ borderBottom: '1px solid var(--hairline)' }}>
    <Group
      className="ledger-row"
      gap={12}
      wrap="nowrap"
      mih={52}
      px={4}
      py={8}
      style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
      {...pressable(onEdit, `${name}を編集`)}
    >
      <Box w={12} h={12} style={{ borderRadius: '50%', background: color, flexShrink: 0 }} />
      <Box style={{ minWidth: 0, flex: 1 }}>
        <Text fz={15} fw={600} truncate>{name}</Text>
        {children}
      </Box>
      {!actions && <IconChevronRight size={16} style={{ color: 'var(--ink-3)', flexShrink: 0 }} aria-hidden />}
    </Group>
    {actions}
  </Group>
);

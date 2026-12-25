import { Box, Group, Text } from '@mantine/core';
import { pressable } from '@/components/ui/pressable';

interface SettingRowProps {
  name: string;
  color: string;
  onEdit: () => void;
  /** 名前の下に添える説明（サブカテゴリ、還元率など） */
  detail?: string;
  /** 編集の代わりに、行の右に置くボタン（並べ替え） */
  actions?: React.ReactNode;
}

/** 設定の一覧の1件（`.setting-grid` の中に並べる）。押すと編集を開く（削除は編集画面の中に置く） */
export const SettingRow = ({ name, color, onEdit, detail, actions }: SettingRowProps) => (
  <Group
    className={actions ? undefined : 'ledger-row'}
    gap={12}
    wrap="nowrap"
    mih={52}
    py={actions ? 0 : 8}
    style={{ borderTop: '1px solid var(--hairline)', cursor: actions ? undefined : 'pointer' }}
    {...(actions ? {} : pressable(onEdit, `${name}を編集`))}
  >
    <Box w={12} h={12} style={{ background: color, flexShrink: 0 }} />
    <Box style={{ minWidth: 0, flex: 1 }}>
      <Text fz={15} fw={600} truncate>{name}</Text>
      {detail && !actions && <Text fz={13} c="dimmed" truncate>{detail}</Text>}
    </Box>
    {actions}
  </Group>
);

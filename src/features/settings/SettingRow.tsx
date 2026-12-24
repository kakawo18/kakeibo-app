import { Box, Group, Text } from '@mantine/core';
import { IconChevronRight } from '@/components/icons';
import { pressable } from '@/components/ui/pressable';

interface SettingRowProps {
  name: string;
  color: string;
  onEdit: () => void;
  /** 名前の下に添える説明（サブカテゴリなど） */
  detail?: string;
  /** 行の右に添える短い値（還元率など） */
  value?: string;
  /** 編集の代わりに、行の右に置くボタン（並べ替え） */
  actions?: React.ReactNode;
}

/** 設定の一覧の1行。押すと編集を開く（削除は編集画面の中に置く） */
export const SettingRow = ({ name, color, onEdit, detail, value, actions }: SettingRowProps) => (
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
    {actions || (
      <>
        {value && <Text fz={13} c="dimmed" className="tabular-nums" style={{ flexShrink: 0 }}>{value}</Text>}
        <Box c="var(--ink-3)" lh={0}><IconChevronRight size={14} aria-hidden /></Box>
      </>
    )}
  </Group>
);

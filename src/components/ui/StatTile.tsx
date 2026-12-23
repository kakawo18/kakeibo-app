import { Box, Text } from '@mantine/core';

interface StatTileProps {
  label: string;
  value: string;
  /** 値の下に添える説明 */
  note?: string;
  color?: string;
}

/** 数値1つのタイル（振り返りの年間サマリーと、ホームの詳細画面で共用） */
export const StatTile = ({ label, value, note, color }: StatTileProps) => (
  <Box
    p="md"
    style={{
      background: 'var(--app-surface-2)',
      borderRadius: 'var(--radius-tile)',
      border: '1px solid var(--hairline)',
      minWidth: 0,
    }}
  >
    <Text className="overline-label" mb={4}>{label}</Text>
    <Text size="lg" fw={700} className="tabular-nums" style={{ color, overflowWrap: 'anywhere' }}>
      {value}
    </Text>
    {note && <Text size="xs" c="dimmed" mt={2}>{note}</Text>}
  </Box>
);

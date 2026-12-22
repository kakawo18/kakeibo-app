'use client';

/**
 * カテゴリ別 年間支出の前年比
 *
 * 1カテゴリにつき、今年の額の横棒と、前年の額の目印（縦線）を重ねる。棒が目印を越えていれば増えている。
 * 「どれだけ使ったか」と「どれだけ変わったか」を同時に読めるよう、右端に増減額を出す
 * （増えた＝支出色、減った＝収入色）。
 */
import { Box, Group, Paper, Stack, Text } from '@mantine/core';
import { CategoryYoY } from '@/domain/annualSummary';

interface CategoryYoYChartProps {
  year: number;
  entries: CategoryYoY[];
  /** 前年の取引が1件でもあるか。無ければ比較自体が成り立たない */
  hasPreviousYear: boolean;
}

/** 一度に表示する件数。増やすとチャートが縦に伸びすぎる */
const DISPLAY_LIMIT = 8;

const formatDiff = (diff: number): string =>
  diff === 0 ? '同じ' : `${diff > 0 ? '+' : '−'}¥${Math.abs(diff).toLocaleString()}`;

export const CategoryYoYChart: React.FC<CategoryYoYChartProps> = ({ year, entries, hasPreviousYear }) => {
  const displayed = entries.slice(0, DISPLAY_LIMIT);
  const max = Math.max(...displayed.flatMap((entry) => [entry.current, entry.previous]), 1);
  const percent = (value: number) => `${(Math.max(0, value) / max) * 100}%`;

  return (
    <Paper className="ledger-card" p="lg">
      <Stack gap={2} mb="md">
        <Text className="section-title">{year}年 カテゴリ別支出の前年比</Text>
        <Text size="xs" c="dimmed">
          {year - 1}年との差が大きい順・上位{DISPLAY_LIMIT}件
        </Text>
      </Stack>

      {!hasPreviousYear ? (
        <Text ta="center" c="dimmed" py="xl" size="sm">
          比較対象の{year - 1}年のデータがありません
        </Text>
      ) : displayed.length === 0 ? (
        <Text ta="center" c="dimmed" py="xl" size="sm">データがありません</Text>
      ) : (
        <>
          <Group gap={16} mb={4}>
            <Text fz={13} c="dimmed">
              <span className="chart-swatch" data-shape="square" style={{ background: 'var(--accent)' }} aria-hidden />
              {year}年
            </Text>
            <Text fz={13} c="dimmed">
              <span className="chart-swatch" data-shape="mark" style={{ background: 'var(--ink-1)' }} aria-hidden />
              {year - 1}年
            </Text>
          </Group>
          <Stack gap={0} component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
            {displayed.map((entry) => (
              <Box component="li" key={entry.name} py={9}>
                <Group wrap="nowrap" gap={10} align="baseline">
                  <Text fz={14} truncate style={{ flex: 1, minWidth: 0 }}>{entry.name}</Text>
                  <Text fz={15} fw={700} className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                    ¥{entry.current.toLocaleString()}
                  </Text>
                  <Text
                    fz={13}
                    fw={700}
                    ta="right"
                    miw={78}
                    className="tabular-nums"
                    style={{
                      whiteSpace: 'nowrap',
                      color: entry.diff > 0 ? 'var(--expense)' : entry.diff < 0 ? 'var(--income)' : 'var(--ink-2)',
                    }}
                  >
                    {formatDiff(entry.diff)}
                  </Text>
                </Group>
                <Box className="yoy-bar" mt={9} title={`${year - 1}年 ¥${entry.previous.toLocaleString()}`}>
                  <Box className="yoy-bar-fill" style={{ width: percent(entry.current) }} />
                  <Box className="yoy-bar-mark" style={{ left: percent(entry.previous) }} />
                </Box>
              </Box>
            ))}
          </Stack>

          {entries.length > DISPLAY_LIMIT && (
            <Text size="xs" c="dimmed" ta="center" mt={4}>
              ほか {entries.length - DISPLAY_LIMIT} 件
            </Text>
          )}
        </>
      )}
    </Paper>
  );
};

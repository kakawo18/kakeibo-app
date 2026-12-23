'use client';

/**
 * カテゴリ別 年間支出の前年比
 *
 * 1カテゴリにつき、今年の額の横棒と、前年の額の目印（縦線）を重ねる。棒が目印を越えていれば増えている。
 * 「どれだけ使ったか」と「どれだけ変わったか」を同時に読めるよう、右端に増減額を出す
 * （増えた＝支出色、減った＝収入色）。
 */
import { useState } from 'react';
import { Box, Button, Group, Stack, Text } from '@mantine/core';
import { CategoryYoY } from '@/domain/annualSummary';
import { formatSignedYen, formatYen } from '@/utils/money';
import { ReviewCard } from './ReviewCard';

interface CategoryYoYChartProps {
  year: number;
  entries: CategoryYoY[];
  /** 前年の取引が1件でもあるか。無ければ比較自体が成り立たない */
  hasPreviousYear: boolean;
}

/** 最初に見せる件数。全部並べると縦に伸びすぎるため（CategoryBars と同じ） */
const INITIAL_COUNT = 8;

export const CategoryYoYChart: React.FC<CategoryYoYChartProps> = ({ year, entries, hasPreviousYear }) => {
  const [expanded, setExpanded] = useState(false);
  // 1件だけ隠しても行数は変わらないので、そのときは全部出す
  const hiddenCount = expanded || entries.length <= INITIAL_COUNT + 1 ? 0 : entries.length - INITIAL_COUNT;
  const displayed = entries.slice(0, entries.length - hiddenCount);
  // 残りを開いても棒の長さが変わらないよう、隠している分も含めて目盛りを決める
  const max = Math.max(...entries.flatMap((entry) => [entry.current, entry.previous]), 1);
  const percent = (value: number) => `${(Math.max(0, value) / max) * 100}%`;

  const title = `${year}年 カテゴリ別支出の前年比`;
  if (!hasPreviousYear) {
    return <ReviewCard title={title} emptyText={`比較対象の${year - 1}年のデータがありません`} />;
  }
  if (entries.length === 0) return <ReviewCard title={title} />;

  return (
    <ReviewCard title={title} description={`${year - 1}年との差が大きい順`}>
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
                {formatYen(entry.current)}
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
                {entry.diff === 0 ? '同じ' : formatSignedYen(entry.diff)}
              </Text>
            </Group>
            <Box className="yoy-bar" mt={9} title={`${year - 1}年 ${formatYen(entry.previous)}`}>
              <Box className="yoy-bar-fill" style={{ width: percent(entry.current) }} />
              <Box className="yoy-bar-mark" style={{ left: percent(entry.previous) }} />
            </Box>
          </Box>
        ))}
      </Stack>

      {hiddenCount > 0 && (
        <Button variant="subtle" fullWidth h={44} mt={4} c="var(--accent)" onClick={() => setExpanded(true)}>
          残り{hiddenCount}件も表示
        </Button>
      )}
    </ReviewCard>
  );
};

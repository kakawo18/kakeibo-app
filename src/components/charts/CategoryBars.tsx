'use client';

/**
 * カテゴリ別の額を、いちばん大きい額を基準にした横棒で並べる
 * （ホームの支出・収入の内訳と、振り返りの年間の内訳で共用）
 */
import { useState } from 'react';
import { Box, Button, Group, Stack, Text, useComputedColorScheme } from '@mantine/core';
import { pressable } from '@/components/ui/pressable';
import { useSettings } from '@/contexts/SettingsContext';

export interface CategoryBarItem {
  name: string;
  amount: number;
  /** 右端に添える値（前月との差・割合など） */
  detail?: string;
  /** 名前の後ろに添える説明。棒は出さない */
  note?: string;
}

/** 最初に見せる棒の数。カテゴリが多いと、下にあるものまで遠くなるため */
const INITIAL_COUNT = 8;

interface CategoryBarsProps {
  items: CategoryBarItem[];
  onSelect?: (name: string) => void;
}

export const CategoryBars = ({ items, onSelect }: CategoryBarsProps) => {
  const { getColor } = useSettings();
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';
  const [expanded, setExpanded] = useState(false);
  const bars = items.filter((item) => !item.note);
  const max = Math.max(...bars.map((item) => item.amount), 1);
  const hasDetail = items.some((item) => item.detail !== undefined);
  // 1件だけ隠しても行数は変わらないので、そのときは全部出す
  const hiddenCount = expanded || bars.length <= INITIAL_COUNT + 1 ? 0 : bars.length - INITIAL_COUNT;
  const shown = [
    ...bars.slice(0, bars.length - hiddenCount),
    ...items.filter((item) => item.note),
  ];

  return (
    <Stack gap={0}>
      {shown.map((item, index) => {
        const label = `${item.name} ¥${item.amount.toLocaleString()}`;
        // 棒の無い行（予算の外）は、棒のある行と線で区切る
        const divided = Boolean(item.note) && index > 0;
        return (
          <Box
            key={`${item.note ?? ''}:${item.name}`}
            className={onSelect ? 'ledger-row' : undefined}
            py={item.note ? 11 : 8}
            style={{
              cursor: onSelect ? 'pointer' : undefined,
              borderTop: divided ? '1px solid var(--hairline)' : undefined,
            }}
            {...(onSelect ? pressable(() => onSelect(item.name), `${label}。取引を見る`) : {})}
          >
            <Group wrap="nowrap" gap={10} align="baseline">
              <Text fz={14} truncate style={{ flex: 1, minWidth: 0 }}>
                {item.name}
                {item.note && <Text component="span" fz={13} c="dimmed" ml={8}>{item.note}</Text>}
              </Text>
              <Text fz={15} fw={700} className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                ¥{item.amount.toLocaleString()}
              </Text>
              {hasDetail && (
                <Text fz={13} c="dimmed" ta="right" miw={62} className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                  {item.detail}
                </Text>
              )}
            </Group>
            {!item.note && (
              <Box mt={8} h={6} style={{ borderRadius: 3, background: 'var(--track)', overflow: 'hidden' }}>
                <Box
                  h="100%"
                  style={{
                    width: `${Math.max((item.amount / max) * 100, 1)}%`,
                    borderRadius: 3,
                    background: getColor(item.name, isDark),
                  }}
                />
              </Box>
            )}
          </Box>
        );
      })}
      {hiddenCount > 0 && (
        <Button variant="subtle" fullWidth h={44} mt={4} c="var(--accent)" onClick={() => setExpanded(true)}>
          残り{hiddenCount}件も表示
        </Button>
      )}
    </Stack>
  );
};

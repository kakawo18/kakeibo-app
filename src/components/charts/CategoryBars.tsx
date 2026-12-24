'use client';

/**
 * カテゴリ別の額を、いちばん大きい額を基準にした横棒で並べる
 * （ホームの支出・収入の内訳と、振り返りのカテゴリ別の支出で共用）
 */
import { useState } from 'react';
import { Box, Button, Text } from '@mantine/core';
import { IconChevronRight } from '@/components/icons';
import { useIsDark } from '@/hooks/useIsDark';
import { pressable } from '@/components/ui/pressable';
import { useSettings } from '@/contexts/SettingsContext';
import { formatDiff, formatYen } from '@/utils/money';

export interface CategoryBarItem {
  name: string;
  amount: number;
  /** 比べる期間との差。null は比べる記録が無いとき */
  diff?: number | null;
  /** 比べる期間の額。渡すと棒の上に縦の印を重ねる */
  previous?: number;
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
  const isDark = useIsDark();
  const [expanded, setExpanded] = useState(false);
  const bars = items.filter((item) => !item.note);
  // 残りを開いても棒の長さが変わらないよう、隠している分も含めて決める
  const max = Math.max(...bars.flatMap((item) => [item.amount, item.previous ?? 0]), 1);
  const percent = (value: number) => `${(Math.max(0, value) / max) * 100}%`;
  const hasDiff = items.some((item) => item.diff !== undefined && item.diff !== null);
  // 1件だけ隠しても行数は変わらないので、そのときは全部出す
  const hiddenCount = expanded || bars.length <= INITIAL_COUNT + 1 ? 0 : bars.length - INITIAL_COUNT;
  const shown = [
    ...bars.slice(0, bars.length - hiddenCount),
    ...items.filter((item) => item.note),
  ];

  return (
    <>
      {shown.map((item) => (
        <Box
          key={`${item.note ?? ''}:${item.name}`}
          className={onSelect ? 'ledger-row' : undefined}
          py={9}
          style={{ cursor: onSelect ? 'pointer' : undefined }}
          {...(onSelect ? pressable(() => onSelect(item.name), `${item.name} ${formatYen(item.amount)}。取引を見る`) : {})}
        >
          <div className="amount-row">
            <span className="amount-name">
              {item.name}
              {item.note && <Text component="span" fz={13} c="dimmed" ml={8}>{item.note}</Text>}
            </span>
            <span className="amount-value tabular-nums">{formatYen(item.amount)}</span>
            {hasDiff && (
              <span className="amount-diff tabular-nums">
                {item.diff === undefined || item.diff === null ? '' : formatDiff(item.diff)}
              </span>
            )}
            {onSelect && <span className="amount-more"><IconChevronRight size={14} aria-hidden /></span>}
          </div>
          {!item.note && (
            <div className="amount-bar">
              <div className="amount-bar-fill" style={{ width: percent(item.amount), background: getColor(item.name, isDark) }} />
              {item.previous !== undefined && (
                <div className="amount-bar-mark" style={{ left: percent(item.previous) }} />
              )}
            </div>
          )}
        </Box>
      ))}
      {hiddenCount > 0 && (
        <Button variant="default" fullWidth h={44} mt={8} onClick={() => setExpanded(true)}>
          残り{hiddenCount}件も表示
        </Button>
      )}
    </>
  );
};

'use client';

/**
 * カテゴリ別の額。面積図（広さ = 額）の下に、額と差を1行ずつ並べる
 * （ホームの支出・収入の内訳、投資の内訳、振り返りのカテゴリ別の支出で共用）
 */
import { useState } from 'react';
import { Box, Button, Text } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { IconChevronRight } from '@/components/icons';
import { useIsDark } from '@/hooks/useIsDark';
import { pressable } from '@/components/ui/pressable';
import { useSettings } from '@/contexts/SettingsContext';
import { formatDiff, formatYen } from '@/utils/money';
import { fitTileLabel, INLINE_GAP, LABEL_LINE_HEIGHT, layoutTiles } from './treemap';

export interface CategoryBreakdownItem {
  name: string;
  amount: number;
  /** 比べる期間との差。null は比べる記録が無いとき */
  diff?: number | null;
  /** 名前の後ろに添える説明。面積図には入れない */
  note?: string;
}

/** 最初に見せる行の数。カテゴリが多いと、下にあるものまで遠くなるため */
const INITIAL_COUNT = 8;
const FIGURE_HEIGHT = 260;
/** 区画のあいだのすき間 */
const GAP = 2;
/** 区画の色の濃さ（%）。額が大きいほど濃くして、大きい支出を先に目に入れる */
const TINT = { min: 26, max: 62 };

interface AreaFigureProps {
  /** 額の大きい順。0円は含めない */
  items: CategoryBreakdownItem[];
  colorOf: (name: string) => string;
  onSelect?: (name: string) => void;
}

/** 面積図。同じ内容の行が下にあるので、読み上げとキーボードの操作は行のほうに任せる */
const AreaFigure = ({ items, colorOf, onSelect }: AreaFigureProps) => {
  const { ref, width } = useElementSize<HTMLDivElement>();
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const tiles = layoutTiles(items.map((item) => item.amount), width, FIGURE_HEIGHT);

  return (
    <div ref={ref} className="area-figure" style={{ height: FIGURE_HEIGHT }} aria-hidden>
      {tiles.map((tile, index) => {
        const { name, amount } = items[index];
        // 境目を画素にそろえる。右端と下端はすき間を空けない
        const left = Math.round(tile.x);
        const top = Math.round(tile.y);
        const right = Math.round(tile.x + tile.width);
        const bottom = Math.round(tile.y + tile.height);
        const tileWidth = Math.max(1, right - left - (right < Math.round(width) ? GAP : 0));
        const tileHeight = Math.max(1, bottom - top - (bottom < FIGURE_HEIGHT ? GAP : 0));
        const share = `${Math.round((amount / total) * 100)}%`;
        const label = fitTileLabel(name, share, tileWidth, tileHeight);
        const tint = TINT.min + (TINT.max - TINT.min) * Math.sqrt(amount / items[0].amount);
        return (
          <div
            key={name}
            className="area-tile"
            title={`${name} ${formatYen(amount)}（${share}）`}
            onClick={onSelect && (() => onSelect(name))}
            style={{
              left,
              top,
              width: tileWidth,
              height: tileHeight,
              display: label?.inline ? 'flex' : undefined,
              gap: `${INLINE_GAP}em`,
              padding: label?.padding,
              fontSize: label?.fontSize,
              lineHeight: LABEL_LINE_HEIGHT,
              cursor: onSelect ? 'pointer' : undefined,
              background: `color-mix(in srgb, ${colorOf(name)} ${tint.toFixed(0)}%, var(--app-surface))`,
            }}
          >
            {label && (
              <>
                <div className="area-tile-name" style={{ WebkitLineClamp: label.lines }}>{name}</div>
                <div className="area-tile-share tabular-nums">{share}</div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

interface CategoryBreakdownProps {
  items: CategoryBreakdownItem[];
  onSelect?: (name: string) => void;
}

export const CategoryBreakdown = ({ items, onSelect }: CategoryBreakdownProps) => {
  const { getColor } = useSettings();
  const isDark = useIsDark();
  const [expanded, setExpanded] = useState(false);
  const colorOf = (name: string) => getColor(name, isDark);

  const main = items.filter((item) => !item.note);
  const inFigure = main.filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount);
  // 1つだけのときは、全体を1色で塗った四角にしかならないので出さない
  const hasFigure = inFigure.length > 1;
  const hasDiff = items.some((item) => item.diff !== undefined && item.diff !== null);
  // 1件だけ隠しても行数は変わらないので、そのときは全部出す
  const hiddenCount = expanded || main.length <= INITIAL_COUNT + 1 ? 0 : main.length - INITIAL_COUNT;
  const shown = [
    ...main.slice(0, main.length - hiddenCount),
    ...items.filter((item) => item.note),
  ];

  return (
    <>
      {hasFigure && <AreaFigure items={inFigure} colorOf={colorOf} onSelect={onSelect} />}
      {shown.map((item) => (
        <Box
          key={`${item.note ?? ''}:${item.name}`}
          className={onSelect ? 'ledger-row' : undefined}
          py={10}
          style={{ cursor: onSelect ? 'pointer' : undefined }}
          {...(onSelect ? pressable(() => onSelect(item.name), `${item.name} ${formatYen(item.amount)}。取引を見る`) : {})}
        >
          <div className="amount-row">
            {hasFigure && (
              <span
                className="amount-swatch"
                style={{ background: item.note || item.amount <= 0 ? undefined : colorOf(item.name) }}
                aria-hidden
              />
            )}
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

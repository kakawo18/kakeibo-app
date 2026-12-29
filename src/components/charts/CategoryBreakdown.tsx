'use client';

/**
 * カテゴリ別の額
 *
 * - CategoryBreakdown: 面積図（広さ = 額）の下に、額と差を列で並べる
 *   （ホームの収入の内訳、投資の内訳、振り返りのカテゴリ別の支出で共用）
 * - CategoryFigure: 面積図だけ（ホームの支出の内訳）
 */
import { useState } from 'react';
import { Button } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { useIsDark } from '@/hooks/useIsDark';
import { pressable } from '@/components/ui/pressable';
import { inkOn } from '@/config/colorPalette';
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

/** 畳んだボタンに重ねて見せる色の印の数 */
const CLUSTER_COUNT = 3;
/** 最初に見せる数。カテゴリが多いと、下にあるものまで遠くなるため */
const INITIAL_COUNT = 8;
const FIGURE_HEIGHT = 260;
/** 区画のあいだのすき間 */
const GAP = 2;

interface AreaFigureProps {
  /** 額の大きい順。0円は含めない */
  items: CategoryBreakdownItem[];
  colorOf: (name: string) => string;
  onSelect?: (name: string) => void;
  /** 下に一覧が無い。区画そのものを読み上げとキーボードで押せるようにする */
  standalone?: boolean;
}

/** 面積図。同じ内容の一覧が下にあるときは、読み上げとキーボードの操作は一覧のほうに任せる */
const AreaFigure = ({ items, colorOf, onSelect, standalone = false }: AreaFigureProps) => {
  const { ref, width } = useElementSize<HTMLDivElement>();
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const tiles = layoutTiles(items.map((item) => item.amount), width, FIGURE_HEIGHT);

  return (
    <div
      ref={ref}
      className="area-figure"
      style={{ height: FIGURE_HEIGHT, marginBottom: standalone ? 0 : undefined }}
      aria-hidden={!standalone || undefined}
    >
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
        const color = colorOf(name);
        return (
          <div
            key={name}
            className="area-tile"
            title={`${name} ${formatYen(amount)}（${share}）`}
            {...(standalone && onSelect
              ? pressable(() => onSelect(name), `${name} ${formatYen(amount)}。取引を見る`)
              : { onClick: onSelect && (() => onSelect(name)) })}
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
              background: color,
              color: inkOn(color),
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

/** 2〜3列に並べる一覧の1件。名前の下に額と差を置く */
const AmountCell = ({ item, color }: { item: CategoryBreakdownItem; color?: string }) => (
  <>
    <div className="amount-name">
      {color && <span className="amount-swatch" style={{ background: color }} aria-hidden />}
      <span className="amount-label">{item.name}</span>
      {item.note && <span className="figure-note">{item.note}</span>}
    </div>
    <div className="amount-figures tabular-nums">
      <span className="amount-value">{formatYen(item.amount)}</span>
      {item.diff !== undefined && item.diff !== null && <span className="amount-diff">{formatDiff(item.diff)}</span>}
    </div>
  </>
);

interface CategoryFigureProps {
  items: CategoryBreakdownItem[];
  onSelect: (name: string) => void;
}

/** 面積図だけを出す。額は、押して開いた先で見せる */
export const CategoryFigure = ({ items, onSelect }: CategoryFigureProps) => {
  const { getColor } = useSettings();
  const isDark = useIsDark();
  return (
    <AreaFigure
      items={items.filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount)}
      colorOf={(name) => getColor(name, isDark)}
      onSelect={onSelect}
      standalone
    />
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
  // 1件だけ隠しても長さは変わらないので、そのときは全部出す
  const hiddenCount = expanded || main.length <= INITIAL_COUNT + 1 ? 0 : main.length - INITIAL_COUNT;
  // 押して広げた分だけ、ボタンのあった所から1つずつ飛び出すように出す
  const burstFrom = expanded ? INITIAL_COUNT : Infinity;
  const cluster = main.slice(main.length - hiddenCount).filter((item) => item.amount > 0).slice(0, CLUSTER_COUNT);
  const shown = [
    ...main.slice(0, main.length - hiddenCount),
    ...items.filter((item) => item.note),
  ];

  return (
    <>
      {hasFigure && <AreaFigure items={inFigure} colorOf={colorOf} onSelect={onSelect} />}
      <div className="amount-grid">
        {shown.map((item, index) => (
          <div
            key={`${item.note ?? ''}:${item.name}`}
            className={`amount-cell${onSelect ? ' ledger-row' : ''}`}
            data-burst={(index >= burstFrom && !item.note) || undefined}
            style={{ '--burst-order': index - INITIAL_COUNT } as React.CSSProperties}
            {...(onSelect ? pressable(() => onSelect(item.name), `${item.name} ${formatYen(item.amount)}。取引を見る`) : {})}
          >
            <AmountCell item={item} color={hasFigure && !item.note && item.amount > 0 ? colorOf(item.name) : undefined} />
          </div>
        ))}
      </div>
      {hiddenCount > 0 && (
        <Button variant="default" fullWidth h={44} mt={8} onClick={() => setExpanded(true)}>
          {hasFigure && cluster.length > 0 && (
            <span className="swatch-cluster" aria-hidden>
              {cluster.map((item) => <span key={item.name} style={{ background: colorOf(item.name) }} />)}
            </span>
          )}
          残り{hiddenCount}件も表示
        </Button>
      )}
    </>
  );
};

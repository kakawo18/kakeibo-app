'use client';

/**
 * グラフで選んでいる点の値。系列の色の見本を兼ねるので、別に凡例は置かない
 */
import { Text } from '@mantine/core';

export interface ReadoutItem {
  label: string;
  value: string;
  /** 省くと色の見本を出さない（合計など、グラフに系列が無い値） */
  color?: string;
  shape?: 'square' | 'line';
}

export const ChartReadout = ({ title, items }: { title: string; items: ReadoutItem[] }) => {
  // 値が1つだけなら、名前は節の見出しと同じになるので出さない
  if (items.length === 1 && !items[0].color) {
    return <Text fz={15} fw={700} mb={14} className="tabular-nums">{title}　{items[0].value}</Text>;
  }
  return (
    <>
      <Text fz={15} fw={700} mb={4} className="tabular-nums">{title}</Text>
      <dl className="chart-readout">
        {items.map((item) => (
          <div key={item.label}>
            <dt>
              {item.color && (
                <span className="chart-swatch" data-shape={item.shape ?? 'square'} style={{ background: item.color }} aria-hidden />
              )}
              {item.label}
            </dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
};

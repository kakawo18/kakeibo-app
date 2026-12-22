'use client';

/**
 * グラフで選んでいる点の値。系列の色の見本を兼ねるので、別に凡例は置かない
 */
import { Group, Text } from '@mantine/core';

export interface ReadoutItem {
  label: string;
  value: string;
  /** 省くと色の見本を出さない（合計など、グラフに系列が無い値） */
  color?: string;
  shape?: 'square' | 'line';
}

export const ChartReadout = ({ title, items }: { title: string; items: ReadoutItem[] }) => (
  <Group className="chart-readout" gap="6px 16px" mb="sm" align="baseline">
    <Text fz={15} fw={700} className="tabular-nums">{title}</Text>
    {items.map((item) => (
      <Text key={item.label} fz={13} c="dimmed" component="span">
        {item.color && (
          <span className="chart-swatch" data-shape={item.shape ?? 'square'} style={{ background: item.color }} aria-hidden />
        )}
        {item.label}
        <Text component="span" fz={14} fw={700} ml={6} className="tabular-nums" style={{ color: 'var(--ink-1)' }}>
          {item.value}
        </Text>
      </Text>
    ))}
  </Group>
);

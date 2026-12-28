'use client';

/**
 * グラフの下に畳んで置く、年ごとの金額の表
 *
 * 1年分の額はグラフを押せば読めるので、並べて見たいときだけ開く。
 */
import { useState } from 'react';
import { Box, Button } from '@mantine/core';
import { formatYen } from '@/utils/money';

export interface AnnualValueColumn {
  key: string;
  label: string;
  /** グラフの系列の色。合計など、グラフに系列が無いものは省く */
  color?: string;
}

interface AnnualValueTableProps {
  /** 何の表か（読み上げに使う） */
  title: string;
  columns: AnnualValueColumn[];
  rows: { year: number; yearLabel: string; values: Record<string, number> }[];
}

export const AnnualValueTable = ({ title, columns, rows }: AnnualValueTableProps) => {
  const [opened, setOpened] = useState(false);

  return (
    <Box mt={12}>
      <Button variant="default" h={44} aria-expanded={opened} onClick={() => setOpened(!opened)}>
        {opened ? '表を閉じる' : '年ごとの金額を表で見る'}
      </Button>
      {opened && (
        <Box mt={8} style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label={`${title}の表`}>
          <table className="ledger-table" data-wide>
            <thead>
              <tr>
                <th scope="col">年</th>
                {columns.map((column) => <th key={column.key} scope="col">{column.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.year}>
                  <td>{row.yearLabel}</td>
                  {columns.map((column) => {
                    const value = row.values[column.key] ?? 0;
                    return (
                      <td key={column.key} style={{ color: value < 0 ? 'var(--expense)' : undefined }}>
                        {formatYen(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
      )}
    </Box>
  );
};

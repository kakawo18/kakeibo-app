'use client';

import { Button, ButtonProps } from '@mantine/core';
import { useSelectedMonth } from '@/hooks/useSelectedMonth';
import { getCurrentMonth } from '@/utils/dateUtils';

/** 別の月を見ているときだけ出る「今月に戻る」 */
export const BackToCurrentMonth = (props: ButtonProps) => {
  const { selectedMonth, setMonth } = useSelectedMonth();
  const currentMonth = getCurrentMonth();
  if (selectedMonth === currentMonth) return null;
  return (
    <Button className="back-to-month" variant="subtle" h={44} px="sm" onClick={() => setMonth(currentMonth)} {...props}>
      今月に戻る
    </Button>
  );
};

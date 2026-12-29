'use client';

/**
 * 収入・支出・収支と、前月との差。予算の残りのすぐ下に置く
 *
 * 収入は押すと内訳を開く（支出の内訳は下にいつも出ている）。
 */
import { Figure, Figures } from '@/components/ui/Figures';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { MonthOverview } from '@/domain/monthOverview';
import { formatDiff, formatSignedYen, formatYen } from '@/utils/money';

/** 差の名前。今月の途中は、前月の同じ日までと比べている */
const diffHeading = (comparedUntilDay: number | null) =>
  comparedUntilDay === null ? '前月との差' : `前月の${comparedUntilDay}日までとの差`;

interface MonthTotalsProps {
  overview: MonthOverview;
  month: string;
  onOpenIncome?: () => void;
}

export const MonthTotals = ({ overview, month, onOpenIncome }: MonthTotalsProps) => {
  const { totals, diff, comparedUntilDay, categories } = overview;
  // 上の「使った」額と食い違って見えないよう、予算の外の支出を含むことを添える
  const outside = categories.filter((category) => category.outsideBudget);
  const expenseNote =
    outside.length === 0 ? undefined : outside.length === 1 ? `${outside[0].name}込み` : '予算外込み';

  return (
    <section aria-label="収入と支出" className="section-body">
      <Figures>
        <Figure
          label="収入"
          value={<RollingNumber text={formatYen(totals.income)} memoryKey={`income:${month}`} />}
          sub={diff && formatDiff(diff.income)}
          onPress={onOpenIncome}
          pressLabel={`収入 ${formatYen(totals.income)}。内訳を開く`}
        />
        <Figure
          label="支出"
          note={expenseNote}
          value={<RollingNumber text={formatYen(totals.expense)} memoryKey={`expense:${month}`} />}
          sub={diff && formatDiff(diff.expense)}
        />
        <Figure
          label="収支"
          value={<RollingNumber text={formatSignedYen(totals.net)} memoryKey={`net:${month}`} />}
          sub={diff && formatDiff(diff.net)}
          color={totals.net > 0 ? 'var(--income)' : totals.net < 0 ? 'var(--expense)' : undefined}
        />
      </Figures>
      {diff && <div className="hero-caption">{diffHeading(comparedUntilDay)}</div>}
    </section>
  );
};

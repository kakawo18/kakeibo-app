/**
 * 取引の一覧に添える合計
 *
 * 「支出」「収入」はホームの月の集計と同じ額にする（投資・立替金・立替回収などは数えない）。
 */
import { Transaction } from '@/types';
import { TransactionRules } from '@/domain/transactionRules';

export interface ListTotals {
  expense: number;
  income: number;
  /** 支出にも収入にも数えない取引しか無いときの合計（投資で絞り込んだときなど）。ほかの取引があれば 0 */
  excluded: number;
}

export const summarizeListTotals = (transactions: Transaction[], rules: TransactionRules): ListTotals => {
  let expense = 0;
  let income = 0;
  let excluded = 0;
  for (const t of transactions) {
    if (t.type === 'expense') {
      if (rules.isExcludedFromExpense(t)) excluded += t.amount;
      else expense += t.amount;
    } else if (rules.isExcludedFromIncome(t)) excluded += t.amount;
    else income += t.amount;
  }
  return { expense, income, excluded: expense === 0 && income === 0 ? excluded : 0 };
};

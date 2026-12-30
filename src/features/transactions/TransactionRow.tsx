'use client';

/**
 * 取引1件の行
 *
 * 履歴タブのリストと、カレンダーの日別内訳で共用する。
 * 同じ取引が場所によって違う見た目になるのを避けるため、行の描画はここに集約する。
 *
 * 1行目に店の名前などのメモ（無ければサブカテゴリかカテゴリ）、その下にカテゴリと支払方法、右に額を置く。
 * 行を押すと編集フォームが開く。削除は編集フォームから行う（一覧での誤操作を防ぐため）。
 */
import { Fragment } from 'react';
import { Text } from '@mantine/core';
import { useIsDark } from '@/hooks/useIsDark';
import { Transaction } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import { pressable } from '@/components/ui/pressable';
import { findMatchRanges } from '@/domain/transactionSearch';
import { formatSignedYen, formatYen } from '@/utils/money';

interface TransactionRowProps {
  transaction: Transaction;
  onEdit: (transaction: Transaction) => void;
  /** 検索語（正規化済み）。メモと支払方法の一致した部分を強調する */
  highlightTerms?: string[];
  /** 上の行との間に線を引くか */
  divided?: boolean;
}

/** 一致の手前に残す文字数。長いメモでは、一致した所が1行に収まるよう前を省く */
const EXCERPT_LEAD = 8;

/** 一致した部分を <mark> で強調する。一致が後ろにある長いメモは手前を「…」で省く */
const HighlightedText: React.FC<{ text: string; terms?: string[] }> = ({ text, terms }) => {
  const ranges = terms ? findMatchRanges(text, terms) : [];
  if (ranges.length === 0) return <>{text}</>;

  const start = ranges[0][0] > EXCERPT_LEAD * 2 ? ranges[0][0] - EXCERPT_LEAD : 0;
  const parts: React.ReactNode[] = start > 0 ? ['…'] : [];
  let cursor = start;
  ranges.forEach(([from, to]) => {
    if (from > cursor) parts.push(text.slice(cursor, from));
    parts.push(
      <mark key={from} className="search-hit">
        {text.slice(from, to)}
      </mark>
    );
    cursor = to;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
};

export const TransactionRow: React.FC<TransactionRowProps> = ({
  transaction,
  onEdit,
  highlightTerms,
  divided = false,
}) => {
  const { getColor, rules } = useSettings();
  const isDark = useIsDark();

  // 改名前の名前で記録された取引も今の名前で表示する（#97）
  const category = rules.categoryName(transaction);
  const subcategory = rules.subcategoryName(transaction);
  const categoryLabel = subcategory ? `${category}（${subcategory}）` : category;
  const { description } = transaction;
  const paymentMethod = rules.paymentMethodName(transaction);
  const isIncome = transaction.type === 'income';
  // 役割を廃止したので新規には付かない。過去の取引を説明するために残している
  const isWithdrawal = transaction.transactionType === 'card_withdrawal';

  const highlight = (text: string) => <HighlightedText text={text} terms={highlightTerms} />;
  // 1行目に、いちばん見分けのつくものを置く。残りはその下に添える
  const main = description ? highlight(description) : subcategory || category;
  const details = [
    (description || subcategory) && { key: 'category', node: category },
    description && subcategory && { key: 'subcategory', node: subcategory },
    paymentMethod && { key: 'payment', node: highlight(paymentMethod) },
    isWithdrawal && { key: 'withdrawal', node: 'カードの引き落とし' },
  ].filter((detail) => !!detail);
  const swatch = (
    <span className="amount-swatch" style={{ background: getColor(subcategory || category, isDark) }} />
  );

  return (
    <div
      className="transaction-row ledger-row"
      data-divided={divided || undefined}
      {...pressable(
        () => onEdit(transaction),
        `${categoryLabel} ${isIncome ? '+' : '-'}${transaction.amount.toLocaleString()}円を編集`
      )}
    >
      <div style={{ minWidth: 0 }}>
        <div className="transaction-line" data-main>
          {details.length === 0 && swatch}
          <span>{main}</span>
        </div>
        {details.length > 0 && (
          <div className="transaction-line">
            {swatch}
            <span>
              {details.map(({ key, node }, index) => <Fragment key={key}>{index > 0 && '、'}{node}</Fragment>)}
            </span>
          </div>
        )}
      </div>
      <Text fz={16} fw={600} className={`tabular-nums ${isIncome ? 'amount-income' : ''}`}>
        {isIncome ? formatSignedYen(transaction.amount) : formatYen(transaction.amount)}
      </Text>
    </div>
  );
};

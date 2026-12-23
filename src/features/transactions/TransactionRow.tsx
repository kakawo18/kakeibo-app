'use client';

/**
 * 取引1件の行
 *
 * 履歴タブのリストと、カレンダーの日別内訳で共用する。
 * 同じ取引が場所によって違う見た目になるのを避けるため、行の描画はここに集約する。
 *
 * 店の名前などのメモを主役にし、カテゴリと支払方法は下に添える（メモが無ければカテゴリが主役）。
 * 行を押すと編集フォームが開く。削除は編集フォームから行う（一覧での誤操作を防ぐため）。
 */
import { Badge, Box, Group, Text } from '@mantine/core';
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
  const categoryLabel = subcategory ? `${category}・${subcategory}` : category;
  const { description, paymentMethod } = transaction;
  const isIncome = transaction.type === 'income';

  return (
    <Group
      className="ledger-row"
      gap={12}
      wrap="nowrap"
      mih={60}
      px="md"
      py={9}
      style={{ cursor: 'pointer', borderTop: divided ? '1px solid var(--hairline)' : undefined }}
      {...pressable(
        () => onEdit(transaction),
        `${categoryLabel} ${isIncome ? '+' : '-'}${transaction.amount.toLocaleString()}円を編集`
      )}
    >
      <Box
        w={9}
        h={9}
        style={{ borderRadius: '50%', background: getColor(subcategory || category, isDark), flexShrink: 0 }}
      />
      <Box style={{ minWidth: 0, flex: 1 }}>
        <Text fz={15} fw={600} truncate lh={1.4}>
          {description ? <HighlightedText text={description} terms={highlightTerms} /> : categoryLabel}
        </Text>
        <Group gap={6} wrap="nowrap">
          {(description || paymentMethod) && (
            <Text fz={13} c="dimmed" truncate lh={1.4}>
              {description && categoryLabel}
              {description && paymentMethod && '、'}
              {paymentMethod && <HighlightedText text={paymentMethod} terms={highlightTerms} />}
            </Text>
          )}
          {/* 役割を廃止したので新規には付かない。過去の取引を説明するために残している */}
          {transaction.transactionType === 'card_withdrawal' && (
            <Badge size="xs" variant="light" color="gray" style={{ flexShrink: 0 }}>
              引落
            </Badge>
          )}
        </Group>
      </Box>
      <Text
        fz={16}
        fw={700}
        className={`tabular-nums ${isIncome ? 'amount-income' : ''}`}
        style={{ flexShrink: 0 }}
      >
        {isIncome ? formatSignedYen(transaction.amount) : formatYen(transaction.amount)}
      </Text>
    </Group>
  );
};

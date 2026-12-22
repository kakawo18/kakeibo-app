'use client';

/**
 * 履歴タブ (/history)
 *
 * 選択中の月の取引を「リスト」と「カレンダー」の2つの見せ方で確認する。
 * どちらも同じ取引を見る目的なので、タブを分けずにこの画面の中で切り替える。
 *
 * 検索欄に入力すると、月に関係なく全期間の取引から探して一覧にする
 * （一致の規則は domain/transactionSearch.ts。Claude 連携の検索と同じ）。
 * 全期間を使うので、検索中は過去の取引も読む（#125）。
 *
 * useSearchParams（表示月）を使うため Suspense で包む。
 */
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Box,
  CloseButton,
  Container,
  Loader,
  Paper,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue, useMediaQuery } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { SwipeArea } from '@/components/ui/SwipeArea';
import {
  CalendarView,
  CategoryFilterChips,
  TransactionForm,
  TransactionList,
  type TransactionFilter,
} from '@/features/transactions';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { parseSearchQuery, searchTransactions } from '@/domain/transactionSearch';
import { useSelectedMonth } from '@/hooks/useSelectedMonth';
import { formatMonthLocal } from '@/utils/dateUtils';
import { monthNeedsHistory } from '@/data/transactionWindow';
import { HistoryLoading, HistoryPartialNotice, useHistoryFor } from '@/components/ui/HistoryGate';
import { Transaction } from '@/types';

/** 検索結果を一度に描く件数（全期間だと数千件になりうる） */
const SEARCH_PAGE_SIZE = 100;

function HistoryContent() {
  const isMobile = useMediaQuery('(max-width: 768px)');
  const { transactions, recentFrom } = useTransactions();
  const { rules } = useSettings();
  const { selectedMonth, setMonth, goPreviousMonth, goNextMonth } = useSelectedMonth();
  const [query, setQuery] = useState('');
  // 1文字ごとに全期間を探し直さないよう、入力が止まってから検索する
  const [debouncedQuery] = useDebouncedValue(query.trim(), 200);
  const searching = debouncedQuery !== '';
  // 直近13か月より前の月と、検索中は過去の取引を読み、そろうまで一覧を出さない（#125）
  const history = useHistoryFor(searching || monthNeedsHistory(selectedMonth, recentFrom));
  // 表示の種類は URL に持つ。切り替えのリンクは共通ヘッダー（AppHeader）にある
  const searchParams = useSearchParams();
  const isCalendar = searchParams.get('view') === 'calendar';
  // ホームの内訳から開いたときは ?category= のカテゴリで絞り込んだ状態から始める
  const [filter, setFilter] = useState<TransactionFilter>(() => {
    const category = searchParams.get('category');
    return category ? { category } : null;
  });
  const [formOpened, setFormOpened] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const selectedMonthTransactions = useMemo(
    () => transactions.filter((t) => formatMonthLocal(t.date) === selectedMonth),
    [transactions, selectedMonth]
  );

  const searchResults = useMemo(
    () => (searching ? searchTransactions(transactions, debouncedQuery, rules) : []),
    [searching, transactions, debouncedQuery, rules]
  );
  const highlightTerms = useMemo(() => parseSearchQuery(debouncedQuery).textTerms, [debouncedQuery]);

  // カレンダーには選択月の1日を渡す。月内の日付が選ばれても表示月は変えない
  const calendarValue = useMemo(() => new Date(`${selectedMonth}-01T00:00:00`), [selectedMonth]);

  const handleEditTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setFormOpened(true);
  };

  const handleCloseForm = () => setFormOpened(false);

  // 月を切り替えたら検索は終える（検索は全期間が対象で、月の切り替えと両立しない）
  const [searchedMonth, setSearchedMonth] = useState(selectedMonth);
  if (searchedMonth !== selectedMonth) {
    setSearchedMonth(selectedMonth);
    setQuery('');
  }

  const listed = searching ? searchResults : selectedMonthTransactions;
  // 絞り込んでいるカテゴリの取引がこの月に無ければ、絞り込まずに出す
  // （空の一覧だけが残り、外すチップも見えない状態にしない）
  const activeFilter =
    filter &&
    listed.some((t) => ('kind' in filter ? t.type === filter.kind : rules.chartKey(t) === filter.category))
      ? filter
      : null;

  return (
    <Container size="sm" px="md">
      <Stack gap={12} mb={12}>
        <TextInput
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="店の名前や金額で全期間から探す"
          aria-label="取引を検索"
          type="search"
          enterKeyHint="search"
          radius={12}
          styles={{ input: { height: 46, minHeight: 46 } }}
          leftSection={<IconSearch size={18} />}
          leftSectionWidth={44}
          rightSection={
            query ? <CloseButton size="lg" aria-label="検索をやめる" onClick={() => setQuery('')} /> : null
          }
        />
        {history.ready && (searching || !isCalendar) && (
          <CategoryFilterChips transactions={listed} value={activeFilter} onChange={setFilter} />
        )}
      </Stack>

      {/* 一覧の上を左右にスワイプすると月が変わる。
          カレンダー側のスワイプは切ってある（入れ子にすると月が2つ進む）。
          検索中は月の切り替えが意味を持たないので止める */}
      <SwipeArea enabled={isMobile && !searching} onPrevious={goPreviousMonth} onNext={goNextMonth}>
        <Stack gap="md">
          <HistoryPartialNotice complete={history.complete} />

          {!history.ready ? (
            <Paper className="ledger-card">
              <HistoryLoading />
            </Paper>
          ) : searching ? (
            <Box key={`search-${debouncedQuery}`} className="chart-swap">
              <TransactionList
                transactions={searchResults}
                onEditTransaction={handleEditTransaction}
                filter={activeFilter}
                title="検索結果（全期間）"
                emptyText={`「${debouncedQuery}」に一致する取引はありません`}
                showYear
                pageSize={SEARCH_PAGE_SIZE}
                highlightTerms={highlightTerms}
              />
            </Box>
          ) : !isCalendar ? (
            <Box key="list" className="chart-swap">
              <TransactionList
                transactions={selectedMonthTransactions}
                onEditTransaction={handleEditTransaction}
                filter={activeFilter}
                emptyText="この月の取引はまだありません"
              />
            </Box>
          ) : (
            <Paper key="calendar" className="ledger-card chart-swap" p="xs">
              <CalendarView
                value={calendarValue}
                // 日付タップは下の欄に内訳を出すだけなので、選択の通知は不要
                onChange={() => {}}
                // 前後の月の日付も画面に出て選べるので、表示月に絞らずに渡す。
                // カレンダー側が画面に出ている42日分だけを使う（#114）
                transactions={transactions}
                showHeader={false}
                swipeable={false}
                onMonthChange={setMonth}
                onEditTransaction={handleEditTransaction}
              />
            </Paper>
          )}
        </Stack>
      </SwipeArea>

      <TransactionForm
        opened={formOpened}
        onClose={handleCloseForm}
        editingTransaction={editingTransaction}
      />
    </Container>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <Container size="lg" py={80}>
          <Stack align="center" gap="sm">
            <Loader size="sm" color="indigo" />
            <Text size="sm" c="dimmed">データを読み込み中...</Text>
          </Stack>
        </Container>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}

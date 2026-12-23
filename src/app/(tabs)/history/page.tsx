'use client';

/**
 * 履歴タブ (/history)
 *
 * 選択中の月の取引を「リスト」と「カレンダー」の2つの見せ方で確認する。
 * どちらも同じ取引を見る目的なので、タブを分けずにこの画面の中で切り替える。
 *
 * 検索欄に入力すると、月に関係なく全期間の取引から探して一覧にする
 * （一致の規則は domain/transactionSearch.ts。Claude 連携の検索と同じ）。
 * 全期間を使うので、検索中は過去の取引も読む（#125）。読み終わるまでは直近13か月の結果を先に出す。
 *
 * useSearchParams（表示月）を使うため Suspense で包む。
 */
import { Suspense, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ActionIcon,
  Box,
  Button,
  CloseButton,
  Container,
  Loader,
  Paper,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue, useMediaQuery } from '@mantine/hooks';
import { IconCalendar, IconFilter, IconList, IconSearch, IconX } from '@/components/icons';
import { PageControls } from '@/components/nav/PageControls';
import { DetailModal } from '@/components/ui/DetailModal';
import { MonthNav } from '@/components/ui/MonthNav';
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
  const router = useRouter();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const { transactions, recentFrom } = useTransactions();
  const { rules } = useSettings();
  const { selectedMonth, setMonth, goPreviousMonth, goNextMonth } = useSelectedMonth();
  const [query, setQuery] = useState('');
  // モバイルでは検索欄を畳んでおき、画面の下の検索ボタンで開く（デスクトップではいつも出す）
  const [searchOpened, setSearchOpened] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [filterOpened, setFilterOpened] = useState(false);
  // 1文字ごとに全期間を探し直さないよう、入力が止まってから検索する
  const [debouncedQuery] = useDebouncedValue(query.trim(), 200);
  const searching = debouncedQuery !== '';
  // 直近13か月より前の月と、検索中は過去の取引を読み、そろうまで一覧を出さない（#125）
  const history = useHistoryFor(searching || monthNeedsHistory(selectedMonth, recentFrom));
  // 表示の種類は URL に持つ。切り替えはモバイルは下の PageControls、デスクトップは共通ヘッダー（AppHeader）にある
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
    setSearchOpened(false);
  }

  const listed = searching ? searchResults : selectedMonthTransactions;
  // 絞り込んでいるカテゴリの取引がこの月に無ければ、絞り込まずに出す
  // （空の一覧だけが残り、外すチップも見えない状態にしない）
  const activeFilter =
    filter &&
    listed.some((t) => ('kind' in filter ? t.type === filter.kind : rules.chartKey(t) === filter.category))
      ? filter
      : null;

  const openSearch = () => {
    // iOS は、押した操作の中で欄にフォーカスしないとキーボードを出さない。先に欄を描いてから移す
    flushSync(() => setSearchOpened(true));
    window.scrollTo({ top: 0, behavior: 'instant' });
    searchRef.current?.focus();
  };
  const closeSearch = () => {
    setQuery('');
    setSearchOpened(false);
  };
  const searchShown = searchOpened || query !== '';

  const switchView = () => {
    const next = new URLSearchParams(searchParams);
    if (isCalendar) next.delete('view');
    else next.set('view', 'calendar');
    router.replace(`/history?${next.toString()}`, { scroll: false });
  };

  const canFilter = (searching || (history.ready && !isCalendar)) && listed.length > 0;
  const activeFilterLabel =
    activeFilter && ('kind' in activeFilter ? (activeFilter.kind === 'income' ? '収入' : '支出') : activeFilter.category);

  return (
    <Container size="sm" px="md" data-searching={searchShown || undefined}>
      <Stack gap={12} mb={{ base: searchShown || activeFilterLabel ? 12 : 0, sm: 12 }}>
        <TextInput
          ref={searchRef}
          visibleFrom={searchShown ? undefined : 'sm'}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            // キーボードの「検索」で、結果を隠しているキーボードを閉じる
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }}
          placeholder="店の名前や金額で全期間から探す"
          aria-label="取引を検索"
          type="search"
          enterKeyHint="search"
          radius={12}
          styles={{ input: { height: 46, minHeight: 46 } }}
          leftSection={<IconSearch size={18} />}
          leftSectionWidth={44}
          rightSection={
            query ? (
              <CloseButton size="lg" visibleFrom="sm" aria-label="検索をやめる" onClick={closeSearch} />
            ) : null
          }
        />
        {canFilter && (
          <Box visibleFrom="sm">
            <CategoryFilterChips transactions={listed} value={activeFilter} onChange={setFilter} />
          </Box>
        )}
        {canFilter && activeFilterLabel && (
          <Text hiddenFrom="sm" fz={14} fw={700} c="var(--accent)">「{activeFilterLabel}」だけを表示中</Text>
        )}
      </Stack>

      {/* 一覧の上を左右にスワイプすると月が変わる。
          カレンダー側のスワイプは切ってある（入れ子にすると月が2つ進む）。
          検索中は月の切り替えが意味を持たないので止める */}
      <SwipeArea enabled={isMobile && !searching} onPrevious={goPreviousMonth} onNext={goNextMonth}>
        <Stack gap="md">
          <HistoryPartialNotice complete={history.complete} />

          {!history.ready && !searching ? (
            <Paper className="ledger-card">
              <HistoryLoading />
            </Paper>
          ) : searching ? (
            <Box key={`search-${debouncedQuery}`} className="chart-swap">
              <TransactionList
                transactions={searchResults}
                onEditTransaction={handleEditTransaction}
                filter={activeFilter}
                title={history.ready ? '検索結果（全期間）' : '検索結果（直近13か月）'}
                partial={!history.ready}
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

      <PageControls>
        {searchShown ? (
          <Button variant="default" h={44} style={{ flex: 1 }} leftSection={<IconX size={18} />} onClick={closeSearch}>
            検索をやめる
          </Button>
        ) : (
          <MonthNav />
        )}
        <div style={{ display: 'flex' }}>
          {canFilter && (
            <ActionIcon
              className="page-control-icon"
              variant={activeFilterLabel ? 'light' : 'subtle'}
              c={activeFilterLabel ? 'var(--accent)' : 'var(--ink-1)'}
              onClick={() => setFilterOpened(true)}
              aria-label={activeFilterLabel ? `絞り込み（${activeFilterLabel}）` : '絞り込み'}
            >
              <IconFilter size={21} />
            </ActionIcon>
          )}
          {!searchShown && (
            <>
              <ActionIcon className="page-control-icon" variant="subtle" c="var(--ink-1)" onClick={openSearch} aria-label="検索">
                <IconSearch size={21} />
              </ActionIcon>
              <ActionIcon
                className="page-control-icon"
                variant="subtle"
                c="var(--ink-1)"
                onClick={switchView}
                aria-label={isCalendar ? 'リストで見る' : 'カレンダーで見る'}
              >
                {isCalendar ? <IconList size={21} /> : <IconCalendar size={21} />}
              </ActionIcon>
            </>
          )}
        </div>
      </PageControls>

      <DetailModal opened={filterOpened} onClose={() => setFilterOpened(false)} title="絞り込み">
        <CategoryFilterChips
          wrap
          transactions={listed}
          value={activeFilter}
          onChange={(next) => {
            setFilter(next);
            setFilterOpened(false);
          }}
        />
      </DetailModal>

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

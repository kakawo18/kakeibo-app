'use client';

/**
 * 履歴タブ (/history)
 *
 * 選択中の月の取引を「一覧」と「カレンダー」の2つの見せ方で確認する。
 * どちらも同じ取引を見る目的なので、タブを分けずにこの画面の中で切り替える。
 * スマホでは左右のスワイプでも切り替わる（月は見出しの矢印で移る）。
 *
 * 検索欄に入力すると、月に関係なく全期間の取引から探して一覧にする
 * （一致の規則は domain/transactionSearch.ts。Claude 連携の検索と同じ）。
 * 全期間を使うので、検索中は過去の取引も読む（#125）。読み終わるまでは直近13か月の結果を先に出す。
 *
 * useSearchParams（表示月）を使うため Suspense で包む。
 */
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ActionIcon,
  Box,
  Button,
  CloseButton,
  Container,
  Group,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useIsMobile } from '@/hooks/useIsMobile';
import { IconFilter, IconSearch } from '@/components/icons';
import { DetailModal } from '@/components/ui/DetailModal';
import { MonthHeading } from '@/components/ui/MonthNav';
import { PageLoading } from '@/components/ui/PageLoading';
import { SwipeArea } from '@/components/ui/SwipeArea';
import {
  CategoryFilterChips,
  SpendingCalendar,
  TransactionForm,
  TransactionList,
  matchesFilter,
  type TransactionFilter,
} from '@/features/transactions';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { parseSearchQuery, searchTransactions } from '@/domain/transactionSearch';
import { useSelectedMonth } from '@/hooks/useSelectedMonth';
import { formatDate, formatMonthLocal } from '@/utils/dateUtils';
import { monthNeedsHistory } from '@/data/transactionWindow';
import { HistoryLoading, HistoryPartialNotice, useHistoryFor } from '@/components/ui/HistoryGate';
import { Transaction } from '@/types';

/** 検索結果を一度に描く件数（全期間だと数千件になりうる） */
const SEARCH_PAGE_SIZE = 100;

const readFilter = (params: URLSearchParams): TransactionFilter => {
  const category = params.get('category');
  if (category) return { category };
  const kind = params.get('kind');
  return kind === 'income' || kind === 'expense' ? { kind } : null;
};

function HistoryContent() {
  const router = useRouter();
  const isMobile = useIsMobile();
  const { transactions, recentFrom } = useTransactions();
  const { rules } = useSettings();
  const { selectedMonth } = useSelectedMonth();
  const [query, setQuery] = useState('');
  // モバイルでは検索欄を畳んでおき、見出しの検索ボタンで開く（デスクトップではいつも出す）
  const [searchOpened, setSearchOpened] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [filterOpened, setFilterOpened] = useState(false);
  // 1文字ごとに全期間を探し直さないよう、入力が止まってから検索する
  const [debouncedQuery] = useDebouncedValue(query.trim(), 200);
  const searching = debouncedQuery !== '';
  // 直近13か月より前の月と、検索中は過去の取引を読み、そろうまで一覧を出さない（#125）
  const history = useHistoryFor(searching || monthNeedsHistory(selectedMonth, recentFrom));
  // 表示の種類は URL に持つ（?view=calendar）
  const searchParams = useSearchParams();
  const isCalendar = searchParams.get('view') === 'calendar';
  // 切り替えたときだけ、新しいほうを来た側から滑り込ませる（開いた直後は動かさない）
  const [viewSwitched, setViewSwitched] = useState(false);
  // 長い一覧の途中から切り替えても、切り替えた先は先頭から見せる
  const shownCalendar = useRef(isCalendar);
  useLayoutEffect(() => {
    if (shownCalendar.current === isCalendar) return;
    shownCalendar.current = isCalendar;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [isCalendar]);
  // 絞り込みも URL に持つ（?category= / ?kind=）
  const filter = readFilter(searchParams);
  const [formOpened, setFormOpened] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  // カレンダーで選んだ日に記録するときの日付
  const [addingOn, setAddingOn] = useState<Date | null>(null);

  const selectedMonthTransactions = useMemo(
    () => transactions.filter((t) => formatMonthLocal(t.date) === selectedMonth),
    [transactions, selectedMonth]
  );

  const searchResults = useMemo(
    () => (searching ? searchTransactions(transactions, debouncedQuery, rules) : []),
    [searching, transactions, debouncedQuery, rules]
  );
  const highlightTerms = useMemo(() => parseSearchQuery(debouncedQuery).textTerms, [debouncedQuery]);

  const handleEditTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setFormOpened(true);
  };

  const handleAddOn = (date: Date) => {
    setEditingTransaction(null);
    // 今日なら時刻も付け、その日の記録の並び順を「追加」から入れたときとそろえる
    setAddingOn(formatDate(date) === formatDate(new Date()) ? new Date() : date);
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
  const activeFilter = listed.some((t) => matchesFilter(t, filter, rules)) ? filter : null;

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

  const replaceParams = (change: (params: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    change(next);
    router.replace(`/history?${next.toString()}`, { scroll: false });
  };
  const switchView = (view: string) => {
    setViewSwitched(true);
    replaceParams((params) => {
      if (view === 'calendar') params.set('view', 'calendar');
      else params.delete('view');
    });
  };
  const setFilter = (next: TransactionFilter) =>
    replaceParams((params) => {
      params.delete('category');
      params.delete('kind');
      if (next && 'category' in next) params.set('category', next.category);
      if (next && 'kind' in next) params.set('kind', next.kind);
    });

  const canFilter = (searching || (history.ready && !isCalendar)) && listed.length > 0;
  const activeFilterLabel =
    activeFilter && ('kind' in activeFilter ? (activeFilter.kind === 'income' ? '収入' : '支出') : activeFilter.category);

  const filterButton = canFilter && (
    <ActionIcon
      hiddenFrom="sm"
      size={44}
      variant={activeFilterLabel ? 'filled' : 'subtle'}
      onClick={() => setFilterOpened(true)}
      aria-label={activeFilterLabel ? `絞り込み（${activeFilterLabel}）` : '絞り込み'}
    >
      <IconFilter size={22} />
    </ActionIcon>
  );

  return (
    <Container size="sm" className="grouped">
      <Stack gap={12} mb={12}>
        {!searchShown && (
          <Box hiddenFrom="sm">
            <MonthHeading>
              {filterButton}
              <ActionIcon size={44} variant="subtle" onClick={openSearch} aria-label="検索">
                <IconSearch size={22} />
              </ActionIcon>
            </MonthHeading>
          </Box>
        )}
        <Group gap={4} wrap="nowrap" visibleFrom={searchShown ? undefined : 'sm'}>
          <TextInput
            ref={searchRef}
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
            style={{ flex: 1 }}
            styles={{ input: { height: 44, minHeight: 44 } }}
            leftSection={<IconSearch size={18} />}
            leftSectionWidth={44}
            rightSection={
              query ? (
                <CloseButton size="lg" visibleFrom="sm" aria-label="検索をやめる" onClick={closeSearch} />
              ) : null
            }
          />
          {filterButton}
          <Button hiddenFrom="sm" variant="subtle" h={44} px={8} mr={-8} aria-label="検索をやめる" onClick={closeSearch}>
            やめる
          </Button>
        </Group>
        {/* 検索の結果はいつも一覧で出すので、検索中は切り替えを出さない */}
        {!searchShown && (
          <SegmentedControl
            className="view-switch"
            fullWidth
            radius="xl"
            aria-label="表示の種類"
            data={[
              { value: 'list', label: '一覧' },
              { value: 'calendar', label: 'カレンダー' },
            ]}
            value={isCalendar ? 'calendar' : 'list'}
            onChange={switchView}
          />
        )}
        {canFilter && (
          <Box visibleFrom="sm">
            <CategoryFilterChips transactions={listed} value={activeFilter} onChange={setFilter} />
          </Box>
        )}
        {canFilter && activeFilterLabel && (
          <Text hiddenFrom="sm" fz={14} fw={600} px={16}>「{activeFilterLabel}」だけを表示中</Text>
        )}
      </Stack>

      {/* 左へスワイプするとカレンダー、右へスワイプすると一覧。切り替えのボタンの並びと同じ向き。
          検索の結果はいつも一覧なので、検索中は止める */}
      <SwipeArea
        enabled={isMobile && !searchShown}
        onPrevious={isCalendar ? () => switchView('list') : undefined}
        onNext={isCalendar ? undefined : () => switchView('calendar')}
        // 取引の少ない月でも、下の空いた所で払える
        style={{ minHeight: '50dvh' }}
      >
        <Stack
          key={isCalendar ? 'calendar' : 'list'}
          className={viewSwitched ? 'view-slide' : undefined}
          data-from={isCalendar ? 'right' : 'left'}
          gap="md"
        >
          <HistoryPartialNotice partial={history.partial} />

          {!history.ready && !searching ? (
            <HistoryLoading />
          ) : searching ? (
            <TransactionList
              // 探し直したら「さらに表示」を畳み直す
              key={debouncedQuery}
              transactions={searchResults}
              onEditTransaction={handleEditTransaction}
              filter={activeFilter}
              title={!history.ready ? '検索結果（直近13か月）' : history.partial ? '検索結果' : '検索結果（全期間）'}
              partial={!history.ready}
              emptyText={`「${debouncedQuery}」に一致する取引はありません`}
              showYear
              pageSize={SEARCH_PAGE_SIZE}
              highlightTerms={highlightTerms}
            />
          ) : !isCalendar ? (
            <TransactionList
              key="month"
              transactions={selectedMonthTransactions}
              onEditTransaction={handleEditTransaction}
              filter={activeFilter}
              emptyText="この月の取引はまだありません"
            />
          ) : (
            <SpendingCalendar
              month={selectedMonth}
              transactions={selectedMonthTransactions}
              onEditTransaction={handleEditTransaction}
              onAddOn={handleAddOn}
            />
          )}
        </Stack>
      </SwipeArea>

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
        initialDate={addingOn}
      />
    </Container>
  );
}

export default function HistoryPage() {
  return (
    <Suspense fallback={<PageLoading grouped />}>
      <HistoryContent />
    </Suspense>
  );
}

'use client';

import { useState, useMemo } from 'react';
import { Paper, Text, Group, MultiSelect, ActionIcon, Stack, useComputedColorScheme } from '@mantine/core';
import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { LineChart } from '@/components/charts/LineChart';
import { notifications } from '@mantine/notifications';
import { IconChevronLeft, IconChevronRight } from '@/components/icons';
import { Transaction } from '@/types';
import { getCurrentMonth, getMonthName } from '@/utils/dateUtils';
import { calculateCategoryTrend } from '@/domain/calculations';
import { useSettings } from '@/contexts/SettingsContext';
import { useTransactions } from '@/contexts/TransactionsContext';

const DISPLAY_MONTHS = 6; // 一度に表示する月数

interface CategoryTrendChartProps {
  title: string;
  transactions?: Transaction[]; // カテゴリ分析用
}

export const CategoryTrendChart: React.FC<CategoryTrendChartProps> = ({ title, transactions = [] }) => {
  // 'auto' を実際の light/dark に解決する。useMantineColorScheme().colorScheme は
  // ユーザーが明示的に選ぶまで 'auto' のままなので、そのまま比較すると
  // OS がダークでも isDark が false になる
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';
  const { rules, getColor, settings, updateSettings } = useSettings();

  // 月ごとのカテゴリ別支出。ホームの支出と同じ除外ルールで数え、
  // 取引の無い月も0で埋めて連続させる（#100 #118）
  const trend = useMemo(
    () => calculateCategoryTrend(transactions, rules, getCurrentMonth()),
    [transactions, rules]
  );
  // ユーザーが明示的に選択するまでは支出Top 3カテゴリをデフォルト表示。
  // 選択は設定ドキュメント（Firestore）に保存する。以前は localStorage に
  // 置いていたが、iOS のホーム画面アプリでは起動をまたいで消えることがあり、
  // 開くたびに既定へ戻っていた
  // 改名したカテゴリは今の名前に読み替える（#97。保存値は書き換えない）
  const savedCategories = settings?.chartPreferences?.categoryTrendCategories;
  const userSelectedCategories = useMemo(
    () =>
      savedCategories
        ? Array.from(new Set(savedCategories.map((category) => rules.categoryName({ category }))))
        : null,
    [savedCategories, rules]
  );

  const handleSelectedCategoriesChange = (value: string[]) => {
    // Firestore はローカル書き込みを即座に onSnapshot へ反映するため、
    // オフラインでも選択は待たずに画面へ出る
    updateSettings({
      chartPreferences: { ...settings?.chartPreferences, categoryTrendCategories: value },
    }).catch(() => {
      notifications.show({
        title: 'エラー',
        message: '表示するカテゴリの保存に失敗しました',
        color: 'red',
      });
    });
  };

  // ユーザーがページングするまでは常に最新期間を表示する
  // （固定値で初期化すると、データ月数が変わったとき初期表示がずれる）。
  // 位置は月（YYYY-MM）で持つ。過去の取引を読み込むと先頭に月が増えるので、
  // 添字で持つと表示中の期間がずれてしまう（#125）
  const [userStartMonth, setUserStartMonth] = useState<string | null>(null);
  // 直近13か月より前は、いちばん前まで送ったときに読み込む（#125）
  const { historyStatus, ensureHistory } = useTransactions();

  // 支出Top 3カテゴリ（デフォルト選択用）
  const defaultTopCategories = useMemo(
    () => trend.categoriesBySpending.slice(0, 3),
    [trend]
  );

  // 利用可能なカテゴリを取得
  const availableCategories = useMemo(
    () => trend.categories.map((cat) => ({ value: cat, label: cat })),
    [trend]
  );

  // 保存済みの選択のうち、現在の取引に存在しないカテゴリ（改名・削除された等）は除外する。
  // 保存値自体は書き換えないため、該当カテゴリの取引が戻れば再び表示される。
  const selectedCategories = useMemo(() => {
    const available = new Set(trend.categories);
    return (userSelectedCategories ?? defaultTopCategories).filter(category =>
      available.has(category)
    );
  }, [userSelectedCategories, defaultTopCategories, trend]);

  // 表示開始位置（未操作時は最新の6ヶ月）と表示データ
  const userStartIndex = userStartMonth
    ? trend.months.findIndex(({ month }) => month === userStartMonth)
    : -1;
  const displayStartIndex =
    userStartIndex >= 0 ? userStartIndex : Math.max(0, trend.months.length - DISPLAY_MONTHS);

  const shownMonths = useMemo(
    () => trend.months.slice(displayStartIndex, displayStartIndex + DISPLAY_MONTHS),
    [trend, displayStartIndex]
  );
  const { selected, setPicked } = useChartSelection(shownMonths.length);

  // ページング制御。いちばん前でも、過去の取引をまだ読んでいなければさらに前へ送れる
  const canLoadOlder = historyStatus === 'idle';
  const canGoPrev = displayStartIndex > 0 || canLoadOlder;
  const canGoNext = displayStartIndex + DISPLAY_MONTHS < trend.months.length;
  const monthAt = (index: number) => trend.months[index]?.month ?? null;

  const handlePrev = () => {
    if (displayStartIndex > 0) {
      setUserStartMonth(monthAt(Math.max(0, displayStartIndex - DISPLAY_MONTHS)));
      return;
    }
    if (canLoadOlder) {
      // 今の表示位置を固定してから読む。読み終わったらもう一度押すとさらに前へ進める
      setUserStartMonth(monthAt(displayStartIndex));
      ensureHistory();
    }
  };

  const handleNext = () => {
    if (canGoNext) {
      setUserStartMonth(
        monthAt(Math.min(trend.months.length - DISPLAY_MONTHS, displayStartIndex + DISPLAY_MONTHS))
      );
    }
  };

  if (trend.months.length === 0) {
    return (
      <Paper className="ledger-card" p="lg">
        <Text className="section-title">{title}</Text>
        <Text ta="center" c="dimmed" py="xl" size="sm">
          データがありません
        </Text>
      </Paper>
    );
  }

  const lines = selectedCategories.map((category) => ({
    label: category,
    color: getColor(category, isDark),
    values: shownMonths.map(({ totals }) => totals[category] ?? 0),
  }));
  const selectedMonthName = getMonthName(shownMonths[selected].month);
  const readout = lines.map(({ label, color, values }) => ({
    label,
    color,
    shape: 'line' as const,
    value: `¥${values[selected].toLocaleString()}`,
  }));

  return (
    <Paper className="ledger-card" p="lg">
      <Group justify="space-between" mb="md">
        <Stack gap={2}>
          <Text className="section-title">{title}</Text>
          <Text size="xs" c="dimmed">月別の推移を比較</Text>
        </Stack>
      </Group>

      {/* ページングコントロール */}
      {(trend.months.length > DISPLAY_MONTHS || canLoadOlder) && (
        <Group justify="center" mb="sm" gap="xs">
          <ActionIcon
            variant="default"
            size={44}
            onClick={handlePrev}
            disabled={!canGoPrev}
            loading={historyStatus === 'loading' && displayStartIndex === 0}
            aria-label="前の期間へ"
          >
            <IconChevronLeft size={15} />
          </ActionIcon>
          <Text size="xs" c="dimmed" className="tabular-nums">
            {displayStartIndex + 1} - {Math.min(displayStartIndex + DISPLAY_MONTHS, trend.months.length)} / {trend.months.length}ヶ月
          </Text>
          <ActionIcon
            variant="default"
            size={44}
            onClick={handleNext}
            disabled={!canGoNext}
            aria-label="次の期間へ"
          >
            <IconChevronRight size={15} />
          </ActionIcon>
        </Group>
      )}

      {/* カテゴリ選択 */}
      <MultiSelect
        data={availableCategories}
        value={selectedCategories}
        onChange={handleSelectedCategoriesChange}
        placeholder="比較するカテゴリを選択"
        size="sm"
        mb="lg"
        maxValues={5}
        searchable
        clearable
        hidePickedOptions
      />

      <ChartReadout title={selectedMonthName} items={readout} />
      <LineChart
        labels={shownMonths.map(({ month }) => getMonthName(month).replace('年', '/').replace('月', ''))}
        series={lines}
        selected={selected}
        onSelect={setPicked}
        label={`${title}のグラフ`}
        valueText={`${selectedMonthName} ${readout.map((item) => `${item.label} ${item.value}`).join('、')}`}
        height={250}
      />
    </Paper>
  );
};

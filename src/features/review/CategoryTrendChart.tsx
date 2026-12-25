'use client';

import { useState, useMemo } from 'react';
import { ActionIcon, Group, MultiSelect, Text } from '@mantine/core';
import { useIsDark } from '@/hooks/useIsDark';
import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { LineChart } from '@/components/charts/LineChart';
import { notifications } from '@mantine/notifications';
import { IconChevronLeft, IconChevronRight } from '@/components/icons';
import { Section } from '@/components/ui/Section';
import { Transaction } from '@/types';
import { formatMonthSlash, getCurrentMonth, getMonthName } from '@/utils/dateUtils';
import { formatYen } from '@/utils/money';
import { calculateCategoryTrend } from '@/domain/calculations';
import { lineOnWhite } from '@/config/colorPalette';
import { useSettings } from '@/contexts/SettingsContext';

/** 一度に表示する月数 */
const DISPLAY_MONTHS = 6;

/** 一度に比べられるカテゴリの数。これより多いと線を見分けにくい */
const MAX_CATEGORIES = 5;

const TITLE = 'カテゴリ別支出の推移';

/** 「2026/07から2026/12」 */
const periodLabel = (months: { month: string }[]): string =>
  `${formatMonthSlash(months[0].month)}から${formatMonthSlash(months[months.length - 1].month)}`;

/** カテゴリ別支出の月ごとの推移。振り返りは全期間の取引を読んでから表示するので、過去へはそのまま送れる */
export const CategoryTrendChart = ({ transactions }: { transactions: Transaction[] }) => {
  const isDark = useIsDark();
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
  // 位置は月（YYYY-MM）で持つ。過去の取引が届くと先頭に月が増えるので、
  // 添字で持つと表示中の期間がずれてしまう（#125）
  const [userStartMonth, setUserStartMonth] = useState<string | null>(null);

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
  const lastStartIndex = Math.max(0, trend.months.length - DISPLAY_MONTHS);
  const displayStartIndex = userStartIndex >= 0 ? userStartIndex : lastStartIndex;
  const shownMonths = useMemo(
    () => trend.months.slice(displayStartIndex, displayStartIndex + DISPLAY_MONTHS),
    [trend, displayStartIndex]
  );
  const { selected, setPicked } = useChartSelection(shownMonths.length);

  const moveTo = (index: number) =>
    setUserStartMonth(trend.months[Math.min(lastStartIndex, Math.max(0, index))].month);

  if (trend.months.length === 0) return null;

  const lines = selectedCategories.map((category) => ({
    label: category,
    color: isDark ? getColor(category, true) : lineOnWhite(getColor(category, false)),
    values: shownMonths.map(({ totals }) => totals[category] ?? 0),
  }));
  const selectedMonthName = getMonthName(shownMonths[selected].month);
  const readout = lines.map(({ label, color, values }) => ({
    label,
    color,
    shape: 'line' as const,
    value: formatYen(values[selected]),
  }));

  return (
    <Section title={TITLE}>
      {trend.months.length > DISPLAY_MONTHS && (
        <Group justify="center" mb="sm" gap="xs">
          <ActionIcon
            variant="subtle"
            size={44}
            onClick={() => moveTo(displayStartIndex - DISPLAY_MONTHS)}
            disabled={displayStartIndex === 0}
            aria-label="前の期間へ"
          >
            <IconChevronLeft size={18} />
          </ActionIcon>
          <Text size="sm" fw={600} className="tabular-nums" miw={168} ta="center" aria-live="polite">
            {periodLabel(shownMonths)}
          </Text>
          <ActionIcon
            variant="subtle"
            size={44}
            onClick={() => moveTo(displayStartIndex + DISPLAY_MONTHS)}
            disabled={displayStartIndex >= lastStartIndex}
            aria-label="次の期間へ"
          >
            <IconChevronRight size={18} />
          </ActionIcon>
        </Group>
      )}

      {/* カテゴリ選択 */}
      <MultiSelect
        data={availableCategories}
        value={selectedCategories}
        onChange={handleSelectedCategoriesChange}
        aria-label="比べるカテゴリ"
        placeholder={selectedCategories.length < MAX_CATEGORIES ? `${MAX_CATEGORIES}つまで選べます` : undefined}
        size="sm"
        mb="lg"
        maxValues={MAX_CATEGORIES}
        searchable
        clearable
        hidePickedOptions
      />

      <ChartReadout title={selectedMonthName} items={readout} />
      <LineChart
        labels={shownMonths.map(({ month }) => formatMonthSlash(month))}
        series={lines}
        selected={selected}
        onSelect={setPicked}
        label={`${TITLE}のグラフ`}
        valueText={`${selectedMonthName} ${readout.map((item) => `${item.label} ${item.value}`).join('、')}`}
        height={250}
      />
    </Section>
  );
};

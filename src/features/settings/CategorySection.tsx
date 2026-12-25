'use client';

/**
 * カテゴリ管理セクション
 *
 * 支出/収入のカテゴリ一覧を表示し、追加・編集・削除・並べ替えを行う。
 * 変更は即座に Firestore(users/{uid}/settings/app)へ保存される。
 *
 * 改名は旧名を「以前の名前」として残し、使用中のカテゴリの削除はアーカイブにする。
 * 過去の取引の集計（役割）が変わらないようにするため（#97。domain/categorySettings.ts）
 */
import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  Group,
  SegmentedControl,
  Text,
} from '@mantine/core';
import { useIsDark } from '@/hooks/useIsDark';
import {
  IconChevronUp,
  IconChevronDown,
  IconPlus,
} from '@/components/icons';
import { notifications } from '@mantine/notifications';
import { useSettings } from '@/contexts/SettingsContext';
import { useTransactions } from '@/contexts/TransactionsContext';
import { CategorySetting, CATEGORY_ROLE_LABELS } from '@/types';
import { HelpTip } from '@/components/ui/HelpTip';
import { Section } from '@/components/ui/Section';
import { CategoryEditModal } from './CategoryEditModal';
import { SettingRow } from './SettingRow';
import {
  UsageCheck,
  applyCategoryEdit,
  editableCategory,
  namesOf,
  removeCategory,
  restoreCategory,
} from '@/domain/categorySettings';
import { useHistoryFor } from '@/components/ui/HistoryGate';

export const CategorySection = () => {
  const { updateSettings, expenseCategories, incomeCategories } = useSettings();
  const { transactions } = useTransactions();
  // 使われているかの判定は全期間の取引が要るので、設定を開いたら過去の取引も読む（#125）
  const history = useHistoryFor(true);
  const isDark = useIsDark();

  const [type, setType] = useState<'expense' | 'income'>('expense');
  // 並べ替えの矢印は、使うときだけ出す
  const [sorting, setSorting] = useState(false);
  const [editorOpened, setEditorOpened] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategorySetting | null>(null);

  const list = type === 'expense' ? expenseCategories : incomeCategories;
  const activeList = list.filter((c) => !c.archived);
  const archivedList = list.filter((c) => c.archived);

  const saveList = async (newList: CategorySetting[]) => {
    // categories は支出/収入が混在した1つの配列なので、
    // 編集していない側と結合して全体を差し替える
    const other = type === 'expense' ? incomeCategories : expenseCategories;
    const categories =
      type === 'expense' ? [...newList, ...other] : [...other, ...newList];
    try {
      await updateSettings({ categories });
    } catch {
      notifications.show({
        title: 'エラー',
        message: '設定の保存に失敗しました。もう一度お試しください。',
        color: 'red',
      });
    }
  };

  // 並べ替えは表示中（アーカイブ以外）のカテゴリの中で行う
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activeList.length) return;
    const newList = [...activeList];
    [newList[index], newList[target]] = [newList[target], newList[index]];
    void saveList([...newList, ...archivedList]);
  };

  /**
   * 取引で使われているか（今の名前・以前の名前のどちらで記録されていても数える）
   *
   * 過去の取引をサーバーで確認できていない（読み込み中・オフライン）ときは「使われている」とみなす。
   * そうすると削除ではなくアーカイブになる。アーカイブは戻せるが、削除すると過去の集計が変わるため
   */
  const isUsed: UsageCheck = (categoryNames, subcategoryNames) =>
    !history.complete ||
    transactions.some(
      (t) =>
        categoryNames.includes(t.category) &&
        (!subcategoryNames ||
          (t.subcategory !== undefined && subcategoryNames.includes(t.subcategory)))
    );

  const countUsage = (category: CategorySetting) => {
    const names = namesOf(category);
    return transactions.filter((t) => names.includes(t.category)).length;
  };

  // 同じ名前を二重に使わないよう、他のカテゴリの以前の名前・アーカイブも含めて重複を調べる
  const existingNames = useMemo(
    () =>
      list
        .filter((c) => c.id !== editingCategory?.id)
        .flatMap((c) => namesOf(c)),
    [list, editingCategory]
  );

  const handleAdd = () => {
    setEditingCategory(null);
    setEditorOpened(true);
  };

  const handleEdit = (category: CategorySetting) => {
    setEditingCategory(category);
    setEditorOpened(true);
  };

  /**
   * 編集画面の「削除」で出す確認
   *
   * 使われているカテゴリは消さずにアーカイブする。消すと過去の取引の役割（投資・給与など）が
   * 外れ、過去の収支や投資額が変わってしまうため（#97）
   */
  const deletionOf = (category: CategorySetting) => {
    const count = countUsage(category);
    const archive = isUsed(namesOf(category));
    return {
      question: !archive
        ? '削除すると元に戻せません。'
        : count > 0
          ? `このカテゴリの取引が${count}件あるので、削除せずにアーカイブします。入力の選択肢から消えますが、過去の集計はそのまま残り、あとで戻せます。`
          : '過去の取引をまだ確かめられていないので、削除せずにアーカイブします。入力の選択肢から消え、あとで戻せます。',
      confirmLabel: archive ? 'アーカイブする' : '削除する',
      onConfirm: () => {
        setEditorOpened(false);
        void saveList(removeCategory(list, category, isUsed));
      },
    };
  };

  const handleRestore = (category: CategorySetting) => {
    void saveList(restoreCategory(list, category.id));
  };

  const handleSave = (edited: CategorySetting) => {
    const previous = list.find((c) => c.id === edited.id);
    const category = applyCategoryEdit(previous, edited, isUsed);
    const newList = previous
      ? list.map((c) => (c.id === category.id ? category : c))
      : [...list, category];

    // 改名しても過去の取引は同じカテゴリとして集計されることを知らせる
    if (previous && previous.name !== category.name) {
      const count = countUsage(previous);
      if (count > 0 || !history.complete) {
        notifications.show({
          title: 'カテゴリ名を変更しました',
          // 過去の取引を確認できていないときは件数が少なく出るので、件数は出さない
          message: history.complete
            ? `「${previous.name}」で記録した${count}件の取引も「${category.name}」として集計します`
            : `「${previous.name}」で記録した取引も「${category.name}」として集計します`,
          color: 'blue',
        });
      }
    }
    void saveList(newList);
  };

  return (
    <Section
      title="カテゴリ"
      aside={
        <Group gap={8}>
          {(sorting || activeList.length > 1) && (
            <Button variant="subtle" h={44} px="sm" onClick={() => setSorting(!sorting)}>
              {sorting ? '並べ替えを終える' : '並べ替え'}
            </Button>
          )}
          {!sorting && (
            <Button variant="default" h={44} px="md" leftSection={<IconPlus size={14} />} aria-label="カテゴリを追加" onClick={handleAdd}>
              追加
            </Button>
          )}
        </Group>
      }
    >
      <SegmentedControl
        data={[
          { label: '支出', value: 'expense' },
          { label: '収入', value: 'income' },
        ]}
        value={type}
        onChange={(value) => setType(value as 'expense' | 'income')}
        aria-label="カテゴリの種別"
        fullWidth
        mb="xs"
        styles={{ label: { minHeight: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' } }}
      />

      {activeList.length === 0 && (
        <Text fz={14} c="dimmed" py="md">カテゴリがありません</Text>
      )}
      <div className={sorting ? undefined : 'setting-grid'}>
        {activeList.map((category, index) => {
          const subcategories = category.subcategories.filter((sub) => !sub.archived);
          const roles = Array.from(
            new Set([...category.roles, ...category.subcategories.flatMap((sub) => sub.roles)])
          );
          return (
            <SettingRow
              key={category.id}
              name={category.name}
              color={isDark ? category.color.dark : category.color.light}
              onEdit={() => handleEdit(category)}
              // 役割とサブカテゴリ。カテゴリ名と同じもの（「立替金」など）と、重なったものは繰り返さない
              detail={Array.from(
                new Set([...roles.map((role) => CATEGORY_ROLE_LABELS[role]), ...subcategories.map((sub) => sub.name)])
              ).filter((label) => label !== category.name).join('、')}
              actions={
                sorting && (
                  <Group gap={0} wrap="nowrap">
                    <ActionIcon
                      variant="subtle"
                      size={48}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      aria-label={`${category.name}を上へ移動`}
                    >
                      <IconChevronUp size={18} />
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      size={48}
                      disabled={index === activeList.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label={`${category.name}を下へ移動`}
                    >
                      <IconChevronDown size={18} />
                    </ActionIcon>
                  </Group>
                )
              }
            />
          );
        })}
      </div>

      {archivedList.length > 0 && !sorting && (
        <Box mt="lg">
          <Group gap={4} mb={6}>
            <Text component="h3" fz={14} fw={600}>アーカイブ</Text>
            <HelpTip label="アーカイブ">入力の選択肢に出ません。過去の取引の集計には使います。</HelpTip>
          </Group>
          {archivedList.map((category) => (
            <Group
              key={category.id}
              gap={12}
              wrap="nowrap"
              mih={48}
              style={{ borderTop: '1px solid var(--hairline)' }}
            >
              <Box
                w={12}
                h={12}
                style={{ background: isDark ? category.color.dark : category.color.light, flexShrink: 0 }}
              />
              <Text fz={15} truncate style={{ flex: 1 }}>{category.name}</Text>
              <Button
                variant="subtle"
                h={44}
                px="sm"
                onClick={() => handleRestore(category)}
                aria-label={`${category.name}を戻す`}
              >
                戻す
              </Button>
            </Group>
          ))}
        </Box>
      )}

      <CategoryEditModal
        opened={editorOpened}
        onClose={() => setEditorOpened(false)}
        type={type}
        category={editingCategory ? editableCategory(editingCategory) : null}
        existingNames={existingNames}
        usedColors={[...expenseCategories, ...incomeCategories].map((c) => c.color)}
        onSave={handleSave}
        deletion={editingCategory ? deletionOf(editingCategory) : null}
      />
    </Section>
  );
};

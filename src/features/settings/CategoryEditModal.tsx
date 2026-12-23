'use client';

/**
 * カテゴリ編集モーダル
 *
 * カテゴリの名前・色(スウォッチ選択)・役割・サブカテゴリを編集する。
 * 保存ボタンで onSave に完成した CategorySetting を渡す(Firestore への
 * 書き込みは呼び出し側 CategorySection が行う)。
 */
import { useRef, useState } from 'react';
import {
  ActionIcon,
  Button,
  Checkbox,
  Group,
  MultiSelect,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
import { DeleteAction } from '@/components/ui/DeleteAction';
import { HelpTip } from '@/components/ui/HelpTip';
import { useIsDark } from '@/hooks/useIsDark';
import { useIsMobile } from '@/hooks/useIsMobile';
import { IconPlus, IconTrash } from '@/components/icons';
import {
  CategorySetting,
  SubcategorySetting,
  CategoryRole,
  CategoryColor,
  CATEGORY_ROLE_LABELS,
  CATEGORY_ROLE_DESCRIPTIONS,
} from '@/types';
import { SWATCH_COLORS, colorName, pickLeastUsedColor } from '@/config/colorPalette';
import { validateName } from '@/utils/validation';
import { ColorPicker } from './ColorPicker';

/** 支出と収入で意味のある役割。ほかの役割は、すでに付いているときだけ選択肢に残す */
const ROLES_BY_TYPE: Record<'expense' | 'income', CategoryRole[]> = {
  expense: ['investment', 'advance_payment', 'exclude_from_pace'],
  income: ['salary_income', 'advance_repayment'],
};

const roleOptions = (type: 'expense' | 'income', current: string[]) =>
  (Object.keys(CATEGORY_ROLE_LABELS) as CategoryRole[])
    .filter((role) => ROLES_BY_TYPE[type].includes(role) || current.includes(role))
    .map((role) => ({ value: role, label: CATEGORY_ROLE_LABELS[role] }));

const newId = (): string => crypto.randomUUID();

interface CategoryEditModalProps {
  opened: boolean;
  onClose: () => void;
  type: 'expense' | 'income';
  /** null = 新規作成 */
  category: CategorySetting | null;
  /** 同一タイプ内の既存カテゴリ名(以前の名前・アーカイブを含む。重複チェック用。編集中の自分自身は除外済みで渡す) */
  existingNames: string[];
  /** 使用中の色(新規作成時の自動割当に使用) */
  usedColors: CategoryColor[];
  onSave: (category: CategorySetting) => void;
  /** 編集中のカテゴリを消すときの確認の文と処理。新規作成では null */
  deletion: { question: string; confirmLabel: string; onConfirm: () => void } | null;
}

/** 出た時点で見える所まで動かす。下のボタンの列に隠れて、保存できない理由が分からなくなるため */
const reveal = (node: HTMLElement | null) => node?.scrollIntoView({ block: 'center' });

export const CategoryEditModal: React.FC<CategoryEditModalProps> = ({
  opened,
  onClose,
  type,
  category,
  existingNames,
  usedColors,
  onSave,
  deletion,
}) => {
  const isMobile = useIsMobile();

  return (
    <AppModal
      opened={opened}
      onClose={onClose}
      title={category ? 'カテゴリを編集' : '新しいカテゴリを追加'}
      size={isMobile ? 'full' : 'lg'}
      fullScreen={isMobile}
      radius={isMobile ? 0 : undefined}
    >
      {/* Modalは閉じると中身をアンマウントするため、開くたびに初期値から再マウントされる */}
      <CategoryEditor
        type={type}
        category={category}
        existingNames={existingNames}
        usedColors={usedColors}
        onSave={onSave}
        deletion={deletion}
        onClose={onClose}
        isMobile={isMobile}
      />
    </AppModal>
  );
};

const CategoryEditor: React.FC<
  Omit<CategoryEditModalProps, 'opened'> & { isMobile: boolean }
> = ({ type, category, existingNames, usedColors, onSave, deletion, onClose, isMobile }) => {
  const [name, setName] = useState(category?.name ?? '');
  const [color, setColor] = useState<CategoryColor>(
    () => category?.color ?? pickLeastUsedColor(usedColors)
  );
  const [roles, setRoles] = useState<string[]>(category?.roles ?? []);
  const [subcategories, setSubcategories] = useState<SubcategorySetting[]>(
    () => category?.subcategories.map((sub) => ({ ...sub })) ?? []
  );
  const isDark = useIsDark();
  const nameRef = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  // サブカテゴリの欄は下のほうにあるので、エラーもその場所に出す
  const [subcategoryError, setSubcategoryError] = useState<string | null>(null);

  /** 名前の欄まで戻って、直す所を示す */
  const rejectName = (message: string) => {
    setNameError(message);
    nameRef.current?.focus();
  };

  const handleAddSubcategory = () => {
    setSubcategories((subs) => [...subs, { id: newId(), name: '', roles: [] }]);
  };

  const handleSubcategoryChange = (id: string, patch: Partial<SubcategorySetting>) => {
    setSubcategoryError(null);
    setSubcategories((subs) => subs.map((sub) => (sub.id === id ? { ...sub, ...patch } : sub)));
  };

  const handleRemoveSubcategory = (id: string) => {
    setSubcategoryError(null);
    setSubcategories((subs) => subs.filter((sub) => sub.id !== id));
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    // 名前の上限は取引の Firestore ルールと同じ50文字（#117）
    const invalidName = validateName(name, 'カテゴリ名');
    if (invalidName) return rejectName(invalidName);
    if (existingNames.includes(trimmedName)) {
      return rejectName('同じ名前のカテゴリが既にあります（アーカイブや以前の名前を含む）');
    }
    const subNames = subcategories.map((sub) => sub.name.trim());
    if (subNames.some((subName) => !subName)) return setSubcategoryError('名前が空のサブカテゴリがあります');
    const invalidSubName = subNames.map((subName) => validateName(subName, 'サブカテゴリ名')).find(Boolean);
    if (invalidSubName) return setSubcategoryError(invalidSubName);
    if (new Set(subNames).size !== subNames.length) return setSubcategoryError('サブカテゴリ名が重複しています');

    onSave({
      id: category?.id ?? newId(),
      name: trimmedName,
      type,
      roles: roles as CategoryRole[],
      color,
      subcategories: subcategories.map((sub) => ({ ...sub, name: sub.name.trim() })),
    });
    onClose();
  };

  const roleChoices = roleOptions(type, category?.roles ?? []);

  return (
    <Stack gap="lg">
      <TextInput
        ref={nameRef}
        label="カテゴリ名"
        required
        withAsterisk={false}
        value={name}
        onChange={(e) => {
          setName(e.currentTarget.value);
          setNameError(null);
        }}
        error={nameError}
      />

      <ColorPicker
        label="色"
        options={SWATCH_COLORS.map((swatch) => ({
          value: swatch.light,
          color: isDark ? swatch.dark : swatch.light,
          name: colorName(swatch.light),
        }))}
        value={color.light}
        onChange={(value) => setColor(SWATCH_COLORS.find((swatch) => swatch.light === value) ?? color)}
      />

      <div>
        <Group gap={4} mb={2}>
          <Text size="sm" fw={500}>集計での扱い</Text>
          <HelpTip label="集計での扱い">
            {roleChoices.map((role) => (
              <Text key={role.value} fz={13} lh={1.7} mb={6}>
                <b>{role.label}</b> {CATEGORY_ROLE_DESCRIPTIONS[role.value]}
              </Text>
            ))}
          </HelpTip>
        </Group>
        <Checkbox.Group value={roles} onChange={setRoles} aria-label="集計での扱い">
          <Group gap="lg">
            {roleChoices.map((role) => (
              <Checkbox key={role.value} value={role.value} label={role.label} styles={{ body: { minHeight: 44, alignItems: 'center' } }} />
            ))}
          </Group>
        </Checkbox.Group>
      </div>

      <div>
        <Group justify="space-between" mb={8}>
          <Text size="sm" fw={500}>サブカテゴリ</Text>
          <Button variant="default" h={44} leftSection={<IconPlus size={14} />} onClick={handleAddSubcategory}>
            サブカテゴリを追加
          </Button>
        </Group>
        {subcategories.length > 0 && (
          <Group gap="xs" wrap="nowrap" mb={4} fz={13} aria-hidden>
            <span style={{ flex: 1 }}>名前</span>
            <span style={{ width: isMobile ? 152 : 200 }}>集計での扱い</span>
            <span style={{ width: 44 }} />
          </Group>
        )}
        <Stack gap="xs">
          {subcategories.map((sub) => (
            <Group key={sub.id} gap="xs" align="flex-start" wrap="nowrap">
              <TextInput
                placeholder="サブカテゴリ名"
                aria-label="サブカテゴリ名"
                value={sub.name}
                onChange={(e) => handleSubcategoryChange(sub.id, { name: e.currentTarget.value })}
                style={{ flex: 1, minWidth: 0 }}
              />
              <MultiSelect
                aria-label={`${sub.name || 'サブカテゴリ'}の集計での扱い`}
                placeholder={sub.roles.length === 0 ? '通常' : undefined}
                data={roleOptions(type, sub.roles)}
                value={sub.roles}
                onChange={(value) => handleSubcategoryChange(sub.id, { roles: value as CategoryRole[] })}
                w={isMobile ? 152 : 200}
              />
              <ActionIcon
                variant="subtle"
                size={44}
                onClick={() => handleRemoveSubcategory(sub.id)}
                aria-label={sub.name ? `${sub.name}を削除` : 'サブカテゴリを削除'}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Group>
          ))}
          {subcategoryError && <Text size="sm" c="red" role="alert" ref={reveal}>{subcategoryError}</Text>}
        </Stack>
      </div>

      {deletion && <DeleteAction label="このカテゴリを削除" {...deletion} />}

      <Group justify="flex-end" mt="sm" className="modal-actions">
        <Button variant="default" onClick={onClose}>キャンセル</Button>
        <Button onClick={handleSave}>
          {category ? '変更を保存' : 'カテゴリを追加'}
        </Button>
      </Group>
    </Stack>
  );
};

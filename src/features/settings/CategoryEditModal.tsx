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
  Stack,
  Group,
  TextInput,
  Button,
  Text,
  Chip,
  ActionIcon,
  MultiSelect,
  Divider,
} from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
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

const ROLE_OPTIONS = (Object.entries(CATEGORY_ROLE_LABELS) as [CategoryRole, string][])
  .map(([value, label]) => ({ value, label }));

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
  /** 編集中のカテゴリを消す（確認は呼び出し側が出す） */
  onDelete: () => void;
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
  onDelete,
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
        onDelete={onDelete}
        onClose={onClose}
        isMobile={isMobile}
      />
    </AppModal>
  );
};

const CategoryEditor: React.FC<
  Omit<CategoryEditModalProps, 'opened'> & { isMobile: boolean }
> = ({ type, category, existingNames, usedColors, onSave, onDelete, onClose, isMobile }) => {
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

  return (
    <Stack>
      <TextInput
        ref={nameRef}
        label="カテゴリ名"
        placeholder="例: 食費"
        required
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
        <Text size="sm" fw={500} mb={2}>役割</Text>
        <Text size="xs" c="dimmed" mb={8}>
          貯蓄率・投資額などの集計はカテゴリ名ではなく役割で判定されます
        </Text>
        {/* 役割はラベルだけでは何が起きるか分からないので、1つずつ説明を添える */}
        <Chip.Group multiple value={roles} onChange={setRoles}>
          <Stack gap={12}>
            {ROLE_OPTIONS.map((role) => (
              <div key={role.value}>
                <Chip value={role.value} size="sm">
                  {role.label}
                </Chip>
                <Text size="xs" c="dimmed" mt={5} style={{ lineHeight: 1.55 }}>
                  {CATEGORY_ROLE_DESCRIPTIONS[role.value]}
                </Text>
              </div>
            ))}
          </Stack>
        </Chip.Group>
      </div>

      <Divider />

      <div>
        <Group justify="space-between" mb={8}>
          <Text size="sm" fw={500}>サブカテゴリ</Text>
          <Button
            variant="light"
            size="sm"
            h={40}
            leftSection={<IconPlus size={14} />}
            onClick={handleAddSubcategory}
          >
            追加
          </Button>
        </Group>
        <Stack gap="xs">
          {subcategories.length === 0 && (
            <Text size="xs" c="dimmed">サブカテゴリはありません</Text>
          )}
          {subcategories.map((sub) => (
            <Group key={sub.id} gap="xs" align="flex-start" wrap="nowrap">
              <TextInput
                placeholder="サブカテゴリ名"
                aria-label="サブカテゴリ名"
                value={sub.name}
                onChange={(e) => handleSubcategoryChange(sub.id, { name: e.currentTarget.value })}
                style={{ flex: 1, minWidth: 0 }}
                size="sm"
              />
              <MultiSelect
                aria-label={`${sub.name || 'サブカテゴリ'}の役割`}
                placeholder={sub.roles.length === 0 ? '役割' : undefined}
                data={ROLE_OPTIONS}
                value={sub.roles}
                onChange={(value) => handleSubcategoryChange(sub.id, { roles: value as CategoryRole[] })}
                size="sm"
                w={isMobile ? 132 : 200}
                comboboxProps={{ withinPortal: true }}
              />
              <ActionIcon
                variant="subtle"
                color="red"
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

      {category && (
        <Button variant="subtle" color="red" h={44} leftSection={<IconTrash size={16} />} onClick={onDelete}>
          このカテゴリを削除
        </Button>
      )}

      <Group justify="flex-end" mt="sm" className="modal-actions">
        <Button variant="default" onClick={onClose}>キャンセル</Button>
        <Button onClick={handleSave}>
          {category ? '更新' : '追加'}
        </Button>
      </Group>
    </Stack>
  );
};

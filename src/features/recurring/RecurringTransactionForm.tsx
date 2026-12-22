'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Button,
  NumberInput,
  Stack,
  Group,
  TextInput,
} from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMediaQuery } from '@mantine/hooks';
import { RecurringTransaction } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import { ResponsiveSelect } from '@/components/forms/ResponsiveSelect';
import { getInputStyles } from '@/components/forms/formStyles';
import { validateAmount, validateName } from '@/utils/validation';
import { activeCategories } from '@/domain/categorySettings';

interface RecurringTransactionFormProps {
  opened: boolean;
  onClose: () => void;
  editingTransaction?: RecurringTransaction | null;
  onSave: (data: Omit<RecurringTransaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

export const RecurringTransactionForm: React.FC<RecurringTransactionFormProps> = ({
  opened,
  onClose,
  editingTransaction,
  onSave,
}) => {
  const { expenseCategories, paymentMethods, rules } = useSettings();
  const [loading, setLoading] = useState(false);
  const isMobile = useMediaQuery('(max-width: 768px)');
  const inputStyles = getInputStyles(isMobile ?? false);

  const form = useForm({
    initialValues: {
      name: '',
      amount: '',
      category: '',
      subcategory: '',
      paymentMethod: '',
      dayOfMonth: '',
      isEnabled: true,
    },
    validate: {
      name: (value) => validateName(value, '名前'),
      amount: (value) => validateAmount(value),
      category: (value) => (!value || value.trim() === '' ? 'カテゴリを選択してください' : null),
      dayOfMonth: (value) => {
        const num = Number(value);
        if (!value || !Number.isInteger(num) || num < 1 || num > 31) {
          return '実行日は1〜31の範囲で入力してください';
        }
        return null;
      },
    },
  });

  useEffect(() => {
    if (!opened) return;

    if (editingTransaction) {
      form.setValues({
        name: editingTransaction.name,
        amount: editingTransaction.amount.toString(),
        // 改名前の名前で登録した定期取引は今の名前で開く（#97）
        category: rules.categoryName(editingTransaction),
        subcategory: rules.subcategoryName(editingTransaction) || '',
        paymentMethod: editingTransaction.paymentMethod || '',
        dayOfMonth: editingTransaction.dayOfMonth.toString(),
        isEnabled: editingTransaction.isEnabled,
      });
    } else {
      form.reset();
    }
    form.resetDirty();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, editingTransaction]);

  // 編集時: 設定から削除されたカテゴリ/サブカテゴリ/支払方法でも現値を失わないよう注入
  // アーカイブしたカテゴリは選択肢に出さない（#97）
  const categories = useMemo(() => activeCategories(expenseCategories), [expenseCategories]);
  const currentCategory = editingTransaction ? rules.categoryName(editingTransaction) : undefined;
  const currentSubcategory = editingTransaction ? rules.subcategoryName(editingTransaction) : undefined;

  const categoryOptions = useMemo(() => {
    const options = categories.map(cat => ({ value: cat.name, label: cat.name }));
    const current = currentCategory;
    if (current && !options.some(o => o.value === current)) {
      options.push({ value: current, label: current });
    }
    return options;
  }, [categories, currentCategory]);

  const subcategoryOptions = useMemo(() => {
    const selected = categories.find(cat => cat.name === form.values.category);
    const options = (selected?.subcategories ?? []).map(sub => ({ value: sub.name, label: sub.name }));
    const current = currentSubcategory;
    if (
      current &&
      currentCategory === form.values.category &&
      !options.some(o => o.value === current)
    ) {
      options.push({ value: current, label: current });
    }
    return options;
  }, [form.values.category, categories, currentCategory, currentSubcategory]);

  const paymentMethodOptions = useMemo(() => {
    const options = paymentMethods.map(method => ({ value: method.name, label: method.name }));
    const current = editingTransaction?.paymentMethod;
    if (current && !options.some(o => o.value === current)) {
      options.push({ value: current, label: current });
    }
    return options;
  }, [paymentMethods, editingTransaction]);

  const handleCategoryChange = (category: string) => {
    form.setFieldValue('category', category);
    form.setFieldValue('subcategory', '');
  };

  const handleSubmit = async (values: typeof form.values) => {
    setLoading(true);
    try {
      const data: Omit<RecurringTransaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
        name: values.name.trim(),
        amount: Math.floor(Number(values.amount)),
        category: values.category,
        dayOfMonth: Number(values.dayOfMonth),
        isEnabled: values.isEnabled,
        // 空文字は「その項目を消す」。新規作成では書かず、編集では削除する（#98）
        subcategory: values.subcategory?.trim() ?? '',
        paymentMethod: values.paymentMethod?.trim() ?? '',
      };

      await onSave(data);
      onClose();

      notifications.show({
        title: '成功',
        message: editingTransaction ? '定期取引を更新しました' : '定期取引を作成しました',
        color: 'green',
      });
    } catch (error) {
      console.error('Error saving recurring transaction:', error);
      notifications.show({
        title: 'エラー',
        message: '保存に失敗しました。もう一度お試しください。',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppModal
      opened={opened}
      onClose={onClose}
      title={editingTransaction ? '定期取引を編集' : '新しい定期取引を追加'}
      size={isMobile ? 'full' : 'lg'}
      fullScreen={isMobile}
      radius={isMobile ? 0 : undefined}
    >
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <TextInput
            label="名前"
            placeholder="例: 家賃、サブスク"
            required
            {...form.getInputProps('name')}
            styles={inputStyles}
          />

          <NumberInput
            label="金額"
            placeholder="金額を入力"
            min={1}
            required
            {...form.getInputProps('amount')}
            styles={inputStyles}
          />

          <ResponsiveSelect
            label="カテゴリ"
            placeholder="カテゴリを選択"
            required
            data={categoryOptions}
            value={form.values.category}
            onChange={handleCategoryChange}
            error={form.errors.category}
          />

          {subcategoryOptions.length > 0 && (
            <ResponsiveSelect
              label="サブカテゴリ"
              placeholder="サブカテゴリを選択（任意）"
              data={subcategoryOptions}
              {...form.getInputProps('subcategory')}
            />
          )}

          <ResponsiveSelect
            label="支払方法"
            placeholder="支払方法を選択（任意）"
            data={paymentMethodOptions}
            {...form.getInputProps('paymentMethod')}
          />

          <NumberInput
            label="実行日"
            placeholder="1〜31"
            min={1}
            max={31}
            allowDecimal={false}
            required
            {...form.getInputProps('dayOfMonth')}
            styles={inputStyles}
          />

          <Group justify="flex-end" className="modal-actions">
            <Button variant="light" onClick={onClose}>
              キャンセル
            </Button>
            <Button type="submit" loading={loading}>
              {editingTransaction ? '更新' : '作成'}
            </Button>
          </Group>
        </Stack>
      </form>
    </AppModal>
  );
};

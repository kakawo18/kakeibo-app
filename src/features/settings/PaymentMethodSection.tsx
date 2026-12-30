'use client';

/**
 * 支払方法セクション
 *
 * 支払方法(現金/クレジットカード)の追加・編集・削除と、
 * カードの還元率・表示色の設定を行う。
 */
import { useState } from 'react';
import {
  Button,
  Group,
  NumberInput,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
import { DeleteAction } from '@/components/ui/DeleteAction';
import { Section } from '@/components/ui/Section';
import { useIsMobile } from '@/hooks/useIsMobile';
import { IconPlus } from '@/components/icons';
import { notifications } from '@mantine/notifications';
import { useSettings } from '@/contexts/SettingsContext';
import { useTransactions } from '@/contexts/TransactionsContext';
import { PaymentMethodSetting } from '@/types';
import { PAYMENT_METHOD_SWATCHES, colorName } from '@/config/colorPalette';
import { validateName } from '@/utils/validation';
import { namesOf } from '@/domain/categorySettings';
import { applyPaymentMethodEdit } from '@/domain/paymentMethods';
import { useHistoryFor } from '@/components/ui/HistoryGate';
import { ColorPicker } from './ColorPicker';
import { SettingRow } from './SettingRow';

const newId = (): string => crypto.randomUUID();

// ============================================================
// 編集モーダル
// ============================================================

interface PaymentMethodEditModalProps {
  opened: boolean;
  onClose: () => void;
  method: PaymentMethodSetting | null;
  existingNames: string[];
  onSave: (method: PaymentMethodSetting) => void;
  /** 編集中の支払方法を消すときの確認の文と処理。新規作成では null */
  deletion: { question: string; onConfirm: () => void } | null;
}

const PaymentMethodEditModal: React.FC<PaymentMethodEditModalProps> = ({
  opened,
  onClose,
  method,
  existingNames,
  onSave,
  deletion,
}) => {
  const isMobile = useIsMobile();

  return (
    <AppModal
      opened={opened}
      onClose={onClose}
      title={method ? '支払方法を編集' : '新しい支払方法を追加'}
      size={isMobile ? 'full' : 'md'}
      fullScreen={isMobile}
      radius={isMobile ? 0 : undefined}
    >
      {/* Modalは閉じると中身をアンマウントするため、開くたびに初期値から再マウントされる */}
      <PaymentMethodEditor
        method={method}
        existingNames={existingNames}
        onSave={onSave}
        deletion={deletion}
        onClose={onClose}
      />
    </AppModal>
  );
};

const PaymentMethodEditor: React.FC<Omit<PaymentMethodEditModalProps, 'opened'>> = ({
  method,
  existingNames,
  onSave,
  deletion,
  onClose,
}) => {
  const [name, setName] = useState(method?.name ?? '');
  const [isCash, setIsCash] = useState(method?.isCash ?? false);
  const [rewardRatePercent, setRewardRatePercent] = useState<number | string>(
    // 0.0045 × 100 は 0.44999… になるので、入力できる桁（小数2桁）に丸める
    method ? Number((method.rewardRate * 100).toFixed(2)) : 0
  );
  const [color, setColor] = useState(method?.color ?? PAYMENT_METHOD_SWATCHES[0]);
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const trimmedName = name.trim();
    const nameError = validateName(name, '名前');
    if (nameError) {
      setError(nameError);
      return;
    }
    if (existingNames.includes(trimmedName)) {
      setError('同じ名前の支払方法が既にあります（以前の名前を含む）');
      return;
    }

    onSave({
      id: method?.id ?? newId(),
      name: trimmedName,
      isCash,
      // 現金扱いは還元対象外
      rewardRate: isCash ? 0 : (Number(rewardRatePercent) || 0) / 100,
      color,
    });
    onClose();
  };

  return (
    <Stack gap="lg">
      <TextInput
        label="名前"
        required
        withAsterisk={false}
        value={name}
        onChange={(e) => {
          setName(e.currentTarget.value);
          setError(null);
        }}
        error={error}
      />

      <Switch
        label="現金や口座振替（ポイントを数えない）"
        checked={isCash}
        onChange={(e) => setIsCash(e.currentTarget.checked)}
      />

      {!isCash && (
        <NumberInput
          label="ポイント還元率（%）"
          min={0}
          max={100}
          step={0.05}
          decimalScale={2}
          value={rewardRatePercent}
          onChange={setRewardRatePercent}
        />
      )}

      <ColorPicker
        label="色"
        options={PAYMENT_METHOD_SWATCHES.map((swatch) => ({ value: swatch, color: swatch, name: colorName(swatch) }))}
        value={color}
        onChange={setColor}
      />

      {deletion && <DeleteAction label="この支払方法を削除" {...deletion} />}

      <Group justify="flex-end" mt="sm" className="modal-actions">
        <Button variant="default" onClick={onClose}>キャンセル</Button>
        <Button onClick={handleSave}>{method ? '変更を保存' : '支払方法を追加'}</Button>
      </Group>
    </Stack>
  );
};

// ============================================================
// セクション本体
// ============================================================

export const PaymentMethodSection = () => {
  const { paymentMethods, updateSettings } = useSettings();
  const { transactions } = useTransactions();
  // 削除の確認で使用件数を出すため、設定を開いたら過去の取引も読む（#125）
  const history = useHistoryFor(true);

  const [editorOpened, setEditorOpened] = useState(false);
  const [editingMethod, setEditingMethod] = useState<PaymentMethodSetting | null>(null);

  const saveList = async (newList: PaymentMethodSetting[]) => {
    try {
      await updateSettings({ paymentMethods: newList });
    } catch {
      notifications.show({
        title: 'エラー',
        message: '設定の保存に失敗しました。もう一度お試しください。',
        color: 'red',
      });
    }
  };

  /** 使っている取引の件数（今の名前・以前の名前のどちらで記録されていても数える） */
  const countUsage = (method: PaymentMethodSetting) => {
    const names = namesOf(method);
    return transactions.filter((t) => t.paymentMethod && names.includes(t.paymentMethod)).length;
  };

  const handleAdd = () => {
    setEditingMethod(null);
    setEditorOpened(true);
  };

  const handleEdit = (method: PaymentMethodSetting) => {
    setEditingMethod(method);
    setEditorOpened(true);
  };

  /** 編集画面の「削除」で出す確認 */
  const deletionOf = (method: PaymentMethodSetting) => {
    const count = countUsage(method);
    return {
      question:
        history.complete && count > 0
          ? `この支払方法の取引が${count}件あります。取引は消えず、記録したときの名前で残ります。`
          : '削除しても、この支払方法で記録した取引は残ります。',
      onConfirm: () => {
        setEditorOpened(false);
        void saveList(paymentMethods.filter((m) => m.id !== method.id));
      },
    };
  };

  const handleSave = (edited: PaymentMethodSetting) => {
    const previous = paymentMethods.find((m) => m.id === edited.id);
    const method = applyPaymentMethodEdit(previous, edited);
    const newList = previous
      ? paymentMethods.map((m) => (m.id === method.id ? method : m))
      : [...paymentMethods, method];

    // 名前を変えても、過去の取引は同じ支払方法として扱うことを知らせる
    if (previous && previous.name !== method.name) {
      const count = countUsage(previous);
      if (count > 0 || !history.complete) {
        notifications.show({
          title: '支払方法の名前を変更しました',
          // 過去の取引を確認できていないときは件数が少なく出るので、件数は出さない
          message: `「${previous.name}」で記録した${history.complete ? `${count}件の` : ''}取引も「${method.name}」として扱います`,
          color: 'blue',
        });
      }
    }
    void saveList(newList);
  };

  return (
    <Section
      title="支払方法"
      aside={
        <Button variant="default" h={44} px="md" leftSection={<IconPlus size={14} />} aria-label="支払方法を追加" onClick={handleAdd}>
          追加
        </Button>
      }
    >
      {paymentMethods.length === 0 && (
        <Text fz={14} c="dimmed" py="md">支払方法がありません</Text>
      )}
      <div className="setting-grid">
        {paymentMethods.map((method) => (
          <SettingRow
            key={method.id}
            name={method.name}
            color={method.color}
            onEdit={() => handleEdit(method)}
            detail={
              !method.isCash && method.rewardRate > 0
                ? `還元率 ${Number((method.rewardRate * 100).toFixed(2))}%`
                : undefined
            }
          />
        ))}
      </div>

      <PaymentMethodEditModal
        opened={editorOpened}
        onClose={() => setEditorOpened(false)}
        method={editingMethod}
        existingNames={paymentMethods
          .filter((m) => m.id !== editingMethod?.id)
          .flatMap(namesOf)}
        onSave={handleSave}
        deletion={editingMethod ? deletionOf(editingMethod) : null}
      />
    </Section>
  );
};

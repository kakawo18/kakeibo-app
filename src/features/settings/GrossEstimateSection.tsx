'use client';

/**
 * 額面の推定セクション
 *
 * 振り返りの「年収の推移」の額面推定を自分に合わせる（設定の grossEstimate）。
 * - 生まれた年: 40〜64歳の年は介護保険料を含めて推定する
 * - 源泉徴収票の「支払金額」: 入力した年は推定の代わりにその額を額面にする
 *
 * 項目が少なく一緒に見直すものなので、自動保存ではなく「保存」ボタンでまとめて書く。
 */
import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Button,
  Group,
  NumberInput,
  Paper,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useSettings } from '@/contexts/SettingsContext';
import { GrossEstimateSettings } from '@/types';
import { validateAmount } from '@/utils/validation';

/** 支払金額を入力できる年の範囲（今年の分は翌年1月に源泉徴収票が届く） */
const YEARS_BACK = 15;

interface Draft {
  birthYear: number | string;
  /** 年 → 支払金額（入力中は文字列のこともある） */
  actual: Record<string, number | string>;
}

const toDraft = (value: GrossEstimateSettings | undefined): Draft => ({
  birthYear: value?.birthYear ?? '',
  actual: { ...(value?.actualGrossByYear ?? {}) },
});

const validateBirthYear = (value: number | string, currentYear: number): string | null => {
  if (value === '') return null;
  const year = Number(value);
  return Number.isInteger(year) && year >= 1900 && year <= currentYear
    ? null
    : `1900〜${currentYear}の西暦で入力してください`;
};

export const GrossEstimateSection = () => {
  const { settings, updateSettings } = useSettings();
  const saved = settings?.grossEstimate;
  const currentYear = new Date().getFullYear();

  // 編集中の値。null のあいだは保存済みの値を表示する（他の端末での変更も映す）
  const [editing, setEditing] = useState<Draft | null>(null);
  const draft = editing ?? toDraft(saved);
  const [newYear, setNewYear] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = (next: Partial<Draft>) => setEditing({ ...draft, ...next });

  const years = Object.keys(draft.actual).sort((a, b) => Number(b) - Number(a));
  const yearOptions = useMemo(
    () =>
      Array.from({ length: YEARS_BACK }, (_, i) => String(currentYear - i)).filter(
        (year) => !(year in draft.actual)
      ),
    [currentYear, draft.actual]
  );

  const birthYearError = validateBirthYear(draft.birthYear, currentYear);
  const amountErrors = Object.fromEntries(
    years.map((year) => [year, validateAmount(draft.actual[year])])
  );
  const hasError = Boolean(birthYearError) || Object.values(amountErrors).some(Boolean);

  const handleSave = async () => {
    if (hasError || !editing) return;
    const actualGrossByYear = Object.fromEntries(
      years.map((year) => [year, Math.floor(Number(draft.actual[year]))])
    );
    setSaving(true);
    try {
      await updateSettings({
        grossEstimate: {
          ...(draft.birthYear !== '' ? { birthYear: Number(draft.birthYear) } : {}),
          ...(years.length > 0 ? { actualGrossByYear } : {}),
        },
      });
      setEditing(null);
      notifications.show({ title: '保存しました', message: '振り返りの額面に反映しました', color: 'green' });
    } catch {
      notifications.show({
        title: 'エラー',
        message: '額面の推定の設定を保存できませんでした。もう一度お試しください。',
        color: 'red',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper className="ledger-card" p="lg">
      <Text className="section-title" mb={4}>額面の推定</Text>
      <Text size="xs" c="dimmed" mb="md">
        振り返りの「年収の推移」の額面を自分に合わせます。どちらも空欄なら、40歳未満・源泉徴収票なしとして推定します。
      </Text>

      <Stack gap="md">
        <NumberInput
          label="生まれた年（西暦）"
          description="40〜64歳の年は介護保険料を含めて推定します"
          placeholder="例: 1990"
          value={draft.birthYear}
          onChange={(value) => update({ birthYear: value })}
          error={birthYearError}
          min={1900}
          max={currentYear}
          allowDecimal={false}
          allowNegative={false}
          thousandSeparator={false}
          w={200}
        />

        <div>
          <Text size="sm" fw={500}>源泉徴収票の「支払金額」</Text>
          <Text size="xs" c="dimmed" mb="xs">
            入力した年は、推定の代わりにこの額を額面にします。翌年以降の住民税の推定にも使います。
          </Text>

          <Stack gap="xs">
            {years.map((year) => (
              <Group key={year} gap="xs" wrap="nowrap" align="flex-start">
                <Text size="sm" w={64} pt={8} className="tabular-nums">{year}年</Text>
                <NumberInput
                  aria-label={`${year}年の支払金額`}
                  value={draft.actual[year]}
                  onChange={(value) => update({ actual: { ...draft.actual, [year]: value } })}
                  error={amountErrors[year]}
                  prefix="¥"
                  thousandSeparator=","
                  allowDecimal={false}
                  allowNegative={false}
                  style={{ flex: 1 }}
                />
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size={36}
                  mt={2}
                  aria-label={`${year}年の支払金額を消す`}
                  onClick={() => {
                    const { [year]: _removed, ...rest } = draft.actual;
                    void _removed;
                    update({ actual: rest });
                  }}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            ))}

            <Group gap="xs" wrap="nowrap">
              <Select
                aria-label="支払金額を入力する年"
                placeholder="年を選ぶ"
                data={yearOptions.map((year) => ({ value: year, label: `${year}年` }))}
                value={newYear}
                onChange={setNewYear}
                w={120}
              />
              <Button
                variant="light"
                leftSection={<IconPlus size={14} />}
                disabled={!newYear}
                onClick={() => {
                  if (!newYear) return;
                  update({ actual: { ...draft.actual, [newYear]: '' } });
                  setNewYear(null);
                }}
              >
                年を追加
              </Button>
            </Group>
          </Stack>
        </div>

        <Group justify="flex-end" gap="xs">
          {editing && (
            <Button variant="subtle" color="gray" onClick={() => setEditing(null)} disabled={saving}>
              元に戻す
            </Button>
          )}
          <Button onClick={handleSave} disabled={!editing || hasError} loading={saving}>
            保存
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
};

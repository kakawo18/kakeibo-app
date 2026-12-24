'use client';

/**
 * 額面の推定セクション
 *
 * 振り返りの「年収の推移」の額面推定を自分に合わせる（設定の grossEstimate）。
 * - 生まれた年: 40〜64歳の年は介護保険料を含めて推定する
 * - 源泉徴収票の「支払金額」: 入力した年は推定の代わりにその額を額面にする
 *
 * 項目が少なく一緒に見直すものなので、自動保存ではなく「変更を保存」でまとめて書く。
 */
import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Button,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconTrash } from '@/components/icons';
import { HelpTip } from '@/components/ui/HelpTip';
import { Section } from '@/components/ui/Section';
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
  const [saving, setSaving] = useState(false);
  // 誤りは保存しようとしてから出す。年を足した直後や入力の途中で、まだ直しようのない注意を出さない
  const [checked, setChecked] = useState(false);

  const discard = () => {
    setEditing(null);
    setChecked(false);
  };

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
    setChecked(true);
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
      discard();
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
    <Section
      title="額面の推定"
      help="振り返りの「年収の推移」の額面を自分に合わせます。どちらも空欄なら、40歳未満で源泉徴収票が無いものとして推定します。"
    >
      <Stack gap="md">
        <NumberInput
          label="生まれた年（西暦）"
          value={draft.birthYear}
          onChange={(value) => update({ birthYear: value })}
          error={checked && birthYearError}
          min={1900}
          max={currentYear}
          allowDecimal={false}
          allowNegative={false}
          thousandSeparator={false}
          w={200}
        />

        <div>
          <Group gap={4} mb={4}>
            <Text size="sm" fw={500}>源泉徴収票の「支払金額」</Text>
            <HelpTip label="支払金額">
              入力した年は、推定の代わりにこの額を額面にします。翌年以降の住民税の推定にも使います。
            </HelpTip>
          </Group>

          <Stack gap="xs">
            {years.map((year) => (
              <Group key={year} gap="xs" wrap="nowrap" align="flex-start">
                <Text size="sm" w={64} pt={12} className="tabular-nums">{year}年</Text>
                <NumberInput
                  aria-label={`${year}年の支払金額`}
                  value={draft.actual[year]}
                  onChange={(value) => update({ actual: { ...draft.actual, [year]: value } })}
                  error={checked && amountErrors[year]}
                  prefix="¥"
                  thousandSeparator=","
                  allowDecimal={false}
                  allowNegative={false}
                  style={{ flex: 1 }}
                />
                <ActionIcon
                  variant="subtle"
                  size={44}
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

            <Select
              aria-label="支払金額を入力する年"
              placeholder="年を選んで追加"
              data={yearOptions.map((year) => ({ value: year, label: `${year}年` }))}
              // 選んだらその年の欄を足し、ここは空のまま次の年を待つ
              value={null}
              onChange={(year) => {
                if (!year) return;
                update({ actual: { ...draft.actual, [year]: '' } });
                setChecked(false);
              }}
              w={200}
            />
          </Stack>
        </div>

        {editing && (
          <Group gap="xs">
            <Button h={44} onClick={handleSave} loading={saving}>
              変更を保存
            </Button>
            <Button variant="subtle" h={44} onClick={discard} disabled={saving}>
              元に戻す
            </Button>
          </Group>
        )}
      </Stack>
    </Section>
  );
};

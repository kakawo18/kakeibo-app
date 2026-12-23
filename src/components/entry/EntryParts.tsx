'use client';

/**
 * 金額を入れるフォームの部品（取引の入力と定期取引の登録で共用する）
 *
 * 見た目は globals.css の「取引の入力フォーム」。
 */
import { useId } from 'react';
import { ActionIcon, Button, Text, useComputedColorScheme } from '@mantine/core';
import { IconX } from '@/components/icons';
import { AppModal } from '@/components/ui/AppModal';
import { useSettings } from '@/contexts/SettingsContext';
import { appendDigits, formatAmount, parseAmountText } from './amountInput';

interface EntryModalProps {
  opened: boolean;
  onClose: () => void;
  label: string;
  isMobile: boolean;
  children: React.ReactNode;
}

/** 入力フォームを載せるモーダル。モバイルは全画面（引いて閉じると入力が消えるので、シートにしない） */
export const EntryModal = ({ opened, onClose, label, isMobile, children }: EntryModalProps) => (
  <AppModal
    opened={opened}
    onClose={onClose}
    withCloseButton={false}
    fullScreen={isMobile}
    size={460}
    radius={isMobile ? 0 : undefined}
    padding={0}
    centered={!isMobile}
    aria-label={label}
  >
    {children}
  </AppModal>
);

/** デスクトップの上端。閉じるボタンと、中央に置くもの（モバイルでは下に置くので使わない） */
export const EntryHeader = ({ onClose, children }: { onClose: () => void; children: React.ReactNode }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '44px 1fr 44px', alignItems: 'center' }}>
    <ActionIcon variant="subtle" color="gray" size={44} c="var(--ink-1)" ml={-10} onClick={onClose} aria-label="閉じる">
      <IconX size={22} />
    </ActionIcon>
    {children}
  </div>
);

type AmountUpdate = (update: (current: string) => string) => void;

interface AmountFieldProps {
  value: string;
  onChange: AmountUpdate;
  isMobile: boolean;
  error?: string;
  /** エラーが無いときに金額の下へ出す文 */
  hint?: string | null;
}

/** 大きな金額の欄 */
export const AmountField = ({ value, onChange, isMobile, error, hint }: AmountFieldProps) => {
  const id = useId();
  return (
    <>
      <div className="entry-amount" onClick={() => document.getElementById(id)?.focus()}>
        <span aria-hidden style={{ fontSize: 34 }}>¥</span>
        <span className="entry-amount-field">
          <span aria-hidden>{formatAmount(value) || '0'}</span>
          <input
            id={id}
            aria-label="金額"
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-note`}
            value={formatAmount(value)}
            onChange={(event) => {
              const next = parseAmountText(event.currentTarget.value);
              onChange(() => next);
            }}
            placeholder="0"
            // モバイルは画面の中のテンキーを使うので、OS のキーボードは出さない
            inputMode={isMobile ? 'none' : 'numeric'}
            autoComplete="off"
            data-autofocus
          />
        </span>
      </div>
      <Text
        id={`${id}-note`}
        ta="center"
        fz={13}
        mih={22}
        mb={10}
        className="tabular-nums"
        role={error ? 'alert' : undefined}
        style={{ color: error ? 'var(--expense)' : 'var(--ink-2)' }}
      >
        {error ?? hint}
      </Text>
    </>
  );
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'];

/** 金額のテンキー（モバイル）。押しても金額の欄からフォーカスを外さないよう、親で mousedown を止める */
export const Keypad = ({ onChange }: { onChange: AmountUpdate }) => (
  <div className="keypad" role="group" aria-label="金額のテンキー">
    {KEYS.map((key) => (
      <button key={key} type="button" onClick={() => onChange((current) => appendDigits(current, key))}>
        {key}
      </button>
    ))}
    <button type="button" data-plain onClick={() => onChange((current) => current.slice(0, -1))}>
      消す
    </button>
  </div>
);

interface CategoryGridProps {
  names: string[];
  value: string;
  onChange: (name: string) => void;
  error?: string;
}

/** カテゴリのボタンの並び */
export const CategoryGrid = ({ names, value, onChange, error }: CategoryGridProps) => {
  const { getColor } = useSettings();
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';
  return (
    <>
      {error && (
        <Text fz={13} mb={6} role="alert" style={{ color: 'var(--expense)' }}>{error}</Text>
      )}
      <div className="category-grid" role="radiogroup" aria-label="カテゴリ">
        {names.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={name === value}
            className="category-chip"
            onClick={() => onChange(name)}
          >
            <span
              aria-hidden
              style={{ width: 8, height: 8, borderRadius: '50%', background: getColor(name, isDark), flexShrink: 0 }}
            />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </>
  );
};

interface RowSelectProps {
  label: string;
  value: string;
  options: (string | { value: string; label: string })[];
  onChange: (value: string) => void;
}

/** 「項目名 … 値」の1行。押すと OS の選択画面が開く */
export const RowSelect = ({ label, value, options, onChange }: RowSelectProps) => {
  const id = useId();
  return (
    <div className="entry-row">
      <label className="entry-row-label" htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        data-empty={value === '' || undefined}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        <option value="">選択なし</option>
        {options.map((option) => {
          const item = typeof option === 'string' ? { value: option, label: option } : option;
          return <option key={item.value} value={item.value}>{item.label}</option>;
        })}
      </select>
    </div>
  );
};

interface EntryFooterProps {
  label: string;
  saving: boolean;
  isMobile: boolean;
  onClose: () => void;
}

/** 保存のボタン。モバイルでは閉じるボタンも並べる（デスクトップの閉じるは上端に置く） */
export const EntryFooter = ({ label, saving, isMobile, onClose }: EntryFooterProps) => (
  <div style={{ display: 'flex', gap: 8, flexShrink: 0, marginTop: isMobile ? 10 : 16 }}>
    {isMobile && (
      <ActionIcon variant="default" w={52} h={52} radius={12} c="var(--ink-1)" onClick={onClose} aria-label="閉じる">
        <IconX size={22} />
      </ActionIcon>
    )}
    <Button
      type="submit"
      h={52}
      radius={12}
      fz={16}
      loading={saving}
      style={{ flex: 1, minWidth: 0 }}
      // メモなどから直接押したとき、フォーカスが外れてテンキーが戻る動きで押し損ねないように
      onMouseDown={(event) => event.preventDefault()}
    >
      {label}
    </Button>
  </div>
);

/** 選択肢に今の値が無ければ末尾に足す（設定から消した名前でも、編集で今の値を失わないように） */
export const withCurrent = (names: string[], current: string | undefined): string[] =>
  current && !names.includes(current) ? [...names, current] : names;

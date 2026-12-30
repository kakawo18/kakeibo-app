'use client';

/**
 * 設定などで金額を1つ入れる欄（取引の金額は components/entry の AmountField）
 *
 * 打っているあいだは、欄の文字を書き換えない。桁区切りの「,」は欄から離れたときに付ける。
 * 1文字ごとに書き換えると、日本語キーボードの確定前の文字と重なり、「1150」が
 * 「111,511,501,150」のように増えてしまう（Mantine の NumberInput の prefix / thousandSeparator で起きた）。
 */
import { useEffect, useRef } from 'react';
import { TextInput, TextInputProps } from '@mantine/core';
import { formatAmount, parseAmountText } from '@/components/entry/amountInput';

interface MoneyInputProps extends Omit<TextInputProps, 'value' | 'defaultValue' | 'onChange' | 'onInput'> {
  value: number | string;
  /** 数字だけの文字列で返す。空欄は空文字 */
  onChange: (value: string) => void;
}

export const MoneyInput = ({ value, onChange, onBlur, ...props }: MoneyInputProps) => {
  const ref = useRef<HTMLInputElement>(null);
  const shown = formatAmount(parseAmountText(String(value)));

  // 保存済みの値が変わったとき（他の端末での変更など）。打っている最中の欄には触らない
  useEffect(() => {
    const input = ref.current;
    if (input && document.activeElement !== input) input.value = shown;
  }, [shown]);

  return (
    <TextInput
      {...props}
      ref={ref}
      defaultValue={shown}
      onChange={(event) => onChange(parseAmountText(event.currentTarget.value))}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
      }}
      onBlur={(event) => {
        event.currentTarget.value = shown;
        onBlur?.(event);
      }}
      inputMode="numeric"
      autoComplete="off"
      leftSection="¥"
      leftSectionWidth={32}
      leftSectionPointerEvents="none"
      styles={{ section: { color: 'var(--ink-1)', fontSize: 16 } }}
    />
  );
};

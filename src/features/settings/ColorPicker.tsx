import { CheckIcon, ColorSwatch, Group, Text, UnstyledButton } from '@mantine/core';
import { inkOn } from '@/config/colorPalette';

interface ColorPickerProps {
  label: string;
  /** value は選んだ色の目印、color は画面に出す色（ダーク表示では value と違うことがある） */
  options: { value: string; color: string; name: string }[];
  value: string;
  onChange: (value: string) => void;
}

/** 決まった色の中から1つ選ぶ。色だけでは伝わらないので、読み上げには色の名前を使う */
export const ColorPicker = ({ label, options, value, onChange }: ColorPickerProps) => (
  <div role="group" aria-label={label}>
    <Text size="sm" fw={500} mb={2}>{label}</Text>
    <Group gap={0} ml={-8}>
      {options.map((option) => (
        // 見た目は小さいまま、押せる範囲を 44px にする
        <UnstyledButton
          key={option.value}
          w={44}
          h={44}
          style={{ display: 'grid', placeItems: 'center' }}
          onClick={() => onChange(option.value)}
          aria-label={option.name}
          aria-pressed={option.value === value}
        >
          <ColorSwatch color={option.color} size={28} radius={4} withShadow={false} component="span">
            {option.value === value && <CheckIcon size={12} color={inkOn(option.color)} />}
          </ColorSwatch>
        </UnstyledButton>
      ))}
    </Group>
  </div>
);

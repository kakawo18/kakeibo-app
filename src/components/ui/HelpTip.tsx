'use client';

/**
 * 「?」を押すと出る補足の説明
 *
 * 読まなくても操作できる説明は、画面に並べずにここへ入れる。指でも使えるよう、触れたときではなく押したときに出す。
 */
import { ActionIcon, Popover } from '@mantine/core';
import { IconHelp } from '@/components/icons';

interface HelpTipProps {
  /** 何の説明か（読み上げに使う） */
  label: string;
  children: React.ReactNode;
}

export const HelpTip = ({ label, children }: HelpTipProps) => (
  <Popover width={300} position="bottom" withinPortal shadow="none">
    <Popover.Target>
      {/* 見出しの行の高さを変えずに、押せる範囲を 44px にする */}
      <ActionIcon variant="transparent" size={44} my={-10} mx={-6} c="var(--ink-3)" aria-label={`${label}の説明`}>
        <IconHelp size={18} />
      </ActionIcon>
    </Popover.Target>
    <Popover.Dropdown fz={13} lh={1.7} p="md" style={{ maxHeight: '60dvh', overflowY: 'auto' }}>
      {children}
    </Popover.Dropdown>
  </Popover>
);

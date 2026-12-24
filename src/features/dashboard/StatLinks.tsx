'use client';

/** 貯蓄率・投資・定期取引・カードのポイント。押すと詳しい画面を開く */
import { Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@/components/icons';

export interface StatLink {
  label: string;
  period: string;
  value: string;
  onOpen: () => void;
}

export const StatLinks = ({ items }: { items: StatLink[] }) => (
  <div>
    {items.map((item) => (
      <UnstyledButton
        key={item.label}
        className="amount-row ledger-row"
        onClick={item.onOpen}
        w="100%"
        mih={48}
        style={{ alignItems: 'center', borderTop: '1px solid var(--hairline)' }}
      >
        <span className="amount-name">
          {item.label}
          <Text component="span" fz={13} c="dimmed" ml={8}>{item.period}</Text>
        </span>
        <span className="amount-value tabular-nums">{item.value}</span>
        <span className="amount-more"><IconChevronRight size={14} aria-hidden /></span>
      </UnstyledButton>
    ))}
  </div>
);

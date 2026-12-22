'use client';

/** 貯蓄率・投資・定期取引・カードのポイント。押すと詳しい画面を開く */
import { Fragment } from 'react';
import { Divider, Group, Paper, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

export interface StatLink {
  label: string;
  period: string;
  value: string;
  onOpen: () => void;
}

export const StatLinksCard = ({ items }: { items: StatLink[] }) => (
  <Paper className="ledger-card" px="lg" py={4}>
    {items.map((item, index) => (
      <Fragment key={item.label}>
        {index > 0 && <Divider color="var(--hairline)" />}
        <UnstyledButton onClick={item.onOpen} w="100%" mih={50} style={{ display: 'flex', alignItems: 'center' }}>
          <Group justify="space-between" wrap="nowrap" w="100%" gap="xs">
            <Text fz={14}>
              {item.label}
              <Text component="span" fz={13} c="dimmed" ml={8}>{item.period}</Text>
            </Text>
            <Group gap={8} wrap="nowrap" mr={-6}>
              <Text fz={15} fw={700} className="tabular-nums">{item.value}</Text>
              <IconChevronRight size={17} style={{ color: 'var(--ink-2)' }} aria-hidden />
            </Group>
          </Group>
        </UnstyledButton>
      </Fragment>
    ))}
  </Paper>
);

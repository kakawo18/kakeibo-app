import { Paper, Stack, Text } from '@mantine/core';

interface ReviewCardProps {
  title: string;
  description?: string;
  /** 省くと、記録が無いことを示す */
  children?: React.ReactNode;
  /** 記録が無いときの文 */
  emptyText?: string;
}

/** 振り返りの1枚分のカード（見出し・説明・中身） */
export const ReviewCard = ({ title, description, children, emptyText = 'データがありません' }: ReviewCardProps) => (
  <Paper className="ledger-card" p="lg" component="section" aria-label={title}>
    <Stack gap={2} mb="md">
      <Text className="section-title">{title}</Text>
      {description && <Text size="xs" c="dimmed">{description}</Text>}
    </Stack>
    {children ?? <Text ta="center" c="dimmed" py="xl" size="sm">{emptyText}</Text>}
  </Paper>
);

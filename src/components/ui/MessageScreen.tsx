import { Container, Group, Paper, Stack, Text } from '@mantine/core';

interface MessageScreenProps {
  title: string;
  children: React.ReactNode;
  /** 下に並べるボタン */
  actions: React.ReactNode;
  /** エラーを知らせる画面か（読み上げで、出た時点で伝える） */
  alert?: boolean;
}

/** 中身を出せないときに、画面全体で理由と次の操作を示す */
export const MessageScreen = ({ title, children, actions, alert = false }: MessageScreenProps) => (
  <Container size="xs" py={80}>
    <Paper className="ledger-card" p="xl" role={alert ? 'alert' : undefined}>
      <Stack gap="sm" align="center">
        <Text component="h1" fz={16} fw={700}>{title}</Text>
        <Text component="div" size="sm" c="dimmed" ta="center">{children}</Text>
        <Group mt="xs" justify="center">{actions}</Group>
      </Stack>
    </Paper>
  </Container>
);

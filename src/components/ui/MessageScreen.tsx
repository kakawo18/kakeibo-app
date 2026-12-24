import { Container, Group, Text, Title } from '@mantine/core';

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
  <Container size={440} px="md" py={80} role={alert ? 'alert' : undefined}>
    <Title order={1} fz={22}>{title}</Title>
    <Text component="div" fz={15} mt={8}>{children}</Text>
    <Group mt="xl" gap="xs">{actions}</Group>
  </Container>
);

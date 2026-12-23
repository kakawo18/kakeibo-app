'use client';

import Link from 'next/link';
import { Button } from '@mantine/core';
import { MessageScreen } from '@/components/ui/MessageScreen';

export default function NotFound() {
  return (
    <MessageScreen
      title="ページが見つかりません"
      actions={<Button component={Link} href="/" h={44}>ホームへ</Button>}
    >
      アドレスが変わったか、間違っている可能性があります。
    </MessageScreen>
  );
}

'use client';

/**
 * 開くまで要らないモーダルを、最初に読むプログラムから外す
 *
 * 置いた画面が出た直後に読み始めるので、押したときにはたいてい読み終わっている。
 * 閉じている間も置いておくこと（opened で出し入れする。開いてから置くと、出る動きが付かない）。
 */
import dynamic from 'next/dynamic';
import { Button, Text } from '@mantine/core';
import { AppModal } from './AppModal';

interface ModalState {
  opened: boolean;
  onClose: () => void;
}

/** 通信できずに読み込めなかったとき。何もしないと画面全体がエラーになるので、開いたときに知らせる */
const LoadFailed = ({ opened, onClose }: ModalState) => (
  <AppModal opened={opened} onClose={onClose} title="画面を読み込めませんでした">
    <Text size="sm" mb="md">通信状態を確認して、アプリを読み込み直してください。</Text>
    <Button fullWidth h={48} onClick={() => window.location.reload()}>
      読み込み直す
    </Button>
  </AppModal>
);

export const lazyModal = <P extends ModalState>(load: () => Promise<React.ComponentType<P>>) =>
  dynamic<P>(() => load().catch((): React.ComponentType<P> => LoadFailed), { ssr: false });

/**
 * 書き込みの完了の待ち方をアプリ全体でそろえる（#126）
 *
 * オフラインのときはサーバーの確定を待たずに返し（送信待ち）、あとで失敗したら通知する。
 * 詳細は src/data/pendingWrite.ts。
 */
import { Button, Group } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { WriteResult, settleWrite } from '@/data/pendingWrite';
import { watchPendingWrites } from '@/contexts/pendingWrites';

const notifyLateWriteError = (error: unknown) => {
  // 取引の中身は出さない。エラー（コード・メッセージ）だけ
  console.error('Queued write failed:', error);
  notifications.show({
    title: '保存できませんでした',
    message: '通信が戻った後の送信に失敗しました。内容を確認して、もう一度保存してください。',
    color: 'red',
    autoClose: false,
  });
};

export const settle = async (write: Promise<unknown>): Promise<WriteResult> => {
  const result = await settleWrite(write, { onLateError: notifyLateWriteError });
  // 送信待ちになったら、送り終わるまで画面上部に「未送信」を出す
  if (result === 'queued') watchPendingWrites(true);
  return result;
};

/** 押せるボタンのある通知は、読んで押すまでの時間を長くとる */
const UNDO_CLOSE_MS = 8000;

/** 保存完了の通知。送信待ちならその旨を出す。onUndo を渡すと「取り消す」を添える */
export const notifySaved = (result: WriteResult, message: string, onUndo?: () => Promise<void>) => {
  const saved = result === 'saved';
  const text = saved ? message : `${message}。通信が戻ると自動で送信します`;
  const id = notifications.show({
    title: saved ? '成功' : '端末に保存しました',
    color: saved ? 'green' : 'blue',
    ...(onUndo
      ? {
          autoClose: UNDO_CLOSE_MS,
          message: (
            <Group justify="space-between" wrap="nowrap" gap="sm">
              <span>{text}</span>
              <Button
                variant="subtle"
                h={44}
                my={-10}
                px={8}
                style={{ flexShrink: 0 }}
                onClick={() => {
                  notifications.hide(id);
                  void onUndo();
                }}
              >
                取り消す
              </Button>
            </Group>
          ),
        }
      : { message: text }),
  });
};

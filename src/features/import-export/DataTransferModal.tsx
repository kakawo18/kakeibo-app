'use client';

/** データの書き出しと読み込み。設定まで戻せるバックアップと、取引だけの CSV の2種類がある */
import { Stack } from '@mantine/core';
import { DetailModal } from '@/components/ui/DetailModal';
import { useHistoryFor } from '@/components/ui/HistoryGate';
import { BackupSection } from './BackupSection';
import { CsvSection } from './CsvSection';

interface DataTransferModalProps {
  opened: boolean;
  onClose: () => void;
}

export const DataTransferModal = ({ opened, onClose }: DataTransferModalProps) => {
  // 書き出しは全期間なので、画面を開いたら過去の取引も読む。そろうまでボタンを押せない（#125）
  const history = useHistoryFor(opened);

  return (
    <DetailModal opened={opened} onClose={onClose} title="データの書き出しと読み込み" size="md">
      <Stack gap={36}>
        <BackupSection historyReady={history.ready} historyComplete={history.complete} onDone={onClose} />
        <CsvSection historyReady={history.ready} historyComplete={history.complete} onDone={onClose} />
      </Stack>
    </DetailModal>
  );
};

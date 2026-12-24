'use client';

/**
 * 内容を見るだけのモーダル
 *
 * モバイルでは画面の下から出て、下へ引いても閉じられる（AppModal）。右上の×は親指が届かないので出さず、
 * 下に「閉じる」を固定する。入力するモーダルは、保存のボタンの列（.modal-actions）が同じ役目をする。
 */
import { Box, Button, ModalProps } from '@mantine/core';
import { AppModal } from './AppModal';

export const DetailModal = ({ children, ...props }: ModalProps) => (
  <AppModal {...props}>
    {children}
    <Box className="modal-actions" hiddenFrom="sm">
      <Button variant="default" onClick={props.onClose}>閉じる</Button>
    </Box>
  </AppModal>
);

'use client';

/**
 * 内容を見るだけのモーダル
 *
 * モバイルでは画面の下から出す（globals.css の「モーダル」）。右上の×は親指が届かないので、
 * 下に「閉じる」を固定する。入力するモーダルは、保存のボタンの列（.modal-actions）が同じ役目をする。
 */
import { Box, Button, Modal, ModalProps } from '@mantine/core';

export const DetailModal = ({ children, ...props }: ModalProps) => (
  <Modal {...props}>
    {children}
    <Box className="modal-actions" hiddenFrom="sm">
      <Button variant="default" onClick={props.onClose}>閉じる</Button>
    </Box>
  </Modal>
);

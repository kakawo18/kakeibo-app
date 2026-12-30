/**
 * 支払方法の改名
 *
 * 取引と定期取引は支払方法の名前の文字列だけを持つ。設定で名前を変えると過去の取引と
 * 結びつかなくなり、カードのポイントから外れていた。カテゴリ（categorySettings.ts。#97）と
 * 同じく、取引は書き換えずに旧名を設定の aliases に残し、読むときに今の名前へ読み替える。
 */
import { PaymentMethodSetting } from '@/types';
import { nextAliases } from './categorySettings';

/** 編集画面で保存された支払方法を、以前の名前を保って確定する。新規作成なら previous は undefined */
export const applyPaymentMethodEdit = (
  previous: PaymentMethodSetting | undefined,
  edited: PaymentMethodSetting
): PaymentMethodSetting => {
  const rest = { ...edited };
  delete rest.aliases;
  const aliases = nextAliases(previous?.aliases, previous?.name, edited.name);
  return { ...rest, ...(aliases.length > 0 ? { aliases } : {}) };
};

/** 取引に記録された名前（今の名前・以前の名前）→ 支払方法。重なるときは今の名前を優先する */
export const paymentMethodsByName = (methods: PaymentMethodSetting[]): Map<string, PaymentMethodSetting> => {
  const byName = new Map(methods.map((method) => [method.name, method]));
  for (const method of methods) {
    for (const alias of method.aliases ?? []) {
      if (!byName.has(alias)) byName.set(alias, method);
    }
  }
  return byName;
};

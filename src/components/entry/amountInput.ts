/** 金額の入力（テンキーとキーボードの両方）。値は「先頭に0の無い数字だけの文字列」で持つ */

/** 上限の10億円（validation.ts の MAX_AMOUNT）は10桁 */
const MAX_DIGITS = 10;

/** キーボードや貼り付けの文字列から金額を取り出す。全角・桁区切り・小数点以下は受け流す */
export const parseAmountText = (text: string): string =>
  text
    .normalize('NFKC')
    .split('.')[0]
    .replace(/\D/g, '')
    .replace(/^0+/, '')
    .slice(0, MAX_DIGITS);

/** テンキーで数字を足す。桁があふれるときは何もしない */
export const appendDigits = (amount: string, digits: string): string => {
  const next = (amount + digits).replace(/^0+/, '');
  return next.length > MAX_DIGITS ? amount : next;
};

export const formatAmount = (amount: string): string =>
  amount === '' ? '' : Number(amount).toLocaleString();

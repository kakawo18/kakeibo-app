/**
 * まるごとバックアップ（JSON）の作成・読み込み・復元の計画
 *
 * CSV のバックアップは取引だけで、カテゴリ設定・定期取引・予算は消えると戻せなかった
 * （基本仕様書 15章 #5）。設定・定期取引・全取引を1つの JSON にまとめて書き出し、
 * 同じファイルから戻せるようにする。
 *
 * この関数群は Firebase に依存しない（書き込みは Context から Repository を呼ぶ）。
 *
 * 【復元の方針】
 * - 設定（予算・カテゴリ・支払方法・グラフの表示設定）は、バックアップの内容で上書きする
 * - 定期取引は元の ID のまま戻す。同じ ID がすでにあれば飛ばす。取引の
 *   recurringTransactionId（どの定期取引から記録したか）とのつながりが保たれる
 * - 取引は、今ある取引と内容（日・種類・金額・カテゴリ・サブカテゴリ・支払方法・メモ）が
 *   同じものを、同じ件数だけ飛ばして足す。同じアカウントに戻しても重複せず、
 *   消えた分だけが戻る。正当に同じ内容の取引が複数あるときは、件数の差の分だけ足す
 */
import {
  CategoryColor,
  CategoryRole,
  CategorySetting,
  GrossEstimateSettings,
  PaymentMethodSetting,
  RecurringTransaction,
  SubcategorySetting,
  Transaction,
  TransactionInput,
  TransactionType,
  UserSettings,
} from '@/types';
import { RecurringTransactionInput } from '@/data/recurringTransactionSerializer';
import { SettingsPatch } from '@/data/settingsSerializer';
import { MAX_AMOUNT, MAX_DESCRIPTION_LENGTH, MAX_NAME_LENGTH } from '@/utils/validation';

const BACKUP_FORMAT = 'kakeibo-backup';
const BACKUP_VERSION = 1;

/** 読み込むファイルの上限（取引10万件程度まで） */
export const MAX_BACKUP_FILE_BYTES = 30 * 1024 * 1024;
/** 1回の復元で戻す取引の上限 */
const MAX_BACKUP_TRANSACTIONS = 100_000;

interface BackupTransaction {
  /** YYYY-MM-DDTHH:mm:ss.sssZ（ISO 8601） */
  date: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  subcategory?: string;
  paymentMethod?: string;
  description?: string;
  transactionType: TransactionType;
  affectsExpense: boolean;
  recurringTransactionId?: string;
  recurringMonth?: string;
}

interface BackupRecurring extends RecurringTransactionInput {
  id: string;
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  settings: Omit<UserSettings, 'createdAt' | 'updatedAt'> | null;
  recurringTransactions: BackupRecurring[];
  transactions: BackupTransaction[];
}

/** 読み込んだバックアップ（日付を Date に戻したもの） */
export interface ParsedBackup {
  exportedAt: Date;
  settings: SettingsPatch | null;
  recurringTransactions: (RecurringTransactionInput & { id: string })[];
  transactions: TransactionInput[];
}

const omitEmpty = <T extends object>(value: T): T =>
  Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined && v !== '')
  ) as T;

/** バックアップの中身を作る */
export const buildBackup = (
  settings: UserSettings | null,
  recurringTransactions: RecurringTransaction[],
  transactions: Transaction[],
  now: Date = new Date()
): BackupFile => ({
  format: BACKUP_FORMAT,
  version: BACKUP_VERSION,
  exportedAt: now.toISOString(),
  settings: settings
    ? omitEmpty({
        schemaVersion: settings.schemaVersion,
        monthlyBudget: settings.monthlyBudget,
        categories: settings.categories,
        paymentMethods: settings.paymentMethods,
        chartPreferences: settings.chartPreferences,
        grossEstimate: settings.grossEstimate,
      })
    : null,
  recurringTransactions: recurringTransactions.map((r) =>
    omitEmpty({
      id: r.id,
      name: r.name,
      amount: r.amount,
      category: r.category,
      subcategory: r.subcategory,
      paymentMethod: r.paymentMethod,
      dayOfMonth: r.dayOfMonth,
      isEnabled: r.isEnabled,
    })
  ),
  transactions: [...transactions]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map((t) =>
      omitEmpty({
        date: t.date.toISOString(),
        type: t.type,
        amount: t.amount,
        category: t.category,
        subcategory: t.subcategory,
        paymentMethod: t.paymentMethod,
        description: t.description,
        transactionType: t.transactionType ?? 'normal',
        affectsExpense: t.affectsExpense ?? true,
        recurringTransactionId: t.recurringTransactionId,
        recurringMonth: t.recurringMonth,
      })
    ),
});

/** ファイル名（kakeibo-backup-2026-12-04.json） */
export const backupFileName = (now: Date = new Date()): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `kakeibo-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
};

// ============================================================
// 読み込み（検証）
// ============================================================

/** 読み込めないファイル。message はそのまま画面に出す */
export class BackupParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupParseError';
  }
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fail = (message: string): never => {
  throw new BackupParseError(message);
};

const requireName = (value: unknown, label: string): string => {
  if (typeof value !== 'string' || value.trim() === '' || value.length > MAX_NAME_LENGTH) {
    fail(`${label}の名前が不正です`);
  }
  return value as string;
};

const optionalString = (value: unknown, max: number, label: string): string | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || value.length > max) fail(`${label}が不正です`);
  return value as string;
};

const requireAmount = (value: unknown, label: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_AMOUNT) {
    fail(`${label}の金額が不正です`);
  }
  return value as number;
};

const ROLES: readonly CategoryRole[] = [
  'salary_income',
  'investment',
  'advance_payment',
  'advance_repayment',
  'exclude_from_pace',
];

const parseRoles = (value: unknown): CategoryRole[] =>
  Array.isArray(value) ? value.filter((r): r is CategoryRole => ROLES.includes(r as CategoryRole)) : [];

const parseAliases = (value: unknown): { aliases?: string[] } => {
  const aliases = Array.isArray(value)
    ? value.filter((name): name is string => typeof name === 'string' && name.length <= MAX_NAME_LENGTH)
    : [];
  return aliases.length > 0 ? { aliases } : {};
};

const parseColor = (value: unknown): CategoryColor => {
  if (isObject(value) && typeof value.light === 'string' && typeof value.dark === 'string') {
    return { light: value.light, dark: value.dark };
  }
  return fail('カテゴリの色が不正です');
};

const parseSubcategory = (value: unknown): SubcategorySetting => {
  if (!isObject(value) || typeof value.id !== 'string') return fail('サブカテゴリが不正です');
  return {
    id: value.id,
    name: requireName(value.name, 'サブカテゴリ'),
    roles: parseRoles(value.roles),
    ...(value.color !== undefined ? { color: parseColor(value.color) } : {}),
    ...parseAliases(value.aliases),
    ...(value.archived === true ? { archived: true } : {}),
  };
};

const parseCategory = (value: unknown): CategorySetting => {
  if (!isObject(value) || typeof value.id !== 'string') return fail('カテゴリが不正です');
  if (value.type !== 'income' && value.type !== 'expense') fail('カテゴリの種類が不正です');
  return {
    id: value.id,
    name: requireName(value.name, 'カテゴリ'),
    type: value.type as 'income' | 'expense',
    roles: parseRoles(value.roles),
    color: parseColor(value.color),
    subcategories: Array.isArray(value.subcategories) ? value.subcategories.map(parseSubcategory) : [],
    ...parseAliases(value.aliases),
    ...(value.archived === true ? { archived: true } : {}),
  };
};

const parsePaymentMethod = (value: unknown): PaymentMethodSetting => {
  if (!isObject(value) || typeof value.id !== 'string') return fail('支払方法が不正です');
  const rewardRate = value.rewardRate;
  if (typeof rewardRate !== 'number' || rewardRate < 0 || rewardRate > 1) fail('還元率が不正です');
  return {
    id: value.id,
    name: requireName(value.name, '支払方法'),
    isCash: value.isCash === true,
    rewardRate: rewardRate as number,
    color: typeof value.color === 'string' ? value.color : fail('支払方法の色が不正です'),
    ...parseAliases(value.aliases),
  };
};

const parseSettings = (value: unknown): SettingsPatch | null => {
  if (value === null || value === undefined) return null;
  if (!isObject(value)) return fail('設定が不正です');
  const budget = value.monthlyBudget;
  if (typeof budget !== 'number' || budget < 0 || budget > MAX_AMOUNT) fail('月間予算が不正です');
  if (!Array.isArray(value.categories) || value.categories.length > 200) fail('カテゴリが不正です');
  if (!Array.isArray(value.paymentMethods) || value.paymentMethods.length > 100) {
    fail('支払方法が不正です');
  }
  const trend = isObject(value.chartPreferences) ? value.chartPreferences.categoryTrendCategories : undefined;
  return {
    monthlyBudget: budget as number,
    categories: (value.categories as unknown[]).map(parseCategory),
    paymentMethods: (value.paymentMethods as unknown[]).map(parsePaymentMethod),
    // グラフの表示設定はバックアップにあるときだけ戻す（無ければ今の選択のまま）
    ...(Array.isArray(trend)
      ? {
          chartPreferences: {
            categoryTrendCategories: trend
              .filter((name): name is string => typeof name === 'string')
              .slice(0, 200),
          },
        }
      : {}),
    // 額面推定の設定も、バックアップにあるときだけ戻す
    ...(isObject(value.grossEstimate) ? { grossEstimate: parseGrossEstimate(value.grossEstimate) } : {}),
  };
};

const parseGrossEstimate = (value: Json): GrossEstimateSettings => {
  const birthYear = value.birthYear;
  if (birthYear !== undefined && (!Number.isInteger(birthYear) || (birthYear as number) < 1900 || (birthYear as number) > 2100)) {
    fail('生まれた年が不正です');
  }
  const actual: Record<string, number> = {};
  if (value.actualGrossByYear !== undefined) {
    if (!isObject(value.actualGrossByYear)) fail('源泉徴収票の支払金額が不正です');
    const entries = Object.entries(value.actualGrossByYear as Json);
    if (entries.length > 100) fail('源泉徴収票の支払金額が不正です');
    entries.forEach(([year, amount]) => {
      if (!/^\d{4}$/.test(year)) fail('源泉徴収票の支払金額が不正です');
      requireAmount(amount, `${year}年の源泉徴収票`);
      if ((amount as number) > 0) actual[year] = amount as number;
    });
  }
  return omitEmpty({
    birthYear: birthYear as number | undefined,
    actualGrossByYear: Object.keys(actual).length > 0 ? actual : undefined,
  });
};

const parseRecurring = (value: unknown): RecurringTransactionInput & { id: string } => {
  if (!isObject(value) || typeof value.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(value.id)) {
    return fail('定期取引が不正です');
  }
  const day = value.dayOfMonth;
  if (typeof day !== 'number' || !Number.isInteger(day) || day < 1 || day > 31) {
    fail('定期取引の実行日が不正です');
  }
  return {
    id: value.id,
    name: requireName(value.name, '定期取引'),
    amount: requireAmount(value.amount, '定期取引'),
    category: requireName(value.category, '定期取引のカテゴリ'),
    subcategory: optionalString(value.subcategory, MAX_NAME_LENGTH, '定期取引のサブカテゴリ'),
    paymentMethod: optionalString(value.paymentMethod, MAX_NAME_LENGTH, '定期取引の支払方法'),
    dayOfMonth: day as number,
    isEnabled: value.isEnabled !== false,
  };
};

const MIN_DATE = new Date('2000-01-01').getTime();
const MAX_DATE = new Date('2101-01-01').getTime();
const TRANSACTION_TYPES: readonly TransactionType[] = ['normal', 'card_payment', 'card_withdrawal'];

const parseTransaction = (value: unknown, index: number): TransactionInput => {
  const label = `${index + 1}件目の取引`;
  if (!isObject(value)) return fail(`${label}が不正です`);
  const time = typeof value.date === 'string' ? Date.parse(value.date) : NaN;
  if (Number.isNaN(time) || time < MIN_DATE || time >= MAX_DATE) fail(`${label}の日付が不正です`);
  if (value.type !== 'income' && value.type !== 'expense') fail(`${label}の種類が不正です`);
  const transactionType = value.transactionType ?? 'normal';
  if (!TRANSACTION_TYPES.includes(transactionType as TransactionType)) fail(`${label}の取引タイプが不正です`);
  const recurringMonth = optionalString(value.recurringMonth, 7, label);
  if (recurringMonth && !/^\d{4}-\d{2}$/.test(recurringMonth)) fail(`${label}が不正です`);

  return omitEmpty({
    date: new Date(time),
    type: value.type as 'income' | 'expense',
    amount: requireAmount(value.amount, label),
    category: requireName(value.category, `${label}のカテゴリ`),
    subcategory: optionalString(value.subcategory, MAX_NAME_LENGTH, `${label}のサブカテゴリ`),
    paymentMethod: optionalString(value.paymentMethod, MAX_NAME_LENGTH, `${label}の支払方法`),
    description: optionalString(value.description, MAX_DESCRIPTION_LENGTH, `${label}のメモ`),
    transactionType: transactionType as TransactionType,
    affectsExpense: value.affectsExpense !== false,
    recurringTransactionId: optionalString(value.recurringTransactionId, 100, label),
    recurringMonth,
  });
};

/** バックアップの JSON を読む。形が違えば BackupParseError */
export const parseBackup = (text: string): ParsedBackup => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail('JSON として読めないファイルです');
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT) {
    return fail('この家計簿のバックアップファイルではありません');
  }
  if (data.version !== BACKUP_VERSION) {
    return fail('対応していない版のバックアップです。アプリを最新にしてから読み込んでください');
  }
  const exportedAt = typeof data.exportedAt === 'string' ? new Date(data.exportedAt) : new Date(NaN);
  if (Number.isNaN(exportedAt.getTime())) fail('書き出した日時が不正です');
  if (!Array.isArray(data.recurringTransactions) || !Array.isArray(data.transactions)) {
    fail('バックアップの形が不正です');
  }
  const transactions = data.transactions as unknown[];
  if (transactions.length > MAX_BACKUP_TRANSACTIONS) {
    fail(`取引が多すぎます（上限 ${MAX_BACKUP_TRANSACTIONS.toLocaleString()}件）`);
  }

  return {
    exportedAt,
    settings: parseSettings(data.settings),
    recurringTransactions: (data.recurringTransactions as unknown[]).map(parseRecurring),
    transactions: transactions.map(parseTransaction),
  };
};

// ============================================================
// 復元の計画
// ============================================================

export interface RestorePlan {
  settings: SettingsPatch | null;
  /** 戻す定期取引（同じ ID が無いもの） */
  recurringToRestore: (RecurringTransactionInput & { id: string })[];
  recurringSkipped: number;
  /** 足す取引（今ある取引と同じ内容のものを除いたもの） */
  transactionsToAdd: TransactionInput[];
  transactionsSkipped: number;
}

/** 同じ取引かを判定する鍵。日は端末の日付で比べる（時刻は記録の仕方で揺れるため） */
const transactionKey = (t: TransactionInput | Transaction): string => {
  const d = t.date;
  return [
    `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`,
    t.type,
    t.amount,
    t.category,
    t.subcategory ?? '',
    t.paymentMethod ?? '',
    (t.description ?? '').trim(),
  ].join('\u0000');
};

export const planRestore = (
  backup: ParsedBackup,
  current: { recurringTransactions: RecurringTransaction[]; transactions: Transaction[] }
): RestorePlan => {
  const existingRecurringIds = new Set(current.recurringTransactions.map((r) => r.id));
  const recurringToRestore = backup.recurringTransactions.filter((r) => !existingRecurringIds.has(r.id));

  // 今ある取引を内容ごとに数え、バックアップの同じ内容の取引をその件数まで飛ばす
  const remaining = new Map<string, number>();
  current.transactions.forEach((t) => {
    const key = transactionKey(t);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  });
  const transactionsToAdd = backup.transactions.filter((t) => {
    const key = transactionKey(t);
    const count = remaining.get(key) ?? 0;
    if (count > 0) {
      remaining.set(key, count - 1);
      return false;
    }
    return true;
  });

  return {
    settings: backup.settings,
    recurringToRestore,
    recurringSkipped: backup.recurringTransactions.length - recurringToRestore.length,
    transactionsToAdd,
    transactionsSkipped: backup.transactions.length - transactionsToAdd.length,
  };
};

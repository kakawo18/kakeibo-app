/**
 * ユーザー設定の型定義
 *
 * カテゴリ・支払方法・月間予算などユーザーごとの設定は
 * Firestore の users/{uid}/settings/app に単一ドキュメントとして保存される。
 * 配列の並び順がそのまま画面上の表示順になる。
 *
 * 【役割(CategoryRole)について】
 * 集計ロジックはカテゴリ名の文字列一致ではなく、カテゴリ/サブカテゴリに
 * 付与された役割で判定する。これによりユーザーがカテゴリを自由に
 * 追加・変更しても貯蓄率・投資額などの計算が壊れない。
 */

/** カテゴリ/サブカテゴリに付与できる役割 */
export type CategoryRole =
  | 'salary_income'      // 給与収入: 貯蓄率の分母・額面推定の対象
  | 'investment'         // 投資: 支出から除外し年間投資額に集計
  | 'advance_payment'    // 立替金: 支出から除外
  | 'advance_repayment'  // 立替回収: 収入から除外
  | 'exclude_from_pace'; // 支出ペースチャートから除外(家賃など毎月の固定額)

/** 役割の日本語ラベル(設定UIで使用) */
export const CATEGORY_ROLE_LABELS: Record<CategoryRole, string> = {
  salary_income: '給与収入',
  investment: '投資',
  advance_payment: '立替金',
  advance_repayment: '立替回収',
  exclude_from_pace: '予算の外',
};

/**
 * 役割の説明(設定UIで使用)
 *
 * 「この役割を付けると集計がどう変わるか」を書く。
 * 役割を足したらここにも必ず1行足すこと。設定画面はこの内容をそのまま表示する。
 */
export const CATEGORY_ROLE_DESCRIPTIONS: Record<CategoryRole, string> = {
  salary_income: '貯蓄率の分母と、額面の推定に使います。給与と賞与だけに付けてください。',
  investment: '支出から外し、投資として数えます。証券口座へ入れたお金に付けます。',
  advance_payment: '支出から外します。人の分を立て替えて払ったときに使います。',
  advance_repayment: '収入から外します。立て替えた分が返ってきたときに使います。',
  exclude_from_pace: '月間予算と比べる支出から外します。家賃のように毎月同じ額のものに付けます。',
};

/** ライト/ダーク両テーマの色ペア */
export interface CategoryColor {
  light: string;
  dark: string;
}

/** サブカテゴリ設定 */
export interface SubcategorySetting {
  id: string;                // 安定ID(crypto.randomUUID)。名前変更に耐える
  name: string;              // 取引データはこの文字列を保持する(表示名=保存名)
  roles: CategoryRole[];
  color?: CategoryColor;     // 内訳はサブカテゴリ優先で集計するため個別色を持てる
  /** 以前の名前。これらの名前で記録された取引も、このサブカテゴリとして扱う（#97） */
  aliases?: string[];
  /** 取引で使われたまま削除されたもの。入力の選択肢には出さず、役割と色は残す（#97） */
  archived?: boolean;
}

/** カテゴリ設定 */
export interface CategorySetting {
  id: string;
  name: string;
  type: 'expense' | 'income';
  roles: CategoryRole[];
  color: CategoryColor;
  subcategories: SubcategorySetting[];
  /**
   * 以前の名前（#97）
   *
   * 取引はカテゴリ名の文字列を保持しているので、改名すると過去の取引が
   * 設定と結びつかなくなり、役割（投資・給与など）が外れて集計が変わっていた。
   * 改名時に旧名をここに残し、旧名の取引も同じ役割・色・表示名で扱う。
   */
  aliases?: string[];
  /** 取引で使われたまま削除されたもの。入力の選択肢には出さず、役割と色は残す（#97） */
  archived?: boolean;
}

/** 支払方法設定 */
export interface PaymentMethodSetting {
  id: string;
  name: string;
  isCash: boolean;           // true=現金扱い(カード支払い判定に使用)
  rewardRate: number;        // 還元率(0.01 = 1%)。現金は0
  color: string;             // カード還元表示用の単色
  /** 以前の名前。旧名で記録した取引も今の名前で扱う（domain/paymentMethods.ts） */
  aliases?: string[];
}

/**
 * グラフの表示設定
 *
 * 端末のストレージ(localStorage)ではなく設定ドキュメントに置く。
 * iOS のホーム画面アプリでは localStorage が起動をまたいで消えることがあり、
 * 選択が既定に戻ってしまうため。ここに置けば端末をまたいでも同じ表示になる。
 */
export interface ChartPreferences {
  /** カテゴリ別支出推移で比較するカテゴリ名。未設定なら支出Top3を自動選択 */
  categoryTrendCategories?: string[];
}

/**
 * 額面年収の推定を自分に合わせる設定（振り返りの「年収の推移」）
 *
 * アプリは手取りしか記録しないので、額面は税・社会保険料から逆算する（domain/tax）。
 * 年齢（介護保険料の有無）と、手元の源泉徴収票の実額を渡すと推定が実際に近づく。
 */
export interface GrossEstimateSettings {
  /** 生まれた年（西暦）。40〜64歳の年は介護保険料を含めて推定する */
  birthYear?: number;
  /** 源泉徴収票の「支払金額」。キーは年（'2025'）。入力した年は推定の代わりにこの額を額面にする */
  actualGrossByYear?: Record<string, number>;
}

/** ユーザー設定(users/{uid}/settings/app) */
export interface UserSettings {
  schemaVersion: 1;
  monthlyBudget: number;
  categories: CategorySetting[];      // expense/income混在、typeで区別。配列順=表示順
  paymentMethods: PaymentMethodSetting[];
  /** 未設定なら既定の表示。値を持つ項目だけ保存する */
  chartPreferences?: ChartPreferences;
  /** 未設定なら推定の既定（40歳未満・実額なし） */
  grossEstimate?: GrossEstimateSettings;
  createdAt: Date;
  updatedAt: Date;
}

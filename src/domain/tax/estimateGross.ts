/**
 * 手取り年収から額面年収を推定する
 *
 * アプリが記録しているのは口座に入った金額（＝手取り）だけなので、
 * 「額面 → 手取り」を計算する関数を作り、それを二分探索で反転させて額面を求める。
 *
 * 【あくまで概算】以下は考慮していない:
 * - 介護保険（40歳以上。オプションで加算できる）
 * - 扶養控除・配偶者控除・生命保険料控除・住宅ローン控除・iDeCo・ふるさと納税
 * - 財形貯蓄・社宅費・組合費などの給与天引き
 * - 賞与と月給で社会保険の上限計算が異なる点（年額に一律の料率をかけている）
 *
 * 【住民税は前年の所得にかかる】ある年の1〜5月に天引きされる住民税は2年前の所得、
 * 6〜12月は前年の所得で決まる。そこで priorGross（前年・2年前の額面）を渡すと
 * 5/12 と 7/12 で按分して計算する。渡さない年は「その年と同じ所得だった」とみなす
 * （収入が変わらない前提の近似。記録を始める前の年など）。
 *
 * 料率と控除額は年分ごとに違う。数値は domain/tax/rates.ts を参照。
 */
import {
  DeductionTier,
  HEALTH_INSURANCE_ANNUAL_CAP,
  INCOME_TAX_BRACKETS,
  PENSION_ANNUAL_CAP,
  RECONSTRUCTION_SURTAX_RATE,
  RESIDENT_TAX_BASIC_DEDUCTION,
  RESIDENT_TAX_PER_CAPITA,
  RESIDENT_TAX_RATE,
  getTaxYearRates,
} from './rates';

export interface GrossEstimate {
  /** 推定した額面年収 */
  gross: number;
  /** 元にした手取り年収 */
  net: number;
  /** 健康保険 + 厚生年金 + 雇用保険（+ 子ども子育て支援金 + 任意で介護保険） */
  socialInsurance: number;
  /** 所得税（復興特別所得税込み） */
  incomeTax: number;
  /** 住民税（均等割込み） */
  residentTax: number;
}

export interface GrossEstimateOptions {
  /** 40歳以上（介護保険料を加算する）。既定は false */
  includeLongTermCare?: boolean;
  /**
   * 住民税の元になる過去の年の額面（年額）。分からない年は省略し、
   * その年と同じ額面だったとみなす
   */
  priorGross?: {
    oneYearBefore?: number;
    twoYearsBefore?: number;
  };
}

/** その年の住民税のうち、前年の所得で決まる分（6〜12月の7か月）。残りは2年前の所得 */
const RESIDENT_TAX_SHARE_FROM_PREVIOUS_YEAR = 7 / 12;

/** 住民税の均等割がかかる下限（単身者の非課税限度額の目安） */
const RESIDENT_TAX_PER_CAPITA_THRESHOLD = 450_000;

/** 課税標準は1,000円未満を切り捨てる */
const floorToThousand = (value: number): number => Math.floor(value / 1000) * 1000;

/** 段階表から該当区分を引き、金額 × rate + constant を返す */
const applyTiers = (amount: number, tiers: readonly DeductionTier[]): number => {
  const tier = tiers.find((t) => amount <= t.upTo) ?? tiers[tiers.length - 1];
  return amount * tier.rate + tier.constant;
};

/** 社会保険料（本人負担・年額）。健康保険と厚生年金は標準報酬の上限で頭打ちになる */
const calculateSocialInsurance = (
  gross: number,
  year: number,
  options: GrossEstimateOptions
): number => {
  const { socialInsurance: rates } = getTaxYearRates(year);
  const healthBase = Math.min(gross, HEALTH_INSURANCE_ANNUAL_CAP);
  const pensionBase = Math.min(gross, PENSION_ANNUAL_CAP);
  const healthRate =
    rates.health + rates.childcareSupport + (options.includeLongTermCare ? rates.longTermCare : 0);
  return Math.round(
    healthBase * healthRate + pensionBase * rates.pension + gross * rates.employment
  );
};

/** 給与所得 = 額面 − 給与所得控除 */
const calculateEmploymentIncome = (gross: number, year: number): number =>
  Math.max(0, gross - applyTiers(gross, getTaxYearRates(year).salaryDeduction));

/**
 * incomeYear 年の給与（額面）に対する住民税の年額（翌年6月〜翌々年5月に天引きされる）。
 * 基礎控除は所得税と違い43万で据え置き
 */
const calculateResidentTaxOn = (
  gross: number,
  incomeYear: number,
  options: GrossEstimateOptions
): number => {
  if (gross <= 0) return 0;
  const employmentIncome = calculateEmploymentIncome(gross, incomeYear);
  const socialInsurance = calculateSocialInsurance(gross, incomeYear, options);
  const taxable = floorToThousand(
    Math.max(0, employmentIncome - socialInsurance - RESIDENT_TAX_BASIC_DEDUCTION)
  );
  const perCapita =
    employmentIncome > RESIDENT_TAX_PER_CAPITA_THRESHOLD ? RESIDENT_TAX_PER_CAPITA : 0;
  return Math.floor((taxable * RESIDENT_TAX_RATE) / 100) * 100 + perCapita;
};

/** 額面年収から手取り年収を計算する（単調増加。逆算の土台になる） */
export const calculateNetFromGross = (
  gross: number,
  year: number,
  options: GrossEstimateOptions = {}
): GrossEstimate => {
  if (gross <= 0) {
    return { gross: 0, net: 0, socialInsurance: 0, incomeTax: 0, residentTax: 0 };
  }

  const { basicDeduction } = getTaxYearRates(year);
  const socialInsurance = calculateSocialInsurance(gross, year, options);
  const employmentIncome = calculateEmploymentIncome(gross, year);

  // 所得税。給与以外の所得は無いものとして合計所得金額 = 給与所得とする
  const basic =
    (basicDeduction.find((t) => employmentIncome <= t.upTo) ??
      basicDeduction[basicDeduction.length - 1]).amount;
  const taxableIncome = floorToThousand(
    Math.max(0, employmentIncome - socialInsurance - basic)
  );
  const bracket =
    INCOME_TAX_BRACKETS.find((b) => taxableIncome <= b.upTo) ??
    INCOME_TAX_BRACKETS[INCOME_TAX_BRACKETS.length - 1];
  const baseIncomeTax = Math.max(0, taxableIncome * bracket.rate - bracket.constant);
  const incomeTax = Math.floor((baseIncomeTax * (1 + RECONSTRUCTION_SURTAX_RATE)) / 100) * 100;

  // 住民税。この年に天引きされるのは前年（6〜12月）と2年前（1〜5月）の所得に対する分。
  // 過去の額面が分からなければ、この年と同じ額面だったとみなす
  const { oneYearBefore = gross, twoYearsBefore = gross } = options.priorGross ?? {};
  const residentTax = Math.round(
    calculateResidentTaxOn(oneYearBefore, year - 1, options) * RESIDENT_TAX_SHARE_FROM_PREVIOUS_YEAR +
      calculateResidentTaxOn(twoYearsBefore, year - 2, options) *
        (1 - RESIDENT_TAX_SHARE_FROM_PREVIOUS_YEAR)
  );

  return {
    gross,
    net: gross - socialInsurance - incomeTax - residentTax,
    socialInsurance,
    incomeTax,
    residentTax,
  };
};

/**
 * 二分探索の反復回数。
 * 税額の100円未満切り捨てと住民税均等割の段差があるため、税制上の不連続点の
 * 近くでは数千円ずれることがある（年収100万円前後のみ）。実用上は問題ない。
 */
const SEARCH_ITERATIONS = 60;

/**
 * 手取り年収から額面年収を推定する。
 * calculateNetFromGross を二分探索で反転させる。
 */
export const estimateGrossFromNet = (
  net: number,
  year: number,
  options: GrossEstimateOptions = {}
): GrossEstimate => {
  if (net <= 0) {
    return { gross: 0, net: 0, socialInsurance: 0, incomeTax: 0, residentTax: 0 };
  }

  // 最高税率でも手取りは額面の4割を下回らないため、ふつうは手取りの3倍あれば足りる。
  // 前年の所得が多く住民税だけが大きい年は足りないことがあるので、届くまで広げる
  let low = net;
  let high = net * 3;
  while (calculateNetFromGross(high, year, options).net < net) {
    low = high;
    high *= 2;
  }

  for (let i = 0; i < SEARCH_ITERATIONS; i++) {
    const mid = (low + high) / 2;
    if (calculateNetFromGross(mid, year, options).net < net) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const { socialInsurance, incomeTax, residentTax } = calculateNetFromGross(
    Math.round(high),
    year,
    options
  );

  // 積み上げグラフの各段の合計が額面と必ず一致するよう、
  // 探索結果そのものではなく「手取り + 控除」を額面とする（差は数円）
  return {
    gross: net + socialInsurance + incomeTax + residentTax,
    net,
    socialInsurance,
    incomeTax,
    residentTax,
  };
};

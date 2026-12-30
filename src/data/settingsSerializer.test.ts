import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { testSettings } from '@/test/fixtures';
import {
  deserializeSettings,
  serializeSettings,
  toSettingsPatchData,
} from '@/data/settingsSerializer';

const at = new Date(2026, 8, 27);

describe('toSettingsPatchData（#104: 渡した項目だけを書く）', () => {
  it('グラフの表示設定だけを保存するとき、カテゴリ・予算・支払方法を含めない', () => {
    const data = toSettingsPatchData(
      { chartPreferences: { categoryTrendCategories: ['食費', '固定費'] } },
      at
    );
    expect(Object.keys(data).sort()).toEqual(
      ['chartPreferences.categoryTrendCategories', 'updatedAt'].sort()
    );
    expect(data['chartPreferences.categoryTrendCategories']).toEqual(['食費', '固定費']);
  });

  it('予算だけを保存するとき、配列を含めない', () => {
    const data = toSettingsPatchData({ monthlyBudget: 123_456 }, at);
    expect(data).toEqual({ monthlyBudget: 123_456, updatedAt: Timestamp.fromDate(at) });
  });

  it('カテゴリを保存するときはカテゴリだけ', () => {
    const data = toSettingsPatchData({ categories: testSettings.categories }, at);
    expect(Object.keys(data).sort()).toEqual(['categories', 'updatedAt']);
  });

  it('グラフの選択を空にした（全部外した）ことも保存する', () => {
    const data = toSettingsPatchData({ chartPreferences: { categoryTrendCategories: [] } }, at);
    expect(data['chartPreferences.categoryTrendCategories']).toEqual([]);
  });
});

describe('serializeSettings / deserializeSettings', () => {
  it('往復で内容が変わらない', () => {
    const settings = {
      ...testSettings,
      chartPreferences: { categoryTrendCategories: ['食費'] },
      createdAt: new Date(2026, 0, 1),
      updatedAt: new Date(2026, 0, 2),
    };
    const serialized = serializeSettings(settings);
    // Firestore から読んだときと同じく Timestamp を持つ形にする
    expect(deserializeSettings(serialized)).toEqual(settings);
  });

  it('以前の名前とアーカイブも往復する（#97）', () => {
    const [first, ...rest] = testSettings.categories;
    const settings = {
      ...testSettings,
      categories: [
        {
          ...first,
          aliases: ['食料品'],
          subcategories: [{ ...first.subcategories[0], aliases: ['外食費'], archived: true }],
        },
        { ...rest[0], archived: true },
        ...rest.slice(1),
      ],
      createdAt: new Date(2026, 0, 1),
      updatedAt: new Date(2026, 0, 2),
    };
    const serialized = serializeSettings(settings);
    expect(serialized.categories[0].aliases).toEqual(['食料品']);
    // 持っていない項目は書かない
    expect('aliases' in serialized.categories[2]).toBe(false);
    expect('archived' in serialized.categories[2]).toBe(false);
    expect(deserializeSettings(serialized)).toEqual(settings);
  });
});

describe('支払方法の以前の名前', () => {
  it('往復で内容が変わらず、持っていない支払方法には書かない', () => {
    const [cash, card, ...rest] = testSettings.paymentMethods;
    const settings = {
      ...testSettings,
      paymentMethods: [cash, { ...card, aliases: ['旧カード'] }, ...rest],
      createdAt: at,
      updatedAt: at,
    };
    const serialized = serializeSettings(settings);
    expect('aliases' in serialized.paymentMethods[0]).toBe(false);
    expect(deserializeSettings(serialized)).toEqual(settings);
    expect(toSettingsPatchData({ paymentMethods: settings.paymentMethods }, at).paymentMethods[1].aliases).toEqual(['旧カード']);
  });
});

describe('カテゴリの色（v7.2.5 で配色を替えた）', () => {
  it('前の配色で保存されたカテゴリとサブカテゴリは今の色で読み、支払方法の色は変えない', () => {
    const saved = deserializeSettings({
      categories: [
        {
          id: 'food',
          name: '食費',
          type: 'expense',
          color: { light: '#e34948', dark: '#e66767' },
          subcategories: [{ id: 'cafe', name: 'カフェ', color: { light: '#eda100', dark: '#c98500' } }],
        },
      ],
      paymentMethods: [{ id: 'card', name: 'カード', color: '#2a78d6' }],
    });
    expect(saved.categories[0].color).toEqual({ light: '#ff7e6b', dark: '#ee7564' });
    expect(saved.categories[0].subcategories[0].color).toEqual({ light: '#a9fdac', dark: '#93dc96' });
    expect(saved.paymentMethods[0].color).toBe('#2a78d6');
  });
});

describe('額面推定の設定（grossEstimate）', () => {
  it('往復で内容が変わらず、部分更新では grossEstimate だけを書く', () => {
    const settings = {
      ...testSettings,
      grossEstimate: { birthYear: 1990, actualGrossByYear: { '2025': 4_700_000 } },
      createdAt: new Date(2026, 0, 1),
      updatedAt: new Date(2026, 0, 2),
    };
    expect(deserializeSettings(serializeSettings(settings))).toEqual(settings);
    const patch = toSettingsPatchData({ grossEstimate: { birthYear: 1990 } }, at);
    expect(Object.keys(patch).sort()).toEqual(['grossEstimate', 'updatedAt']);
    expect(patch.grossEstimate).toEqual({ birthYear: 1990 });
  });

  it('壊れた値は読まない（推定を狂わせない）', () => {
    const settings = deserializeSettings({
      ...serializeSettings({ ...testSettings, createdAt: at, updatedAt: at }),
      grossEstimate: { birthYear: 'x', actualGrossByYear: { '2025': 4_700_000, abc: 1, '2024': -5, '2023': 1.5 } },
    });
    expect(settings.grossEstimate).toEqual({ actualGrossByYear: { '2025': 4_700_000 } });
  });
});

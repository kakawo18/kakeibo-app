import { describe, expect, it } from 'vitest';
import { fitTileLabel, layoutTiles } from './treemap';

const area = (tile: { width: number; height: number }) => tile.width * tile.height;

describe('layoutTiles', () => {
  const values = [38391, 11311, 8513, 6950, 4507, 2498];
  const total = values.reduce((sum, value) => sum + value, 0);

  it('区画の面積が額に比例する', () => {
    const tiles = layoutTiles(values, 358, 260);
    expect(tiles).toHaveLength(values.length);
    tiles.forEach((tile, index) => {
      expect(area(tile) / (358 * 260)).toBeCloseTo(values[index] / total, 6);
    });
  });

  it('はみ出さず、重ならない', () => {
    const tiles = layoutTiles(values, 358, 260);
    tiles.forEach((tile, index) => {
      expect(tile.x).toBeGreaterThanOrEqual(0);
      expect(tile.y).toBeGreaterThanOrEqual(0);
      expect(tile.x + tile.width).toBeLessThanOrEqual(358 + 1e-6);
      expect(tile.y + tile.height).toBeLessThanOrEqual(260 + 1e-6);
      tiles.slice(index + 1).forEach((other) => {
        const overlapX = Math.min(tile.x + tile.width, other.x + other.width) - Math.max(tile.x, other.x);
        const overlapY = Math.min(tile.y + tile.height, other.y + other.height) - Math.max(tile.y, other.y);
        expect(Math.min(overlapX, overlapY)).toBeLessThanOrEqual(1e-6);
      });
    });
  });

  it('同じ額が並ぶときは、正方形に近い形に分ける', () => {
    layoutTiles([1, 1, 1, 1], 200, 200).forEach((tile) => {
      expect(tile.width).toBeCloseTo(100);
      expect(tile.height).toBeCloseTo(100);
    });
  });

  it('1件なら全体を埋め、額や幅が無ければ何も返さない', () => {
    expect(layoutTiles([500], 300, 200)).toEqual([{ x: 0, y: 0, width: 300, height: 200 }]);
    expect(layoutTiles([], 300, 200)).toEqual([]);
    expect(layoutTiles([500], 0, 200)).toEqual([]);
  });
});

describe('fitTileLabel', () => {
  it('区画が小さいほど文字を小さくする', () => {
    const large = fitTileLabel('食費', '53%', 180, 260);
    const middle = fitTileLabel('通信費', '6%', 60, 60);
    const small = fitTileLabel('医療費', '3%', 44, 40);
    expect(large).toMatchObject({ fontSize: 17, lines: 1 });
    expect(middle?.fontSize).toBeLessThan(large!.fontSize);
    expect(small?.fontSize).toBeLessThan(middle!.fontSize);
  });

  it('1行に入らない名前は2行にする', () => {
    expect(fitTileLabel('サブスクリプション', '4%', 72, 80)).toMatchObject({ lines: 2 });
  });

  it('短い名前は、2行に割るより文字を小さくして1行に入れる', () => {
    expect(fitTileLabel('電気代', '3%', 42, 72)).toMatchObject({ fontSize: 10, lines: 1, inline: false });
  });

  it('横に長くて低い区画では、割合を名前の右に並べる', () => {
    expect(fitTileLabel('通信費', '3%', 86, 28)).toMatchObject({ lines: 1, inline: true });
  });

  it('入らないほど小さい区画には文字を出さない', () => {
    expect(fitTileLabel('交通費', '1%', 24, 40)).toBeNull();
    expect(fitTileLabel('交通費', '1%', 120, 18)).toBeNull();
  });

  it('名前が長すぎても、広さがあれば省いて出す', () => {
    expect(fitTileLabel('とても長い名前を付けたカテゴリの支出', '8%', 80, 90)).toMatchObject({ lines: 2 });
  });
});

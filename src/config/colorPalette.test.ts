import { describe, expect, it } from 'vitest';
import { CATEGORY_PALETTE, SWATCH_COLORS, colorName, inkOn, lineOnWhite, renewColor } from '@/config/colorPalette';

describe('colorPalette', () => {
  it('前のパレットの色は今の色に読み替え、それ以外の色はそのまま返す', () => {
    expect(renewColor({ light: '#e34948', dark: '#e66767' })).toEqual({ light: '#ff7e6b', dark: '#ee7564' });
    const custom = { light: '#123456', dark: '#654321' };
    expect(renewColor(custom)).toBe(custom);
    for (const color of SWATCH_COLORS) expect(renewColor(color)).toBe(color);
  });

  it('前の色で塗り分けていたカテゴリは、読み替えた後も別の色になる', () => {
    const before = ['#e34948', '#e87ba4', '#eb6834', '#eda100', '#0f9b6c', '#1baf7a', '#008300', '#2a78d6', '#4a3aa7'];
    const after = before.map((light) => renewColor({ light, dark: light }).light);
    expect(after).toEqual(CATEGORY_PALETTE.map((color) => color.light));
    expect(new Set(after).size).toBe(before.length);
  });

  it('選べる色にはすべて読み上げ用の名前がある', () => {
    for (const { light } of SWATCH_COLORS) expect(colorName(light)).not.toBe(light);
  });

  it('白い地に引く線は、淡い色だけを暗くする', () => {
    expect(lineOnWhite('#81559b')).toBe('rgb(129, 85, 155)');
    const [r, g, b] = lineOnWhite('#a9fdac').match(/\d+/g)!.map(Number);
    expect(g).toBeLessThan(0xfd);
    // 色みは変えない
    expect(r / g).toBeCloseTo(0xa9 / 0xfd, 1);
    expect(b / g).toBeCloseTo(0xac / 0xfd, 1);
  });

  it('塗った面の文字は、どの色でも地との明るさの比が4.5以上ある', () => {
    const channel = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    const luminance = (hex: string) =>
      [1, 3, 5].reduce(
        (sum, start, i) => sum + [0.2126, 0.7152, 0.0722][i] * channel(parseInt(hex.slice(start, start + 2), 16) / 255),
        0
      );
    // globals.css の --on-light / --on-dark
    const ink: Record<string, string> = { 'var(--on-light)': '#1a1a19', 'var(--on-dark)': '#fff7f8' };
    for (const background of SWATCH_COLORS.flatMap(({ light, dark }) => [light, dark])) {
      const [dark, light] = [luminance(background), luminance(ink[inkOn(background)])].sort((a, b) => a - b);
      expect((light + 0.05) / (dark + 0.05), background).toBeGreaterThanOrEqual(4.5);
    }
  });
});

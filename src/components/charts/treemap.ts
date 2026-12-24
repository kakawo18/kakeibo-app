/**
 * 面積図（ツリーマップ）の区画と文字の大きさを決める計算
 *
 * 描くのは CategoryBreakdown。ここは幅と高さと額だけを受け取る純関数にして、単体テストで確かめる。
 */
export interface AreaTile {
  x: number;
  y: number;
  width: number;
  height: number;
}

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

/** 帯に並べたとき、いちばん細長い区画の縦横比。1 に近いほど正方形に近い */
const worstRatio = (areas: number[], side: number): number => {
  const thickness = sum(areas) / side;
  return Math.max(...areas.map((area) => {
    const length = area / thickness;
    return Math.max(length / thickness, thickness / length);
  }));
};

/**
 * 面積が額に比例する長方形で、width × height をすき間なく埋める（squarified treemap）
 *
 * 細長い区画は広さを見比べにくく、名前も入らないので、正方形に近くなるように並べる。
 * values は大きい順に並んだ正の額。返す区画は values と同じ順で、左上から右下へ小さくなる。
 */
export const layoutTiles = (values: number[], width: number, height: number): AreaTile[] => {
  const total = sum(values);
  if (total <= 0 || width <= 0 || height <= 0) return [];
  const areas = values.map((value) => (value / total) * width * height);

  const tiles: AreaTile[] = [];
  let rest: AreaTile = { x: 0, y: 0, width, height };
  while (tiles.length < areas.length) {
    // 残りの場所の短い辺に沿って帯を1本作る。足すと細長くなるところで次の帯へ移る
    const side = Math.min(rest.width, rest.height);
    let count = 1;
    while (tiles.length + count < areas.length) {
      const band = areas.slice(tiles.length, tiles.length + count);
      const extended = areas.slice(tiles.length, tiles.length + count + 1);
      if (worstRatio(extended, side) > worstRatio(band, side)) break;
      count += 1;
    }

    const band = areas.slice(tiles.length, tiles.length + count);
    const thickness = sum(band) / side;
    const upright = rest.width >= rest.height;
    let offset = 0;
    band.forEach((area) => {
      const length = area / thickness;
      tiles.push(upright
        ? { x: rest.x, y: rest.y + offset, width: thickness, height: length }
        : { x: rest.x + offset, y: rest.y, width: length, height: thickness });
      offset += length;
    });
    rest = upright
      ? { ...rest, x: rest.x + thickness, width: rest.width - thickness }
      : { ...rest, y: rest.y + thickness, height: rest.height - thickness };
  }
  return tiles;
};

export interface TileLabel {
  fontSize: number;
  /** 名前に使う行数 */
  lines: 1 | 2;
  /** 割合を名前の右に並べるか（横に長くて低い区画） */
  inline: boolean;
  padding: number;
}

export const LABEL_LINE_HEIGHT = 1.25;
/** 大きいほうから試す。10px より小さい文字は読めないので入れない */
const ONE_LINE_SIZES = [17, 15, 13, 12, 11, 10];
const INLINE_SIZES = [12, 11, 10];
const TWO_LINE_SIZES = [13, 12, 11, 10];
/** 名前と割合を1行に並べるときのあいだ（em） */
export const INLINE_GAP = 0.5;

/** 文字の幅の見積もり（em）。全角は1文字分、半角は実際より少し広めに数える */
const textEm = (text: string): number =>
  sum([...text].map((char) => (/[\u0020-\u007e\uff61-\uff9f]/.test(char) ? 0.65 : 1)));

/**
 * 区画に入れる名前と割合の文字の大きさ。入らないほど小さい区画は null（文字を出さない）
 *
 * 小さい区画ほど文字を小さくする。名前の下に割合を置ける大きさを先に探し、高さが足りなければ
 * 割合を名前の右に並べ、幅が足りなければ名前を2行にする。
 * 広さはあるのに名前が長すぎて2行でも収まらないときは、名前の後ろを省く。
 */
export const fitTileLabel = (name: string, share: string, width: number, height: number): TileLabel | null => {
  const nameEm = textEm(name);
  const shareEm = textEm(share);
  const paddingFor = (fontSize: number) => (fontSize >= 13 ? 8 : 5);
  const columnsAt = (fontSize: number) => (width - paddingFor(fontSize) * 2) / fontSize;
  const rowsAt = (fontSize: number) => (height - paddingFor(fontSize) * 2) / (fontSize * LABEL_LINE_HEIGHT);
  const label = (fontSize: number, lines: 1 | 2, inline = false): TileLabel =>
    ({ fontSize, lines, inline, padding: paddingFor(fontSize) });

  const oneLine = ONE_LINE_SIZES.find((size) =>
    Math.max(nameEm, shareEm) <= columnsAt(size) && rowsAt(size) >= 2);
  if (oneLine) return label(oneLine, 1);

  const inline = INLINE_SIZES.find((size) =>
    nameEm + INLINE_GAP + shareEm <= columnsAt(size) && rowsAt(size) >= 1);
  if (inline) return label(inline, 1, true);

  // 2行のときは、行の終わりに全角1文字分までの余りが出る
  const fitsTwoLines = (size: number, em: number) =>
    em <= Math.floor(columnsAt(size)) * 2 && shareEm <= columnsAt(size) && rowsAt(size) >= 3;
  const twoLines = TWO_LINE_SIZES.find((size) => fitsTwoLines(size, nameEm));
  if (twoLines) return label(twoLines, 2);
  // 省いても何のことか分かるよう、2行で8文字は出せるときだけ
  return fitsTwoLines(10, 8) ? label(10, 2) : null;
};

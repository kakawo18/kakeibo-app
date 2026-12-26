/**
 * 画面の主役の数字を載せる、横いっぱいの色の帯（ホームの予算の残り、振り返りのその年の残り）
 *
 * 色は飾りではなく状態を示す。収まっていれば緑、予算を超えた・赤字なら赤。
 * panel は、帯の下の縁に重ねて置く数字の組（Figures）。帯と下の中身をつなぐ。
 * スマホでは帯の色を画面の上端まで伸ばす（時計の下の帯 .status-strip も同じ色になる）。
 */
interface HeroProps {
  over?: boolean;
  panel?: React.ReactNode;
  children: React.ReactNode;
}

export const Hero = ({ over = false, panel, children }: HeroProps) => (
  <div>
    <div className="hero" data-over={over || undefined} data-panel={panel ? true : undefined}>
      {children}
    </div>
    {panel && <div className="hero-panel">{panel}</div>}
  </div>
);

/** 帯の主役の数字。名前、額、添える文を中央にそろえる */
export const HeroFigure = ({ label, value, notes }: {
  label: string;
  value: React.ReactNode;
  notes?: (string | null | false | undefined)[];
}) => {
  const shown = notes?.filter(Boolean) ?? [];
  return (
    <>
      <div className="hero-label">{label}</div>
      <div className="hero-value tabular-nums">{value}</div>
      {shown.length > 0 && (
        <div className="hero-notes tabular-nums">
          {shown.map((note) => <span key={String(note)}>{note}</span>)}
        </div>
      )}
    </>
  );
};

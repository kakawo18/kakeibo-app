/**
 * 名前と数字の組を、横に並べた列で見せる（ホームの収支、振り返りの1年の合計など）
 *
 * 名前を左端、額を右端に置く行にすると、スマホでは間が空いて目で追いにくいので、
 * 名前のすぐ下に額を置き、列で並べる。
 */
import { pressable } from '@/components/ui/pressable';
import { HelpTip } from '@/components/ui/HelpTip';

export const Figures = ({ columns = 3, children }: { columns?: 2 | 3; children: React.ReactNode }) => (
  <div className="figures" data-columns={columns}>{children}</div>
);

interface FigureProps {
  label: string;
  /** 名前に添える短い言葉（「今年」など） */
  note?: string;
  value: React.ReactNode;
  /** 額の下に出す数字（前月との差、割合） */
  sub?: string | null;
  color?: string;
  help?: string;
  onPress?: () => void;
  /** 押せるときの読み上げ */
  pressLabel?: string;
}

export const Figure = ({ label, note, value, sub, color, help, onPress, pressLabel }: FigureProps) => (
  <div
    className={onPress ? 'figure ledger-row' : 'figure'}
    {...(onPress ? pressable(onPress, pressLabel ?? label) : {})}
  >
    <div className="figure-label">
      <span className={onPress ? 'figure-link' : undefined}>{label}</span>
      {note && <span className="figure-note">{note}</span>}
      {help && <HelpTip label={label}>{help}</HelpTip>}
    </div>
    <div className="figure-value tabular-nums" style={{ color }}>{value}</div>
    {sub && <div className="figure-sub tabular-nums">{sub}</div>}
  </div>
);

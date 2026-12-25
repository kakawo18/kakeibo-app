import { HelpTip } from './HelpTip';

interface SectionProps {
  title: string;
  /** 見出しの横の「?」で出す補足 */
  help?: React.ReactNode;
  /** 見出しに添えるもの。文（列の名前など）は見出しのすぐ横、ボタンは右端に置く */
  aside?: React.ReactNode;
  children: React.ReactNode;
}

/** 画面の1区切り。カードで囲まず、見出しと上下の余白で分ける */
export const Section = ({ title, help, aside, children }: SectionProps) => (
  <section aria-label={title}>
    <div className="section-head">
      <h2 className="section-title">{title}</h2>
      {help && <HelpTip label={title}>{help}</HelpTip>}
      {aside && <div className={typeof aside === 'string' ? 'section-note' : 'section-aside'}>{aside}</div>}
    </div>
    {children}
  </section>
);

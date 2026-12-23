import { HelpTip } from './HelpTip';

interface SectionProps {
  title: string;
  /** 見出しの横の「?」で出す補足 */
  help?: React.ReactNode;
  /** 見出しの右に置くもの（追加のボタン、列の名前など） */
  aside?: React.ReactNode;
  children: React.ReactNode;
}

/** 画面の1区切り。カードで囲まず、見出しと上下の余白で分ける */
export const Section = ({ title, help, aside, children }: SectionProps) => (
  <section aria-label={title}>
    <div className="section-head">
      <h2 className="section-title">{title}</h2>
      {help && <HelpTip label={title}>{help}</HelpTip>}
      {aside && <div className="section-aside">{aside}</div>}
    </div>
    {children}
  </section>
);

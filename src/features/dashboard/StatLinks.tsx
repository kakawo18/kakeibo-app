'use client';

/** 貯蓄率・投資・定期取引・カードのポイント。押すと詳しい画面を開く */
import { Figure, Figures } from '@/components/ui/Figures';

export interface StatLink {
  label: string;
  period: string;
  value: string;
  onOpen: () => void;
}

export const StatLinks = ({ items }: { items: StatLink[] }) => (
  <div className="section-body">
    <Figures columns={2}>
      {items.map(({ label, period, value, onOpen }) => (
        <Figure
          key={label}
          label={label}
          note={period}
          value={value}
          onPress={onOpen}
          pressLabel={`${label} ${period} ${value}。詳しく見る`}
        />
      ))}
    </Figures>
  </div>
);

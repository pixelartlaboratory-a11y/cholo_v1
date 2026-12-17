import type { ReactNode } from "react";
import type { Engine } from "../lib/engine";
import { COLORS } from "../lib/theme";

interface Props {
  engine: Engine;
  /** taps pick cards (and a drag on empty canvas draws a frame) instead of selecting / panning */
  selectMode: boolean;
  onSelectMode: () => void;
  onChange: () => void;
}

const icon = (children: ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/**
 * The on-screen tools of the touch / mouse mode (what the hands do with gestures, and a mouse with Shift, a phone has no way to do):
 * a new card, "pick several cards" and — when two or more are picked — "put them below the first one".
 */
export default function TouchTools({ engine, selectMode, onSelectMode, onChange }: Props) {
  const dark = engine.dark;
  const ink = dark ? COLORS.card : COLORS.umber;
  const bg = dark ? "#171719" : "#ffffff";
  const below = engine.multiUnitCount() >= 2;

  const btn = (label: string, children: ReactNode, onClick: () => void, on = false) => (
    <button
      key={label}
      type="button"
      data-ui
      aria-label={label}
      title={label}
      aria-pressed={label.startsWith("Pick") ? on : undefined}
      onClick={() => { onClick(); onChange(); }}
      onMouseDown={(e) => e.preventDefault()}
      className="flex h-12 w-12 items-center justify-center rounded-full"
      style={{
        background: on ? (dark ? "rgba(227,209,165,0.22)" : "rgba(227,209,165,0.7)") : bg,
        color: on ? (dark ? COLORS.gold : COLORS.ink) : ink,
        border: `1.5px solid ${on ? (dark ? COLORS.gold : "#b8892b") : ink}`,
        boxShadow: "0 6px 16px -8px rgba(71,68,64,0.5)",
      }}
    >
      {children}
    </button>
  );

  return (
    <div data-ui className="fixed right-3 z-[36] flex flex-col items-center gap-2.5" style={{ bottom: 104 }}>
      {below &&
        btn("Put the picked cards below the first one", icon(<><rect x="7" y="2.8" width="10" height="5.6" rx="1.6" /><rect x="7" y="15.6" width="10" height="5.6" rx="1.6" /><path d="M12 10.4v3.4M10.2 12.2l1.8 1.8 1.8-1.8" /></>), () => engine.putSelectedBelow())}
      {btn("Pick several cards", icon(<><rect x="4" y="4" width="16" height="16" rx="3" strokeDasharray="3 3" /><path d="M8.5 12.3l2.5 2.5 4.5-5" /></>), onSelectMode, selectMode)}
      {btn("New card", icon(<><rect x="5" y="3.5" width="14" height="17" rx="2.6" /><path d="M12 9v6M9 12h6" /></>), () => engine.addCardAtCentre())}
    </div>
  );
}

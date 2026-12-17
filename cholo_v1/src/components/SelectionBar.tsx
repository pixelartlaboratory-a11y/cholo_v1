import type { Engine } from "../lib/engine";

interface Props {
  engine: Engine;
  onChange: () => void;
}

/** Floating bar shown while several cards are selected (frame / second-hand fist). */
export default function SelectionBar({ engine, onChange }: Props) {
  const count = engine.multi.size;
  const open = count > 0 && !engine.moving && !engine.marquee && !engine.typing && !engine.confirm;

  const act = (fn: () => void) => () => {
    fn();
    onChange();
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-2"
      style={{
        opacity: open ? 1 : 0,
        transform: `translateY(${open ? 0 : 16}px)`,
        transition: "opacity .2s ease, transform .2s ease",
      }}
    >
      <div
        data-ui
        className="flex max-w-full flex-col items-center gap-2 px-3 pb-3 pt-2.5"
        style={{
          pointerEvents: open ? "auto" : "none",
          borderRadius: 26,
          background: "#474440",
          color: "#d8d5cc",
          boxShadow: "0 2px 4px rgba(71,68,64,0.25), 0 24px 44px -16px rgba(71,68,64,0.6)",
        }}
      >
        <div className="flex items-center gap-1.5">
          <span className="px-3 text-[12px] font-semibold tracking-tight">
            {count} {count === 1 ? "card" : "cards"} selected
          </span>
          <button className="grp-btn grp-wide" onClick={act(() => engine.stackSelected())}>
            Stack
          </button>
          <button className="grp-btn grp-wide" onClick={act(() => engine.deleteSelected())}>
            Delete
          </button>
          <button className="grp-btn" aria-label="Deselect" onClick={act(() => engine.clearAllSelection())}>
            ×
          </button>
        </div>
        <div className="hidden px-3 text-[10.5px] leading-snug text-sand sm:block">
          Pinch one selected card to move them all · the buttons at the top act on all of them · main-hand fist on empty canvas to deselect
        </div>
      </div>
    </div>
  );
}

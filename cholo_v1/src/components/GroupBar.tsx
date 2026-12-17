import type { Engine } from "../lib/engine";

interface Props {
  engine: Engine;
  onChange: () => void;
}

export default function GroupBar({ engine, onChange }: Props) {
  const gid = engine.selectedGroup;
  const count = gid ? engine.membersOf(gid).length : 0;
  const open = !!gid && !engine.moving && engine.multi.size === 0 && !engine.typing;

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
          <span className="max-w-[220px] truncate px-3 text-[12px] font-semibold tracking-tight">
            {engine.groupName(gid) || "Group"} · {count} cards
          </span>
          <button className="grp-btn" aria-label="Previous card" onClick={act(() => gid && engine.cycle(gid, -1))}>
            ‹
          </button>
          <button className="grp-btn" aria-label="Next card" onClick={act(() => gid && engine.cycle(gid, 1))}>
            ›
          </button>
          <button className="grp-btn grp-wide" onClick={act(() => engine.ungroup())}>
            Ungroup
          </button>
          <button className="grp-btn" aria-label="Deselect group" onClick={act(() => engine.clearSelection())}>
            ×
          </button>
        </div>
        <div className="hidden px-3 text-[10.5px] leading-snug text-sand sm:block">
          Fist the stack again for the next card · fist the first button under it to take the top card out · type a name in the field above it · pinch the deck, let go and spread your fingers to ungroup
        </div>
      </div>
    </div>
  );
}

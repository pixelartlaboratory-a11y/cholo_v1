import { useEffect, useState, type ReactNode } from "react";
import type { Engine } from "../lib/engine";
import { COLORS } from "../lib/theme";

interface Props {
  engine: Engine;
  phase: "intro" | "loading" | "running" | "mouse" | "touch";
  diag: boolean;
  onDiag: () => void;
  onGuide: () => void;
  /** back to the main menu (to use the camera) */
  onMainMenu: () => void;
  onChange: () => void;
}

const svg = (children: ReactNode, w = 20) => (
  <svg width={w} height={w} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/**
 * One circular button at the top right. It opens a drop-down with everything the top bar used to have: the hand status, the way
 * back to the camera, zoom, tidy up, putting every card away, dark mode, voice, the keyboard, diagnostics and the guide.
 */
export default function ControlMenu({ engine, phase, diag, onDiag, onGuide, onMainMenu, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const dark = engine.dark;
  const ink = dark ? COLORS.card : COLORS.umber;
  const panel = dark ? "#26262a" : "#ffffff";
  const line = dark ? "rgba(216,213,204,0.22)" : "rgba(71,68,64,0.16)";

  // Esc closes the menu first (the board's own Esc, which lets go of the selection, must not run as well)
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [open]);

  const run = (fn: () => void, keepOpen = false) => () => {
    fn();
    onChange();
    if (!keepOpen) setOpen(false);
  };

  const Switch = ({ on }: { on: boolean }) => (
    <span aria-hidden className="relative inline-block h-[18px] w-[32px] shrink-0 rounded-full" style={{ background: on ? (dark ? COLORS.gold : COLORS.umber) : dark ? "rgba(216,213,204,0.2)" : "rgba(71,68,64,0.18)" }}>
      <span className="absolute top-[2px] h-[14px] w-[14px] rounded-full" style={{ left: on ? 16 : 2, background: on && dark ? COLORS.ink : "#ffffff" }} />
    </span>
  );

  const row = (key: string, label: string, icon: ReactNode, onClick: () => void, o: { on?: boolean; toggle?: boolean; disabled?: boolean } = {}) => (
    <button
      key={key}
      type="button"
      disabled={o.disabled}
      onClick={onClick}
      aria-pressed={o.toggle ? !!o.on : undefined}
      className="flex h-11 w-full items-center gap-3 px-4 text-left text-[13.5px] font-medium transition disabled:opacity-35"
      style={{ color: ink }}
      onMouseEnter={(e) => { if (!o.disabled) e.currentTarget.style.background = dark ? "rgba(216,213,204,0.08)" : "rgba(71,68,64,0.06)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center opacity-80">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {o.toggle && <Switch on={!!o.on} />}
    </button>
  );
  const divider = (k: string) => <div key={k} className="my-1 h-px" style={{ background: line }} />;

  const pct = Math.round(engine.view.zoom * 100);
  const hands = engine.tracks.length;
  const noCards = engine.cards.length === 0;
  const zoomBtn = (label: string, aria: string, fn: () => void, wide = false) => (
    <button
      type="button"
      aria-label={aria}
      onClick={run(fn, !wide)}
      className={`flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full text-[15px] font-semibold ${wide ? "min-w-0 flex-1 px-2 text-[12.5px] font-medium" : "w-10"}`}
      style={{ color: ink, border: `1px solid ${line}` }}
    >
      {label}
    </button>
  );

  return (
    <>
      {open && <div data-ui className="fixed inset-0 z-[49]" onPointerDown={(e) => { e.stopPropagation(); setOpen(false); }} />}
      <div data-ui className="fixed right-4 top-4 z-50">
        <button
          type="button"
          aria-label="Menu"
          title="Menu"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="relative flex h-11 w-11 items-center justify-center rounded-full"
          style={{
            background: open ? (dark ? COLORS.card : COLORS.umber) : panel,
            color: open ? (dark ? COLORS.ink : COLORS.card) : ink,
            border: `1.5px solid ${dark ? COLORS.card : COLORS.umber}`,
          }}
        >
          {open ? svg(<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />, 20) : svg(<path d="M4 7h16M4 12h16M4 17h16" />, 20)}
          {phase === "running" && (
            <span
              aria-hidden
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full"
              style={{ background: hands ? COLORS.clay : COLORS.sand, border: `2px solid ${panel}` }}
            />
          )}
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 top-[52px] max-h-[calc(100dvh-84px)] w-[248px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-3xl py-1.5"
            style={{ background: panel, border: `1px solid ${line}`, boxShadow: "0 2px 6px rgba(71,68,64,0.18), 0 24px 48px -16px rgba(71,68,64,0.45)" }}
          >
            {phase === "running" && (
              <div className="flex h-9 items-center gap-3 px-4 text-[12px] font-medium" style={{ color: dark ? COLORS.sand : COLORS.clay }} role="status">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: hands ? COLORS.clay : COLORS.sand }} />
                {hands === 0 ? "No hand" : hands === 1 ? "1 hand" : "2 hands"}
              </div>
            )}
            {(phase === "mouse" || phase === "touch") &&
              row("cam", "Use camera", svg(<><path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L17 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="12.5" r="3.5" /></>), run(onMainMenu))}
            {(phase === "running" || phase === "mouse" || phase === "touch") && divider("d0")}

            <div className="flex items-center gap-1 px-2.5 py-1">
              {zoomBtn("−", "Zoom out", () => engine.zoomStep(-1))}
              {zoomBtn(`${pct}% · Reset view`, "Reset view", () => engine.resetView(), true)}
              {zoomBtn("+", "Zoom in", () => engine.zoomStep(1))}
            </div>
            {row("tidy", "Tidy up", svg(<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>), run(() => engine.arrangeAll()), { disabled: engine.typing || noCards })}
            {row("away", "Put all cards away", svg(<><rect x="3.5" y="9" width="10" height="11" rx="2" /><path d="M8 5.5h9a2.5 2.5 0 0 1 2.5 2.5v9" /></>), run(() => engine.hideAll()), { disabled: noCards || engine.stashed })}
            {divider("d1")}
            {row("dark", dark ? "Light mode" : "Dark mode", svg(dark ? <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></> : <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />), run(() => engine.toggleDark(), true), { toggle: true, on: dark })}
            {row("voice", "Voice", svg(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>), run(() => engine.toggleVoice()), { toggle: true, on: engine.voiceOn })}
            {row("kb", "Keyboard", svg(<><rect x="3" y="6.5" width="18" height="11" rx="2.5" /><path d="M7 10.5h.01M11 10.5h.01M15 10.5h.01M7 14h10" /></>), run(() => engine.toggleKeyboard()), { toggle: true, on: engine.kbOpen })}
            {row("diag", "Diagnostics", svg(<path d="M3 13h4l2-6 4 12 2-6h6" />), run(onDiag, true), { toggle: true, on: diag })}
            {divider("d2")}
            {row("guide", "Guide", svg(<><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 2M12 17h.01" /></>), run(onGuide))}
          </div>
        )}
      </div>
    </>
  );
}

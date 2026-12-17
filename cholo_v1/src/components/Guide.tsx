import { useEffect, useState } from "react";
import type { MainHand } from "../lib/engine";

interface Item {
  /** what you do */
  name: string;
  /** what happens */
  how: string;
}
interface Section {
  title: string;
  items: Item[];
}

const BOARD: Section[] = [
  {
    title: "Cards",
    items: [
      { name: "Index finger held on empty canvas", how: "New card" },
      { name: "Pinch a card · pinch the canvas", how: "Move the card · pan the canvas" },
      { name: "Fist on a card (main hand)", how: "Select it · the second hand's fist adds to a selection" },
      { name: "Second hand: pinch a card", how: "Add it to the selection (pinch it again to take it out) · a stack counts as one" },
      { name: "Fist on the selected card again", how: "Shows its buttons (double selection) in one line a little below it: bin, drop, up arrow, down arrow · a third fist lets go of the card" },
      { name: "Fist the bin circle", how: "Asks first: ✓ and ✕ appear, pinch ✓ to delete, pinch ✕ (or anywhere else) to cancel" },
      { name: "Fist the drop circle, then pinch a small colour", how: "Change the card's colour · a line of small colours appears under the buttons" },
      { name: "Fist the up arrow · the down arrow (in the line under the card or group)", how: "Send it to the background · bring it to the foreground (pinching a card and pushing your hand towards the screen, or pulling it back, still does the same)" },
      { name: "Second hand: pinch empty canvas, drag", how: "Frame-select cards (also while the main hand is busy)" },
      { name: "Several cards selected (either way)", how: "The buttons sit in one line at the top centre of the screen, whatever is selected: bin, drop (colours), up / down arrows (layers) and a button that makes a group of them · all act on every selected card" },
      { name: "Card height", how: "Automatic: a card is as tall as its text" },
    ],
  },
  {
    title: "Relate",
    items: [
      { name: "One hand hovers over a card, the other makes a fist on a second card · hold 2 seconds", how: "The first card stays where it is, the second goes right below it (nothing is grouped) · works whenever both hands are in view, also while the pile of put-away cards is out" },
      { name: "…again with a third card (keep hovering the first)", how: "Each one goes below the cards that are already there · a card that was in that place moves to an empty place" },
      { name: "A group opens up next to cards that were pinched together", how: "Those cards move away together" },
    ],
  },
  {
    title: "Group",
    items: [
      { name: "Drop a card on another card", how: "Group them in a deck" },
      { name: "Fist on a deck", how: "Select the group (its buttons show at once) · fist it again for the next card" },
      { name: "A new group is made", how: "It is selected and its name field is ready: type a name, or ignore it" },
      { name: "Name field, above the group", how: "Type a name any time (device keyboard) · it shows as a tag on the group when it is not selected" },
      { name: "Fist the first button under the group (a card sliding out of a deck)", how: "Take the top card out of the group · the up / down arrows next to it send the whole group to the background / foreground" },
      { name: "Group selected: pinch it, let go, then move thumb and index apart", how: "The cards open out downwards as far as you spread your fingers · far enough and they ungroup, and cards that were in the way move aside (close your fingers to put them back)" },
      { name: "Rock sign · phone sign, group selected", how: "Keyboard · voice for the card on top of the group" },
    ],
  },
  {
    title: "Selected card",
    items: [
      { name: "Pinch its text, drag", how: "Select text, then pinch Highlight · Copy · Cut · Paste" },
      { name: "Type on your device's keyboard", how: "It goes into the selected card (Esc deselects)" },
      { name: "Pinch its top strip", how: "Move it" },
      { name: "Victory sign, move up and down", how: "Text size" },
    ],
  },
  {
    title: "Board",
    items: [
      { name: "Victory sign (nothing selected), move up and down", how: "Zoom" },
      { name: "Both palms together, 2 seconds", how: "Tidy up" },
      { name: "…keep them together until 7 seconds", how: "Every card goes into a tiny pile on the left · fist, pinch or click the pile to bring them back" },
      { name: "Both fists", how: "Dark mode" },
    ],
  },
];

/** the touch / mouse mode: every function on a phone, a tablet or with a mouse alone */
const TOUCH: Section[] = [
  {
    title: "Cards",
    items: [
      { name: "Tap a card", how: "Select it — its buttons (bin, drop, up, down) appear under it at once · tap empty canvas to let go" },
      { name: "Tap the text of the selected card", how: "Type with your device's keyboard · select text, then Highlight · Copy · Cut · Paste" },
      { name: "Drag a card · drag empty canvas", how: "Move the card · pan the board" },
      { name: "Double-tap empty canvas · the + button", how: "New card" },
      { name: "Tap a stack · tap it again", how: "Select the group (its buttons show) · bring the next card up" },
    ],
  },
  {
    title: "View",
    items: [
      { name: "Two fingers: pinch · drag", how: "Zoom · pan (mouse: wheel to zoom)" },
      { name: "Menu (the circle at the top right)", how: "Zoom − / + / reset, tidy up, put all cards away, dark mode, voice, keyboard, diagnostics and this guide" },
      { name: "Tap the pile on the left", how: "Bring the cards that were put away back" },
    ],
  },
  {
    title: "Several cards",
    items: [
      { name: "The pick-several-cards button, then tap cards", how: "Add them to the selection (tap one again to take it out)" },
      { name: "…then drag on empty canvas", how: "Draw a frame: everything it touches is picked" },
      { name: "The buttons at the top of the screen", how: "Bin, drop (colours), up / down (layers) and make a group — each acts on every picked card" },
      { name: "The put-below button (two or more picked)", how: "The first picked card stays, the others go below it, one under the other" },
    ],
  },
  {
    title: "Groups",
    items: [
      { name: "The bar at the bottom", how: "Previous / next card of the group · Ungroup · deselect" },
      { name: "The first button under a group", how: "Take the top card out of the group" },
      { name: "The name field above a group", how: "Tap it to type a name" },
    ],
  },
];

const TYPING: Section[] = [
  {
    title: "Typing (card selected)",
    items: [
      { name: "Rock sign (index + pinky), hold", how: "Keyboard · again to close it · with a group selected: for its top card" },
      { name: "Phone sign (thumb + pinky), hold", how: "Voice · again to stop · with a group selected: for its top card" },
      { name: "Pinch a key", how: "Type it" },
      { name: "Point at the text", how: "Move the cursor" },
      { name: "Pinch the text, drag", how: "Select text · Highlight · Copy · Cut · Paste" },
    ],
  },
  {
    title: "Keys on the hands",
    items: [
      { name: "Fist: main hand · second hand", how: "Space · Backspace" },
      { name: "Pinky alone: main hand · second hand", how: "Dot · Enter" },
      { name: "Both fists", how: "Language: English ⇄ فارسی" },
    ],
  },
];

interface Props {
  open: boolean;
  onClose: () => void;
  mainHand: MainHand;
  onMainHand: (h: MainHand) => void;
  onClear: () => void;
}

/** The gestures, as plain text: what you do, and what it does. */
export default function Guide({ open, onClose, mainHand, onMainHand, onClear }: Props) {
  const [tab, setTab] = useState<"board" | "typing" | "touch">("board");

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  if (!open) return null;
  const sections = tab === "board" ? BOARD : tab === "typing" ? TYPING : TOUCH;

  return (
    <div data-ui className="fixed inset-0 z-[70] flex items-center justify-center bg-white/85 p-4 backdrop-blur-md" onClick={onClose}>
      <div
        className="rise flex max-h-full w-full max-w-[760px] flex-col overflow-hidden"
        style={{
          borderRadius: 30,
          background: "#d8d5cc",
          boxShadow: "0 2px 4px rgba(71,68,64,0.18), 0 40px 80px -30px rgba(71,68,64,0.55)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-6 pb-3 pt-5">
          <div className="text-[18px] font-semibold tracking-tight text-ink">Guide</div>
          <div className="flex rounded-full bg-white/55 p-0.5" role="tablist">
            {(["board", "typing", "touch"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className="rounded-full px-4 py-1.5 text-[12px] font-semibold capitalize transition"
                style={{ background: tab === t ? "#474440" : "transparent", color: tab === t ? "#d8d5cc" : "#474440" }}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full text-[20px] leading-none text-umber hover:bg-white/50"
            onClick={onClose}
            aria-label="Close guide"
          >
            ×
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto px-6 pb-5">
          {sections.map((sec) => (
            <section key={sec.title}>
              <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-clay">{sec.title}</h3>
              <dl className="overflow-hidden rounded-2xl bg-white/60">
                {sec.items.map((it, i) => (
                  <div
                    key={it.name}
                    className="grid grid-cols-1 gap-x-4 gap-y-0.5 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
                    style={{ borderTop: i ? "1px solid rgba(71,68,64,0.1)" : "none" }}
                  >
                    <dt className="text-[12.5px] font-semibold leading-snug text-ink">{it.name}</dt>
                    <dd className="text-[12.5px] leading-snug text-umber">{it.how}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>

        <div className="flex flex-col gap-2 border-t border-white/50 px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[12px] text-umber">
              Main hand
              <div className="flex rounded-full bg-white/55 p-0.5" role="radiogroup" aria-label="Main hand">
                {(["right", "left"] as const).map((h) => (
                  <button
                    key={h}
                    role="radio"
                    aria-checked={mainHand === h}
                    onClick={() => onMainHand(h)}
                    className="rounded-full px-3 py-1 text-[11.5px] font-semibold capitalize transition"
                    style={{ background: mainHand === h ? "#474440" : "transparent", color: mainHand === h ? "#d8d5cc" : "#474440" }}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>
            <button className="text-[12px] font-medium text-clay underline-offset-2 hover:underline" onClick={onClear}>
              Reset board
            </button>
          </div>
          <div className="text-[10.5px] leading-snug text-clay">
            Mouse: drag · Shift-click / Shift-drag selects · click (or double-click) the top strip of a selected card shows its buttons · double-click empty canvas adds a card · Esc brings the pile back
          </div>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import CardView from "./components/CardView";
import ControlMenu from "./components/ControlMenu";
import DiagPanel from "./components/DiagPanel";
import GroupBar from "./components/GroupBar";
import HandOverlay from "./components/HandOverlay";
import Guide from "./components/Guide";
import TextMenu from "./components/TextMenu";
import SelectionBar from "./components/SelectionBar";
import StartScreen from "./components/StartScreen";
import TouchTools from "./components/TouchTools";
import VirtualKeyboard from "./components/VirtualKeyboard";
import VoiceHud from "./components/VoiceHud";
import { Engine, type Card, type MainHand } from "./lib/engine";
import { initAudio, playSfx } from "./lib/sound";
import { createVoice } from "./lib/voice";
import type { CaretLayout } from "./lib/caret";
import { HandTracker } from "./lib/tracker";
import { COLORS } from "./lib/theme";

type Phase = "intro" | "loading" | "running" | "mouse" | "touch";

interface Down {
  x: number;
  y: number;
  t: number;
  /** null = the press started on empty canvas (pan / frame) */
  card: Card | null;
  wasActive: boolean;
  /** Shift / Ctrl / Cmd held = "second hand" behaviour */
  second: boolean;
}

export default function App() {
  const [engine] = useState(() => new Engine(window.innerWidth, window.innerHeight));
  const [, force] = useReducer((n: number) => n + 1, 0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackerRef = useRef<HandTracker | null>(null);
  const downRef = useRef<Down | null>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  const guideRef = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  guideRef.current = guide;
  const lastHands = useRef(0);
  // touch / mouse mode: "pick several cards" mode, the fingers that are down, a pinch in progress, the last tap (for double-tap)
  const [selectMode, setSelectMode] = useState(false);
  const touchPts = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ d: number; cx: number; cy: number } | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const lastTouchUp = useRef(0);
  // a phone / tablet: a card that is selected does not pop the device keyboard up by itself (tap its text to type)
  const [coarse] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches);
  const [mainHand, setMainHand] = useState<MainHand>(engine.mainHand);
  const [diag, setDiag] = useState(engine.diag.on);

  /* main loop: camera -> engine -> render ------------------------------ */
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const tr = trackerRef.current;
      const rep = tr ? tr.poll(now) : null;
      const t0 = performance.now();
      const changed = engine.step(now, rep?.hands ?? null, tr?.aspect ?? 4 / 3);
      const stepMs = performance.now() - t0;
      engine.recordFrame(now, {
        detMs: tr?.detectMs ?? 0,
        ageMs: tr?.ageMs ?? 0,
        stepMs,
        hands: engine.tracks.length,
        cam: tr?.frames ?? 0,
        skipped: tr?.skipped ?? 0,
        rvfc: tr?.rvfc ?? false,
        delegate: tr?.delegate ?? "—",
        live: !!tr,
      });
      if (changed || lastHands.current !== engine.tracks.length) {
        lastHands.current = engine.tracks.length;
        force();
      }
    };
    raf = requestAnimationFrame(loop);
    const save = window.setInterval(() => engine.flush(), 1500);
    const onResize = () => {
      engine.resize(window.innerWidth, window.innerHeight);
      force();
    };
    const onUnload = () => engine.flush();
    const onKey = (e: KeyboardEvent) => {
      // the delete question comes first: Enter says yes, Esc says no, and nothing is typed meanwhile
      if (engine.confirm) {
        if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          engine.answerDelete(e.key === "Enter");
          force();
        } else if (!e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
        return;
      }
      // A selected card can always be typed into with the device's own keyboard: when its text box has lost the focus
      // (a click on a button, a card that has just appeared …) the next typing key brings the focus back to it.
      const act = engine.activeId ? document.querySelector<HTMLTextAreaElement>(`[data-card="${engine.activeId}"] textarea`) : null;
      const ae = document.activeElement as HTMLElement | null;
      const inOtherField = !!ae && (ae.tagName === "INPUT" || ae.isContentEditable || (ae.tagName === "TEXTAREA" && ae !== act));
      const k = e.key;
      const typingKey =
        !e.ctrlKey && !e.metaKey && !e.altKey && (k.length === 1 || k === "Enter" || k === "Backspace" || k === "Delete" || k.startsWith("Arrow") || k === "Home" || k === "End");
      if (act && !act.readOnly && ae !== act && !inOtherField && !guideRef.current && typingKey) act.focus({ preventScroll: true });
      const tag = document.activeElement?.tagName;
      const typing = tag === "TEXTAREA" || tag === "INPUT";
      if (e.key === "Escape") {
        engine.restoreAll();
        engine.clearAllSelection();
        setGuide(false);
        force();
      } else if ((e.key === "d" || e.key === "D") && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        engine.diag.on = !engine.diag.on;
        setDiag(engine.diag.on);
        force();
      } else if ((e.key === "Delete" || e.key === "Backspace") && engine.multi.size && !typing) {
        e.preventDefault();
        engine.deleteSelected();
        force();
      } else if (
        (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
        engine.selectedGroup &&
        !typing
      ) {
        engine.cycle(engine.selectedGroup, e.key === "ArrowRight" ? 1 : -1);
        force();
      }
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(save);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("keydown", onKey);
    };
  }, [engine]);

  useEffect(() => () => trackerRef.current?.stop(), []);

  /* touch / mouse mode: the engine shows a card's buttons at once; leaving the mode ends "pick several cards" */
  useEffect(() => {
    engine.touchUi = phase === "touch";
    if (phase !== "touch") setSelectMode(false);
    engine.dirty = true;
  }, [engine, phase]);

  /* the group-name field takes the keyboard focus when a group has just been made (or a hand points at the field) */
  useEffect(() => {
    if (engine.nameWant && nameRef.current) {
      engine.nameWant = false;
      nameRef.current.focus({ preventScroll: true });
      nameRef.current.select();
    }
  });

  const onLine = useCallback((id: string, y: number) => engine.setLineY(id, y), [engine]);
  const onFit = useCallback((id: string, h: number) => { if (engine.setCardHeight(id, h)) force(); }, [engine]);
  const onLayout = useCallback((l: CaretLayout) => engine.setCaretLayout(l), [engine]);

  /* dark mode: the page behind the board follows */
  useEffect(() => {
    const r = document.documentElement;
    r.style.background = engine.dark ? "#171719" : "#ffffff";
    r.style.colorScheme = engine.dark ? "dark" : "light";
  }, [engine.dark]);

  /* voice capture: the recogniser reports back into the engine */
  useEffect(() => {
    engine.voiceCtl = createVoice({
      state: (s, note) => engine.voiceStatus(s, note),
      interim: (t) => engine.voiceInterimText(t),
      final: (t) => engine.voiceFinal(t),
      hearing: (h) => engine.voiceHeard(h),
    });
    return () => {
      engine.stopVoice();
      engine.voiceCtl = null;
    };
  }, [engine]);

  /* the system clipboard: Copy / Cut write to it, Paste reads from it (only after a permission when the browser asks) */
  useEffect(() => {
    engine.clipboard = {
      write: (text) => {
        navigator.clipboard?.writeText(text).catch(() => {
          /* the board's own clipboard still has it */
        });
      },
      read: async (prompt) => {
        const cb = navigator.clipboard;
        if (!cb?.readText) return null;
        if (!prompt) {
          // quietly: only when the user has allowed it before
          try {
            const st = await navigator.permissions.query({ name: "clipboard-read" as PermissionName });
            if (st.state !== "granted") return null;
          } catch {
            return null;
          }
        }
        return (await cb.readText()) || null;
      },
    };
    return () => {
      engine.clipboard = null;
    };
  }, [engine]);

  /* typing sounds: the browser only lets us make sound after a user gesture */
  useEffect(() => {
    engine.sound = playSfx;
    const wake = () => initAudio();
    window.addEventListener("pointerdown", wake);
    return () => {
      window.removeEventListener("pointerdown", wake);
      engine.sound = null;
    };
  }, [engine]);

  /* camera -------------------------------------------------------------- */
  const startCamera = async () => {
    // a real click: only a click may start a download, so this is where the offline voice packs are fetched
    engine.voiceCtl?.preload(["en", "fa"]);
    const video = videoRef.current;
    if (!video) return;
    initAudio();
    setPhase("loading");
    setError(null);
    setStatus("Starting…");
    const tracker = new HandTracker();
    try {
      await tracker.start(video, setStatus);
      trackerRef.current = tracker;
      setPhase("running");
    } catch (e) {
      tracker.stop();
      const err = e as Error & { name?: string };
      let msg = err.message || "Could not start the camera.";
      if (err.name === "NotAllowedError") msg = "Camera permission was denied. Allow camera access in your browser and try again, or continue with the mouse.";
      else if (err.name === "NotFoundError") msg = "No camera was found on this device. You can continue with the mouse.";
      else if (/fetch|network|load|wasm/i.test(msg)) msg = "The hand-tracking model could not be downloaded. Check your connection and try again, or continue with the mouse.";
      setError(msg);
      setPhase("intro");
    }
  };

  /* mouse / touch fallback ---------------------------------------------- */
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = e.target as HTMLElement;
    if (el.closest("[data-ui]")) return;
    // the delete question is open: a click anywhere else says no
    if (engine.confirm) {
      engine.answerDelete(false);
      force();
      return;
    }
    if (el.closest("textarea")) return;
    // a second finger: pinch to zoom, drag with two fingers to pan. What the first finger had begun is dropped.
    if (e.pointerType === "touch") {
      touchPts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPts.current.size === 2) {
        engine.cancelMouse();
        downRef.current = null;
        lastTap.current = null;
        const [a, b] = [...touchPts.current.values()];
        pinchRef.current = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        force();
        return;
      }
      if (touchPts.current.size > 2) return;
    }
    // Shift / Ctrl / Cmd = the "second hand": frame-select on empty canvas, multi-select on a card
    // (touch / mouse mode: the "pick several cards" button does the same)
    const second = e.shiftKey || e.ctrlKey || e.metaKey || (phase === "touch" && selectMode);
    const r = engine.pointerDown(e.clientX, e.clientY, performance.now(), second);
    const base = { x: e.clientX, y: e.clientY, t: performance.now(), second };
    downRef.current =
      r && r.type === "card"
        ? { ...base, card: r.card, wasActive: r.wasActive }
        : { ...base, card: null, wasActive: false };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    force();
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" && touchPts.current.has(e.pointerId)) {
      touchPts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pr = pinchRef.current;
      if (pr && touchPts.current.size >= 2) {
        const [a, b] = [...touchPts.current.values()];
        const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        engine.zoomAt(pr.cx, pr.cy, d / pr.d); // zoom around where the fingers were …
        engine.panBy(cx - pr.cx, cy - pr.cy); // … and follow them as they move
        pr.d = d;
        pr.cx = cx;
        pr.cy = cy;
        force();
        return;
      }
    }
    if (!downRef.current) return;
    engine.pointerMove(e.clientX, e.clientY, performance.now());
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") {
      lastTouchUp.current = performance.now();
      touchPts.current.delete(e.pointerId);
      if (pinchRef.current) {
        // a pinch is over (or one of its two fingers lifted): nothing is selected, tapped or moved by it
        if (touchPts.current.size < 2) pinchRef.current = null;
        downRef.current = null;
        force();
        return;
      }
    }
    const d = downRef.current;
    downRef.current = null;
    engine.pointerUp();
    if (d) {
      const click = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6 && performance.now() - d.t < 600;
      if (click) {
        if (!d.card) {
          engine.clearAllSelection(); // plain click on empty canvas
          // a double tap on empty canvas makes a card (a phone has no double-click)
          if (e.pointerType === "touch") {
            const now = performance.now();
            const lt = lastTap.current;
            if (lt && now - lt.t < 380 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 32) {
              engine.addCard(e.clientX, e.clientY);
              lastTap.current = null;
            } else lastTap.current = { t: now, x: e.clientX, y: e.clientY };
          }
        } else if (d.second) engine.toggleMulti(d.card);
        else engine.clickCard(d.card, d.wasActive);
      }
    }
    force();
  };
  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // (a double tap on a touch screen was handled by the taps themselves)
    if (performance.now() - lastTouchUp.current < 700) return;
    const el = e.target as HTMLElement;
    // (a double-click on a card's text selects a word, as in any text box: that stays)
    if (el.closest("[data-ui]") || el.closest("textarea") || engine.confirm) return;
    // Hit-test in the engine: after a press on a card the pointer is captured by the board, so the browser
    // reports the board (not the card) as the target of this event.
    const w = engine.worldOf(e.clientX, e.clientY);
    // a double-click on a card is the mouse's "double selection": the buttons around it show up. (Only empty canvas makes a card.)
    const onCard = engine.hitTest(w.x, w.y, { margin: 4 });
    if (onCard) {
      engine.showControls(onCard.card);
      force();
      return;
    }
    engine.addCard(e.clientX, e.clientY);
    force();
  };
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    engine.wheel(e.clientX, e.clientY, e.deltaY);
    force();
  };

  /* render --------------------------------------------------------------- */
  const v = engine.view;
  const order = engine.order();
  const stats = engine.stats();
  const bubbles = engine.cardBubbles();
  const pile = engine.pileRect();
  const bubbleHot = (b: { kind: string; color?: string }) =>
    engine.tracks.some((t) => {
      const h = engine.bubbleAt(t.cur.x, t.cur.y);
      return !!h && h.kind === b.kind && h.color === b.color;
    });
  const nf = engine.nameField();
  // the round buttons around cards are see-through with a thin solid line; the group-name field has a dashed one
  const ink = engine.dark ? COLORS.card : COLORS.umber;
  const ring = (hot: boolean): React.CSSProperties => ({
    background: hot ? (engine.dark ? "rgba(227,209,165,0.14)" : "rgba(227,209,165,0.4)") : "transparent",
    color: hot ? (engine.dark ? COLORS.gold : COLORS.ink) : ink,
    borderStyle: "solid",
    borderWidth: 1.5,
    borderColor: hot ? (engine.dark ? COLORS.gold : "#b8892b") : ink,
  });

  return (
    <div
      className="fixed inset-0 touch-none select-none overflow-hidden"
      style={{
        // dark mode: only the white background turns into the colour of the text; cards keep their colours
        background: engine.dark ? "#171719" : "#ffffff",
        transition: "background .45s ease",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      onWheel={onWheel}
    >
      {/* world */}
      <div
        className="absolute left-0 top-0"
        style={{
          transform: `translate(${v.panX}px, ${v.panY}px) scale(${v.zoom})`,
          transformOrigin: "0 0",
        }}
      >
        {order.map((c, i) => (
          <CardView
            key={c.id}
            card={c}
            place={engine.place(c)}
            z={i + 1}
            active={engine.activeId === c.id}
            selected={!!c.groupId && c.stack === 0 && engine.selectedGroup === c.groupId}
            picked={engine.multi.has(c.id) && (!c.groupId || c.stack === 0)}
            typing={engine.typing}
            sel={c.id === engine.activeId ? engine.selRange() : null}
            marked={engine.marqueeHits.has(c.id) && (!c.groupId || c.stack === 0)}
            caret={engine.caretOf(c.id)}
            onLayout={onLayout}
            onLine={onLine}
            onSelect={(id, a, b) => { engine.setNativeSelection(id, a, b); force(); }}
            onSelectEnd={(id, a, b) => { engine.nativeSelectEnd(id, a, b); force(); }}
            onFit={onFit}
            autoFocus={!coarse}
            relating={engine.relateRole(c.id)}
            groupName={c.stack === 0 && c.groupId && engine.selectedGroup !== c.groupId && !engine.isStashed(c) ? engine.groupName(c.groupId) : ""}
            count={c.stack === 0 && c.groupId ? engine.membersOf(c.groupId).length : 1}
            onText={(id, t, caret) => { engine.setText(id, t, caret); force(); }}
          />
        ))}
      </div>

      {/* chrome: top-left */}
      <div className="pointer-events-none fixed left-5 top-5 z-30 flex items-center gap-3">
        <div className="relative h-8 w-8">
          <span className="absolute left-0 top-1 h-6 w-4 rounded-[6px] bg-sand" />
          <span className={`absolute left-[11px] top-0 h-6 w-4 rounded-[6px] ${engine.dark ? "bg-card" : "bg-umber"}`} />
        </div>
        <div>
          <div className={`text-[15px] font-semibold leading-none tracking-tight ${engine.dark ? "text-card" : "text-ink"}`}>Airboard</div>
          <div className={`mt-1 text-[11px] leading-none ${engine.dark ? "text-sand" : "text-clay"}`}>
            Foreground {stats.fg} · Background {stats.bg}
          </div>
        </div>
      </div>

      {/* chrome: top-right — one circular button; everything the top bar used to hold is in its drop-down */}
      <ControlMenu
        engine={engine}
        phase={phase}
        diag={diag}
        onDiag={() => { engine.diag.on = !engine.diag.on; setDiag(engine.diag.on); }}
        onGuide={() => setGuide((g) => !g)}
        onMainMenu={() => setPhase("intro")}
        onChange={force}
      />
      {phase === "touch" && <TouchTools engine={engine} selectMode={selectMode} onSelectMode={() => setSelectMode((m) => !m)} onChange={force} />}

      <Guide
        open={guide}
        onClose={() => setGuide(false)}
        mainHand={mainHand}
        onMainHand={(h) => { engine.setMainHand(h); setMainHand(h); force(); }}
        onClear={() => { engine.clearAll(); force(); }}
      />

      {/* toasts: while the multi-selection's button bar is at the top centre, the toasts move under it instead of onto it */}
      <div
        className={
          engine.kbOpen
            ? "pointer-events-none fixed right-5 top-20 z-[55] flex flex-col items-end gap-2"
            : "pointer-events-none fixed left-1/2 top-[70px] z-[55] flex -translate-x-1/2 flex-col items-center gap-2"
        }
        style={{ top: !engine.kbOpen && engine.multi.size > 0 && !engine.typing ? 124 : undefined }}
      >
        {engine.toasts.map((t) => (
          <div key={t.id} className="rise rounded-full bg-umber px-4 py-2 text-[12.5px] font-medium text-card shadow-lg">
            {t.text}
          </div>
        ))}
      </div>

      {/* bottom-right legend */}
      <div className={`pointer-events-none fixed bottom-5 right-5 z-30 flex flex-col items-end gap-1.5 text-[11px] max-sm:hidden ${engine.dark ? "text-sand" : "text-clay"}`}
        style={{ display: engine.kbOpen ? "none" : undefined }}>
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-2.5 rounded-[3px] bg-card" style={{ boxShadow: "0 0 0 1px #a99a86" }} /> foreground · full size
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-1.5 rounded-[2px] bg-card opacity-80" style={{ boxShadow: "0 0 0 1px #a99a86" }} /> background · ½ size · 80%
        </div>
      </div>

      {/* the group's name: ABOVE the group (as wide as it, 96–150 px). Typed with the device keyboard; it is empty until you give the group a name */}
      {nf && engine.selectedGroup && (
        <input
          ref={nameRef}
          data-ui
          aria-label="Group name"
          dir="auto"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          placeholder="Name this group"
          value={engine.groupNames[engine.selectedGroup] ?? ""}
          onChange={(e) => { engine.setGroupName(engine.selectedGroup as string, e.target.value); force(); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
            e.stopPropagation();
            // (Escape is the one key the board still wants: it deselects the group)
            if (e.key === "Escape") { engine.clearAllSelection(); force(); }
          }}
          className="fixed z-[34] rounded-full border-dashed px-3 text-center text-[12px] font-semibold outline-none focus:border-solid"
          style={{
            left: nf.x,
            top: nf.y,
            width: nf.w,
            height: nf.h,
            background: "transparent",
            color: ink,
            borderColor: ink,
            borderWidth: 1.5,
          }}
        />
      )}
      {/* The round buttons are ONE line, next to each other, sized to fit inside the width of what they belong to, with the icons
          scaled to match: right under the card (once it has been selected twice) and right under the group (selected once), and at the
          TOP-CENTRE of the screen for a multi-selection (second-hand pinches, a frame, shift-clicks) — whatever is selected.
            card:  bin · colours (a drop) · up (to the background) · down (to the foreground)
            group: take the top card out · up · down
            several cards: bin · colours · up · down · make a group — each acts on every selected card together
          While the delete question is open the first two are ✓ and ✕; the small colour circles are a second line under the buttons.
          Nothing here moves or animates, and there are no words. */}
      {bubbles.map((b) => {
        const hot = bubbleHot(b);
        if (b.kind === "swatch") {
          return (
            <button
              key={b.color}
              data-ui
              aria-label={`Colour ${b.color}`}
              onClick={() => { engine.pressBubble(b); force(); }}
              onMouseDown={(e) => e.preventDefault()}
              className="fixed z-[34] rounded-full"
              style={{
                left: b.x - b.r,
                top: b.y - b.r,
                width: b.r * 2,
                height: b.r * 2,
                background: b.color,
                boxShadow: `inset 0 0 0 1px rgba(71,68,64,0.35), 0 0 0 ${engine.selectionColor() === b.color ? 3 : 2}px ${hot ? COLORS.gold : engine.dark ? "#171719" : "#ffffff"}`,
              }}
            />
          );
        }
        const label =
          b.kind === "trash" ? "Delete this card"
          : b.kind === "color" ? "Change this card's colour"
          : b.kind === "yes" ? "Confirm delete"
          : b.kind === "up" ? "Send to the background"
          : b.kind === "down" ? "Bring to the foreground"
          : b.kind === "group" ? "Make a group of the selected cards"
          : b.kind === "out" ? "Take the top card out of the group"
          : "Cancel";
        // the icon grows and shrinks with its button (24 px in a 46 px button)
        const ic = (k: number) => Math.max(12, Math.round(b.r * 1.04 * k));
        const sw = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;
        return (
          <button
            key={b.kind}
            data-ui
            aria-label={label}
            title={label}
            disabled={b.off}
            onClick={() => { engine.pressBubble(b); force(); }}
            onMouseDown={(e) => e.preventDefault()}
            className="fixed z-[34] flex items-center justify-center rounded-full"
            style={{
              left: b.x - b.r,
              top: b.y - b.r,
              width: b.r * 2,
              height: b.r * 2,
              opacity: b.off ? 0.32 : 1,
              ...ring((hot && !b.off) || (b.kind === "color" && engine.paletteOpen)),
            }}
          >
            {b.kind === "trash" && (
              <svg width={ic(1)} height={ic(1)} viewBox="0 0 24 24" {...sw} strokeWidth="1.8" aria-hidden>
                <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6" />
              </svg>
            )}
            {b.kind === "color" && (
              /* a drop */
              <svg width={ic(1)} height={ic(1)} viewBox="0 0 24 24" {...sw} strokeWidth="1.8" aria-hidden>
                <path d="M12 3.2c3.5 4.3 5.8 7.4 5.8 10.4a5.8 5.8 0 0 1-11.6 0c0-3 2.3-6.1 5.8-10.4z" />
              </svg>
            )}
            {b.kind === "yes" && (
              <svg width={ic(1.1)} height={ic(1.1)} viewBox="0 0 24 24" {...sw} strokeWidth="2.2" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            )}
            {b.kind === "no" && (
              <svg width={ic(0.92)} height={ic(0.92)} viewBox="0 0 24 24" {...sw} strokeWidth="2.2" aria-hidden>
                <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
              </svg>
            )}
            {b.kind === "up" && (
              <svg width={ic(1)} height={ic(1)} viewBox="0 0 24 24" {...sw} strokeWidth="2" aria-hidden>
                <path d="M12 19V5M6 11l6-6 6 6" />
              </svg>
            )}
            {b.kind === "down" && (
              <svg width={ic(1)} height={ic(1)} viewBox="0 0 24 24" {...sw} strokeWidth="2" aria-hidden>
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
            )}
            {b.kind === "group" && (
              /* two upright cards, one stacked on the other */
              <svg width={ic(1.1)} height={ic(1.1)} viewBox="0 0 24 24" {...sw} strokeWidth="1.8" aria-hidden>
                <defs>
                  <mask id="group-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                    <rect width="24" height="24" fill="white" />
                    <rect x="2.6" y="7.6" width="12.8" height="15.8" rx="3.4" fill="black" />
                  </mask>
                </defs>
                <g mask="url(#group-mask)">
                  <rect x="8.5" y="2.5" width="11" height="13" rx="2.2" />
                </g>
                <rect x="4" y="9" width="11" height="12.5" rx="2.2" />
              </svg>
            )}
            {b.kind === "out" && (
              /* a card sliding diagonally out of a deck */
              <svg width={ic(1.1)} height={ic(1.1)} viewBox="0 0 24 24" {...sw} strokeWidth="1.8" aria-hidden>
                <defs>
                  <mask id="card-out-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                    <rect width="24" height="24" fill="white" />
                    <rect x="2.6" y="8.6" width="12.8" height="14.8" rx="3.4" fill="black" />
                  </mask>
                </defs>
                <g mask="url(#card-out-mask)">
                  <rect x="9.5" y="3" width="10" height="13.5" rx="2" transform="rotate(24 14.5 9.75)" />
                </g>
                <rect x="4" y="10" width="10" height="12" rx="2" />
              </svg>
            )}
          </button>
        );
      })}

      {/* every card put away (covered face): the tiny pile on the left. Click it (or fist / pinch it) to bring them back */}
      {pile && (
        <button
          data-ui
          aria-label="Bring the cards back"
          onClick={() => { engine.restoreAll(); force(); }}
          className="fixed z-[34] rounded-2xl transition hover:bg-black/5"
          style={{ left: pile.x, top: pile.y, width: pile.w, height: pile.h }}
        >
          <span className="kbd absolute left-1/2 top-full mt-1 -translate-x-1/2">
            {pile.count} {pile.count === 1 ? "card" : "cards"}
          </span>
        </button>
      )}
      <GroupBar engine={engine} onChange={force} />
      <DiagPanel engine={engine} />
      <SelectionBar engine={engine} onChange={force} />
      <VirtualKeyboard engine={engine} onChange={force} />
      <VoiceHud engine={engine} onChange={force} />
      <TextMenu engine={engine} onChange={force} />
      {/* the camera feed is only used for tracking and is never displayed */}
      <video
        ref={videoRef}
        className="pointer-events-none fixed left-0 top-0 h-px w-px opacity-0"
        playsInline
        muted
      />
      <HandOverlay engine={engine} />

      {(phase === "intro" || phase === "loading") && (
        <StartScreen
          loading={phase === "loading"}
          status={status}
          error={error}
          onStart={startCamera}
          onGuide={() => setGuide(true)}
          onSkip={() => {
            engine.voiceCtl?.preload(["en", "fa"]);
            trackerRef.current?.stop();
            trackerRef.current = null;
            setPhase("mouse");
          }}
          onTouch={() => {
            engine.voiceCtl?.preload(["en", "fa"]);
            initAudio();
            trackerRef.current?.stop();
            trackerRef.current = null;
            setPhase("touch");
          }}
        />
      )}
    </div>
  );
}

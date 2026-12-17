interface Props {
  loading: boolean;
  status: string;
  error: string | null;
  onStart: () => void;
  onSkip: () => void;
  onGuide: () => void;
  /** the touch / mouse mode: everything with taps, drags, two fingers and on-screen buttons (a phone or tablet browser, or just a mouse) */
  onTouch: () => void;
}

/** The main menu: a name, two ways in, and the guide. */
export default function StartScreen({ loading, status, error, onStart, onSkip, onGuide, onTouch }: Props) {
  // on a phone or tablet the touch mode is the way in, so it is the filled button there
  const phone = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
  return (
    <div data-ui className="fixed inset-0 z-[60] flex overflow-y-auto bg-white/80 p-4 backdrop-blur-md sm:p-6">
      <div
        className="rise m-auto flex w-full max-w-[360px] flex-col items-center p-7 text-center sm:p-9"
        style={{
          borderRadius: 30,
          background: "#d8d5cc",
          boxShadow: "0 2px 4px rgba(71,68,64,0.18), 0 40px 80px -30px rgba(71,68,64,0.55)",
        }}
      >
        <div className="relative mb-4 h-10 w-10">
          <span className="absolute left-0 top-1 h-8 w-5 rounded-[7px] bg-sand" />
          <span className="absolute left-3.5 top-0 h-8 w-5 rounded-[7px] bg-umber" />
        </div>
        <div className="text-[26px] font-semibold tracking-tight text-ink">Airboard</div>
        <div className="mt-1 text-[13px] text-umber">Think with your hands.</div>

        {error && (
          <div className="mt-5 w-full rounded-2xl bg-umber px-4 py-3 text-left text-[12.5px] leading-[1.45] text-card">{error}</div>
        )}

        <button
          onClick={onStart}
          disabled={loading}
          className={`mt-7 flex h-12 w-full items-center justify-center gap-2.5 rounded-full px-6 text-[14px] font-semibold transition disabled:opacity-80 ${phone ? "border border-sand text-umber hover:bg-white/50" : "bg-umber text-card hover:bg-ink"}`}
        >
          {loading ? (
            <>
              <span className="spinner" />
              {status || "Starting…"}
            </>
          ) : (
            "Start with camera"
          )}
        </button>
        <button
          onClick={onTouch}
          disabled={loading}
          className={`mt-3 flex h-12 w-full items-center justify-center gap-2.5 rounded-full px-6 text-[14px] font-semibold transition disabled:opacity-50 ${phone ? "bg-umber text-card hover:bg-ink" : "border border-sand text-umber hover:bg-white/50"}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.2a5 5 0 0 1-4-2L4.5 15.5a1.6 1.6 0 0 1 2.5-2L9 15.5" />
          </svg>
          Touch &amp; mouse
        </button>
        <div className="mt-1.5 text-[11.5px] leading-snug text-umber">Phone, tablet or mouse · every function on the screen</div>
        <div className="mt-3 flex w-full gap-3">
          <button
            onClick={onSkip}
            disabled={loading}
            className="h-11 flex-1 rounded-full border border-sand text-[13px] font-medium text-umber transition hover:bg-white/50 disabled:opacity-50"
          >
            Mouse only
          </button>
          <button
            onClick={onGuide}
            className="h-11 flex-1 rounded-full border border-sand text-[13px] font-medium text-umber transition hover:bg-white/50"
          >
            Guide
          </button>
        </div>
      </div>
    </div>
  );
}

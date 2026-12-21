import type { CyclePhase, FlowIntensity, MoodOption } from "@/types/domain";

const moods: Record<MoodOption, string> = {
  happy: "😊", calm: "😌", energetic: "🤩", emotional: "🥹", anxious: "😟",
  irritable: "😤", sad: "😢", low: "😔", custom: "💭",
};

export function MoodArt({ mood }: { mood: MoodOption }) {
  return <span aria-hidden="true" className="luvia-art-disc text-3xl">{moods[mood]}</span>;
}

export function SymptomArt({ code, category }: { code: string; category: string }) {
  const key = code.toLowerCase();
  const symbol = /headache|migraine/.test(key) ? "🤕"
    : /cramp|abdomen|bloat|digest|nausea/.test(key) ? "🌿"
    : /fatigue|sleep|insomnia/.test(key) ? "😴"
    : /acne|skin/.test(key) ? "🫧"
    : /breast|back|joint|pain/.test(key) ? "💗"
    : /crav|appetite/.test(key) ? "🍓"
    : /mood|anxiety|emotion/.test(key) ? "🌦️"
    : /dizz/.test(key) ? "💫"
    : category === "pain" ? "💗" : "🌸";
  return <span aria-hidden="true" className="luvia-art-disc text-2xl">{symbol}</span>;
}

export function FlowArt({ flow }: { flow: FlowIntensity }) {
  const count = { light: 1, medium: 2, heavy: 3, very_heavy: 4 }[flow];
  return (
    <svg aria-hidden="true" viewBox="0 0 60 48" className="h-12 w-14">
      {Array.from({ length: count }, (_, i) => {
        const x = count === 1 ? 30 : count === 2 ? 20 + i * 20 : 12 + (i % 3) * 18;
        const y = i === 3 ? 29 : 13 + (i % 2) * 7;
        return <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M0 -11 C-3 -4 -8 0 -8 6 A8 8 0 0 0 8 6 C8 0 3 -4 0 -11Z" fill="#d83d69" />
          <path d="M-4 1 Q-6 7 -2 9" fill="none" stroke="#ffc4c4" strokeWidth="2" strokeLinecap="round" />
        </g>;
      })}
    </svg>
  );
}

const phases: Record<CyclePhase, { title: string; detail: string; symbol: string; color: string }> = {
  menstrual: { title: "Menstrual phase", detail: "Make space for comfort and rest whenever you need it.", symbol: "💧", color: "#ffd5df" },
  follicular: { title: "Follicular phase", detail: "Notice your own rhythm, without pressure to feel a particular way.", symbol: "🌷", color: "#f6d8ed" },
  ovulation_estimate: { title: "Ovulation estimate", detail: "This is an approximation, not a confirmation of ovulation or fertility.", symbol: "🌻", color: "#ffedc9" },
  luteal: { title: "Luteal phase", detail: "Take a moment to check in with yourself and your needs.", symbol: "🌙", color: "#e9dffb" },
  unknown: { title: "Every rhythm is different", detail: "As you record your cycle, Luvia can learn more about your personal pattern.", symbol: "🌱", color: "#e1efe5" },
};

export function PhaseArt({ phase, isEstimate }: { phase: CyclePhase; isEstimate: boolean }) {
  const p = phases[phase];
  return (
    <div className="flex items-center gap-4 rounded-2xl p-4" style={{ backgroundColor: p.color }}>
      <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/70 text-4xl">{p.symbol}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-muted">{phase === "unknown" ? "Your rhythm" : isEstimate ? "Estimated phase" : "Current phase"}</p>
        <h3 className="font-serif text-xl text-ink">{p.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink">{p.detail}</p>
      </div>
    </div>
  );
}

export function HydrationArt({ amount }: { amount: number | null }) {
  const visualMax = 3000;
  const valid = amount !== null && Number.isFinite(amount) && amount >= 0;
  const fraction = valid ? Math.min(1, amount / visualMax) : 0;
  const y = 100 - 78 * fraction;
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-[#edf6ff] p-3">
      <svg viewBox="0 0 96 112" className="h-24 w-20 shrink-0" aria-hidden="true">
        <defs><clipPath id="luvia-water-drop"><path d="M48 7 C36 27 10 51 10 72 A38 38 0 0 0 86 72 C86 51 60 27 48 7Z" /></clipPath></defs>
        <path d="M48 7 C36 27 10 51 10 72 A38 38 0 0 0 86 72 C86 51 60 27 48 7Z" fill="#dbeafa" stroke="#a8cce8" strokeWidth="2" />
        <g clipPath="url(#luvia-water-drop)">
          {fraction > 0 ? <path className="luvia-water-fill" d={`M0 ${y} Q24 ${y - 8} 48 ${y} T96 ${y} V112 H0Z`} fill="#378bc5" /> : null}
        </g>
        <path d="M32 40 Q18 57 21 71" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" opacity=".8" />
      </svg>
      <div>
        <p className="text-xs font-semibold text-[#245b83]">Water logged</p>
        <p className="font-serif text-2xl tabular-nums text-ink">{valid ? amount.toLocaleString("en-IN") + " ml" : "Not logged"}</p>
        <p className="text-xs text-ink-muted">Visual scale only · not a recommended daily goal.</p>
      </div>
    </div>
  );
}

export function CareArt({ category }: { category: string }) {
  const c = category.toLowerCase();
  const symbol = /water|hydrat/.test(c) ? "💧" : /nutri|food/.test(c) ? "🥑" : /sleep|rest/.test(c) ? "🌙" : /emotion|mental|mood/.test(c) ? "💗" : /cycle|period|menstr/.test(c) ? "🌷" : "🌿";
  return <span aria-hidden="true" className="luvia-art-disc text-3xl shrink-0">{symbol}</span>;
}

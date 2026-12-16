import { useState } from "react";

const M = "'JetBrains Mono', 'Courier New', monospace";
const KINDS = ["Too hot", "Humidity", "Water", "Lights", "Plants", "Broken", "Power"];
const btn: React.CSSProperties = { background: "transparent", border: "1px solid #334155", borderRadius: "4px", color: "#7dd3fc", fontFamily: M, fontSize: "12px", minHeight: "44px", minWidth: "44px", padding: "0 12px", cursor: "pointer" };

/**
 * A second problem, or the cause of the first (2026-12-16). One small box with a plus. Tap it, pick what it was, and a
 * "+ Lights: " line is added to the notes, ready to finish. It is ordinary text in the same entry, so saved entries, the
 * report and the archive notes are exactly what they were.
 */
export default function SecondProblem({ onPick }: { onPick: (line: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div data-second-problem style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "8px" }}>
      <button type="button" aria-label="Add a second problem" title="Add a second problem" aria-expanded={open} onClick={() => setOpen(o => !o)} style={{ ...btn, fontSize: "18px", padding: 0 }}>{open ? "✕" : "＋"}</button>
      {open && KINDS.map(k => <button type="button" key={k} onClick={() => { setOpen(false); onPick(`+ ${k}: `); }} style={btn}>{k}</button>)}
    </div>
  );
}

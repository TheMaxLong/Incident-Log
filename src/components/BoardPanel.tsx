import { useCallback, useEffect, useState } from "react";
import { hubOrigin } from "../lib/hubAddress";
import { getIncidents } from "../lib/store";
import { getPhotos } from "../lib/db";
import { boardOn, setBoardOn, fetchBoard, getBoardUnsent, retryBoard, WHAT, type BoardPost } from "../lib/boardLink";

const M = "'JetBrains Mono', 'Courier New', monospace";
const btn: React.CSSProperties = { background: "transparent", border: "1px solid #334155", borderRadius: "4px", color: "#7dd3fc", fontFamily: M, fontSize: "11px", minHeight: "44px", padding: "0 14px", cursor: "pointer", letterSpacing: "0.04em" };

/** What others put on the Board, ready to use in this report. `tick` changes after every LOG INCIDENT. */
export default function BoardPanel({ busy, tick, onUse }: { busy: boolean; tick: number; onUse: (p: BoardPost) => void }) {
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState<BoardPost[] | null>(null);
  const [problem, setProblem] = useState("");
  const [waiting, setWaiting] = useState(() => getBoardUnsent().length);
  const [on, setOn] = useState(boardOn);

  const load = useCallback(async () => {
    const hub = hubOrigin();
    setWaiting(await retryBoard(hub, id => getIncidents().find(i => i.id === id), async i => (await getPhotos(i.photoIds.slice(0, 1)))[i.photoIds[0]]));
    try { setPosts(await fetchBoard(hub)); setProblem(""); }
    catch { setPosts(null); setProblem("Board not reached (Tailscale off?). The log works as always."); }
  }, []);

  useEffect(() => {
    void load();
    const back = () => { if (document.visibilityState === "visible") void load(); };   // only on open and on coming back: no timer
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [load, tick]);

  return (
    <div data-board-panel style={{ background: "#0f1117", border: "1px solid #1e293b", borderRadius: "8px", padding: "14px 16px", marginBottom: "16px" }}>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} style={{ ...btn, width: "100%", textAlign: "left" }}>
        FROM THE BOARD {posts ? `(${posts.length})` : ""} {open ? "▲" : "▼"}
      </button>
      {(problem || waiting > 0) && (
        <div style={{ color: "#94a3b8", fontSize: "11px", lineHeight: 1.5, marginTop: "8px" }}>
          {problem}{problem && waiting > 0 ? " " : ""}{waiting > 0 ? `${waiting} ${waiting === 1 ? "entry" : "entries"} waiting to go to the Board.` : ""}
        </div>
      )}
      {open && (
        <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {posts?.length === 0 && <div style={{ color: "#64748b", fontSize: "11px" }}>Nothing new on the Board.</div>}
          {busy && !!posts?.length && <div style={{ color: "#f59e0b", fontSize: "11px" }}>Finish or clear the entry below first.</div>}
          {posts?.map(p => (
            <div key={p.id} style={{ borderTop: "1px solid #1e293b", paddingTop: "10px", display: "flex", gap: "12px", alignItems: "flex-start" }}>
              <div style={{ flex: 1, minWidth: 0, fontSize: "12px", lineHeight: 1.6, color: "#94a3b8", overflowWrap: "anywhere" }}>
                <div style={{ color: "#7dd3fc", fontWeight: 700 }}>{[p.room || p.campus, (WHAT[p.what] ?? WHAT.other)[0]].join(" · ")}{p.photo ? " 📷" : ""}</div>
                <div style={{ whiteSpace: "pre-line" }}>{p.text}</div>
                <div style={{ color: "#64748b", fontSize: "10px" }}>{p.by}, {new Date(p.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</div>
              </div>
              <button onClick={() => { setPosts(a => a?.filter(x => x.id !== p.id) ?? a); setOpen(false); onUse(p); }} disabled={busy} style={{ ...btn, opacity: busy ? 0.4 : 1 }}>USE</button>
            </div>
          ))}
          <button onClick={() => { setBoardOn(!on); setOn(!on); }} aria-pressed={on} style={{ ...btn, color: on ? "#4ade80" : "#64748b" }}>
            {on ? "MY ENTRIES ALSO GO TO THE BOARD (MANAGEMENT): ON" : "MY ENTRIES STAY HERE ONLY"}
          </button>
        </div>
      )}
    </div>
  );
}

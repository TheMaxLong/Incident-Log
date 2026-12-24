import type { Incident } from "../types";

/**
 * The HARK Board (2026-12-16).
 *
 * Log → Board: LOG INCIDENT also puts the entry on the Board, where only management sees it
 * until someone there shares it. The Board matches on the entry's id, so nothing is doubled;
 * an edited entry adds a "Changed" line to the same post. The first photo goes along.
 *
 * Board → Log: fetchBoard lists what others posted. Nothing is added by itself: USE fills the
 * form, and it is in the report only after LOG INCIDENT.
 *
 * Same rules as archiveNotes.ts: the hub address is only on this device, and an entry that
 * cannot be sent is remembered here and sent the next time the app can reach the hub. The log
 * itself never waits for the Board and never fails because of it.
 */

const UNSENT_KEY = "board_unsent_v1";
const USED_KEY = "board_used_v1";   // { boardPostId: incidentId }
const OFF_KEY = "board_link_off_v1";

export interface BoardPost {
  id: string; at: string; by: string; campus: string; room: string;
  what: string; text: string; photo?: string; also?: { what: string; text: string }[];
}

export interface BoardForm {
  date: string; time: string; building: "AB" | "EF" | "GH" | "Queens" | ""; room: string;
  category: string; otherText: string; desc: string;
}

export const WHAT: Record<string, [string, string]> = {   // Board picture → [its name, the log's category]
  hot: ["Too hot", "Environmental"], humid: ["Humidity", "Environmental"], water: ["Water", "Irrigation"], feed: ["Feed", "Irrigation"],
  lights: ["Lights", "Equipment Failure"], broken: ["Broken", "Equipment Failure"],
  plants: ["Plants", "Pest / IPM"], other: ["Other", "Other"],
};

const read = <T,>(key: string, fallback: T): T => {
  try { return (JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback) as T; }
  catch { return fallback; }
};
const write = (key: string, v: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full: the log still works */ }
};

export const boardOn = (): boolean => localStorage.getItem(OFF_KEY) !== "1";
export const setBoardOn = (on: boolean): void => {
  if (on) localStorage.removeItem(OFF_KEY); else localStorage.setItem(OFF_KEY, "1");
};

export const usedPosts = (): Record<string, string> => read(USED_KEY, {});
export const markUsed = (postId: string, incidentId: string): void => write(USED_KEY, { ...usedPosts(), [postId]: incidentId });
export const getBoardUnsent = (): string[] => read(UNSENT_KEY, []);

const two = (n: number) => String(n).padStart(2, "0");

/** A Board post as the form would have it. What the form has no place for is kept in the words. */
export function toForm(p: BoardPost): BoardForm {
  const d = new Date(p.at);
  // Veg and clone rooms have other names here. AB has no clone room in this form, so there the words say it.
  const here = p.room === "AB Veg" ? "AB-V" : p.room.replace(/^(EF|GH) Veg ([12])$/, "$1-V$2").replace(/^(EF|GH) Clone$/, "$1-CLN");
  const m = /^(AB|EF|GH)(\d|-V[12]?|-CLN)$/.exec(here);
  const [name, category] = WHAT[p.what] ?? WHAT.other;
  const queens = !m && p.campus === "Queens";   // a Queens post fills the QUEENS button and its room
  const place = m || queens ? "" : p.room;
  return {
    date: `${two(d.getMonth() + 1)}/${two(d.getDate())}/${d.getFullYear()}`,
    time: `${two(d.getHours())}:${two(d.getMinutes())}`,
    building: (m?.[1] ?? (queens ? "Queens" : "")) as BoardForm["building"], room: m ? here : queens ? p.room : "",
    category, otherText: category === "Other" ? "From the Board" : "",
    desc: `${place ? place + ": " : ""}${p.text || name}${(p.also ?? []).map(a => `\n+ ${(WHAT[a.what] ?? WHAT.other)[0]}${a.text ? ": " + a.text : ""}`).join("")}\n(Posted on the Board by ${p.by})`,
  };
}

/** The Board answers on its own port of the same hub. */
const board = (hub: string): string => `https://${new URL(hub).hostname}:8455`;

async function ask(hub: string, path: string, init?: RequestInit): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(`${board(hub)}${path}`, { ...init, signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `The Board answered ${res.status}`);
    return data;
  } finally { clearTimeout(timer); }
}

export async function fetchBoard(hub: string): Promise<BoardPost[]> {
  if (!hub) throw new Error("Hub address not saved on this device");
  const used = usedPosts();
  return ((await ask(hub, "/board-api/for-log")).posts as BoardPost[]).filter(p => !used[p.id]);
}

export async function fetchBoardPhoto(hub: string, p: BoardPost): Promise<File | null> {
  if (!p.photo || !/^\/board-photos\/[0-9a-f]{8}\.jpg$/.test(p.photo)) return null;
  const res = await fetch(`${board(hub)}${p.photo}`);
  if (!res.ok) throw new Error(`The photo answered ${res.status}`);
  return new File([await res.blob()], `board-${p.id}.jpg`, { type: "image/jpeg" });
}

/** Send one entry. Returns "sent", "waiting" (kept, sent later) or "off" (not for the Board). */
export async function sendToBoard(hub: string, i: Incident, photo?: string): Promise<"sent" | "waiting" | "off"> {
  if (!boardOn() || Object.values(usedPosts()).includes(i.id)) return "off";   // it came from the Board: already there
  write(UNSENT_KEY, [...getBoardUnsent().filter(x => x !== i.id), i.id]);      // remembered first, so nothing is lost
  if (!hub) return "waiting";
  try {
    await ask(hub, "/board-api/from-log", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: i.id, building: i.building, room: i.room, category: i.category, description: i.description, priority: i.priority || "", createdAt: i.createdAt, photos: i.photoIds.length, photo }),
    });
    write(UNSENT_KEY, getBoardUnsent().filter(x => x !== i.id));
    return "sent";
  } catch { return "waiting"; }
}

let retrying = false;
/** Everything still waiting, as it is now. Stops at the first one that will not go. */
export async function retryBoard(hub: string, find: (id: string) => Incident | undefined, photoOf: (i: Incident) => Promise<string | undefined>): Promise<number> {
  if (retrying || !hub || !boardOn()) return getBoardUnsent().length;
  retrying = true;
  try {
    for (const id of getBoardUnsent()) {
      const i = find(id);
      if (!i) { write(UNSENT_KEY, getBoardUnsent().filter(x => x !== id)); continue; }   // deleted here: nothing to send
      if (await sendToBoard(hub, i, await photoOf(i).catch(() => undefined)) === "waiting") break;
    }
  } finally { retrying = false; }
  return getBoardUnsent().length;
}

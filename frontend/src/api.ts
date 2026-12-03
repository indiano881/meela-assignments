// All calls to the backend live here, so pages never use fetch() directly.
// The types mirror the Rust structs in backend/src/main.rs (Intake, SaveIntake).
// In dev, Vite proxies /api to the Rust server on :3005 (see vite.config.ts).

/** GET /api/intakes/:id response. */
export type Intake = {
  id: string;
  step: number;
  completed: boolean;
  /** question_key -> value. Multi-choice values are JSON text. */
  answers: Record<string, string>;
};

/** PUT /api/intakes/:id body: the full current state of the form. */
export type SaveBody = {
  step: number;
  completed?: boolean;
  answers: Record<string, string>;
};

/** POST /api/intakes: start a new intake, return its id. */
export async function createIntake(): Promise<string> {
  const res = await fetch('/api/intakes', { method: 'POST' });
  if (!res.ok) throw new Error(`Create failed: ${res.status}`);
  const data: { id: string } = await res.json();
  return data.id;
}

/**
 * GET /api/intakes/:id.
 * An unknown id is a normal situation (mistyped code), not a crash,
 * so 404 returns null. Any other failure throws.
 */
export async function getIntake(id: string): Promise<Intake | null> {
  const res = await fetch(`/api/intakes/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Load failed: ${res.status}`);
  return res.json();
}

/**
 * PUT /api/intakes/:id. The backend replies 204 (no body).
 * keepalive lets the browser finish the request even if the tab is closing.
 */
export async function saveIntake(
  id: string,
  body: SaveBody,
  options: { keepalive?: boolean } = {},
): Promise<void> {
  const res = await fetch(`/api/intakes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: options.keepalive,
  });
  if (!res.ok) throw new Error(`Save failed: ${res.status}`);
}

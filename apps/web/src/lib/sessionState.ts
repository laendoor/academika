// sessionStorage survives a reload but this module does not: state saved by another page load is stale.
// Not crypto.randomUUID: it only exists in a secure context, and this id needs no strength.
const LOAD_ID = Math.random().toString(36).slice(2);

/** Keeps `value` for this tab and page load; `loadSessionState` decides how long it stays valid. */
export function saveSessionState(
	key: string,
	value: unknown,
	now = Date.now(),
): void {
	try {
		sessionStorage.setItem(
			key,
			JSON.stringify({ value, at: now, load: LOAD_ID }),
		);
	} catch {
		// Blocked storage: the next read starts clean, nothing else is lost.
	}
}

/** What `saveSessionState` kept less than `ttlMs` ago in this page load, or null. */
export function loadSessionState<T>(
	key: string,
	ttlMs: number,
	now = Date.now(),
): T | null {
	try {
		const raw = sessionStorage.getItem(key);
		const saved = raw && JSON.parse(raw);
		if (saved?.load === LOAD_ID && now - saved.at < ttlMs) return saved.value;
	} catch {
		// Blocked or corrupt storage: start clean.
	}
	return null;
}

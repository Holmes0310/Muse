import { museSessionSchema, museSessionV1Schema, parseMuseSessionStore } from "./schema";
import {
  createEmptyMuseSessionStore,
  type MuseSession,
  type MuseSessionStore,
} from "./types";

export const MUSE_SESSION_STORAGE_KEY = "muse:session:v1";
export const MUSE_SESSION_STORE_KEY = "muse:sessions:v2";

function validTimestamp(value: string): number {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function repairMuseSessionStore(store: MuseSessionStore): MuseSessionStore {
  const sessions = Object.fromEntries(
    Object.entries(store.sessions).filter(([id, session]) => id === session.id)
  );
  const availableIds = Object.keys(sessions);
  if (availableIds.length === 0) return createEmptyMuseSessionStore();

  const listedIds = [...new Set(store.sessionOrder)].filter((id) => Boolean(sessions[id]));
  const ordered = listedIds
    .concat(availableIds.filter((id) => !listedIds.includes(id)))
    .sort((a, b) => validTimestamp(sessions[b].updatedAt) - validTimestamp(sessions[a].updatedAt));

  const titles = Object.fromEntries(
    Object.entries(store.titles).filter(([id, title]) => Boolean(sessions[id]) && title.trim())
  );

  return {
    version: 2,
    activeSessionId: sessions[store.activeSessionId] ? store.activeSessionId : ordered[0],
    sessionOrder: ordered,
    sessions,
    titles,
  };
}

function migrateV1Session(input: unknown): MuseSessionStore | null {
  const parsed = museSessionV1Schema.safeParse(input);
  if (!parsed.success) return null;

  const session: MuseSession = { ...parsed.data, createdAt: parsed.data.updatedAt };
  return {
    version: 2,
    activeSessionId: session.id,
    sessionOrder: [session.id],
    sessions: { [session.id]: session },
    titles: {},
  };
}

function parseV2StoreWithValidSessions(input: unknown): MuseSessionStore | null {
  const parsed = parseMuseSessionStoreSafely(input);
  if (parsed) return parsed;
  if (!input || typeof input !== "object") return null;

  const candidate = input as Record<string, unknown>;
  if (candidate.version !== 2 || typeof candidate.sessions !== "object" || !candidate.sessions) {
    return null;
  }
  const sessions = Object.fromEntries(
    Object.entries(candidate.sessions).flatMap(([id, value]) => {
      const session = museSessionSchema.safeParse(value);
      return session.success && session.data.id === id ? [[id, session.data]] : [];
    })
  );
  if (Object.keys(sessions).length === 0) return null;

  const sessionOrder = Array.isArray(candidate.sessionOrder)
    ? candidate.sessionOrder.filter((id): id is string => typeof id === "string")
    : [];
  const rawTitles = candidate.titles && typeof candidate.titles === "object"
    ? candidate.titles as Record<string, unknown>
    : {};
  const titles = Object.fromEntries(
    Object.entries(rawTitles).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  );
  const activeSessionId = typeof candidate.activeSessionId === "string"
    ? candidate.activeSessionId
    : Object.keys(sessions)[0];

  return { version: 2, activeSessionId, sessionOrder, sessions, titles };
}

function parseMuseSessionStoreSafely(input: unknown): MuseSessionStore | null {
  try {
    return parseMuseSessionStore(input);
  } catch {
    return null;
  }
}

export function saveMuseSessionStore(store: MuseSessionStore): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(MUSE_SESSION_STORE_KEY, JSON.stringify(repairMuseSessionStore(store)));
    return true;
  } catch {
    return false;
  }
}

export function loadMuseSessionStore(): MuseSessionStore {
  if (typeof window === "undefined") return createEmptyMuseSessionStore();

  try {
    const rawV2 = window.localStorage.getItem(MUSE_SESSION_STORE_KEY);
    if (rawV2) {
      const parsed = parseV2StoreWithValidSessions(JSON.parse(rawV2));
      if (parsed) return repairMuseSessionStore(parsed);
    }
  } catch {
    // Fall through to v1 migration or a fresh store.
  }

  try {
    const rawV1 = window.localStorage.getItem(MUSE_SESSION_STORAGE_KEY);
    if (rawV1) {
      const migrated = migrateV1Session(JSON.parse(rawV1));
      if (migrated && saveMuseSessionStore(migrated)) {
        window.localStorage.removeItem(MUSE_SESSION_STORAGE_KEY);
        return migrated;
      }
    }
  } catch {
    // Fall through to a fresh store.
  }

  return createEmptyMuseSessionStore();
}

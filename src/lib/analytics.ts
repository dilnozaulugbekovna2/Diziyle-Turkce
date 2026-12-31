import {
  doc,
  increment,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import type { CefrLevel, ContentItem, SceneItem } from '../types';
import {
  db,
  FIRESTORE_REST_BASE,
  handleFirestoreError,
  OperationType,
} from './firebase';

export interface SiteStatsDoc {
  totalVisits: number;
  totalVideoViews: number;
  updatedAt?: Date | null;
}

export interface DailyStatDoc {
  date: string;
  visits: number;
  videoViews: number;
}

export interface SeriesStatDoc {
  seriesId: string;
  title: string;
  level: CefrLevel;
  views: number;
  completedCount: number;
}

export interface SceneStatDoc {
  sceneId: string;
  seriesId: string;
  title: string;
  level: CefrLevel;
  views: number;
  completedCount: number;
}

export interface AnalyticsSnapshot {
  site: SiteStatsDoc;
  daily: DailyStatDoc[];
  series: SeriesStatDoc[];
  scenes: SceneStatDoc[];
}

const SESSION_KEYS = {
  visitCounted: 'dt_stats_visit_counted_v1',
  viewedScenes: 'dt_stats_viewed_scenes_v1',
  completedScenes: 'dt_stats_completed_scenes_v1',
} as const;

const SAFE_ID_RE = /^[a-zA-Z0-9_-]+$/;
const DATE_KEY_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const VALID_LEVELS: ReadonlySet<CefrLevel> = new Set(['A1', 'A2', 'B1', 'B2', 'C1']);

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function safeId(raw: string, maxLen: number): string | null {
  const cleaned = raw.trim().slice(0, maxLen);
  if (!cleaned || !SAFE_ID_RE.test(cleaned)) return null;
  return cleaned;
}

function safeTitle(raw: string, maxLen: number): string {
  return raw.trim().slice(0, maxLen) || 'Untitled';
}

function safeLevel(level: CefrLevel): CefrLevel {
  return VALID_LEVELS.has(level) ? level : 'B1';
}

function readSessionSet(key: string): Set<string> {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeSessionSet(key: string, set: Set<string>): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage errors
  }
}

function toJsDate(val: unknown): Date | null {
  if (!val || typeof val !== 'object') return null;
  const maybe = val as { toDate?: () => Date };
  if (typeof maybe.toDate === 'function') {
    const d = maybe.toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Increments global + daily visit count once per browser session.
 */
export async function trackSiteVisit(): Promise<void> {
  try {
    if (sessionStorage.getItem(SESSION_KEYS.visitCounted) === '1') return;
    sessionStorage.setItem(SESSION_KEYS.visitCounted, '1');
  } catch {
    // Continue even if sessionStorage is restricted
  }

  const dateKey = getTodayDateKey();
  if (!DATE_KEY_RE.test(dateKey)) return;

  const siteRef = doc(db, 'stats', 'site');
  const dailyRef = doc(db, 'dailyStats', dateKey);

  try {
    await runTransaction(db, async (tx) => {
      const siteSnap = await tx.get(siteRef);
      const dailySnap = await tx.get(dailyRef);

      if (!siteSnap.exists()) {
        tx.set(siteRef, {
          totalVisits: 1,
          totalVideoViews: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(siteRef, {
          totalVisits: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      if (!dailySnap.exists()) {
        tx.set(dailyRef, {
          date: dateKey,
          visits: 1,
          videoViews: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(dailyRef, {
          visits: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    try {
      sessionStorage.removeItem(SESSION_KEYS.visitCounted);
    } catch {
      // ignore
    }
    handleFirestoreError(error, OperationType.WRITE, 'stats/site');
  }
}

/**
 * Increments view counters for global site, daily stats, series, and scene (once per scene per session).
 */
export async function trackSceneView(content: ContentItem, scene: SceneItem): Promise<void> {
  const seriesId = safeId(content.id, 80);
  const sceneId = safeId(scene.id, 100);
  const dateKey = getTodayDateKey();
  if (!seriesId || !sceneId || !DATE_KEY_RE.test(dateKey)) return;

  const viewedSet = readSessionSet(SESSION_KEYS.viewedScenes);
  if (viewedSet.has(sceneId)) return;
  viewedSet.add(sceneId);
  writeSessionSet(SESSION_KEYS.viewedScenes, viewedSet);

  const siteRef = doc(db, 'stats', 'site');
  const dailyRef = doc(db, 'dailyStats', dateKey);
  const seriesRef = doc(db, 'seriesStats', seriesId);
  const sceneRef = doc(db, 'sceneStats', sceneId);

  try {
    await runTransaction(db, async (tx) => {
      const [siteSnap, dailySnap, seriesSnap, sceneSnap] = await Promise.all([
        tx.get(siteRef),
        tx.get(dailyRef),
        tx.get(seriesRef),
        tx.get(sceneRef),
      ]);

      if (!siteSnap.exists()) {
        tx.set(siteRef, {
          totalVisits: 0,
          totalVideoViews: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(siteRef, {
          totalVideoViews: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      if (!dailySnap.exists()) {
        tx.set(dailyRef, {
          date: dateKey,
          visits: 0,
          videoViews: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(dailyRef, {
          videoViews: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      if (!seriesSnap.exists()) {
        tx.set(seriesRef, {
          seriesId,
          title: safeTitle(content.title, 120),
          level: safeLevel(content.level),
          views: 1,
          completedCount: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(seriesRef, {
          views: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      if (!sceneSnap.exists()) {
        tx.set(sceneRef, {
          sceneId,
          seriesId,
          title: safeTitle(scene.title, 160),
          level: safeLevel(scene.level),
          views: 1,
          completedCount: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(sceneRef, {
          views: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    viewedSet.delete(sceneId);
    writeSessionSet(SESSION_KEYS.viewedScenes, viewedSet);
    handleFirestoreError(error, OperationType.WRITE, `sceneStats/${sceneId}`);
  }
}

/**
 * Increments completedCount for a series and scene once per session when finished.
 */
export async function trackSceneCompleted(content: ContentItem, scene: SceneItem): Promise<void> {
  const seriesId = safeId(content.id, 80);
  const sceneId = safeId(scene.id, 100);
  if (!seriesId || !sceneId) return;

  const doneSet = readSessionSet(SESSION_KEYS.completedScenes);
  if (doneSet.has(sceneId)) return;
  doneSet.add(sceneId);
  writeSessionSet(SESSION_KEYS.completedScenes, doneSet);

  const seriesRef = doc(db, 'seriesStats', seriesId);
  const sceneRef = doc(db, 'sceneStats', sceneId);

  try {
    await runTransaction(db, async (tx) => {
      const [seriesSnap, sceneSnap] = await Promise.all([tx.get(seriesRef), tx.get(sceneRef)]);

      if (!seriesSnap.exists()) {
        tx.set(seriesRef, {
          seriesId,
          title: safeTitle(content.title, 120),
          level: safeLevel(content.level),
          views: 0,
          completedCount: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(seriesRef, {
          completedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      if (!sceneSnap.exists()) {
        tx.set(sceneRef, {
          sceneId,
          seriesId,
          title: safeTitle(scene.title, 160),
          level: safeLevel(scene.level),
          views: 0,
          completedCount: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(sceneRef, {
          completedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    doneSet.delete(sceneId);
    writeSessionSet(SESSION_KEYS.completedScenes, doneSet);
    handleFirestoreError(error, OperationType.WRITE, `seriesStats/${seriesId}`);
  }
}

interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
}

interface FirestoreRestDoc {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

function getDocIdFromName(name: string | undefined): string {
  if (!name) return '';
  const idx = name.lastIndexOf('/');
  return idx >= 0 ? name.slice(idx + 1) : name;
}

function readRestString(
  fields: Record<string, FirestoreRestValue> | undefined,
  key: string,
  fallback = '',
): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' ? val : fallback;
}

function readRestInt(
  fields: Record<string, FirestoreRestValue> | undefined,
  key: string,
): number {
  const raw = fields?.[key];
  if (!raw) return 0;
  if (typeof raw.integerValue === 'string') {
    const n = Number(raw.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof raw.doubleValue === 'number' && Number.isFinite(raw.doubleValue)) {
    return raw.doubleValue;
  }
  return 0;
}

function readRestDate(
  fields: Record<string, FirestoreRestValue> | undefined,
  key: string,
): Date | null {
  const val = fields?.[key]?.timestampValue;
  if (typeof val !== 'string') return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function fetchRestDoc(path: string): Promise<FirestoreRestDoc | null> {
  const res = await fetch(`${FIRESTORE_REST_BASE}/${path}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Firestore GET ${path} failed (${res.status})`);
  }
  return (await res.json()) as FirestoreRestDoc;
}

async function runRestQuery(
  collectionPath: string,
  structuredQuery: Record<string, unknown>,
): Promise<FirestoreRestDoc[]> {
  const res = await fetch(`${FIRESTORE_REST_BASE}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Firestore LIST ${collectionPath} failed (${res.status})`);
  }
  const rows = (await res.json()) as Array<{ document?: FirestoreRestDoc }>;
  return rows.map((r) => r.document).filter((d): d is FirestoreRestDoc => Boolean(d));
}

/**
 * Fetches aggregate site visits, daily history, series views, and top scene views.
 * Uses Firestore v1 REST API to avoid WebChannel Listen/channel timeouts in restricted networks/iframes.
 */
export async function fetchAnalyticsSnapshot(): Promise<AnalyticsSnapshot> {
  const sitePath = 'stats/site';
  const dailyPath = 'dailyStats';
  const seriesPath = 'seriesStats';
  const scenesPath = 'sceneStats';

  const readSite = async () => {
    try {
      return await fetchRestDoc(sitePath);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, sitePath);
    }
  };

  const readDaily = async () => {
    try {
      return await runRestQuery(dailyPath, {
        from: [{ collectionId: dailyPath }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'date' },
            op: 'GREATER_THAN_OR_EQUAL',
            value: { stringValue: '2020-01-01' },
          },
        },
        orderBy: [{ field: { fieldPath: 'date' }, direction: 'DESCENDING' }],
        limit: 30,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, dailyPath);
    }
  };

  const readSeries = async () => {
    try {
      return await runRestQuery(seriesPath, {
        from: [{ collectionId: seriesPath }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'views' },
            op: 'GREATER_THAN_OR_EQUAL',
            value: { integerValue: '0' },
          },
        },
        orderBy: [{ field: { fieldPath: 'views' }, direction: 'DESCENDING' }],
        limit: 200,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, seriesPath);
    }
  };

  const readScenes = async () => {
    try {
      return await runRestQuery(scenesPath, {
        from: [{ collectionId: scenesPath }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'views' },
            op: 'GREATER_THAN_OR_EQUAL',
            value: { integerValue: '0' },
          },
        },
        orderBy: [{ field: { fieldPath: 'views' }, direction: 'DESCENDING' }],
        limit: 200,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, scenesPath);
    }
  };

  const [siteDoc, dailyDocs, seriesDocs, sceneDocs] = await Promise.all([
    readSite(),
    readDaily(),
    readSeries(),
    readScenes(),
  ]);

  const site: SiteStatsDoc = {
    totalVisits: readRestInt(siteDoc?.fields, 'totalVisits'),
    totalVideoViews: readRestInt(siteDoc?.fields, 'totalVideoViews'),
    updatedAt: readRestDate(siteDoc?.fields, 'updatedAt'),
  };

  const daily: DailyStatDoc[] = dailyDocs
    .map((d) => ({
      date: readRestString(d.fields, 'date', getDocIdFromName(d.name)),
      visits: readRestInt(d.fields, 'visits'),
      videoViews: readRestInt(d.fields, 'videoViews'),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const series: SeriesStatDoc[] = seriesDocs.map((d) => {
    const id = getDocIdFromName(d.name);
    return {
      seriesId: readRestString(d.fields, 'seriesId', id),
      title: readRestString(d.fields, 'title', id),
      level: safeLevel(readRestString(d.fields, 'level', 'B1') as CefrLevel),
      views: readRestInt(d.fields, 'views'),
      completedCount: readRestInt(d.fields, 'completedCount'),
    };
  });

  const scenes: SceneStatDoc[] = sceneDocs.map((d) => {
    const id = getDocIdFromName(d.name);
    return {
      sceneId: readRestString(d.fields, 'sceneId', id),
      seriesId: readRestString(d.fields, 'seriesId', ''),
      title: readRestString(d.fields, 'title', id),
      level: safeLevel(readRestString(d.fields, 'level', 'B1') as CefrLevel),
      views: readRestInt(d.fields, 'views'),
      completedCount: readRestInt(d.fields, 'completedCount'),
    };
  });

  return { site, daily, series, scenes };
}

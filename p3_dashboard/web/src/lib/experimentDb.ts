import type { LensMode, SimulationParams } from '../types/horizon';

export interface SavedExperiment {
  id: string;
  nombre: string;
  modelo: string;
  lens: LensMode;
  metodo_numerico: string;
  core_version: string;
  fecha_utc: string;
  params: SimulationParams;
  metricas: {
    M_min_v0_dB: number;
    M_steady_v1_dB: number;
    p_final_dB: number;
    outage_v0_pct: number;
    blocked_pct: number;
    F1_mid_m: number;
    period_v1: number;
  };
  series: {
    t: number[];
    h: number[];
    M: number[];
  };
}

const DB_NAME = 'horizon_experiments_db';
const DB_VERSION = 1;
const STORE_NAME = 'experiments';
const LS_FALLBACK_KEY = 'horizon_experiments_fallback_v1';

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Error abriendo IndexedDB'));
  });
}

let memoryFallback: SavedExperiment[] = [];

function readFallback(): SavedExperiment[] {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) return JSON.parse(raw) as SavedExperiment[];
    }
  } catch {
    // fallback to memory
  }
  return [...memoryFallback];
}

function writeFallback(list: SavedExperiment[]): void {
  memoryFallback = [...list];
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore quota or unavailable storage error
  }
}

export async function listExperiments(): Promise<SavedExperiment[]> {
  if (!hasIndexedDB()) {
    return readFallback().sort((a, b) => b.fecha_utc.localeCompare(a.fecha_utc));
  }
  try {
    const db = await openDb();
    return await new Promise<SavedExperiment[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as SavedExperiment[]) ?? [];
        rows.sort((a, b) => b.fecha_utc.localeCompare(a.fecha_utc));
        resolve(rows);
      };
      req.onerror = () => reject(req.error ?? new Error('Error leyendo experimentos'));
    });
  } catch {
    return readFallback();
  }
}

export async function saveExperiment(exp: SavedExperiment): Promise<SavedExperiment> {
  if (!hasIndexedDB()) {
    const list = readFallback().filter((e) => e.id !== exp.id);
    list.unshift(exp);
    writeFallback(list);
    return exp;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(exp);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Error guardando experimento'));
    });
    return exp;
  } catch {
    const list = readFallback().filter((e) => e.id !== exp.id);
    list.unshift(exp);
    writeFallback(list);
    return exp;
  }
}

export async function deleteExperiment(id: string): Promise<void> {
  if (!hasIndexedDB()) {
    writeFallback(readFallback().filter((e) => e.id !== id));
    return;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Error eliminando experimento'));
    });
  } catch {
    writeFallback(readFallback().filter((e) => e.id !== id));
  }
}

export async function renameExperiment(id: string, newName: string): Promise<SavedExperiment | null> {
  const all = await listExperiments();
  const found = all.find((e) => e.id === id);
  if (!found) return null;
  const updated: SavedExperiment = { ...found, nombre: newName.trim() || found.nombre };
  return saveExperiment(updated);
}

export async function duplicateExperiment(id: string): Promise<SavedExperiment | null> {
  const all = await listExperiments();
  const found = all.find((e) => e.id === id);
  if (!found) return null;
  const copy: SavedExperiment = {
    ...found,
    id: `EXP-${Date.now().toString(36).toUpperCase()}`,
    nombre: `${found.nombre} (copia)`,
    fecha_utc: new Date().toISOString(),
  };
  return saveExperiment(copy);
}

export function exportExperimentsJson(experiments: SavedExperiment[]): string {
  return JSON.stringify(
    {
      schema: 'horizon.experiments.v1',
      exported_at_utc: new Date().toISOString(),
      count: experiments.length,
      experiments,
    },
    null,
    2
  );
}

export async function importExperimentsJson(rawJson: string): Promise<number> {
  const parsed = JSON.parse(rawJson) as { experiments?: SavedExperiment[] } | SavedExperiment[];
  const list = Array.isArray(parsed) ? parsed : parsed.experiments ?? [];
  let count = 0;
  for (const item of list) {
    if (item && item.id && item.params && item.nombre) {
      await saveExperiment(item);
      count += 1;
    }
  }
  return count;
}

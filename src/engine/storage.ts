/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameState, SaveSlotMeta } from '../types/carnaval';

const LS_KEY = 'apoteose_manager_save_v1';
const LS_SLOT_PREFIX = 'apoteose_manager_slot_v2:';
const LS_SLOTS_INDEX_KEY = 'apoteose_manager_save_slots_v2';
const LS_AUTOSAVE_KEY = 'apoteose_manager_autosave_enabled_v1';
const DB_NAME = 'apoteose_manager_db';
const STORE_NAME = 'saves';
const SAVE_ID = 'current';
const AUTOSAVE_SLOT_ID = 'autosave_current';
const IDB_TIMEOUT_MS = 3500;

export function getAutoSavePreference(): boolean {
  try {
    const raw = localStorage.getItem(LS_AUTOSAVE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setAutoSavePreference(enabled: boolean): void {
  try {
    localStorage.setItem(LS_AUTOSAVE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

function isValidSavedGame(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<GameState>;
  if (candidate.version !== undefined && candidate.version !== 1) return false;
  if (typeof candidate.year !== 'number' || !Number.isFinite(candidate.year)) return false;
  if (!candidate.schools || typeof candidate.schools !== 'object' || Array.isArray(candidate.schools)) {
    return false;
  }
  if (Object.keys(candidate.schools).length === 0) return false;
  if (
    !candidate.divisions ||
    typeof candidate.divisions !== 'object' ||
    Array.isArray(candidate.divisions)
  ) {
    return false;
  }
  if (Object.keys(candidate.divisions).length === 0) return false;
  return true;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Tempo limite ao abrir IndexedDB'));
      }
    }, IDB_TIMEOUT_MS);

    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        if (settled) {
          req.result.close();
          return;
        }
        settled = true;
        window.clearTimeout(timer);
        resolve(req.result);
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(req.error ?? new Error('Erro ao abrir IndexedDB'));
        }
      };
      req.onblocked = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error('IndexedDB bloqueado'));
        }
      };
    } catch (err) {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(err);
      }
    }
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openDatabase();
  const safeValue = (() => {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  })();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(safeValue, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Falha ao gravar no IndexedDB'));
      tx.onabort = () => reject(tx.error ?? new Error('Transação abortada no IndexedDB'));
    });
  } finally {
    db.close();
  }
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error ?? new Error('Falha ao ler do IndexedDB'));
    });
  } finally {
    db.close();
  }
}

async function idbGetAllKeys(): Promise<string[]> {
  const db = await openDatabase();
  try {
    return await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve((req.result ?? []).map((k) => String(k)));
      req.onerror = () => reject(req.error ?? new Error('Falha ao listar chaves do IndexedDB'));
    });
  } finally {
    db.close();
  }
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Falha ao excluir no IndexedDB'));
    });
  } finally {
    db.close();
  }
}

function readLocalStorageState(key: string): GameState | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isValidSavedGame(parsed)) {
      return { ...parsed, version: 1 };
    }
    return null;
  } catch {
    return null;
  }
}

const MONTH_SHORT = ['Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez', 'Jan', 'Fev'];

function buildSlotMeta(state: GameState, id: string, name: string, savedAt: string): SaveSlotMeta {
  const schoolName =
    (state.playerSchoolId ? state.schools[state.playerSchoolId]?.shortName : null) ?? 'Sem escola';
  const roleLabel = state.playerRole === 'carnavalesco' ? 'Carnavalesco' : 'Presidente';
  const mIdx = Math.max(1, Math.min(12, Math.round(state.week || 1)));
  const monthLabel =
    state.phase === 'preparation'
      ? `${MONTH_SHORT[mIdx - 1]}/${state.year}`
      : state.phase === 'apuracao'
        ? `Apuração ${state.year}`
        : `Entressafra ${state.year}`;

  return {
    id,
    name: name.trim() || `${schoolName} · ${state.year}`,
    year: state.year,
    monthLabel,
    schoolName,
    roleLabel,
    savedAt,
  };
}

export function listSaveSlotsSync(): SaveSlotMeta[] {
  try {
    const raw = localStorage.getItem(LS_SLOTS_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveSlotMeta[];
    if (!Array.isArray(parsed)) return [];
    return [...parsed].sort((a, b) => (b.savedAt > a.savedAt ? 1 : -1));
  } catch {
    return [];
  }
}

function writeSlotsIndex(slots: SaveSlotMeta[]): void {
  try {
    localStorage.setItem(LS_SLOTS_INDEX_KEY, JSON.stringify(slots));
  } catch {
    // ignore
  }
}

/**
 * Sincroniza e valida os slots salvos entre IndexedDB e LocalStorage,
 * recuperando saves órfãos e removendo entradas fantasmas sem dados.
 */
export async function listSaveSlotsAsync(): Promise<SaveSlotMeta[]> {
  const indexSlots = listSaveSlotsSync();
  const byId = new Map<string, SaveSlotMeta>();
  for (const s of indexSlots) {
    if (s && s.id) byId.set(s.id, s);
  }

  let idbKeys: Set<string> | null = null;
  try {
    idbKeys = new Set(await idbGetAllKeys());
  } catch {
    idbKeys = null;
  }

  // Descobre slots presentes no IndexedDB que não estejam no índice
  if (idbKeys) {
    for (const key of idbKeys) {
      if (!key.startsWith('slot:')) continue;
      const slotId = key.slice('slot:'.length);
      if (!slotId || byId.has(slotId)) continue;
      try {
        const saved = await idbGet<GameState>(key);
        if (isValidSavedGame(saved)) {
          const defaultSchool = saved.playerSchoolId
            ? saved.schools[saved.playerSchoolId]?.shortName
            : 'Carreira';
          byId.set(
            slotId,
            buildSlotMeta(
              saved,
              slotId,
              saved.saveName || `${defaultSchool} (${saved.year})`,
              saved.lastSavedAt || new Date().toISOString()
            )
          );
        }
      } catch {
        // ignore slot corrompido
      }
    }
  }

  // Descobre slots presentes no LocalStorage
  const lsSlotIds = new Set<string>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_SLOT_PREFIX)) {
        const slotId = k.slice(LS_SLOT_PREFIX.length);
        if (slotId) lsSlotIds.add(slotId);
      }
    }
  } catch {
    // ignore
  }

  const currentLs = readLocalStorageState(LS_KEY);
  let currentIdb: GameState | null = null;
  if (idbKeys?.has(SAVE_ID)) {
    try {
      const rawCur = await idbGet<GameState>(SAVE_ID);
      if (isValidSavedGame(rawCur)) currentIdb = rawCur;
    } catch {
      currentIdb = null;
    }
  }

  // Verifica se cada slot do índice realmente possui dados carregáveis
  const validSlots: SaveSlotMeta[] = [];
  for (const slot of byId.values()) {
    const existsInIdb = Boolean(idbKeys?.has(`slot:${slot.id}`));
    const existsInLsSlot = lsSlotIds.has(slot.id);
    const matchesCurrentIdb = Boolean(currentIdb && currentIdb.saveSlotId === slot.id);
    const matchesCurrentLs = Boolean(currentLs && currentLs.saveSlotId === slot.id);

    if (existsInIdb || existsInLsSlot || matchesCurrentIdb || matchesCurrentLs) {
      validSlots.push(slot);
    }
  }

  // Se não houver nenhum slot listado, mas existir um save "current", expõe na lista
  const fallbackCur = currentIdb ?? currentLs;
  if (validSlots.length === 0 && fallbackCur && fallbackCur.playerSchoolId) {
    const slotId = fallbackCur.saveSlotId || AUTOSAVE_SLOT_ID;
    const defaultSchool = fallbackCur.playerSchoolId
      ? fallbackCur.schools[fallbackCur.playerSchoolId]?.shortName
      : 'Carreira';
    validSlots.push(
      buildSlotMeta(
        fallbackCur,
        slotId,
        fallbackCur.saveName || `${defaultSchool} (${fallbackCur.year})`,
        fallbackCur.lastSavedAt || new Date().toISOString()
      )
    );
  }

  validSlots.sort((a, b) => (b.savedAt > a.savedAt ? 1 : -1));
  const trimmed = validSlots.slice(0, 24);
  writeSlotsIndex(trimmed);
  return trimmed;
}

export async function setActiveSavedGame(state: GameState): Promise<void> {
  try {
    await idbPut(SAVE_ID, state);
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // ignore quota exceeded
  }
}

export async function saveGameState(
  state: GameState,
  customName?: string,
  slotIdOverride?: string,
  options?: { isAutoSave?: boolean }
): Promise<SaveSlotMeta> {
  const savedAt = new Date().toISOString();
  const slotId =
    slotIdOverride ||
    state.saveSlotId ||
    (options?.isAutoSave ? AUTOSAVE_SLOT_ID : `slot_${Date.now()}`);
  const defaultSchool =
    (state.playerSchoolId ? state.schools[state.playerSchoolId]?.shortName : null) ?? 'Carreira';
  const resolvedName = (
    customName ??
    state.saveName ??
    (slotId === AUTOSAVE_SLOT_ID
      ? `Salvamento Automático · ${defaultSchool} (${state.year})`
      : `${defaultSchool} (${state.year})`)
  ).trim();
  const payload: GameState = {
    ...state,
    version: 1,
    saveSlotId: slotId,
    saveName: resolvedName,
    lastSavedAt: savedAt,
  };

  let persistedSlot = false;
  let persistedCurrent = false;

  try {
    await idbPut(SAVE_ID, payload);
    persistedCurrent = true;
    await idbPut(`slot:${slotId}`, payload);
    persistedSlot = true;
  } catch {
    // Fallback para LocalStorage abaixo
  }

  const serialized = (() => {
    try {
      return JSON.stringify(payload);
    } catch {
      return null;
    }
  })();

  if (serialized) {
    try {
      localStorage.setItem(LS_KEY, serialized);
      persistedCurrent = true;
    } catch {
      // Ignora quota exceeded caso o histórico fique muito grande
    }
    // Se IndexedDB não gravou o slot, tenta gravar também a chave dedicada do slot no LocalStorage
    if (!persistedSlot) {
      try {
        localStorage.setItem(`${LS_SLOT_PREFIX}${slotId}`, serialized);
        persistedSlot = true;
      } catch {
        // Ignora quota exceeded
      }
    }
  }

  const meta = buildSlotMeta(payload, slotId, resolvedName, savedAt);
  if (persistedSlot || persistedCurrent) {
    const existing = listSaveSlotsSync().filter((s) => s.id !== slotId);
    writeSlotsIndex([meta, ...existing].slice(0, 24));
  }
  return meta;
}

export async function loadGameState(slotId?: string): Promise<GameState | null> {
  if (slotId) {
    // 1) IndexedDB slot específico
    try {
      const saved = await idbGet<GameState>(`slot:${slotId}`);
      if (isValidSavedGame(saved)) {
        return { ...saved, version: 1, saveSlotId: saved.saveSlotId || slotId };
      }
    } catch {
      // Continua para fallbacks
    }

    // 2) LocalStorage slot específico
    const lsSlot = readLocalStorageState(`${LS_SLOT_PREFIX}${slotId}`);
    if (lsSlot) {
      return { ...lsSlot, saveSlotId: lsSlot.saveSlotId || slotId };
    }

    // 3) IndexedDB "current" se corresponder ao slotId (ou autosave)
    try {
      const curIdb = await idbGet<GameState>(SAVE_ID);
      if (
        isValidSavedGame(curIdb) &&
        (curIdb.saveSlotId === slotId || (!curIdb.saveSlotId && slotId === AUTOSAVE_SLOT_ID))
      ) {
        return { ...curIdb, version: 1, saveSlotId: slotId };
      }
    } catch {
      // Continua para LocalStorage
    }

    // 4) LocalStorage "current" se corresponder ao slotId (ou autosave)
    const curLs = readLocalStorageState(LS_KEY);
    if (
      curLs &&
      (curLs.saveSlotId === slotId || (!curLs.saveSlotId && slotId === AUTOSAVE_SLOT_ID))
    ) {
      return { ...curLs, saveSlotId: slotId };
    }

    return null;
  }

  // Carregamento inicial (último jogo salvo)
  try {
    const saved = await idbGet<GameState>(SAVE_ID);
    if (isValidSavedGame(saved)) {
      return { ...saved, version: 1 };
    }
  } catch {
    // Continua para LocalStorage
  }

  const lsCurrent = readLocalStorageState(LS_KEY);
  if (lsCurrent) {
    return lsCurrent;
  }

  // Último recurso: tenta o slot mais recente listado no índice
  const slots = listSaveSlotsSync();
  for (const s of slots) {
    const candidate = await loadGameState(s.id);
    if (candidate) return candidate;
  }

  return null;
}

export async function renameSaveSlot(slotId: string, newName: string): Promise<SaveSlotMeta[]> {
  const trimmed = newName.trim();
  if (!trimmed) return listSaveSlotsSync();

  const updated = listSaveSlotsSync().map((s) =>
    s.id === slotId ? { ...s, name: trimmed } : s
  );
  writeSlotsIndex(updated);

  try {
    const saved = await idbGet<GameState>(`slot:${slotId}`);
    if (saved) {
      await idbPut(`slot:${slotId}`, { ...saved, saveName: trimmed });
    }
    const cur = await idbGet<GameState>(SAVE_ID);
    if (cur && cur.saveSlotId === slotId) {
      await idbPut(SAVE_ID, { ...cur, saveName: trimmed });
    }
  } catch {
    // ignore
  }

  try {
    const lsSlot = readLocalStorageState(`${LS_SLOT_PREFIX}${slotId}`);
    if (lsSlot) {
      localStorage.setItem(`${LS_SLOT_PREFIX}${slotId}`, JSON.stringify({ ...lsSlot, saveName: trimmed }));
    }
    const curLs = readLocalStorageState(LS_KEY);
    if (curLs && curLs.saveSlotId === slotId) {
      localStorage.setItem(LS_KEY, JSON.stringify({ ...curLs, saveName: trimmed }));
    }
  } catch {
    // ignore
  }

  return updated;
}

export async function deleteSaveSlot(slotId: string): Promise<SaveSlotMeta[]> {
  const updated = listSaveSlotsSync().filter((s) => s.id !== slotId);
  writeSlotsIndex(updated);
  try {
    await idbDelete(`slot:${slotId}`);
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(`${LS_SLOT_PREFIX}${slotId}`);
  } catch {
    // ignore
  }
  return updated;
}

export function exportSaveStateAsFile(state: GameState, fileName: string): void {
  const cleanName = (fileName.trim() || state.saveName || `apoteose_${state.year}`)
    .replace(/[^a-zA-Z0-9À-ÿ _-]/g, '')
    .replace(/\s+/g, '_');
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanName.endsWith('.json') ? cleanName : `${cleanName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseImportedSaveFile(rawText: string): GameState | null {
  try {
    const cleaned = rawText.replace(/^\uFEFF/, '').trim();
    if (!cleaned) return null;
    const raw: unknown = JSON.parse(cleaned);
    if (isValidSavedGame(raw)) {
      return { ...raw, version: 1 };
    }
    if (raw && typeof raw === 'object') {
      const wrapper = raw as { state?: unknown; data?: unknown };
      if (isValidSavedGame(wrapper.state)) {
        return { ...wrapper.state, version: 1 };
      }
      if (isValidSavedGame(wrapper.data)) {
        return { ...wrapper.data, version: 1 };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearSavedGameState(): Promise<void> {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
  try {
    await idbDelete(SAVE_ID);
  } catch {
    // ignore
  }
}

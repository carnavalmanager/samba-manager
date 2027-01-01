/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  School,
  SchoolChangeEvent,
  SchoolPresidentHistoryEntry,
} from '../types/carnaval';

function normalizeName(name: string | undefined): string {
  return (name ?? '').trim().toLowerCase();
}

/**
 * Garante que a escola possua um histórico presidencial contínuo e íntegro (`school.presidentHistory`),
 * inclusive migrando saves antigos usando o `changeLog` para reconstruir ex-presidentes e
 * preservando o ano real de início do mandato contínuo em caso de reeleições.
 */
export function ensureSchoolPresidentHistory(
  school: School,
  currentYear: number,
  changeLog?: SchoolChangeEvent[],
  isPlayerExecutive = false
): SchoolPresidentHistoryEntry[] {
  const currentName = (school.presidentName ?? '').trim() || `Presidente da ${school.shortName}`;
  const termStart = school.presidentTermStartYear ?? currentYear;

  let history: SchoolPresidentHistoryEntry[] = Array.isArray(school.presidentHistory)
    ? school.presidentHistory.map((e) => ({ ...e }))
    : [];

  // Migração de saves antigos que ainda não possuíam `presidentHistory`
  if (history.length === 0) {
    const presChanges = (changeLog ?? [])
      .filter((ev) => ev.schoolId === school.id && ev.type === 'president')
      .sort((a, b) => a.year - b.year);

    let earliestTrackedStart = termStart;
    for (const ev of presChanges) {
      if (ev.reason === 'reelection') {
        if (normalizeName(ev.newName) === normalizeName(currentName)) {
          earliestTrackedStart = Math.min(earliestTrackedStart, Math.max(school.foundedYear, ev.year - 3));
        }
        continue;
      }
      if (ev.previousName) {
        const prevEnd = Math.max(school.foundedYear, ev.year - 1);
        const last = history[history.length - 1];
        if (last && normalizeName(last.name) === normalizeName(ev.previousName)) {
          last.endYear = prevEnd;
          last.endReason = ev.reason === 'impeachment' ? 'impeachment' : 'election_lost';
        } else {
          const inferredStart = last && last.endYear !== null
            ? Math.min(prevEnd, last.endYear + 1)
            : Math.max(school.foundedYear, prevEnd - 2);
          history.push({
            name: ev.previousName,
            firstStartYear: inferredStart,
            lastTermStartYear: inferredStart,
            endYear: prevEnd,
            termsCount: Math.max(1, Math.ceil((prevEnd - inferredStart + 1) / 3)),
            endReason: ev.reason === 'impeachment' ? 'impeachment' : 'election_lost',
          });
        }
      }
      if (ev.newName) {
        // Se é o presidente atual, registra o início real quando assumiu
        if (normalizeName(ev.newName) === normalizeName(currentName)) {
          earliestTrackedStart = Math.min(earliestTrackedStart, ev.year);
        } else {
          history.push({
            name: ev.newName,
            firstStartYear: ev.year,
            lastTermStartYear: ev.year,
            endYear: null,
            termsCount: 1,
          });
        }
      }
    }

    // Fecha qualquer entrada intermediária que ficou aberta sem ser o presidente atual
    for (const entry of history) {
      if (entry.endYear === null && normalizeName(entry.name) !== normalizeName(currentName)) {
        entry.endYear = Math.max(entry.firstStartYear, earliestTrackedStart - 1);
        entry.endReason = entry.endReason ?? 'term_ended';
      }
    }

    const existingCurrent = history.find(
      (e) => e.endYear === null && normalizeName(e.name) === normalizeName(currentName)
    );
    if (existingCurrent) {
      existingCurrent.firstStartYear = Math.min(existingCurrent.firstStartYear, earliestTrackedStart);
      existingCurrent.lastTermStartYear = Math.max(existingCurrent.lastTermStartYear, termStart);
      existingCurrent.termsCount = Math.max(
        existingCurrent.termsCount,
        1 + Math.floor(Math.max(0, existingCurrent.lastTermStartYear - existingCurrent.firstStartYear) / 3)
      );
      if (isPlayerExecutive) existingCurrent.isPlayer = true;
    } else {
      const startY = Math.min(earliestTrackedStart, termStart);
      history.push({
        name: currentName,
        firstStartYear: startY,
        lastTermStartYear: termStart,
        endYear: null,
        termsCount: Math.max(1, 1 + Math.floor(Math.max(0, termStart - startY) / 3)),
        isPlayer: isPlayerExecutive || undefined,
        titlesWon: 0,
      });
    }

    return history;
  }

  // Já possui `presidentHistory`: garante sincronização com o presidente atual sem apagar o início real
  const activeIdx = history.findIndex((e) => e.endYear === null);
  if (activeIdx === -1) {
    history.push({
      name: currentName,
      firstStartYear: termStart,
      lastTermStartYear: termStart,
      endYear: null,
      termsCount: 1,
      isPlayer: isPlayerExecutive || undefined,
      titlesWon: 0,
    });
  } else {
    const active = history[activeIdx];
    if (normalizeName(active.name) === normalizeName(currentName)) {
      active.name = currentName;
      active.firstStartYear = Math.min(active.firstStartYear, termStart);
      active.lastTermStartYear = Math.max(active.lastTermStartYear, termStart);
      active.termsCount = Math.max(
        active.termsCount,
        1 + Math.floor(Math.max(0, active.lastTermStartYear - active.firstStartYear) / 3)
      );
      if (isPlayerExecutive) active.isPlayer = true;
    } else {
      active.endYear = Math.max(active.firstStartYear, Math.min(termStart, currentYear) - 1);
      active.endReason = active.endReason ?? 'replaced';
      history.push({
        name: currentName,
        firstStartYear: termStart,
        lastTermStartYear: termStart,
        endYear: null,
        termsCount: 1,
        isPlayer: isPlayerExecutive || undefined,
        titlesWon: 0,
      });
    }
  }

  return history;
}

/**
 * Registra reeleição do presidente atual, preservando `firstStartYear` original
 * e incrementando o contador de mandatos consecutivos.
 */
export function recordSchoolPresidentReelection(
  school: School,
  newTermStartYear: number,
  isPlayer = false
): SchoolPresidentHistoryEntry[] {
  const history = ensureSchoolPresidentHistory(school, newTermStartYear, undefined, isPlayer);
  const active = history.find((e) => e.endYear === null);
  if (active) {
    active.lastTermStartYear = Math.max(active.lastTermStartYear, newTermStartYear);
    active.termsCount = Math.max(
      active.termsCount + 1,
      1 + Math.floor(Math.max(0, active.lastTermStartYear - active.firstStartYear) / 3)
    );
    if (isPlayer) active.isPlayer = true;
  }
  return history;
}

/**
 * Registra troca de presidência (eleição vencida por oposição, impeachment ou retorno de ex-presidente).
 * Fecha o período contínuo do antecessor e inicia novo registro contínuo para o sucessor.
 */
export function recordSchoolPresidentChange(
  school: School,
  nextPresidentName: string,
  changeYear: number,
  endReason: 'election_lost' | 'term_ended' | 'impeachment' | 'replaced',
  nextIsPlayer = false
): SchoolPresidentHistoryEntry[] {
  const history = ensureSchoolPresidentHistory(school, changeYear);
  const trimmedNext = nextPresidentName.trim() || `Presidente da ${school.shortName}`;

  for (const entry of history) {
    if (entry.endYear === null) {
      // Se já é o mesmo nome (ex.: ajuste de cadastro no mesmo ano), apenas mantém ativo
      if (normalizeName(entry.name) === normalizeName(trimmedNext) && entry.lastTermStartYear >= changeYear) {
        if (nextIsPlayer) entry.isPlayer = true;
        return history;
      }
      entry.endYear = Math.max(entry.firstStartYear, changeYear - 1);
      entry.endReason = endReason;
    }
  }

  history.push({
    name: trimmedNext,
    firstStartYear: changeYear,
    lastTermStartYear: changeYear,
    endYear: null,
    termsCount: 1,
    isPlayer: nextIsPlayer || undefined,
    titlesWon: 0,
  });

  return history;
}

/**
 * Contabiliza um título conquistado na gestão do presidente vigente.
 */
export function recordSchoolPresidentTitle(
  school: School,
  year: number
): SchoolPresidentHistoryEntry[] {
  const history = ensureSchoolPresidentHistory(school, year);
  const active = history.find((e) => e.endYear === null);
  if (active) {
    active.titlesWon = (active.titlesWon ?? 0) + 1;
  }
  return history;
}

/**
 * Retorna o período contínuo completo do presidente vigente (e não apenas o triênio atual).
 */
export function getCurrentPresidentFullSpan(
  school: School,
  currentYear: number
): {
  firstStartYear: number;
  lastTermStartYear: number;
  termEndYear: number;
  termsCount: number;
  isReelected: boolean;
} {
  const history = school.presidentHistory;
  const active = history?.find((e) => e.endYear === null);
  const termStart = school.presidentTermStartYear ?? currentYear;
  const termEnd = school.presidentTermEndYear ?? termStart + 2;
  const firstStartYear = active ? Math.min(active.firstStartYear, termStart) : termStart;
  const termsCount = active
    ? Math.max(active.termsCount, 1 + Math.floor(Math.max(0, termStart - firstStartYear) / 3))
    : 1;
  return {
    firstStartYear,
    lastTermStartYear: termStart,
    termEndYear: termEnd,
    termsCount,
    isReelected: termsCount > 1 || firstStartYear < termStart,
  };
}

/**
 * Normaliza o histórico presidencial de todas as escolas (útil no boot e ao carregar saves antigos).
 */
export function ensureAllSchoolsPresidentHistory(
  schools: Record<string, School>,
  currentYear: number,
  changeLog?: SchoolChangeEvent[],
  playerSchoolId?: string | null,
  isPlayerPresident = false
): Record<string, School> {
  const next: Record<string, School> = {};
  for (const [id, sc] of Object.entries(schools)) {
    const isPlayerExec = isPlayerPresident && id === playerSchoolId;
    const hist = ensureSchoolPresidentHistory(sc, currentYear, changeLog, isPlayerExec);
    next[id] = {
      ...sc,
      presidentHistory: hist,
    };
  }
  return next;
}

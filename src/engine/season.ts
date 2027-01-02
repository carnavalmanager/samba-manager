/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  EnredoRotationContext,
  buildNextRetiredEnredoTitles,
  buildNextRetiredSubjectKeys,
  collectGlobalUsedEnredoKeys,
  collectGlobalUsedSubjectKeys,
  generateSambaCandidates,
  getDivisionEnredoCategoryCounts,
  pickUniqueCpuEnredo,
  scaleEnredoBonus,
} from '../data/enredos';
import { INITIAL_DIVISIONS, LEAGUES, getDivisionOrderForCity } from '../data/leagues';
import { buildInitialProfessionals } from '../data/professionals';
import { buildInitialSchools } from '../data/schools';
import {
  ALL_QUESITOS,
  ALL_STAFF_ROLES,
  CityId,
  Division,
  DivisionAward,
  DivisionId,
  EnredoOption,
  GameState,
  MarketNewsItem,
  Professional,
  STAFF_ROLE_LABELS,
  School,
  SchoolChangeEvent,
  SchoolParadeResult,
  SeasonDivisionHistory,
  StaffRole,
} from '../types/carnaval';
import {
  canSchoolRequestViradaDeMesa,
  generateCpuPressDissatisfactionForDivision,
  pruneLeagueAppeals,
  prunePressStatements,
} from './appeals';
import {
  getSchoolPayroll,
  normalizeSalaryByRenown,
  processPostApuracaoAiSegmentChanges,
  runOffseasonMarketAI,
  updateProfessionalsReputationFromResults,
} from './market';
import {
  ensureMspbAcademiesState,
  processPostApuracaoAiAcademyPromotions,
  rolloverMspbAcademiesForNextSeason,
} from './mspbAcademy';
import {
  ensureCarnavalescoGenerationState,
  rolloverCarnavalescoGenerationForNextSeason,
} from './carnavalescoDossier';
import {
  auditBroadcastContractsOnSeasonRollover,
  buildCaixinhaAdjustmentNews,
  computeCompensatoryRelegationSpec,
  ensureDivisionFundsState,
  getLowerDivisionId,
  processMonthlyCaixinha,
  rolloverDivisionFundsForNextSeason,
  runPeriodicGroupSizeReviews,
  syncAllDivisionsCompensatoryRelegation,
  syncCompensatoryRelegationForDivision,
} from './leagueFund';
import {
  driftAiDiplomacy,
  ensureCouncilsState,
  evaluateAiAllianceBreakawayLeagues,
  holdLeaguePresidentElection,
  holdViradaDeMesaPlenary,
  runAiCouncilRotationAndNominations,
} from './council';
import { ensureEconomyState, getPriceIndex, rolloverAnnualInflation } from './economy';
import { chooseSambaByCarnavalDirector } from './sambaDirector';
import {
  findAlliedRelegatedCoalition,
  isAiPersonBlockedFromSchool,
  recordElectionLossCooldown,
  syncAllSchoolsAlegoriasByCarnavalesco,
} from './governance';
import {
  ensureSchoolsFinanceState,
  rolloverFinanceForNextSeason,
  runAiFinancialReinforcementAndComebackAI,
} from './finance';
import {
  applyPatronParadeInterference,
  ensurePatronsState,
  rolloverPatronsForNextSeason,
} from './patrons';
import {
  evaluateLeagueProsecutorRisk,
  rolloverProsecutorWatchForNextSeason,
} from './publicProsecutor';
import { runAiCareerCrossovers, seedInitialAiQuadraDynamics } from './aiBinaryEngine';
import {
  evaluateHoldingPlenaryProtection,
  evaluateSchoolWeightForHolding,
  getDivisionHoldingMemberIds,
  isSchoolInEliteHolding,
  runSeasonalEliteHoldingAI,
} from './holding';
import {
  calibrateDivisionResultsMathematically,
  runMathematicalHomeostasis,
} from './mathHomeostasis';
import {
  generateCarnavalescoEnredoObligation,
  processPostApuracaoAiCarnavalescoRenewals,
  recordCarnavalescoSeasonCV,
  syncPlayerCarnavalescoOwnership,
} from './career';
import {
  ensureGenerationalMetadata,
  processPatronGenerationalRetirements,
  processPresidentGenerationalRetirements,
} from './generationalLifecycle';
import { runAdvancedAiToAiDiplomacy } from './aiDiplomacy';
import {
  ensureCarnavalescoHistoriesState,
  recordAllCarnavalescosSeasonHistory,
} from './carnavalescoHistory';
import { formatTenths } from './scoring';
import {
  applyAltaCupulaModToDivisionResults,
  getAltaCupulaProtectedSchoolIds,
  sanitizeAltaCupulaMod,
} from './altaCupula';
import {
  ensureAllSchoolsPresidentHistory,
  ensureSchoolPresidentHistory,
  recordSchoolPresidentChange,
  recordSchoolPresidentReelection,
  recordSchoolPresidentTitle,
} from './presidentHistory';
import { simulateDivisionParades } from './simulation';
import {
  DefeatedPresidentSeatInput,
  computeSchoolBoardEffects,
  ensureAllSchoolInternalBoards,
  evolveAllSchoolInternalBoards,
  resolveAiFormerPresidentCouncilPermanence,
} from './schoolBoard';
import {
  archiveYoutubeRankingsForNextSeason,
  publishJanuaryYoutubeSambaRankings,
} from './youtubeSambaRanking';

const CPU_PRES_FIRST = [
  'Antônio', 'Almir', 'Solange', 'Cátia', 'Fábio', 'Renato', 'Marcos', 'Guilherme',
  'Angelina', 'Cláudio', 'Luiz', 'Fernando', 'André', 'Paulo', 'Ricardo', 'Márcia',
  'Eduardo', 'Helena', 'Sérgio', 'Vera', 'Roberto', 'Regina', 'José', 'Tereza',
  'Carlos', 'Lúcia', 'Jorge', 'Eliane', 'Alexandre', 'Beatriz', 'Marcelo', 'Sônia',
  'Waldir', 'Patrícia', 'Rogério', 'Simone', 'Maurício', 'Denise', 'Hélio', 'Sandra',
];

const CPU_PRES_LAST = [
  'Drummond', 'Calil', 'Nogueira', 'Pereira', 'Bichara', 'Cruz', 'Menezes', 'Ferreira',
  'Oliveira', 'Santos', 'Almeida', 'Carvalho', 'Ribeiro', 'Teixeira', 'Barbosa', 'Cavalcanti',
  'Monteiro', 'Gomes', 'Castro', 'Duarte', 'Pacheco', 'Azevedo', 'Rocha', 'Lima',
  'Soares', 'Cardoso', 'Moura', 'Nunes', 'Vieira', 'Batista',
];

function hashSimple(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickNewCpuPresident(schoolId: string, year: number, prevName?: string): string {
  for (let attempt = 0; attempt < 15; attempt++) {
    const h = hashSimple(`cpu-pres-${schoolId}-${year}-${attempt}`);
    const name = `${CPU_PRES_FIRST[h % CPU_PRES_FIRST.length]} ${CPU_PRES_LAST[(h >> 5) % CPU_PRES_LAST.length]}`;
    if (name !== prevName) return name;
  }
  return `Nova Diretoria (${year})`;
}

/**
 * Define se uma agremiação é considerada "grande / tradicional" para fins de virada de mesa.
 */
export function isBigSchool(school: School): boolean {
  return school.historicalTitles >= 1 || school.prestige >= 82;
}

/**
 * Retorna as escolas grandes atualmente na zona de rebaixamento de uma divisão após a apuração.
 */
export function getThreatenedBigSchools(
  state: GameState,
  divisionId: DivisionId
): School[] {
  const div = state.divisions[divisionId];
  const results = state.currentResults[divisionId];
  if (!div || !results || results.length === 0) return [];

  const baseRelCount = div.regulation.viradaDeMesaActive
    ? (div.regulation.previousRelegationCount ?? INITIAL_DIVISIONS[divisionId].regulation.relegationCount)
    : div.regulation.relegationCount;

  if (baseRelCount <= 0) return [];
  const count = Math.min(baseRelCount, Math.max(0, results.length - 1));
  const bottomSlice = results.slice(results.length - count);

  return bottomSlice
    .map((r) => state.schools[r.schoolId])
    .filter((s): s is School =>
      Boolean(s && (isBigSchool(s) || isSchoolInEliteHolding(state, div.leagueId, s.id)))
    );
}

/**
 * Ativa ou revoga a virada de mesa exclusivamente ao fim da apuração de uma divisão
 * quando há pelo menos uma escola grande/tradicional ameaçada de rebaixamento.
 */
export function toggleViradaDeMesa(state: GameState, divisionId: DivisionId): GameState {
  const div = state.divisions[divisionId];
  const results = state.currentResults[divisionId];
  const isApuracaoDone = Boolean(state.apuracaoCompleted[divisionId]) || state.phase === 'offseason';
  if (!div || !results || !isApuracaoDone) return state;

  const reg = div.regulation;
  const league = state.leagues[div.leagueId];
  const activating = !reg.viradaDeMesaActive;

  if (activating) {
    const threatened = getThreatenedBigSchools(state, divisionId);
    if (threatened.length === 0) return state;

    const savedNames = threatened.map((s) => s.shortName).join(', ');
    const prevCount =
      reg.relegationCount > 0
        ? reg.relegationCount
        : INITIAL_DIVISIONS[divisionId].regulation.relegationCount;

    const targetCap = reg.targetSchoolCount || Object.values(state.schools).filter((s) => s.divisionId === divisionId).length;
    const rawBaseRel =
      reg.baseRelegationCount ??
      (reg.relegationCount > 0
        ? Math.max(1, reg.relegationCount - (reg.compensatoryRelegationAdded ?? 0))
        : INITIAL_DIVISIONS[divisionId].regulation.relegationCount);
    const baseRel = targetCap <= 12 ? 1 : Math.max(1, rawBaseRel);

    const updatedResults = results.map((r) =>
      r.status === 'relegated' ? { ...r, status: 'safe' as const } : r
    );

    const updatedHistory = state.history.map((h) => {
      if (h.year !== state.year || h.divisionId !== divisionId) return h;
      return {
        ...h,
        relegatedIds: [],
        standings: h.standings.map((st) =>
          st.status === 'relegated' ? { ...st, status: 'safe' as const } : st
        ),
      };
    });

    const lowerDivId = getLowerDivisionId(div);
    const lowerRawPromo = lowerDivId
      ? (state.divisions[lowerDivId]?.regulation.promotionCount ?? baseRel)
      : baseRel;
    const incomingNext = Math.min(lowerRawPromo, baseRel);
    const currentDivCount = Object.values(state.schools).filter((s) => s.divisionId === divisionId).length;
    const projectedNextCount = currentDivCount + incomingNext;
    const preservedPenultimate = Math.max(2, targetCap - baseRel);
    const projectedNextRel = Math.min(
      Math.max(1, projectedNextCount - 2),
      Math.max(baseRel, projectedNextCount - preservedPenultimate)
    );
    const projectedNextCut = Math.max(preservedPenultimate + 1, projectedNextCount - projectedNextRel + 1);
    const cutRangeText =
      projectedNextCut < projectedNextCount
        ? `do ${projectedNextCut}º ao ${projectedNextCount}º`
        : `${projectedNextCut}º lugar`;

    return {
      ...state,
      divisions: {
        ...state.divisions,
        [divisionId]: {
          ...div,
          regulation: {
            ...reg,
            baseRelegationCount: baseRel,
            previousRelegationCount: prevCount,
            relegationCount: 0,
            viradaDeMesaActive: true,
            viradaDeMesaSourceYear: state.year,
          },
        },
      },
      currentResults: {
        ...state.currentResults,
        [divisionId]: updatedResults,
      },
      history: updatedHistory,
      news: [
        {
          id: `news_virada_${state.year}_${divisionId}_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: `Virada de mesa na ${league.acronym}: descenso cancelado em ${state.year}!`,
          detail: `Plenária aprova proteção e salva ${savedNames} no ${div.shortName}. No Carnaval ${state.year + 1}, com ${projectedNextCount}/${targetCap} escolas, o regulamento rebaixará automaticamente ${projectedNextRel} ${projectedNextRel === 1 ? 'escola' : 'escolas'} (${cutRangeText}) para retornar ao limite de ${targetCap}.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    };
  }

  // Revogar virada de mesa
  const restoredCount =
    reg.previousRelegationCount ?? INITIAL_DIVISIONS[divisionId].regulation.relegationCount;
  const total = results.length;
  const relCount = Math.min(restoredCount, Math.max(0, total - 1));

  const updatedResults = results.map((r, i) => {
    if (relCount > 0 && i >= total - relCount && r.status === 'safe') {
      return { ...r, status: 'relegated' as const };
    }
    return r;
  });

  const newRelegatedIds = updatedResults
    .filter((r) => r.status === 'relegated')
    .map((r) => r.schoolId);

  const updatedHistory = state.history.map((h) => {
    if (h.year !== state.year || h.divisionId !== divisionId) return h;
    return {
      ...h,
      relegatedIds: newRelegatedIds,
      standings: h.standings.map((st) =>
        newRelegatedIds.includes(st.schoolId) ? { ...st, status: 'relegated' as const } : st
      ),
    };
  });

  return {
    ...state,
    divisions: {
      ...state.divisions,
      [divisionId]: {
        ...div,
        regulation: {
          ...reg,
          relegationCount: restoredCount,
          previousRelegationCount: undefined,
          viradaDeMesaActive: false,
        },
      },
    },
    currentResults: {
      ...state.currentResults,
      [divisionId]: updatedResults,
    },
    history: updatedHistory,
    news: [
      {
        id: `news_virada_rev_${state.year}_${divisionId}_${Date.now()}`,
        year: state.year,
        city: div.city,
        type: 'regulation' as const,
        headline: `${league.acronym} revoga virada de mesa no ${div.shortName}`,
        detail: `O rebaixamento oficial (${restoredCount} ${restoredCount === 1 ? 'vaga' : 'vagas'}) foi mantido para ${state.year}.`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface ParadeNightOpener {
  night: number;
  slotIndex: number;
  schoolId: string;
  reason: 'promoted' | 'stayed_worst' | 'fallback';
  promotedRank?: number;
  badgeLabel: string;
}

export interface ParadeOrderOpeners {
  day1OpenerId: string | null;
  day2OpenerId: string | null;
  day3OpenerId: string | null;
  openersByNight: ParadeNightOpener[];
}

/**
 * Define as escolas com posição fixa de abertura no sorteio oficial seguindo a regra do Carnaval:
 * - 1 escola promovida: Campeã do Acesso abre o 1º dia; pior escola mantida (penúltima) abre o 2º dia (e 3º se houver).
 * - 2 escolas promovidas: 2ª colocada do acesso abre o 1º dia; 1ª (Campeã do Acesso) abre o 2º dia.
 * - 3 escolas promovidas em 3 noites: 3ª abre o 1º dia, 2ª abre o 2º dia, 1ª (Campeã) abre o 3º dia.
 * - Mais promovidas que noites (ex.: 3 em 2 noites): 3ª abre o 1º dia, 2ª abre o 2º dia, e a Campeã entra livre no sorteio!
 */
export function getParadeOrderFixedOpeners(
  division: Division,
  schools: Record<string, School>
): ParadeOrderOpeners {
  const divSchools = Object.values(schools).filter((s) => s.divisionId === division.id);
  if (divSchools.length === 0) {
    return { day1OpenerId: null, day2OpenerId: null, day3OpenerId: null, openersByNight: [] };
  }

  const cityOrder = getDivisionOrderForCity(division.city);
  const isBottomTier = cityOrder[cityOrder.length - 1] === division.id;
  const nights = Math.max(1, division.regulation.paradeNights);
  const perNight = Math.ceil(divSchools.length / nights);
  const isPreviousRankMethod = division.regulation.orderMethod === 'previous_rank';

  // Calcula quantas noites efetivamente terão escolas
  const nightStartSlots: number[] = [];
  for (let k = 0; k < nights; k++) {
    const startIdx = k * perNight;
    if (startIdx < divSchools.length) {
      nightStartSlots.push(startIdx);
    }
  }
  const actualNights = nightStartSlots.length;
  const hasAnyMovementFlag = divSchools.some((s) => s.lastSeasonMovement !== undefined);

  // Ordena escolas promovidas pela classificação exata obtida no grupo inferior (1ª, 2ª, 3ª...)
  const promoted = divSchools
    .filter((s) => s.lastSeasonMovement === 'promoted')
    .sort((a, b) => a.lastRank - b.lastRank);

  const openersByNight: ParadeNightOpener[] = [];
  const usedIds = new Set<string>();

  // 1. Regra soberana: escola que subiu SEMPRE abre o desfile em 1º lugar (mesmo sob ordem por classificação anterior!).
  //    Com múltiplas promovidas em múltiplas noites: pior promovida abre Noite 1, seguinte abre Noite 2, Campeã abre a última noite de abertura.
  const promotedToAssignCount = Math.min(promoted.length, actualNights);
  if (promotedToAssignCount > 0) {
    for (let i = 0; i < promotedToAssignCount; i++) {
      const promoIdx = promoted.length - 1 - i; // índice em `promoted` (0 = 1ª campeã, 1 = 2ª, 2 = 3ª...)
      const sc = promoted[promoIdx];
      const exactRank =
        sc.lastRank >= 1 && sc.lastRank <= Math.max(promoted.length, 6)
          ? sc.lastRank
          : promoIdx + 1;
      const badgeLabel = isPreviousRankMethod
        ? exactRank === 1
          ? 'Subiu · 1ª a Desfilar'
          : `Subiu (${exactRank}ª) · 1ª a Desfilar`
        : exactRank === 1
          ? 'Campeã Acesso'
          : `${exactRank}ª Acesso`;
      openersByNight.push({
        night: i + 1,
        slotIndex: nightStartSlots[i],
        schoolId: sc.id,
        reason: 'promoted',
        promotedRank: exactRank,
        badgeLabel,
      });
      usedIds.add(sc.id);
    }
  }

  // Sob ordem por classificação anterior, APENAS as escolas promovidas têm trava fixa de abertura
  // (as demais seguem estritamente a classificação inversa do Carnaval anterior).
  if (isPreviousRankMethod) {
    openersByNight.sort((a, b) => a.night - b.night);
    return {
      day1OpenerId: openersByNight.find((o) => o.night === 1)?.schoolId ?? null,
      day2OpenerId: openersByNight.find((o) => o.night === 2)?.schoolId ?? null,
      day3OpenerId: openersByNight.find((o) => o.night === 3)?.schoolId ?? null,
      openersByNight,
    };
  }

  // 2. Caso não haja promovidas na Noite 1 e seja um save legado sem flags de movimento (modo sorteio)
  if (promotedToAssignCount === 0 && !isBottomTier && !hasAnyMovementFlag && actualNights >= 1) {
    const fallback = [...divSchools].sort((a, b) => b.lastRank - a.lastRank)[0];
    if (fallback) {
      openersByNight.push({
        night: 1,
        slotIndex: nightStartSlots[0],
        schoolId: fallback.id,
        reason: 'fallback',
        badgeLabel: 'Abertura 1º Dia',
      });
      usedIds.add(fallback.id);
    }
  }

  // 3. Noites restantes (2ª e/ou 3ª noite sem promovida, no modo sorteio): abrem as piores escolas mantidas (penúltima, antepenúltima...)
  const stayedPool = divSchools
    .filter((s) => !usedIds.has(s.id) && s.lastSeasonMovement === 'stayed')
    .sort((a, b) => b.lastRank - a.lastRank);
  const nonPromotedFallbackPool = divSchools
    .filter((s) => !usedIds.has(s.id) && s.lastSeasonMovement !== 'promoted')
    .sort((a, b) => b.lastRank - a.lastRank);

  const remainingPool = stayedPool.length > 0 ? stayedPool : nonPromotedFallbackPool;
  let poolIdx = 0;

  for (let nightIdx = Math.max(1, promotedToAssignCount); nightIdx < actualNights; nightIdx++) {
    if (nightIdx === 0) continue;
    const openerSchool = remainingPool[poolIdx++];
    if (!openerSchool) break;
    usedIds.add(openerSchool.id);
    openersByNight.push({
      night: nightIdx + 1,
      slotIndex: nightStartSlots[nightIdx],
      schoolId: openerSchool.id,
      reason: 'stayed_worst',
      badgeLabel: poolIdx === 1 ? 'Penúlt. Mantida' : `${openerSchool.lastRank}º Ant.`,
    });
  }

  openersByNight.sort((a, b) => a.night - b.night);

  const day1OpenerId = openersByNight.find((o) => o.night === 1)?.schoolId ?? null;
  const day2OpenerId = openersByNight.find((o) => o.night === 2)?.schoolId ?? null;
  const day3OpenerId = openersByNight.find((o) => o.night === 3)?.schoolId ?? null;

  return { day1OpenerId, day2OpenerId, day3OpenerId, openersByNight };
}

export function buildParadeOrderForDivision(
  division: Division,
  schools: Record<string, School>
): string[] {
  const divSchools = Object.values(schools).filter((s) => s.divisionId === division.id);
  const n = divSchools.length;
  if (n <= 1) return divSchools.map((s) => s.id);

  if (division.regulation.orderMethod === 'previous_rank') {
    // A regra de ordem por classificação anterior NÃO vale para a escola que subiu:
    // ela será SEMPRE a primeira a desfilar (abre a 1ª noite; se houver mais promovidas em múltiplas noites,
    // abrem cada noite em 1º lugar). As demais escolas preenchem as vagas restantes pela classificação inversa.
    const { openersByNight } = getParadeOrderFixedOpeners(division, schools);
    const slots: Array<string | null> = new Array(n).fill(null);
    const placedIds = new Set<string>();

    for (const op of openersByNight) {
      if (op.slotIndex >= 0 && op.slotIndex < n && !placedIds.has(op.schoolId)) {
        slots[op.slotIndex] = op.schoolId;
        placedIds.add(op.schoolId);
      }
    }

    // Eventuais promovidas excedentes (quando há mais promovidas que noites) também entram antes das mantidas
    const extraPromoted = divSchools
      .filter((s) => s.lastSeasonMovement === 'promoted' && !placedIds.has(s.id))
      .sort((a, b) => b.lastRank - a.lastRank);

    // Escolas não promovidas seguem rigorosamente a classificação anterior (pior primeiro, atual campeã fecha!)
    const nonPromoted = divSchools
      .filter((s) => s.lastSeasonMovement !== 'promoted' && !placedIds.has(s.id))
      .sort((a, b) => {
        const ga = a.lastSeasonMovement === 'relegated' ? 2 : 1;
        const gb = b.lastSeasonMovement === 'relegated' ? 2 : 1;
        if (ga !== gb) return ga - gb;
        return b.lastRank - a.lastRank;
      });

    const fillQueue = [...extraPromoted, ...nonPromoted].map((s) => s.id);
    let qIdx = 0;
    for (let i = 0; i < n; i++) {
      if (slots[i] === null && qIdx < fillQueue.length) {
        slots[i] = fillQueue[qIdx++];
      }
    }

    return slots.filter((id): id is string => id !== null);
  }

  // Sorteio oficial com posições fixas de abertura (suporta 1, 2 ou 3 noites)
  const { openersByNight } = getParadeOrderFixedOpeners(division, schools);

  const slots: Array<string | null> = new Array(n).fill(null);
  const fixedIds = new Set<string>();

  for (const op of openersByNight) {
    if (op.slotIndex >= 0 && op.slotIndex < n && !fixedIds.has(op.schoolId)) {
      slots[op.slotIndex] = op.schoolId;
      fixedIds.add(op.schoolId);
    }
  }

  const pool = shuffleArray(divSchools.filter((s) => !fixedIds.has(s.id)).map((s) => s.id));
  let p = 0;
  for (let i = 0; i < n; i++) {
    if (slots[i] === null) {
      slots[i] = pool[p++];
    }
  }

  return slots.filter((id): id is string => id !== null);
}

/**
 * Impõe automaticamente um enredo autoral concebido pelo Carnavalesco contratado da escola.
 * - No Modo Presidente (jogador e IA), o carnavalesco impõe seu enredo autoral automaticamente.
 * - Para escolas da IA (`allowAiPresidentOverride = true`), presidentes ambiciosos ou sob pressão
 *   financeira podem ocasionalmente intervir e impor um "Enredo próprio" da presidência, deixando a IA viva e competitiva.
 */
export function imposeCarnavalescoAutoredEnredo(params: {
  school: School;
  division: Division;
  year: number;
  seedOffset: number;
  usedGlobalTitles: Set<string>;
  professionals?: Record<string, Professional>;
  allowAiPresidentOverride?: boolean;
  rotationContext?: EnredoRotationContext;
}): {
  enredo: EnredoOption;
  enredoImposedBy: NonNullable<School['preparation']['enredoImposedBy']>;
  sponsorshipBonus: number;
} {
  const {
    school,
    division,
    year,
    seedOffset,
    usedGlobalTitles,
    professionals,
    allowAiPresidentOverride = false,
    rotationContext,
  } = params;

  const hiredCarn = professionals
    ? Object.values(professionals).find(
        (p) => p.schoolId === school.id && p.role === 'carnavalesco'
      )
    : undefined;
  const carnName = hiredCarn?.name ?? 'Comissão de Carnaval';
  const carnOvr = hiredCarn?.overall ?? 72;

  const basePick = pickUniqueCpuEnredo(
    school,
    year,
    seedOffset,
    usedGlobalTitles,
    division.tier,
    rotationContext
  );
  const ovrBoost = carnOvr >= 88 ? 2 : carnOvr >= 78 ? 1 : carnOvr < 65 ? -1 : 0;
  const carnEnredo: EnredoOption = {
    ...basePick,
    potencialEnredo: Math.max(60, Math.min(99, basePick.potencialEnredo + ovrBoost)),
    potencialVisual: Math.max(60, Math.min(99, basePick.potencialVisual + ovrBoost)),
  };

  if (allowAiPresidentOverride) {
    const presName = school.presidentName?.trim() || 'Presidência';
    const needsCash = school.budget < division.baseBudget * 0.28 || Boolean(school.financialCrisis);
    const lowConfidenceInCarn = school.prestige >= 76 && carnOvr < 74;
    // Hash determinístico por escola + ano para decidir se o presidente da IA intervém impondo Enredo próprio
    let h = year * 31 + seedOffset * 17;
    for (let i = 0; i < school.id.length; i++) {
      h = (h * 33 + school.id.charCodeAt(i)) % 100000;
    }
    const roll = Math.abs(h) % 100;
    const overrideChance =
      (needsCash ? 24 : 0) + (lowConfidenceInCarn ? 18 : 0) + (school.prestige >= 84 ? 10 : 6);

    if (roll < Math.min(42, overrideChance)) {
      const presPick = pickUniqueCpuEnredo(
        school,
        year,
        seedOffset + 137,
        usedGlobalTitles,
        division.tier,
        rotationContext
      );
      const chosenByPres: EnredoOption = needsCash && presPick.sponsorshipBonus <= 0
        ? {
            ...presPick,
            category: 'patrocinado',
            sponsorshipBonus: Math.max(900_000, presPick.sponsorshipBonus),
          }
        : presPick;

      return {
        enredo: chosenByPres,
        enredoImposedBy: {
          role: 'president',
          authorName: presName,
          overrodeCarnavalesco: true,
          originalCarnavalescoTitle: carnEnredo.title,
          rationale: needsCash
            ? `Presidência (${presName}) interveio para reforçar o caixa e impôs Enredo próprio, vetando "${carnEnredo.title}" sugerido por ${carnName}.`
            : `Presidência (${presName}) exerceu prerrogativa e impôs Enredo próprio, sobrepondo o tema autoral "${carnEnredo.title}" de ${carnName}.`,
        },
        sponsorshipBonus: scaleEnredoBonus(chosenByPres, division.tier),
      };
    }
  }

  return {
    enredo: carnEnredo,
    enredoImposedBy: {
      role: 'carnavalesco',
      authorName: carnName,
      overall: carnOvr,
      rationale: hiredCarn
        ? `Enredo autoral imposto automaticamente pelo(a) carnavalesco(a) ${carnName} (OVR ${carnOvr}) dentro da sua autonomia artística.`
        : `Enredo autoral definido automaticamente pela Comissão de Carnaval na ausência de carnavalesco titular.`,
    },
    sponsorshipBonus: scaleEnredoBonus(carnEnredo, division.tier),
  };
}

/**
 * Prepara automaticamente as escolas (enredo, samba, barracão e ensaios) para a temporada.
 * Se for a escola do jogador, gera apenas as 3 parcerias candidatas se ela ainda não tiver escolhido.
 */
export function prepareSchoolsForSeason(
  schools: Record<string, School>,
  divisions: Record<DivisionId, Division>,
  year: number,
  playerSchoolId: string | null,
  autoFinishCpu = false,
  retiredEnredoTitles?: string[],
  professionals?: Record<string, Professional>,
  priceIndex = 1,
  retiredSubjectKeys?: string[]
): Record<string, School> {
  const updated: Record<string, School> = {};
  const schoolList = Object.values(schools);

  // Rastreia GLOBALMENTE todos os títulos já usados + eixos temáticos ativos/descansando + distribuição por divisão
  const usedGlobalTitles = collectGlobalUsedEnredoKeys(schools, retiredEnredoTitles);
  const subjectCtx = collectGlobalUsedSubjectKeys(schools, retiredSubjectKeys);
  const divCatCache = new Map<
    string,
    { counts: Record<EnredoOption['category'], number>; divisionSize: number }
  >();
  for (const divId of Object.keys(divisions)) {
    const info = getDivisionEnredoCategoryCounts(schools, divId);
    divCatCache.set(divId, { counts: info.counts, divisionSize: info.divisionSize });
  }

  for (let i = 0; i < schoolList.length; i++) {
    const s = schoolList[i];
    const div = divisions[s.divisionId];
    const isPlayer = s.id === playerSchoolId;

    let enredo = s.preparation.enredo;
    let enredoImposedBy = s.preparation.enredoImposedBy;
    let samba = s.preparation.samba;
    let sambaCandidates = s.preparation.sambaCandidates;
    let sambaChosenByDirector = s.preparation.sambaChosenByDirector;
    let alegoriasProgress = s.preparation.alegoriasProgress;
    let fantasiasProgress = s.preparation.fantasiasProgress;
    let ensaiosCount = s.preparation.ensaiosCount;
    let patrocinioRecebido = s.preparation.patrocinioRecebido;

    if (!isPlayer) {
      if (!enredo) {
        const divTracker = divCatCache.get(s.divisionId);
        const imposed = imposeCarnavalescoAutoredEnredo({
          school: s,
          division: div,
          year,
          seedOffset: i,
          usedGlobalTitles,
          professionals,
          allowAiPresidentOverride: true,
          rotationContext: {
            activeSubjectKeys: subjectCtx.activeThisSeason,
            retiredSubjectKeys: subjectCtx.recentRetired,
            divisionCategoryCounts: divTracker?.counts,
            divisionSize: divTracker?.divisionSize ?? 12,
          },
        });
        enredo = imposed.enredo;
        enredoImposedBy = imposed.enredoImposedBy;
        patrocinioRecebido = imposed.sponsorshipBonus;
      }
      // Gera parcerias de samba-enredo vinculadas ao enredo ÚNICO da escola
      if (sambaCandidates.length === 0 || !samba) {
        sambaCandidates = generateSambaCandidates(s.id, year, s.community, div.tier, 0, enredo);
      }
      if (!samba) {
        // Diretor de Carnaval (IA) da escola conduz a escolha estratégica considerando enredo, técnica e disputa interna
        const dirDecision = chooseSambaByCarnavalDirector({
          school: s,
          division: div,
          year,
          candidates: sambaCandidates,
          enredo,
          professionals,
          priceIndex,
          isAutomatic: true,
        });
        if (dirDecision) {
          samba = dirDecision.chosen;
          sambaChosenByDirector = {
            directorName: dirDecision.directorName,
            directorOverall: dirDecision.directorOverall,
            isInterim: dirDecision.isInterim,
            rationale: dirDecision.rationale,
            isAutomatic: true,
          };
        } else {
          samba = sambaCandidates[0] ?? null;
        }
      }
      if (!autoFinishCpu) {
        // Início de temporada (Março): barracões da IA começam no estágio inicial de planejamento artístico
        // e vão avançar mês a mês de forma viva e competitiva pelo motor runMonthlyAiBarracaoTick!
        alegoriasProgress = Math.max(alegoriasProgress, 4 + (hashSimple(`init-aleg-${year}-${s.id}`) % 8));
        fantasiasProgress = Math.max(fantasiasProgress, 4 + (hashSimple(`init-fant-${year}-${s.id}`) % 8));
      } else {
        const budgetHealth = Math.min(1.18, Math.max(0.35, s.annualRevenue / Math.max(1, div.baseBudget)));
        const cashHealth = s.budget > s.annualRevenue * 0.65 ? 1.06 : s.budget < 0 ? 0.88 : 1.0;
        const crisisFactor = s.financialCrisis
          ? 1 - s.financialCrisis.barracaoDelayPct / 100
          : 1;
        const infraBarracao = s.infrastructure?.barracaoLevel ?? 2;
        const infraQuadra = s.infrastructure?.quadraLevel ?? 2;

        // Perfis competitivos dinâmicos da IA:
        const isContender =
          s.lastRank <= 3 || (div.tier === 1 && s.prestige >= 85) || Boolean(s.patronId);
        const isBounceBack = s.lastSeasonMovement === 'relegated' && s.prestige >= 68;
        const isCompensatoryPressure = (div.regulation.compensatoryRelegationAdded ?? 0) > 0;
        const isSurvivalFocus =
          s.lastSeasonMovement === 'promoted' ||
          s.lastRank >= Math.max(4, div.regulation.targetSchoolCount - 3) ||
          (isCompensatoryPressure && s.lastRank >= 6);

        const contenderBoost = isContender ? 6 : isBounceBack ? 5 : 0;
        const infraAlegBoost = (infraBarracao - 2) * 2.4;
        const infraEnsaioBoost = (infraQuadra - 2) * 0.55;
        const survivalEnsaioBoost = isSurvivalFocus ? 2.2 : isCompensatoryPressure ? 1.1 : 0;
        const comebackIntensity = s.relegationComebackPlan?.intensity;
        const comebackPrepBoost =
          comebackIntensity === 'total' ? 9 : comebackIntensity === 'competitivo' ? 5 : 0;
        const comebackEnsaioBoost =
          comebackIntensity === 'total' ? 2.2 : comebackIntensity === 'competitivo' ? 1.1 : 0;

        // Em crise de caixa sem inadimplência grave, escola enxuga alegorias para salvar fantasias e ensaios
        const tightCashTradeoff = s.budget < s.annualRevenue * 0.12 && !s.financialCrisis;

        const targetAleg = Math.min(
          100,
          Math.max(
            32,
            Math.round(
              (66 +
                budgetHealth * 18 +
                contenderBoost +
                comebackPrepBoost +
                infraAlegBoost +
                (tightCashTradeoff ? -5 : 0) +
                Math.random() * 11) *
                cashHealth *
                crisisFactor
            )
          )
        );
        const targetFant = Math.min(
          100,
          Math.max(
            36,
            Math.round(
              (68 +
                budgetHealth * 17 +
                contenderBoost +
                comebackPrepBoost +
                infraAlegBoost * 0.7 +
                (isSurvivalFocus ? 3 : 0) +
                Math.random() * 10) *
                cashHealth *
                crisisFactor
            )
          )
        );
        const targetEnsaios = Math.min(
          12,
          Math.max(
            2,
            Math.round(
              (4.5 +
                (s.community / 100) * 4.5 +
                infraEnsaioBoost +
                survivalEnsaioBoost +
                comebackEnsaioBoost +
                (isContender ? 1.2 : 0) +
                Math.random() * 1.8) *
                (s.financialCrisis ? 0.72 : 1)
            )
          )
        );
        alegoriasProgress = s.financialCrisis
          ? Math.min(targetAleg, Math.max(30, alegoriasProgress > 0 ? Math.min(alegoriasProgress + 12, targetAleg) : targetAleg))
          : Math.max(alegoriasProgress, targetAleg);
        fantasiasProgress = s.financialCrisis
          ? Math.min(targetFant, Math.max(30, fantasiasProgress > 0 ? Math.min(fantasiasProgress + 12, targetFant) : targetFant))
          : Math.max(fantasiasProgress, targetFant);
        ensaiosCount = s.financialCrisis
          ? Math.min(ensaiosCount > 0 ? ensaiosCount : targetEnsaios, targetEnsaios)
          : Math.max(ensaiosCount, targetEnsaios);
      }
    } else if (sambaCandidates.length === 0) {
      sambaCandidates = generateSambaCandidates(s.id, year, s.community, div.tier, 0, enredo);
    }

    updated[s.id] = {
      ...s,
      preparation: {
        ...s.preparation,
        enredo,
        enredoImposedBy,
        samba,
        sambaCandidates,
        sambaChosenByDirector,
        alegoriasProgress,
        fantasiasProgress,
        ensaiosCount,
        patrocinioRecebido,
      },
    };
  }

  return updated;
}

/**
 * Motor mensal vivo de movimentação nos barracões e quadras das escolas controladas pela IA.
 * Cada carnavalesco virtual conduz enredo, cronograma de alegorias/fantasias, gastos reais de barracão
 * e ensaios mês a mês (Abril a Fevereiro), reagindo a orçamento, infraestrutura, pressão da tabela e crises!
 */
export function runMonthlyAiBarracaoTick(state: GameState, monthIdx: number): GameState {
  if (state.phase !== 'preparation' || monthIdx < 2 || monthIdx > 12) return state;

  const priceIndex = getPriceIndex(state);
  const playerSchoolId =
    state.directorMode || state.presidency?.councilOppositionMode ? null : state.playerSchoolId;
  const nextSchools: Record<string, School> = { ...state.schools };
  const addedNews: MarketNewsItem[] = [];

  // Indexa carnavalesco e diretor de carnaval por escola para leitura rápida O(1)
  const carnBySchool = new Map<string, Professional>();
  const dirBySchool = new Map<string, Professional>();
  for (const pro of Object.values(state.professionals)) {
    if (!pro.schoolId) continue;
    if (pro.role === 'carnavalesco') carnBySchool.set(pro.schoolId, pro);
    else if (pro.role === 'diretor_carnaval') dirBySchool.set(pro.schoolId, pro);
  }

  const usedGlobalTitles = collectGlobalUsedEnredoKeys(state.schools, state.retiredEnredoTitles);
  const subjectCtx = collectGlobalUsedSubjectKeys(state.schools, state.retiredSubjectKeys);
  const divCatCache = new Map<
    string,
    { counts: Record<EnredoOption['category'], number>; divisionSize: number }
  >();
  for (const divId of Object.keys(state.divisions)) {
    const info = getDivisionEnredoCategoryCounts(state.schools, divId);
    divCatCache.set(divId, { counts: info.counts, divisionSize: info.divisionSize });
  }
  const allSchools = Object.values(state.schools);
  let headlineCount = 0;

  for (let idx = 0; idx < allSchools.length; idx++) {
    const s = allSchools[idx];
    if (s.id === playerSchoolId) continue;
    const div = state.divisions[s.divisionId];
    if (!div) continue;

    const carn = carnBySchool.get(s.id);
    const dir = dirBySchool.get(s.id);
    const carnOvr = carn?.overall ?? Math.max(58, s.prestige - 8);
    const dirOvr = dir?.overall ?? Math.max(58, s.prestige - 6);
    const carnLuxo = carn?.attributes?.luxo ?? carnOvr;
    const carnCusto = carn?.attributes?.custoBeneficio ?? carnOvr;
    const barracaoLvl = s.infrastructure?.barracaoLevel ?? 2;
    const quadraLvl = s.infrastructure?.quadraLevel ?? 2;

    const prep = { ...s.preparation };
    let nextBudget = s.budget;

    // 1. Garantia de Enredo imposto pelo Carnavalesco virtual (Abril–Maio) com rotatividade competitiva
    if (!prep.enredo && monthIdx >= 3) {
      const divTracker = divCatCache.get(s.divisionId);
      const imposed = imposeCarnavalescoAutoredEnredo({
        school: s,
        division: div,
        year: state.year,
        seedOffset: idx + monthIdx * 13,
        usedGlobalTitles,
        professionals: state.professionals,
        allowAiPresidentOverride: true,
        rotationContext: {
          activeSubjectKeys: subjectCtx.activeThisSeason,
          retiredSubjectKeys: subjectCtx.recentRetired,
          divisionCategoryCounts: divTracker?.counts,
          divisionSize: divTracker?.divisionSize ?? 12,
        },
      });
      prep.enredo = imposed.enredo;
      prep.enredoImposedBy = imposed.enredoImposedBy;
      prep.patrocinioRecebido = imposed.sponsorshipBonus;
      nextBudget += imposed.sponsorshipBonus;
    }

    // 2. Gera parcerias de samba-enredo e conduz eliminatórias (Julho–Outubro)
    if (prep.enredo && prep.sambaCandidates.length === 0 && monthIdx >= 4) {
      prep.sambaCandidates = generateSambaCandidates(
        s.id,
        state.year,
        s.community,
        div.tier,
        0,
        prep.enredo
      );
    }
    if (prep.enredo && !prep.samba && monthIdx >= 5) {
      const pickThreshold = monthIdx >= 8 ? 1.0 : monthIdx === 7 ? 0.65 : monthIdx === 6 ? 0.35 : 0.18;
      if (Math.random() <= pickThreshold) {
        const dirDecision = chooseSambaByCarnavalDirector({
          school: s,
          division: div,
          year: state.year,
          candidates: prep.sambaCandidates,
          enredo: prep.enredo,
          professionals: state.professionals,
          priceIndex,
          isAutomatic: true,
        });
        if (dirDecision) {
          prep.samba = dirDecision.chosen;
          prep.sambaChosenByDirector = {
            directorName: dirDecision.directorName,
            directorOverall: dirDecision.directorOverall,
            isInterim: dirDecision.isInterim,
            rationale: dirDecision.rationale,
            isAutomatic: true,
          };
        }
      }
    }

    // 3. Movimentação mensal real nos barracões (alegorias e fantasias + gasto efetivo)
    const isContender =
      s.lastRank <= 3 || (div.tier === 1 && s.prestige >= 84) || Boolean(s.patronId);
    const isUrgentSurvival =
      s.lastSeasonMovement === 'promoted' ||
      s.lastSeasonMovement === 'relegated' ||
      s.lastRank >= Math.max(4, div.regulation.targetSchoolCount - 3) ||
      (div.regulation.compensatoryRelegationAdded ?? 0) > 0;

    const crisisDrag =
      s.financialCrisis && !s.financialCrisis.settled
        ? Math.max(0.42, 1 - s.financialCrisis.barracaoDelayPct / 100)
        : 1.0;

    // Fases de ritmo do barracão: Abr–Jul (protótipos/ferragens), Ago–Nov (produção pesada), Dez–Fev (acabamento/sprint)
    const phaseBaseGain =
      monthIdx <= 4
        ? 4.2
        : monthIdx <= 6
          ? 7.2
          : monthIdx <= 9
            ? 10.6
            : monthIdx <= 11
              ? 12.2
              : 13.5;

    const carnFactor = 0.78 + (carnOvr / 100) * 0.42; // 0.99..1.20
    const infraFactor = 0.92 + (barracaoLvl - 1) * 0.065; // 0.92..1.18
    const urgencyFactor = isContender ? 1.12 : isUrgentSurvival ? 1.07 : 1.0;
    const cashRatio = nextBudget / Math.max(1, div.baseBudget);
    const fundingFactor =
      cashRatio >= 0.45
        ? 1.10
        : cashRatio >= 0.15
          ? 1.0
          : cashRatio >= 0
            ? 0.86
            : 0.68;

    // Evento orgânico de barracão (mutirão/adiantamento ou atraso de fornecedor)
    const roll = Math.random();
    let eventMult = 1.0;
    if (roll < 0.045 && crisisDrag >= 0.9 && monthIdx >= 6) {
      eventMult = 1.32;
      if (div.tier <= 2 && headlineCount < 2 && monthIdx >= 8) {
        headlineCount++;
        addedNews.push({
          id: `news_ai_barr_sprint_${state.year}_${monthIdx}_${s.id}`,
          year: state.year,
          city: s.city,
          type: 'regulation',
          headline: `Barracão acelerado: ${carn?.name ?? 'comissão'} adianta carros da ${s.shortName}`,
          detail: `Com trabalho intenso em ${s.neighborhood}, a escola avançou forte nas alegorias e fantasias rumo à avenida.`,
        });
      }
    } else if (roll > 0.965 && monthIdx >= 7 && monthIdx <= 11 && !isContender) {
      eventMult = 0.62;
      if (div.tier <= 2 && headlineCount < 2) {
        headlineCount++;
        addedNews.push({
          id: `news_ai_barr_delay_${state.year}_${monthIdx}_${s.id}`,
          year: state.year,
          city: s.city,
          type: 'regulation',
          headline: `Sinal amarelo no barracão da ${s.shortName}: atraso na entrega de materiais`,
          detail: `${carn?.name ?? 'Carnavalesco'} reorganiza o cronograma de alegorias e fantasias para evitar correria em Fevereiro.`,
        });
      }
    }

    const boardEffects = computeSchoolBoardEffects(s);
    const alegGain = Math.max(
      1,
      Math.round(
        phaseBaseGain *
          carnFactor *
          infraFactor *
          urgencyFactor *
          fundingFactor *
          crisisDrag *
          eventMult *
          boardEffects.barracaoEfficiencyMult *
          (0.88 + (carnLuxo / 100) * 0.16) *
          (0.88 + Math.random() * 0.24)
      )
    );
    const fantGain = Math.max(
      1,
      Math.round(
        phaseBaseGain *
          carnFactor *
          (0.94 + (barracaoLvl - 1) * 0.05) *
          urgencyFactor *
          fundingFactor *
          crisisDrag *
          eventMult *
          boardEffects.barracaoEfficiencyMult *
          (0.90 + Math.random() * 0.22)
      )
    );

    const prevAleg = prep.alegoriasProgress;
    const prevFant = prep.fantasiasProgress;
    // Crise financeira ativa limita o teto atingível no barracão
    const progressCap =
      s.financialCrisis && !s.financialCrisis.settled
        ? Math.max(48, Math.round(100 - s.financialCrisis.barracaoDelayPct * 0.8))
        : 100;

    prep.alegoriasProgress = Math.min(progressCap, prevAleg + alegGain);
    prep.fantasiasProgress = Math.min(progressCap, prevFant + fantGain);

    // Gasto mensal proporcional no barracão (descontado do caixa de forma sustentável, respeitando custo-benefício do carnavalesco)
    const gainedAvg = (prep.alegoriasProgress - prevAleg + (prep.fantasiasProgress - prevFant)) / 2;
    if (gainedAvg > 0) {
      const efficiencyDiscount = 1.08 - (carnCusto / 100) * 0.18; // bom custo-benefício economiza até 10%
      const rawSpend = Math.round(
        div.baseBudget * 0.0055 * gainedAvg * priceIndex * efficiencyDiscount
      );
      const maxMonthlySpend =
        nextBudget > 0 ? Math.min(rawSpend, Math.round(nextBudget * 0.24)) : Math.round(rawSpend * 0.35);
      const actualSpend = Math.max(0, maxMonthlySpend);
      prep.investimentoBarracao = (prep.investimentoBarracao ?? 0) + actualSpend;
      nextBudget -= actualSpend;
    }

    // 4. Ensaios de quadra e rua conduzidos pelo Diretor de Carnaval (Setembro–Fevereiro)
    if (monthIdx >= 7 && prep.ensaiosCount < 12) {
      const ensaioProb = Math.min(
        0.98,
        (monthIdx >= 10 ? 0.85 : 0.56) +
          (dirOvr / 100) * 0.16 +
          (quadraLvl - 2) * 0.05 +
          (isUrgentSurvival ? 0.08 : 0)
      );
      if (Math.random() < ensaioProb) {
        const step =
          monthIdx >= 10 && (isContender || s.community >= 80 || Math.random() < 0.45) ? 2 : 1;
        const maxEnsaios = s.financialCrisis && !s.financialCrisis.settled ? 9 : 12;
        prep.ensaiosCount = Math.min(maxEnsaios, prep.ensaiosCount + step);
      }
    }

    nextSchools[s.id] = {
      ...s,
      budget: Math.round(nextBudget),
      preparation: prep,
    };
  }

  return {
    ...state,
    schools: nextSchools,
    news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
  };
}

export function createInitialGameState(): GameState {
  const year = 2027;
  const divisions: Record<DivisionId, Division> = structuredClone(INITIAL_DIVISIONS);
  let schools = buildInitialSchools();
  const professionals = buildInitialProfessionals(schools);

  for (const divId of Object.keys(divisions) as DivisionId[]) {
    divisions[divId].paradeOrder = buildParadeOrderForDivision(divisions[divId], schools);
  }

  // Inicia a temporada em Março com enredos/planejamento inicial — barracões avançam mês a mês via IA viva!
  schools = prepareSchoolsForSeason(schools, divisions, year, null, false, undefined, professionals, 1);
  // Inicializa estrutura administrativa interna (Vice-Presidência, Direção Executiva, Conselho e Secretaria) em todas as escolas
  ensureAllSchoolInternalBoards(schools, divisions, year);
  schools = ensureAllSchoolsPresidentHistory(schools, year);

  const raw: GameState = {
    version: 2,
    year,
    week: 1,
    phase: 'preparation',
    playerSchoolId: null,
    directorMode: false,
    selectedCity: 'RJ',
    selectedDivisionId: 'RJ_ESPECIAL',
    leagues: structuredClone(LEAGUES),
    divisions,
    schools,
    professionals,
    currentResults: {},
    apuracaoCompleted: {},
    history: [],
    news: [
      {
        id: 'news_welcome_2027',
        year,
        city: 'RJ',
        type: 'regulation',
        headline: 'Carnaval 2027 aberto na Sapucaí e no Anhembi',
        detail:
          'Viradouro (RJ, 4º título) e Mocidade Alegre (SP, 13º título) defendem suas coroas. União de Maricá, Tucuruvi e Pérola Negra sobem à elite!',
      },
    ],
    lastSavedAt: new Date().toISOString(),
  };

  const initialized = ensureGenerationalMetadata(
    ensureCarnavalescoGenerationState(
      ensureMspbAcademiesState(
        ensureCarnavalescoHistoriesState(
          syncAllSchoolsAlegoriasByCarnavalesco(
            seedInitialAiQuadraDynamics(
              ensureEconomyState(
                ensurePatronsState(ensureSchoolsFinanceState(ensureCouncilsState(ensureDivisionFundsState(raw))))
              )
            )
          )
        )
      )
    )
  );
  return runMathematicalHomeostasis(initialized, 'init').nextState;
}

/**
 * Simula todas as 12 divisões que ainda não foram simuladas e muda para a fase de apuração.
 */
export function startApuracaoPhase(state: GameState): GameState {
  // Fecha obrigações pendentes da caixinha da liga antes de simular os desfiles
  const { nextState: afterFund } = processMonthlyCaixinha(state, 12, true);

  // Sincroniza rebaixamento compensatório e zona de corte em TODAS as divisões antes da apuração
  // (garante readequação automática pós-virada de mesa mesmo após acordos ou saves carregados)
  const afterSync = syncAllDivisionsCompensatoryRelegation(afterFund, { emitNews: false });

  // Garante que a escola do jogador tenha enredo e samba mínimos caso avance direto
  const priceIndex = getPriceIndex(afterSync);
  const playerIsExecutive =
    !afterSync.directorMode &&
    afterSync.playerRole !== 'carnavalesco' &&
    !afterSync.presidency?.councilOppositionMode;
  const preppedSchools = prepareSchoolsForSeason(
    afterSync.schools,
    afterSync.divisions,
    afterSync.year,
    playerIsExecutive ? afterSync.playerSchoolId : null,
    true,
    afterSync.retiredEnredoTitles,
    afterSync.professionals,
    priceIndex,
    afterSync.retiredSubjectKeys
  );

  if (afterSync.playerSchoolId && !afterSync.directorMode) {
    const ps = preppedSchools[afterSync.playerSchoolId];
    if (ps) {
      const div = afterSync.divisions[ps.divisionId];
      if (!ps.preparation.enredo) {
        const globalUsed = collectGlobalUsedEnredoKeys(
          preppedSchools,
          afterSync.retiredEnredoTitles,
          ps.id
        );
        const subjCtx = collectGlobalUsedSubjectKeys(
          preppedSchools,
          afterSync.retiredSubjectKeys,
          ps.id
        );
        const divInfo = getDivisionEnredoCategoryCounts(preppedSchools, ps.divisionId, ps.id);
        ps.preparation.enredo = pickUniqueCpuEnredo(ps, afterSync.year, 0, globalUsed, div.tier, {
          activeSubjectKeys: subjCtx.activeThisSeason,
          retiredSubjectKeys: subjCtx.recentRetired,
          divisionCategoryCounts: divInfo.counts,
          divisionSize: divInfo.divisionSize,
        });
      }
      if (!ps.preparation.samba) {
        const cands =
          ps.preparation.sambaCandidates.length > 0
            ? ps.preparation.sambaCandidates
            : generateSambaCandidates(ps.id, afterSync.year, ps.community, div.tier, 0, ps.preparation.enredo);
        ps.preparation.sambaCandidates = cands;
        const dirPick = chooseSambaByCarnavalDirector({
          school: ps,
          division: div,
          year: afterSync.year,
          candidates: cands,
          enredo: ps.preparation.enredo,
          professionals: afterSync.professionals,
          recommendedSambaId: afterSync.carnavalescoCareer?.barracaoPlan?.recommendedSambaId ?? null,
          priceIndex,
          isAutomatic: true,
        });
        if (dirPick) {
          ps.preparation.samba = dirPick.chosen;
          ps.preparation.sambaChosenByDirector = {
            directorName: dirPick.directorName,
            directorOverall: dirPick.directorOverall,
            isInterim: dirPick.isInterim,
            rationale: dirPick.rationale,
            isAutomatic: true,
          };
        } else {
          ps.preparation.samba = cands[0];
        }
      }
    }
  }

  // Garante que o Ranking YouTube de Janeiro esteja publicado caso o jogador tenha avançado direto para a apuração
  const preSimState = publishJanuaryYoutubeSambaRankings({
    ...afterSync,
    schools: preppedSchools,
  }).nextState;

  const currentResults: Partial<Record<DivisionId, SchoolParadeResult[]>> = {
    ...preSimState.currentResults,
  };
  let workingSchools = preSimState.schools;
  let workingPatrons = preSimState.patrons ?? {};
  const addedPatronIncidents = [...(preSimState.patronIncidents ?? [])];
  const patronNews: MarketNewsItem[] = [];

  for (const divId of Object.keys(preSimState.divisions) as DivisionId[]) {
    if (!currentResults[divId]) {
      let simulated = simulateDivisionParades(
        preSimState.divisions[divId],
        workingSchools,
        preSimState.professionals,
        { ...preSimState, schools: workingSchools, patrons: workingPatrons }
      );
      // Somente contraventores (IA) podem tentar influenciar notas na apuração (com risco de MP)
      const interf = applyPatronParadeInterference(
        { ...preSimState, schools: workingSchools, patrons: workingPatrons },
        divId,
        simulated
      );
      if (interf.incidents.length > 0) {
        const d = preSimState.divisions[divId];
        const holdingProtected = getDivisionHoldingMemberIds(preSimState, divId);
        const altaCupulaProtected = getAltaCupulaProtectedSchoolIds(preSimState, divId);
        const combinedProtected = new Set<string>([...holdingProtected, ...altaCupulaProtected]);
        simulated = calibrateDivisionResultsMathematically(
          interf.results,
          d,
          interf.schools,
          combinedProtected
        );
        simulated = applyAltaCupulaModToDivisionResults(
          simulated,
          d,
          preSimState,
          holdingProtected
        );
        workingSchools = interf.schools;
        workingPatrons = interf.patrons;
        addedPatronIncidents.unshift(...interf.incidents);
        patronNews.push(...interf.news);
      }
      currentResults[divId] = simulated;
    }
  }

  return {
    ...preSimState,
    phase: 'apuracao',
    schools: workingSchools,
    patrons: Object.keys(workingPatrons).length > 0 ? workingPatrons : preSimState.patrons,
    patronIncidents: addedPatronIncidents.slice(0, 40),
    currentResults,
    news: patronNews.length > 0 ? [...patronNews, ...preSimState.news].slice(0, 60) : preSimState.news,
    lastSavedAt: new Date().toISOString(),
  };
}

function buildDivisionHistoryEntry(
  year: number,
  division: Division,
  results: SchoolParadeResult[],
  schools: Record<string, School>,
  state: GameState
): SeasonDivisionHistory {
  const league = state.leagues[division.leagueId];
  const champ = results[0];
  const runner = results[1] ?? results[0];

  const awards: DivisionAward[] = ALL_QUESITOS.map((qId) => {
    const best = [...results].sort((a, b) => {
      const diff = (b.quesitos[qId]?.validSum ?? 0) - (a.quesitos[qId]?.validSum ?? 0);
      if (diff !== 0) return diff;
      return b.finalTotalTenths - a.finalTotalTenths;
    })[0];
    return {
      quesitoId: qId,
      schoolId: best.schoolId,
      schoolName: schools[best.schoolId]?.shortName ?? best.schoolId,
      validSum: best.quesitos[qId]?.validSum ?? 0,
    };
  });

  return {
    year,
    divisionId: division.id,
    divisionName: division.name,
    city: division.city,
    leagueAcronym: league.acronym,
    championId: champ.schoolId,
    championName: schools[champ.schoolId]?.name ?? champ.schoolId,
    championEnredo: champ.enredoTitle,
    championScore: champ.finalTotalTenths,
    runnerUpId: runner.schoolId,
    runnerUpName: schools[runner.schoolId]?.name ?? runner.schoolId,
    runnerUpScore: runner.finalTotalTenths,
    promotedIds: results
      .filter((r) => (division.tier > 1 && r.status === 'champion') || r.status === 'promoted')
      .map((r) => r.schoolId),
    relegatedIds: results.filter((r) => r.status === 'relegated').map((r) => r.schoolId),
    standings: results.map((r) => {
      const sch = schools[r.schoolId];
      const schoolPros = Object.values(state.professionals).filter((p) => p.schoolId === r.schoolId);
      const segments: Partial<Record<StaffRole, string>> = {};
      for (const pro of schoolPros) {
        segments[pro.role] = pro.name;
      }
      const carnPro = schoolPros.find((p) => p.role === 'carnavalesco');

      const gabaritoQuesitos: typeof ALL_QUESITOS = [];
      let weakestQuesito: { quesitoId: (typeof ALL_QUESITOS)[number]; lostTenths: number } | null = null;
      for (const q of Object.values(r.quesitos ?? {})) {
        const validCount = (q.scores ?? []).filter((s) => !s.discarded).length;
        const maxPossible = validCount * 100;
        if (maxPossible > 0) {
          if (q.validSum >= maxPossible) {
            gabaritoQuesitos.push(q.quesitoId);
          } else {
            const lost = maxPossible - q.validSum;
            if (!weakestQuesito || lost > weakestQuesito.lostTenths) {
              weakestQuesito = { quesitoId: q.quesitoId, lostTenths: lost };
            }
          }
        }
      }

      const awardsWon = awards
        .filter((a) => a.schoolId === r.schoolId)
        .map((a) => a.quesitoId);

      const incidents = (r.incidents ?? [])
        .slice(0, 4)
        .map((inc) => `${inc.title}${inc.description ? `: ${inc.description}` : ''}`);

      return {
        schoolId: r.schoolId,
        schoolName: sch?.shortName ?? r.schoolId,
        rank: r.rank,
        finalTotalTenths: r.finalTotalTenths,
        totalPenaltyTenths: r.totalPenaltyTenths,
        isTied: r.isTied,
        status: r.status,
        carnavalescoName: carnPro?.name,
        enredoTitle: r.enredoTitle,
        paradeDetails: {
          enredoCategory: sch?.preparation?.enredo?.category,
          enredoSynopsis: sch?.preparation?.enredo?.synopsis?.slice(0, 260),
          sambaComposers: r.sambaComposers || sch?.preparation?.samba?.composers,
          sambaExcerpt: sch?.preparation?.samba?.excerpt?.slice(0, 180),
          alegoriasProgress: sch?.preparation?.alegoriasProgress,
          fantasiasProgress: sch?.preparation?.fantasiasProgress,
          alegoriasPlanned: sch?.preparation?.alegoriasPlanned,
          ensaiosCount: sch?.preparation?.ensaiosCount,
          investimentoBarracao: sch?.preparation?.investimentoBarracao,
          patrocinioRecebido: sch?.preparation?.patrocinioRecebido,
          paradeNight: r.paradeNight,
          paradeSlot: r.paradeSlot,
          segments,
          gabaritoQuesitos,
          weakestQuesito,
          incidents,
          tiebreakerDetail: r.tiebreakerDetail,
          awardsWon,
        },
      };
    }),
    awards,
    awardLabel: league.awardName,
  };
}

/**
 * Conclui a apuração da temporada atual, registra os troféus no histórico e entra
 * na entressafra (onde o Conselho Arbitral pode alterar o regulamento livremente).
 */
export function finalizeSeasonToOffseason(state: GameState): GameState {
  const working = state.phase === 'preparation' ? startApuracaoPhase(state) : state;
  const schools: Record<string, School> = structuredClone(working.schools);
  const newHistoryEntries: SeasonDivisionHistory[] = [];
  const newNews: MarketNewsItem[] = [];

  for (const divId of Object.keys(working.divisions) as DivisionId[]) {
    const div = working.divisions[divId];
    const results = working.currentResults[divId];
    if (!results || results.length === 0) continue;

    // Evita duplicar histórico se já registrado
    const alreadyRecorded = working.history.some(
      (h) => h.year === working.year && h.divisionId === divId
    );
    if (!alreadyRecorded) {
      const entry = buildDivisionHistoryEntry(working.year, div, results, schools, working);
      newHistoryEntries.push(entry);

      // Atualiza títulos, prestígio e histórico de enredos + carnavalescos
      for (const r of results) {
        const s = schools[r.schoolId];
        if (!s) continue;
        s.lastRank = r.rank;
        const prevEnrHist = s.enredoHistory ?? [];
        if (!prevEnrHist.some((eh) => eh.year === working.year)) {
          const carn = Object.values(working.professionals).find(
            (p) => p.schoolId === s.id && p.role === 'carnavalesco'
          );
          s.enredoHistory = [
            {
              year: working.year,
              enredoId: s.preparation.enredo?.id ?? `enr_${working.year}_${s.id}`,
              title: s.preparation.enredo?.title ?? r.enredoTitle ?? 'Desfile Oficial',
              category: s.preparation.enredo?.category ?? 'historico',
              divisionId: div.id,
              divisionName: div.shortName,
              rank: r.rank,
              carnavalescoName: carn?.name,
              presidentName: s.presidentName,
            },
            ...prevEnrHist,
          ].slice(0, 20);
        }
        const baseInf = s.politicalInfluence ?? Math.min(95, Math.max(25, Math.round(s.prestige * 0.72)));
        const cleanBonus = r.totalPenaltyTenths === 0 ? 1 : 0;
        if (r.rank === 1) {
          s.presidentHistory = recordSchoolPresidentTitle(s, working.year);
          if (div.tier === 1) {
            s.historicalTitles += 1;
            s.prestige = Math.min(99, s.prestige + 2);
            s.community = Math.min(99, s.community + 2);
            s.politicalInfluence = Math.min(100, baseInf + 5 + cleanBonus);
            newNews.push({
              id: `news_champ_${working.year}_${divId}_${s.id}`,
              year: working.year,
              city: div.city,
              type: 'title',
              headline: `${s.shortName} é campeã do ${div.shortName} (${working.year})!`,
              detail: `Conquistou o título com ${formatTenths(r.finalTotalTenths)} pontos e o enredo "${r.enredoTitle}".`,
            });
          } else {
            s.accessTitles += 1;
            s.prestige = Math.min(96, s.prestige + 2);
            s.politicalInfluence = Math.min(100, baseInf + 4 + cleanBonus);
          }
        } else if (r.status === 'relegated') {
          s.prestige = Math.max(30, s.prestige - 3);
          s.community = Math.max(40, s.community - 2);
          s.politicalInfluence = Math.max(15, baseInf - 6);
        } else if (r.rank <= 3) {
          s.prestige = Math.min(99, s.prestige + 1);
          s.politicalInfluence = Math.min(100, baseInf + 2 + cleanBonus);
        } else if (cleanBonus > 0) {
          s.politicalInfluence = Math.min(100, baseInf + cleanBonus);
        }

        // Afirmação no Grupo Superior: escola recém-promovida que se mantém (ou fecha metade de cima) recupera prestígio e moral política
        if (s.promotionAdaptation && !s.promotionAdaptation.settled) {
          if (r.status === 'relegated') {
            s.promotionAdaptation = null;
          } else {
            const topHalf = r.rank <= Math.ceil(results.length * 0.5);
            const strongDebut = r.rank <= Math.max(4, Math.ceil(results.length * 0.35));
            const nextSeasons = (s.promotionAdaptation.seasonsInTier ?? 1) + 1;
            const prestigeRecovery = strongDebut ? 6 : topHalf ? 4 : 2;
            const influenceRecovery = strongDebut ? 8 : topHalf ? 5 : 3;
            s.prestige = Math.min(98, s.prestige + prestigeRecovery);
            s.politicalInfluence = Math.min(
              100,
              (s.politicalInfluence ?? baseInf) + influenceRecovery
            );
            const nowSettled = topHalf || nextSeasons >= 3;
            s.promotionAdaptation = {
              ...s.promotionAdaptation,
              seasonsInTier: nextSeasons,
              settled: nowSettled,
            };
            if (nowSettled && (div.tier <= 2 || s.id === working.playerSchoolId)) {
              newNews.push({
                id: `news_adapt_ok_${working.year}_${s.id}`,
                year: working.year,
                city: div.city,
                type: 'regulation',
                headline: `${s.shortName} se afirma no ${div.shortName} (${r.rank}º) e reconquista prestígio na cúpula`,
                detail: `Após subir do ${s.promotionAdaptation.fromDivisionName} com perda de influência inicial, a escola garantiu permanência sólida e recuperou +${prestigeRecovery} prestígio e +${influenceRecovery} influência política.`,
              });
            }
          }
        }

        // Memória positiva dos jurados pelos próximos 4 Carnavais quando a escola tira boas notas na apuração
        const validGradesPerQuesito = Math.max(
          1,
          div.regulation.judgeCount -
            (div.regulation.discardRule === 'highest_and_lowest'
              ? 2
              : div.regulation.discardRule === 'lowest'
                ? 1
                : 0)
        );
        const avgGradeTenths = r.totalValidTenths / (ALL_QUESITOS.length * validGradesPerQuesito);
        const topImpressionCut = Math.max(3, Math.ceil(results.length * 0.35));
        const earnedGoodImpression =
          r.status !== 'relegated' && (r.rank <= topImpressionCut || avgGradeTenths >= 98.5);
        const prevImpression = (s.judgeGoodImpressionHistory ?? []).filter(
          (entry) => entry.year >= working.year - 3 && entry.year !== working.year
        );
        if (earnedGoodImpression) {
          const bonusStrength =
            r.rank === 1
              ? 0.85
              : r.rank <= 3
                ? 0.68
                : r.rank <= topImpressionCut
                  ? 0.52
                  : 0.40;
          s.judgeGoodImpressionHistory = [
            {
              year: working.year,
              divisionId: div.id,
              avgGradeTenths: Number(avgGradeTenths.toFixed(2)),
              rank: r.rank,
              bonusStrength,
            },
            ...prevImpression,
          ].slice(0, 4);
        } else {
          s.judgeGoodImpressionHistory = prevImpression;
        }
      }
    }
  }

  const completedMap: Partial<Record<DivisionId, boolean>> = {};
  for (const divId of Object.keys(working.divisions) as DivisionId[]) {
    completedMap[divId] = true;
  }

  let offseasonState: GameState = {
    ...working,
    phase: 'offseason',
    schools,
    apuracaoCompleted: completedMap,
    // Mantém até 2.500 registros detalhados (~250 temporadas completas) sem estourar armazenamento em jogos infinitos;
    // os títulos históricos e de acesso das escolas continuam acumulando permanentemente sem limite.
    history: [...newHistoryEntries, ...working.history].slice(0, 2500),
    news: [...newNews, ...working.news].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };

  // Coalizão de coirmãs aliadas (IA): se uma escola rebaixada tiver >= 3 coirmãs aliadas na divisão
  // e o jogador NÃO for presidente nessa divisão, as aliadas convocam plenária de virada de mesa!
  const playerPresDivId =
    !offseasonState.directorMode &&
    offseasonState.playerRole !== 'carnavalesco' &&
    offseasonState.playerSchoolId
      ? offseasonState.schools[offseasonState.playerSchoolId]?.divisionId
      : null;

  for (const divId of Object.keys(offseasonState.divisions) as DivisionId[]) {
    if (divId === playerPresDivId) continue;
    const div = offseasonState.divisions[divId];
    if (!div || div.regulation.viradaDeMesaActive) continue;
    const threatenedBig = getThreatenedBigSchools(offseasonState, divId).filter(
      (s) => canSchoolRequestViradaDeMesa(offseasonState, divId, s.id).allowed
    );
    const holdingPlan = evaluateHoldingPlenaryProtection(offseasonState, divId, threatenedBig);
    const coal = findAlliedRelegatedCoalition(offseasonState, divId);
    const eligibleAlliedTargets = coal.savedTargets.filter(
      (t) =>
        (coal.alliesByTarget[t.id]?.length ?? 0) >= 3 &&
        canSchoolRequestViradaDeMesa(offseasonState, divId, t.id).allowed
    );
    const hasStrongAlliedPush = eligibleAlliedTargets.length > 0;

    if (!holdingPlan.mobilized && !hasStrongAlliedPush) continue;

    // Antes de decidir pela virada de mesa, a Holding avalia o PESO da escola requerente frente à punição de 70% do MP
    const mpRisk = holdingPlan.prosecutorAssessment ?? evaluateLeagueProsecutorRisk(offseasonState, divId);
    const allEligibleCandidates = [...threatenedBig, ...eligibleAlliedTargets];
    const topWeight =
      holdingPlan.primaryTargetWeight ??
      (allEligibleCandidates.length > 0
        ? allEligibleCandidates
            .map((s) => evaluateSchoolWeightForHolding(offseasonState, divId, s.id))
            .sort((a, b) => b.weightScore - a.weightScore)[0]
        : undefined);

    const mpDampen = mpRisk.exceedsToleranceLimit
      ? topWeight?.worthFacingMp
        ? 0.34
        : 0.06
      : holdingPlan.holdingMpDecision === 'cautela'
        ? topWeight && topWeight.weightScore >= 72
          ? 0.78
          : 0.56
        : 1;

    const holdingConvokeChance =
      holdingPlan.mobilized && holdingPlan.holdingMpDecision !== 'recuar'
        ? Math.min(
            0.92,
            (0.56 + (holdingPlan.cohesion / 100) * 0.25 + (holdingPlan.presidentAligned ? 0.12 : 0)) *
              mpDampen
          )
        : holdingPlan.mobilized
          ? topWeight?.worthFacingMp
            ? 0.30
            : 0.05
          : 0;
    const alliedConvokeChance = hasStrongAlliedPush ? 0.42 * mpDampen : 0;

    if (
      (holdingPlan.mobilized && Math.random() < holdingConvokeChance) ||
      (hasStrongAlliedPush && Math.random() < alliedConvokeChance)
    ) {
      const res = holdViradaDeMesaPlenary(offseasonState, divId, undefined, { aiAuto: true });
      if (res.voteRecord) {
        offseasonState = res.nextState;
      }
    } else if (mpRisk.exceedsToleranceLimit || holdingPlan.holdingMpDecision === 'recuar' || mpRisk.riskScore >= 52) {
      // A Holding e a liga avaliaram o risco jurídico junto ao MP antes da plenária e recuaram para cumprir o regulamento!
      const league = offseasonState.leagues[div.leagueId];
      if (league) {
        const holdingTag = holdingPlan.mobilized ? `A ${holdingPlan.codename} e a cúpula da ${league.acronym}` : `A cúpula da ${league.acronym}`;
        const weightNote = topWeight
          ? ` Peso da postulante (${topWeight.tierLabel}, ${topWeight.weightScore}/100) não compensou o risco.`
          : '';
        offseasonState = {
          ...offseasonState,
          news: [
            {
              id: `news_mp_deter_${offseasonState.year}_${divId}_${Date.now()}`,
              year: offseasonState.year,
              city: div.city,
              type: 'regulation' as const,
              headline: `${holdingPlan.mobilized ? `${holdingPlan.codename} recua e ` : ''}${league.acronym} desiste de virada de mesa no ${div.shortName} por risco no ${mpRisk.prosecutorShort}`,
              detail: `${holdingTag} avaliaram previamente o risco junto ao ${mpRisk.prosecutorShort} (${mpRisk.viradasInWindow}/${mpRisk.maxToleratedViradas} viradas toleradas${mpRisk.hasActiveTac ? ' · TAC vigente' : ''} · risco ${mpRisk.riskScore}%).${weightNote} Para evitar intervenção obrigatória, anulação e multa de ${mpRisk.expectedFinePctMin}% do caixa da liga, decidiram cumprir o regulamento.`,
            },
            ...offseasonState.news,
          ].slice(0, 60),
        };
      }
    }
  }

  // Gera manifestações de insatisfação na imprensa das escolas da IA (idempotente)
  for (const divId of Object.keys(offseasonState.divisions) as DivisionId[]) {
    offseasonState = generateCpuPressDissatisfactionForDivision(offseasonState, divId);
  }

  // Registra o histórico completo (notas de Enredo/Alegorias/Fantasias, colocação nas escolas e títulos)
  // para TODOS os carnavalescos (jogador e IA) ANTES das demissões/renovações pós-apuração
  offseasonState = recordAllCarnavalescosSeasonHistory(offseasonState);

  // Valorização salarial e de reputação imediata pós-apuração:
  // segmentos ficam mais caros conforme o resultado da escola (título, acesso, pódio) e notas no quesito
  offseasonState = {
    ...offseasonState,
    professionals: updateProfessionalsReputationFromResults(
      offseasonState.professionals,
      offseasonState.divisions,
      offseasonState.currentResults,
      offseasonState.year,
      offseasonState.schools,
      getPriceIndex(offseasonState)
    ),
  };

  // Pós-apuração: carnavalescos da IA recebem propostas de renovação (ou encerramento de ciclo)
  // com base no resultado geral da escola ou nas notas de Enredo/Alegorias/Fantasias
  offseasonState = processPostApuracaoAiCarnavalescoRenewals(offseasonState);

  // Pós-apuração: TODOS os demais segmentos (Intérprete, Mestre de Bateria, Casal MS/PB, Coreógrafo,
  // Diretor de Carnaval) e reposições de vagas abertas (incluindo Carnavalesco) reagem imediatamente
  // às notas exatas dos quesitos e à colocação na apuração!
  offseasonState = processPostApuracaoAiSegmentChanges(offseasonState);

  // Pós-apuração: Academias comunitárias MS/PB da IA avaliam promoção da prata da casa e olheiros rivais
  offseasonState = processPostApuracaoAiAcademyPromotions(offseasonState);

  return runMathematicalHomeostasis(offseasonState, 'post_apuracao').nextState;
}

/**
 * Aplica promoções, rebaixamentos, reestruturação de número de escolas ("virada de mesa"),
 * roda a IA de mercado, renova orçamentos e inicia o Carnaval do próximo ano.
 */
export function advanceToNextSeason(state: GameState): GameState {
  const nextYear = state.year + 1;
  const schools: Record<string, School> = structuredClone(state.schools);
  const divisions: Record<DivisionId, Division> = structuredClone(state.divisions);
  const relegatedSet = new Set<string>();
  const relegatedFromDivMap = new Map<string, DivisionId>();
  const movementNews: MarketNewsItem[] = [];
  const changeEvents: SchoolChangeEvent[] = [];
  const allPromotedAdaptations: Array<{
    schoolId: string;
    fromDivId: DivisionId;
    toDivId: DivisionId;
    sameLeague: boolean;
  }> = [];
  let updatedElectionCooldowns = [...(state.electionCooldowns ?? [])];

  // Marca inicialmente todas as escolas como mantidas na divisão; promoções/descensos sobrescrevem abaixo
  for (const s of Object.values(schools)) {
    s.lastSeasonMovement = 'stayed';
  }

  for (const city of ['RJ', 'SP'] as CityId[]) {
    const order = getDivisionOrderForCity(city);

    // 1. Aplica subidas e descidas com base nos resultados da temporada finalizada
    const moves: Array<{
      schoolId: string;
      fromDiv: DivisionId;
      toDiv: DivisionId;
      reason: 'up' | 'down';
      sourceRank: number;
    }> = [];

    for (let i = 0; i < order.length; i++) {
      const divId = order[i];
      const div = divisions[divId];
      const histEntry = state.history.find((h) => h.year === state.year && h.divisionId === divId);
      const results =
        (state.currentResults[divId] && state.currentResults[divId].length > 0)
          ? state.currentResults[divId]
          : histEntry
            ? histEntry.standings.map((st) => ({
                schoolId: st.schoolId,
                rank: st.rank,
                finalTotalTenths: st.finalTotalTenths,
                totalPenaltyTenths: st.totalPenaltyTenths,
                isTied: st.isTied,
                status: st.status,
                quesitos: {},
              }))
            : [];
      if (results.length === 0) continue;

      const upperId = i > 0 ? order[i - 1] : null;
      const lowerId = i < order.length - 1 ? order[i + 1] : null;

      const promotedInThisDiv = new Set<string>();
      const maxRegularPromoForDiv = results.length <= 12 ? 1 : div.regulation.promotionCount;
      let effectivePromoCount = Math.min(div.regulation.promotionCount, maxRegularPromoForDiv);
      // Se a divisão acima está em readequação pós-virada de mesa (inchada acima do teto oficial e sem expansão ativa),
      // trava o acesso deste grupo ao descenso regular base do grupo acima (ex.: 1 vaga para grupo de 12),
      // garantindo que o grupo acima retorne ao tamanho exato sem prejudicar o 11º colocado!
      if (upperId) {
        const upperDiv = divisions[upperId];
        const upperResultsCount = (state.currentResults[upperId] ?? []).length;
        const upperTarget = upperDiv.regulation.targetSchoolCount || upperResultsCount;
        const upperInReadjustment =
          upperResultsCount > upperTarget &&
          !upperDiv.regulation.expansionRelegationCancelled &&
          !upperDiv.regulation.viradaDeMesaActive;
        if (upperInReadjustment) {
          const upperBaseRel =
            upperTarget <= 12
              ? 1
              : Math.max(1, upperDiv.regulation.baseRelegationCount ?? INITIAL_DIVISIONS[upperId].regulation.relegationCount);
          effectivePromoCount = Math.min(effectivePromoCount, upperBaseRel);
        }
      }
      if (upperId && effectivePromoCount > 0) {
        const toPromote = results.slice(0, Math.min(effectivePromoCount, results.length));
        for (let idx = 0; idx < toPromote.length; idx++) {
          const r = toPromote[idx];
          promotedInThisDiv.add(r.schoolId);
          moves.push({
            schoolId: r.schoolId,
            fromDiv: divId,
            toDiv: upperId,
            reason: 'up',
            sourceRank: idx + 1,
          });
        }
      }

      if (
        lowerId &&
        !div.regulation.viradaDeMesaActive &&
        !div.regulation.expansionRelegationCancelled
      ) {
        const incomingFromLower = divisions[lowerId]?.regulation.promotionCount ?? 0;
        const verifiedSpec = computeCompensatoryRelegationSpec(div, results.length, incomingFromLower);
        // Usa exatamente a especificação verificada que protege inviolavelmente a penúltima posição (ex.: 11º em grupo de 12/1)
        const rawEffectiveRel = verifiedSpec.effectiveRel;
        const effectiveRelCount =
          results.length <= 12 && div.regulation.compensatoryReason !== 'group_reduction'
            ? Math.min(1, rawEffectiveRel)
            : rawEffectiveRel;
        const count = Math.min(effectiveRelCount, Math.max(0, results.length - 1));
        if (count > 0) {
          const holdingProtected = getDivisionHoldingMemberIds(state, divId);
          const altaCupulaProtected = getAltaCupulaProtectedSchoolIds(state, divId);
          const eligibleToDrop = results.filter(
            (r) =>
              !holdingProtected.has(r.schoolId) &&
              !altaCupulaProtected.has(r.schoolId) &&
              !promotedInThisDiv.has(r.schoolId)
          );
          const toRelegate = eligibleToDrop.slice(Math.max(0, eligibleToDrop.length - count));
          const relegatedNames: string[] = [];
          for (const r of toRelegate) {
            moves.push({
              schoolId: r.schoolId,
              fromDiv: divId,
              toDiv: lowerId,
              reason: 'down',
              sourceRank: r.rank,
            });
            relegatedSet.add(r.schoolId);
            relegatedFromDivMap.set(r.schoolId, divId);
            if (schools[r.schoolId]) {
              relegatedNames.push(schools[r.schoolId].shortName);
            }
          }
          const wasViradaReadjustment =
            div.regulation.compensatoryReason === 'virada_de_mesa' ||
            (div.regulation.compensatoryRelegationAdded ?? 0) > 0;
          if (relegatedNames.length >= 2 || wasViradaReadjustment) {
            const cutStart = results.length - count + 1;
            movementNews.push({
              id: `news_rel_recv_${nextYear}_${divId}_${lowerId}`,
              year: nextYear,
              city,
              type: 'regulation',
              headline: wasViradaReadjustment
                ? `Readequação concluída no ${div.shortName}: ${relegatedNames.length} escolas caem (${cutStart}º ao ${results.length}º)`
                : `${divisions[lowerId].shortName} recebe automaticamente ${relegatedNames.length} ${relegatedNames.length === 1 ? 'escola rebaixada' : 'escolas rebaixadas'} do ${div.shortName}`,
              detail: wasViradaReadjustment
                ? `${relegatedNames.join(', ')} foram rebaixadas ao ${divisions[lowerId].shortName}, devolvendo o ${div.shortName} ao limite oficial de ${div.regulation.targetSchoolCount} agremiações em ${nextYear}.`
                : `${relegatedNames.join(', ')} foram incorporadas ao ${divisions[lowerId].shortName} para o Carnaval ${nextYear}.`,
            });
          }
        }
      }
    }

    const promotedAdaptations: Array<{
      schoolId: string;
      fromDivId: DivisionId;
      toDivId: DivisionId;
      sameLeague: boolean;
    }> = [];

    const applyPromotionPrestigeAdaptation = (
      sc: School,
      fromDivId: DivisionId,
      toDivId: DivisionId
    ) => {
      const fromDiv = divisions[fromDivId];
      const toDiv = divisions[toDivId];
      if (!fromDiv || !toDiv) return;
      const fromLeague = state.leagues[fromDiv.leagueId];
      const toLeague = state.leagues[toDiv.leagueId];
      const sameLeague = fromDiv.leagueId === toDiv.leagueId;
      const traditionCushion = Math.min(6, (sc.historicalTitles ?? 0) * 1.5);
      const tierMult = toDiv.tier === 1 ? 1.25 : toDiv.tier === 2 ? 1.05 : 0.9;

      // Escolas com alto prestígio no grupo inferior perdem parte dessa aura ao estrear no degrau de cima
      const rawPrestigeLoss = Math.round(
        (Math.max(0, sc.prestige - 52) * 0.34 + 5) * tierMult - traditionCushion
      );
      const prestigeLoss = Math.max(5, Math.min(18, rawPrestigeLoss));
      const nextPrestige = Math.max(40, sc.prestige - prestigeLoss);
      const actualPrestigeLoss = Math.max(0, sc.prestige - nextPrestige);
      sc.prestige = nextPrestige;

      const curInf =
        sc.politicalInfluence ?? Math.min(95, Math.max(25, Math.round(sc.prestige * 0.72)));
      const rawInfLoss = sameLeague
        ? Math.round(14 - traditionCushion * 0.6)
        : Math.round(24 - traditionCushion);
      const influenceLoss = Math.max(
        sameLeague ? 8 : 14,
        Math.min(sameLeague ? 18 : 28, rawInfLoss)
      );
      const nextInf = Math.max(34, curInf - influenceLoss);
      const actualInfLoss = Math.max(0, curInf - nextInf);
      sc.politicalInfluence = nextInf;

      // Diplomacia bilateral com as escolas já estabelecidas no grupo superior começa cautelosa
      const nextDipl: Record<string, number> = { ...(sc.diplomacy ?? {}) };
      for (const peer of Object.values(schools)) {
        if (peer.id === sc.id || peer.divisionId !== toDivId) continue;
        const existing = nextDipl[peer.id];
        if (existing === undefined || existing > 50) {
          const newcomerBase = 40 + (hashSimple(`adapt-${nextYear}-${sc.id}-${peer.id}`) % 11);
          nextDipl[peer.id] = existing !== undefined ? Math.min(existing, newcomerBase) : newcomerBase;
        }
      }
      sc.diplomacy = nextDipl;

      sc.promotionAdaptation = {
        year: nextYear,
        fromDivisionName: fromDiv.shortName,
        toDivisionName: toDiv.shortName,
        fromLeagueAcronym: fromLeague?.acronym ?? fromDiv.leagueId.toUpperCase(),
        toLeagueAcronym: toLeague?.acronym ?? toDiv.leagueId.toUpperCase(),
        prestigeLoss: actualPrestigeLoss,
        influenceLoss: actualInfLoss,
        presRelAfter: sameLeague ? 48 : 42,
        seasonsInTier: 1,
        settled: false,
      };

      promotedAdaptations.push({
        schoolId: sc.id,
        fromDivId,
        toDivId,
        sameLeague,
      });

      if (toDiv.tier <= 2 || sc.id === state.playerSchoolId) {
        movementNews.push({
          id: `news_promo_adapt_${nextYear}_${sc.id}`,
          year: nextYear,
          city: sc.city,
          type: 'regulation',
          headline: `${sc.shortName} estreia no ${toDiv.shortName} e precisará reconstruir prestígio na ${toLeague?.acronym ?? 'nova liga'}`,
          detail: `Mesmo subindo em alta do ${fromDiv.shortName}, a escola sente o peso do novo degrau (-${actualPrestigeLoss} prestígio, -${actualInfLoss} influência política) e chega sob cautela da cúpula e das coirmãs da elite.`,
        });
      }
    };

    // Rastreia rigorosamente todas as escolas que já mudaram de divisão nesta temporada:
    // NENHUMA escola pode subir (ou cair) duas divisões no mesmo Carnaval (ex: campeã da 3ª indo direto para a 1ª)!
    const movedThisSeasonSet = new Set<string>();

    for (const m of moves) {
      const sc = schools[m.schoolId];
      if (sc) {
        movedThisSeasonSet.add(sc.id);
        sc.divisionId = m.toDiv;
        sc.lastSeasonMovement = m.reason === 'up' ? 'promoted' : 'relegated';
        // Preserva o ranking exato (1º, 2º, 3º...) do grupo de origem para a regra oficial de aberturas multi-noites
        sc.lastRank = m.sourceRank;
        if (m.reason === 'up') {
          applyPromotionPrestigeAdaptation(sc, m.fromDiv, m.toDiv);
        } else {
          sc.promotionAdaptation = null;
        }
        changeEvents.push({
          id: `chg_div_${nextYear}_${sc.id}_${m.reason}`,
          year: nextYear,
          city: sc.city,
          divisionId: m.toDiv,
          schoolId: sc.id,
          schoolName: sc.shortName,
          type: 'division',
          reason: m.reason === 'up' ? 'promoted' : 'relegated',
          previousName: divisions[m.fromDiv].shortName,
          newName: divisions[m.toDiv].shortName,
          summary:
            m.reason === 'up'
              ? `Acesso (${m.sourceRank}º lugar): subiu de ${divisions[m.fromDiv].shortName} para ${divisions[m.toDiv].shortName} (adaptação de prestígio e cúpula iniciada).`
              : `Descenso: rebaixada de ${divisions[m.fromDiv].shortName} para ${divisions[m.toDiv].shortName}.`,
        });
      }
    }

    // 2. Se faltarem escolas para atingir targetSchoolCount (ex.: expansão votada pela liga),
    //    sobe do grupo imediatamente inferior a quantidade exata necessária respeitando rigorosamente
    //    a ordem de classificação APENAS de escolas que efetivamente disputaram aquele grupo inferior na temporada!
    //    IMPORTANTE: se o déficit temporário de um grupo inferior ocorreu APENAS porque o grupo acima
    //    aprovou virada de mesa neste ano, preserva essas vagas reservadas para receber o rebaixamento
    //    compensatório no Carnaval seguinte — assim toda a pirâmide volta ao padrão exato sem efeito dominó!
    for (let i = 0; i < order.length - 1; i++) {
      const divId = order[i];
      const upperId = i > 0 ? order[i - 1] : null;
      const lowerId = order[i + 1];
      const target = divisions[divId].regulation.targetSchoolCount;

      const currentInDiv = Object.values(schools)
        .filter((s) => s.divisionId === divId)
        .sort((a, b) => a.lastRank - b.lastRank);

      const upperDiv = upperId ? divisions[upperId] : null;
      const upperCurrentCount = upperId
        ? Object.values(schools).filter((s) => s.divisionId === upperId).length
        : 0;
      const upperViradaSurplus =
        upperDiv &&
        (upperDiv.regulation.viradaDeMesaActive ||
          upperCurrentCount > upperDiv.regulation.targetSchoolCount) &&
        !divisions[divId].regulation.expansionRelegationCancelled
          ? Math.max(0, upperCurrentCount - upperDiv.regulation.targetSchoolCount)
          : 0;
      const effectiveFloorTarget = Math.max(4, target - upperViradaSurplus);

      if (currentInDiv.length < effectiveFloorTarget) {
        const need = effectiveFloorTarget - currentInDiv.length;
        const lowerResults = state.currentResults[lowerId] ?? [];
        const lowerRankMap = new Map<string, number>();
        lowerResults.forEach((r, idx) => lowerRankMap.set(r.schoolId, idx + 1));

        // Somente escolas que permaneceram em lowerId (sem ter subido de um grupo ainda mais baixo ou caído do de cima)
        // e que efetivamente competiram em lowerId na temporada encerrada podem subir por expansão.
        const lowerSchools = Object.values(schools)
          .filter(
            (s) =>
              s.divisionId === lowerId &&
              !relegatedSet.has(s.id) &&
              !movedThisSeasonSet.has(s.id) &&
              (lowerRankMap.size === 0 || lowerRankMap.has(s.id))
          )
          .sort(
            (a, b) =>
              (lowerRankMap.get(a.id) ?? a.lastRank) - (lowerRankMap.get(b.id) ?? b.lastRank)
          );

        // Regra oficial: grupo inferior com <= 12 participantes na temporada encerrada promove NO MÁXIMO 1 escola no total
        const alreadyPromotedFromLower = moves.filter(
          (m) => m.fromDiv === lowerId && m.reason === 'up'
        ).length;
        const lowerSeasonalPromoCap =
          lowerResults.length > 0 && lowerResults.length <= 12
            ? Math.max(0, 1 - alreadyPromotedFromLower)
            : Math.max(0, lowerSchools.length - 2);
        const maxCanPromote = Math.min(Math.max(0, lowerSchools.length - 2), lowerSeasonalPromoCap);
        for (let k = 0; k < Math.min(need, maxCanPromote); k++) {
          const promotedSchool = lowerSchools[k];
          const exactRank = lowerRankMap.get(promotedSchool.id) ?? promotedSchool.lastRank;
          movedThisSeasonSet.add(promotedSchool.id);
          promotedSchool.divisionId = divId;
          promotedSchool.lastSeasonMovement = 'promoted';
          promotedSchool.lastRank = exactRank;
          applyPromotionPrestigeAdaptation(promotedSchool, lowerId, divId);
          movementNews.push({
            id: `news_conv_${nextYear}_${promotedSchool.id}`,
            year: nextYear,
            city,
            type: 'regulation',
            headline: `Acesso por Expansão: ${promotedSchool.shortName} (${exactRank}ª no ${divisions[lowerId].shortName}) sobe para ${divisions[divId].shortName}`,
            detail: `Completando exatamente as ${target} vagas do ${divisions[divId].shortName} em ordem de classificação oficial.`,
          });
        }
      }
    }

    // Guarda adaptações para recalibrar relação com a presidência da liga após ensureCouncilsState
    for (const pa of promotedAdaptations) {
      allPromotedAdaptations.push(pa);
    }
  }

  // 2a. Atualiza carência de permanência no grupo (regra dos 5 Carnavais para escolas recém-promovidas pleitearem Holding)
  for (const sc of Object.values(schools)) {
    if (sc.lastSeasonMovement === 'promoted') {
      sc.seasonsInCurrentDivision = 0;
      sc.promotedToCurrentDivisionYear = nextYear;
    } else if (sc.lastSeasonMovement === 'relegated') {
      sc.seasonsInCurrentDivision = 5;
      sc.promotedToCurrentDivisionYear = undefined;
    } else if (typeof sc.seasonsInCurrentDivision === 'number') {
      sc.seasonsInCurrentDivision = sc.seasonsInCurrentDivision + 1;
    }
  }

  // 2b-1. Restaura overrides temporários de promoção nos grupos inferiores após a conclusão da expansão
  for (const divId of Object.keys(divisions) as DivisionId[]) {
    const div = divisions[divId];
    if (div.regulation.expansionPromotionOverride !== undefined) {
      const restoredPromo =
        div.regulation.previousPromotionCount ??
        INITIAL_DIVISIONS[divId].regulation.promotionCount;
      div.regulation = {
        ...div.regulation,
        promotionCount: restoredPromo,
        previousPromotionCount: undefined,
        expansionPromotionOverride: undefined,
      };
    }
  }

  // 2b-2. Desativa automaticamente virada de mesa e cancelamento de expansão no início do novo Carnaval
  //       e aplica rebaixamento compensatório automático para o grupo retornar ao limite oficial do regulamento!
  for (const divId of Object.keys(divisions) as DivisionId[]) {
    const div = divisions[divId];
    const currentCount = Object.values(schools).filter((s) => s.divisionId === divId).length;
    const hadVirada = Boolean(div.regulation.viradaDeMesaActive);
    const hadExpansionCancel = Boolean(div.regulation.expansionRelegationCancelled);

    if (hadVirada || hadExpansionCancel) {
      const baseRestored =
        div.regulation.baseRelegationCount ??
        div.regulation.previousRelegationCount ??
        INITIAL_DIVISIONS[divId].regulation.relegationCount;
      div.regulation = {
        ...div.regulation,
        viradaDeMesaActive: false,
        expansionRelegationCancelled: false,
        previousRelegationCount: undefined,
        baseRelegationCount: baseRestored,
        relegationCount: baseRestored,
        viradaDeMesaSourceYear: hadVirada ? (div.regulation.viradaDeMesaSourceYear ?? state.year) : undefined,
        // Preserva o targetSchoolCount oficial decidido pela liga (NÃO infla!)
      };
    }

    const lowerDivId = getLowerDivisionId(div);
    const lowerIncomingPromo = lowerDivId ? divisions[lowerDivId]?.regulation.promotionCount : undefined;
    const compReason = hadVirada
      ? 'virada_de_mesa'
      : div.regulation.compensatoryReason === 'virada_de_mesa' && currentCount > div.regulation.targetSchoolCount
        ? 'virada_de_mesa'
        : undefined;
    const synced = syncCompensatoryRelegationForDivision(
      div,
      currentCount,
      nextYear,
      lowerIncomingPromo,
      compReason
    );
    divisions[divId] = synced.division;

    if (hadVirada) {
      const effRel = synced.division.regulation.relegationCount;
      const extra = synced.division.regulation.compensatoryRelegationAdded ?? 0;
      const cutRank = synced.division.regulation.relegationCutoffRank ?? Math.max(3, currentCount - effRel + 1);
      const cutRange = cutRank < currentCount ? `${cutRank}ª à ${currentCount}ª` : `${cutRank}ª colocada`;
      movementNews.push({
        id: `news_virada_off_${nextYear}_${divId}`,
        year: nextYear,
        city: div.city,
        type: 'regulation',
        headline:
          extra > 0
            ? `Readequação pós-virada no ${div.shortName}: caem ${effRel} escolas (${cutRange}) em ${nextYear}`
            : `Descenso restabelecido no ${div.shortName} para ${nextYear}`,
        detail:
          extra > 0
            ? `Após a virada de mesa de ${state.year}, o ${div.shortName} inchou para ${currentCount} escolas (limite: ${div.regulation.targetSchoolCount}). No Carnaval ${nextYear}, cairão automaticamente ${effRel} agremiações (${cutRange}) para o grupo retornar ao padrão de ${div.regulation.targetSchoolCount} escolas.`
            : `A virada de mesa de ${state.year} foi encerrada automaticamente. Voltam a cair ${effRel} ${effRel === 1 ? 'escola' : 'escolas'}.`,
      });
    } else if (hadExpansionCancel) {
      const effRel = synced.division.regulation.relegationCount;
      movementNews.push({
        id: `news_exp_done_${nextYear}_${divId}`,
        year: nextYear,
        city: div.city,
        type: 'regulation',
        headline: `Expansão concluída no ${div.shortName} (${currentCount} escolas) — descenso volta em ${nextYear}`,
        detail: `O grupo atingiu o novo formato e restabelece o rebaixamento regular (${effRel} ${effRel === 1 ? 'vaga' : 'vagas'}) para o Carnaval ${nextYear}.`,
      });
    } else if (synced.news) {
      movementNews.push(synced.news);
    }
  }

  // 2c. Mudanças de gestão presidencial (eleições internas e impeachments nas escolas CPU)
  // Inclui assento automático temporário no Conselho Deliberativo para ex-presidentes derrotados em eleição
  // e verificação estrita da condição de permanência na eleição seguinte!
  const playerInCouncilOpposition = Boolean(
    !state.directorMode &&
      (state.playerRole ?? 'president') === 'president' &&
      state.presidency?.councilOppositionMode
  );
  const isPlayerPresident =
    !state.directorMode &&
    (state.playerRole ?? 'president') === 'president' &&
    !playerInCouncilOpposition;
  const newPresidentSchoolIds = new Set<string>();
  const defeatedPresidentBySchool = new Map<string, DefeatedPresidentSeatInput>();

  // 2c-0. Ciclo geracional de aposentadoria de presidentes IA com 60+ anos de atuação no Carnaval
  // (nunca aposenta o personagem do jogador; novas gerações assumem e o ciclo se renova)
  const presRetireRes = processPresidentGenerationalRetirements({
    schools,
    divisions,
    nextYear,
    playerSchoolId: state.playerSchoolId,
    playerInCouncilOpposition,
    playerRole: state.playerRole,
  });
  for (const sid of presRetireRes.retiredSchoolIds) {
    newPresidentSchoolIds.add(sid);
  }
  if (presRetireRes.news.length > 0) {
    movementNews.push(...presRetireRes.news);
  }
  if (presRetireRes.changeEvents.length > 0) {
    changeEvents.push(...presRetireRes.changeEvents);
  }

  for (const s of Object.values(schools)) {
    if (isPlayerPresident && s.id === state.playerSchoolId) {
      if (state.presidency) {
        s.presidentTermStartYear = state.presidency.termStartYear;
        s.presidentTermEndYear = state.presidency.termEndYear;
      }
      s.presidentHistory = ensureSchoolPresidentHistory(s, nextYear, state.changeLog, true);
      continue;
    }

    // Se o jogador é Conselheiro de Oposição na escola e a eleição presidencial já aguarda/resolveu via painel do jogador,
    // não atropela o comando com eleição automática cega da IA antes da decisão do jogador!
    if (
      playerInCouncilOpposition &&
      s.id === state.playerSchoolId &&
      (state.presidency?.councilElectionPending || state.presidency?.councilPresidentialElectionPending)
    ) {
      s.presidentHistory = ensureSchoolPresidentHistory(s, nextYear, state.changeLog, false);
      continue;
    }

    // Se um novo presidente acabou de ser eleito para iniciar em `nextYear` (ex.: vitória sobre o jogador no fim de `state.year`),
    // ele ainda não presidiu a temporada atual — pula avaliação de impeachment/eleição nesta primeira virada!
    if ((s.presidentTermStartYear ?? 0) >= nextYear) {
      s.presidentHistory = ensureSchoolPresidentHistory(s, nextYear, state.changeLog, false);
      continue;
    }

    const oldPres = s.presidentName ?? 'Diretoria Anterior';
    const termStart = s.presidentTermStartYear ?? Math.max(2024, state.year - 2);
    const termEnd = s.presidentTermEndYear ?? state.year + (hashSimple(`term-${s.id}`) % 3);
    const div = divisions[s.divisionId];
    const divCount = Math.max(
      1,
      Object.values(schools).filter((x) => x.divisionId === s.divisionId).length
    );

    const isGiantFiasco =
      s.prestige >= 78 && s.lastRank >= Math.max(6, divCount - 2) && !relegatedSet.has(s.id);
    const hasSevereCrisis = Boolean(s.financialCrisis && !s.financialCrisis.settled);
    const boardFx = computeSchoolBoardEffects(s);
    const existingSeat = s.internalBoard?.deliberativeCouncil.formerPresidentSeat ?? null;
    const hasMotion = Boolean(existingSeat?.impeachmentMotionYear === state.year);

    const baseImpeach = relegatedSet.has(s.id)
      ? 0.68
      : isGiantFiasco && hasSevereCrisis
        ? 0.56
        : isGiantFiasco
          ? 0.34
          : hasSevereCrisis && s.lastRank >= Math.ceil(divCount * 0.65)
            ? 0.38
            : hasMotion
              ? 0.36
              : 0;
    const impeachmentChance =
      baseImpeach > 0
        ? Math.max(0.05, Math.min(0.95, baseImpeach + boardFx.impeachmentRiskDelta))
        : boardFx.impeachmentRiskDelta >= 0.14 && s.lastRank >= Math.ceil(divCount * 0.7)
          ? Math.min(0.32, boardFx.impeachmentRiskDelta)
          : 0;

    // 1. Verifica expiração/permanência do assento temporário anterior quando chega a eleição ou ocorre transição
    const isElectionYearForSchool = state.year >= termEnd;
    const willImpeach = impeachmentChance > 0 && Math.random() < impeachmentChance;
    if (
      existingSeat &&
      !existingSeat.isPlayer &&
      (isElectionYearForSchool || willImpeach || state.year >= existingSeat.expiresAtElectionYear)
    ) {
      const permRes = resolveAiFormerPresidentCouncilPermanence(s, div, state.year, divCount);
      if (permRes.news) {
        movementNews.push(permRes.news);
      }
    }

    if (willImpeach) {
      // Impeachment NÃO concede assento automático temporário no Conselho ao presidente cassado!
      let nextPres = pickNewCpuPresident(s.id, nextYear, oldPres);
      for (
        let tries = 1;
        tries <= 5 && isAiPersonBlockedFromSchool(updatedElectionCooldowns, s.id, nextPres, nextYear);
        tries++
      ) {
        nextPres = pickNewCpuPresident(`${s.id}_${tries}`, nextYear + tries, oldPres);
      }
      updatedElectionCooldowns = recordElectionLossCooldown(updatedElectionCooldowns, {
        schoolId: s.id,
        schoolName: s.shortName,
        personName: oldPres,
        isPlayer: false,
        lostYear: state.year,
        reason: 'impeached',
      });
      s.presidentHistory = recordSchoolPresidentChange(s, nextPres, nextYear, 'impeachment', false);
      s.presidentName = nextPres;
      s.presidentTermStartYear = nextYear;
      s.presidentTermEndYear = nextYear + 2;
      newPresidentSchoolIds.add(s.id);
      const causeText = relegatedSet.has(s.id)
        ? 'após descenso'
        : hasMotion
          ? 'após ofensiva da oposição no Conselho'
          : hasSevereCrisis
            ? 'após crise financeira e campanha fraca'
            : 'após campanha muito abaixo da expectativa';
      changeEvents.push({
        id: `chg_pres_imp_${nextYear}_${s.id}`,
        year: nextYear,
        city: s.city,
        divisionId: s.divisionId,
        schoolId: s.id,
        schoolName: s.shortName,
        type: 'president',
        reason: 'impeachment',
        previousName: oldPres,
        newName: nextPres,
        summary: `Impeachment ${causeText}: ${oldPres} deixa o cargo (sem assento automático no Conselho) e ${nextPres} assume a presidência (${nextYear}–${nextYear + 2}).`,
      });
      if (div.tier <= 2 || s.id === state.playerSchoolId) {
        movementNews.push({
          id: `news_pres_imp_${nextYear}_${s.id}`,
          year: nextYear,
          city: s.city,
          type: 'regulation',
          headline: `Troca de comando na ${s.shortName}: ${nextPres} assume ${causeText}`,
          detail: `Conselho Deliberativo afastou ${oldPres} e prometeu reformulação profunda nos segmentos e no barracão.`,
        });
      }
    } else if (isElectionYearForSchool) {
      const goodResult = s.lastRank <= Math.ceil(divCount * 0.45);
      const rawReelectChance =
        s.lastRank === 1
          ? 0.9
          : s.lastSeasonMovement === 'promoted'
            ? 0.84
            : hasSevereCrisis
              ? 0.22
              : goodResult
                ? 0.58
                : 0.26;
      const reelectChance = Math.max(
        0.08,
        Math.min(
          0.96,
          rawReelectChance -
            boardFx.impeachmentRiskDelta * 0.55 -
            boardFx.reelectionOppositionDrag
        )
      );
      if (Math.random() < reelectChance) {
        s.presidentHistory = recordSchoolPresidentReelection(s, nextYear, false);
        s.presidentTermStartYear = nextYear;
        s.presidentTermEndYear = nextYear + 2;
        changeEvents.push({
          id: `chg_pres_reelec_${nextYear}_${s.id}`,
          year: nextYear,
          city: s.city,
          divisionId: s.divisionId,
          schoolId: s.id,
          schoolName: s.shortName,
          type: 'president',
          reason: 'reelection',
          previousName: oldPres,
          newName: oldPres,
          summary: `Eleição interna: ${oldPres} vence a chapa opositora e é reeleito(a) para ${nextYear}–${nextYear + 2}.`,
        });
        if (div.tier === 1 && s.lastRank <= 3) {
          movementNews.push({
            id: `news_pres_reelec_${nextYear}_${s.id}`,
            year: nextYear,
            city: s.city,
            type: 'regulation',
            headline: `Urnas na ${s.shortName}: ${oldPres} é reeleito(a) com apoio da quadra`,
            detail: `Após campanha de destaque (${s.lastRank}º lugar), diretoria renova mandato até ${nextYear + 2}.`,
          });
        }
      } else {
        // DERROTA ELEITORAL IA: registra quarentena presidencial de 5 anos E concede assento automático
        // temporário no Conselho Deliberativo (voz e voto) válido estritamente até a próxima eleição (nextYear + 2)!
        updatedElectionCooldowns = recordElectionLossCooldown(updatedElectionCooldowns, {
          schoolId: s.id,
          schoolName: s.shortName,
          personName: oldPres,
          isPlayer: false,
          lostYear: state.year,
          reason: 'reelection_lost',
        });
        let nextPres = pickNewCpuPresident(s.id, nextYear, oldPres);
        for (
          let tries = 1;
          tries <= 5 && isAiPersonBlockedFromSchool(updatedElectionCooldowns, s.id, nextPres, nextYear);
          tries++
        ) {
          nextPres = pickNewCpuPresident(`${s.id}_${tries}`, nextYear + tries, oldPres);
        }
        s.presidentHistory = recordSchoolPresidentChange(s, nextPres, nextYear, 'election_lost', false);
        s.presidentName = nextPres;
        s.presidentTermStartYear = nextYear;
        s.presidentTermEndYear = nextYear + 2;
        newPresidentSchoolIds.add(s.id);

        // Só instala o ex-presidente IA no slot principal se não estiver ocupado pelo jogador como Conselheiro Efetivo
        const playerStillHoldingElectedSeat = Boolean(
          s.id === state.playerSchoolId &&
            playerInCouncilOpposition &&
            s.internalBoard?.deliberativeCouncil.formerPresidentSeat?.isPlayer
        );
        if (!playerStillHoldingElectedSeat) {
          defeatedPresidentBySchool.set(s.id, {
            formerPresidentName: oldPres,
            isPlayer: false,
            previousTermStartYear: termStart,
            previousTermEndYear: termEnd,
            electionLostYear: state.year,
            expiresAtElectionYear: nextYear + 2,
            voteSharePct: Math.max(18, Math.min(49, Math.round(reelectChance * 72 + 10))),
          });
        }

        changeEvents.push({
          id: `chg_pres_elec_${nextYear}_${s.id}`,
          year: nextYear,
          city: s.city,
          divisionId: s.divisionId,
          schoolId: s.id,
          schoolName: s.shortName,
          type: 'president',
          reason: 'election',
          previousName: oldPres,
          newName: nextPres,
          summary: `Nova gestão eleita: ${nextPres} vence as urnas e sucede ${oldPres} (${nextYear}–${nextYear + 2}). ${oldPres} ganha assento automático temporário no Conselho Deliberativo (voz e voto) até ${nextYear + 2}.`,
        });
        if (div.tier <= 2 || s.id === state.playerSchoolId) {
          movementNews.push({
            id: `news_pres_elec_${nextYear}_${s.id}`,
            year: nextYear,
            city: s.city,
            type: 'regulation',
            headline: `Eleição disputada na ${s.shortName}: ${nextPres} derruba chapa da situação`,
            detail: `Oposição vence as urnas na quadra para ${nextYear}–${nextYear + 2}, mas ${oldPres} permanece no Conselho com voz e voto até ${nextYear + 2} como fiscal institucional.`,
          });
        }
      }
    }
  }

  // 2c-bis. Dinâmica viva e competitiva dos órgãos internos (Vice-Presidência, Direção Executiva, Conselho e Secretaria)
  const boardEvolution = evolveAllSchoolInternalBoards({
    schools,
    divisions,
    resultsByDiv: state.currentResults,
    newPresidentSchoolIds,
    defeatedPresidentBySchool,
    relegatedSet,
    playerSchoolId: state.directorMode ? null : state.playerSchoolId,
    playerRole: state.playerRole,
    playerInCouncilOpposition,
    year: state.year,
    nextYear,
  });
  if (boardEvolution.news.length > 0) {
    movementNews.push(...boardEvolution.news);
  }

  // Snapshot do elenco anterior por escola para registrar toda a dança das cadeiras
  const prevStaffMap = new Map<string, Partial<Record<StaffRole, { id: string; name: string }>>>();
  for (const pro of Object.values(state.professionals)) {
    if (!pro.schoolId) continue;
    const entry = prevStaffMap.get(pro.schoolId) ?? {};
    entry[pro.role] = { id: pro.id, name: pro.name };
    prevStaffMap.set(pro.schoolId, entry);
  }

  // 2b. Virada anual da inflação flutuante (sobe e desce conforme ciclo econômico)
  const econRoll = rolloverAnnualInflation(state, nextYear);
  const nextEconomy = econRoll.nextState.economy!;

  // 2c. REFORÇO FINANCEIRO DE ESCOLAS GRANDES E OPERAÇÃO RETORNO DE REBAIXADAS (ANTES DO MERCADO!)
  // Garante que escolas grandes entrem capitalizadas para contratar os melhores segmentos e
  // escolas rebaixadas relevantes mobilizem caixa proporcional à sua relevância para tentar voltar.
  const executivePlayerSchoolId =
    state.directorMode || playerInCouncilOpposition ? null : state.playerSchoolId;
  const reinforceRoll = runAiFinancialReinforcementAndComebackAI(
    schools,
    divisions,
    state.professionals,
    state.councils,
    nextYear,
    executivePlayerSchoolId,
    relegatedFromDivMap,
    nextEconomy
  );
  for (const [sid, updatedSchool] of Object.entries(reinforceRoll.schools)) {
    schools[sid] = updatedSchool;
  }

  // Garante que a valorização pós-apuração já esteja refletida antes das negociações de entressafra
  const preMarketPros = updateProfessionalsReputationFromResults(
    state.professionals,
    divisions,
    state.currentResults,
    state.year,
    schools,
    nextEconomy.priceIndex
  );

  // 3. IA do Mercado (no modo Carnavalesco ou Conselheiro de Oposição, o presidente CPU contrata os segmentos!)
  const isCarnavalescoMode = state.playerRole === 'carnavalesco';
  const protectedCarnSchoolId =
    isCarnavalescoMode &&
    state.playerSchoolId &&
    state.carnavalescoCareer &&
    !state.carnavalescoCareer.isDismissed &&
    !state.carnavalescoCareer.isFreeAgent
      ? state.playerSchoolId
      : null;
  const {
    updatedPros,
    news: marketNews,
    poachOffers,
    decisions: staffDecisions,
    nextMarketHeat,
  } = runOffseasonMarketAI(
    nextYear,
    schools,
    divisions,
    preMarketPros,
    relegatedSet,
    isCarnavalescoMode || playerInCouncilOpposition ? null : state.playerSchoolId,
    isCarnavalescoMode ? (state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco') : null,
    state.currentResults,
    nextEconomy.priceIndex,
    newPresidentSchoolIds,
    state.staffMarketHeat,
    state.councils,
    protectedCarnSchoolId
  );

  // Indexa decisões da IA por escola + cargo para detalhar renovações, dispensas e trocas
  const renewedByKey = new Map<string, (typeof staffDecisions)[number]>();
  const dismissedByKey = new Map<string, (typeof staffDecisions)[number]>();
  const signedByKey = new Map<string, (typeof staffDecisions)[number]>();
  for (const dec of staffDecisions) {
    const key = `${dec.schoolId}:${dec.role}`;
    if (dec.action === 'renewed' || dec.action === 'retained_poach') {
      renewedByKey.set(key, dec);
    } else if (dec.action === 'dismissed' || dec.action === 'expired') {
      dismissedByKey.set(key, dec);
    } else if (dec.action === 'signed' || dec.action === 'poached') {
      signedByKey.set(key, dec);
    }
  }

  // Registra todas as mudanças e renovações de segmentos (carnavalesco, intérprete, bateria, casal, etc.)
  const nextStaffMap = new Map<string, Partial<Record<StaffRole, { id: string; name: string; overall: number }>>>();
  for (const pro of Object.values(updatedPros)) {
    if (!pro.schoolId) continue;
    const entry = nextStaffMap.get(pro.schoolId) ?? {};
    entry[pro.role] = { id: pro.id, name: pro.name, overall: pro.overall };
    nextStaffMap.set(pro.schoolId, entry);
  }

  for (const s of Object.values(schools)) {
    const before = prevStaffMap.get(s.id) ?? {};
    const after = nextStaffMap.get(s.id) ?? {};
    for (const role of ALL_STAFF_ROLES) {
      const b = before[role];
      const a = after[role];
      const key = `${s.id}:${role}`;
      const ren = renewedByKey.get(key);
      const dis = dismissedByKey.get(key);
      const sig = signedByKey.get(key);

      if (b?.id === a?.id) {
        if (ren && a) {
          const yearsTag = ren.newContractYears ? ` (${ren.newContractYears}a)` : '';
          changeEvents.push({
            id: `chg_st_ren_${nextYear}_${s.id}_${role}_${a.id}`,
            year: nextYear,
            city: s.city,
            divisionId: s.divisionId,
            schoolId: s.id,
            schoolName: s.shortName,
            type: 'staff',
            role,
            reason: 'renewal',
            previousName: a.name,
            newName: a.name,
            summary: `${STAFF_ROLE_LABELS[role]}: ${a.name} renovado(a)${yearsTag} — ${ren.reason}.`,
          });
        }
        continue;
      }

      if (a && b) {
        const outDetail = dis ? ` (${dis.reason})` : '';
        const inDetail = sig ? ` · ${sig.reason}` : '';
        changeEvents.push({
          id: `chg_st_${nextYear}_${s.id}_${role}_${a.id}`,
          year: nextYear,
          city: s.city,
          divisionId: s.divisionId,
          schoolId: s.id,
          schoolName: s.shortName,
          type: 'staff',
          role,
          reason: dis?.action === 'dismissed' ? 'dismissal' : 'signing',
          previousName: b.name,
          newName: a.name,
          summary: `${STAFF_ROLE_LABELS[role]}: sai ${b.name}${outDetail}, entra ${a.name} (OVR ${a.overall}${inDetail}).`,
        });
      } else if (a && !b) {
        const inDetail = sig ? ` · ${sig.reason}` : '';
        changeEvents.push({
          id: `chg_st_${nextYear}_${s.id}_${role}_${a.id}`,
          year: nextYear,
          city: s.city,
          divisionId: s.divisionId,
          schoolId: s.id,
          schoolName: s.shortName,
          type: 'staff',
          role,
          reason: 'signing',
          newName: a.name,
          summary: `${STAFF_ROLE_LABELS[role]}: contratado(a) ${a.name} (OVR ${a.overall}${inDetail}).`,
        });
      } else if (b && !a) {
        const isDismissed = dis?.action === 'dismissed';
        changeEvents.push({
          id: `chg_st_${nextYear}_${s.id}_${role}_out`,
          year: nextYear,
          city: s.city,
          divisionId: s.divisionId,
          schoolId: s.id,
          schoolName: s.shortName,
          type: 'staff',
          role,
          reason: isDismissed ? 'dismissal' : 'release',
          previousName: b.name,
          summary: isDismissed
            ? `${STAFF_ROLE_LABELS[role]}: ${b.name} dispensado(a) (${dis.reason}).`
            : `${STAFF_ROLE_LABELS[role]}: ${b.name} deixou a agremiação${dis ? ` (${dis.reason})` : ''}.`,
        });
      }
    }
  }

  // 4. Arquiva e elimina permanentemente os títulos usados + rotaciona os eixos temáticos da temporada encerrada
  const nextRetiredEnredoTitles = buildNextRetiredEnredoTitles(
    state.retiredEnredoTitles,
    state.schools
  );
  const nextRetiredSubjectKeys = buildNextRetiredSubjectKeys(
    state.retiredSubjectKeys,
    state.schools
  );
  for (const s of Object.values(schools)) {
    const div = divisions[s.divisionId];
    const boardRevenueFx = computeSchoolBoardEffects(s);
    const prestigeBonus = (0.85 + (s.prestige / 100) * 0.38) * boardRevenueFx.revenueSponsorMult;
    const baseNewRevenue = Math.round((div.baseBudget * prestigeBonus) / 10000) * 10000;
    const isBigFinancial =
      s.prestige >= 78 || s.historicalTitles >= 3 || (div.tier === 1 && s.prestige >= 74);
    const comebackWarChest = s.relegationComebackPlan?.warChestInjected ?? 0;
    const newRevenue = Math.max(
      baseNewRevenue,
      isBigFinancial || comebackWarChest > 0
        ? Math.round((baseNewRevenue + comebackWarChest * 0.42) / 10000) * 10000
        : baseNewRevenue
    );
    const payroll = getSchoolPayroll(s.id, updatedPros);
    // Preserva reforço financeiro de escolas grandes e caixa de Operação Retorno para a temporada inteira
    const maxCarryPct = isBigFinancial ? 0.46 : comebackWarChest > 0 ? 0.42 : 0.2;
    const carryShare = isBigFinancial || comebackWarChest > 0 ? 0.45 : 0.25;
    const carryOver = Math.max(
      -newRevenue * 0.15,
      Math.min(newRevenue * maxCarryPct, s.budget * carryShare)
    );

    s.annualRevenue = newRevenue;
    s.budget = Math.round(newRevenue + carryOver + comebackWarChest * 0.55 - payroll);
    s.financialCrisis = null;
    s.preparation = {
      enredo: null,
      samba: null,
      sambaCandidates: [],
      alegoriasProgress: 0,
      fantasiasProgress: 0,
      ensaiosCount: 0,
      investimentoBarracao: 0,
      patrocinioRecebido: 0,
    };
  }

  // 5. Atualiza ordem de desfile de cada divisão
  for (const divId of Object.keys(divisions) as DivisionId[]) {
    divisions[divId].paradeOrder = buildParadeOrderForDivision(divisions[divId], schools);
  }

  // 6. Inicia nova temporada (Março) com enredos inéditos e barracões da IA em ritmo progressivo mês a mês
  const readySchools = prepareSchoolsForSeason(
    schools,
    divisions,
    nextYear,
    executivePlayerSchoolId,
    false,
    nextRetiredEnredoTitles,
    updatedPros,
    getPriceIndex(state),
    nextRetiredSubjectKeys
  );

  // 6b. Consolida hierarquia salarial por renome e reputação pós-mercado (idempotente para o ano já valorizado)
  const repUpdatedPros = updateProfessionalsReputationFromResults(
    updatedPros,
    divisions,
    state.currentResults,
    state.year,
    readySchools,
    nextEconomy.priceIndex
  );

  // 6c. Registra currículo do jogador no Modo Carnavalesco
  const updatedCareer = recordCarnavalescoSeasonCV(state);

  // 6d. Subvenções (Prefeitura + Estado), patrocínios com metas, parcelas de empréstimos, sócio-torcedor e IA financeira
  const financeRoll = rolloverFinanceForNextSeason(
    readySchools,
    divisions,
    nextYear,
    executivePlayerSchoolId,
    state.currentResults,
    nextEconomy
  );

  // 6e. Repasse anual dos contraventores (IA) + aposentadoria geracional (60+ anos no Carnaval) e novos patronos
  const patronRoll = rolloverPatronsForNextSeason(
    state.patrons,
    financeRoll.schools,
    divisions,
    nextYear,
    nextEconomy.patronMultiplier
  );
  const patronGenRoll = processPatronGenerationalRetirements({
    patrons: patronRoll.patrons,
    schools: patronRoll.schools,
    divisions,
    nextYear,
  });
  if (patronGenRoll.news.length > 0) {
    movementNews.push(...patronGenRoll.news);
  }

  // 6f. Diplomacia autônoma super avançada entre escolas controladas pela IA (IA <-> IA)
  const driftedSchools = driftAiDiplomacy(patronGenRoll.schools);
  const aiDiplomacyRoll = runAdvancedAiToAiDiplomacy({
    state,
    schools: driftedSchools,
    divisions,
    resultsByDiv: state.currentResults,
    newPresidentSchoolIds,
    year: nextYear,
    playerSchoolId: state.playerSchoolId,
  });
  const diplomacySchools = aiDiplomacyRoll.schools;
  if (aiDiplomacyRoll.news.length > 0) {
    movementNews.push(...aiDiplomacyRoll.news);
  }

  const playerSchool = state.playerSchoolId ? diplomacySchools[state.playerSchoolId] : null;

  // 7. Vira a caixinha da liga (desconta custos operacionais do ano, aplica reajuste de +7% a cada 5 anos e gera cotas)
  const nextFunds = rolloverDivisionFundsForNextSeason(
    state.divisionFunds,
    divisions,
    diplomacySchools,
    nextYear
  );
  const caixinhaAdjNews = buildCaixinhaAdjustmentNews(
    divisions,
    state.leagues,
    nextFunds,
    nextYear
  );

  // Contratos de transmissão vigentes passam por auditoria financeira da emissora antes do repasse anual
  const broadcastRoll = auditBroadcastContractsOnSeasonRollover(
    state,
    nextYear,
    diplomacySchools,
    nextFunds
  );

  // Renova obrigação anual de escolha de enredo no Modo Carnavalesco para a nova temporada
  let renewedCareer = updatedCareer;
  if (state.playerRole === 'carnavalesco' && renewedCareer && playerSchool) {
    const prevObl = renewedCareer.enredoObligation;
    const nextOblHistory =
      prevObl && !(renewedCareer.enredoObligationHistory ?? []).some((h) => h.id === prevObl.id)
        ? [prevObl, ...(renewedCareer.enredoObligationHistory ?? [])].slice(0, 20)
        : renewedCareer.enredoObligationHistory ?? [];
    renewedCareer = {
      ...renewedCareer,
      enredoObligation: generateCarnavalescoEnredoObligation(
        nextYear,
        playerSchool,
        divisions[playerSchool.divisionId].tier
      ),
      enredoObligationHistory: nextOblHistory,
      pendingRenewalOffer: null,
      renewalOutcomeNote: undefined,
      isDismissed: false,
      dismissedType: null,
      dismissedReason: undefined,
      dismissedFromSchoolId: null,
      isFreeAgent: false,
      externalOffers: [],
      barracaoPlan: renewedCareer.barracaoPlan
        ? {
            alegoriaScale: renewedCareer.barracaoPlan.alegoriaScale,
            alasCount: renewedCareer.barracaoPlan.alasCount,
            recommendedSambaId: null,
          }
        : undefined,
    };
  }

  const { nextHistory: nextYoutubeHistory } = archiveYoutubeRankingsForNextSeason(state);

  let nextBaseState: GameState = {
    ...state,
    year: nextYear,
    week: 1,
    phase: 'preparation',
    carnavalescoCareer: renewedCareer,
    selectedDivisionId: playerSchool ? playerSchool.divisionId : state.selectedDivisionId,
    selectedCity: playerSchool ? playerSchool.city : state.selectedCity,
    divisions,
    divisionFunds: nextFunds,
    broadcastContracts: broadcastRoll.nextBroadcastContracts,
    terminatedBroadcastContracts: broadcastRoll.terminatedBroadcastContracts,
    paradeDrawEvents: {},
    patrons: patronGenRoll.patrons,
    patronInvites: (state.patronInvites ?? []).filter((i) => i.year >= nextYear - 1),
    schools: diplomacySchools,
    professionals: repUpdatedPros,
    economy: nextEconomy,
    staffPoachOffers: poachOffers,
    staffMarketHeat: nextMarketHeat,
    rejectedStaffOffers: {},
    aiDiplomacyLog: [...aiDiplomacyRoll.events, ...(state.aiDiplomacyLog ?? [])].slice(0, 80),
    currentResults: {},
    apuracaoCompleted: {},
    enredoPoolSeed: 0,
    retiredEnredoTitles: nextRetiredEnredoTitles,
    retiredSubjectKeys: nextRetiredSubjectKeys,
    youtubeSambaRankings: {},
    youtubeNationalTop10: [],
    youtubeSambaHistory: nextYoutubeHistory,
    appeals: pruneLeagueAppeals(state.appeals, nextYear, 1, 'preparation'),
    pressStatements: prunePressStatements(state.pressStatements, nextYear, 1, 'preparation'),
    pendingRegulationProposals: [],
    interLeagueAccords: (state.interLeagueAccords ?? []).filter((a) => a.year >= nextYear - 2),
    electionCooldowns: updatedElectionCooldowns,
    diplomacyActed: {},
    sponsorProposals: (state.sponsorProposals ?? []).filter((p) => p.year >= nextYear),
    news: [
      ...caixinhaAdjNews,
      ...broadcastRoll.news,
      ...econRoll.news,
      ...movementNews,
      ...patronRoll.news,
      ...reinforceRoll.news,
      ...financeRoll.news,
      ...marketNews,
      ...state.news,
    ].slice(0, 60),
    changeLog: [...changeEvents, ...(state.changeLog ?? [])].slice(0, 500),
    lastSavedAt: new Date().toISOString(),
  };

  // 8. Garante unicidade de presidentes, recalibra relação com a cúpula de escolas recém-promovidas,
  //    rotaciona conselheiros/indicações IA, atualiza Holding da Elite e realiza eleições da liga (5 anos)
  nextBaseState = ensureCouncilsState(nextBaseState);

  if (allPromotedAdaptations.length > 0 && nextBaseState.councils) {
    const nextCouncils = { ...nextBaseState.councils };
    const nextSchools = { ...nextBaseState.schools };
    for (const pa of allPromotedAdaptations) {
      const sc = nextSchools[pa.schoolId];
      const toDiv = nextBaseState.divisions[pa.toDivId];
      if (!sc || !toDiv) continue;
      const council = nextCouncils[toDiv.leagueId];
      if (!council?.president) continue;

      const prevRel = council.president.relationsBySchool?.[sc.id] ?? 55;
      const traditionCushion = Math.min(6, (sc.historicalTitles ?? 0) * 1.5);
      const targetRel = pa.sameLeague
        ? Math.max(36, Math.min(54, Math.round(prevRel - (13 - traditionCushion * 0.5))))
        : Math.max(38, Math.min(48, Math.round(41 + traditionCushion + (hashSimple(`presrel-${nextYear}-${sc.id}`) % 5))));

      nextCouncils[toDiv.leagueId] = {
        ...council,
        president: {
          ...council.president,
          relationsBySchool: {
            ...(council.president.relationsBySchool ?? {}),
            [sc.id]: targetRel,
          },
        },
      };
      if (sc.promotionAdaptation) {
        nextSchools[sc.id] = {
          ...sc,
          promotionAdaptation: {
            ...sc.promotionAdaptation,
            presRelAfter: targetRel,
          },
        };
      }
    }
    nextBaseState = {
      ...nextBaseState,
      councils: nextCouncils,
      schools: nextSchools,
    };
  }

  nextBaseState = ensureSchoolsFinanceState(nextBaseState);
  nextBaseState = rolloverProsecutorWatchForNextSeason(nextBaseState, nextYear);
  nextBaseState = runAiCouncilRotationAndNominations(nextBaseState);
  const promotedIds = Object.values(nextBaseState.schools)
    .filter((s) => s.lastSeasonMovement === 'promoted')
    .map((s) => s.id);
  nextBaseState = runSeasonalEliteHoldingAI(nextBaseState, nextYear, {
    promotedIds,
    relegatedIds: Array.from(relegatedSet),
  });
  nextBaseState = evaluateAiAllianceBreakawayLeagues(nextBaseState).nextState;
  for (const leagueId of Object.keys(nextBaseState.leagues)) {
    const council = nextBaseState.councils?.[leagueId];
    if (council?.president && council.president.termEndYear < nextYear) {
      nextBaseState = holdLeaguePresidentElection(nextBaseState, leagueId, undefined, { aiAuto: true }).nextState;
    }
  }

  // 9. Transições de carreira da IA (carnavalescos eleitos presidentes / ex-presidentes convidados para carnavalesco)
  nextBaseState = runAiCareerCrossovers(nextBaseState);

  // 9b. Virada anual ativa e competitiva das Academias Comunitárias MS/PB e do Dossiê da Nova Geração de Carnavalescos
  nextBaseState = rolloverMspbAcademiesForNextSeason(nextBaseState, nextYear);
  nextBaseState = rolloverCarnavalescoGenerationForNextSeason(nextBaseState, nextYear);

  // 9c. Consolida hierarquia salarial por renome em todo o elenco (inclusive pratas da casa recém-promovidos)
  const finalNormalizedPros: Record<string, Professional> = {};
  for (const [pid, pro] of Object.entries(nextBaseState.professionals)) {
    finalNormalizedPros[pid] = {
      ...pro,
      salary: normalizeSalaryByRenown(pro, pro.salary, nextEconomy.priceIndex),
    };
  }
  nextBaseState = { ...nextBaseState, professionals: finalNormalizedPros };

  // 10. Sanitiza Mod Alta Cúpula após acessos/rebaixamentos, revisões de vagas e Homeostase Matemática
  const sanitizedCupula = sanitizeAltaCupulaMod(nextBaseState);
  const finalized = syncAllSchoolsAlegoriasByCarnavalesco(runPeriodicGroupSizeReviews(sanitizedCupula));
  return ensureGenerationalMetadata(
    ensureCarnavalescoHistoriesState(
      syncPlayerCarnavalescoOwnership(runMathematicalHomeostasis(finalized, 'seasonal').nextState)
    )
  );
}

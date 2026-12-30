/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CityId,
  DivisionId,
  EliteHoldingAdmissionBallot,
  EliteHoldingAdmissionVote,
  EliteHoldingHistoryEvent,
  EliteHoldingInvite,
  EliteHoldingMemberRecord,
  EliteHoldingMemberStatus,
  GameState,
  LeagueCouncil,
  LeagueEliteHolding,
  LeagueId,
  MarketNewsItem,
  Patron,
  School,
} from '../types/carnaval';
import { ensurePatronsState } from './patrons';
import {
  adjustLeaguePresidentRelation,
  evaluateOutsiderLeagueAlliance,
  getLeaguePresidentRelation,
} from './governance';
import { formatCurrency } from './scoring';
import { applyInflationToCost, getPriceIndex } from './economy';
import {
  estimateProsecutorFineAmount,
  evaluateLeagueProsecutorRisk,
  PROSECUTOR_DEFICIT_SURCHARGE_PCT,
  PROSECUTOR_FINE_PCT,
  PROSECUTOR_MAX_TOLERATED_VIRADAS,
  ViradaProsecutorRiskAssessment,
} from './publicProsecutor';

export const HOLDING_ENTRY_FEE_PCT = 0.3; // 30% do saldo da conta financeira da escola
export const HOLDING_MIN_BUDGET_FOR_ENTRY = 10_000;
export const HOLDING_MAX_SLOTS = 9; // 9 vagas na holding secreta ("incaíveis")
/** Ano-base do reajuste trienal (+15% a cada 3 anos + correção inflacionária) do reforço de pacto da Holding. */
export const HOLDING_PACT_BASE_YEAR = 2027;
export const HOLDING_PACT_STEP_YEARS = 3;
export const HOLDING_PACT_STEP_RATE = 0.15;
/** Janela oficial de retenção do histórico e das votações de ingresso da Holding: 2 anos ([Y-1, Y]). */
export const HOLDING_HISTORY_RETENTION_YEARS = 2;
/** Mínimo de Carnavais no grupo atual que uma escola recém-promovida precisa cumprir antes de pleitear vaga na Holding. */
export const HOLDING_MIN_SEASONS_IN_DIVISION = 5;

export interface HoldingDivisionTenureStatus {
  eligible: boolean;
  seasonsInDivision: number;
  minRequired: number;
  remainingSeasons: number;
  promotedYear?: number;
  reason?: string;
}

/**
 * Verifica se a escola já cumpriu o tempo mínimo de firmação (5 Carnavais) na divisão atual
 * para poder solicitar vaga ou receber convite para a Holding Secreta da Liga.
 * Escolas já estabelecidas na divisão desde o início do jogo (`seasonsInCurrentDivision === undefined`)
 * são consideradas elegíveis imediatamente.
 */
export function getHoldingDivisionTenureEligibility(school: School): HoldingDivisionTenureStatus {
  const seasonsInDivision =
    typeof school.seasonsInCurrentDivision === 'number'
      ? Math.max(0, Math.floor(school.seasonsInCurrentDivision))
      : HOLDING_MIN_SEASONS_IN_DIVISION;
  const eligible = seasonsInDivision >= HOLDING_MIN_SEASONS_IN_DIVISION;
  const remainingSeasons = Math.max(0, HOLDING_MIN_SEASONS_IN_DIVISION - seasonsInDivision);
  const reason = eligible
    ? undefined
    : `A ${school.shortName} subiu de grupo e precisa se firmar por ${HOLDING_MIN_SEASONS_IN_DIVISION} Carnavais na divisão antes de pleitear vaga na Holding (${seasonsInDivision}/${HOLDING_MIN_SEASONS_IN_DIVISION} — faltam ${remainingSeasons} Carnaval${remainingSeasons > 1 ? 'is' : ''}).`;
  return {
    eligible,
    seasonsInDivision,
    minRequired: HOLDING_MIN_SEASONS_IN_DIVISION,
    remainingSeasons,
    promotedYear: school.promotedToCurrentDivisionYear,
    reason,
  };
}

export function pruneHoldingHistory(
  history: EliteHoldingHistoryEvent[] | undefined,
  currentYear: number
): EliteHoldingHistoryEvent[] {
  const minYear = currentYear - (HOLDING_HISTORY_RETENTION_YEARS - 1);
  return (history ?? []).filter((e) => e.year >= minYear).slice(0, 28);
}

export function pruneHoldingAdmissionHistory(
  items: EliteHoldingAdmissionVote[] | undefined,
  currentYear: number
): EliteHoldingAdmissionVote[] {
  const minYear = currentYear - (HOLDING_HISTORY_RETENTION_YEARS - 1);
  return (items ?? []).filter((a) => a.year >= minYear).slice(0, 14);
}

export interface HoldingPactCostBreakdown {
  cost: number;
  baseCost: number;
  triennialCycles: number;
  triennialMultiplier: number;
  triennialPctIncrease: number;
  priceIndex: number;
  inflationPct: number;
  nextAdjustmentYear: number;
  yearsUntilNextAdjustment: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function isPatronAvailable(p: Patron | undefined, year: number): p is Patron {
  return Boolean(p && p.fortune > 0 && !(p.investigatedUntilYear && p.investigatedUntilYear >= year));
}

function getInfluenceLocal(school: School): number {
  if (typeof school.politicalInfluence === 'number') return clamp(school.politicalInfluence, 0, 100);
  const titleBonus = Math.min(18, school.historicalTitles * 1.1 + school.accessTitles * 0.6);
  const ageBonus = Math.min(8, Math.max(0, (2026 - school.foundedYear) / 14));
  return clamp(Math.round(school.prestige * 0.62 + school.community * 0.14 + titleBonus + ageBonus), 25, 98);
}

function getBilateralLocal(schools: Record<string, School>, aId: string, bId: string): number {
  if (aId === bId) return 100;
  const a = schools[aId];
  const b = schools[bId];
  if (!a || !b) return 50;
  const direct = a.diplomacy?.[bId];
  if (typeof direct === 'number') return clamp(direct, 0, 100);
  const rev = b.diplomacy?.[aId];
  if (typeof rev === 'number') return clamp(rev, 0, 100);
  if (a.rivals.includes(bId) || b.rivals.includes(aId)) return 26;
  return 54;
}

function getSchoolPresLocal(school: School): string {
  return school.presidentName?.trim() || `Diretoria ${school.shortName}`;
}

/**
 * Calcula a taxa exata de ingresso na Holding Secreta da Elite:
 * 30% do saldo atual da conta financeira (`budget`) da escola postulante.
 */
export function computeHoldingEntryFee(school: School): number {
  if (school.budget <= 0) return 0;
  return Math.max(1_000, Math.round(school.budget * HOLDING_ENTRY_FEE_PCT));
}

/**
 * Detalha o custo do reforço de pacto na Holding Secreta:
 * - Aumento composto de +15% a cada 3 anos (`HOLDING_PACT_STEP_YEARS`)
 * - Corrigido simultaneamente pelo índice de inflação acumulada (`getPriceIndex`).
 */
const HOLDING_PACT_MAX_EFFECTIVE_CYCLES = 10;

export function getStrengthenPactCostBreakdown(
  state: GameState,
  divisionBaseBudget: number
): HoldingPactCostBreakdown {
  const baseCost = Math.max(14_000, Math.round((divisionBaseBudget * 0.02) / 1000) * 1000);
  const triennialCycles = Math.max(
    0,
    Math.floor((state.year - HOLDING_PACT_BASE_YEAR) / HOLDING_PACT_STEP_YEARS)
  );
  const effectiveCycles = Math.min(triennialCycles, HOLDING_PACT_MAX_EFFECTIVE_CYCLES);
  const triennialMultiplier = Number(
    Math.pow(1 + HOLDING_PACT_STEP_RATE, effectiveCycles).toFixed(4)
  );
  const priceIndex = getPriceIndex(state);
  const cost = applyInflationToCost(baseCost * triennialMultiplier, priceIndex, 1000);
  const nextAdjustmentYear =
    HOLDING_PACT_BASE_YEAR + (triennialCycles + 1) * HOLDING_PACT_STEP_YEARS;

  return {
    cost,
    baseCost,
    triennialCycles,
    triennialMultiplier,
    triennialPctIncrease: Math.round((triennialMultiplier - 1) * 100),
    priceIndex,
    inflationPct: Math.round((priceIndex - 1) * 100),
    nextAdjustmentYear,
    yearsUntilNextAdjustment: Math.max(1, nextAdjustmentYear - state.year),
  };
}

export function getStrengthenPactCost(state: GameState, divisionBaseBudget: number): number {
  return getStrengthenPactCostBreakdown(state, divisionBaseBudget).cost;
}

function getHoldingCodename(leagueId: LeagueId, city: CityId, acronym: string): string {
  const presets: Record<string, string> = {
    LIESA: 'Cúpula da Sapucaí',
    'LIGA-RJ': 'Núcleo da Avenida',
    SUPERLIGA: 'Consórcio da Intendente',
    'LIGA-SP': 'Holding do Anhembi',
    UESP: 'Pacto Paulistano',
  };
  if (presets[leagueId]) return presets[leagueId];
  return city === 'RJ' ? `Holding de Elite ${acronym}` : `Cúpula da ${acronym}`;
}

function getHoldingMaxMembers(leagueSchoolCount: number, _isTopTierLeague: boolean): number {
  if (leagueSchoolCount <= 3) return Math.max(1, leagueSchoolCount - 1);
  if (leagueSchoolCount <= 9) return Math.max(2, leagueSchoolCount - 2);
  return Math.min(HOLDING_MAX_SLOTS, leagueSchoolCount - 1);
}

function getLeagueSchoolsLocal(state: GameState, leagueId: LeagueId): School[] {
  return Object.values(state.schools).filter(
    (s) => state.divisions[s.divisionId]?.leagueId === leagueId
  );
}

function isTopTierLeagueLocal(state: GameState, leagueId: LeagueId): boolean {
  return Object.values(state.divisions).some((d) => d.leagueId === leagueId && d.tier === 1);
}

/**
 * Seleciona os patronos aliados da mesma cidade que comandam a holding secreta da liga.
 */
function selectCommandingPatrons(
  state: GameState,
  leagueId: LeagueId,
  existingIds: string[] = []
): Patron[] {
  const league = state.leagues[leagueId];
  if (!league) return [];
  const cityPatrons = Object.values(state.patrons ?? {}).filter(
    (p) => p.city === league.city && isPatronAvailable(p, state.year)
  );
  if (cityPatrons.length === 0) return [];

  const leagueSchoolIds = new Set(getLeagueSchoolsLocal(state, leagueId).map((s) => s.id));
  const isTopLeague = isTopTierLeagueLocal(state, leagueId);
  const targetCount = isTopLeague ? Math.min(4, cityPatrons.length) : Math.min(3, cityPatrons.length);

  const scored = cityPatrons.map((p) => {
    const backsLeagueSchool = Boolean(p.activeSchoolId && leagueSchoolIds.has(p.activeSchoolId));
    const wasCommander = existingIds.includes(p.id);
    const fortuneScore = clamp((p.fortune / 180_000_000) * 24, 4, 28);
    const powerScore = p.influencePower * 2.1;
    const score =
      powerScore +
      fortuneScore +
      (backsLeagueSchool ? 22 : 0) +
      (wasCommander ? 8 : 0) +
      (isTopLeague && p.influencePower >= 19 ? 10 : 0);
    return { patron: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(2, targetCount)).map((x) => x.patron);
}

/**
 * Calcula o índice de força/elegibilidade (0..100) de uma escola para integrar a Holding Secreta da Elite.
 */
export function computeHoldingPowerScore(
  state: GameState,
  school: School,
  leagueId: LeagueId,
  commandingPatronIds: string[]
): number {
  const influence = getInfluenceLocal(school);
  const presRel = getLeaguePresidentRelation(state, leagueId, school.id);
  const titlesFactor = Math.min(18, school.historicalTitles * 1.6 + school.accessTitles * 0.7);
  const cashRatio = school.annualRevenue > 0 ? school.budget / school.annualRevenue : 0.4;
  const financeBonus = cashRatio >= 0.75 ? 6 : cashRatio >= 0.35 ? 2 : -5;
  const crisisPenalty = school.financialCrisis && !school.financialCrisis.settled ? -14 : 0;

  let patronBonus = 0;
  if (school.patronId) {
    patronBonus = commandingPatronIds.includes(school.patronId) ? 14 : 6;
  }

  let rankMod = 0;
  if (school.lastRank > 0 && school.lastRank <= 3) rankMod = 7;
  else if (school.lastRank >= 4 && school.lastRank <= 6) rankMod = 2;
  else if (school.lastRank >= 10) rankMod = -7;

  if (school.lastSeasonMovement === 'promoted') rankMod -= 3;

  const base =
    school.prestige * 0.36 +
    influence * 0.34 +
    presRel * 0.14 +
    titlesFactor +
    patronBonus +
    financeBonus +
    crisisPenalty +
    rankMod;

  return clamp(Math.round(base), 12, 99);
}

function classifyMemberStatus(standing: number, rankIdx: number): EliteHoldingMemberStatus {
  if (standing >= 76 && rankIdx <= 3) return 'core';
  if (standing < 52) return 'probation';
  return 'member';
}

function computePresidentAlignment(
  state: GameState,
  leagueId: LeagueId,
  memberIds: string[],
  commandingPatrons: Patron[]
): { score: number; aligned: boolean } {
  const avgPresRel =
    memberIds.length > 0
      ? memberIds.reduce((acc, id) => acc + getLeaguePresidentRelation(state, leagueId, id), 0) /
        memberIds.length
      : 58;
  const avgPatronPower =
    commandingPatrons.length > 0
      ? commandingPatrons.reduce((acc, p) => acc + p.influencePower, 0) / commandingPatrons.length
      : 16;
  const council = state.councils?.[leagueId];
  const nominatedByMember = Boolean(
    council?.president?.nominatedBySchoolId &&
      memberIds.includes(council.president.nominatedBySchoolId)
  );
  const score = clamp(
    Math.round(avgPresRel * 0.72 + avgPatronPower * 1.15 + (nominatedByMember ? 12 : 0)),
    22,
    98
  );
  return { score, aligned: score >= 58 };
}

function computeHoldingCohesion(
  schools: Record<string, School>,
  memberIds: string[],
  presidentAlignmentScore: number,
  commandingPatrons: Patron[]
): number {
  if (memberIds.length <= 1) return clamp(Math.round(presidentAlignmentScore * 0.85), 35, 90);
  let relSum = 0;
  let pairs = 0;
  for (let i = 0; i < memberIds.length; i++) {
    for (let j = i + 1; j < memberIds.length; j++) {
      relSum += getBilateralLocal(schools, memberIds[i], memberIds[j]);
      pairs += 1;
    }
  }
  const avgBil = pairs > 0 ? relSum / pairs : 58;
  const patronGlue =
    commandingPatrons.length > 0
      ? Math.min(16, (commandingPatrons.reduce((s, p) => s + p.influencePower, 0) / commandingPatrons.length) * 0.7)
      : 8;
  return clamp(Math.round(avgBil * 0.52 + presidentAlignmentScore * 0.36 + patronGlue), 28, 96);
}

function pickSponsorPatron(school: School, commandingPatrons: Patron[]): Patron | null {
  if (commandingPatrons.length === 0) return null;
  if (school.patronId) {
    const exact = commandingPatrons.find((p) => p.id === school.patronId);
    if (exact) return exact;
  }
  let hash = 0;
  for (let i = 0; i < school.id.length; i++) {
    hash = (hash * 31 + school.id.charCodeAt(i)) | 0;
  }
  return commandingPatrons[Math.abs(hash) % commandingPatrons.length];
}

function buildInitialHolding(state: GameState, leagueId: LeagueId): LeagueEliteHolding | null {
  const league = state.leagues[leagueId];
  if (!league) return null;
  const leagueSchools = getLeagueSchoolsLocal(state, leagueId);
  if (leagueSchools.length < 3) return null;

  const isTopLeague = isTopTierLeagueLocal(state, leagueId);
  const maxMembers = getHoldingMaxMembers(leagueSchools.length, isTopLeague);
  const commandingPatrons = selectCommandingPatrons(state, leagueId);
  const patronIds = commandingPatrons.map((p) => p.id);
  const codename = getHoldingCodename(leagueId, league.city, league.acronym);

  const ranked = [...leagueSchools]
    .map((s) => ({
      school: s,
      score: computeHoldingPowerScore(state, s, leagueId, patronIds),
    }))
    .sort((a, b) => b.score - a.score);

  // Inicia com 8/9 vagas ocupadas (quando há 9 vagas) para manter 1 assento aberto em disputa viva desde o 1º ano,
  // respeitando margem de rebaixamento em cada divisão para não travar a pirâmide.
  const initialTargetCount =
    maxMembers >= HOLDING_MAX_SLOTS ? HOLDING_MAX_SLOTS - 1 : Math.min(maxMembers, Math.max(2, maxMembers - 1));
  const perDivCount: Record<string, number> = {};
  const divCapacity: Record<string, number> = {};
  for (const s of leagueSchools) {
    divCapacity[s.divisionId] = (divCapacity[s.divisionId] ?? 0) + 1;
  }

  const selected: typeof ranked = [];
  for (const entry of ranked) {
    if (selected.length >= initialTargetCount) break;
    const divId = entry.school.divisionId;
    const div = state.divisions[divId];
    const divTotal = divCapacity[divId] ?? 0;
    const divRel = div ? Math.max(1, div.regulation.baseRelegationCount ?? div.regulation.relegationCount ?? 1) : 1;
    const divCap = Math.max(1, divTotal - divRel);
    const used = perDivCount[divId] ?? 0;
    if (used >= divCap) continue;
    selected.push(entry);
    perDivCount[divId] = used + 1;
  }

  const members: EliteHoldingMemberRecord[] = selected.map((entry, idx) => {
    const sponsor = pickSponsorPatron(entry.school, commandingPatrons);
    const standing = clamp(entry.score + (idx <= 1 ? 6 : 0), 50, 96);
    return {
      schoolId: entry.school.id,
      joinedYear: state.year,
      standing,
      patronSponsorId: sponsor?.id ?? null,
      status: classifyMemberStatus(standing, idx),
      lastEvaluationNote:
        idx <= 2
          ? 'Pilar histórico da elite (incaível) com forte respaldo dos patronos aliados.'
          : 'Integrante ativo da cúpula secreta (protegida nas cabines e imune ao descenso).',
    };
  });

  const memberIds = members.map((m) => m.schoolId);
  const presAlign = computePresidentAlignment(state, leagueId, memberIds, commandingPatrons);
  const cohesion = computeHoldingCohesion(
    state.schools,
    memberIds,
    presAlign.score,
    commandingPatrons
  );

  const patronNames = commandingPatrons.map((p) => p.nickname || p.name).join(', ');
  const initEvent: EliteHoldingHistoryEvent = {
    id: `eh_init_${leagueId}_${state.year}`,
    year: state.year,
    type: 'founded',
    summary: `${codename} articulada nos bastidores sob comando de ${patronNames || 'patronos aliados'}, reunindo ${members.length} presidentes de elite junto à presidência da ${league.acronym}.`,
  };

  return {
    leagueId,
    codename,
    foundedYear: state.year,
    maxMembers,
    commandingPatronIds: patronIds,
    presidentAligned: presAlign.aligned,
    presidentAlignmentScore: presAlign.score,
    cohesion,
    secrecyLevel: isTopLeague ? 82 : 76,
    members,
    protectionSuccessCount: 0,
    protectionAttemptCount: 0,
    pendingPlayerInvite: null,
    pendingApplications: [],
    admissionHistory: [],
    lastChurnYear: state.year,
    history: [initEvent],
  };
}

/**
 * Garante que todas as ligas possuam sua Holding Secreta da Elite inicializada e coerente.
 * 100% retrocompatível com saves antigos.
 */
export function ensureEliteHoldingsState(rawState: GameState): GameState {
  let state = rawState.patrons ? rawState : ensurePatronsState(rawState);
  if (!state.councils) return state;

  let changed = false;
  const nextCouncils: Record<LeagueId, LeagueCouncil> = { ...state.councils };

  for (const leagueId of Object.keys(state.leagues) as LeagueId[]) {
    const council = nextCouncils[leagueId];
    const league = state.leagues[leagueId];
    if (!council || !league) continue;

    const leagueSchools = getLeagueSchoolsLocal(state, leagueId);
    const leagueSchoolIds = new Set(leagueSchools.map((s) => s.id));
    if (leagueSchools.length < 3) continue;

    if (!council.eliteHolding) {
      const built = buildInitialHolding(state, leagueId);
      if (built) {
        nextCouncils[leagueId] = {
          ...council,
          maxSeats: built.maxMembers,
          memberSchoolIds: built.members.map((m) => m.schoolId),
          eliteHolding: built,
        };
        changed = true;
      }
      continue;
    }

    const h = council.eliteHolding;
    const activePatronIds = h.commandingPatronIds.filter((pid) =>
      isPatronAvailable(state.patrons?.[pid], state.year)
    );
    const commandingPatrons =
      activePatronIds.length >= 2
        ? activePatronIds.map((pid) => state.patrons![pid])
        : selectCommandingPatrons(state, leagueId, activePatronIds);
    const patronIds = commandingPatrons.map((p) => p.id);

    const validMembers = h.members.filter((m) => leagueSchoolIds.has(m.schoolId));
    const maxMembers = getHoldingMaxMembers(leagueSchools.length, isTopTierLeagueLocal(state, leagueId));

    let nextMembers = validMembers;
    let extraEvents: EliteHoldingHistoryEvent[] = [];

    // Mantém mínimo de 2 membros caso saídas de divisão tenham esvaziado o núcleo
    if (nextMembers.length < 2) {
      const existingSet = new Set(nextMembers.map((m) => m.schoolId));
      const candidates = leagueSchools
        .filter((s) => !existingSet.has(s.id) && s.id !== state.playerSchoolId)
        .map((s) => ({
          s,
          tenureOk: getHoldingDivisionTenureEligibility(s).eligible,
          score: computeHoldingPowerScore(state, s, leagueId, patronIds),
        }))
        .sort((a, b) => Number(b.tenureOk) - Number(a.tenureOk) || b.score - a.score);

      for (const cand of candidates) {
        if (nextMembers.length >= 2) break;
        const sponsor = pickSponsorPatron(cand.s, commandingPatrons);
        nextMembers = [
          ...nextMembers,
          {
            schoolId: cand.s.id,
            joinedYear: state.year,
            standing: clamp(cand.score, 52, 90),
            patronSponsorId: sponsor?.id ?? null,
            status: 'member',
            lastEvaluationNote: `Cooptada para manter o quórum mínimo da ${h.codename}.`,
          },
        ];
        extraEvents.push({
          id: `eh_fill_${leagueId}_${cand.s.id}_${state.year}`,
          year: state.year,
          type: 'admitted',
          schoolId: cand.s.id,
          schoolName: cand.s.shortName,
          patronId: sponsor?.id,
          patronName: sponsor?.name,
          summary: `${cand.s.shortName} ingressou na ${h.codename} apadrinhada por ${sponsor?.name ?? 'patronos aliados'} para recompor o quórum da cúpula.`,
        });
      }
    }

    let nextInvite = h.pendingPlayerInvite ?? null;
    const inviteSchool = nextInvite ? state.schools[nextInvite.schoolId] : undefined;
    if (
      nextInvite &&
      (nextInvite.status !== 'pending' ||
        !leagueSchoolIds.has(nextInvite.schoolId) ||
        nextMembers.some((m) => m.schoolId === nextInvite!.schoolId) ||
        (inviteSchool && !getHoldingDivisionTenureEligibility(inviteSchool).eligible))
    ) {
      nextInvite = null;
    }

    const memberIdsSet = new Set(nextMembers.map((m) => m.schoolId));
    const minHoldingYear = state.year - (HOLDING_HISTORY_RETENTION_YEARS - 1);
    const validPendingApps = (h.pendingApplications ?? []).filter(
      (app) =>
        app.year >= minHoldingYear &&
        leagueSchoolIds.has(app.applicantSchoolId) &&
        !memberIdsSet.has(app.applicantSchoolId) &&
        (app.status === 'pending_player_vote' || app.status === 'awaiting_payment')
    );
    const prunedAdmissionHistory = pruneHoldingAdmissionHistory(h.admissionHistory, state.year);
    const prunedHistory = pruneHoldingHistory([...extraEvents, ...h.history], state.year);

    const memberIds = nextMembers.map((m) => m.schoolId);
    const presAlign = computePresidentAlignment(state, leagueId, memberIds, commandingPatrons);
    const cohesion = computeHoldingCohesion(
      state.schools,
      memberIds,
      presAlign.score,
      commandingPatrons
    );

    const councilOutOfSync =
      council.maxSeats !== maxMembers ||
      council.memberSchoolIds.join(',') !== memberIds.join(',');

    const needsSync =
      councilOutOfSync ||
      patronIds.join(',') !== h.commandingPatronIds.join(',') ||
      nextMembers.length !== h.members.length ||
      maxMembers !== h.maxMembers ||
      nextInvite !== (h.pendingPlayerInvite ?? null) ||
      validPendingApps.length !== (h.pendingApplications ?? []).length ||
      !h.admissionHistory ||
      prunedAdmissionHistory.length !== (h.admissionHistory ?? []).length ||
      prunedHistory.length !== h.history.length ||
      extraEvents.length > 0 ||
      Math.abs(presAlign.score - h.presidentAlignmentScore) >= 3 ||
      Math.abs(cohesion - h.cohesion) >= 3;

    if (needsSync) {
      nextCouncils[leagueId] = {
        ...council,
        maxSeats: maxMembers,
        memberSchoolIds: memberIds,
        eliteHolding: {
          ...h,
          maxMembers,
          commandingPatronIds: patronIds,
          members: nextMembers,
          presidentAligned: presAlign.aligned,
          presidentAlignmentScore: presAlign.score,
          cohesion,
          pendingPlayerInvite: nextInvite,
          pendingApplications: validPendingApps,
          admissionHistory: prunedAdmissionHistory,
          history: prunedHistory,
        },
      };
      changed = true;
    }
  }

  return changed ? { ...state, councils: nextCouncils } : state;
}

export function isSchoolInEliteHolding(
  state: GameState,
  leagueId: LeagueId,
  schoolId?: string | null
): boolean {
  if (!schoolId) return false;
  return Boolean(
    state.councils?.[leagueId]?.eliteHolding?.members.some((m) => m.schoolId === schoolId)
  );
}

/**
 * Retorna os IDs das escolas "incaíveis" dentro de uma divisão:
 * membros ativos da Holding Secreta da liga.
 * Garante sempre pelo menos 1 agremiação fora da proteção em divisões com descenso ativo,
 * preservando o equilíbrio matemático da tabela.
 */
export function getDivisionHoldingMemberIds(
  state: GameState | undefined,
  divisionId: DivisionId
): Set<string> {
  if (!state) return new Set<string>();
  const div = state.divisions[divisionId];
  if (!div) return new Set<string>();
  const council = state.councils?.[div.leagueId];
  const holding = council?.eliteHolding;

  const divSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  const divSchoolSet = new Set(divSchools.map((s) => s.id));

  if (!holding || holding.members.length === 0) return new Set<string>();
  const membersInDiv = holding.members
    .filter((m) => divSchoolSet.has(m.schoolId))
    .sort((a, b) => b.standing - a.standing)
    .map((m) => m.schoolId);

  if (membersInDiv.length === 0) return new Set<string>();
  const maxProtected = Math.max(0, divSchools.length - 1);
  return new Set(membersInDiv.slice(0, maxProtected));
}

/* ============================================================================
 * VOTAÇÃO DIPLOMÁTICA DE INGRESSO NA HOLDING + TAXA OBRIGATÓRIA DE 30% DO CAIXA
 * ========================================================================== */

export interface HoldingAdmissionMemberPreview {
  schoolId: string;
  schoolName: string;
  presidentName: string;
  diplomacy: number;
  isRival: boolean;
  favorProb: number;
  stance: 'support' | 'undecided' | 'oppose';
}

export interface HoldingAdmissionEstimate {
  avgDiplomacy: number;
  likelyFor: number;
  undecided: number;
  likelyAgainst: number;
  estimatedApprovalPct: number;
  requiredEntryFee: number; // exatos 30% do saldo financeiro
  canPayEntryFee: boolean;
  tenureEligible: boolean;
  seasonsInDivision: number;
  minRequiredSeasons: number;
  remainingSeasons: number;
  tenureReason?: string;
  isFull: boolean;
  memberPreviews: HoldingAdmissionMemberPreview[];
}

function computeMemberAdmissionFavorProb(params: {
  voterSchool: School;
  voterRecord: EliteHoldingMemberRecord;
  applicant: School;
  diplomacy: number;
  applicantPower: number;
  holdingFull: boolean;
  isWeakestIncumbent: boolean;
  commandingPatronIds: string[];
}): number {
  const {
    voterSchool,
    voterRecord,
    applicant,
    diplomacy,
    applicantPower,
    holdingFull,
    isWeakestIncumbent,
    commandingPatronIds,
  } = params;

  const isRival =
    voterSchool.rivals.includes(applicant.id) || applicant.rivals.includes(voterSchool.id);

  // Diplomacia bilateral é o pilar central da votação de entrada na holding!
  let prob = 0.08;
  if (diplomacy >= 84) prob = 0.92;
  else if (diplomacy >= 74) prob = 0.78;
  else if (diplomacy >= 64) prob = 0.62;
  else if (diplomacy >= 54) prob = 0.44;
  else if (diplomacy >= 44) prob = 0.25;
  else prob = 0.10;

  // Ajuste contínuo por diplomacia dentro da faixa
  prob += (diplomacy - 58) * 0.0055;

  // Prestígio, peso político e patrono aliado somam respaldo secundário
  prob += clamp((applicantPower - 66) * 0.006, -0.14, 0.14);
  if (applicant.patronId && commandingPatronIds.includes(applicant.patronId)) {
    prob += 0.12;
  }

  // Rivalidade direta trava forte (a menos que a diplomacia tenha sido reconstruída)
  if (isRival) {
    prob -= diplomacy >= 72 ? 0.16 : 0.42;
  }

  // Quando o núcleo já está lotado, o membro mais fraco ou em risco teme perder a própria vaga!
  if (holdingFull && (isWeakestIncumbent || voterRecord.status === 'probation')) {
    prob -= 0.26;
  } else if (holdingFull) {
    prob -= 0.06;
  }

  // Crise financeira grave gera desconfiança nas demais escolas da cúpula
  if (applicant.financialCrisis && !applicant.financialCrisis.settled) {
    prob -= 0.18;
  }

  return clamp(prob, 0.04, 0.96);
}

/**
 * Estima a chance de aprovação de uma escola que deseja solicitar entrada na Holding Secreta
 * com base na diplomacia atual com cada integrante do núcleo + calcula a taxa exata de 30% do caixa.
 */
export function estimateHoldingAdmissionChance(
  rawState: GameState,
  leagueId: LeagueId,
  applicantSchoolId: string
): HoldingAdmissionEstimate | null {
  const state = ensureEliteHoldingsState(rawState);
  const holding = state.councils?.[leagueId]?.eliteHolding;
  const applicant = state.schools[applicantSchoolId];
  if (!holding || !applicant) return null;

  const applicantPower = computeHoldingPowerScore(
    state,
    applicant,
    leagueId,
    holding.commandingPatronIds
  );
  const holdingFull = holding.members.length >= holding.maxMembers;
  const weakestStanding =
    holding.members.length > 0 ? Math.min(...holding.members.map((m) => m.standing)) : 0;

  const memberPreviews: HoldingAdmissionMemberPreview[] = [];
  let dipSum = 0;
  let probSum = 0;
  let likelyFor = 0;
  let undecided = 0;
  let likelyAgainst = 0;

  for (const rec of holding.members) {
    const voter = state.schools[rec.schoolId];
    if (!voter) continue;
    const dip = getBilateralLocal(state.schools, voter.id, applicant.id);
    const isRival = voter.rivals.includes(applicant.id) || applicant.rivals.includes(voter.id);
    const favorProb = computeMemberAdmissionFavorProb({
      voterSchool: voter,
      voterRecord: rec,
      applicant,
      diplomacy: dip,
      applicantPower,
      holdingFull,
      isWeakestIncumbent: rec.standing <= weakestStanding + 2,
      commandingPatronIds: holding.commandingPatronIds,
    });
    dipSum += dip;
    probSum += favorProb;

    const stance: HoldingAdmissionMemberPreview['stance'] =
      favorProb >= 0.62 ? 'support' : favorProb <= 0.38 ? 'oppose' : 'undecided';
    if (stance === 'support') likelyFor += 1;
    else if (stance === 'oppose') likelyAgainst += 1;
    else undecided += 1;

    memberPreviews.push({
      schoolId: voter.id,
      schoolName: voter.shortName,
      presidentName: getSchoolPresLocal(voter),
      diplomacy: dip,
      isRival,
      favorProb,
      stance,
    });
  }

  const count = Math.max(1, memberPreviews.length);
  const avgDiplomacy = Math.round(dipSum / count);
  const avgProb = probSum / count;
  const estimatedApprovalPct = clamp(
    Math.round((0.5 + (avgProb - 0.5) * 1.95) * 100),
    5,
    96
  );

  const tenure = getHoldingDivisionTenureEligibility(applicant);

  return {
    avgDiplomacy,
    likelyFor,
    undecided,
    likelyAgainst,
    estimatedApprovalPct,
    requiredEntryFee: computeHoldingEntryFee(applicant),
    canPayEntryFee: applicant.budget >= HOLDING_MIN_BUDGET_FOR_ENTRY,
    tenureEligible: tenure.eligible,
    seasonsInDivision: tenure.seasonsInDivision,
    minRequiredSeasons: tenure.minRequired,
    remainingSeasons: tenure.remainingSeasons,
    tenureReason: tenure.reason,
    isFull: holdingFull,
    memberPreviews,
  };
}

/**
 * Conclui a admissão efetiva na Holding mediante pagamento obrigatório de 30% do saldo financeiro da escola.
 */
function finalizeHoldingAdmissionWith30PctFee(
  state: GameState,
  leagueId: LeagueId,
  applicantSchoolId: string,
  voteRecord: EliteHoldingAdmissionVote,
  options?: { sponsorPatronId?: string | null }
): { nextState: GameState; paidFee: number; ok: boolean; message: string } {
  const council = state.councils?.[leagueId];
  const league = state.leagues[leagueId];
  const holding = council?.eliteHolding;
  const applicant = state.schools[applicantSchoolId];
  if (!council || !league || !holding || !applicant) {
    return { nextState: state, paidFee: 0, ok: false, message: 'Dados da holding indisponíveis.' };
  }
  if (applicant.budget < HOLDING_MIN_BUDGET_FOR_ENTRY) {
    return {
      nextState: state,
      paidFee: 0,
      ok: false,
      message: `A ${applicant.shortName} não possui saldo financeiro positivo suficiente para quitar a taxa obrigatória de 30% da conta.`,
    };
  }

  const paidFee = computeHoldingEntryFee(applicant);
  const commandingPatrons = holding.commandingPatronIds
    .map((pid) => state.patrons?.[pid])
    .filter((p): p is Patron => isPatronAvailable(p, state.year));
  const sponsor =
    (options?.sponsorPatronId && commandingPatrons.find((p) => p.id === options.sponsorPatronId)) ||
    pickSponsorPatron(applicant, commandingPatrons);

  const power = computeHoldingPowerScore(state, applicant, leagueId, holding.commandingPatronIds);
  let nextMembers = [...holding.members.filter((m) => m.schoolId !== applicantSchoolId)];
  const events: EliteHoldingHistoryEvent[] = [];

  if (nextMembers.length >= holding.maxMembers) {
    const weakest = [...nextMembers].sort((a, b) => a.standing - b.standing)[0];
    if (weakest) {
      const wSchool = state.schools[weakest.schoolId];
      nextMembers = nextMembers.filter((m) => m.schoolId !== weakest.schoolId);
      events.push({
        id: `eh_oust_vote_${leagueId}_${weakest.schoolId}_${Date.now()}`,
        year: state.year,
        type: 'expelled',
        schoolId: weakest.schoolId,
        schoolName: wSchool?.shortName,
        summary: `${wSchool?.shortName ?? 'Escola'} perdeu assento na ${holding.codename} após a aprovação e entrada da ${applicant.shortName}.`,
      });
    }
  }

  const newStanding = clamp(Math.max(62, power + 3), 58, 95);
  nextMembers.push({
    schoolId: applicantSchoolId,
    joinedYear: state.year,
    standing: newStanding,
    patronSponsorId: sponsor?.id ?? null,
    status: newStanding >= 78 ? 'core' : 'member',
    lastEvaluationNote: `Aprovada em votação (${voteRecord.votesFor}×${voteRecord.votesAgainst}) e quitou 30% da conta (${formatCurrency(paidFee)}).`,
  });
  nextMembers.sort((a, b) => b.standing - a.standing);
  nextMembers = nextMembers.map((m, idx) => ({
    ...m,
    status: classifyMemberStatus(m.standing, idx),
  }));

  const resolvedVote: EliteHoldingAdmissionVote = {
    ...voteRecord,
    requiredEntryFee: paidFee,
    status: 'admitted',
    summary: `ADMITIDA (${voteRecord.votesFor}×${voteRecord.votesAgainst} · dipl. média ${voteRecord.avgDiplomacy}/100): ${applicant.shortName} pagou 30% da conta financeira (${formatCurrency(paidFee)}) e ingressou na ${holding.codename}.`,
  };

  events.unshift({
    id: `eh_admit_30_${leagueId}_${applicantSchoolId}_${Date.now()}`,
    year: state.year,
    type: 'admitted',
    schoolId: applicantSchoolId,
    schoolName: applicant.shortName,
    patronId: sponsor?.id,
    patronName: sponsor?.name,
    summary: resolvedVote.summary,
  });

  const updatedSchools: Record<string, School> = {
    ...state.schools,
    [applicantSchoolId]: {
      ...applicant,
      budget: applicant.budget - paidFee,
      politicalInfluence: clamp(getInfluenceLocal(applicant) + 4, 10, 100),
    },
  };

  const memberIds = nextMembers.map((m) => m.schoolId);
  const presAlign = computePresidentAlignment(
    { ...state, schools: updatedSchools },
    leagueId,
    memberIds,
    commandingPatrons
  );
  const cohesion = computeHoldingCohesion(
    updatedSchools,
    memberIds,
    presAlign.score,
    commandingPatrons
  );

  const nextPending = (holding.pendingApplications ?? []).filter(
    (a) => a.id !== voteRecord.id && a.applicantSchoolId !== applicantSchoolId
  );
  const nextAdmissionHistory = pruneHoldingAdmissionHistory(
    [resolvedVote, ...(holding.admissionHistory ?? []).filter((a) => a.id !== voteRecord.id)],
    state.year
  );

  let nextState: GameState = {
    ...state,
    schools: updatedSchools,
    councils: {
      ...state.councils!,
      [leagueId]: {
        ...council,
        maxSeats: holding.maxMembers,
        memberSchoolIds: memberIds,
        eliteHolding: {
          ...holding,
          members: nextMembers,
          presidentAligned: presAlign.aligned,
          presidentAlignmentScore: presAlign.score,
          cohesion,
          pendingPlayerInvite:
            holding.pendingPlayerInvite?.schoolId === applicantSchoolId
              ? null
              : holding.pendingPlayerInvite,
          pendingApplications: nextPending,
          admissionHistory: nextAdmissionHistory,
          history: pruneHoldingHistory([...events, ...holding.history], state.year),
        },
      },
    },
    news: [
      {
        id: `news_eh_admit30_${state.year}_${leagueId}_${applicantSchoolId}_${Date.now()}`,
        year: state.year,
        city: league.city,
        type: 'regulation' as const,
        headline: `Bastidores da ${league.acronym}: ${applicant.shortName} paga 30% do caixa e entra na ${holding.codename}`,
        detail: `Aprovada pelos presidentes do núcleo (${voteRecord.votesFor}×${voteRecord.votesAgainst}), a escola desembolsou ${formatCurrency(paidFee)} para integrar o bloco de proteção da elite.`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };

  nextState = adjustLeaguePresidentRelation(nextState, leagueId, applicantSchoolId, 8);
  return {
    nextState,
    paidFee,
    ok: true,
    message: `Ingresso confirmado! ${applicant.shortName} pagou 30% da conta financeira (${formatCurrency(paidFee)}) e agora integra a ${holding.codename}.`,
  };
}

/**
 * Conduz a votação secreta das escolas da Holding para decidir se aceitam ou rejeitam uma escola postulante
 * (jogador ou IA) com base na diplomacia bilateral.
 * Se aprovada:
 * - Jogador: aguarda confirmação de pagamento obrigatório de 30% do saldo da conta financeira.
 * - IA: avalia viabilidade financeira e, se topar, paga imediatamente os 30% da conta e ingressa!
 */
export function conductHoldingAdmissionVote(
  rawState: GameState,
  leagueId: LeagueId,
  applicantSchoolId: string,
  options?: {
    autoResolvePlayerMemberVote?: boolean;
    playerMemberVote?: 'for' | 'against' | 'abstain';
    existingPendingAppId?: string;
  }
): {
  nextState: GameState;
  voteRecord: EliteHoldingAdmissionVote | null;
  message: string;
} {
  const state = ensureEliteHoldingsState(rawState);
  const council = state.councils?.[leagueId];
  const league = state.leagues[leagueId];
  const holding = council?.eliteHolding;
  const applicant = state.schools[applicantSchoolId];

  if (!council || !league || !holding || !applicant) {
    return { nextState: state, voteRecord: null, message: 'Holding secreta indisponível nesta liga.' };
  }
  if (holding.members.some((m) => m.schoolId === applicantSchoolId)) {
    return { nextState: state, voteRecord: null, message: `${applicant.shortName} já integra a ${holding.codename}.` };
  }
  const applicantTenure = getHoldingDivisionTenureEligibility(applicant);
  if (!applicantTenure.eligible) {
    return {
      nextState: state,
      voteRecord: null,
      message:
        applicantTenure.reason ??
        `A ${applicant.shortName} precisa cumprir ${HOLDING_MIN_SEASONS_IN_DIVISION} Carnavais na divisão antes de pleitear vaga na Holding.`,
    };
  }

  const isPlayerApplicant = !state.directorMode && state.playerSchoolId === applicantSchoolId;
  const playerIsHoldingMember =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    Boolean(state.playerSchoolId && holding.members.some((m) => m.schoolId === state.playerSchoolId));

  const applicantPower = computeHoldingPowerScore(
    state,
    applicant,
    leagueId,
    holding.commandingPatronIds
  );
  const holdingFull = holding.members.length >= holding.maxMembers;
  const weakestStanding =
    holding.members.length > 0 ? Math.min(...holding.members.map((m) => m.standing)) : 0;

  const ballots: EliteHoldingAdmissionBallot[] = [];
  let dipSum = 0;
  let votesFor = 0;
  let votesAgainst = 0;
  let abstentions = 0;
  let awaitingPlayerBallot = false;

  for (const rec of holding.members) {
    const voter = state.schools[rec.schoolId];
    if (!voter) continue;
    const dip = getBilateralLocal(state.schools, voter.id, applicant.id);
    dipSum += dip;

    const isPlayerVoter = playerIsHoldingMember && state.playerSchoolId === voter.id;

    // Se o jogador é membro da holding e uma escola IA pediu entrada, aguarda voto do jogador!
    if (isPlayerVoter && !isPlayerApplicant && !options?.autoResolvePlayerMemberVote) {
      if (options?.playerMemberVote) {
        const pv = options.playerMemberVote;
        if (pv === 'for') votesFor += 1;
        else if (pv === 'against') votesAgainst += 1;
        else abstentions += 1;
        ballots.push({
          schoolId: voter.id,
          schoolName: voter.shortName,
          presidentName: getSchoolPresLocal(voter),
          diplomacy: dip,
          vote: pv,
          reason: 'Voto secreto registrado pela sua presidência na cúpula.',
        });
        continue;
      } else {
        awaitingPlayerBallot = true;
        continue;
      }
    }

    const isRival = voter.rivals.includes(applicant.id) || applicant.rivals.includes(voter.id);
    const isWeakest = rec.standing <= weakestStanding + 2;
    const favorProb = computeMemberAdmissionFavorProb({
      voterSchool: voter,
      voterRecord: rec,
      applicant,
      diplomacy: dip,
      applicantPower,
      holdingFull,
      isWeakestIncumbent: isWeakest,
      commandingPatronIds: holding.commandingPatronIds,
    });

    let vote: 'for' | 'against' | 'abstain';
    let reason: string;

    if (Math.abs(favorProb - 0.5) < 0.05 && Math.random() < 0.14) {
      vote = 'abstain';
      reason = `Manteve postura neutra (diplomacia ${dip}/100) e deixou a decisão para o restante da cúpula.`;
    } else if (Math.random() < favorProb) {
      vote = 'for';
      if (dip >= 74) {
        reason = `Forte aliança diplomática (${dip}/100): apoiou a entrada de ${applicant.shortName} no núcleo.`;
      } else if (applicant.patronId && holding.commandingPatronIds.includes(applicant.patronId)) {
        reason = `Atendeu à articulação dos patronos aliados (diplomacia ${dip}/100).`;
      } else {
        reason = `Avaliou boa relação (${dip}/100) e peso político de ${applicant.shortName} favoráveis à elite.`;
      }
    } else {
      vote = 'against';
      if (isRival) {
        reason = `Rivalidade direta (diplomacia ${dip}/100): vetou o ingresso no grupinho protegido.`;
      } else if (holdingFull && (isWeakest || rec.status === 'probation')) {
        reason = `Temeu perder a própria vaga no núcleo lotado (diplomacia ${dip}/100).`;
      } else if (dip < 52) {
        reason = `Diplomacia baixa (${dip}/100): falta de confiança para abrir os bastidores da cúpula.`;
      } else {
        reason = `Preferiu manter o círculo fechado e rejeitou a adesão (diplomacia ${dip}/100).`;
      }
    }

    if (vote === 'for') votesFor += 1;
    else if (vote === 'against') votesAgainst += 1;
    else abstentions += 1;

    ballots.push({
      schoolId: voter.id,
      schoolName: voter.shortName,
      presidentName: getSchoolPresLocal(voter),
      diplomacy: dip,
      vote,
      reason,
    });
  }

  const avgDiplomacy = Math.round(dipSum / Math.max(1, holding.members.length));
  const entryFee30 = computeHoldingEntryFee(applicant);
  const voteId =
    options?.existingPendingAppId ??
    `eh_app_${state.year}_${leagueId}_${applicantSchoolId}_${Date.now()}`;

  // Se aguarda o voto do jogador (que já é integrante da holding) sobre uma escola IA postulante:
  if (awaitingPlayerBallot) {
    const pendingApp: EliteHoldingAdmissionVote = {
      id: voteId,
      year: state.year,
      leagueId,
      applicantSchoolId,
      applicantSchoolName: applicant.shortName,
      isPlayerApplicant: false,
      avgDiplomacy,
      votesFor,
      votesAgainst,
      abstentions,
      approvedByVote: false,
      requiredEntryFee: entryFee30,
      status: 'pending_player_vote',
      ballots,
      summary: `${applicant.shortName} solicitou ingresso na ${holding.codename} (diplomacia média ${avgDiplomacy}/100). Placar parcial: ${votesFor}×${votesAgainst} — aguardando seu voto secreto.`,
    };
    const nextPending = [
      pendingApp,
      ...(holding.pendingApplications ?? []).filter((a) => a.applicantSchoolId !== applicantSchoolId),
    ].slice(0, 4);

    const nextState: GameState = {
      ...state,
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          eliteHolding: {
            ...holding,
            pendingApplications: nextPending,
          },
        },
      },
    };
    return { nextState, voteRecord: pendingApp, message: pendingApp.summary };
  }

  // Apuração do placar (empate resolvido pelo alinhamento com o Presidente da Liga e patronos aliados)
  const presRel = getLeaguePresidentRelation(state, leagueId, applicantSchoolId);
  const hasCommandPatron = Boolean(
    applicant.patronId && holding.commandingPatronIds.includes(applicant.patronId)
  );
  const tieApproved =
    votesFor === votesAgainst && (presRel >= 60 || (hasCommandPatron && avgDiplomacy >= 52));
  const approvedByVote = votesFor > votesAgainst || tieApproved;

  // Caso 1: REJEITADA NA VOTAÇÃO DIPLOMÁTICA
  if (!approvedByVote) {
    const rejectedVote: EliteHoldingAdmissionVote = {
      id: voteId,
      year: state.year,
      leagueId,
      applicantSchoolId,
      applicantSchoolName: applicant.shortName,
      isPlayerApplicant,
      avgDiplomacy,
      votesFor,
      votesAgainst,
      abstentions,
      approvedByVote: false,
      requiredEntryFee: entryFee30,
      status: 'rejected',
      ballots,
      summary: `REJEITADA (${votesFor}×${votesAgainst} · dipl. média ${avgDiplomacy}/100): as escolas da ${holding.codename} barraram a entrada de ${applicant.shortName}.`,
    };
    const evt: EliteHoldingHistoryEvent = {
      id: `eh_rej_${leagueId}_${applicantSchoolId}_${Date.now()}`,
      year: state.year,
      type: 'admission_rejected',
      schoolId: applicantSchoolId,
      schoolName: applicant.shortName,
      summary: rejectedVote.summary,
    };
    const nextState: GameState = {
      ...state,
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          eliteHolding: {
            ...holding,
            pendingApplications: (holding.pendingApplications ?? []).filter(
              (a) => a.id !== voteId && a.applicantSchoolId !== applicantSchoolId
            ),
            admissionHistory: pruneHoldingAdmissionHistory(
              [rejectedVote, ...(holding.admissionHistory ?? [])],
              state.year
            ),
            history: pruneHoldingHistory([evt, ...holding.history], state.year),
          },
        },
      },
      lastSavedAt: new Date().toISOString(),
    };
    return {
      nextState,
      voteRecord: rejectedVote,
      message: `${applicant.shortName} foi rejeitada na votação secreta da ${holding.codename} (${votesFor}×${votesAgainst}). Melhore a diplomacia com as integrantes do núcleo!`,
    };
  }

  // Caso 2: APROVADA NA VOTAÇÃO — JOGADOR -> aguarda confirmação de pagamento obrigatório de 30% da conta financeira
  if (isPlayerApplicant) {
    const awaitingApp: EliteHoldingAdmissionVote = {
      id: voteId,
      year: state.year,
      leagueId,
      applicantSchoolId,
      applicantSchoolName: applicant.shortName,
      isPlayerApplicant: true,
      avgDiplomacy,
      votesFor,
      votesAgainst,
      abstentions,
      approvedByVote: true,
      requiredEntryFee: entryFee30,
      status: 'awaiting_payment',
      ballots,
      summary: `APROVADA NA VOTAÇÃO (${votesFor}×${votesAgainst} · dipl. média ${avgDiplomacy}/100)! Pague 30% do saldo da conta financeira (${formatCurrency(entryFee30)}) para oficializar a entrada na ${holding.codename}.`,
    };
    const nextState: GameState = {
      ...state,
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          eliteHolding: {
            ...holding,
            pendingApplications: [
              awaitingApp,
              ...(holding.pendingApplications ?? []).filter(
                (a) => a.applicantSchoolId !== applicantSchoolId
              ),
            ].slice(0, 4),
            admissionHistory: pruneHoldingAdmissionHistory(
              [awaitingApp, ...(holding.admissionHistory ?? [])],
              state.year
            ),
          },
        },
      },
      lastSavedAt: new Date().toISOString(),
    };
    return {
      nextState,
      voteRecord: awaitingApp,
      message: awaitingApp.summary,
    };
  }

  // Caso 3: APROVADA NA VOTAÇÃO — ESCOLA IA -> avalia e paga os 30% da conta financeira!
  const div = state.divisions[applicant.divisionId];
  const minSafeReserve = Math.max(HOLDING_MIN_BUDGET_FOR_ENTRY, (div?.baseBudget ?? 500_000) * 0.14);
  const postFeeReserve = applicant.budget - entryFee30;
  const fearsRelegation = applicant.lastRank >= 9 || applicant.lastSeasonMovement === 'promoted';
  const aiWillingness = clamp(
    0.72 +
      (postFeeReserve >= minSafeReserve ? 0.16 : -0.22) +
      (fearsRelegation ? 0.14 : 0) +
      (applicant.patronId ? 0.10 : 0) -
      (applicant.financialCrisis && !applicant.financialCrisis.settled ? 0.35 : 0),
    0.22,
    0.96
  );

  if (applicant.budget >= HOLDING_MIN_BUDGET_FOR_ENTRY && Math.random() < aiWillingness) {
    const baseVote: EliteHoldingAdmissionVote = {
      id: voteId,
      year: state.year,
      leagueId,
      applicantSchoolId,
      applicantSchoolName: applicant.shortName,
      isPlayerApplicant: false,
      avgDiplomacy,
      votesFor,
      votesAgainst,
      abstentions,
      approvedByVote: true,
      requiredEntryFee: entryFee30,
      status: 'admitted',
      ballots,
      summary: '',
    };
    const fin = finalizeHoldingAdmissionWith30PctFee(state, leagueId, applicantSchoolId, baseVote);
    return {
      nextState: fin.nextState,
      voteRecord:
        fin.nextState.councils?.[leagueId]?.eliteHolding?.admissionHistory?.[0] ?? baseVote,
      message: fin.message,
    };
  }

  // Escola IA recua diante do custo de 30% do caixa
  const declinedVote: EliteHoldingAdmissionVote = {
    id: voteId,
    year: state.year,
    leagueId,
    applicantSchoolId,
    applicantSchoolName: applicant.shortName,
    isPlayerApplicant: false,
    avgDiplomacy,
    votesFor,
    votesAgainst,
    abstentions,
    approvedByVote: true,
    requiredEntryFee: entryFee30,
    status: 'declined_fee',
    ballots,
    summary: `DESISTIU DA TAXA (${votesFor}×${votesAgainst}): aprovada pela cúpula, mas ${applicant.shortName} recuou diante da taxa obrigatória de 30% da conta (${formatCurrency(entryFee30)}).`,
  };
  const evt: EliteHoldingHistoryEvent = {
    id: `eh_fee_dec_${leagueId}_${applicantSchoolId}_${Date.now()}`,
    year: state.year,
    type: 'fee_declined',
    schoolId: applicantSchoolId,
    schoolName: applicant.shortName,
    summary: declinedVote.summary,
  };
  const nextState: GameState = {
    ...state,
    councils: {
      ...state.councils!,
      [leagueId]: {
        ...council,
        eliteHolding: {
          ...holding,
          pendingApplications: (holding.pendingApplications ?? []).filter(
            (a) => a.id !== voteId && a.applicantSchoolId !== applicantSchoolId
          ),
          admissionHistory: pruneHoldingAdmissionHistory(
            [declinedVote, ...(holding.admissionHistory ?? [])],
            state.year
          ),
          history: pruneHoldingHistory([evt, ...holding.history], state.year),
        },
      },
    },
    lastSavedAt: new Date().toISOString(),
  };
  return {
    nextState,
    voteRecord: declinedVote,
    message: declinedVote.summary,
  };
}

/**
 * Escolas IA fora da holding avaliam estrategicamente sua diplomacia, saldo e ambição
 * e solicitam formalmente ingresso no grupinho protegido (passando pela votação e taxa de 30%).
 */
function runAiHoldingAdmissionAttemptsForLeague(
  state: GameState,
  leagueId: LeagueId,
  maxAttempts: number,
  autoResolvePlayerMemberVote: boolean
): GameState {
  let working = state;
  const holding = working.councils?.[leagueId]?.eliteHolding;
  if (!holding || holding.members.length === 0) return working;

  const memberSet = new Set(holding.members.map((m) => m.schoolId));
  const pendingSet = new Set((holding.pendingApplications ?? []).map((a) => a.applicantSchoolId));

  const candidates = getLeagueSchoolsLocal(working, leagueId)
    .filter((s) => {
      if (memberSet.has(s.id) || pendingSet.has(s.id)) return false;
      if (!working.directorMode && s.id === working.playerSchoolId) return false;
      if (s.budget < HOLDING_MIN_BUDGET_FOR_ENTRY) return false;
      if (!getHoldingDivisionTenureEligibility(s).eligible) return false;
      return true;
    })
    .map((s) => {
      const est = estimateHoldingAdmissionChance(working, leagueId, s.id);
      const power = computeHoldingPowerScore(working, s, leagueId, holding.commandingPatronIds);
      const ambition =
        (est?.estimatedApprovalPct ?? 20) * 0.55 +
        power * 0.35 +
        (s.lastRank >= 8 ? 14 : 0) +
        (s.patronId ? 10 : 0) +
        (s.budget > (working.divisions[s.divisionId]?.baseBudget ?? 500_000) * 0.45 ? 10 : 0);
      return { school: s, est, power, ambition };
    })
    .filter((c) => (c.est?.avgDiplomacy ?? 0) >= 44 && (c.est?.estimatedApprovalPct ?? 0) >= 24)
    .sort((a, b) => b.ambition - a.ambition);

  let attempts = 0;
  for (const cand of candidates) {
    if (attempts >= maxAttempts) break;
    const tryChance = clamp(
      0.34 + ((cand.est?.estimatedApprovalPct ?? 40) - 35) * 0.009 + (cand.school.lastRank >= 9 ? 0.16 : 0),
      0.24,
      0.86
    );
    if (Math.random() > tryChance) continue;

    const res = conductHoldingAdmissionVote(working, leagueId, cand.school.id, {
      autoResolvePlayerMemberVote,
    });
    working = res.nextState;
    attempts += 1;
  }

  return working;
}

/* ============================================================================
 * PROTEÇÃO NAS PLENÁRIAS DE VIRADA DE MESA (REBAIXAMENTO)
 * ========================================================================== */

export interface SchoolHoldingWeightEvaluation {
  schoolId: string;
  schoolName: string;
  weightScore: number; // 0..100
  tier: 'gigante' | 'peso_pesado' | 'tradicional' | 'emergente';
  tierLabel: string;
  isHoldingMember: boolean;
  isHoldingCore: boolean;
  estimatedMpFine: number;
  fundBalanceBefore: number;
  fundBalanceAfterFine: number;
  wouldTurnFundNegative: boolean;
  worthFacingMp: boolean;
  mpWillingnessFactor: number; // -0.55..+0.35 ajuste sobre propensão de voto da Holding diante do MP
  summary: string;
}

/**
 * Avalia o peso político, histórico e comercial da escola que pediu a virada de mesa na Holding
 * frente ao custo real de enfrentar a punição do Ministério Público (anulação + multa de 70% do caixa,
 * com risco de negativar a conta da liga e elevar em +30% a contribuição de todas as escolas).
 */
export function evaluateSchoolWeightForHolding(
  state: GameState,
  divisionId: DivisionId,
  schoolId: string
): SchoolHoldingWeightEvaluation {
  const div = state.divisions[divisionId];
  const school = state.schools[schoolId];
  const empty: SchoolHoldingWeightEvaluation = {
    schoolId,
    schoolName: school?.shortName ?? schoolId,
    weightScore: 40,
    tier: 'emergente',
    tierLabel: 'Emergente',
    isHoldingMember: false,
    isHoldingCore: false,
    estimatedMpFine: 0,
    fundBalanceBefore: 0,
    fundBalanceAfterFine: 0,
    wouldTurnFundNegative: false,
    worthFacingMp: false,
    mpWillingnessFactor: -0.2,
    summary: 'Peso institucional insuficiente para justificar confronto com o Ministério Público.',
  };
  if (!div || !school) return empty;

  const holding = state.councils?.[div.leagueId]?.eliteHolding;
  const memberRec = holding?.members.find((m) => m.schoolId === schoolId);
  const isHoldingMember = Boolean(memberRec);
  const isHoldingCore = memberRec?.status === 'core';
  const commandingPatronIds = new Set(holding?.commandingPatronIds ?? []);
  const backedByCommandPatron = Boolean(school.patronId && commandingPatronIds.has(school.patronId));
  const presRel = getLeaguePresidentRelation(state, div.leagueId, schoolId);
  const influence = getInfluenceLocal(school);

  const titlesPts = Math.min(28, school.historicalTitles * 2.8);
  const prestigePts = school.prestige * 0.24;
  const influencePts = influence * 0.2;
  const crowdPts = school.community * 0.14;
  const holdingPts = isHoldingCore ? 16 : isHoldingMember ? 11 : 0;
  const patronPts = backedByCommandPatron ? 8 : school.patronId ? 4 : 0;
  const presPts = presRel >= 70 ? 5 : presRel <= 35 ? -6 : 0;

  const weightScore = clamp(
    Math.round(titlesPts + prestigePts + influencePts + crowdPts + holdingPts + patronPts + presPts),
    15,
    100
  );

  const tier: SchoolHoldingWeightEvaluation['tier'] =
    weightScore >= 80
      ? 'gigante'
      : weightScore >= 66
        ? 'peso_pesado'
        : weightScore >= 50
          ? 'tradicional'
          : 'emergente';
  const tierLabel =
    tier === 'gigante'
      ? 'Gigante do Carnaval'
      : tier === 'peso_pesado'
        ? 'Peso Pesado'
        : tier === 'tradicional'
          ? 'Tradicional'
          : 'Emergente';

  const mpRisk = evaluateLeagueProsecutorRisk(state, divisionId);
  const fund = state.divisionFunds?.[divisionId];
  const fundBalanceBefore = fund?.balance ?? Math.round(div.baseBudget * 0.4);
  const fineCalc = estimateProsecutorFineAmount(
    fundBalanceBefore,
    fund?.healthyTarget ?? Math.round(div.baseBudget * 0.45),
    div.baseBudget
  );

  let worthFacingMp = false;
  let mpWillingnessFactor = 0;

  if (!mpRisk.exceedsToleranceLimit) {
    // Ainda dentro das 2 viradas toleradas pelo MP: Holding avalia se o peso da escola justifica gastar uma vaga de tolerância
    worthFacingMp = isHoldingMember || weightScore >= 52;
    mpWillingnessFactor =
      weightScore >= 78
        ? 0.22
        : weightScore >= 64
          ? 0.12
          : weightScore >= 50
            ? 0.02
            : -0.18;
    if (mpRisk.viradasInWindow === 1 && weightScore < 64 && !isHoldingMember) {
      mpWillingnessFactor -= 0.12;
      worthFacingMp = false;
    }
  } else {
    // Limite de 2 viradas esgotado ou TAC ativo -> MP vai intervir, anular e multar em 70% do caixa!
    // Se a multa de 70% negativar o caixa da liga (+30% na caixinha de todas as escolas), a resistência da Holding dispara!
    const negativePenalty = fineCalc.willTurnNegative ? 0.24 : 0.06;
    const tacPenalty = mpRisk.hasActiveTac ? 0.14 : 0;
    if (weightScore >= 86 && !fineCalc.willTurnNegative && !mpRisk.hasActiveTac) {
      worthFacingMp = true;
      mpWillingnessFactor = 0.08;
    } else if (weightScore >= 92 && isHoldingCore && !mpRisk.hasActiveTac) {
      worthFacingMp = true;
      mpWillingnessFactor = -0.08;
    } else if (weightScore >= 72) {
      worthFacingMp = false;
      mpWillingnessFactor = -0.24 - negativePenalty - tacPenalty;
    } else {
      worthFacingMp = false;
      mpWillingnessFactor = -0.44 - negativePenalty - tacPenalty;
    }
  }

  const summary = mpRisk.exceedsToleranceLimit
    ? worthFacingMp
      ? `Peso ${tierLabel} (${weightScore}/100): mesmo sob risco máximo no ${mpRisk.prosecutorShort} (multa de ${PROSECUTOR_FINE_PCT}% = ${formatCurrency(fineCalc.fineAmount)}), parte da cúpula avalia comprar a briga pela ${school.shortName}.`
      : `Peso ${tierLabel} (${weightScore}/100): não compensa enfrentar intervenção do ${mpRisk.prosecutorShort} com multa de ${PROSECUTOR_FINE_PCT}% (${formatCurrency(fineCalc.fineAmount)})${fineCalc.willTurnNegative ? ` que deixaria o caixa negativo em ${formatCurrency(fineCalc.fundBalanceAfter)} (+${PROSECUTOR_DEFICIT_SURCHARGE_PCT}% na caixinha de todas as escolas)` : ''}.`
    : worthFacingMp
      ? `Peso ${tierLabel} (${weightScore}/100): estatura suficiente para a Holding considerar a virada dentro da margem de tolerância (${mpRisk.viradasInWindow}/${PROSECUTOR_MAX_TOLERATED_VIRADAS}) do ${mpRisk.prosecutorShort}.`
      : `Peso ${tierLabel} (${weightScore}/100): cúpula hesita em gastar cota de tolerância do ${mpRisk.prosecutorShort} (${mpRisk.viradasInWindow}/${PROSECUTOR_MAX_TOLERATED_VIRADAS}) por uma agremiação de menor peso político.`;

  return {
    schoolId,
    schoolName: school.shortName,
    weightScore,
    tier,
    tierLabel,
    isHoldingMember,
    isHoldingCore,
    estimatedMpFine: fineCalc.fineAmount,
    fundBalanceBefore,
    fundBalanceAfterFine: fineCalc.fundBalanceAfter,
    wouldTurnFundNegative: fineCalc.willTurnNegative,
    worthFacingMp,
    mpWillingnessFactor,
    summary,
  };
}

export interface HoldingPlenaryProtectionPlan {
  mobilized: boolean;
  holding: LeagueEliteHolding | null;
  codename: string;
  protectedSchoolIds: Set<string>;
  protectedSchoolNames: string[];
  holdingMemberIds: Set<string>;
  commandingPatronIds: Set<string>;
  commandingPatronNames: string[];
  presidentAligned: boolean;
  cohesion: number;
  presidentShieldBonus: number;
  estimatedEscapeChancePct: number;
  prosecutorAssessment: ViradaProsecutorRiskAssessment | null;
  primaryTargetWeight: SchoolHoldingWeightEvaluation | null;
  holdingMpDecision: 'avancar' | 'cautela' | 'recuar';
  holdingMpRationale: string;
  summary: string;
}

export function evaluateHoldingPlenaryProtection(
  rawState: GameState,
  divisionId: DivisionId,
  threatenedSchools: School[]
): HoldingPlenaryProtectionPlan {
  const state = ensureEliteHoldingsState(rawState);
  const div = state.divisions[divisionId];
  const empty: HoldingPlenaryProtectionPlan = {
    mobilized: false,
    holding: null,
    codename: '',
    protectedSchoolIds: new Set(),
    protectedSchoolNames: [],
    holdingMemberIds: new Set(),
    commandingPatronIds: new Set(),
    commandingPatronNames: [],
    presidentAligned: false,
    cohesion: 0,
    presidentShieldBonus: 0,
    estimatedEscapeChancePct: 24,
    prosecutorAssessment: null,
    primaryTargetWeight: null,
    holdingMpDecision: 'avancar',
    holdingMpRationale: '',
    summary: '',
  };
  if (!div) return empty;
  const holding = state.councils?.[div.leagueId]?.eliteHolding;
  if (!holding) return empty;

  // Avalia o peso institucional da escola mais pesada entre as ameaçadas frente à punição de 70% do MP
  const weightEvaluations = threatenedSchools
    .map((s) => evaluateSchoolWeightForHolding(state, divisionId, s.id))
    .sort((a, b) => b.weightScore - a.weightScore);
  const primaryTargetWeight = weightEvaluations[0] ?? null;

  // Antes de decidir a plenária, a Holding avalia formalmente o risco junto ao Ministério Público!
  const prosecutorAssessment = evaluateLeagueProsecutorRisk(state, divisionId);
  const holdingMpDecision: 'avancar' | 'cautela' | 'recuar' =
    prosecutorAssessment.holdingRiskRecommendation === 'recuar' &&
    primaryTargetWeight?.worthFacingMp
      ? 'cautela'
      : prosecutorAssessment.holdingRiskRecommendation;
  const fineLabel = primaryTargetWeight
    ? `${PROSECUTOR_FINE_PCT}% (${formatCurrency(primaryTargetWeight.estimatedMpFine)})${primaryTargetWeight.wouldTurnFundNegative ? ` — negativaria o caixa e subiria a caixinha em +${PROSECUTOR_DEFICIT_SURCHARGE_PCT}%` : ''}`
    : `${PROSECUTOR_FINE_PCT}% do caixa`;
  const holdingMpRationale =
    holdingMpDecision === 'recuar'
      ? prosecutorAssessment.hasActiveTac
        ? `Avaliação da ${holding.codename}: TAC ativo no ${prosecutorAssessment.prosecutorShort} — nova virada será anulada com multa de ${fineLabel}. ${primaryTargetWeight ? primaryTargetWeight.summary : 'Orientação: RECUAR.'}`
        : `Avaliação da ${holding.codename}: limite de ${PROSECUTOR_MAX_TOLERATED_VIRADAS}/${PROSECUTOR_MAX_TOLERATED_VIRADAS} viradas no ${prosecutorAssessment.prosecutorShort} esgotado (multa de ${fineLabel}). ${primaryTargetWeight ? primaryTargetWeight.summary : 'Orientação: RECUAR.'}`
      : holdingMpDecision === 'cautela'
        ? prosecutorAssessment.exceedsToleranceLimit && primaryTargetWeight?.worthFacingMp
          ? `Avaliação da ${holding.codename}: apesar do risco extremo no ${prosecutorAssessment.prosecutorShort} (multa de ${fineLabel}), o peso ${primaryTargetWeight.tierLabel} (${primaryTargetWeight.weightScore}/100) de ${primaryTargetWeight.schoolName} divide a cúpula sobre comprar a briga.`
          : `Avaliação da ${holding.codename}: ${prosecutorAssessment.viradasInWindow}/${PROSECUTOR_MAX_TOLERATED_VIRADAS} virada usada no ${prosecutorAssessment.prosecutorShort} (risco ${prosecutorAssessment.riskScore}%). Esta é a ÚLTIMA manobra tolerada — agir com cautela.`
        : `Avaliação da ${holding.codename}: risco ${prosecutorAssessment.alertLevel} no ${prosecutorAssessment.prosecutorShort} (${prosecutorAssessment.viradasInWindow}/${PROSECUTOR_MAX_TOLERATED_VIRADAS} viradas usadas · ${prosecutorAssessment.riskScore}%). Margem segura para articular na plenária.`;

  const holdingMemberIds = new Set(holding.members.map((m) => m.schoolId));
  const commandingPatronIds = new Set(holding.commandingPatronIds);
  const commandingPatrons = holding.commandingPatronIds
    .map((pid) => state.patrons?.[pid])
    .filter((p): p is Patron => isPatronAvailable(p, state.year));
  const commandingPatronNames = commandingPatrons.map((p) => p.nickname || p.name);

  const protectedSchools: School[] = [];
  let maxMemberStanding = 0;

  for (const s of threatenedSchools) {
    const rec = holding.members.find((m) => m.schoolId === s.id);
    const backedByCommandPatron = Boolean(s.patronId && commandingPatronIds.has(s.patronId));
    const heavyPrestigeGiant =
      s.prestige >= 86 && getInfluenceLocal(s) >= 80 && s.historicalTitles >= 3;

    if (rec) {
      protectedSchools.push(s);
      maxMemberStanding = Math.max(maxMemberStanding, rec.standing);
    } else if (backedByCommandPatron || heavyPrestigeGiant) {
      protectedSchools.push(s);
      maxMemberStanding = Math.max(maxMemberStanding, backedByCommandPatron ? 68 : 62);
    }
  }

  const protectedSchoolIds = new Set(protectedSchools.map((s) => s.id));
  const protectedSchoolNames = protectedSchools.map((s) => s.shortName);
  const mobilized = protectedSchools.length > 0;

  if (!mobilized) {
    return {
      ...empty,
      holding,
      codename: holding.codename,
      holdingMemberIds,
      commandingPatronIds,
      commandingPatronNames,
      presidentAligned: holding.presidentAligned,
      cohesion: holding.cohesion,
      estimatedEscapeChancePct: holdingMpDecision === 'recuar' ? 10 : 22,
      prosecutorAssessment,
      holdingMpDecision,
      holdingMpRationale,
      summary: `Nenhuma agremiação ameaçada integra a ${holding.codename}; o núcleo restrito tende a defender o descenso para preservar a elite e manter o regulamento em dia junto ao ${prosecutorAssessment.prosecutorShort}.`,
    };
  }

  const avgPatronPower =
    commandingPatrons.length > 0
      ? commandingPatrons.reduce((sum, p) => sum + p.influencePower, 0) / commandingPatrons.length
      : 16;

  const hasCoreMember = threatenedSchools.some((s) =>
    holding.members.some((m) => m.schoolId === s.id && m.status === 'core')
  );
  const hasAnyHoldingMember = threatenedSchools.some((s) => holdingMemberIds.has(s.id));

  const rawPresidentShieldBonus = holding.presidentAligned
    ? clamp(
        Math.round(
          (hasCoreMember ? 22 : hasAnyHoldingMember ? 18 : 11) +
            (holding.presidentAlignmentScore - 60) * 0.22 +
            (avgPatronPower - 16) * 0.5
        ),
        10,
        28
      )
    : hasAnyHoldingMember
      ? 7
      : 4;

  const presidentShieldBonus =
    holdingMpDecision === 'recuar'
      ? Math.max(2, Math.round(rawPresidentShieldBonus * 0.25))
      : holdingMpDecision === 'cautela'
        ? Math.max(4, Math.round(rawPresidentShieldBonus * 0.8))
        : rawPresidentShieldBonus;

  const rawEscapeChancePct = clamp(
    Math.round(
      38 +
        (hasAnyHoldingMember ? 22 : 11) +
        (hasCoreMember ? 8 : 0) +
        (holding.cohesion - 55) * 0.45 +
        (holding.presidentAligned ? 14 : -4) +
        (avgPatronPower - 15) * 1.1 +
        (maxMemberStanding - 65) * 0.25
    ),
    28,
    95
  );

  const estimatedEscapeChancePct =
    holdingMpDecision === 'recuar'
      ? clamp(Math.round(rawEscapeChancePct * 0.28), 10, 28)
      : holdingMpDecision === 'cautela'
        ? clamp(rawEscapeChancePct - 8, 22, 86)
        : rawEscapeChancePct;

  const patronLabel = commandingPatronNames.slice(0, 3).join(', ') || 'patronos aliados';
  const summary =
    holdingMpDecision === 'recuar'
      ? `${holding.codename} pesou a estatura da postulante contra o risco no ${prosecutorAssessment.prosecutorShort} (${prosecutorAssessment.viradasInWindow}/${PROSECUTOR_MAX_TOLERATED_VIRADAS}) e recomenda RECUAR da virada para ${protectedSchoolNames.join(', ')} a fim de evitar anulação e multa de ${PROSECUTOR_FINE_PCT}% do caixa.`
      : hasAnyHoldingMember
        ? `${holding.codename} mobilizada (${patronLabel}): voto em bloco de ${holdingMemberIds.size} presidentes da elite + articulação com a presidência da liga para salvar ${protectedSchoolNames.join(', ')}${holdingMpDecision === 'cautela' ? ` (em cautela junto ao ${prosecutorAssessment.prosecutorShort})` : ''}.`
        : `${holding.codename} acionou bastidores via ${patronLabel} para tentar blindar ${protectedSchoolNames.join(', ')} pelo seu peso histórico/comercial.`;

  return {
    mobilized: true,
    holding,
    codename: holding.codename,
    protectedSchoolIds,
    protectedSchoolNames,
    holdingMemberIds,
    commandingPatronIds,
    commandingPatronNames,
    presidentAligned: holding.presidentAligned,
    cohesion: holding.cohesion,
    presidentShieldBonus,
    estimatedEscapeChancePct,
    prosecutorAssessment,
    primaryTargetWeight,
    holdingMpDecision,
    holdingMpRationale,
    summary,
  };
}

export function evaluateVoterUnderHoldingInfluence(params: {
  voter: School;
  plan: HoldingPlenaryProtectionPlan;
  isRivalThreatened: boolean;
  alreadyBloated: boolean;
}): {
  overrideVote?: 'for' | 'against';
  probModifier: number;
  reason?: string;
  isBlocVote: boolean;
} {
  const { voter, plan, isRivalThreatened, alreadyBloated } = params;
  if (!plan.holding) return { probModifier: 0, isBlocVote: false };

  const voterInHolding = plan.holdingMemberIds.has(voter.id);
  const voterHasCommandPatron = Boolean(
    voter.patronId && plan.commandingPatronIds.has(voter.patronId)
  );
  const targetNames = plan.protectedSchoolNames.slice(0, 2).join(', ');
  const mpShort = plan.prosecutorAssessment?.prosecutorShort ?? 'MP';

  if (plan.mobilized) {
    // Se a própria avaliação jurídica prévia da Holding junto ao MP recomendou RECUAR (2/2 esgotadas ou TAC):
    if (plan.holdingMpDecision === 'recuar') {
      if (voterInHolding) {
        // 86% acatam a orientação da Holding de recuar para evitar intervenção obrigatória e multa de 20%-50%
        if (Math.random() < 0.86) {
          return {
            overrideVote: 'against',
            probModifier: -0.5,
            isBlocVote: false,
            reason: `Acatou avaliação prévia da ${plan.codename}: limite de 2 viradas no ${mpShort} esgotado — recuou para evitar intervenção obrigatória e multa na caixinha.`,
          };
        }
        return {
          overrideVote: 'for',
          probModifier: 0.12,
          isBlocVote: true,
          reason: `Mesmo sob alerta máximo do ${mpShort}, insistiu no pacto da ${plan.codename} por ${targetNames}.`,
        };
      }
      if (voterHasCommandPatron) {
        return {
          probModifier: -0.24,
          isBlocVote: false,
          reason: `Patronos da ${plan.codename} seguraram a articulação temendo intervenção e multa obrigatória do ${mpShort}.`,
        };
      }
      return {
        probModifier: -0.16,
        isBlocVote: false,
      };
    }

    if (voterInHolding) {
      const cautionPenalty = plan.holdingMpDecision === 'cautela' ? 0.08 : 0;
      const blocLoyalty = clamp(
        0.74 +
          (plan.cohesion / 100) * 0.22 -
          (isRivalThreatened ? 0.26 : 0) -
          (alreadyBloated ? 0.06 : 0) -
          cautionPenalty,
        0.32,
        0.96
      );
      if (Math.random() < blocLoyalty) {
        return {
          overrideVote: 'for',
          probModifier: 0.45,
          isBlocVote: true,
          reason:
            plan.holdingMpDecision === 'cautela'
              ? `Pacto da ${plan.codename}: votou pela blindagem de ${targetNames} usando a última virada tolerada pelo ${mpShort} (2/2).`
              : `Pacto fechado da ${plan.codename}: votou em bloco pela blindagem de ${targetNames}.`,
        };
      }
      return {
        overrideVote: 'against',
        probModifier: -0.2,
        isBlocVote: false,
        reason: isRivalThreatened
          ? `Rompeu momentaneamente a disciplina da ${plan.codename} por rivalidade histórica com ${targetNames}.`
          : plan.holdingMpDecision === 'cautela'
            ? `Temeu gastar a última virada tolerada pelo ${mpShort} e preferiu cumprir o regulamento.`
            : `Resistiu à orientação da ${plan.codename} temendo desgaste público e inchaço do grupo.`,
      };
    }

    if (voterHasCommandPatron && !isRivalThreatened) {
      const patronPressure = clamp(
        0.68 + (plan.cohesion / 100) * 0.22 - (plan.holdingMpDecision === 'cautela' ? 0.08 : 0),
        0.52,
        0.92
      );
      if (Math.random() < patronPressure) {
        return {
          overrideVote: 'for',
          probModifier: 0.36,
          isBlocVote: true,
          reason: `Pressão direta dos patronos aliados da ${plan.codename} alinhou o voto pela permanência de ${targetNames}.`,
        };
      }
    }

    if (!isRivalThreatened) {
      const voterInf = getInfluenceLocal(voter);
      const pressureMod = voterInf < 66 ? 0.22 : 0.12;
      return {
        probModifier: pressureMod * (plan.cohesion / 80),
        isBlocVote: false,
        reason: `Sensibilizada pela articulação de bastidores dos patronos da ${plan.codename}.`,
      };
    }
    return { probModifier: 0, isBlocVote: false };
  }

  if (voterInHolding) {
    return {
      probModifier: -0.24,
      isBlocVote: false,
      reason: `Integrante da ${plan.codename}: votou pelo rigor do regulamento já que nenhuma escola do núcleo corre risco.`,
    };
  }

  return { probModifier: 0, isBlocVote: false };
}

export function recordHoldingPlenaryOutcome(
  state: GameState,
  leagueId: LeagueId,
  plan: HoldingPlenaryProtectionPlan,
  approved: boolean,
  votesFor: number,
  votesAgainst: number
): GameState {
  if (!plan.mobilized) return state;
  const council = state.councils?.[leagueId];
  const holding = council?.eliteHolding;
  if (!council || !holding) return state;

  const savedList = plan.protectedSchoolNames.join(', ');
  const evt: EliteHoldingHistoryEvent = {
    id: `eh_rescue_${leagueId}_${state.year}_${Date.now()}`,
    year: state.year,
    type: approved ? 'rescue_approved' : 'rescue_failed',
    summary: approved
      ? `Operação bem-sucedida (${votesFor}×${votesAgainst}): a ${holding.codename} blindou ${savedList} do rebaixamento em plenária.`
      : `Operação frustrada (${votesFor}×${votesAgainst}): a ${holding.codename} não conseguiu barrar a queda de ${savedList}, gerando rachaduras no núcleo.`,
  };

  const nextCohesion = clamp(holding.cohesion + (approved ? 5 : -9), 22, 98);
  const nextSecrecy = clamp(holding.secrecyLevel - (approved ? 6 : 3), 25, 96);

  return {
    ...state,
    councils: {
      ...state.councils!,
      [leagueId]: {
        ...council,
        eliteHolding: {
          ...holding,
          cohesion: nextCohesion,
          secrecyLevel: nextSecrecy,
          protectionAttemptCount: holding.protectionAttemptCount + 1,
          protectionSuccessCount: holding.protectionSuccessCount + (approved ? 1 : 0),
          history: pruneHoldingHistory([evt, ...holding.history], state.year),
        },
      },
    },
  };
}

/* ============================================================================
 * DINÂMICA SAZONAL E MENSAL DA IA (ENTRADAS POR VOTAÇÃO + 30% E SAÍDAS CONSTANTES)
 * ========================================================================== */

export function runSeasonalEliteHoldingAI(
  rawState: GameState,
  nextYear: number,
  movementContext?: { promotedIds?: string[]; relegatedIds?: string[] }
): GameState {
  let state = ensureEliteHoldingsState(rawState);
  if (!state.councils) return state;

  // 0. Auto-resolve eventuais pedidos pendentes não votados na temporada anterior
  for (const leagueId of Object.keys(state.leagues) as LeagueId[]) {
    const h = state.councils?.[leagueId]?.eliteHolding;
    if (!h?.pendingApplications?.length) continue;
    for (const app of h.pendingApplications) {
      if (app.status === 'pending_player_vote') {
        state = conductHoldingAdmissionVote(state, leagueId, app.applicantSchoolId, {
          autoResolvePlayerMemberVote: true,
          existingPendingAppId: app.id,
        }).nextState;
      }
    }
  }

  const nextCouncils: Record<LeagueId, LeagueCouncil> = { ...state.councils! };
  const addedNews: MarketNewsItem[] = [];
  const relegatedSet = new Set(movementContext?.relegatedIds ?? []);
  const promotedSet = new Set(movementContext?.promotedIds ?? []);

  for (const leagueId of Object.keys(state.leagues) as LeagueId[]) {
    const council = nextCouncils[leagueId];
    const league = state.leagues[leagueId];
    const holding = council?.eliteHolding;
    if (!council || !league || !holding) continue;

    const leagueSchools = getLeagueSchoolsLocal(state, leagueId);
    if (leagueSchools.length < 3) continue;
    const leagueSchoolIds = new Set(leagueSchools.map((s) => s.id));
    const maxMembers = getHoldingMaxMembers(leagueSchools.length, isTopTierLeagueLocal(state, leagueId));

    const events: EliteHoldingHistoryEvent[] = [];

    // 1. Atualização do comando dos patronos aliados
    const prevPatronIds = [...holding.commandingPatronIds];
    const nextPatrons = selectCommandingPatrons(state, leagueId, prevPatronIds);
    const cityPatrons = Object.values(state.patrons ?? {}).filter(
      (p) => p.city === league.city && isPatronAvailable(p, nextYear)
    );
    const outsiderPatrons = cityPatrons
      .filter((p) => !nextPatrons.some((np) => np.id === p.id) && p.influencePower >= 16)
      .sort(
        (a, b) =>
          b.influencePower * 2 + b.fortune / 20_000_000 - (a.influencePower * 2 + a.fortune / 20_000_000)
      );

    let finalPatrons = [...nextPatrons];
    if (outsiderPatrons.length > 0 && finalPatrons.length >= 2 && Math.random() < 0.24) {
      const incoming = outsiderPatrons[0];
      const outgoing = finalPatrons[finalPatrons.length - 1];
      finalPatrons = [...finalPatrons.slice(0, -1), incoming];
      events.push({
        id: `eh_pat_swap_${leagueId}_${nextYear}_${incoming.id}`,
        year: nextYear,
        type: 'patron_joined',
        patronId: incoming.id,
        patronName: incoming.name,
        summary: `Dança de cadeiras nos bastidores: ${incoming.name} (${incoming.nickname}) assumiu o comando aliado da ${holding.codename} no lugar de ${outgoing.name}.`,
      });
    } else {
      for (const np of finalPatrons) {
        if (!prevPatronIds.includes(np.id)) {
          events.push({
            id: `eh_pat_in_${leagueId}_${nextYear}_${np.id}`,
            year: nextYear,
            type: 'patron_joined',
            patronId: np.id,
            patronName: np.name,
            summary: `${np.name} (${np.nickname}) juntou-se ao grupo de patronos que comanda a ${holding.codename}.`,
          });
        }
      }
      for (const oldId of prevPatronIds) {
        if (!finalPatrons.some((p) => p.id === oldId)) {
          const oldP = state.patrons?.[oldId];
          if (oldP) {
            events.push({
              id: `eh_pat_out_${leagueId}_${nextYear}_${oldId}`,
              year: nextYear,
              type: 'patron_left',
              patronId: oldP.id,
              patronName: oldP.name,
              summary: `${oldP.name} afastou-se da cúpula de patronos da ${holding.codename}.`,
            });
          }
        }
      }
    }

    const patronIds = finalPatrons.map((p) => p.id);

    // 2. Avaliação dos membros atuais (saídas, expulsões por crise/desalinhamento, desligamentos)
    let nextMembers: EliteHoldingMemberRecord[] = [];

    for (const rec of holding.members) {
      const school = state.schools[rec.schoolId];
      if (!school || !leagueSchoolIds.has(rec.schoolId)) {
        const leftName = school?.shortName ?? 'Agremiação';
        const reason = relegatedSet.has(rec.schoolId)
          ? 'após não escapar do rebaixamento'
          : promotedSet.has(rec.schoolId)
            ? 'após subir para a liga superior'
            : 'ao deixar a liga';
        events.push({
          id: `eh_left_div_${leagueId}_${rec.schoolId}_${nextYear}`,
          year: nextYear,
          type: 'left',
          schoolId: rec.schoolId,
          schoolName: leftName,
          summary: `${leftName} deixou a ${holding.codename} ${reason}.`,
        });
        continue;
      }

      const power = computeHoldingPowerScore(state, school, leagueId, patronIds);
      const presRel = getLeaguePresidentRelation(state, leagueId, school.id);
      const hasCrisis = Boolean(school.financialCrisis && !school.financialCrisis.settled);
      const newStanding = clamp(
        Math.round(rec.standing * 0.45 + power * 0.55 + (hasCrisis ? -10 : 0) + (presRel < 40 ? -8 : 0)),
        15,
        99
      );

      const isPlayerSchool = !state.directorMode && state.playerSchoolId === school.id;

      const shouldExpel =
        newStanding < 46 ||
        (rec.status === 'probation' && newStanding < 58 && Math.random() < 0.72) ||
        (presRel < 34 && Math.random() < 0.65) ||
        (hasCrisis && newStanding < 56 && Math.random() < 0.6);

      if (shouldExpel && nextMembers.length >= 2) {
        const reason = hasCrisis
          ? 'por crise financeira grave e perda de lastro'
          : presRel < 36
            ? 'por atrito direto com o presidente da liga'
            : 'por queda acentuada de prestígio e peso político';
        events.push({
          id: `eh_expel_${leagueId}_${school.id}_${nextYear}`,
          year: nextYear,
          type: 'expelled',
          schoolId: school.id,
          schoolName: school.shortName,
          summary: `Afastada do núcleo (passa a ser apenas filiada à liga): patronos da ${holding.codename} retiraram a ${school.shortName} ${reason}.`,
        });
        if (addedNews.length < 4) {
          addedNews.push({
            id: `news_eh_expel_${nextYear}_${leagueId}_${school.id}`,
            year: nextYear,
            city: league.city,
            type: 'regulation',
            headline: `Bastidores da ${league.acronym}: ${school.shortName} perde assento na ${holding.codename}`,
            detail: `O núcleo reservado comandado por patronos aliados decidiu afastar a ${school.shortName} ${reason}.`,
          });
        }
        continue;
      }

      if (!isPlayerSchool && holding.cohesion < 58 && newStanding < 64 && Math.random() < 0.16 && nextMembers.length >= 2) {
        events.push({
          id: `eh_vol_left_${leagueId}_${school.id}_${nextYear}`,
          year: nextYear,
          type: 'left',
          schoolId: school.id,
          schoolName: school.shortName,
          summary: `${school.shortName} rompeu silenciosamente com a ${holding.codename} alegando divergência com os patronos.`,
        });
        continue;
      }

      const sponsor =
        (rec.patronSponsorId && finalPatrons.find((p) => p.id === rec.patronSponsorId)) ||
        pickSponsorPatron(school, finalPatrons);

      nextMembers.push({
        ...rec,
        standing: newStanding,
        patronSponsorId: sponsor?.id ?? null,
        status: newStanding < 56 ? 'probation' : newStanding >= 78 ? 'core' : 'member',
        lastEvaluationNote:
          newStanding < 56
            ? 'Sob observação dos patronos: precisa recuperar prestígio e boa relação com a liga.'
            : newStanding >= 78
              ? 'Pilar consolidado da elite com proteção prioritária.'
              : 'Membro estável da cúpula de bastidores.',
      });
    }

    nextMembers.sort((a, b) => b.standing - a.standing);
    nextMembers = nextMembers.map((m, idx) => ({
      ...m,
      status: classifyMemberStatus(m.standing, idx),
    }));

    // Reajuste trienal oficial (+15% a cada 3 anos + correção inflacionária) do reforço de pacto da Holding
    const isTriennialPactJump =
      nextYear >= HOLDING_PACT_BASE_YEAR + HOLDING_PACT_STEP_YEARS &&
      (nextYear - HOLDING_PACT_BASE_YEAR) % HOLDING_PACT_STEP_YEARS === 0;
    if (isTriennialPactJump && nextMembers.length > 0) {
      const leagueDivs = Object.values(state.divisions).filter((d) => d.leagueId === leagueId);
      const refDiv = leagueDivs.sort((a, b) => a.tier - b.tier)[0];
      if (refDiv) {
        const nextBreakdown = getStrengthenPactCostBreakdown(
          { ...state, year: nextYear },
          refDiv.baseBudget
        );
        events.push({
          id: `eh_triennial_${leagueId}_${nextYear}`,
          year: nextYear,
          type: 'pact_strengthened',
          summary: `Reajuste trienal (+15% + inflação): taxa para reforçar pacto na ${holding.codename} subiu para ${formatCurrency(nextBreakdown.cost)} (${nextBreakdown.triennialCycles}º ciclo · inflação ${nextBreakdown.inflationPct >= 0 ? '+' : ''}${nextBreakdown.inflationPct}%).`,
        });
        if (addedNews.length < 4) {
          addedNews.push({
            id: `news_eh_triennial_${nextYear}_${leagueId}`,
            year: nextYear,
            city: league.city,
            type: 'regulation',
            headline: `Bastidores da ${league.acronym}: pacto da ${holding.codename} sobe +15% (reajuste trienal + inflação)`,
            detail: `O valor para reforçar blindagem na cúpula passou para ${formatCurrency(nextBreakdown.cost)} no ${refDiv.shortName}, pressionando o caixa dos membros da Holding.`,
          });
        }
      }
    }

    // 3. Convite reservado ao jogador (se fora da holding e com boa diplomacia/força; taxa também de 30% do caixa!)
    const currentMemberIds = new Set(nextMembers.map((m) => m.schoolId));
    const existingInviteSchool = holding.pendingPlayerInvite
      ? state.schools[holding.pendingPlayerInvite.schoolId]
      : undefined;
    let pendingInvite: EliteHoldingInvite | null =
      holding.pendingPlayerInvite?.status === 'pending' &&
      leagueSchoolIds.has(holding.pendingPlayerInvite.schoolId) &&
      !currentMemberIds.has(holding.pendingPlayerInvite.schoolId) &&
      (!existingInviteSchool || getHoldingDivisionTenureEligibility(existingInviteSchool).eligible)
        ? holding.pendingPlayerInvite
        : null;

    if (
      !pendingInvite &&
      !state.directorMode &&
      state.playerRole !== 'carnavalesco' &&
      state.playerSchoolId &&
      leagueSchoolIds.has(state.playerSchoolId) &&
      !currentMemberIds.has(state.playerSchoolId)
    ) {
      const pSchool = state.schools[state.playerSchoolId];
      if (
        pSchool &&
        pSchool.budget >= HOLDING_MIN_BUDGET_FOR_ENTRY &&
        getHoldingDivisionTenureEligibility(pSchool).eligible
      ) {
        const power = computeHoldingPowerScore(state, pSchool, leagueId, patronIds);
        const avgDip =
          nextMembers.length > 0
            ? Math.round(
                nextMembers.reduce(
                  (acc, m) => acc + getBilateralLocal(state.schools, m.schoolId, pSchool.id),
                  0
                ) / nextMembers.length
              )
            : 50;

        if ((power >= 72 && avgDip >= 64) || (avgDip >= 76 && power >= 62)) {
          const sponsor = pickSponsorPatron(pSchool, finalPatrons);
          const fee30 = computeHoldingEntryFee(pSchool);
          pendingInvite = {
            id: `eh_inv_${leagueId}_${pSchool.id}_${nextYear}`,
            year: nextYear,
            leagueId,
            schoolId: pSchool.id,
            sponsorPatronId: sponsor?.id ?? '',
            sponsorPatronName: sponsor?.name ?? 'Cúpula dos Patronos',
            entryContribution: fee30,
            rationale: `Sua ótima diplomacia com o núcleo (${avgDip}/100) e força política (${power}/100) abriram as portas da ${holding.codename}. A adesão exige o aporte padrão de 30% da conta financeira.`,
            status: 'pending',
          };
          addedNews.push({
            id: `news_eh_inv_${nextYear}_${leagueId}`,
            year: nextYear,
            city: league.city,
            type: 'regulation',
            headline: `Bastidores: ${holding.codename} sondou a diretoria da ${pSchool.shortName}`,
            detail: `Emissário de ${sponsor?.name ?? 'patronos aliados'} abriu canal reservado na aba Holding da Elite (${league.acronym}).`,
          });
        }
      }
    }

    const memberIds = nextMembers.map((m) => m.schoolId);
    const presAlign = computePresidentAlignment(state, leagueId, memberIds, finalPatrons);
    const cohesion = computeHoldingCohesion(
      state.schools,
      memberIds,
      presAlign.score,
      finalPatrons
    );
    const secrecyLevel = clamp(holding.secrecyLevel + 4 - Math.min(8, events.length * 2), 35, 94);

    nextCouncils[leagueId] = {
      ...council,
      maxSeats: maxMembers,
      memberSchoolIds: memberIds,
      eliteHolding: {
        ...holding,
        maxMembers,
        commandingPatronIds: patronIds,
        members: nextMembers,
        presidentAligned: presAlign.aligned,
        presidentAlignmentScore: presAlign.score,
        cohesion,
        secrecyLevel,
        pendingPlayerInvite: pendingInvite,
        pendingApplications: (holding.pendingApplications ?? []).filter(
          (a) =>
            a.year >= nextYear - (HOLDING_HISTORY_RETENTION_YEARS - 1) &&
            a.status === 'awaiting_payment' &&
            leagueSchoolIds.has(a.applicantSchoolId)
        ),
        admissionHistory: pruneHoldingAdmissionHistory(holding.admissionHistory, nextYear),
        lastChurnYear: nextYear,
        history: pruneHoldingHistory([...events, ...holding.history], nextYear),
      },
    };
  }

  let nextState: GameState = {
    ...state,
    councils: nextCouncils,
    news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
  };

  // 4. Escolas IA fora da holding solicitam formalmente entrada -> passam pela VOTAÇÃO DIPLOMÁTICA + TAXA DE 30% DO CAIXA!
  for (const leagueId of Object.keys(nextState.leagues) as LeagueId[]) {
    nextState = runAiHoldingAdmissionAttemptsForLeague(nextState, leagueId, 2, false);
  }

  // 5. Membros ativos fortalecem relação com o presidente da liga
  for (const leagueId of Object.keys(nextState.leagues) as LeagueId[]) {
    const h = nextState.councils?.[leagueId]?.eliteHolding;
    if (!h || !h.presidentAligned) continue;
    for (const m of h.members) {
      nextState = adjustLeaguePresidentRelation(nextState, leagueId, m.schoolId, m.status === 'core' ? 3 : 2);
    }
  }

  return nextState;
}

/**
 * Pulso mensal da Holding (meses 3, 5, 8, 10):
 * - Expulsões emergenciais por crise grave no meio do ano
 * - Tentativas ativas de escolas IA de entrar no grupinho secreto passando por votação diplomática e taxa de 30%!
 */
export function runMonthlyHoldingPulseAI(rawState: GameState): GameState {
  if (![3, 5, 8, 10].includes(rawState.week)) return rawState;
  let state = ensureEliteHoldingsState(rawState);
  if (!state.councils) return state;

  let changed = false;
  const nextCouncils: Record<LeagueId, LeagueCouncil> = { ...state.councils };
  const addedNews: MarketNewsItem[] = [];

  for (const leagueId of Object.keys(state.leagues) as LeagueId[]) {
    const council = nextCouncils[leagueId];
    const league = state.leagues[leagueId];
    const holding = council?.eliteHolding;
    if (!council || !league || !holding) continue;

    const patronIds = holding.commandingPatronIds;
    const commandingPatrons = patronIds
      .map((pid) => state.patrons?.[pid])
      .filter((p): p is Patron => isPatronAvailable(p, state.year));

    let members = [...holding.members];
    const events: EliteHoldingHistoryEvent[] = [];

    const vulnerableIdx = members.findIndex((m) => {
      const s = state.schools[m.schoolId];
      if (!s) return false;
      const isPlayer = !state.directorMode && s.id === state.playerSchoolId;
      if (isPlayer) return false;
      const hasSevereCrisis =
        s.financialCrisis && !s.financialCrisis.settled && s.financialCrisis.severity === 'severe';
      const presRel = getLeaguePresidentRelation(state, leagueId, s.id);
      return (hasSevereCrisis || presRel < 32) && Math.random() < 0.42;
    });

    if (vulnerableIdx >= 0 && members.length > 2) {
      const removed = members[vulnerableIdx];
      const remSchool = state.schools[removed.schoolId];
      members.splice(vulnerableIdx, 1);
      changed = true;
      events.push({
        id: `eh_mid_out_${leagueId}_${removed.schoolId}_${state.year}_${state.week}`,
        year: state.year,
        type: 'expelled',
        schoolId: removed.schoolId,
        schoolName: remSchool?.shortName,
        summary: `Reunião emergencial: ${remSchool?.shortName ?? 'Escola'} foi afastada da ${holding.codename} no meio da temporada após crise interna.`,
      });
      if (addedNews.length < 2) {
        addedNews.push({
          id: `news_eh_mid_${state.year}_${state.week}_${leagueId}`,
          year: state.year,
          city: league.city,
          type: 'regulation',
          headline: `Bastidores da ${league.acronym}: ${remSchool?.shortName ?? 'Escola'} afastada da ${holding.codename}`,
          detail: `A cúpula dos patronos abriu vaga no núcleo secreto após crise interna no meio do ano.`,
        });
      }

      const memberIds = members.map((m) => m.schoolId);
      const presAlign = computePresidentAlignment(state, leagueId, memberIds, commandingPatrons);
      const cohesion = computeHoldingCohesion(state.schools, memberIds, presAlign.score, commandingPatrons);
      nextCouncils[leagueId] = {
        ...council,
        maxSeats: holding.maxMembers,
        memberSchoolIds: memberIds,
        eliteHolding: {
          ...holding,
          members,
          presidentAligned: presAlign.aligned,
          presidentAlignmentScore: presAlign.score,
          cohesion,
          history: pruneHoldingHistory([...events, ...holding.history], state.year),
        },
      };
    }
  }

  let nextSchools: Record<string, School> = { ...state.schools };
  let schoolsChanged = false;

  for (const leagueId of Object.keys(state.leagues) as LeagueId[]) {
    const council = nextCouncils[leagueId];
    const league = state.leagues[leagueId];
    const holding = council?.eliteHolding;
    if (!council || !league || !holding || holding.members.length === 0) continue;

    const outsiderAlliance = evaluateOutsiderLeagueAlliance(state, leagueId);
    let members = [...holding.members];
    const events: EliteHoldingHistoryEvent[] = [];
    let holdingCohesion = holding.cohesion;
    let presAlignScore = holding.presidentAlignmentScore;
    let leagueTouched = false;

    // IA viva de reforço de pacto: membros reagem à Aliança de Oposição fora da Holding, queda de coesão ou reajuste trienal (+15% + inflação)
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      const school = nextSchools[m.schoolId];
      if (!school) continue;
      const isPlayer = !state.directorMode && school.id === state.playerSchoolId;
      if (isPlayer) continue;
      const div = state.divisions[school.divisionId];
      if (!div) continue;

      const pactCost = getStrengthenPactCost(state, div.baseBudget);
      const needsDefense =
        outsiderAlliance.isAllianceFormed || holdingCohesion < 74 || m.standing < 72 || m.status === 'probation';
      const triggerProb =
        outsiderAlliance.isAllianceFormed && outsiderAlliance.allianceStrengthScore >= 65
          ? 0.40
          : needsDefense
            ? 0.28
            : 0.12;

      if (Math.random() >= triggerProb) continue;

      if (school.budget >= pactCost * 2.15) {
        // Escola da IA paga o custo real (com +15% trienal + inflação) para blindar seu assento na Holding
        nextSchools[school.id] = {
          ...school,
          budget: school.budget - pactCost,
          politicalInfluence: clamp(getInfluenceLocal(school) + 2, 10, 100),
        };
        schoolsChanged = true;
        const nextStanding = clamp(m.standing + 7, 45, 99);
        members[i] = {
          ...m,
          standing: nextStanding,
          status: (nextStanding >= 78 ? 'core' : 'member') as EliteHoldingMemberStatus,
          lastEvaluationNote: outsiderAlliance.isAllianceFormed
            ? `Reforçou pacto (${formatCurrency(pactCost)}) diante da articulação da Aliança de Oposição na liga.`
            : `Quitou reforço de pacto (${formatCurrency(pactCost)}) com a cúpula de patronos.`,
        };
        holdingCohesion = clamp(holdingCohesion + 3, 28, 98);
        presAlignScore = clamp(presAlignScore + 2, 25, 98);
        leagueTouched = true;
        events.push({
          id: `eh_ai_pact_${leagueId}_${school.id}_${state.year}_${state.week}`,
          year: state.year,
          type: 'pact_strengthened',
          schoolId: school.id,
          schoolName: school.shortName,
          summary: `${school.shortName} pagou ${formatCurrency(pactCost)} para reforçar seu pacto na ${holding.codename}${outsiderAlliance.isAllianceFormed ? ' diante da Aliança de Oposição na presidência da liga' : ''}.`,
        });
        break; // No máximo 1 reforço relevante por liga por pulso mensal
      } else if (school.budget < pactCost * 1.45 && needsDefense) {
        // Aperto financeiro causado pelo custo crescente (+15% trienal + inflação) desgasta a posição na Holding
        const slippedStanding = clamp(m.standing - 3, 25, 99);
        members[i] = {
          ...m,
          standing: slippedStanding,
          status: (slippedStanding < 56 ? 'probation' : m.status) as EliteHoldingMemberStatus,
          lastEvaluationNote: `Caixa apertado para acompanhar o reforço de pacto (${formatCurrency(pactCost)}).`,
        };
        holdingCohesion = clamp(holdingCohesion - 2, 28, 98);
        leagueTouched = true;
      }
    }

    if (leagueTouched) {
      members.sort((a, b) => b.standing - a.standing);
      changed = true;
      nextCouncils[leagueId] = {
        ...council,
        maxSeats: holding.maxMembers,
        memberSchoolIds: members.map((m) => m.schoolId),
        eliteHolding: {
          ...holding,
          members,
          cohesion: holdingCohesion,
          presidentAlignmentScore: presAlignScore,
          presidentAligned: presAlignScore >= 52,
          history: pruneHoldingHistory([...events, ...holding.history], state.year),
        },
      };
    }
  }

  if (changed || schoolsChanged) {
    state = {
      ...state,
      schools: schoolsChanged ? nextSchools : state.schools,
      councils: nextCouncils,
      news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
    };
  }

  // Tentativas ativas de escolas IA de entrar no grupinho secreto (votação diplomática + 30% do caixa)
  for (const leagueId of Object.keys(state.leagues) as LeagueId[]) {
    if (Math.random() < 0.55) {
      state = runAiHoldingAdmissionAttemptsForLeague(state, leagueId, 1, false);
    }
  }

  return state;
}

/* ============================================================================
 * AÇÕES INTERATIVAS DO JOGADOR NA HOLDING SECRETA
 * ========================================================================== */

export type PlayerHoldingAction =
  | 'request_admission'
  | 'confirm_entry_payment'
  | 'decline_entry_payment'
  | 'vote_applicant_for'
  | 'vote_applicant_against'
  | 'vote_applicant_abstain'
  | 'accept_invite'
  | 'decline_invite'
  | 'strengthen_pact'
  | 'leave_holding';

export function performPlayerHoldingAction(
  rawState: GameState,
  leagueId: LeagueId,
  schoolId: string,
  action: PlayerHoldingAction,
  targetId?: string
): { nextState: GameState; ok: boolean; message: string } {
  const state = ensureEliteHoldingsState(rawState);
  const council = state.councils?.[leagueId];
  const league = state.leagues[leagueId];
  const holding = council?.eliteHolding;
  const school = state.schools[schoolId];

  if (!council || !league || !holding || !school) {
    return { nextState: state, ok: false, message: 'Holding secreta indisponível nesta liga.' };
  }
  const div = state.divisions[school.divisionId];
  if (!div || div.leagueId !== leagueId) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição restrita: a ${school.shortName} não pertence à ${league.acronym}.`,
    };
  }
  if (!state.directorMode && (state.playerRole === 'carnavalesco' || state.playerSchoolId !== schoolId)) {
    return {
      nextState: state,
      ok: false,
      message: 'Apenas a presidência da própria escola pode negociar com a Holding Secreta.',
    };
  }

  const commandingPatrons = holding.commandingPatronIds
    .map((pid) => state.patrons?.[pid])
    .filter((p): p is Patron => isPatronAvailable(p, state.year));
  const isMember = holding.members.some((m) => m.schoolId === schoolId);
  const periodKey = state.year * 100 + Math.max(1, Math.round(state.week || 1));
  const actKey = `${schoolId}:${leagueId}`;

  // 1. Solicitar entrada formal -> passa por VOTAÇÃO DIPLOMÁTICA das escolas da holding!
  if (action === 'request_admission') {
    if (isMember) {
      return { nextState: state, ok: false, message: `A ${school.shortName} já integra a ${holding.codename}.` };
    }
    const tenure = getHoldingDivisionTenureEligibility(school);
    if (!tenure.eligible) {
      return {
        nextState: state,
        ok: false,
        message:
          tenure.reason ??
          `Carência obrigatória: é preciso completar ${HOLDING_MIN_SEASONS_IN_DIVISION} Carnavais na divisão antes de pleitear vaga na Holding.`,
      };
    }
    const existingApproved = (holding.pendingApplications ?? []).find(
      (a) => a.applicantSchoolId === schoolId && a.status === 'awaiting_payment'
    );
    if (existingApproved) {
      return {
        nextState: state,
        ok: false,
        message: 'Sua entrada já foi aprovada na votação! Confirme o pagamento de 30% do caixa para ingressar.',
      };
    }
    if (school.budget < HOLDING_MIN_BUDGET_FOR_ENTRY) {
      return {
        nextState: state,
        ok: false,
        message: `Saldo insuficiente: é preciso ter caixa positivo (mín. ${formatCurrency(HOLDING_MIN_BUDGET_FOR_ENTRY)}) para arcar com a taxa de 30% da conta caso aprovado.`,
      };
    }
    if ((state.holdingActed?.[actKey] ?? 0) === periodKey && !state.directorMode) {
      return {
        nextState: state,
        ok: false,
        message: 'Você já apresentou pedido de ingresso à cúpula neste mês.',
      };
    }

    const res = conductHoldingAdmissionVote(state, leagueId, schoolId);
    const stamped: GameState = {
      ...res.nextState,
      holdingActed: { ...(res.nextState.holdingActed ?? {}), [actKey]: periodKey },
    };
    return { nextState: stamped, ok: true, message: res.message };
  }

  // 2. Pagar taxa obrigatória de 30% do saldo da conta financeira após votação aprovada!
  if (action === 'confirm_entry_payment') {
    const app = (holding.pendingApplications ?? []).find(
      (a) => a.applicantSchoolId === schoolId && a.status === 'awaiting_payment'
    );
    if (!app) {
      return {
        nextState: state,
        ok: false,
        message: 'Não há aprovação pendente de pagamento para sua escola.',
      };
    }
    const fin = finalizeHoldingAdmissionWith30PctFee(state, leagueId, schoolId, app);
    return { nextState: fin.nextState, ok: fin.ok, message: fin.message };
  }

  // 3. Desistir da vaga aprovada (não pagar os 30%)
  if (action === 'decline_entry_payment') {
    const app = (holding.pendingApplications ?? []).find(
      (a) => a.applicantSchoolId === schoolId && a.status === 'awaiting_payment'
    );
    if (!app) {
      return { nextState: state, ok: false, message: 'Não há aprovação pendente.' };
    }
    const declinedVote: EliteHoldingAdmissionVote = {
      ...app,
      status: 'declined_fee',
      summary: `DESISTÊNCIA DA TAXA: aprovada (${app.votesFor}×${app.votesAgainst}), mas ${school.shortName} optou por não pagar os 30% do caixa (${formatCurrency(computeHoldingEntryFee(school))}).`,
    };
    const evt: EliteHoldingHistoryEvent = {
      id: `eh_p_decl_fee_${leagueId}_${schoolId}_${Date.now()}`,
      year: state.year,
      type: 'fee_declined',
      schoolId,
      schoolName: school.shortName,
      summary: declinedVote.summary,
    };
    const nextState: GameState = {
      ...state,
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          eliteHolding: {
            ...holding,
            pendingApplications: (holding.pendingApplications ?? []).filter((a) => a.id !== app.id),
            admissionHistory: pruneHoldingAdmissionHistory(
              [declinedVote, ...(holding.admissionHistory ?? []).filter((a) => a.id !== app.id)],
              state.year
            ),
            history: pruneHoldingHistory([evt, ...holding.history], state.year),
          },
        },
      },
      lastSavedAt: new Date().toISOString(),
    };
    return {
      nextState,
      ok: true,
      message: `Você desistiu da vaga na ${holding.codename} e preservou o caixa da ${school.shortName}.`,
    };
  }

  // 4. Jogador (já integrante da Holding) vota sobre pedido de entrada de uma escola IA!
  if (
    action === 'vote_applicant_for' ||
    action === 'vote_applicant_against' ||
    action === 'vote_applicant_abstain'
  ) {
    if (!isMember && !state.directorMode) {
      return {
        nextState: state,
        ok: false,
        message: 'Apenas integrantes atuais da Holding podem votar sobre novas postulantes.',
      };
    }
    const pendingApp = (holding.pendingApplications ?? []).find(
      (a) => a.status === 'pending_player_vote' && (!targetId || a.id === targetId)
    );
    if (!pendingApp) {
      return { nextState: state, ok: false, message: 'Pedido de ingresso não encontrado.' };
    }
    const pv: 'for' | 'against' | 'abstain' =
      action === 'vote_applicant_for'
        ? 'for'
        : action === 'vote_applicant_against'
          ? 'against'
          : 'abstain';

    // Reaproveita os votos já registrados pelos demais membros e adiciona o voto do jogador
    const playerDip = getBilateralLocal(state.schools, schoolId, pendingApp.applicantSchoolId);
    const updatedBallots: EliteHoldingAdmissionBallot[] = [
      ...pendingApp.ballots.filter((b) => b.schoolId !== schoolId),
      {
        schoolId,
        schoolName: school.shortName,
        presidentName: getSchoolPresLocal(school),
        diplomacy: playerDip,
        vote: pv,
        reason: 'Voto secreto registrado pela sua presidência na cúpula.',
      },
    ];
    const votesFor = updatedBallots.filter((b) => b.vote === 'for').length;
    const votesAgainst = updatedBallots.filter((b) => b.vote === 'against').length;
    const abstentions = updatedBallots.filter((b) => b.vote === 'abstain').length;

    const applicant = state.schools[pendingApp.applicantSchoolId];
    if (!applicant) {
      return { nextState: state, ok: false, message: 'Escola postulante não encontrada.' };
    }
    const presRel = getLeaguePresidentRelation(state, leagueId, applicant.id);
    const hasCommandPatron = Boolean(
      applicant.patronId && holding.commandingPatronIds.includes(applicant.patronId)
    );
    const approvedByVote =
      votesFor > votesAgainst ||
      (votesFor === votesAgainst && (presRel >= 60 || (hasCommandPatron && pendingApp.avgDiplomacy >= 52)));

    if (!approvedByVote) {
      const rej: EliteHoldingAdmissionVote = {
        ...pendingApp,
        votesFor,
        votesAgainst,
        abstentions,
        approvedByVote: false,
        status: 'rejected',
        ballots: updatedBallots,
        summary: `REJEITADA (${votesFor}×${votesAgainst} · dipl. média ${pendingApp.avgDiplomacy}/100): a ${holding.codename} barrou o ingresso de ${applicant.shortName}.`,
      };
      const evt: EliteHoldingHistoryEvent = {
        id: `eh_pv_rej_${leagueId}_${applicant.id}_${Date.now()}`,
        year: state.year,
        type: 'admission_rejected',
        schoolId: applicant.id,
        schoolName: applicant.shortName,
        summary: rej.summary,
      };
      return {
        ok: true,
        message: rej.summary,
        nextState: {
          ...state,
          councils: {
            ...state.councils!,
            [leagueId]: {
              ...council,
              eliteHolding: {
                ...holding,
                pendingApplications: (holding.pendingApplications ?? []).filter(
                  (a) => a.id !== pendingApp.id
                ),
                admissionHistory: pruneHoldingAdmissionHistory(
                  [rej, ...(holding.admissionHistory ?? [])],
                  state.year
                ),
                history: pruneHoldingHistory([evt, ...holding.history], state.year),
              },
            },
          },
          lastSavedAt: new Date().toISOString(),
        },
      };
    }

    // Aprovada com o voto do jogador -> escola IA paga os 30% do caixa (ou recua se não tiver caixa)
    const entryFee30 = computeHoldingEntryFee(applicant);
    if (applicant.budget >= HOLDING_MIN_BUDGET_FOR_ENTRY) {
      const fin = finalizeHoldingAdmissionWith30PctFee(state, leagueId, applicant.id, {
        ...pendingApp,
        votesFor,
        votesAgainst,
        abstentions,
        approvedByVote: true,
        requiredEntryFee: entryFee30,
        ballots: updatedBallots,
      });
      return { nextState: fin.nextState, ok: fin.ok, message: fin.message };
    }

    const decl: EliteHoldingAdmissionVote = {
      ...pendingApp,
      votesFor,
      votesAgainst,
      abstentions,
      approvedByVote: true,
      requiredEntryFee: entryFee30,
      status: 'declined_fee',
      ballots: updatedBallots,
      summary: `SEM LASTRO (${votesFor}×${votesAgainst}): ${applicant.shortName} foi aprovada mas não teve caixa positivo para pagar os 30%.`,
    };
    return {
      ok: true,
      message: decl.summary,
      nextState: {
        ...state,
        councils: {
          ...state.councils!,
          [leagueId]: {
            ...council,
            eliteHolding: {
              ...holding,
              pendingApplications: (holding.pendingApplications ?? []).filter(
                (a) => a.id !== pendingApp.id
              ),
              admissionHistory: pruneHoldingAdmissionHistory(
                [decl, ...(holding.admissionHistory ?? [])],
                state.year
              ),
            },
          },
        },
      },
    };
  }

  // 5. Aceitar convite reservado dos patronos -> também exige 30% do saldo da conta financeira!
  if (action === 'accept_invite') {
    const inv = holding.pendingPlayerInvite;
    if (!inv || inv.status !== 'pending' || inv.schoolId !== schoolId) {
      return { nextState: state, ok: false, message: 'Não há convite reservado pendente para sua escola.' };
    }
    const inviteTenure = getHoldingDivisionTenureEligibility(school);
    if (!inviteTenure.eligible) {
      return {
        nextState: state,
        ok: false,
        message:
          inviteTenure.reason ??
          `É preciso completar ${HOLDING_MIN_SEASONS_IN_DIVISION} Carnavais na divisão antes de ingressar na Holding.`,
      };
    }
    const fee30 = computeHoldingEntryFee(school);
    if (school.budget < HOLDING_MIN_BUDGET_FOR_ENTRY) {
      return {
        nextState: state,
        ok: false,
        message: `Saldo financeiro insuficiente para quitar o aporte obrigatório de 30% da conta.`,
      };
    }
    const invVote: EliteHoldingAdmissionVote = {
      id: `eh_inv_accept_${leagueId}_${schoolId}_${Date.now()}`,
      year: state.year,
      leagueId,
      applicantSchoolId: schoolId,
      applicantSchoolName: school.shortName,
      isPlayerApplicant: true,
      avgDiplomacy:
        holding.members.length > 0
          ? Math.round(
              holding.members.reduce(
                (acc, m) => acc + getBilateralLocal(state.schools, m.schoolId, schoolId),
                0
              ) / holding.members.length
            )
          : 70,
      votesFor: holding.members.length,
      votesAgainst: 0,
      abstentions: 0,
      approvedByVote: true,
      requiredEntryFee: fee30,
      status: 'admitted',
      ballots: [],
      summary: '',
    };
    const fin = finalizeHoldingAdmissionWith30PctFee(state, leagueId, schoolId, invVote, {
      sponsorPatronId: inv.sponsorPatronId,
    });
    return { nextState: fin.nextState, ok: fin.ok, message: fin.message };
  }

  // 6. Recusar convite reservado
  if (action === 'decline_invite') {
    const inv = holding.pendingPlayerInvite;
    if (!inv || inv.status !== 'pending' || inv.schoolId !== schoolId) {
      return { nextState: state, ok: false, message: 'Não há convite pendente para recusar.' };
    }
    const next: GameState = {
      ...state,
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          eliteHolding: {
            ...holding,
            pendingPlayerInvite: null,
          },
        },
      },
      lastSavedAt: new Date().toISOString(),
    };
    return {
      nextState: adjustLeaguePresidentRelation(next, leagueId, schoolId, -3),
      ok: true,
      message: `Você recusou discretamente o convite da ${holding.codename} e manteve a independência da ${school.shortName}.`,
    };
  }

  // 7. Reforçar pacto com os patronos aliados (quando já está dentro)
  if (action === 'strengthen_pact') {
    if (!isMember) {
      return { nextState: state, ok: false, message: `A ${school.shortName} não integra a ${holding.codename}.` };
    }
    if ((state.holdingActed?.[actKey] ?? 0) === periodKey && !state.directorMode) {
      return {
        nextState: state,
        ok: false,
        message: 'Você já reforçou o pacto da holding neste mês.',
      };
    }
    const cost = getStrengthenPactCost(state, div.baseBudget);
    if (school.budget < cost) {
      return { nextState: state, ok: false, message: `Caixa insuficiente (${formatCurrency(cost)} necessários).` };
    }

    const nextMembers = holding.members
      .map((m) => {
        if (m.schoolId !== schoolId) return m;
        const nextStanding = clamp(m.standing + 9, 50, 99);
        return {
          ...m,
          standing: nextStanding,
          status: (nextStanding >= 78 ? 'core' : 'member') as EliteHoldingMemberStatus,
          lastEvaluationNote: 'Pacto renovado com os patronos aliados e presidência da liga.',
        };
      })
      .sort((a, b) => b.standing - a.standing);

    const evt: EliteHoldingHistoryEvent = {
      id: `eh_pact_${leagueId}_${schoolId}_${Date.now()}`,
      year: state.year,
      type: 'pact_strengthened',
      schoolId,
      schoolName: school.shortName,
      summary: `${school.shortName} reforçou o pacto de blindagem com os patronos da ${holding.codename} e a presidência da ${league.acronym}.`,
    };

    let next: GameState = {
      ...state,
      schools: {
        ...state.schools,
        [schoolId]: {
          ...school,
          budget: school.budget - cost,
          politicalInfluence: clamp(getInfluenceLocal(school) + 3, 10, 100),
        },
      },
      holdingActed: { ...(state.holdingActed ?? {}), [actKey]: periodKey },
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          maxSeats: holding.maxMembers,
          memberSchoolIds: nextMembers.map((m) => m.schoolId),
          eliteHolding: {
            ...holding,
            members: nextMembers,
            cohesion: clamp(holding.cohesion + 4, 28, 98),
            presidentAlignmentScore: clamp(holding.presidentAlignmentScore + 4, 25, 98),
            presidentAligned: true,
            history: pruneHoldingHistory([evt, ...holding.history], state.year),
          },
        },
      },
      lastSavedAt: new Date().toISOString(),
    };
    next = adjustLeaguePresidentRelation(next, leagueId, schoolId, 7);

    return {
      nextState: next,
      ok: true,
      message: `Pacto reforçado na ${holding.codename}! Prestígio interno +9, coesão do bloco +4 e relação presidencial +7.`,
    };
  }

  // 8. Deixar a Holding voluntariamente
  if (action === 'leave_holding') {
    if (!isMember) {
      return { nextState: state, ok: false, message: `A ${school.shortName} já está fora da ${holding.codename}.` };
    }
    const nextMembers = holding.members.filter((m) => m.schoolId !== schoolId);
    const evt: EliteHoldingHistoryEvent = {
      id: `eh_leave_p_${leagueId}_${schoolId}_${Date.now()}`,
      year: state.year,
      type: 'left',
      schoolId,
      schoolName: school.shortName,
      summary: `${school.shortName} optou por deixar voluntariamente a ${holding.codename}, abrindo mão da blindagem de bastidores.`,
    };
    const memberIds = nextMembers.map((m) => m.schoolId);
    const presAlign = computePresidentAlignment(state, leagueId, memberIds, commandingPatrons);
    const cohesion = computeHoldingCohesion(state.schools, memberIds, presAlign.score, commandingPatrons);

    let next: GameState = {
      ...state,
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          maxSeats: holding.maxMembers,
          memberSchoolIds: memberIds,
          eliteHolding: {
            ...holding,
            members: nextMembers,
            presidentAligned: presAlign.aligned,
            presidentAlignmentScore: presAlign.score,
            cohesion,
            history: pruneHoldingHistory([evt, ...holding.history], state.year),
          },
        },
      },
      lastSavedAt: new Date().toISOString(),
    };
    next = adjustLeaguePresidentRelation(next, leagueId, schoolId, -6);
    return {
      nextState: next,
      ok: true,
      message: `${school.shortName} desligou-se da ${holding.codename}. Sua agremiação volta a atuar de forma independente na liga.`,
    };
  }

  return { nextState: state, ok: false, message: 'Ação desconhecida.' };
}

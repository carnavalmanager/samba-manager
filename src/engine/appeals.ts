/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { INITIAL_DIVISIONS, getDivisionOrderForCity } from '../data/leagues';
import {
  ALL_QUESITOS,
  AppealBallot,
  AppealType,
  ApuracaoPressStatement,
  DivisionId,
  GameState,
  LeagueAppeal,
  MarketNewsItem,
  PressDissatisfactionTone,
  QuesitoId,
  School,
  SchoolParadeResult,
  SeasonPhase,
  getQuesitoLabel,
} from '../types/carnaval';
import { ensureCouncilsState, getSchoolInfluence, getSchoolPresidentName } from './council';
import { ensureDivisionFundsState } from './leagueFund';
import { canPlayerActInDivision } from './governance';
import {
  evaluateAndApplyProsecutorIntervention,
  evaluateLeagueProsecutorRisk,
  PROSECUTOR_DEFICIT_SURCHARGE_PCT,
  PROSECUTOR_FINE_PCT,
} from './publicProsecutor';
import {
  evaluateSchoolWeightForHolding,
  getDivisionHoldingMemberIds,
} from './holding';
import { getAltaCupulaProtectedSchoolIds } from './altaCupula';
import { formatCurrency, formatTenths, rankDivisionResults } from './scoring';
import { syncCarnavalescosHistoryForDivision } from './carnavalescoHistory';
import { createPlenarySpeechSession, generateUniquePlenarySpeech } from './plenarySpeeches';

/** Tipos de recurso válidos nas plenárias (impugnação de notas de jurados foi extinta). */
export const ACTIVE_APPEAL_TYPES: AppealType[] = [
  'anular_penalidade',
  'erro_tecnico_pista',
  'virada_de_mesa',
  'impugnar_rival',
];

export const APPEAL_TYPE_LABELS: Record<AppealType, string> = {
  anular_penalidade: 'Anulação de Penalidade',
  revisao_nota: 'Impugnação de Nota (Extinta)',
  erro_tecnico_pista: 'Falha Técnica na Pista',
  virada_de_mesa: 'Recurso contra Rebaixamento (Virada de Mesa)',
  impugnar_rival: 'Denúncia de Irregularidade contra Rival',
};

export const APPEAL_TYPE_DESCRIPTIONS: Record<AppealType, string> = {
  anular_penalidade:
    'Contesta desconto de cronômetro, concentração ou obrigatoriedade alegando falha operacional da liga. Se aprovado, devolve os décimos perdidos.',
  revisao_nota:
    'Extinto das plenárias: notas de jurados não podem mais ser impugnadas. Presidências só podem manifestar insatisfação pela imprensa e aceitar o resultado final.',
  erro_tecnico_pista:
    'Alega prejuízo causado por falha de som, iluminação ou retenção externa do sambódromo. Se aprovado, concede +0,2 compensatórios.',
  virada_de_mesa:
    'Pede o cancelamento do rebaixamento do grupo nesta temporada. Exige quórum qualificado (60% das escolas do grupo) e desativa automaticamente no ano seguinte.',
  impugnar_rival:
    'Aponta irregularidade regulamentar em uma escola concorrente. Se aprovado, aplica -0,2 de penalidade ao alvo (derruba fortemente a diplomacia).',
};

export const PRESS_TONE_LABELS: Record<PressDissatisfactionTone, string> = {
  rigor_cabines: 'Contestar rigor das cabines na imprensa',
  criterio_desempate: 'Questionar critérios e desempate na imprensa',
  desabafo_comunidade: 'Desabafo solidário com a comunidade',
};

export const PRESS_TONE_DESCRIPTIONS: Record<PressDissatisfactionTone, string> = {
  rigor_cabines:
    'Critica publicamente notas duvidosas e discrepâncias entre módulos, mas reconhece oficialmente o resultado final da apuração (+2 comunidade, -3 relação c/ pres. da liga).',
  criterio_desempate:
    'Aponta frustração com a margem mínima ou desempate nos quesitos, pedindo transparência sem contestar a homologação (+2 comunidade, -2 relação c/ pres. da liga).',
  desabafo_comunidade:
    'Exalta o chão e a entrega da escola apesar do resultado contestado, acatando a classificação oficial (+3 comunidade, -1 relação c/ pres. da liga).',
};

function hashPair(a: string, b: string): number {
  const ordered = a < b ? `${a}|${b}` : `${b}|${a}`;
  let h = 2166136261;
  for (let i = 0; i < ordered.length; i++) {
    h ^= ordered.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Retorna a relação diplomática bilateral (0..100) entre duas escolas coirmãs.
 * Se ainda não foi alterada no jogo, calcula um valor base realista (rivais, mesmo bairro, etc.).
 */
export function getSchoolRelation(
  schools: Record<string, School>,
  schoolAId: string,
  schoolBId: string
): number {
  if (schoolAId === schoolBId) return 100;
  const a = schools[schoolAId];
  const b = schools[schoolBId];
  if (!a || !b) return 50;

  if (a.diplomacy?.[schoolBId] !== undefined) return a.diplomacy[schoolBId];
  if (b.diplomacy?.[schoolAId] !== undefined) return b.diplomacy[schoolAId];

  const isRival = a.rivals.includes(b.id) || b.rivals.includes(a.id);
  if (isRival) return 22 + (hashPair(a.id, b.id) % 9);

  const sameNeighborhood =
    a.neighborhood.trim().toLowerCase() === b.neighborhood.trim().toLowerCase();
  const base = sameNeighborhood ? 62 : 48;
  const jitter = (hashPair(a.id, b.id) % 19) - 8; // -8..+10
  return Math.max(25, Math.min(78, base + jitter));
}

export function getRelationTier(value: number): {
  label: string;
  colorClass: string;
  barClass: string;
} {
  if (value >= 75) {
    return { label: 'Aliada', colorClass: 'text-emerald-400', barClass: 'bg-emerald-500' };
  }
  if (value >= 60) {
    return { label: 'Cordial', colorClass: 'text-[#F2D675]', barClass: 'bg-[#D4AF37]' };
  }
  if (value >= 42) {
    return { label: 'Neutra', colorClass: 'text-[#C6CBD6]', barClass: 'bg-sky-500/80' };
  }
  if (value >= 28) {
    return { label: 'Tensa', colorClass: 'text-amber-400', barClass: 'bg-amber-500' };
  }
  return { label: 'Rival', colorClass: 'text-red-400', barClass: 'bg-red-500' };
}

export function adjustSchoolRelation(
  schools: Record<string, School>,
  schoolAId: string,
  schoolBId: string,
  delta: number
): Record<string, School> {
  if (schoolAId === schoolBId) return schools;
  const a = schools[schoolAId];
  const b = schools[schoolBId];
  if (!a || !b) return schools;

  const current = getSchoolRelation(schools, schoolAId, schoolBId);
  const nextVal = Math.max(5, Math.min(100, Math.round(current + delta)));

  return {
    ...schools,
    [schoolAId]: {
      ...a,
      diplomacy: { ...(a.diplomacy ?? {}), [schoolBId]: nextVal },
    },
    [schoolBId]: {
      ...b,
      diplomacy: { ...(b.diplomacy ?? {}), [schoolAId]: nextVal },
    },
  };
}

function getDiplomacyKey(aId: string, bId: string): string {
  return `${aId}:${bId}`;
}

export function canActDiplomacyThisYear(
  state: GameState,
  actorSchoolId: string,
  targetSchoolId: string
): boolean {
  const key = getDiplomacyKey(actorSchoolId, targetSchoolId);
  return state.diplomacyActed?.[key] !== state.year;
}

/**
 * Executa uma ação diplomática bilateral com uma escola coirmã (1 vez por escola/ano).
 */
export function performDiplomacyAction(
  state: GameState,
  actorSchoolId: string,
  targetSchoolId: string,
  cost: number,
  relationGain: number,
  moralGain: number,
  actionLabel: string
): GameState {
  const actor = state.schools[actorSchoolId];
  const target = state.schools[targetSchoolId];
  if (!actor || !target || actor.id === target.id) return state;
  if (actor.budget < cost) return state;
  if (!canActDiplomacyThisYear(state, actorSchoolId, targetSchoolId)) return state;

  let nextSchools = adjustSchoolRelation(state.schools, actorSchoolId, targetSchoolId, relationGain);
  const updatedActor = nextSchools[actorSchoolId];
  nextSchools = {
    ...nextSchools,
    [actorSchoolId]: {
      ...updatedActor,
      budget: updatedActor.budget - cost,
      politicalInfluence: Math.min(100, getSchoolInfluence(updatedActor) + moralGain),
    },
  };

  const newRel = getSchoolRelation(nextSchools, actorSchoolId, targetSchoolId);
  return {
    ...state,
    schools: nextSchools,
    diplomacyActed: {
      ...(state.diplomacyActed ?? {}),
      [getDiplomacyKey(actorSchoolId, targetSchoolId)]: state.year,
    },
    news: [
      {
        id: `news_dip_${state.year}_${actor.id}_${target.id}_${Date.now()}`,
        year: state.year,
        city: actor.city,
        type: 'regulation' as const,
        headline: `Diplomacia no samba: ${actor.shortName} e ${target.shortName} estreitam laços`,
        detail: `${actionLabel} elevou a relação bilateral para ${newRel}/100${moralGain > 0 ? ` (+${moralGain} de moral na liga)` : ''}.`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };
}

/** Quantidade máxima de temporadas anteriores mantidas enquanto o ciclo ainda não passou de Abril. */
export const APPEALS_RETENTION_SEASONS = 3;

/** Mês limite (Abril = 2) para manter ativo o histórico de recursos de anos anteriores nas plenárias. */
export const APPEALS_PRIOR_YEAR_CUTOFF_MONTH = 2;

/**
 * Indica se o histórico de recursos de anos anteriores ainda está vigente
 * (mantido durante toda a apuração/offseason e em Março e Abril do ano seguinte;
 * arquivado automaticamente ao entrar em Maio = mês 3).
 */
export function isPriorYearAppealHistoryWindowActive(
  week: number = 1,
  phase: SeasonPhase = 'preparation'
): boolean {
  if (phase !== 'preparation') return true;
  return (week || 1) <= APPEALS_PRIOR_YEAR_CUTOFF_MONTH;
}

/**
 * Mantém o histórico de recursos das plenárias de anos anteriores até Abril do ano seguinte.
 * A partir de Maio (week >= 3 na fase de preparação), arquiva recursos de anos anteriores,
 * mantendo apenas o ciclo vigente.
 */
export function pruneLeagueAppeals(
  appeals: LeagueAppeal[] | undefined,
  currentYear: number,
  week: number = 1,
  phase: SeasonPhase = 'preparation'
): LeagueAppeal[] {
  if (!appeals || appeals.length === 0) return [];
  if (isPriorYearAppealHistoryWindowActive(week, phase)) {
    const minYear = currentYear - (APPEALS_RETENTION_SEASONS - 1);
    return appeals.filter((a) => a.year >= minYear);
  }
  return appeals.filter((a) => a.year >= currentYear);
}

/**
 * Mantém o histórico de manifestações à imprensa sincronizado com o mesmo corte de Abril.
 */
export function prunePressStatements(
  statements: ApuracaoPressStatement[] | undefined,
  currentYear: number,
  week: number = 1,
  phase: SeasonPhase = 'preparation'
): ApuracaoPressStatement[] {
  if (!statements || statements.length === 0) return [];
  if (isPriorYearAppealHistoryWindowActive(week, phase)) {
    const minYear = currentYear - (APPEALS_RETENTION_SEASONS - 1);
    return statements.filter((s) => s.year >= minYear);
  }
  return statements.filter((s) => s.year >= currentYear);
}

/**
 * Memória política ativa derivada do histórico de recursos em plenária (vigente até Abril do ano seguinte).
 * Válida tanto para o jogador quanto para a IA: mede reciprocidade de votos e atritos recentes entre coirmãs.
 */
export function getRecentAppealPoliticalMemory(
  state: Pick<GameState, 'appeals' | 'year' | 'week' | 'phase'>,
  schoolAId: string,
  schoolBId: string
): {
  scoreDelta: number;
  supportCount: number;
  oppositionCount: number;
  summary: string | null;
} {
  const activeAppeals = pruneLeagueAppeals(state.appeals, state.year, state.week, state.phase);
  if (activeAppeals.length === 0 || schoolAId === schoolBId) {
    return { scoreDelta: 0, supportCount: 0, oppositionCount: 0, summary: null };
  }

  let scoreDelta = 0;
  let supportCount = 0;
  let oppositionCount = 0;
  let hadDenunciation = false;

  for (const app of activeAppeals) {
    const recencyWeight = app.year >= state.year ? 1.0 : app.year === state.year - 1 ? 0.85 : 0.55;

    // Denúncia direta entre as duas escolas gera forte desgaste até o encerramento de Abril
    if (
      app.type === 'impugnar_rival' &&
      ((app.appellantSchoolId === schoolAId && app.targetSchoolId === schoolBId) ||
        (app.appellantSchoolId === schoolBId && app.targetSchoolId === schoolAId))
    ) {
      scoreDelta -= Math.round(14 * recencyWeight);
      oppositionCount += 1;
      hadDenunciation = true;
    }

    // Como B votou nos recursos de A
    if (app.appellantSchoolId === schoolAId && app.ballots.length > 0) {
      const bBallot = app.ballots.find((b) => b.schoolId === schoolBId);
      if (bBallot?.vote === 'for') {
        scoreDelta += Math.round((app.type === 'virada_de_mesa' ? 9 : 6) * recencyWeight);
        supportCount += 1;
      } else if (bBallot?.vote === 'against') {
        scoreDelta -= Math.round((app.type === 'virada_de_mesa' ? 10 : 6) * recencyWeight);
        oppositionCount += 1;
      }
    }

    // Reciprocidade: como A votou nos recursos de B
    if (app.appellantSchoolId === schoolBId && app.ballots.length > 0) {
      const aBallot = app.ballots.find((b) => b.schoolId === schoolAId);
      if (aBallot?.vote === 'for') {
        scoreDelta += Math.round((app.type === 'virada_de_mesa' ? 6 : 4) * recencyWeight);
        supportCount += 1;
      } else if (aBallot?.vote === 'against') {
        scoreDelta -= Math.round((app.type === 'virada_de_mesa' ? 7 : 4) * recencyWeight);
        oppositionCount += 1;
      }
    }
  }

  const clamped = Math.max(-18, Math.min(18, scoreDelta));
  let summary: string | null = null;
  if (hadDenunciation) {
    summary = 'Atrito recente de denúncia em plenária (memória ativa até Abril)';
  } else if (clamped >= 6) {
    summary = `Gratidão por apoio em recurso recente na plenária (+${clamped} pol.)`;
  } else if (clamped <= -6) {
    summary = `Desgaste por voto contrário em recurso recente na plenária (${clamped} pol.)`;
  }

  return {
    scoreDelta: clamped,
    supportCount,
    oppositionCount,
    summary,
  };
}

/**
 * Quórum necessário para aprovar um recurso na plenária de TODAS as escolas do grupo.
 */
export function getRequiredVotesForAppeal(type: AppealType, totalGroupSchools: number): number {
  if (type === 'virada_de_mesa') {
    return Math.max(2, Math.ceil(totalGroupSchools * 0.6)); // 60% do grupo
  }
  return Math.floor(totalGroupSchools / 2) + 1; // maioria simples (quando sem abstenções)
}

function findMostControversialQuesito(
  res: SchoolParadeResult
): { quesitoId: QuesitoId; lowestValid: number; spreadTenths: number; judgeLabel: string } {
  let picked: { quesitoId: QuesitoId; lowestValid: number; spreadTenths: number; judgeLabel: string } = {
    quesitoId: ALL_QUESITOS[0],
    lowestValid: 100,
    spreadTenths: 0,
    judgeLabel: 'Cabine 1',
  };
  let bestScore = -1;

  for (const qId of ALL_QUESITOS) {
    const q = res.quesitos[qId];
    if (!q || q.scores.length === 0) continue;
    const valid = q.scores.filter((s) => !s.discarded);
    const pool = valid.length > 0 ? valid : q.scores;
    const minScore = pool.reduce((acc, s) => (s.value < acc.value ? s : acc), pool[0]);
    const maxVal = pool.reduce((acc, s) => Math.max(acc, s.value), 0);
    const spread = maxVal - minScore.value;
    const severity = spread * 2.2 + (100 - minScore.value);
    if (severity > bestScore) {
      bestScore = severity;
      picked = {
        quesitoId: qId,
        lowestValid: minScore.value,
        spreadTenths: spread,
        judgeLabel: `Cabine ${minScore.judgeIndex}`,
      };
    }
  }
  return picked;
}

/**
 * Gera automaticamente recursos plausíveis de escolas da CPU que se sentiram prejudicadas
 * ao fim da apuração de uma divisão (se ainda não houver sido gerado para aquela divisão no ano).
 */
export function generateCpuAppealsForDivision(
  state: GameState,
  divisionId: DivisionId
): GameState {
  const div = state.divisions[divisionId];
  const results = state.currentResults[divisionId];
  const isDone = Boolean(state.apuracaoCompleted[divisionId]) || state.phase === 'offseason';
  if (!div || !results || results.length < 3 || !isDone) return state;

  const existing = state.appeals ?? [];
  const alreadyHasCpuForDiv = existing.some(
    (a) => a.year === state.year && a.divisionId === divisionId && !a.createdByPlayer
  );
  if (alreadyHasCpuForDiv) return state;

  const totalSchools = results.length;
  const generated: LeagueAppeal[] = [];
  const skipSchoolId = state.directorMode ? null : state.playerSchoolId;

  // 1. Escolas da IA rebaixadas agem por vontade própria: SOMENTE quem tem moral na Holding pode pedir virada de mesa!
  const isBottomTier = div.tier === (div.city === 'RJ' ? 5 : 8);
  if (!isBottomTier && !div.regulation.viradaDeMesaActive) {
    const relegatedCpu = results
      .filter((r) => r.status === 'relegated' && r.schoolId !== skipSchoolId)
      .map((r) => {
        const s = state.schools[r.schoolId];
        if (!s) return null;
        const eligibility = canSchoolRequestViradaDeMesa(state, divisionId, s.id);
        const weight = evaluateSchoolWeightForHolding(state, divisionId, s.id);
        return { r, s, eligibility, weight };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x && x.eligibility.allowed))
      .sort((a, b) => b.weight.weightScore - a.weight.weightScore);

    if (relegatedCpu.length > 0) {
      const topRel = relegatedCpu[0];
      const moral = topRel.eligibility.holdingMoral.holdingMoralScore;
      const mpRisk = evaluateLeagueProsecutorRisk(state, divisionId);
      // A escola controlada pela IA avalia por conta própria o próprio peso na Holding e o risco de multa de 70% do MP
      const roll = hashPair(topRel.s.id, `cpu-virada-${state.year}-${divisionId}`) % 100;
      let petitionChance = topRel.eligibility.holdingMoral.isHoldingMember ? 86 : 68;
      if (topRel.weight.weightScore >= 76) petitionChance += 12;
      if (mpRisk.exceedsToleranceLimit) {
        if (topRel.weight.worthFacingMp) {
          petitionChance = 54; // Gigante com peso na Holding pode arriscar pressionar a cúpula mesmo com risco do MP
        } else if (topRel.weight.wouldTurnFundNegative) {
          petitionChance = 16; // Sabendo que a multa de 70% negativaria a liga (+30% na caixinha), quase sempre recua
        } else {
          petitionChance = 28;
        }
      } else if (mpRisk.viradasInWindow === 1) {
        petitionChance -= 10;
      }

      if (roll < Math.max(10, Math.min(95, petitionChance))) {
        generated.push({
          id: `app_cpu_virada_${state.year}_${divisionId}_${topRel.s.id}`,
          year: state.year,
          leagueId: div.leagueId,
          divisionId,
          appellantSchoolId: topRel.s.id,
          appellantSchoolName: topRel.s.shortName,
          appellantMoral: moral,
          type: 'virada_de_mesa',
          title: `Pedido de Virada de Mesa — ${topRel.s.shortName}`,
          argument: `A ${topRel.s.shortName} (moral na Holding ${moral}/100 · peso ${topRel.weight.tierLabel}) protocolou pedido oficial de virada de mesa no ${div.shortName} para suspender o rebaixamento em ${state.year}.`,
          status: 'pending',
          requiredVotes: getRequiredVotesForAppeal('virada_de_mesa', totalSchools),
          votesFor: 0,
          votesAgainst: 0,
          abstentions: 0,
          ballots: [],
          createdByPlayer: false,
        });
      }
    }
  }

  // 2. Escola penalizada entra com recurso para anular penalidade
  const penalizedCpu = results.find(
    (r) =>
      r.totalPenaltyTenths < 0 &&
      r.schoolId !== skipSchoolId &&
      !generated.some((g) => g.appellantSchoolId === r.schoolId)
  );
  if (penalizedCpu) {
    const sc = state.schools[penalizedCpu.schoolId];
    if (sc) {
      generated.push({
        id: `app_cpu_pen_${state.year}_${divisionId}_${sc.id}`,
        year: state.year,
        leagueId: div.leagueId,
        divisionId,
        appellantSchoolId: sc.id,
        appellantSchoolName: sc.shortName,
        appellantMoral: getSchoolInfluence(sc),
        type: 'anular_penalidade',
        title: `Anulação de Penalidade (${formatTenths(penalizedCpu.totalPenaltyTenths)}) — ${sc.shortName}`,
        argument: `A diretoria da ${sc.shortName} protocolou vídeo e laudo apontando retenção operacional na saída de pista que gerou o desconto de ${formatTenths(penalizedCpu.totalPenaltyTenths)} pts.`,
        status: 'pending',
        requiredVotes: getRequiredVotesForAppeal('anular_penalidade', totalSchools),
        votesFor: 0,
        votesAgainst: 0,
        abstentions: 0,
        ballots: [],
        createdByPlayer: false,
      });
    }
  }

  // Impugnação de notas foi extinta das plenárias: escolas insatisfeitas com notas duvidosas
  // manifestam-se exclusivamente pela imprensa (sem alterar a classificação oficial).
  const withAppeals: GameState =
    generated.length > 0
      ? {
          ...state,
          appeals: pruneLeagueAppeals(
            [...generated, ...existing],
            state.year,
            state.week,
            state.phase
          ),
        }
      : state;

  return generateCpuPressDissatisfactionForDivision(withAppeals, divisionId);
}

/**
 * Gera automaticamente manifestações à imprensa de presidentes de escolas da IA
 * insatisfeitos com resultados duvidosos na apuração — aceitando oficialmente o desfecho final.
 */
export function generateCpuPressDissatisfactionForDivision(
  state: GameState,
  divisionId: DivisionId
): GameState {
  const div = state.divisions[divisionId];
  const results = state.currentResults[divisionId];
  const isDone = Boolean(state.apuracaoCompleted[divisionId]) || state.phase === 'offseason';
  if (!div || !results || results.length < 3 || !isDone) return state;

  const existing = state.pressStatements ?? [];
  const alreadyGenerated = existing.some(
    (st) => st.year === state.year && st.divisionId === divisionId && !st.createdByPlayer
  );
  if (alreadyGenerated) return state;

  const skipSchoolId = state.directorMode ? null : state.playerSchoolId;
  const champ = results[0];
  const leagueAcronym = state.leagues[div.leagueId]?.acronym ?? div.leagueId;
  const nextSchools: Record<string, School> = { ...state.schools };
  const addedStatements: ApuracaoPressStatement[] = [];
  const addedNews: MarketNewsItem[] = [];

  type Candidate = {
    row: SchoolParadeResult;
    school: School;
    tone: PressDissatisfactionTone;
    triggerReason: string;
    priority: number;
  };
  const candidates: Candidate[] = [];

  for (let i = 0; i < results.length; i++) {
    const row = results[i];
    if (row.schoolId === skipSchoolId) continue;
    const school = state.schools[row.schoolId];
    if (!school) continue;
    const prevRow = i > 0 ? results[i - 1] : null;
    const gapToChamp = champ.finalTotalTenths - row.finalTotalTenths;
    const gapToAbove = prevRow ? prevRow.finalTotalTenths - row.finalTotalTenths : 99;
    const controversial = findMostControversialQuesito(row);
    const qLabel = getQuesitoLabel(controversial.quesitoId, div.city);

    // Caso 1: Perdeu título, acesso ou posição no desempate ou por <= 0,3 pt
    if (
      i >= 1 &&
      i <= 3 &&
      (gapToChamp <= 3 || (prevRow && gapToAbove === 0 && Boolean(row.tiebreakerUsed)))
    ) {
      const lostOnTie = Boolean(prevRow && gapToAbove === 0);
      candidates.push({
        row,
        school,
        tone: lostOnTie ? 'criterio_desempate' : 'rigor_cabines',
        triggerReason: lostOnTie
          ? `Perdeu posição nos critérios de desempate (${row.tiebreakerUsed ?? 'desempate regulamentar'})`
          : `Ficou a apenas ${formatTenths(gapToChamp)} pt do título com nota contestada em ${qLabel} (${formatTenths(controversial.lowestValid)})`,
        priority: lostOnTie ? 95 : 88,
      });
      continue;
    }

    // Caso 2: Rebaixamento doloroso por margem mínima (<= 0,5 pt) ou queda chocante de escola tradicional
    if (row.status === 'relegated') {
      const lastSafe = [...results].reverse().find((r) => r.status !== 'relegated');
      const gapToSafe = lastSafe ? lastSafe.finalTotalTenths - row.finalTotalTenths : 99;
      if (gapToSafe <= 5 || school.prestige >= 74 || school.historicalTitles > 0) {
        candidates.push({
          row,
          school,
          tone: gapToSafe === 0 ? 'criterio_desempate' : 'desabafo_comunidade',
          triggerReason:
            gapToSafe === 0
              ? `Rebaixada no critério de desempate (${row.tiebreakerUsed ?? 'quesitos'})`
              : `Rebaixada por ${formatTenths(gapToSafe)} pt após despontuação severa em ${qLabel}`,
          priority: 84,
        });
        continue;
      }
    }

    // Caso 3: Queda acentuada de uma única cabine (discrepância >= 0,3 pt) ou grande escola muito abaixo do esperado
    if (
      controversial.spreadTenths >= 3 ||
      (school.prestige >= 80 && row.rank >= Math.ceil(results.length * 0.55))
    ) {
      candidates.push({
        row,
        school,
        tone: 'rigor_cabines',
        triggerReason:
          controversial.spreadTenths >= 3
            ? `Discrepância de ${formatTenths(controversial.spreadTenths)} pt nas cabines de ${qLabel} (${controversial.judgeLabel})`
            : `Classificação (${row.rank}º) muito abaixo do peso e do desfile apresentado`,
        priority: 70 + controversial.spreadTenths * 3,
      });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);
  const picked = candidates.slice(0, div.tier <= 2 ? 2 : 1);

  for (const item of picked) {
    const { row, school, tone, triggerReason } = item;
    const presName = getSchoolPresidentName(school);
    const controversial = findMostControversialQuesito(row);
    const qLabel = getQuesitoLabel(controversial.quesitoId, div.city);

    let headline = '';
    let quote = '';
    let communityDelta = 1;
    let leaguePresRelationDelta = -2;

    if (tone === 'criterio_desempate') {
      headline = `Imprensa (${div.shortName}): ${presName} (${school.shortName}) lamenta desempate, mas acata apuração`;
      quote = `"Fomos superados nos detalhes do desempate (${row.tiebreakerDetail ?? row.tiebreakerUsed ?? 'critério oficial'}). Não concordamos com algumas canetadas em ${qLabel}, mas como não há recurso contra notas, infelizmente aceitamos o resultado final e voltaremos mais fortes."`;
      communityDelta = 2;
      leaguePresRelationDelta = -2;
    } else if (tone === 'desabafo_comunidade') {
      headline = `Imprensa (${div.shortName}): presidente da ${school.shortName} desabafa sobre notas duvidosas`;
      quote = `"Nossa comunidade entregou a alma na pista e ficou em ${row.rank}º por conta de notas muito questionáveis em ${qLabel} (${formatTenths(controversial.lowestValid)}). Vamos registrar nossa indignação à imprensa, mas infelizmente acatamos a apuração oficial da ${leagueAcronym}."`;
      communityDelta = 2;
      leaguePresRelationDelta = -1;
    } else {
      headline = `Imprensa (${div.shortName}): ${school.shortName} critica rigor das cabines em ${qLabel}`;
      quote = `"A diferença nas cabines de ${qLabel} (${controversial.judgeLabel} deu ${formatTenths(controversial.lowestValid)}) deixou a quadra perplexa. Sabemos que as notas são soberanas na plenária; externamos nossa insatisfação à imprensa e, infelizmente, aceitamos o veredito final."`;
      communityDelta = 1;
      leaguePresRelationDelta = -3;
    }

    const statement: ApuracaoPressStatement = {
      id: `press_cpu_${state.year}_${divisionId}_${school.id}`,
      year: state.year,
      leagueId: div.leagueId,
      divisionId,
      schoolId: school.id,
      schoolName: school.shortName,
      presidentName: presName,
      rank: row.rank,
      totalSchools: results.length,
      tone,
      headline,
      quote,
      triggerReason,
      acceptedFinalResult: true,
      communityDelta,
      leaguePresRelationDelta,
      createdByPlayer: false,
    };
    addedStatements.push(statement);

    nextSchools[school.id] = {
      ...nextSchools[school.id],
      community: Math.max(20, Math.min(100, nextSchools[school.id].community + communityDelta)),
    };

    if (div.tier <= 2) {
      addedNews.push({
        id: `news_press_${state.year}_${divisionId}_${school.id}`,
        year: state.year,
        city: div.city,
        type: 'regulation',
        headline,
        detail: `${quote} (${triggerReason}).`,
      });
    }
  }

  if (addedStatements.length === 0) return state;

  let nextCouncils = state.councils;
  const targetCouncil = state.councils?.[div.leagueId];
  if (targetCouncil?.president) {
    const nextRelMap = { ...(targetCouncil.president.relationsBySchool ?? {}) };
    for (const st of addedStatements) {
      const prev = nextRelMap[st.schoolId] ?? 55;
      nextRelMap[st.schoolId] = Math.max(10, Math.min(100, prev + st.leaguePresRelationDelta));
    }
    nextCouncils = {
      ...state.councils!,
      [div.leagueId]: {
        ...targetCouncil,
        president: {
          ...targetCouncil.president,
          relationsBySchool: nextRelMap,
        },
      },
    };
  }

  return {
    ...state,
    schools: nextSchools,
    councils: nextCouncils,
    pressStatements: prunePressStatements(
      [...addedStatements, ...existing],
      state.year,
      state.week,
      state.phase
    ),
    news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
  };
}

export interface IssuePressStatementParams {
  schoolId: string;
  tone: PressDissatisfactionTone;
  customQuote?: string;
}

/**
 * Permite ao presidente (jogador) manifestar insatisfação com resultados duvidosos pela imprensa,
 * sem reabrir nem alterar nenhuma nota da apuração — aceitando oficialmente o resultado final.
 */
export function issuePlayerPressDissatisfaction(
  state: GameState,
  params: IssuePressStatementParams
): { nextState: GameState; statement: ApuracaoPressStatement | null; error?: string } {
  const school = state.schools[params.schoolId];
  if (!school) return { nextState: state, statement: null, error: 'Escola inválida.' };
  if (!state.directorMode && (state.playerRole === 'carnavalesco' || state.playerSchoolId !== params.schoolId)) {
    return {
      nextState: state,
      statement: null,
      error: 'Apenas a presidência da própria agremiação pode emitir nota oficial à imprensa.',
    };
  }

  const div = state.divisions[school.divisionId];
  const results = state.currentResults[div.id];
  const isDone = Boolean(state.apuracaoCompleted[div.id]) || state.phase === 'offseason';
  if (!div || !results || !isDone) {
    return {
      nextState: state,
      statement: null,
      error: 'Só é possível manifestar insatisfação à imprensa após o encerramento da apuração do grupo.',
    };
  }

  const existing = state.pressStatements ?? [];
  const alreadyIssued = existing.some(
    (s) => s.year === state.year && s.schoolId === school.id
  );
  if (alreadyIssued) {
    return {
      nextState: state,
      statement: null,
      error: 'Sua presidência já se manifestou à imprensa sobre esta apuração.',
    };
  }

  const row = results.find((r) => r.schoolId === school.id);
  if (!row) return { nextState: state, statement: null, error: 'Resultado não encontrado.' };

  const presName = getSchoolPresidentName(school);
  const controversial = findMostControversialQuesito(row);
  const qLabel = getQuesitoLabel(controversial.quesitoId, div.city);
  const leagueAcronym = state.leagues[div.leagueId]?.acronym ?? div.leagueId;

  const communityDelta = params.tone === 'desabafo_comunidade' ? 3 : 2;
  const leaguePresRelationDelta =
    params.tone === 'rigor_cabines' ? -3 : params.tone === 'criterio_desempate' ? -2 : -1;

  const defaultQuotes: Record<PressDissatisfactionTone, string> = {
    rigor_cabines: `"Saímos da apuração indignados com a avaliação em ${qLabel} (${formatTenths(controversial.lowestValid)} na ${controversial.judgeLabel}). Sabemos que a plenária não revisa notas de jurados; deixamos nosso protesto registrado na imprensa e, infelizmente, acatamos o ${row.rank}º lugar oficial."`,
    criterio_desempate: `"O desfecho apertado ${row.tiebreakerUsed ? `(${row.tiebreakerDetail ?? row.tiebreakerUsed})` : `no ${div.shortName}`} gerou enorme frustração na nossa quadra. Cobramos mais clareza da ${leagueAcronym} pela imprensa, mas infelizmente aceitamos a homologação final da apuração."`,
    desabafo_comunidade: `"Nossa comunidade deu um show na avenida e merecia muito mais do que o ${row.rank}º lugar apontado pelas cabines. Externamos nossa insatisfação à imprensa de cabeça erguida e acatamos o resultado oficial — vamos responder na pista no próximo Carnaval!"`,
  };

  const headlineByTone: Record<PressDissatisfactionTone, string> = {
    rigor_cabines: `Nota à Imprensa: ${presName} (${school.shortName}) contesta rigor das cabines, mas acata apuração`,
    criterio_desempate: `Nota à Imprensa: ${school.shortName} questiona desfecho apertado no ${div.shortName} e aceita resultado`,
    desabafo_comunidade: `Nota à Imprensa: ${school.shortName} exalta comunidade após resultado duvidoso na ${leagueAcronym}`,
  };

  const statement: ApuracaoPressStatement = {
    id: `press_usr_${state.year}_${div.id}_${school.id}_${Date.now()}`,
    year: state.year,
    leagueId: div.leagueId,
    divisionId: div.id,
    schoolId: school.id,
    schoolName: school.shortName,
    presidentName: presName,
    rank: row.rank,
    totalSchools: results.length,
    tone: params.tone,
    headline: headlineByTone[params.tone],
    quote: params.customQuote?.trim() || defaultQuotes[params.tone],
    triggerReason: row.tiebreakerUsed
      ? `Decisão envolvendo desempate (${row.tiebreakerUsed})`
      : `Insatisfação com notas em ${qLabel} (${formatTenths(controversial.lowestValid)}) · ${row.rank}º lugar`,
    acceptedFinalResult: true,
    communityDelta,
    leaguePresRelationDelta,
    createdByPlayer: true,
  };

  const nextSchools: Record<string, School> = {
    ...state.schools,
    [school.id]: {
      ...school,
      community: Math.max(20, Math.min(100, school.community + communityDelta)),
    },
  };

  let nextCouncils = state.councils;
  const targetCouncil = state.councils?.[div.leagueId];
  if (targetCouncil) {
    const baseRelMap = targetCouncil.president?.relationsBySchool ?? {};
    const prevPresRel = baseRelMap[school.id] ?? 55;
    nextCouncils = {
      ...state.councils!,
      [div.leagueId]: {
        ...targetCouncil,
        president: targetCouncil.president
          ? {
              ...targetCouncil.president,
              relationsBySchool: {
                ...baseRelMap,
                [school.id]: Math.max(10, Math.min(100, prevPresRel + leaguePresRelationDelta)),
              },
            }
          : targetCouncil.president,
      },
    };
  }

  return {
    statement,
    nextState: {
      ...state,
      schools: nextSchools,
      councils: nextCouncils,
      pressStatements: prunePressStatements(
        [statement, ...existing],
        state.year,
        state.week,
        state.phase
      ),
      news: [
        {
          id: `news_press_usr_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: statement.headline,
          detail: `${statement.quote} (Resultado final acatado sem alteração de notas).`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export interface FileAppealParams {
  schoolId: string;
  type: AppealType;
  targetQuesito?: QuesitoId;
  targetSchoolId?: string;
  customArgument?: string;
}

/**
 * Protocola um novo recurso oficial na liga após o encerramento da apuração da divisão.
 */
export function fileLeagueAppeal(
  state: GameState,
  params: FileAppealParams
): { nextState: GameState; appeal: LeagueAppeal | null; error?: string } {
  const school = state.schools[params.schoolId];
  if (!school) return { nextState: state, appeal: null, error: 'Escola inválida.' };
  if (!state.directorMode && (state.playerRole === 'carnavalesco' || state.playerSchoolId !== params.schoolId)) {
    return {
      nextState: state,
      appeal: null,
      error: 'Jurisdição bloqueada: apenas a presidência da própria escola pode protocolar recursos em seu grupo.',
    };
  }

  const div = state.divisions[school.divisionId];
  const results = state.currentResults[div.id];
  const isDone = Boolean(state.apuracaoCompleted[div.id]) || state.phase === 'offseason';
  if (!results || !isDone) {
    return {
      nextState: state,
      appeal: null,
      error: 'Só é possível protocolar recursos após o fim da apuração da divisão.',
    };
  }

  if (params.type === 'revisao_nota') {
    return {
      nextState: state,
      appeal: null,
      error:
        'Impugnação de notas de jurados foi removida das plenárias. Manifeste insatisfação pela imprensa e aceite o resultado final da apuração.',
    };
  }

  const res = results.find((r) => r.schoolId === school.id);
  if (!res) return { nextState: state, appeal: null, error: 'Resultado não encontrado.' };

  const existing = state.appeals ?? [];
  const sameSchoolCount = existing.filter(
    (a) => a.year === state.year && a.appellantSchoolId === school.id
  ).length;
  if (sameSchoolCount >= 2) {
    return {
      nextState: state,
      appeal: null,
      error: 'Limite atingido: cada escola pode protocolar no máximo 2 recursos por Carnaval.',
    };
  }

  const duplicateType = existing.some(
    (a) =>
      a.year === state.year &&
      a.appellantSchoolId === school.id &&
      a.type === params.type
  );
  if (duplicateType) {
    return {
      nextState: state,
      appeal: null,
      error: 'Sua escola já protocolou um recurso deste tipo nesta temporada.',
    };
  }

  if (params.type === 'anular_penalidade' && res.totalPenaltyTenths >= 0) {
    return {
      nextState: state,
      appeal: null,
      error: 'A escola não sofreu penalidades de pista nesta apuração.',
    };
  }

  if (params.type === 'virada_de_mesa') {
    const isBottomTier = div.tier === (div.city === 'RJ' ? 5 : 8);
    if (isBottomTier) {
      return {
        nextState: state,
        appeal: null,
        error: 'Esta divisão não possui rebaixamento.',
      };
    }
    if (div.regulation.viradaDeMesaActive) {
      return {
        nextState: state,
        appeal: null,
        error: 'A virada de mesa já está aprovada nesta divisão para este Carnaval.',
      };
    }
    if (res.status !== 'relegated') {
      return {
        nextState: state,
        appeal: null,
        error: 'Apenas escolas na zona de rebaixamento podem pedir virada de mesa.',
      };
    }
    const viradaEligibility = canSchoolRequestViradaDeMesa(state, div.id, school.id);
    if (!viradaEligibility.allowed) {
      return {
        nextState: state,
        appeal: null,
        error: viradaEligibility.reason,
      };
    }
  }

  let title = `${APPEAL_TYPE_LABELS[params.type]} — ${school.shortName}`;
  let defaultArg = APPEAL_TYPE_DESCRIPTIONS[params.type];
  let targetSchoolName: string | undefined;

  if (params.type === 'anular_penalidade') {
    title = `Anulação de Penalidade (${formatTenths(res.totalPenaltyTenths)}) — ${school.shortName}`;
    defaultArg = `A ${school.shortName} solicita anulação do desconto de ${formatTenths(res.totalPenaltyTenths)} pts alegando retenção de pista e falha de cronometragem.`;
  } else if (params.type === 'impugnar_rival') {
    const targetSchool = params.targetSchoolId ? state.schools[params.targetSchoolId] : null;
    if (!targetSchool || targetSchool.id === school.id || targetSchool.divisionId !== div.id) {
      return { nextState: state, appeal: null, error: 'Selecione uma escola rival da mesma divisão.' };
    }
    targetSchoolName = targetSchool.shortName;
    title = `Denúncia contra ${targetSchool.shortName} — ${school.shortName}`;
    defaultArg = `A ${school.shortName} protocolou denúncia de irregularidade regulamentar contra a ${targetSchool.shortName}, solicitando desconto de 0,2 pt.`;
  } else if (params.type === 'virada_de_mesa') {
    title = `Recurso contra Rebaixamento (Virada de Mesa) — ${school.shortName}`;
    defaultArg = `A ${school.shortName} pede solidariedade das coirmãs do ${div.shortName} para suspender o rebaixamento em ${state.year}.`;
  }

  const appeal: LeagueAppeal = {
    id: `app_usr_${state.year}_${div.id}_${school.id}_${Date.now()}`,
    year: state.year,
    leagueId: div.leagueId,
    divisionId: div.id,
    appellantSchoolId: school.id,
    appellantSchoolName: school.shortName,
    appellantMoral: getSchoolInfluence(school),
    type: params.type,
    title,
    argument: params.customArgument?.trim() || defaultArg,
    targetSchoolId: params.type === 'impugnar_rival' ? params.targetSchoolId : undefined,
    targetSchoolName,
    status: 'pending',
    requiredVotes: getRequiredVotesForAppeal(params.type, results.length),
    votesFor: 0,
    votesAgainst: 0,
    abstentions: 0,
    ballots: [],
    createdByPlayer: true,
  };

  return {
    nextState: {
      ...state,
      appeals: pruneLeagueAppeals([appeal, ...existing], state.year, state.week, state.phase),
      news: [
        {
          id: `news_app_file_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: `${school.shortName} entra com recurso na ${state.leagues[div.leagueId].acronym}`,
          detail: `${APPEAL_TYPE_LABELS[params.type]} será votado em plenária por todas as ${results.length} escolas do ${div.shortName}.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
    appeal,
  };
}

function syncHistoryWithResults(
  state: GameState,
  divisionId: DivisionId,
  ranked: SchoolParadeResult[],
  schools: Record<string, School>
) {
  const div = state.divisions[divisionId];
  return state.history.map((h) => {
    if (h.year !== state.year || h.divisionId !== divisionId) return h;
    const champ = ranked[0];
    const runner = ranked[1] ?? ranked[0];
    return {
      ...h,
      championId: champ.schoolId,
      championName: schools[champ.schoolId]?.name ?? champ.schoolId,
      championScore: champ.finalTotalTenths,
      runnerUpId: runner.schoolId,
      runnerUpName: schools[runner.schoolId]?.name ?? runner.schoolId,
      runnerUpScore: runner.finalTotalTenths,
      promotedIds: ranked
        .filter((r) => (div.tier > 1 && r.status === 'champion') || r.status === 'promoted')
        .map((r) => r.schoolId),
      relegatedIds: ranked.filter((r) => r.status === 'relegated').map((r) => r.schoolId),
      standings: ranked.map((r) => ({
        schoolId: r.schoolId,
        schoolName: schools[r.schoolId]?.shortName ?? r.schoolId,
        rank: r.rank,
        finalTotalTenths: r.finalTotalTenths,
        totalPenaltyTenths: r.totalPenaltyTenths,
        isTied: r.isTied,
        status: r.status,
      })),
    };
  });
}

/**
 * Calcula a moral (0..100) de uma agremiação fora da Holding junto aos membros da Holding Secreta.
 * Usado para decidir o destino de recursos de virada de mesa protocolados por escolas de fora da cúpula.
 */
export function evaluateHoldingMoralForSchool(
  state: GameState,
  divisionId: DivisionId,
  schoolId: string
): {
  isHoldingMember: boolean;
  holdingMemberIds: string[];
  avgDiplomacyWithHolding: number;
  holdingMoralScore: number;
  hasSufficientMoral: boolean;
} {
  const holdingSet = getDivisionHoldingMemberIds(state, divisionId);
  const holdingMemberIds = Array.from(holdingSet).filter((id) => Boolean(state.schools[id]));
  const isHoldingMember = holdingSet.has(schoolId);
  const school = state.schools[schoolId];
  if (!school || holdingMemberIds.length === 0) {
    const baseScore = school ? getSchoolInfluence(school) : 50;
    return {
      isHoldingMember,
      holdingMemberIds,
      avgDiplomacyWithHolding: 55,
      holdingMoralScore: baseScore,
      hasSufficientMoral: baseScore >= 60,
    };
  }
  const others = holdingMemberIds.filter((id) => id !== schoolId);
  const avgDiplomacyWithHolding =
    others.length > 0
      ? Math.round(
          others.reduce((acc, hId) => acc + getSchoolRelation(state.schools, schoolId, hId), 0) /
            others.length
        )
      : 70;
  const influence = getSchoolInfluence(school);
  const patronBonus = school.patronId ? 8 : 0;
  const holdingMoralScore = Math.max(
    10,
    Math.min(100, Math.round(avgDiplomacyWithHolding * 0.62 + influence * 0.3 + patronBonus))
  );
  return {
    isHoldingMember,
    holdingMemberIds,
    avgDiplomacyWithHolding,
    holdingMoralScore,
    hasSufficientMoral: holdingMoralScore >= 60,
  };
}

/**
 * Verifica se uma agremiação (do jogador ou da IA) possui moral na Holding suficiente
 * para protocolar um pedido de Virada de Mesa na aba de Recursos.
 */
export function canSchoolRequestViradaDeMesa(
  state: GameState,
  divisionId: DivisionId,
  schoolId: string
): {
  allowed: boolean;
  holdingMoral: ReturnType<typeof evaluateHoldingMoralForSchool>;
  reason: string;
} {
  const holdingMoral = evaluateHoldingMoralForSchool(state, divisionId, schoolId);
  if (holdingMoral.isHoldingMember) {
    return {
      allowed: true,
      holdingMoral,
      reason: 'Integrante da Holding Secreta — autorizada a protocolar pedido de virada de mesa.',
    };
  }
  if (holdingMoral.hasSufficientMoral) {
    return {
      allowed: true,
      holdingMoral,
      reason: `Moral suficiente junto à Holding (${holdingMoral.holdingMoralScore}/100) — apta a protocolar pedido de virada de mesa.`,
    };
  }
  return {
    allowed: false,
    holdingMoral,
    reason: `Somente escolas com moral na Holding (mínimo 60/100 ou assento na cúpula) podem pedir virada de mesa. Moral atual: ${holdingMoral.holdingMoralScore}/100.`,
  };
}

/**
 * Realiza a votação em plenária.
 * - Para recursos de virada de mesa protocolados por escolas FORA da Holding,
 *   os Conselheiros da Holding Secreta decidem diretamente o destino da agremiação
 *   com base na moral e diplomacia da recorrente com a cúpula.
 * - No modo Carnavalesco, as escolas controladas pela IA votam automaticamente.
 */
export function voteLeagueAppealPlenary(
  rawState: GameState,
  appealId: string,
  playerVote?: 'for' | 'against' | 'abstain',
  options?: { aiAuto?: boolean }
): { nextState: GameState; appeal: LeagueAppeal | null } {
  const state = ensureDivisionFundsState(ensureCouncilsState(rawState));
  const appeals = state.appeals ?? [];
  const targetAppeal = appeals.find((a) => a.id === appealId);
  if (!targetAppeal || targetAppeal.status !== 'pending') {
    return { nextState: state, appeal: null };
  }

  const div = state.divisions[targetAppeal.divisionId];
  const results = state.currentResults[div.id];
  if (!div || !results || results.length === 0) {
    return { nextState: state, appeal: null };
  }

  // Jurisdição estrita: jogador presidente só pode votar/abrir votação de recurso na SUA própria divisão
  if (!options?.aiAuto && state.playerRole !== 'carnavalesco' && !canPlayerActInDivision(state, div.id)) {
    return { nextState: state, appeal: null };
  }

  const appellant = state.schools[targetAppeal.appellantSchoolId];
  if (!appellant || appellant.divisionId !== div.id) return { nextState: state, appeal: null };

  const moral = getSchoolInfluence(appellant);
  const holdingEval = evaluateHoldingMoralForSchool(state, div.id, appellant.id);
  const holdingMemberSet = new Set(holdingEval.holdingMemberIds);
  const isHoldingExclusiveVirada =
    targetAppeal.type === 'virada_de_mesa' &&
    !holdingEval.isHoldingMember &&
    holdingEval.holdingMemberIds.length >= 2;

  const allGroupSchools = results
    .map((r) => state.schools[r.schoolId])
    .filter((s): s is School => Boolean(s) && s.divisionId === div.id);

  // Na virada de mesa pedida por escola fora da Holding, os conselheiros da Holding decidem o destino da agremiação
  const groupSchools = isHoldingExclusiveVirada
    ? allGroupSchools.filter((s) => holdingMemberSet.has(s.id))
    : allGroupSchools;

  const appellantRes = results.find((r) => r.schoolId === appellant.id);
  const canPlayerVote =
    !options?.aiAuto &&
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    canPlayerActInDivision(state, div.id);

  const ballots: AppealBallot[] = [];
  const appealSpeechSession = createPlenarySpeechSession(state.usedPlenarySpeechHashes);
  const appealSpeechHashes: string[] = [];
  let votesFor = 0;
  let votesAgainst = 0;
  let abstentions = 0;

  for (const voter of groupSchools) {
    const relation = getSchoolRelation(state.schools, voter.id, appellant.id);
    const voterRes = results.find((r) => r.schoolId === voter.id);
    const isAppellant = voter.id === appellant.id;
    const isPlayerSchool = canPlayerVote && voter.id === state.playerSchoolId;

    if (isAppellant) {
      votesFor += 1;
      ballots.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        presidentName: getSchoolPresidentName(voter),
        relation: 100,
        vote: 'for',
        reason: 'Voto da própria agremiação recorrente.',
      });
      continue;
    }

    if (isPlayerSchool && playerVote) {
      if (playerVote === 'for') votesFor += 1;
      else if (playerVote === 'against') votesAgainst += 1;
      else abstentions += 1;
      ballots.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        presidentName: getSchoolPresidentName(voter),
        relation,
        vote: playerVote,
        reason: 'Voto registrado pela sua presidência na plenária.',
      });
      continue;
    }

    // Denúncia direta: o alvo sempre vota contra
    if (targetAppeal.type === 'impugnar_rival' && voter.id === targetAppeal.targetSchoolId) {
      votesAgainst += 1;
      ballots.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        presidentName: getSchoolPresidentName(voter),
        relation,
        vote: 'against',
        reason: 'Agremiação diretamente denunciada no processo.',
      });
      continue;
    }

    // Interesse próprio: virada de mesa que também salva o votante
    if (targetAppeal.type === 'virada_de_mesa' && voterRes?.status === 'relegated') {
      votesFor += 1;
      ballots.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        presidentName: getSchoolPresidentName(voter),
        relation,
        vote: 'for',
        reason: 'Também se beneficia da suspensão do rebaixamento.',
      });
      continue;
    }

    // Cálculo transparente de probabilidade de voto favorável
    const baseByType: Record<AppealType, number> = {
      anular_penalidade: 0.48,
      revisao_nota: 0.36,
      erro_tecnico_pista: 0.34,
      virada_de_mesa: 0.28,
      impugnar_rival: 0.24,
    };

    let prob = baseByType[targetAppeal.type];
    const reasons: string[] = [];

    // 1. Moral / consideração da escola na liga (forte peso!)
    const moralFactor = (moral - 58) * 0.0085; // ex: moral 90 => +0.27, moral 35 => -0.19
    prob += moralFactor;
    if (moral >= 78) reasons.push(`alta moral da ${appellant.shortName} (${moral})`);
    else if (moral <= 45) reasons.push(`baixa moral na liga (${moral})`);

    // Tradição extra em virada de mesa
    if (targetAppeal.type === 'virada_de_mesa' && appellant.historicalTitles >= 3) {
      prob += 0.1;
      reasons.push('peso histórico dos títulos');
    }

    // 1b. Presidente da Liga indicado pela própria escola recorrente (mandato de 5 anos)
    const leaguePres = state.councils?.[div.leagueId]?.president;
    if (leaguePres && leaguePres.nominatedBySchoolId === appellant.id) {
      prob += 0.16;
      reasons.push(`apoio institucional do presidente da liga (${leaguePres.name})`);
    }

    // 1c. Apoio de patrono/contraventor aumenta peso político nos bastidores
    if (appellant.patronId) {
      prob += 0.08;
      reasons.push('forte influência de patrono nos bastidores');
    }

    // 2. Diplomacia bilateral entre coirmãs (peso decisivo!)
    const relFactor = (relation - 50) * 0.011; // ex: 80 => +0.33, 20 => -0.33
    prob += relFactor;
    if (relation >= 72) reasons.push(`aliada próxima (dipl. ${relation})`);
    else if (relation >= 60) reasons.push(`boa relação (dipl. ${relation})`);
    else if (relation <= 32) reasons.push(`rivalidade / tensão (dipl. ${relation})`);

    // 2b. Memória política ativa do histórico de recursos de anos anteriores (vigente até Abril!)
    const appealMemory = getRecentAppealPoliticalMemory(state, voter.id, appellant.id);
    if (appealMemory.scoreDelta !== 0) {
      prob += appealMemory.scoreDelta * 0.011;
      if (appealMemory.summary) {
        reasons.push(appealMemory.summary.toLowerCase());
      }
    }

    // 3. Interesse direto na tabela (perder título/posição para a recorrente)
    if (
      appellantRes &&
      voterRes &&
      targetAppeal.type !== 'virada_de_mesa' &&
      voterRes.rank < appellantRes.rank &&
      voterRes.finalTotalTenths - appellantRes.finalTotalTenths <= 3
    ) {
      prob -= 0.42;
      reasons.push('risco direto de perder posição na tabela');
    }

    // 3b. Holding avalia o PESO da escola requerente frente à punição de 70% do MP (e risco de caixa negativo +30% na caixinha)
    if (targetAppeal.type === 'virada_de_mesa' && voterRes) {
      const mpRisk = evaluateLeagueProsecutorRisk(state, div.id);
      const schoolWeight = evaluateSchoolWeightForHolding(state, div.id, appellant.id);

      // Peso institucional da escola na balança da Holding
      prob += schoolWeight.mpWillingnessFactor;
      if (mpRisk.exceedsToleranceLimit) {
        if (schoolWeight.worthFacingMp) {
          reasons.push(
            `peso ${schoolWeight.tierLabel} (${schoolWeight.weightScore}/100) da ${appellant.shortName} faz cogitar enfrentar o ${mpRisk.prosecutorShort} (multa de ${PROSECUTOR_FINE_PCT}%)`
          );
        } else {
          prob -= mpRisk.hasActiveTac ? 0.38 : 0.32;
          reasons.push(
            schoolWeight.wouldTurnFundNegative
              ? `peso ${schoolWeight.tierLabel} (${schoolWeight.weightScore}/100) não compensa multa de ${PROSECUTOR_FINE_PCT}% do ${mpRisk.prosecutorShort} que negativaria o caixa (+${PROSECUTOR_DEFICIT_SURCHARGE_PCT}% na caixinha)`
              : `peso ${schoolWeight.tierLabel} (${schoolWeight.weightScore}/100) não justifica anulação e multa de ${PROSECUTOR_FINE_PCT}% (${formatCurrency(schoolWeight.estimatedMpFine)}) pelo ${mpRisk.prosecutorShort}`
          );
        }
      } else if (mpRisk.viradasInWindow === 1) {
        prob -= schoolWeight.weightScore >= 72 ? 0.06 : 0.18;
        reasons.push(
          `última virada tolerada (1/2) no ${mpRisk.prosecutorShort} · peso da requerente: ${schoolWeight.tierLabel} (${schoolWeight.weightScore}/100)`
        );
      } else if (mpRisk.riskScore >= 46) {
        const penalty = Math.min(0.2, (mpRisk.riskScore - 36) * 0.005);
        prob -= penalty;
        reasons.push(`alerta ${mpRisk.alertLevel} do ${mpRisk.prosecutorShort} (${mpRisk.riskScore}%)`);
      } else if (schoolWeight.weightScore >= 72) {
        reasons.push(`peso ${schoolWeight.tierLabel} (${schoolWeight.weightScore}/100) da ${appellant.shortName} na Holding`);
      }

      const targetCap = div.regulation.targetSchoolCount || groupSchools.length;
      const incomingOrder = getDivisionOrderForCity(div.city);
      const lowerIdx = incomingOrder.indexOf(div.id) + 1;
      const lowerDiv = lowerIdx > 0 && lowerIdx < incomingOrder.length ? state.divisions[incomingOrder[lowerIdx]] : null;
      const incoming = lowerDiv?.regulation.promotionCount ?? 1;
      const nextSize = groupSchools.length + incoming;
      const nextRel = Math.max(1, nextSize + incoming - targetCap);
      const nextCutoff = Math.max(3, nextSize - nextRel + 1);
      if (isHoldingExclusiveVirada) {
        // Conselheiros da Holding avaliam rigorosamente a moral da escola externa com o núcleo fechado
        const holdingMoralDelta = (holdingEval.holdingMoralScore - 62) * 0.014;
        prob += holdingMoralDelta;
        if (holdingEval.holdingMoralScore >= 72) {
          reasons.push(`alta moral com a Holding (${holdingEval.holdingMoralScore}/100)`);
        } else if (holdingEval.holdingMoralScore < 55) {
          prob -= 0.2;
          reasons.push(`sem moral suficiente na Holding (${holdingEval.holdingMoralScore}/100)`);
        }
        // Presidentes da Holding valorizam aliados diretos dentro do bloco
        if (relation >= 70) {
          prob += 0.14;
          reasons.push(`aliada reconhecida pela cúpula (dipl. ${relation})`);
        } else if (relation < 48) {
          prob -= 0.16;
          reasons.push(`sem trânsito político na Holding (dipl. ${relation})`);
        }
      }
      if (voterRes.rank >= Math.max(4, nextCutoff - 2) && voterRes.status !== 'relegated') {
        prob -= 0.24;
        reasons.push(`teme readequação de ${nextRel} rebaixadas em ${state.year + 1}`);
      } else if (groupSchools.length > targetCap) {
        // Grupo já inchado por virada anterior sofre forte resistência contra nova virada consecutiva
        prob -= 0.22;
        reasons.push(`grupo já está inchado (${groupSchools.length}/${targetCap})`);
      }
    }

    // Se for denúncia contra uma escola aliada do votante
    if (targetAppeal.type === 'impugnar_rival' && targetAppeal.targetSchoolId) {
      const relWithTarget = getSchoolRelation(state.schools, voter.id, targetAppeal.targetSchoolId);
      if (relWithTarget >= 68) {
        prob -= 0.28;
        reasons.push(`solidariedade à aliada ${targetAppeal.targetSchoolName}`);
      } else if (relWithTarget <= 30) {
        prob += 0.18;
        reasons.push(`rivalidade com ${targetAppeal.targetSchoolName}`);
      }
    }

    const clamped = Math.max(0.04, Math.min(0.95, prob));
    const roll = Math.random();

    let vote: 'for' | 'against' | 'abstain';
    if (roll < clamped) {
      vote = 'for';
      votesFor += 1;
    } else if (roll < clamped + 0.08 && relation >= 44 && relation <= 58) {
      vote = 'abstain';
      abstentions += 1;
    } else {
      vote = 'against';
      votesAgainst += 1;
    }

    const uniqueSpeech = generateUniquePlenarySpeech(
      {
        scenario:
          targetAppeal.type === 'virada_de_mesa'
            ? vote === 'for'
              ? 'virada_for'
              : 'virada_against'
            : vote === 'for'
              ? 'appeal_for'
              : 'appeal_against',
        school: voter,
        division: div,
        year: state.year,
        proposerName: appellant.shortName,
        vote,
        relation,
        salt: `appeal_${targetAppeal.id}_${voter.id}_${vote}`,
      },
      appealSpeechSession
    );
    appealSpeechHashes.push(uniqueSpeech.hash);
    const contextHint = reasons.length > 0 ? ` (${reasons.slice(0, 2).join(' · ')})` : '';

    ballots.push({
      schoolId: voter.id,
      schoolName: voter.shortName,
      presidentName: getSchoolPresidentName(voter),
      relation,
      vote,
      reason: `${uniqueSpeech.text}${contextHint}`,
    });
  }

  const required = isHoldingExclusiveVirada
    ? Math.floor(groupSchools.length / 2) + 1
    : targetAppeal.type === 'virada_de_mesa'
      ? targetAppeal.requiredVotes
      : Math.floor((votesFor + votesAgainst) / 2) + 1;

  const approved =
    targetAppeal.type === 'revisao_nota'
      ? false
      : isHoldingExclusiveVirada
        ? votesFor >= required && votesFor > votesAgainst
        : targetAppeal.type === 'virada_de_mesa'
          ? votesFor >= targetAppeal.requiredVotes
          : votesFor > votesAgainst;

  // Atualiza diplomacia bilateral baseada no voto do jogador e em denúncias
  let nextSchools = { ...state.schools };
  if (
    canPlayerVote &&
    state.playerSchoolId &&
    state.playerSchoolId !== appellant.id &&
    playerVote
  ) {
    if (playerVote === 'for') {
      nextSchools = adjustSchoolRelation(nextSchools, state.playerSchoolId, appellant.id, 12);
    } else if (playerVote === 'against') {
      nextSchools = adjustSchoolRelation(nextSchools, state.playerSchoolId, appellant.id, -10);
    }
  }
  if (targetAppeal.type === 'impugnar_rival' && targetAppeal.targetSchoolId) {
    nextSchools = adjustSchoolRelation(
      nextSchools,
      appellant.id,
      targetAppeal.targetSchoolId,
      approved ? -24 : -14
    );
  }

  // Pequeno ajuste de moral da escola recorrente
  const curApp = nextSchools[appellant.id];
  nextSchools[appellant.id] = {
    ...curApp,
    politicalInfluence: Math.max(
      15,
      Math.min(100, getSchoolInfluence(curApp) + (approved ? 2 : -2))
    ),
  };

  let nextDivisions = state.divisions;
  let nextResultsMap = state.currentResults;
  let nextHistory = state.history;
  let outcomeSummary = isHoldingExclusiveVirada
    ? `Holding Secreta rejeitou a virada de mesa (${votesFor}×${votesAgainst} entre os ${groupSchools.length} conselheiros · moral com a Holding: ${holdingEval.holdingMoralScore}/100). Rebaixamento mantido.`
    : `Recurso rejeitado em plenária (${votesFor}×${votesAgainst}${abstentions > 0 ? `, ${abstentions} abst.` : ''}). Classificação mantida.`;

  if (approved) {
    let workingResults: SchoolParadeResult[] = structuredClone(results);
    const isTopTier = div.tier === 1;

    if (targetAppeal.type === 'virada_de_mesa') {
      const prevCount =
        div.regulation.relegationCount > 0
          ? div.regulation.relegationCount
          : INITIAL_DIVISIONS[div.id].regulation.relegationCount;
      const baseRel =
        div.regulation.baseRelegationCount ??
        (div.regulation.relegationCount > 0
          ? Math.max(1, div.regulation.relegationCount - (div.regulation.compensatoryRelegationAdded ?? 0))
          : INITIAL_DIVISIONS[div.id].regulation.relegationCount);

      const updatedDiv = {
        ...div,
        regulation: {
          ...div.regulation,
          baseRelegationCount: baseRel,
          previousRelegationCount: prevCount,
          relegationCount: 0,
          viradaDeMesaActive: true,
          viradaDeMesaSourceYear: state.year,
        },
      };
      nextDivisions = { ...state.divisions, [div.id]: updatedDiv };
      workingResults = workingResults.map((r) =>
        r.status === 'relegated' ? { ...r, status: 'safe' as const } : r
      );
      const cityOrder = getDivisionOrderForCity(div.city);
      const lowerIdx = cityOrder.indexOf(div.id) + 1;
      const lowerDiv = lowerIdx > 0 && lowerIdx < cityOrder.length ? state.divisions[cityOrder[lowerIdx]] : null;
      const incoming = lowerDiv?.regulation.promotionCount ?? baseRel;
      const nextCount = results.length + incoming;
      const targetCap = div.regulation.targetSchoolCount || results.length;
      const nextRel = Math.max(baseRel, nextCount + incoming - targetCap);
      const nextCut = Math.max(3, nextCount - nextRel + 1);
      outcomeSummary = `Aprovado (${votesFor}×${votesAgainst})! Virada de mesa cancela o descenso em ${state.year}. Em ${state.year + 1}, com ${nextCount}/${targetCap} escolas, cairão automaticamente ${nextRel} agremiações (${nextCut}º ao ${nextCount}º) para retornar ao limite de ${targetCap}.`;
    } else if (targetAppeal.type === 'anular_penalidade') {
      const targetRow = workingResults.find((r) => r.schoolId === appellant.id);
      if (targetRow) {
        const restored = Math.abs(targetRow.totalPenaltyTenths);
        targetRow.totalPenaltyTenths = 0;
        targetRow.finalTotalTenths = targetRow.totalValidTenths;
        targetRow.incidents.push({
          id: `inc_app_${Date.now()}`,
          schoolId: appellant.id,
          type: 'bonus',
          title: 'Recurso deferido na liga',
          description: `Plenária anulou penalidade anterior (+${formatTenths(restored)} pts devolvidos).`,
          penaltyTenths: 0,
        });
        const holdingProtected = new Set<string>([
          ...getDivisionHoldingMemberIds(state, div.id),
          ...getAltaCupulaProtectedSchoolIds(state, div.id),
        ]);
        workingResults = rankDivisionResults(
          workingResults,
          div.regulation,
          div.city,
          isTopTier,
          holdingProtected
        );
        const newRank = workingResults.find((r) => r.schoolId === appellant.id)?.rank ?? targetRow.rank;
        outcomeSummary = `Aprovado (${votesFor}×${votesAgainst})! Penalidade anulada (+${formatTenths(restored)} pts). ${appellant.shortName} fica em ${newRank}º lugar.`;
      }
    } else if (targetAppeal.type === 'revisao_nota') {
      // Regra vigente: impugnação de notas de jurados foi extinta das plenárias (nunca altera nota!)
      outcomeSummary =
        'Arquivado pelo regulamento: notas dos jurados não podem ser impugnadas em plenária (manifestação permitida apenas pela imprensa).';
    } else if (targetAppeal.type === 'erro_tecnico_pista') {
      const targetRow = workingResults.find((r) => r.schoolId === appellant.id);
      if (targetRow) {
        targetRow.totalValidTenths += 2;
        targetRow.finalTotalTenths = targetRow.totalValidTenths + targetRow.totalPenaltyTenths;
        targetRow.incidents.push({
          id: `inc_pista_${Date.now()}`,
          schoolId: appellant.id,
          type: 'bonus',
          title: 'Compensação por falha técnica',
          description: 'Plenária concedeu +0,2 pt por falha externa na passarela.',
          penaltyTenths: 0,
        });
        const holdingProtected = new Set<string>([
          ...getDivisionHoldingMemberIds(state, div.id),
          ...getAltaCupulaProtectedSchoolIds(state, div.id),
        ]);
        workingResults = rankDivisionResults(
          workingResults,
          div.regulation,
          div.city,
          isTopTier,
          holdingProtected
        );
        const newRank = workingResults.find((r) => r.schoolId === appellant.id)?.rank ?? targetRow.rank;
        outcomeSummary = `Aprovado (${votesFor}×${votesAgainst})! +0,2 pt compensatórios concedidos. ${appellant.shortName} agora é ${newRank}ª colocada.`;
      }
    } else if (targetAppeal.type === 'impugnar_rival' && targetAppeal.targetSchoolId) {
      const rivalRow = workingResults.find((r) => r.schoolId === targetAppeal.targetSchoolId);
      if (rivalRow) {
        rivalRow.totalPenaltyTenths -= 2;
        rivalRow.finalTotalTenths = rivalRow.totalValidTenths + rivalRow.totalPenaltyTenths;
        rivalRow.incidents.push({
          id: `inc_den_${Date.now()}`,
          schoolId: rivalRow.schoolId,
          type: 'penalty',
          title: 'Punição em plenária da liga',
          description: `Denúncia da ${appellant.shortName} aprovada (-0,2 pt).`,
          penaltyTenths: -2,
        });
        const holdingProtected = new Set<string>([
          ...getDivisionHoldingMemberIds(state, div.id),
          ...getAltaCupulaProtectedSchoolIds(state, div.id),
        ]);
        workingResults = rankDivisionResults(
          workingResults,
          div.regulation,
          div.city,
          isTopTier,
          holdingProtected
        );
        const rivalNewRank = workingResults.find((r) => r.schoolId === rivalRow.schoolId)?.rank ?? rivalRow.rank;
        outcomeSummary = `Aprovado (${votesFor}×${votesAgainst})! ${targetAppeal.targetSchoolName} punida em -0,2 pt (cai para ${rivalNewRank}º lugar).`;
      }
    }

    // Atualiza lastRank das escolas impactadas
    for (const r of workingResults) {
      if (nextSchools[r.schoolId]) {
        nextSchools[r.schoolId] = { ...nextSchools[r.schoolId], lastRank: r.rank };
      }
    }

    nextResultsMap = { ...state.currentResults, [div.id]: workingResults };
    nextHistory = syncHistoryWithResults(
      { ...state, divisions: nextDivisions },
      div.id,
      workingResults,
      nextSchools
    );
  }

  let finalApproved = targetAppeal.type === 'revisao_nota' ? false : approved;
  let postAppealState: GameState = {
    ...state,
    divisions: nextDivisions,
    schools: nextSchools,
    currentResults: nextResultsMap,
    history: nextHistory,
  };
  const updatedDivResults = nextResultsMap[div.id];
  if (approved && targetAppeal.type !== 'revisao_nota' && updatedDivResults) {
    postAppealState = syncCarnavalescosHistoryForDivision(
      postAppealState,
      div.id,
      updatedDivResults
    );
  }

  // Se foi aprovado um recurso de virada de mesa, avalia intervenção real do Ministério Público!
  if (approved && targetAppeal.type === 'virada_de_mesa') {
    const savedNames = results
      .filter((r) => r.status === 'relegated')
      .map((r) => state.schools[r.schoolId]?.shortName ?? r.schoolId);
    const mpOutcome = evaluateAndApplyProsecutorIntervention(postAppealState, div.id, {
      sourceType: 'virada_appeal',
      savedSchoolNames: savedNames.length > 0 ? savedNames : [appellant.shortName],
    });
    postAppealState = ensureDivisionFundsState(mpOutcome.nextState);
    if (mpOutcome.intervened && mpOutcome.record) {
      const mpRec = mpOutcome.record;
      const deficitTag =
        mpRec.fundBalanceAfter < 0
          ? ` Caixa da liga ficou NEGATIVO (${formatCurrency(mpRec.fundBalanceAfter)}) — contribuição das escolas elevada em +${PROSECUTOR_DEFICIT_SURCHARGE_PCT}%.`
          : '';
      if (mpRec.annulledDecision) {
        finalApproved = false;
        const restoredResults = postAppealState.currentResults[div.id] ?? results;
        postAppealState = syncCarnavalescosHistoryForDivision(
          {
            ...postAppealState,
            history: syncHistoryWithResults(
              postAppealState,
              div.id,
              restoredResults,
              postAppealState.schools
            ),
          },
          div.id,
          restoredResults
        );
        outcomeSummary = `ANULADO PELO MINISTÉRIO PÚBLICO! A plenária aprovou (${votesFor}×${votesAgainst}), mas o MP interveio por excesso de viradas, anulou a decisão, restabeleceu o rebaixamento e aplicou multa de ${mpRec.finePct}% (${formatCurrency(mpRec.fineAmount)}) na caixinha.${deficitTag}`;
      } else {
        outcomeSummary = `${outcomeSummary} ATENÇÃO: O Ministério Público multou a caixinha em ${mpRec.finePct}% (${formatCurrency(mpRec.fineAmount)}) e impôs TAC até ${state.year + 3}.${deficitTag}`;
      }
    }
  }

  const resolvedAppeal: LeagueAppeal = {
    ...targetAppeal,
    status: finalApproved ? 'approved' : 'rejected',
    requiredVotes: required,
    votesFor,
    votesAgainst,
    abstentions,
    ballots,
    outcomeSummary,
  };

  const leagueAcronym = postAppealState.leagues[div.leagueId].acronym;
  return {
    nextState: {
      ...postAppealState,
      usedPlenarySpeechHashes: [
        ...appealSpeechHashes,
        ...(postAppealState.usedPlenarySpeechHashes ?? []),
      ].slice(0, 600),
      appeals: pruneLeagueAppeals(
        appeals.map((a) => (a.id === appealId ? resolvedAppeal : a)),
        state.year,
        state.week,
        state.phase
      ),
      news: [
        {
          id: `news_app_res_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: finalApproved
            ? `Plenária ${leagueAcronym}: recurso da ${appellant.shortName} é APROVADO (${votesFor}×${votesAgainst})!`
            : approved && !finalApproved
              ? `MP anula recurso de virada de mesa da ${appellant.shortName} na ${leagueAcronym}!`
              : `Plenária ${leagueAcronym}: recurso da ${appellant.shortName} é rejeitado (${votesFor}×${votesAgainst})`,
          detail: outcomeSummary,
        },
        ...postAppealState.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
    appeal: resolvedAppeal,
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_QUESITOS,
  AltaCupulaDivisionConfig,
  AltaCupulaModConfig,
  Division,
  DivisionId,
  GameState,
  JudgeArchetype,
  QuesitoId,
  SchoolParadeResult,
} from '../types/carnaval';
import { applyDiscardRule, rankDivisionResults } from './scoring';

export function createDefaultAltaCupulaMod(): AltaCupulaModConfig {
  return {
    enabled: false,
    divisions: {},
  };
}

export function createDefaultAltaCupulaDivisionConfig(
  currentYear: number,
  defaultMaxShield = 4
): AltaCupulaDivisionConfig {
  return {
    relegationShield: {
      enabled: false,
      maxSchools: Math.max(1, defaultMaxShield),
      schoolIds: [],
      startYear: currentYear,
      durationYears: 5,
    },
    topSixRotation: {
      enabled: false,
      schoolIds: [],
      startYear: currentYear,
      durationYears: 5,
    },
    championDayRule: {
      enabled: false,
      championDay: 2,
      startYear: currentYear,
      durationYears: 5,
    },
  };
}

export function getAltaCupulaDivisionConfig(
  mod: AltaCupulaModConfig | undefined,
  divisionId: DivisionId,
  currentYear: number,
  defaultMaxShield = 4
): AltaCupulaDivisionConfig {
  const existing = mod?.divisions?.[divisionId];
  if (!existing) {
    return createDefaultAltaCupulaDivisionConfig(currentYear, defaultMaxShield);
  }
  return {
    relegationShield: {
      enabled: Boolean(existing.relegationShield?.enabled),
      maxSchools: Math.max(1, Math.round(existing.relegationShield?.maxSchools || defaultMaxShield)),
      schoolIds: Array.isArray(existing.relegationShield?.schoolIds)
        ? existing.relegationShield.schoolIds
        : [],
      startYear: existing.relegationShield?.startYear ?? currentYear,
      durationYears: Math.max(1, Math.round(existing.relegationShield?.durationYears || 1)),
      infinite: Boolean(existing.relegationShield?.infinite),
    },
    topSixRotation: {
      enabled: Boolean(existing.topSixRotation?.enabled),
      schoolIds: Array.isArray(existing.topSixRotation?.schoolIds)
        ? existing.topSixRotation.schoolIds.slice(0, 6)
        : [],
      startYear: existing.topSixRotation?.startYear ?? currentYear,
      durationYears: Math.max(1, Math.round(existing.topSixRotation?.durationYears || 1)),
      infinite: Boolean(existing.topSixRotation?.infinite),
    },
    championDayRule: {
      enabled: Boolean(existing.championDayRule?.enabled),
      championDay: Math.max(1, Math.round(existing.championDayRule?.championDay || 1)),
      startYear: existing.championDayRule?.startYear ?? currentYear,
      durationYears: Math.max(1, Math.round(existing.championDayRule?.durationYears || 1)),
      infinite: Boolean(existing.championDayRule?.infinite),
    },
  };
}

export function isAltaCupulaRuleActive(
  rule: { enabled: boolean; startYear: number; durationYears: number; infinite?: boolean } | undefined,
  year: number
): boolean {
  if (!rule || !rule.enabled) return false;
  if (rule.infinite) return year >= rule.startYear;
  const dur = Math.max(0, Math.round(rule.durationYears));
  if (dur <= 0) return false;
  return year >= rule.startYear && year < rule.startYear + dur;
}

export function getAltaCupulaRuleEndYear(rule: {
  startYear: number;
  durationYears: number;
  infinite?: boolean;
}): number | null {
  if (rule.infinite) return null;
  return rule.startYear + Math.max(1, Math.round(rule.durationYears)) - 1;
}

export function getAltaCupulaRemainingYears(
  rule: { enabled: boolean; startYear: number; durationYears: number; infinite?: boolean },
  currentYear: number
): number | null {
  if (!rule.enabled) return 0;
  if (rule.infinite) return null;
  const dur = Math.max(0, Math.round(rule.durationYears));
  if (currentYear < rule.startYear) return dur;
  return Math.max(0, rule.startYear + dur - currentYear);
}

export function getEffectiveDivisionRelegationCount(
  division: Division,
  totalSchools: number
): number {
  const reg = division.regulation;
  const relegationCancelled = Boolean(
    reg.viradaDeMesaActive || reg.expansionRelegationCancelled
  );
  if (relegationCancelled) return 0;
  const relCount = Math.min(reg.relegationCount, Math.max(0, totalSchools - 1));
  if (relCount <= 0) return 0;
  const useCutoffRank =
    typeof reg.relegationCutoffRank === 'number' &&
    totalSchools > reg.targetSchoolCount;
  return useCutoffRank
    ? Math.max(relCount, totalSchools - reg.relegationCutoffRank! + 1)
    : relCount;
}

/**
 * Calcula a quantidade máxima segura de escolas protegidas contra rebaixamento em uma divisão
 * (sempre deixando vagas suficientes para preencher a zona de rebaixamento quando ela existir).
 */
export function getMaxSafeShieldCount(division: Division, divSchoolCount: number): number {
  const relCount = getEffectiveDivisionRelegationCount(division, divSchoolCount);
  if (divSchoolCount <= 1) return 1;
  if (relCount <= 0) return divSchoolCount;
  return Math.max(1, divSchoolCount - relCount);
}

/**
 * Retorna os IDs das escolas com blindagem ativa contra rebaixamento pelo mod Alta Cúpula
 * em uma divisão no ano atual (para integrar ao rankDivisionResults em qualquer etapa).
 */
export function getAltaCupulaProtectedSchoolIds(
  state: GameState | undefined,
  divisionId: DivisionId
): Set<string> {
  const out = new Set<string>();
  const mod = state?.altaCupulaMod;
  if (!state || !mod?.enabled) return out;
  const cfg = mod.divisions?.[divisionId];
  if (!cfg || !isAltaCupulaRuleActive(cfg.relegationShield, state.year)) return out;

  const division = state.divisions[divisionId];
  if (!division) return out;
  const divSchoolIds = new Set(
    Object.values(state.schools)
      .filter((s) => s.divisionId === divisionId)
      .map((s) => s.id)
  );
  const maxSafe = getMaxSafeShieldCount(division, divSchoolIds.size);
  const limit = Math.min(Math.max(1, cfg.relegationShield.maxSchools), maxSafe);

  for (const sId of cfg.relegationShield.schoolIds) {
    if (out.size >= limit) break;
    if (divSchoolIds.has(sId)) out.add(sId);
  }
  return out;
}

/**
 * Conta quantas regras individuais estão configuradas (independentemente de a chave mestra estar ligada).
 * Quando `year` é informado, conta apenas regras vigentes naquela temporada.
 */
export function countConfiguredAltaCupulaRules(
  mod: AltaCupulaModConfig | undefined,
  year?: number
): number {
  if (!mod) return 0;
  let count = 0;
  for (const cfg of Object.values(mod.divisions ?? {})) {
    if (!cfg) continue;
    const shieldValid =
      year !== undefined
        ? isAltaCupulaRuleActive(cfg.relegationShield, year)
        : Boolean(cfg.relegationShield?.enabled);
    if (shieldValid && cfg.relegationShield.schoolIds.length > 0) {
      count++;
    }
    const topSixValid =
      year !== undefined
        ? isAltaCupulaRuleActive(cfg.topSixRotation, year)
        : Boolean(cfg.topSixRotation?.enabled);
    if (topSixValid && cfg.topSixRotation.schoolIds.length > 0) {
      count++;
    }
    const champValid =
      year !== undefined
        ? isAltaCupulaRuleActive(cfg.championDayRule, year)
        : Boolean(cfg.championDayRule?.enabled);
    if (champValid) {
      count++;
    }
  }
  return count;
}

/**
 * Conta quantas regras individuais estão efetivamente ativas no ano atual em todo o mod Alta Cúpula.
 */
export function countActiveAltaCupulaRules(
  mod: AltaCupulaModConfig | undefined,
  year: number
): number {
  if (!mod?.enabled) return 0;
  return countConfiguredAltaCupulaRules(mod, year);
}

/**
 * Remove automaticamente IDs de escolas que mudaram de divisão (acesso/rebaixamento)
 * das regras de cada divisão no Mod Alta Cúpula, evitando regras fantasmas ou contadores inflados.
 */
export function sanitizeAltaCupulaMod(state: GameState): GameState {
  const mod = state.altaCupulaMod;
  if (!mod || !mod.divisions) return state;

  let changed = false;
  const nextDivisions: AltaCupulaModConfig['divisions'] = { ...mod.divisions };

  for (const divId of Object.keys(mod.divisions) as DivisionId[]) {
    const cfg = mod.divisions[divId];
    const div = state.divisions[divId];
    if (!cfg || !div) continue;

    const validIds = new Set(
      Object.values(state.schools)
        .filter((s) => s.divisionId === divId)
        .map((s) => s.id)
    );
    const maxSafe = getMaxSafeShieldCount(div, validIds.size);
    const cleanShieldIds = Array.from(new Set(cfg.relegationShield.schoolIds)).filter((id) =>
      validIds.has(id)
    );
    const cleanTopSixIds = Array.from(new Set(cfg.topSixRotation.schoolIds))
      .filter((id) => validIds.has(id))
      .slice(0, 6);
    const clampedChampDay = Math.max(
      1,
      Math.min(Math.max(1, div.regulation.paradeNights), Math.round(cfg.championDayRule.championDay || 1))
    );
    const clampedMaxShield = Math.max(1, Math.min(Math.max(1, validIds.size), Math.round(cfg.relegationShield.maxSchools || 4)));

    if (
      cleanShieldIds.length !== cfg.relegationShield.schoolIds.length ||
      cleanTopSixIds.length !== cfg.topSixRotation.schoolIds.length ||
      clampedChampDay !== cfg.championDayRule.championDay ||
      clampedMaxShield !== cfg.relegationShield.maxSchools ||
      (cfg.relegationShield.enabled && cleanShieldIds.length > maxSafe)
    ) {
      changed = true;
      nextDivisions[divId] = {
        ...cfg,
        relegationShield: {
          ...cfg.relegationShield,
          maxSchools: clampedMaxShield,
          schoolIds: cleanShieldIds.slice(0, Math.max(1, maxSafe)),
        },
        topSixRotation: {
          ...cfg.topSixRotation,
          schoolIds: cleanTopSixIds,
        },
        championDayRule: {
          ...cfg.championDayRule,
          championDay: clampedChampDay,
        },
      };
    }
  }

  if (!changed) return state;
  return {
    ...state,
    altaCupulaMod: {
      ...mod,
      divisions: nextDivisions,
    },
  };
}

export interface AltaCupulaSurvivalPressureReport {
  divisionId: DivisionId;
  active: boolean;
  mobilized: boolean;
  groupCount: number;
  targetSchoolCount: number;
  maxAllowedTarget: number;
  canExpand: boolean;
  effectiveRelegationCount: number;
  shieldProtectedCount: number;
  effectiveProtectedCount: number;
  protectedIds: string[];
  unprotectedIds: string[];
  unprotectedCount: number;
  baseRelegationOddsPct: number;
  compressedRelegationOddsPct: number;
  compressionFactor: number;
  /** Pressão política de sobrevivência das escolas desprotegidas (0..100) */
  pressureScore: number;
  /** Novo tamanho de grupo defendido pelo Bloco de Sobrevivência */
  recommendedTarget: number;
  /** Aumento desejado em relação ao tamanho atual do regulamento */
  desiredExpansionDelta: number;
  /** Estratégia alternativa caso o grupo já esteja no teto de escolas */
  prefersRelegationCut: boolean;
  severity: 'none' | 'alert' | 'high' | 'critical';
  summary: string;
}

/**
 * Avalia em tempo real a compressão de risco de rebaixamento provocada pelas escolas protegidas
 * do Mod Alta Cúpula sobre as escolas desprotegidas controladas pela IA.
 *
 * Quanto mais escolas são protegidas no grupo fechado, menos vagas "vulneráveis" restam para
 * absorver a zona de descenso — fazendo o risco real de queda das desprotegidas disparar.
 * As escolas IA detectam essa matemática e articulam um Bloco de Sobrevivência na plenária
 * para expandir o número de escolas no grupo (diluindo o risco e travando o rebaixamento).
 */
export function evaluateAltaCupulaSurvivalPressure(
  state: GameState,
  divisionId: DivisionId,
  maxAllowedTarget?: number
): AltaCupulaSurvivalPressureReport {
  const div = state.divisions[divisionId];
  const divSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  const groupCount = divSchools.length;
  const targetSchoolCount = div?.regulation.targetSchoolCount ?? groupCount;
  const defaultMax =
    div?.tier === 1
      ? Math.max(16, targetSchoolCount)
      : div?.tier === 2
        ? Math.max(18, targetSchoolCount)
        : Math.max(18, targetSchoolCount);
  const resolvedMax = Math.max(targetSchoolCount, maxAllowedTarget ?? defaultMax);

  const empty: AltaCupulaSurvivalPressureReport = {
    divisionId,
    active: false,
    mobilized: false,
    groupCount,
    targetSchoolCount,
    maxAllowedTarget: resolvedMax,
    canExpand: targetSchoolCount < resolvedMax,
    effectiveRelegationCount: 0,
    shieldProtectedCount: 0,
    effectiveProtectedCount: 0,
    protectedIds: [],
    unprotectedIds: divSchools.map((s) => s.id),
    unprotectedCount: groupCount,
    baseRelegationOddsPct: 0,
    compressedRelegationOddsPct: 0,
    compressionFactor: 1,
    pressureScore: 0,
    recommendedTarget: targetSchoolCount,
    desiredExpansionDelta: 0,
    prefersRelegationCut: false,
    severity: 'none',
    summary: 'Sem compressão de rebaixamento por blindagens do Mod Alta Cúpula.',
  };

  if (!div || !state.altaCupulaMod?.enabled || groupCount < 4) {
    return empty;
  }

  const cfg = state.altaCupulaMod.divisions?.[divisionId];
  if (!cfg) return empty;

  const shieldIds = getAltaCupulaProtectedSchoolIds(state, divisionId);
  const effectiveProtectedSet = new Set<string>(shieldIds);
  if (isAltaCupulaRuleActive(cfg.topSixRotation, state.year)) {
    const validIds = new Set(divSchools.map((s) => s.id));
    for (const id of cfg.topSixRotation.schoolIds) {
      if (validIds.has(id)) effectiveProtectedSet.add(id);
    }
  }

  const shieldProtectedCount = shieldIds.size;
  const effectiveProtectedCount = effectiveProtectedSet.size;
  if (shieldProtectedCount === 0 && effectiveProtectedCount === 0) {
    return empty;
  }

  const reg = div.regulation;
  const effectiveRelRaw = getEffectiveDivisionRelegationCount(div, groupCount);
  const effectiveRelegationCount =
    effectiveRelRaw > 0
      ? effectiveRelRaw
      : Math.max(0, reg.baseRelegationCount ?? reg.previousRelegationCount ?? 0);

  if (effectiveRelegationCount <= 0) {
    return {
      ...empty,
      active: true,
      shieldProtectedCount,
      effectiveProtectedCount,
      protectedIds: Array.from(effectiveProtectedSet),
      unprotectedIds: divSchools.filter((s) => !effectiveProtectedSet.has(s.id)).map((s) => s.id),
      unprotectedCount: Math.max(0, groupCount - effectiveProtectedCount),
    };
  }

  const protectedIds = Array.from(effectiveProtectedSet);
  const unprotectedIds = divSchools
    .filter((s) => !effectiveProtectedSet.has(s.id))
    .map((s) => s.id);
  const unprotectedCount = unprotectedIds.length;

  const baseRelegationOddsPct = Number(((effectiveRelegationCount / Math.max(1, groupCount)) * 100).toFixed(1));
  const compressedRelegationOddsPct = Number(
    ((effectiveRelegationCount / Math.max(1, unprotectedCount)) * 100).toFixed(1)
  );
  const compressionFactor = Number(
    (compressedRelegationOddsPct / Math.max(0.1, baseRelegationOddsPct)).toFixed(2)
  );

  // Fórmula de pressão política de sobrevivência (0..100):
  // reage fortemente quando o número de protegidas aumenta e esmaga o colchão das desprotegidas
  const protectedShare = effectiveProtectedCount / Math.max(1, groupCount);
  const shieldShare = shieldProtectedCount / Math.max(1, groupCount);
  const squeezeMargin = Math.max(0, (compressionFactor - 1) * 62);
  const shareStress = protectedShare * 52 + shieldShare * 28;
  const dangerZoneBonus =
    unprotectedCount <= effectiveRelegationCount + 2
      ? 26
      : unprotectedCount <= effectiveRelegationCount + 4
        ? 14
        : 0;
  const pressureScore = Math.max(
    0,
    Math.min(100, Math.round(squeezeMargin + shareStress * 0.55 + dangerZoneBonus))
  );

  const canExpand = targetSchoolCount < resolvedMax;
  const mobilized =
    (shieldProtectedCount >= 2 && (compressionFactor >= 1.2 || pressureScore >= 36)) ||
    (effectiveProtectedCount >= 4 && compressionFactor >= 1.35);

  const desiredStep =
    !mobilized || !canExpand
      ? 0
      : pressureScore >= 72 || shieldProtectedCount >= 6
        ? 2
        : 1;
  const recommendedTarget = canExpand
    ? Math.min(resolvedMax, Math.max(targetSchoolCount, groupCount) + desiredStep)
    : targetSchoolCount;
  const desiredExpansionDelta = Math.max(0, recommendedTarget - targetSchoolCount);
  const prefersRelegationCut = mobilized && !canExpand && effectiveRelegationCount > 1;

  const severity: AltaCupulaSurvivalPressureReport['severity'] =
    !mobilized
      ? 'none'
      : pressureScore >= 74
        ? 'critical'
        : pressureScore >= 52
          ? 'high'
          : 'alert';

  const summary = mobilized
    ? canExpand
      ? `Bloco de Sobrevivência ativo (${unprotectedCount} desprotegidas): com ${shieldProtectedCount} escola(s) blindada(s), o risco real de rebaixamento das demais saltou de ${baseRelegationOddsPct}% para ${compressedRelegationOddsPct}% (${compressionFactor}x). As escolas IA articulam expandir o ${div.shortName} para ${recommendedTarget} agremiações na plenária.`
      : `Bloco de Sobrevivência em alerta máximo: com ${shieldProtectedCount} blindada(s) no teto do grupo (${targetSchoolCount}), as desprotegidas pressionam a plenária para aliviar o regulamento de descenso.`
    : `Blindagem moderada (${shieldProtectedCount} protegida(s)): risco das demais escolas em ${compressedRelegationOddsPct}% (${compressionFactor}x).`;

  return {
    divisionId,
    active: true,
    mobilized,
    groupCount,
    targetSchoolCount,
    maxAllowedTarget: resolvedMax,
    canExpand,
    effectiveRelegationCount,
    shieldProtectedCount,
    effectiveProtectedCount,
    protectedIds,
    unprotectedIds,
    unprotectedCount,
    baseRelegationOddsPct,
    compressedRelegationOddsPct,
    compressionFactor,
    pressureScore,
    recommendedTarget,
    desiredExpansionDelta,
    prefersRelegationCut,
    severity,
    summary,
  };
}

function stableHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function recalcResultTotals(res: SchoolParadeResult): void {
  let valid = 0;
  let discarded = 0;
  for (const qId of ALL_QUESITOS) {
    const q = res.quesitos[qId];
    if (!q) continue;
    valid += q.validSum;
    discarded += q.discardedSum;
  }
  res.totalValidTenths = valid;
  res.totalDiscardedTenths = discarded;
  res.finalTotalTenths = valid + res.totalPenaltyTenths;
}

function getValidJudgesPerQuesito(division: Division): number {
  const reg = division.regulation;
  if (reg.discardRule === 'highest_and_lowest') {
    return Math.max(1, reg.judgeCount - 2);
  }
  if (reg.discardRule === 'lowest') {
    return Math.max(1, reg.judgeCount - 1);
  }
  return Math.max(1, reg.judgeCount);
}

function getMaxPossibleTenths(division: Division): number {
  return ALL_QUESITOS.length * getValidJudgesPerQuesito(division) * 100;
}

const ARCHETYPE_LIFT_PRIO: Record<JudgeArchetype, number> = {
  alinhado_bastidores: 0,
  tradicionalista: 1,
  sensivel_arquibancada: 2,
  tecnico_rigoroso: 3,
};

const ARCHETYPE_TRIM_PRIO: Record<JudgeArchetype, number> = {
  tecnico_rigoroso: 0,
  sensivel_arquibancada: 1,
  tradicionalista: 2,
  alinhado_bastidores: 3,
};

function formatLossJustification(judgeIndex: number, valueTenths: number): string | undefined {
  if (valueTenths >= 100) return undefined;
  const loss = ((100 - valueTenths) / 10).toFixed(1).replace('.', ',');
  return `Desconto de ${loss} na cabine ${judgeIndex + 1}: detalhe técnico pontual na leitura do conjunto.`;
}

function clearBlockingPenaltiesIfNeeded(res: SchoolParadeResult, targetTenths: number): void {
  if (res.finalTotalTenths >= targetTenths || res.totalPenaltyTenths >= 0) return;
  let forgiven = 0;
  res.incidents = res.incidents.map((inc) => {
    if (inc.penaltyTenths < 0 && res.finalTotalTenths + forgiven < targetTenths) {
      forgiven += Math.abs(inc.penaltyTenths);
      return {
        ...inc,
        penaltyTenths: 0,
        type: 'issue' as const,
        description: `${inc.description} (Recurso administrativo da Alta Cúpula suspendeu a perda de décimos.)`,
      };
    }
    return inc;
  });
  res.totalPenaltyTenths = res.incidents.reduce((acc, inc) => acc + inc.penaltyTenths, 0);
  recalcResultTotals(res);
}

/**
 * Garante piso mínimo de qualidade individual em TODAS as cabines (incluindo notas descartadas),
 * elevando notas abaixo de `minGradeTenths` (ex.: 98 = 9,8 ou 99 = 9,9) de forma orgânica
 * para a faixa alta e competitiva [minGradeTenths..100], recalculando descartes e totais.
 */
function enforceMinimumJudgeGradeFloor(
  res: SchoolParadeResult,
  minGradeTenths: number,
  division: Division,
  seedPrefix: string,
  tier: 'competitive' | 'elite' | 'champion'
): void {
  const reg = division.regulation;
  const floor = Math.max(90, Math.min(100, Math.round(minGradeTenths)));
  let changed = false;

  for (const qId of ALL_QUESITOS) {
    const q = res.quesitos[qId];
    if (!q) continue;
    let qChanged = false;
    const nextRaw = q.scores.map((sc) => {
      if (sc.value >= floor) {
        return {
          judgeIndex: sc.judgeIndex,
          value: sc.value,
          justification: sc.value >= 100 ? undefined : sc.justification,
          judgeArchetype: sc.judgeArchetype,
        };
      }
      qChanged = true;
      changed = true;
      const roll = stableHash(`${seedPrefix}:${qId}:${sc.judgeIndex}`);
      const archBonus =
        sc.judgeArchetype === 'alinhado_bastidores'
          ? 0.22
          : sc.judgeArchetype === 'tradicionalista'
            ? 0.1
            : sc.judgeArchetype === 'sensivel_arquibancada'
              ? 0.05
              : -0.05;
      const p = Math.max(0, Math.min(1, roll + archBonus));

      let nextVal = floor;
      if (floor >= 99 || tier === 'champion') {
        nextVal = p >= 0.36 ? 100 : 99;
      } else if (tier === 'elite') {
        nextVal = p >= 0.52 ? 100 : p >= 0.18 ? 99 : 98;
      } else {
        // competitive (blindagem contra rebaixamento): notas fortes 9,8 a 10,0
        nextVal = p >= 0.62 ? 100 : p >= 0.24 ? 99 : 98;
      }
      nextVal = Math.max(floor, Math.min(100, nextVal));

      return {
        judgeIndex: sc.judgeIndex,
        value: nextVal,
        justification: formatLossJustification(sc.judgeIndex, nextVal),
        judgeArchetype: sc.judgeArchetype,
      };
    });

    if (qChanged) {
      const recomputed = applyDiscardRule(nextRaw, reg.discardRule);
      res.quesitos[qId] = {
        quesitoId: qId,
        scores: recomputed.scores,
        validSum: recomputed.validSum,
        discardedSum: recomputed.discardedSum,
      };
    }
  }

  if (changed) {
    recalcResultTotals(res);
  }
}

/**
 * Eleva notas individuais nos envelopes até atingir `targetTenths` (mantendo consistência 100% com descarte).
 */
function liftResultToTarget(
  res: SchoolParadeResult,
  targetTenths: number,
  division: Division,
  allowForgivePenalty = true
): void {
  const reg = division.regulation;
  const maxPossible = getMaxPossibleTenths(division);
  const clampedTarget = Math.min(maxPossible, Math.round(targetTenths));
  if (res.finalTotalTenths >= clampedTarget) return;

  if (allowForgivePenalty && res.totalPenaltyTenths < 0) {
    if (maxPossible + res.totalPenaltyTenths < clampedTarget) {
      clearBlockingPenaltiesIfNeeded(res, clampedTarget);
    }
  }

  let guard = 0;
  while (res.finalTotalTenths < clampedTarget && guard < 1500) {
    let bestDirect: { qId: QuesitoId; scoreIdx: number; key: number } | null = null;
    let bestFallback: { qId: QuesitoId; scoreIdx: number; key: number } | null = null;

    for (const qId of ALL_QUESITOS) {
      const q = res.quesitos[qId];
      if (!q) continue;
      for (let i = 0; i < q.scores.length; i++) {
        const sc = q.scores[i];
        if (sc.value >= 100) continue;
        const archPrio = sc.judgeArchetype ? ARCHETYPE_LIFT_PRIO[sc.judgeArchetype] : 2;
        // Prefere elevar primeiro notas mais baixas para manter equilíbrio natural entre quesitos
        const gapBonus = sc.value * 2;
        const key = archPrio * 12 + gapBonus + i;

        const testRaw = q.scores.map((s, idx) => ({
          judgeIndex: s.judgeIndex,
          value: idx === i ? Math.min(100, s.value + 1) : s.value,
          justification: s.justification,
          judgeArchetype: s.judgeArchetype,
        }));
        const testRec = applyDiscardRule(testRaw, reg.discardRule);
        if (testRec.validSum > q.validSum) {
          if (!bestDirect || key < bestDirect.key) {
            bestDirect = { qId, scoreIdx: i, key };
          }
        } else {
          // Em descarte highest_and_lowest, subir uma nota descartada/empatada destrava o próximo décimo
          const fbKey = (sc.discarded ? 300 : 100) + key;
          if (!bestFallback || fbKey < bestFallback.key) {
            bestFallback = { qId, scoreIdx: i, key: fbKey };
          }
        }
      }
    }

    const pick = bestDirect ?? bestFallback;
    if (!pick) {
      if (allowForgivePenalty && res.totalPenaltyTenths < 0) {
        clearBlockingPenaltiesIfNeeded(res, clampedTarget);
        if (res.finalTotalTenths >= clampedTarget) break;
      }
      break;
    }

    const q = res.quesitos[pick.qId];
    const nextRaw = q.scores.map((sc, idx) => {
      if (idx !== pick.scoreIdx) {
        return {
          judgeIndex: sc.judgeIndex,
          value: sc.value,
          justification: sc.value >= 100 ? undefined : sc.justification,
          judgeArchetype: sc.judgeArchetype,
        };
      }
      const nextVal = Math.min(100, sc.value + 1);
      return {
        judgeIndex: sc.judgeIndex,
        value: nextVal,
        justification: formatLossJustification(sc.judgeIndex, nextVal),
        judgeArchetype: sc.judgeArchetype,
      };
    });
    const recomputed = applyDiscardRule(nextRaw, reg.discardRule);
    res.quesitos[pick.qId] = {
      quesitoId: pick.qId,
      scores: recomputed.scores,
      validSum: recomputed.validSum,
      discardedSum: recomputed.discardedSum,
    };
    recalcResultTotals(res);
    guard++;
  }
}

/**
 * Reduz notas individuais nos envelopes até que `finalTotalTenths <= ceilingTenths`,
 * respeitando `minAllowedGrade` (ex.: 98 para escolas protegidas, 90 para demais).
 */
function trimResultToCeiling(
  res: SchoolParadeResult,
  ceilingTenths: number,
  division: Division,
  minAllowedGrade = 90
): void {
  const reg = division.regulation;
  const targetCeiling = Math.round(ceilingTenths);
  const floorGrade = Math.max(90, Math.min(100, Math.round(minAllowedGrade)));
  if (res.finalTotalTenths <= targetCeiling) return;

  let guard = 0;
  while (res.finalTotalTenths > targetCeiling && guard < 1500) {
    let bestDirect: { qId: QuesitoId; scoreIdx: number; key: number } | null = null;
    let bestFallback: { qId: QuesitoId; scoreIdx: number; key: number } | null = null;

    for (const qId of ALL_QUESITOS) {
      const q = res.quesitos[qId];
      if (!q) continue;
      for (let i = 0; i < q.scores.length; i++) {
        const sc = q.scores[i];
        if (sc.value <= floorGrade) continue;
        const archPrio = sc.judgeArchetype ? ARCHETYPE_TRIM_PRIO[sc.judgeArchetype] : 1;
        // Prefere tirar de notas maiores (10.0, 9.9, 9.8) para distribuir cortes de forma realista
        const lowPenalty = (100 - sc.value) * 6;
        const key = lowPenalty + archPrio * 10 + i;

        const testRaw = q.scores.map((s, idx) => ({
          judgeIndex: s.judgeIndex,
          value: idx === i ? Math.max(floorGrade, s.value - 1) : s.value,
          justification: s.justification,
          judgeArchetype: s.judgeArchetype,
        }));
        const testRec = applyDiscardRule(testRaw, reg.discardRule);
        if (testRec.validSum < q.validSum) {
          if (!bestDirect || key < bestDirect.key) {
            bestDirect = { qId, scoreIdx: i, key };
          }
        } else {
          const fbKey = (sc.discarded ? 300 : 100) + key;
          if (!bestFallback || fbKey < bestFallback.key) {
            bestFallback = { qId, scoreIdx: i, key: fbKey };
          }
        }
      }
    }

    const pick = bestDirect ?? bestFallback;
    if (!pick) break;

    const q = res.quesitos[pick.qId];
    const nextRaw = q.scores.map((sc, idx) => {
      if (idx !== pick.scoreIdx) {
        return {
          judgeIndex: sc.judgeIndex,
          value: sc.value,
          justification: sc.value >= 100 ? undefined : sc.justification,
          judgeArchetype: sc.judgeArchetype,
        };
      }
      const nextVal = Math.max(floorGrade, sc.value - 1);
      return {
        judgeIndex: sc.judgeIndex,
        value: nextVal,
        justification: formatLossJustification(sc.judgeIndex, nextVal),
        judgeArchetype: sc.judgeArchetype,
      };
    });
    const recomputed = applyDiscardRule(nextRaw, reg.discardRule);
    res.quesitos[pick.qId] = {
      quesitoId: pick.qId,
      scores: recomputed.scores,
      validSum: recomputed.validSum,
      discardedSum: recomputed.discardedSum,
    };
    recalcResultTotals(res);
    guard++;
  }
}

/**
 * Aplica as regras ativas do mod "Alta Cúpula" (Grupo Fechado) diretamente nos envelopes
 * de julgamento da divisão, garantindo 100% de consistência entre a abertura ao vivo
 * dos envelopes e a classificação oficial final:
 *  1. Proteção contra Rebaixamento: notas altas e competitivas (9,8–10,0 na parte de cima) + imunidade total ao descenso
 *  2. Revezamento obrigatório no Top 6: ancoragem na faixa de elite + rotação real pelo histórico de 5 temporadas
 *  3. Dia obrigatório de onde sempre sai a Campeã: prioridade absoluta para o 1º lugar (mesmo sem interseção com Top 6)
 */
export function applyAltaCupulaModToDivisionResults(
  results: SchoolParadeResult[],
  division: Division,
  state: GameState | undefined,
  holdingMemberIds: Set<string>
): SchoolParadeResult[] {
  const mod = state?.altaCupulaMod;
  if (!state || !mod?.enabled || results.length === 0) {
    return results;
  }

  const cfg = mod.divisions?.[division.id];
  if (!cfg) return results;

  const year = state.year;
  const reg = division.regulation;
  const validJudgesPerQ = getValidJudgesPerQuesito(division);
  const scaleFactor = validJudgesPerQ / 3;
  const maxPossibleTenths = getMaxPossibleTenths(division);
  const effectiveRelCount = getEffectiveDivisionRelegationCount(division, results.length);

  // 1) Verifica quais regras estão vigentes nesta temporada
  const shieldActive = isAltaCupulaRuleActive(cfg.relegationShield, year);
  const topSixActive = isAltaCupulaRuleActive(cfg.topSixRotation, year);
  const champDayActive = isAltaCupulaRuleActive(cfg.championDayRule, year);

  if (!shieldActive && !topSixActive && !champDayActive) {
    return results;
  }

  // Clona profundamente quesitos e incidentes para operar sem mutar referências externas
  const working: SchoolParadeResult[] = results.map((r) => ({
    ...r,
    incidents: r.incidents.map((inc) => ({ ...inc })),
    quesitos: Object.fromEntries(
      ALL_QUESITOS.map((qId) => {
        const q = r.quesitos[qId];
        return [
          qId,
          {
            ...q,
            scores: q.scores.map((s) => ({ ...s })),
          },
        ];
      })
    ) as SchoolParadeResult['quesitos'],
  }));

  const bySchoolId = new Map<string, SchoolParadeResult>();
  for (const r of working) bySchoolId.set(r.schoolId, r);

  // Escolas com proteção contra rebaixamento (ativa mesmo se a divisão estiver sem descenso no regulamento!)
  const shieldIds = new Set<string>();
  if (shieldActive) {
    const maxSafe = getMaxSafeShieldCount(division, working.length);
    const limit = Math.min(Math.max(1, cfg.relegationShield.maxSchools), maxSafe);
    for (const sId of cfg.relegationShield.schoolIds) {
      if (shieldIds.size >= limit) break;
      if (bySchoolId.has(sId)) shieldIds.add(sId);
    }
  }

  // Escolas do grupo fechado de revezamento no Top 6
  const topSixRawIds: string[] = [];
  if (topSixActive) {
    const maxTop = Math.min(6, working.length);
    for (const sId of cfg.topSixRotation.schoolIds) {
      if (topSixRawIds.length >= maxTop) break;
      if (bySchoolId.has(sId) && !topSixRawIds.includes(sId)) {
        topSixRawIds.push(sId);
      }
    }
  }
  const topSixIds = new Set<string>(topSixRawIds);

  // Dia obrigatório da campeã (adaptado ao número real de noites da divisão)
  const enforcedChampionDay = champDayActive
    ? Math.max(1, Math.min(reg.paradeNights, Math.round(cfg.championDayRule.championDay || 1)))
    : null;

  if (shieldIds.size === 0 && topSixRawIds.length === 0 && enforcedChampionDay === null) {
    return results;
  }

  // Histórico das últimas 5 temporadas da divisão para promover revezamento real no topo
  const divHistory = (state.history ?? [])
    .filter((h) => h.divisionId === division.id)
    .sort((a, b) => b.year - a.year)
    .slice(0, 5);
  const lastYearChampId = divHistory[0]?.championId;
  const lastYearRunnerId = divHistory[0]?.runnerUpId;

  // 2) Determina a ordem de revezamento do Top 6 e a Campeã do Dia Obrigatório (prioridade absoluta para o Dia da Campeã)
  let orderedTopSix: SchoolParadeResult[] = [];
  if (topSixRawIds.length > 0) {
    const stableList = [...topSixRawIds].sort();
    const cycleOffset = Math.max(0, year - cfg.topSixRotation.startYear);
    const champPenaltiesByLag = [-22, -13, -7, -4, -2];

    const scored = topSixRawIds.map((sId) => {
      const res = bySchoolId.get(sId)!;
      const stableIdx = stableList.indexOf(sId);
      const rotatedSlot = (stableIdx + cycleOffset) % stableList.length;
      const rotationWave = (stableList.length - rotatedSlot) * 6.5;

      let recentHistoryPenalty = 0;
      divHistory.forEach((h, lagIdx) => {
        if (h.championId === sId) {
          recentHistoryPenalty += champPenaltiesByLag[lagIdx] ?? -2;
        } else if (lagIdx === 0 && h.runnerUpId === sId) {
          recentHistoryPenalty -= 5;
        } else if (lagIdx === 1 && h.runnerUpId === sId) {
          recentHistoryPenalty -= 2;
        }
      });

      const naturalMerit = (res.finalTotalTenths - (maxPossibleTenths - Math.round(30 * scaleFactor))) * 0.32;
      const seasonNoise = (stableHash(`${division.id}:${year}:${sId}:top6`) - 0.5) * 7;

      return {
        res,
        weight: rotationWave + recentHistoryPenalty + naturalMerit + seasonNoise,
      };
    });
    scored.sort((a, b) => b.weight - a.weight);
    orderedTopSix = scored.map((item) => item.res);
  }

  let forcedDayChampion: SchoolParadeResult | null = null;
  if (enforcedChampionDay !== null) {
    const onDayAll = working.filter((r) => r.paradeNight === enforcedChampionDay);
    if (onDayAll.length > 0) {
      const onDayTopSix = orderedTopSix.filter((r) => r.paradeNight === enforcedChampionDay);
      if (onDayTopSix.length > 0) {
        // Harmonia total: a líder da rotação do Top 6 que desfila no dia escolhido vence
        forcedDayChampion = onDayTopSix[0];
        orderedTopSix = [
          forcedDayChampion,
          ...orderedTopSix.filter((r) => r.schoolId !== forcedDayChampion!.schoolId),
        ];
      } else {
        // Prioridade absoluta ao Dia da Campeã mesmo sem escola do Top 6 naquele dia
        const rankedDay = [...onDayAll].sort((a, b) => {
          const scoreA =
            a.finalTotalTenths -
            (a.schoolId === lastYearChampId ? 4 : a.schoolId === lastYearRunnerId ? 1 : 0) +
            (shieldIds.has(a.schoolId) ? 2 : 0);
          const scoreB =
            b.finalTotalTenths -
            (b.schoolId === lastYearChampId ? 4 : b.schoolId === lastYearRunnerId ? 1 : 0) +
            (shieldIds.has(b.schoolId) ? 2 : 0);
          return scoreB - scoreA;
        });
        forcedDayChampion = rankedDay[0];
        // Se havia 6 escolas no Top 6 e nenhuma desfilou no dia escolhido,
        // a campeã do dia ocupa o 1º lugar e as 5 melhores do Top 6 ficam de 2º a 6º.
        if (orderedTopSix.length >= 6) {
          orderedTopSix = orderedTopSix.slice(0, 5);
        }
      }
    }
  }

  const protectedFromRelegation = new Set<string>([
    ...shieldIds,
    ...orderedTopSix.map((r) => r.schoolId),
  ]);
  if (forcedDayChampion) {
    protectedFromRelegation.add(forcedDayChampion.schoolId);
  }

  const minGradeForSchool = (schoolId: string): number =>
    shieldIds.has(schoolId) || topSixIds.has(schoolId) || forcedDayChampion?.schoolId === schoolId
      ? 98
      : 90;

  // 3) REGRA A — BLINDAGEM CONTRA REBAIXAMENTO (NOTAS ALTAS 9,8–10,0 + PARTE DE CIMA + ANTI-DESCENSO)
  if (shieldIds.size > 0) {
    const unprotected = working.filter((r) => !protectedFromRelegation.has(r.schoolId));
    const unprotectedSortedAsc = [...unprotected].sort((a, b) => a.finalTotalTenths - b.finalTotalTenths);
    const neededInZone = effectiveRelCount > 0 ? Math.min(unprotected.length, effectiveRelCount) : 0;
    const zoneAnchorPool = neededInZone > 0 ? unprotectedSortedAsc.slice(0, neededInZone) : [];
    const maxZoneScore =
      zoneAnchorPool.length > 0
        ? Math.max(...zoneAnchorPool.map((r) => r.finalTotalTenths))
        : 0;

    // Referência da parte superior da tabela (65º percentil das demais escolas)
    const upperHalfRef =
      unprotectedSortedAsc.length > 0
        ? unprotectedSortedAsc[Math.min(unprotectedSortedAsc.length - 1, Math.floor(unprotectedSortedAsc.length * 0.65))]
            .finalTotalTenths
        : maxPossibleTenths - Math.round(16 * scaleFactor);

    // Se Top 6 também estiver ativo em outras escolas, deixa teto confortável abaixo da faixa de elite do Top 6
    const reserveTopBand = orderedTopSix.length > 0 || forcedDayChampion !== null;
    const shieldCeiling = reserveTopBand
      ? maxPossibleTenths - Math.round(8 * scaleFactor)
      : maxPossibleTenths - Math.round(3 * scaleFactor);

    for (const sId of shieldIds) {
      const res = bySchoolId.get(sId);
      if (!res) continue;

      // 1) Remove punições impeditivas de pista
      clearBlockingPenaltiesIfNeeded(res, maxPossibleTenths);

      // 2) Eleva TODAS as cabines individuais abaixo de 9,8 para a faixa competitiva 9,8–10,0
      enforceMinimumJudgeGradeFloor(
        res,
        98,
        division,
        `${division.id}:${year}:${sId}:shieldfloor`,
        'competitive'
      );

      // 3) Posiciona na parte de cima da classificação (competitiva e orgânica)
      const h = stableHash(`${division.id}:${year}:${sId}:shieldband`);
      const competitiveBandFloor =
        maxPossibleTenths - Math.round((13 - h * 5) * scaleFactor); // ~268,7..269,2 em escala 270,0
      const upperHalfTarget = upperHalfRef + 2 + Math.floor(h * 3);
      const antiRelFloor = neededInZone > 0 ? maxZoneScore + 4 : 0;

      const desiredFloor = Math.min(
        shieldCeiling,
        Math.max(competitiveBandFloor, upperHalfTarget, antiRelFloor)
      );

      if (res.finalTotalTenths < desiredFloor) {
        liftResultToTarget(res, desiredFloor, division, true);
      }
    }

    // Garantia explícita: a zona de degola nunca alcança qualquer escola protegida
    if (zoneAnchorPool.length > 0) {
      const minProtectedScore = Math.min(
        ...Array.from(shieldIds).map((id) => bySchoolId.get(id)?.finalTotalTenths ?? maxPossibleTenths)
      );
      for (const zoneRes of zoneAnchorPool) {
        if (zoneRes.finalTotalTenths >= minProtectedScore - 1) {
          trimResultToCeiling(zoneRes, minProtectedScore - 3, division, 90);
        }
      }
    }
  }

  // 4) REGRA B — REVEZAMENTO NO TOP 6 (ANCORAGEM DE ELITE + SUPORTE A GRUPOS PARCIAIS E COMPLETOS)
  if (orderedTopSix.length > 0) {
    const topSixSet = new Set(orderedTopSix.map((r) => r.schoolId));
    const isExternalChampion =
      forcedDayChampion !== null && !topSixSet.has(forcedDayChampion.schoolId);

    // Primeiro garante piso de elite (9,8–10,0) e limpeza de punições em todas as escolas do Top 6
    for (const res of orderedTopSix) {
      clearBlockingPenaltiesIfNeeded(res, maxPossibleTenths);
      enforceMinimumJudgeGradeFloor(
        res,
        98,
        division,
        `${division.id}:${year}:${res.schoolId}:top6floor`,
        'elite'
      );
    }

    const outsiders = working.filter(
      (r) => !topSixSet.has(r.schoolId) && r.schoolId !== forcedDayChampion?.schoolId
    );
    const outsidersSortedDesc = [...outsiders].sort((a, b) => b.finalTotalTenths - a.finalTotalTenths);

    // Quantas vagas livres sobram no Top 6 quando o jogador selecionou menos de 6 escolas
    const controlledTopCount = orderedTopSix.length + (isExternalChampion ? 1 : 0);
    const openTopSixSlots = Math.max(0, 6 - controlledTopCount);

    // Outsiders fora do Top 6 (do 7º lugar para baixo) nunca podem superar nenhum integrante do Top 6
    const mustStayOutsideTopSix = outsidersSortedDesc.slice(openTopSixSlots);
    const allowedTopOutsiders = outsidersSortedDesc.slice(0, openTopSixSlots);

    // Faixa-alvo de elite ancorada no TETO da divisão (nunca derruba notas altas por causa de outsiders fracos!)
    const ceilingTop = isExternalChampion ? maxPossibleTenths - 2 : maxPossibleTenths - 1;
    const eliteStepUnit = Math.max(1, Math.round(scaleFactor));
    const targets: number[] = new Array(orderedTopSix.length).fill(ceilingTop);

    // Constrói pontuações-alvo estritamente decrescentes a partir do líder (#1 do Top 6)
    targets[0] = ceilingTop;
    for (let i = 1; i < orderedTopSix.length; i++) {
      const gap =
        eliteStepUnit +
        Math.floor(stableHash(`${division.id}:${year}:${orderedTopSix[i].schoolId}:gap`) * 2);
      targets[i] = Math.max(
        maxPossibleTenths - Math.round(14 * scaleFactor),
        targets[i - 1] - gap
      );
    }
    // Garante estritamente decrescente mesmo em divisões compactas
    for (let i = 1; i < orderedTopSix.length; i++) {
      if (targets[i] >= targets[i - 1]) {
        targets[i] = targets[i - 1] - 1;
      }
    }

    // Aplica elevação para atingir metas de elite e ajuste cirúrgico preservando piso 9,8
    for (let i = 0; i < orderedTopSix.length; i++) {
      const res = orderedTopSix[i];
      const desired = targets[i];
      if (res.finalTotalTenths < desired) {
        liftResultToTarget(res, desired, division, true);
      } else if (res.finalTotalTenths > desired) {
        trimResultToCeiling(res, desired, division, 98);
      }
    }

    // Garante que o líder do Top 6 esteja acima dos demais do grupo fechado
    for (let i = orderedTopSix.length - 2; i >= 0; i--) {
      const higher = orderedTopSix[i];
      const lower = orderedTopSix[i + 1];
      if (higher.finalTotalTenths <= lower.finalTotalTenths) {
        if (higher.finalTotalTenths < ceilingTop) {
          liftResultToTarget(higher, Math.min(ceilingTop, lower.finalTotalTenths + 1), division, true);
        }
        if (lower.finalTotalTenths >= higher.finalTotalTenths) {
          trimResultToCeiling(lower, higher.finalTotalTenths - 1, division, 98);
        }
      }
    }

    // Garante que outsiders destinados à 7ª posição em diante fiquem abaixo do último integrante do Top 6
    const lowestTopSixScore = Math.min(...orderedTopSix.map((r) => r.finalTotalTenths));
    for (const outRes of mustStayOutsideTopSix) {
      if (outRes.finalTotalTenths >= lowestTopSixScore) {
        const floor = minGradeForSchool(outRes.schoolId);
        trimResultToCeiling(outRes, lowestTopSixScore - 1, division, floor);
      }
    }

    // Se algum outsider "permitido" no Top 6 parcial estiver empatando/passando o líder quando não há external champion,
    // só restringe caso o Dia da Campeã exija, preservando liberdade nos grupos parciais.
    if (enforcedChampionDay === null && orderedTopSix.length >= 6) {
      for (const outRes of allowedTopOutsiders) {
        if (outRes.finalTotalTenths >= lowestTopSixScore) {
          trimResultToCeiling(outRes, lowestTopSixScore - 1, division, minGradeForSchool(outRes.schoolId));
        }
      }
    }
  }

  // 5) REGRA C — DIA OBRIGATÓRIO DA CAMPEÃ (PRIORIDADE ABSOLUTA PARA O 1º LUGAR)
  if (enforcedChampionDay !== null && forcedDayChampion) {
    // Limpa punições e garante notas de campeã autêntica (9,9–10,0) para convergência garantida
    clearBlockingPenaltiesIfNeeded(forcedDayChampion, maxPossibleTenths);
    enforceMinimumJudgeGradeFloor(
      forcedDayChampion,
      99,
      division,
      `${division.id}:${year}:${forcedDayChampion.schoolId}:champfloor`,
      'champion'
    );

    const otherDayResults = working.filter((r) => r.paradeNight !== enforcedChampionDay);
    const sameDayOthers = working.filter(
      (r) => r.paradeNight === enforcedChampionDay && r.schoolId !== forcedDayChampion!.schoolId
    );

    // Abre espaço caso algum rival de outro dia tenha gabaritado o teto absoluto
    for (const rival of otherDayResults) {
      if (rival.finalTotalTenths >= maxPossibleTenths - 1) {
        trimResultToCeiling(rival, maxPossibleTenths - 2, division, minGradeForSchool(rival.schoolId));
      }
    }

    // Se a campeã do dia também foi escolhida pelo Top 6, evita empate no topo com colegas do mesmo dia
    if (topSixIds.has(forcedDayChampion.schoolId)) {
      for (const rival of sameDayOthers) {
        if (rival.finalTotalTenths >= maxPossibleTenths - 1) {
          trimResultToCeiling(rival, maxPossibleTenths - 2, division, minGradeForSchool(rival.schoolId));
        }
      }
    }

    const allRivals = [...otherDayResults, ...sameDayOthers];
    const bestRivalScore =
      allRivals.length > 0 ? Math.max(...allRivals.map((r) => r.finalTotalTenths)) : 0;

    if (forcedDayChampion.finalTotalTenths <= bestRivalScore) {
      const targetChampScore = Math.min(maxPossibleTenths, bestRivalScore + 2);
      liftResultToTarget(forcedDayChampion, targetChampScore, division, true);
    }

    // Nenhum rival de outro dia (nem do mesmo dia se líder do Top 6) pode empatar ou superar a campeã do dia
    for (const rival of allRivals) {
      if (rival.finalTotalTenths >= forcedDayChampion.finalTotalTenths) {
        const mustBeat =
          rival.paradeNight !== enforcedChampionDay || topSixIds.has(forcedDayChampion.schoolId);
        if (mustBeat) {
          trimResultToCeiling(
            rival,
            forcedDayChampion.finalTotalTenths - 1,
            division,
            minGradeForSchool(rival.schoolId)
          );
        }
      }
    }
  }

  // 6) PASSO FINAL DE VERIFICAÇÃO PÓS-CLASSIFICAÇÃO (GARANTE 100% DAS INVARIANTES MESMO EM DESEMPATES)
  const mergedProtected = new Set<string>([...holdingMemberIds, ...shieldIds]);
  const topSixActiveSet = new Set<string>(orderedTopSix.map((r) => r.schoolId));

  let ranked = rankDivisionResults(
    working,
    division.regulation,
    division.city,
    division.tier === 1,
    mergedProtected
  );

  for (let pass = 0; pass < 6; pass++) {
    let adjusted = false;

    // Invariante 1: Dia Obrigatório da Campeã no 1º lugar (prioridade absoluta)
    if (enforcedChampionDay !== null && forcedDayChampion && ranked[0]?.paradeNight !== enforcedChampionDay) {
      const champRef = bySchoolId.get(forcedDayChampion.schoolId)!;
      const intruder = bySchoolId.get(ranked[0].schoolId);
      if (champRef.finalTotalTenths < maxPossibleTenths) {
        liftResultToTarget(champRef, Math.min(maxPossibleTenths, ranked[0].finalTotalTenths + 1), division, true);
        adjusted = true;
      }
      if (intruder && intruder.schoolId !== champRef.schoolId && intruder.finalTotalTenths >= champRef.finalTotalTenths) {
        trimResultToCeiling(intruder, champRef.finalTotalTenths - 1, division, minGradeForSchool(intruder.schoolId));
        adjusted = true;
      }
      // Também apara qualquer outra escola de outro dia empatada/acima
      for (const r of working) {
        if (r.paradeNight !== enforcedChampionDay && r.finalTotalTenths >= champRef.finalTotalTenths) {
          trimResultToCeiling(r, champRef.finalTotalTenths - 1, division, minGradeForSchool(r.schoolId));
          adjusted = true;
        }
      }
    }

    // Invariante 2: Todas as escolas do Top 6 escolhido (até 5 se houver campeã externa do dia) devem terminar em rank <= 6
    if (orderedTopSix.length > 0) {
      const maxTopRank = Math.min(6, working.length);
      const misplacedTopSix = ranked.filter(
        (r) => topSixActiveSet.has(r.schoolId) && r.rank > maxTopRank
      );
      if (misplacedTopSix.length > 0) {
        const outsidersInTopSix = ranked
          .filter(
            (r) =>
              r.rank <= maxTopRank &&
              !topSixActiveSet.has(r.schoolId) &&
              r.schoolId !== forcedDayChampion?.schoolId
          )
          .sort((a, b) => a.finalTotalTenths - b.finalTotalTenths);

        for (const mis of misplacedTopSix) {
          const misRef = bySchoolId.get(mis.schoolId)!;
          const targetOut = outsidersInTopSix.shift();
          const cap =
            enforcedChampionDay !== null && forcedDayChampion && !topSixActiveSet.has(forcedDayChampion.schoolId)
              ? forcedDayChampion.finalTotalTenths - 1
              : maxPossibleTenths;

          if (targetOut) {
            const outRef = bySchoolId.get(targetOut.schoolId)!;
            const desiredScore = Math.min(cap, outRef.finalTotalTenths + 1);
            if (misRef.finalTotalTenths < desiredScore) {
              liftResultToTarget(misRef, desiredScore, division, true);
              adjusted = true;
            }
            if (outRef.finalTotalTenths >= misRef.finalTotalTenths) {
              trimResultToCeiling(outRef, misRef.finalTotalTenths - 1, division, minGradeForSchool(outRef.schoolId));
              adjusted = true;
            }
          }
        }
      }
    }

    // Invariante 3: Escolas na Blindagem contra Rebaixamento jamais podem cair ou ficar na zona de descenso
    if (shieldIds.size > 0 && effectiveRelCount > 0) {
      const safeRankLimit = Math.max(1, working.length - effectiveRelCount);
      const endangeredShields = ranked.filter(
        (r) => shieldIds.has(r.schoolId) && (r.status === 'relegated' || r.rank > safeRankLimit)
      );
      if (endangeredShields.length > 0) {
        // Prioriza escolas totalmente desprotegidas; caso Top 6 + blindagem ocupem todas as vagas seguras,
        // usa fallback ordenado por menor pontuação entre escolas fora do shieldIds (e fora da campeã do dia)
        const primaryCandidates = ranked
          .filter((r) => !protectedFromRelegation.has(r.schoolId) && r.rank <= safeRankLimit)
          .sort((a, b) => a.finalTotalTenths - b.finalTotalTenths);
        const fallbackCandidates = ranked
          .filter(
            (r) =>
              !shieldIds.has(r.schoolId) &&
              r.schoolId !== forcedDayChampion?.schoolId &&
              r.rank <= safeRankLimit &&
              !primaryCandidates.some((p) => p.schoolId === r.schoolId)
          )
          .sort((a, b) => a.finalTotalTenths - b.finalTotalTenths);
        const safeUnprotected = [...primaryCandidates, ...fallbackCandidates];

        for (const endg of endangeredShields) {
          const shRef = bySchoolId.get(endg.schoolId)!;
          const swapTarget = safeUnprotected.shift();
          if (swapTarget) {
            const swapRef = bySchoolId.get(swapTarget.schoolId)!;
            const needed = Math.min(maxPossibleTenths - 2, swapRef.finalTotalTenths + 2);
            if (shRef.finalTotalTenths < needed) {
              liftResultToTarget(shRef, needed, division, true);
              adjusted = true;
            }
            if (swapRef.finalTotalTenths >= shRef.finalTotalTenths) {
              trimResultToCeiling(swapRef, shRef.finalTotalTenths - 2, division, 90);
              adjusted = true;
            }
          }
        }
      }
    }

    if (!adjusted) break;

    ranked = rankDivisionResults(
      working,
      division.regulation,
      division.city,
      division.tier === 1,
      mergedProtected
    );
  }

  return ranked;
}

/**
 * Reaplica imediatamente o mod Alta Cúpula sobre divisões que já estão na fase de apuração
 * mas ainda não tiveram a leitura de envelopes concluída (quando o jogador edita o mod ao vivo).
 */
export function reapplyAltaCupulaToOpenApuracao(
  rawState: GameState,
  getHoldingMemberIds: (s: GameState, divId: DivisionId) => Set<string>
): { nextState: GameState; recalibratedDivisions: number } {
  const state = sanitizeAltaCupulaMod(rawState);
  if (state.phase !== 'apuracao') {
    return { nextState: state, recalibratedDivisions: 0 };
  }

  const currentResults = state.currentResults ?? {};
  const nextResults: Partial<Record<DivisionId, SchoolParadeResult[]>> = { ...currentResults };
  let recalibratedDivisions = 0;

  for (const divId of Object.keys(currentResults) as DivisionId[]) {
    const existing = currentResults[divId];
    const div = state.divisions[divId];
    if (!existing || existing.length === 0 || !div) continue;
    if (state.apuracaoCompleted?.[divId]) continue;

    const holdingIds = getHoldingMemberIds(state, divId);
    if (state.altaCupulaMod?.enabled) {
      nextResults[divId] = applyAltaCupulaModToDivisionResults(
        existing,
        div,
        state,
        holdingIds
      );
    } else {
      // Se o mod foi desligado durante a apuração aberta, recalcula classificação e status sem blindagem do mod
      nextResults[divId] = rankDivisionResults(
        existing,
        div.regulation,
        div.city,
        div.tier === 1,
        holdingIds
      );
    }
    recalibratedDivisions++;
  }

  if (recalibratedDivisions === 0) {
    return { nextState: state, recalibratedDivisions: 0 };
  }

  return {
    nextState: {
      ...state,
      currentResults: nextResults,
    },
    recalibratedDivisions,
  };
}

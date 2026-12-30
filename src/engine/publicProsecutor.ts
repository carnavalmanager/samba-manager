/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { INITIAL_DIVISIONS } from '../data/leagues';
import {
  CityId,
  DivisionId,
  GameState,
  LeagueCouncil,
  LeagueId,
  LeagueProsecutorWatch,
  MarketNewsItem,
  ProsecutorAlertLevel,
  ProsecutorInterventionRecord,
} from '../types/carnaval';
import { getDivisionHoldingMemberIds } from './holding';
import { getAltaCupulaProtectedSchoolIds } from './altaCupula';
import { formatCurrency, rankDivisionResults } from './scoring';

/** Limite máximo de viradas de mesa toleradas pelo Ministério Público antes de intervenção obrigatória */
export const PROSECUTOR_MAX_TOLERATED_VIRADAS = 2;
/** Multa oficial aplicada pelo Ministério Público: 70% do caixa da liga (podendo negativar o saldo) */
export const PROSECUTOR_FINE_PCT = 70;
/** Acréscimo na contribuição das escolas na caixinha enquanto o saldo da liga estiver negativo */
export const PROSECUTOR_DEFICIT_SURCHARGE_PCT = 30;

/**
 * Calcula o valor estimado da multa de 70% do Ministério Público e o saldo resultante da caixinha.
 * Quando o caixa já está baixo ou comprometido, a multa toma como piso 90% da meta saudável da liga,
 * fazendo com que a conta da liga possa ficar efetivamente NEGATIVA (ativando +30% na contribuição das escolas).
 */
export function estimateProsecutorFineAmount(
  fundBalanceBefore: number,
  healthyTarget: number,
  baseBudget: number
): {
  finePct: number;
  fineAmount: number;
  fundBalanceAfter: number;
  willTurnNegative: boolean;
} {
  const refTarget = Math.max(100_000, healthyTarget || Math.round(baseBudget * 0.45));
  const judicialFloorBase = Math.round(refTarget * 0.9);
  const fineBase = Math.max(Math.max(0, fundBalanceBefore), judicialFloorBase);
  const fineAmount = Math.max(
    10_000,
    Math.round((fineBase * (PROSECUTOR_FINE_PCT / 100)) / 1000) * 1000
  );
  const fundBalanceAfter = fundBalanceBefore - fineAmount;
  return {
    finePct: PROSECUTOR_FINE_PCT,
    fineAmount,
    fundBalanceAfter,
    willTurnNegative: fundBalanceAfter < 0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getProsecutorOfficeName(city: CityId): { full: string; short: string } {
  return city === 'RJ'
    ? { full: 'Ministério Público do Estado do Rio de Janeiro (MPRJ)', short: 'MPRJ' }
    : { full: 'Ministério Público do Estado de São Paulo (MPSP)', short: 'MPSP' };
}

export function alertLevelFromScore(score: number): ProsecutorAlertLevel {
  if (score >= 72) return 'critico';
  if (score >= 48) return 'alto';
  if (score >= 26) return 'moderado';
  return 'baixo';
}

export const PROSECUTOR_ALERT_LABELS: Record<ProsecutorAlertLevel, string> = {
  baixo: 'Baixo',
  moderado: 'Moderado',
  alto: 'Alto',
  critico: 'Crítico',
};

export function createInitialProsecutorWatch(leagueId: LeagueId): LeagueProsecutorWatch {
  return {
    leagueId,
    scrutinyScore: 12,
    alertLevel: 'baixo',
    recentViradaYears: [],
    totalViradasRecorded: 0,
    totalInterventions: 0,
    consecutiveCleanSeasons: 1,
    complianceHistory: [],
    lastAssessmentSummary:
      'Regulamento cumprido integralmente (0/2 viradas toleradas); Ministério Público em monitoramento de rotina.',
    interventions: [],
  };
}

export function getLeagueProsecutorWatch(
  state: GameState,
  leagueId: LeagueId
): LeagueProsecutorWatch {
  const existing = state.councils?.[leagueId]?.prosecutorWatch;
  if (existing) return existing;
  return createInitialProsecutorWatch(leagueId);
}

export interface ViradaProsecutorRiskAssessment {
  riskScore: number; // 0..99
  alertLevel: ProsecutorAlertLevel;
  interventionProb: number; // 0 (tolerada) ou 1 (intervenção obrigatória após 2 viradas / TAC)
  annulmentProb: number; // 0 (tolerada) ou 1 (anulação obrigatória para cumprir o regulamento)
  expectedFinePctMin: number; // 20..42
  expectedFinePctMax: number; // 28..50
  viradasInWindow: number;
  maxToleratedViradas: number;
  toleratedRemaining: number;
  exceedsToleranceLimit: boolean;
  holdingRiskRecommendation: 'avancar' | 'cautela' | 'recuar';
  consecutiveVirada: boolean;
  alreadyBloated: boolean;
  hasActiveTac: boolean;
  consecutiveCleanSeasons: number;
  prosecutorShort: string;
  prosecutorFull: string;
  reasoning: string;
}

/**
 * Avaliação prévia inteligente de risco junto ao Ministério Público que a liga,
 * a Holding, o presidente e as escolas fazem ANTES de decidir qualquer plenária de virada de mesa.
 *
 * Regra oficial:
 * - O MP tolera no máximo 2 viradas de mesa no ciclo vigente (sem TAC ativo).
 * - A partir da 3ª virada de mesa (ou qualquer virada sob TAC), há intervenção obrigatória (100%)
 *   com anulação da virada para cumprimento do regulamento e multa de 20% a 50% na caixinha.
 * - O nível de risco sobe quando a liga descumpre o regulamento e cai quando cumpre o regulamento.
 */
export function evaluateLeagueProsecutorRisk(
  state: GameState,
  divisionId: DivisionId
): ViradaProsecutorRiskAssessment {
  const div = state.divisions[divisionId];
  const leagueId = div.leagueId;
  const office = getProsecutorOfficeName(div.city);
  const watch = getLeagueProsecutorWatch(state, leagueId);

  const windowStart = state.year - 10;
  const recentViradas = (watch.recentViradaYears ?? []).filter((y) => y >= windowStart);
  const viradasInWindow = recentViradas.length;
  const consecutiveVirada = recentViradas.includes(state.year - 1);
  const hasActiveTac = Boolean(watch.tacActiveUntilYear && watch.tacActiveUntilYear >= state.year);
  const consecutiveCleanSeasons = watch.consecutiveCleanSeasons ?? 0;

  const divSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  const currentCount = divSchools.length;
  const targetCount = div.regulation.targetSchoolCount || currentCount;
  const alreadyBloated = currentCount > targetCount;

  // Patrono investigado na liga ou Holding muito exposta eleva o radar do MP
  const investigatedPatronsInLeague = divSchools.filter((s) => {
    const pat = s.patronId ? state.patrons?.[s.patronId] : undefined;
    return Boolean(pat && pat.investigatedUntilYear && pat.investigatedUntilYear >= state.year);
  }).length;
  const holding = state.councils?.[leagueId]?.eliteHolding;
  const holdingExposedPenalty =
    holding && holding.secrecyLevel < 55 ? Math.round((55 - holding.secrecyLevel) * 0.2) : 0;

  // TV aberta e Grupo Especial geram repercussão pública maior no MP
  const mediaSpotlight = div.tier === 1 ? 6 : div.tier === 2 ? 3 : 0;

  // Bônus de boa conduta: temporadas consecutivas cumprindo o regulamento reduzem o risco
  const complianceRelief = Math.min(18, consecutiveCleanSeasons * 4);

  const maxToleratedViradas = PROSECUTOR_MAX_TOLERATED_VIRADAS;
  const toleratedRemaining = hasActiveTac
    ? 0
    : Math.max(0, maxToleratedViradas - viradasInWindow);
  const exceedsToleranceLimit = hasActiveTac || viradasInWindow >= maxToleratedViradas;

  let riskScore = Math.round(
    10 +
      watch.scrutinyScore * 0.36 +
      viradasInWindow * 26 +
      (consecutiveVirada ? 12 : 0) +
      (alreadyBloated ? 11 : 0) +
      (hasActiveTac ? 30 : 0) +
      Math.min(12, investigatedPatronsInLeague * 6) +
      holdingExposedPenalty +
      mediaSpotlight -
      complianceRelief
  );
  if (exceedsToleranceLimit) {
    riskScore = Math.max(riskScore, hasActiveTac ? 90 : 82);
  }
  riskScore = clamp(riskScore, 8, 99);
  const alertLevel = alertLevelFromScore(riskScore);

  // Regra estrita de tolerância do MP:
  // - 1ª virada (0/2 usadas, sem TAC): tolerada (0% de intervenção imediata, risco sobe)
  // - 2ª virada (1/2 usadas, sem TAC): última tolerada (0% de intervenção imediata, alerta máximo 2/2)
  // - 3ª+ virada (2/2 esgotadas) ou TAC ativo: INTERVENÇÃO OBRIGATÓRIA (100%) + ANULAÇÃO (100%) + MULTA DE 70% DO CAIXA
  const interventionProb = exceedsToleranceLimit ? 1 : 0;
  const annulmentProb = exceedsToleranceLimit ? 1 : 0;

  // Multa oficial fixa do Ministério Público: 70% do caixa da liga (podendo negativar o saldo e gerar +30% na caixinha)
  const expectedFinePctMin = PROSECUTOR_FINE_PCT;
  const expectedFinePctMax = PROSECUTOR_FINE_PCT;

  const holdingRiskRecommendation: 'avancar' | 'cautela' | 'recuar' = exceedsToleranceLimit
    ? 'recuar'
    : viradasInWindow === 1 || riskScore >= 46
      ? 'cautela'
      : 'avancar';

  const reasons: string[] = [];
  if (hasActiveTac) {
    reasons.push(`TAC vigente até ${watch.tacActiveUntilYear} (tolerância zero)`);
  } else {
    reasons.push(
      `tolerância do ${office.short}: ${viradasInWindow}/${maxToleratedViradas} ${viradasInWindow === 1 ? 'virada usada' : 'viradas usadas'}`
    );
  }
  if (exceedsToleranceLimit) {
    reasons.push('limite esgotado — próxima virada sofre intervenção e anulação obrigatórias');
  } else if (toleratedRemaining === 1) {
    reasons.push('última virada tolerada antes de multa de 70% e intervenção');
  }
  if (consecutiveVirada) reasons.push('reincidência consecutiva');
  if (alreadyBloated) reasons.push(`grupo inchado (${currentCount}/${targetCount})`);
  if (investigatedPatronsInLeague > 0) reasons.push('patrono sob inquérito');
  if (!exceedsToleranceLimit && consecutiveCleanSeasons >= 2) {
    reasons.push(`${consecutiveCleanSeasons} temporadas seguidas cumprindo o regulamento`);
  }

  const reasoning = exceedsToleranceLimit
    ? `${office.short} em alerta ${PROSECUTOR_ALERT_LABELS[alertLevel].toUpperCase()} (${riskScore}%): ${reasons.join(' · ')}. Multa obrigatória de ${PROSECUTOR_FINE_PCT}% do caixa da liga (podendo negativar a conta e elevar a caixinha em +${PROSECUTOR_DEFICIT_SURCHARGE_PCT}%) e anulação da virada.`
    : `${office.short} em alerta ${PROSECUTOR_ALERT_LABELS[alertLevel].toUpperCase()} (${riskScore}%): ${reasons.join(' · ')}. Restam ${toleratedRemaining} ${toleratedRemaining === 1 ? 'virada tolerada' : 'viradas toleradas'} antes de intervenção e multa de ${PROSECUTOR_FINE_PCT}% do caixa.`;

  return {
    riskScore,
    alertLevel,
    interventionProb,
    annulmentProb,
    expectedFinePctMin,
    expectedFinePctMax,
    viradasInWindow,
    maxToleratedViradas,
    toleratedRemaining,
    exceedsToleranceLimit,
    holdingRiskRecommendation,
    consecutiveVirada,
    alreadyBloated,
    hasActiveTac,
    consecutiveCleanSeasons,
    prosecutorShort: office.short,
    prosecutorFull: office.full,
    reasoning,
  };
}

/**
 * Executado logo após a aprovação de uma virada de mesa (plenária ou recurso).
 * - 1ª virada (sem TAC): tolerada pelo MP; sobe o risco e registra advertência.
 * - 2ª virada (sem TAC): última tolerada; esgota o limite (2/2) e emite aviso final severo.
 * - 3ª+ virada ou quebra de TAC: INTERVENÇÃO OBRIGATÓRIA do MP com anulação da virada
 *   para cumprimento do regulamento, multa de 20% a 50% na caixinha e TAC de 3 temporadas.
 */
export function evaluateAndApplyProsecutorIntervention(
  state: GameState,
  divisionId: DivisionId,
  params: {
    sourceType: 'virada_plenary' | 'virada_appeal';
    savedSchoolNames: string[];
    riskBeforeVote?: ViradaProsecutorRiskAssessment;
  }
): {
  nextState: GameState;
  intervened: boolean;
  record?: ProsecutorInterventionRecord;
  newsItem?: MarketNewsItem;
} {
  const div = state.divisions[divisionId];
  if (!div) return { nextState: state, intervened: false };

  const leagueId = div.leagueId;
  const league = state.leagues[leagueId];
  if (!league) return { nextState: state, intervened: false };

  // Garante existência mínima do conselho para que o MP NUNCA pule a intervenção por estado incompleto
  const existingCouncil = state.councils?.[leagueId];
  const council: LeagueCouncil = existingCouncil ?? {
    leagueId,
    maxSeats: 9,
    memberSchoolIds: [],
    lastElectionYear: state.year,
    plenaryHistory: [],
    prosecutorWatch: createInitialProsecutorWatch(leagueId),
  };

  const risk = params.riskBeforeVote ?? evaluateLeagueProsecutorRisk(state, divisionId);
  const prevWatch = existingCouncil?.prosecutorWatch ?? createInitialProsecutorWatch(leagueId);

  const windowStart = state.year - 10;
  const recentBefore = (prevWatch.recentViradaYears ?? []).filter((y) => y >= windowStart);
  const viradasBefore = recentBefore.length;
  const hasActiveTac = Boolean(
    prevWatch.tacActiveUntilYear && prevWatch.tacActiveUntilYear >= state.year
  );

  // Mantém contagem fiel mesmo se duas divisões da mesma liga fizerem virada no mesmo ano
  const updatedViradaYears = [...recentBefore, state.year].sort((a, b) => a - b);
  const viradasNow = updatedViradaYears.length;

  // Regra estrita: MP tolera somente 2 viradas de mesa (sem TAC); a partir da 3ª (ou sob TAC), intervém!
  const intervened =
    hasActiveTac ||
    viradasBefore >= PROSECUTOR_MAX_TOLERATED_VIRADAS ||
    viradasNow > PROSECUTOR_MAX_TOLERATED_VIRADAS;

  if (!intervened) {
    const scoreDelta = viradasNow === 1 ? 24 : 28;
    const nextScore = clamp(prevWatch.scrutinyScore + scoreDelta, 24, 84);
    const nextAlert = alertLevelFromScore(nextScore);
    const remaining = Math.max(0, PROSECUTOR_MAX_TOLERATED_VIRADAS - viradasNow);
    const isFinalToleranceWarning = remaining === 0;

    const complianceEntry = {
      year: state.year,
      complied: false,
      delta: scoreDelta,
      note: isFinalToleranceWarning
        ? `2ª virada de mesa tolerada no ${div.shortName} (2/2 esgotadas — próxima gera intervenção e multa).`
        : `1ª virada de mesa tolerada no ${div.shortName} (1/2 utilizada; risco elevado).`,
    };

    const updatedWatch: LeagueProsecutorWatch = {
      ...prevWatch,
      scrutinyScore: nextScore,
      alertLevel: nextAlert,
      recentViradaYears: updatedViradaYears,
      totalViradasRecorded: (prevWatch.totalViradasRecorded ?? 0) + 1,
      consecutiveCleanSeasons: 0,
      complianceHistory: [complianceEntry, ...(prevWatch.complianceHistory ?? [])].slice(0, 12),
      lastAssessmentSummary: isFinalToleranceWarning
        ? `${risk.prosecutorShort} emitiu ÚLTIMO AVISO após a 2ª virada de mesa (${viradasNow}/${PROSECUTOR_MAX_TOLERATED_VIRADAS} toleradas). Qualquer nova virada sofrerá intervenção obrigatória, anulação e multa de ${PROSECUTOR_FINE_PCT}% do caixa.`
        : `${risk.prosecutorShort} registrou a 1ª virada de mesa tolerada (${viradasNow}/${PROSECUTOR_MAX_TOLERATED_VIRADAS}) em ${state.year}. Risco elevado para ${PROSECUTOR_ALERT_LABELS[nextAlert]} (${nextScore}/100).`,
    };

    const warningNews: MarketNewsItem = {
      id: `news_mp_warn_${state.year}_${divisionId}_${Date.now()}`,
      year: state.year,
      city: div.city,
      type: 'regulation',
      headline: isFinalToleranceWarning
        ? `ÚLTIMO AVISO: ${risk.prosecutorShort} esgota tolerância (2/2) com a ${league.acronym} após nova virada de mesa`
        : `${risk.prosecutorShort} notifica ${league.acronym} após 1ª virada de mesa no ${div.shortName} (1/2 toleradas)`,
      detail: isFinalToleranceWarning
        ? `O Ministério Público tolerou esta segunda virada no ${div.shortName}, mas alertou formalmente a ${league.acronym}: o limite de 2 viradas foi atingido (${nextScore}/100). Uma próxima manobra resultará em intervenção obrigatória para cumprimento do regulamento e multa de ${PROSECUTOR_FINE_PCT}% do caixa (podendo negativar a conta e elevar a caixinha em +${PROSECUTOR_DEFICIT_SURCHARGE_PCT}%).`
        : `O Ministério Público acompanhou a virada de mesa no ${div.shortName} e elevou o risco da ${league.acronym} para ${PROSECUTOR_ALERT_LABELS[nextAlert].toUpperCase()} (${nextScore}/100). Resta apenas 1 virada tolerada antes de intervenção e multa de ${PROSECUTOR_FINE_PCT}%.`,
    };

    return {
      nextState: {
        ...state,
        councils: {
          ...(state.councils ?? {}),
          [leagueId]: {
            ...council,
            prosecutorWatch: updatedWatch,
          },
        } as Record<LeagueId, LeagueCouncil>,
        news: [warningNews, ...state.news].slice(0, 60),
      },
      intervened: false,
      newsItem: warningNews,
    };
  }

  // INTERVENÇÃO OBRIGATÓRIA DO MINISTÉRIO PÚBLICO (EXCEDEU LIMITE DE 2 VIRADAS OU QUEBROU TAC)!
  // Intervenção garante sempre o cumprimento do regulamento (anulação obrigatória da virada) + multa de 70% do caixa
  const annulledDecision = true;
  const prevFund = state.divisionFunds?.[divisionId];
  const fallbackHealthyTarget = Math.round(div.baseBudget * 0.45);
  const fundBalanceBefore = prevFund?.balance ?? Math.round(div.baseBudget * 0.35);
  const fineCalc = estimateProsecutorFineAmount(
    fundBalanceBefore,
    prevFund?.healthyTarget ?? fallbackHealthyTarget,
    div.baseBudget
  );
  const finePct = fineCalc.finePct;
  const fineAmount = fineCalc.fineAmount;
  const fundBalanceAfter = fineCalc.fundBalanceAfter;
  const turnedNegative = fundBalanceAfter < 0;

  // Garante aplicação efetiva da multa de 70% mesmo se divisionFunds ainda não tiver sido inicializado
  const baseFund = prevFund ?? {
    divisionId,
    leagueId,
    city: div.city,
    balance: fundBalanceBefore,
    healthyTarget: fallbackHealthyTarget,
    contributionPerSchool: Math.max(15_000, Math.round((div.baseBudget * 0.04) / 1000) * 1000),
    dueMonth: 6,
    obligations: {},
    recentDisbursements: [],
    lastCollectedYear: state.year,
    deficitSurchargeActive: false,
  };
  const wasNegative = Boolean(baseFund.deficitSurchargeActive) || baseFund.balance < 0;
  const updatedObligations = { ...baseFund.obligations };
  // Se o caixa ficou negativo agora, eleva imediatamente em +30% as cotas pendentes para recuperar o saldo!
  if (turnedNegative && !wasNegative) {
    for (const [sId, ob] of Object.entries(updatedObligations)) {
      if (ob.status === 'pending' && ob.amountPaid === 0) {
        updatedObligations[sId] = {
          ...ob,
          amountDue: Math.round((ob.amountDue * 1.3) / 1000) * 1000,
        };
      }
    }
  }
  const nextDivisionFunds = {
    ...(state.divisionFunds ?? {}),
    [divisionId]: {
      ...baseFund,
      balance: fundBalanceAfter,
      deficitSurchargeActive: turnedNegative,
      obligations: updatedObligations,
    },
  };

  // Restaura imediatamente a contagem real de rebaixamento na divisão e na tabela para cumprir o regulamento!
  const prevRelCandidate =
    typeof div.regulation.previousRelegationCount === 'number' &&
    div.regulation.previousRelegationCount > 0
      ? div.regulation.previousRelegationCount
      : null;
  const baseRelCandidate =
    typeof div.regulation.baseRelegationCount === 'number' && div.regulation.baseRelegationCount > 0
      ? div.regulation.baseRelegationCount + (div.regulation.compensatoryRelegationAdded ?? 0)
      : null;
  const restoredRel = Math.max(
    1,
    prevRelCandidate ?? baseRelCandidate ?? INITIAL_DIVISIONS[divisionId].regulation.relegationCount
  );
  const restoredDiv = {
    ...div,
    regulation: {
      ...div.regulation,
      viradaDeMesaActive: false,
      viradaDeMesaSourceYear: undefined,
      relegationCount: restoredRel,
    },
  };
  const nextDivisions = {
    ...state.divisions,
    [divisionId]: restoredDiv,
  };
  let nextCurrentResults = state.currentResults;
  let nextHistory = state.history;
  const existingResults = state.currentResults[divisionId];
  if (existingResults && existingResults.length > 0) {
    const reranked = rankDivisionResults(
      existingResults,
      restoredDiv.regulation,
      restoredDiv.city,
      restoredDiv.tier === 1,
      new Set<string>([
        ...getDivisionHoldingMemberIds(state, divisionId),
        ...getAltaCupulaProtectedSchoolIds(state, divisionId),
      ])
    );
    nextCurrentResults = {
      ...state.currentResults,
      [divisionId]: reranked,
    };
    nextHistory = state.history.map((h) => {
      if (h.year !== state.year || h.divisionId !== divisionId) return h;
      const champ = reranked[0];
      const runner = reranked[1] ?? reranked[0];
      return {
        ...h,
        championId: champ.schoolId,
        championName: state.schools[champ.schoolId]?.name ?? champ.schoolId,
        championScore: champ.finalTotalTenths,
        runnerUpId: runner.schoolId,
        runnerUpName: state.schools[runner.schoolId]?.name ?? runner.schoolId,
        runnerUpScore: runner.finalTotalTenths,
        promotedIds: reranked
          .filter((r) => (restoredDiv.tier > 1 && r.status === 'champion') || r.status === 'promoted')
          .map((r) => r.schoolId),
        relegatedIds: reranked.filter((r) => r.status === 'relegated').map((r) => r.schoolId),
        standings: reranked.map((r) => ({
          schoolId: r.schoolId,
          schoolName: state.schools[r.schoolId]?.shortName ?? r.schoolId,
          rank: r.rank,
          finalTotalTenths: r.finalTotalTenths,
          totalPenaltyTenths: r.totalPenaltyTenths,
          isTied: r.isTied,
          status: r.status,
        })),
      };
    });
  }

  // Intervenção abala a Holding Secreta da Elite (reduz sigilo e coesão)
  let nextHolding = council.eliteHolding;
  if (nextHolding) {
    nextHolding = {
      ...nextHolding,
      secrecyLevel: clamp(nextHolding.secrecyLevel - 16, 15, 100),
      cohesion: clamp(nextHolding.cohesion - 10, 20, 100),
      history: [
        {
          id: `hold_mp_${state.year}_${Date.now()}`,
          year: state.year,
          type: 'rescue_failed' as const,
          summary: `${risk.prosecutorShort} interveio na ${league.acronym} após ultrapassar o limite de 2 viradas toleradas (multa de ${finePct}% e anulação da virada), expondo os bastidores da ${nextHolding.codename}.`,
        },
        ...nextHolding.history,
      ].slice(0, 24),
    };
  }

  const tacUntil = state.year + 3;
  const savedLabel =
    params.savedSchoolNames.length > 0 ? params.savedSchoolNames.join(', ') : 'as escolas ameaçadas';
  const negativeNotice = turnedNegative
    ? ` O caixa da liga ficou NEGATIVO (${formatCurrency(fundBalanceAfter)}), elevando em +${PROSECUTOR_DEFICIT_SURCHARGE_PCT}% a contribuição das escolas na caixinha até recuperar o saldo.`
    : '';
  const headline = `INTERVENÇÃO DO ${risk.prosecutorShort}: virada de mesa na ${league.acronym} ANULADA e multa de ${finePct}%!`;
  const summary = hasActiveTac
    ? `${risk.prosecutorFull} interveio imediatamente no ${div.shortName} por descumprimento de TAC vigente. A virada que salvaria ${savedLabel} foi ANULADA para cumprimento do regulamento, com multa de ${finePct}% (${formatCurrency(fineAmount)}) na caixinha e TAC renovado até ${tacUntil}.${negativeNotice}`
    : `${risk.prosecutorFull} interveio no ${div.shortName} por exceder o limite de ${PROSECUTOR_MAX_TOLERATED_VIRADAS} viradas de mesa toleradas (${viradasNow}ª tentativa no ciclo). A decisão que salvaria ${savedLabel} foi ANULADA — rebaixamento regulamentar cumprido —, com multa de ${finePct}% (${formatCurrency(fineAmount)}) na caixinha e TAC obrigatório até ${tacUntil}.${negativeNotice}`;

  const record: ProsecutorInterventionRecord = {
    id: `mp_int_${state.year}_${divisionId}_${Date.now()}`,
    year: state.year,
    leagueId,
    divisionId,
    divisionName: div.shortName,
    sourceType: params.sourceType,
    prosecutorOffice: risk.prosecutorFull,
    annulledDecision,
    finePct,
    fineAmount,
    fundBalanceBefore,
    fundBalanceAfter,
    savedSchoolsAffected: params.savedSchoolNames,
    viradasInWindow: viradasNow,
    riskScoreAtAction: risk.riskScore,
    headline,
    summary,
  };

  const nextScore = clamp(Math.max(84, prevWatch.scrutinyScore + 26), 84, 99);
  const complianceEntry = {
    year: state.year,
    complied: false,
    delta: Math.max(12, nextScore - prevWatch.scrutinyScore),
    note: `Intervenção obrigatória no ${div.shortName}: virada anulada, multa de ${finePct}% e TAC até ${tacUntil}.`,
  };

  const updatedWatch: LeagueProsecutorWatch = {
    leagueId,
    scrutinyScore: nextScore,
    alertLevel: 'critico',
    recentViradaYears: updatedViradaYears,
    totalViradasRecorded: (prevWatch.totalViradasRecorded ?? 0) + 1,
    totalInterventions: (prevWatch.totalInterventions ?? 0) + 1,
    lastInterventionYear: state.year,
    tacActiveUntilYear: tacUntil,
    consecutiveCleanSeasons: 0,
    complianceHistory: [complianceEntry, ...(prevWatch.complianceHistory ?? [])].slice(0, 12),
    lastAssessmentSummary: `Intervenção do ${risk.prosecutorShort} em ${state.year}: multa de ${finePct}% (${formatCurrency(fineAmount)}) e virada de mesa ANULADA pelo regulamento. TAC vigente até ${tacUntil}.`,
    interventions: [record, ...(prevWatch.interventions ?? [])].slice(0, 12),
  };

  const newsItem: MarketNewsItem = {
    id: `news_mp_int_${state.year}_${divisionId}_${Date.now()}`,
    year: state.year,
    city: div.city,
    type: 'regulation',
    headline,
    detail: summary,
  };

  return {
    nextState: {
      ...state,
      divisions: nextDivisions,
      divisionFunds: nextDivisionFunds,
      currentResults: nextCurrentResults,
      history: nextHistory,
      councils: {
        ...(state.councils ?? {}),
        [leagueId]: {
          ...council,
          eliteHolding: nextHolding,
          prosecutorWatch: updatedWatch,
        },
      } as Record<LeagueId, LeagueCouncil>,
      news: [newsItem, ...state.news].slice(0, 60),
    },
    intervened: true,
    record,
    newsItem,
  };
}

/**
 * Atualiza dinamicamente o risco junto ao Ministério Público na virada de temporada:
 * - Quando a liga CUMPRE o regulamento (sem virada de mesa), o nível de risco cai de forma consistente
 *   e temporadas limpas seguidas vão recuperando a confiança do MP (perdoando a virada mais antiga após 3 anos limpos).
 * - Quando a liga DESCUMPRE o regulamento (virada de mesa ou grupo inchado fora da meta), o risco permanece elevado/sobe.
 */
export function rolloverProsecutorWatchForNextSeason(
  state: GameState,
  nextYear: number
): GameState {
  if (!state.councils) return state;
  const nextCouncils = { ...state.councils };
  let changed = false;

  for (const leagueId of Object.keys(nextCouncils)) {
    const council = nextCouncils[leagueId];
    if (!council) continue;
    const prev = council.prosecutorWatch ?? createInitialProsecutorWatch(leagueId);
    const windowStart = nextYear - 10;
    let prunedYears = (prev.recentViradaYears ?? []).filter((y) => y >= windowStart);
    const hadViradaLastYear = prunedYears.includes(nextYear - 1);
    const tacActive = Boolean(prev.tacActiveUntilYear && prev.tacActiveUntilYear >= nextYear);

    // Verifica se alguma divisão da liga ainda está com grupo inchado (readequando regulamento)
    const leagueDivs = Object.values(state.divisions).filter((d) => d.leagueId === leagueId);
    const hasBloatedDiv = leagueDivs.some((d) => {
      const count = Object.values(state.schools).filter((s) => s.divisionId === d.id).length;
      return count > (d.regulation.targetSchoolCount || count);
    });

    let consecutiveCleanSeasons = hadViradaLastYear ? 0 : (prev.consecutiveCleanSeasons ?? 0) + 1;
    let forgivenOldVirada = false;

    // Após 5 temporadas seguidas cumprindo integralmente o regulamento sem TAC ativo, o MP arquiva a virada mais antiga
    if (!hadViradaLastYear && !tacActive && !hasBloatedDiv && consecutiveCleanSeasons >= 5 && prunedYears.length > 0) {
      prunedYears = prunedYears.slice(1);
      forgivenOldVirada = true;
      consecutiveCleanSeasons = 1;
    }

    let delta = 0;
    let nextScore = prev.scrutinyScore;
    if (hadViradaLastYear) {
      // Virada no ano anterior: se o grupo ficou inchado, pressão sobe um pouco; caso contrário mantém tensão
      delta = hasBloatedDiv ? 5 : 0;
      nextScore = clamp(prev.scrutinyScore + delta, 24, 99);
    } else {
      // Cumpriu o regulamento na temporada! Risco cai dinamicamente
      const decay = tacActive ? 8 : hasBloatedDiv ? 7 : forgivenOldVirada ? 18 : 14;
      const floor = tacActive
        ? 44
        : prunedYears.length > 0
          ? 16 + prunedYears.length * 10
          : 8;
      const targetScore = clamp(Math.max(floor, prev.scrutinyScore - decay), 8, 99);
      delta = targetScore - prev.scrutinyScore;
      nextScore = targetScore;
    }

    const nextAlert = alertLevelFromScore(nextScore);
    const remaining = tacActive
      ? 0
      : Math.max(0, PROSECUTOR_MAX_TOLERATED_VIRADAS - prunedYears.length);

    const historyNote = hadViradaLastYear
      ? hasBloatedDiv
        ? 'Virada de mesa no ano anterior manteve grupo inchado e vigilância elevada.'
        : 'Virada de mesa recente manteve alerta alto no Ministério Público.'
      : forgivenOldVirada
        ? '5 temporadas limpas cumprindo o regulamento: MP arquivou virada antiga e derrubou o risco.'
        : hasBloatedDiv
          ? 'Sem nova virada de mesa; readequação do grupo em andamento reduziu o risco.'
          : 'Regulamento cumprido integralmente na temporada; nível de risco reduzido.';

    const nextComplianceHistory =
      delta !== 0 || !hadViradaLastYear
        ? [
            {
              year: nextYear - 1,
              complied: !hadViradaLastYear,
              delta,
              note: historyNote,
            },
            ...(prev.complianceHistory ?? []),
          ].slice(0, 12)
        : prev.complianceHistory ?? [];

    nextCouncils[leagueId] = {
      ...council,
      prosecutorWatch: {
        ...prev,
        scrutinyScore: nextScore,
        alertLevel: nextAlert,
        recentViradaYears: prunedYears,
        consecutiveCleanSeasons,
        complianceHistory: nextComplianceHistory,
        lastAssessmentSummary: tacActive
          ? `TAC do Ministério Público ativo até ${prev.tacActiveUntilYear} (tolerância zero) · Risco ${PROSECUTOR_ALERT_LABELS[nextAlert]} (${nextScore}/100).`
          : prunedYears.length >= PROSECUTOR_MAX_TOLERATED_VIRADAS
            ? `Limite de ${PROSECUTOR_MAX_TOLERATED_VIRADAS}/${PROSECUTOR_MAX_TOLERATED_VIRADAS} viradas atingido · Próxima gera intervenção obrigatória · Risco ${PROSECUTOR_ALERT_LABELS[nextAlert]} (${nextScore}/100).`
            : prunedYears.length > 0
              ? `${prunedYears.length}/${PROSECUTOR_MAX_TOLERATED_VIRADAS} virada tolerada usada (${remaining} restante) · Cumprimento do regulamento reduz o risco (${nextScore}/100).`
              : `Regulamento cumprido (0/${PROSECUTOR_MAX_TOLERATED_VIRADAS} viradas) · Risco ${PROSECUTOR_ALERT_LABELS[nextAlert]} (${nextScore}/100).`,
      },
    };
    changed = true;
  }

  return changed ? { ...state, councils: nextCouncils } : state;
}

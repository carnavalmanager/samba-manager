/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_STAFF_ROLES,
  CityId,
  Division,
  DivisionId,
  GameState,
  MarketNewsItem,
  Professional,
  QuesitoId,
  School,
  SchoolChangeEvent,
  SchoolParadeResult,
  StaffMarketHeatState,
  StaffPoachOffer,
  StaffRole,
  STAFF_ROLE_LABELS,
  getQuesitoLabel,
} from '../types/carnaval';
import { formatCurrency, formatTenths } from './scoring';

export interface ContractDecisionFactor {
  label: string;
  impact: 'positive' | 'negative' | 'neutral';
  detail: string;
}

export interface NegotiationQuote {
  demandedSalary: number;
  buyoutFee: number;
  totalUpfrontCost: number;
  hasAffinity: boolean;
  isFromRival: boolean;
  isReluctant: boolean;
  proReputation: number;
  acceptanceChance: number; // 8..99%
  blockedByLowReputation: boolean;
  marketInflationPct: number;
  competingInterestCount: number;
  offerBoostPct: number;
  factors: ContractDecisionFactor[];
  reason: string;
}

export interface RenewalQuote {
  currentSalary: number;
  demandedSalary: number;
  raiseAmount: number;
  raisePct: number;
  demandsRaise: boolean;
  acceptChanceWithRaise: number; // 25..99%
  acceptChanceWithoutRaise: number; // 8..95%
  competingInterestCount: number;
  marketInflationPct: number;
  factors: ContractDecisionFactor[];
  reason: string;
}

export const DEFAULT_STAFF_MARKET_HEAT: StaffMarketHeatState = {
  inflationIndex: 1.0,
  annualDeltaPct: 0,
  biddingWarsThisYear: 0,
  headline: 'Mercado de segmentos em equilíbrio inicial',
};

export function getStaffMarketHeat(state: Pick<GameState, 'staffMarketHeat'>): StaffMarketHeatState {
  return state.staffMarketHeat ?? DEFAULT_STAFF_MARKET_HEAT;
}

export function getEffectiveStaffPriceIndex(
  macroPriceIndex: number,
  marketHeatIndex = 1
): number {
  const macro = Math.max(0.75, Math.min(2.3, macroPriceIndex));
  const heat = Math.max(0.92, Math.min(1.85, marketHeatIndex));
  return Number((macro * heat).toFixed(3));
}

export type SegmentVerdict =
  | 'gabaritou'
  | 'excelente'
  | 'estavel'
  | 'pressionado'
  | 'critico';

export interface SegmentSeasonEvaluation {
  role: StaffRole;
  schoolId: string;
  rank: number;
  totalInDivision: number;
  expectedRank: number;
  expectationDelta: number; // positivo = superou expectativa, negativo = decepcionou
  status: SchoolParadeResult['status'];
  totalTenthsLost: number;
  avgTenthsLostPerQuesito: number;
  gabaritou: boolean;
  validScoreLabel: string;
  incidentHeat: number; // > 0 problema grave de pista, < 0 bônus apoteótico
  incidentReason?: string;
  performanceScore: number; // -100..+100
  verdict: SegmentVerdict;
  quesitoNote: string;
}

export interface AiStaffDecision {
  schoolId: string;
  role: StaffRole;
  action: 'renewed' | 'dismissed' | 'expired' | 'signed' | 'poached' | 'retained_poach';
  proId: string;
  proName: string;
  previousProName?: string;
  reason: string;
  quesitoNote?: string;
  newSalary?: number;
  newContractYears?: number;
}

/** Mapeamento oficial de responsabilidade técnica de cada segmento na apuração. */
export const ROLE_QUESITOS: Record<StaffRole, QuesitoId[]> = {
  carnavalesco: ['alegorias', 'fantasias', 'enredo'],
  mestre_bateria: ['bateria'],
  interprete: ['samba_enredo', 'harmonia'],
  casal_mspb: ['mestre_sala_porta_bandeira'],
  coreografo: ['comissao_frente'],
  diretor_carnaval: ['evolucao', 'harmonia'],
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Calcula o ranking esperado de cada escola dentro da sua divisão (por prestígio + poder financeiro). */
function buildExpectedRankMap(
  schools: Record<string, School>,
  divisions: Record<DivisionId, Division>
): Map<string, number> {
  const map = new Map<string, number>();
  for (const divId of Object.keys(divisions) as DivisionId[]) {
    const group = Object.values(schools)
      .filter((s) => s.divisionId === divId)
      .sort((a, b) => {
        const powerA =
          a.prestige * 1.1 +
          Math.min(14, a.historicalTitles * 1.6) +
          (a.patronId ? 6 : 0) +
          (a.budget > 0 ? 4 : -4);
        const powerB =
          b.prestige * 1.1 +
          Math.min(14, b.historicalTitles * 1.6) +
          (b.patronId ? 6 : 0) +
          (b.budget > 0 ? 4 : -4);
        return powerB - powerA;
      });
    group.forEach((s, idx) => map.set(s.id, idx + 1));
  }
  return map;
}

/**
 * Audita o desempenho individual de um segmento na apuração anterior:
 * cruza as notas exatas dos seus quesitos, incidentes de pista e o resultado geral
 * da agremiação contra a expectativa da diretoria.
 */
export function evaluateSegmentSeasonPerformance(
  role: StaffRole,
  result: SchoolParadeResult,
  totalInDivision: number,
  expectedRank: number,
  city: CityId
): SegmentSeasonEvaluation {
  const qIds = ROLE_QUESITOS[role];
  let totalValid = 0;
  let totalMax = 0;
  let totalTenthsLost = 0;
  let quesitosCounted = 0;

  for (const qId of qIds) {
    const qRes = result.quesitos[qId];
    if (!qRes) continue;
    const validJudgesCount = qRes.scores.filter((s) => !s.discarded).length;
    if (validJudgesCount <= 0) continue;
    const maxSum = validJudgesCount * 100;
    const lost = Math.max(0, maxSum - qRes.validSum);
    totalValid += qRes.validSum;
    totalMax += maxSum;
    totalTenthsLost += lost;
    quesitosCounted += 1;
  }

  const avgTenthsLostPerQuesito =
    quesitosCounted > 0 ? totalTenthsLost / quesitosCounted : 0;
  const gabaritou = quesitosCounted > 0 && totalTenthsLost === 0;

  // Incidentes de pista atribuíveis diretamente ao segmento
  let incidentHeat = 0;
  let incidentReason: string | undefined;
  for (const inc of result.incidents ?? []) {
    if (role === 'diretor_carnaval') {
      if (inc.penaltyTenths < 0) {
        incidentHeat += 3.2;
        incidentReason = inc.title;
      } else if (inc.affectedQuesito === 'evolucao' && (inc.quesitoDeltaTenths ?? 0) < 0) {
        incidentHeat += 2.2;
        incidentReason = inc.title;
      } else if (inc.type === 'bonus' && inc.id.endsWith('_jaganhou')) {
        incidentHeat -= 2.5;
      }
    } else if (role === 'carnavalesco' && inc.affectedQuesito === 'alegorias' && (inc.quesitoDeltaTenths ?? 0) < 0) {
      incidentHeat += 2.4;
      incidentReason = inc.title;
    } else if (role === 'coreografo' && inc.affectedQuesito === 'comissao_frente' && (inc.quesitoDeltaTenths ?? 0) < 0) {
      incidentHeat += 2.2;
      incidentReason = inc.title;
    } else if (role === 'casal_mspb' && inc.affectedQuesito === 'mestre_sala_porta_bandeira' && (inc.quesitoDeltaTenths ?? 0) < 0) {
      incidentHeat += 1.8;
      incidentReason = inc.title;
    } else if (role === 'mestre_bateria' && inc.affectedQuesito === 'bateria') {
      if ((inc.quesitoDeltaTenths ?? 0) < 0) {
        incidentHeat += 2.2;
        incidentReason = inc.title;
      } else if ((inc.quesitoDeltaTenths ?? 0) > 0) {
        incidentHeat -= 2.5;
      }
    }
  }

  const expectationDelta = expectedRank - result.rank; // +4 = superou em 4 posições; -5 = caiu 5 abaixo do esperado

  // Score sintético de mérito (-100..+100)
  let score = 15;
  if (gabaritou) {
    score += 42;
  } else if (avgTenthsLostPerQuesito <= 1.0) {
    score += 22;
  } else if (avgTenthsLostPerQuesito <= 2.0) {
    score += 4;
  } else if (avgTenthsLostPerQuesito <= 3.5) {
    score -= 18;
  } else if (avgTenthsLostPerQuesito <= 5.0) {
    score -= 36;
  } else {
    score -= 55;
  }

  // Peso do resultado coletivo da escola (maior para Carnavalesco e Diretor de Carnaval)
  const collectiveWeight = role === 'carnavalesco' || role === 'diretor_carnaval' ? 1.35 : 0.85;
  if (result.status === 'champion') score += Math.round(32 * collectiveWeight);
  else if (result.status === 'promoted') score += Math.round(24 * collectiveWeight);
  else if (result.rank <= 3) score += Math.round(14 * collectiveWeight);
  else if (result.status === 'relegated') score -= Math.round(28 * collectiveWeight);

  score += Math.round(clamp(expectationDelta * 4.5, -24, 24) * collectiveWeight);
  score -= Math.round(incidentHeat * 10);
  score = clamp(score, -100, 100);

  let verdict: SegmentVerdict;
  if (gabaritou && score >= 30) {
    verdict = 'gabaritou';
  } else if (score >= 34) {
    verdict = 'excelente';
  } else if (score >= -4) {
    verdict = 'estavel';
  } else if (score >= -32) {
    verdict = 'pressionado';
  } else {
    verdict = 'critico';
  }

  const mainLabel =
    qIds.length === 1
      ? getQuesitoLabel(qIds[0], city)
      : qIds.map((q) => getQuesitoLabel(q, city).split(' ')[0]).join('/');
  const validScoreLabel = totalMax > 0 ? `${formatTenths(totalValid)}/${formatTenths(totalMax)}` : '';
  const quesitoNote = gabaritou
    ? `Gabaritou ${mainLabel} (${formatTenths(totalValid)})`
    : `${mainLabel}: -${formatTenths(totalTenthsLost)} (${validScoreLabel})`;

  return {
    role,
    schoolId: result.schoolId,
    rank: result.rank,
    totalInDivision,
    expectedRank,
    expectationDelta,
    status: result.status,
    totalTenthsLost,
    avgTenthsLostPerQuesito,
    gabaritou,
    validScoreLabel,
    incidentHeat,
    incidentReason,
    performanceScore: score,
    verdict,
    quesitoNote,
  };
}

/** Avalia aderência técnica de um candidato ao cargo considerando perfil e caixa da escola. */
function computeRoleAttributeFit(pro: Professional, school: School, div: Division): number {
  const a = pro.attributes;
  const isRich = school.budget > div.baseBudget * 0.45 || Boolean(school.patronId);
  switch (pro.role) {
    case 'carnavalesco':
      return isRich
        ? (a.luxo ?? pro.overall) * 0.4 + (a.criatividade ?? pro.overall) * 0.35 + (a.leituraEnredo ?? pro.overall) * 0.25
        : (a.custoBeneficio ?? pro.overall) * 0.42 + (a.criatividade ?? pro.overall) * 0.33 + (a.leituraEnredo ?? pro.overall) * 0.25;
    case 'mestre_bateria':
      return (a.sustentacao ?? pro.overall) * 0.4 + (a.afinacaoNaipes ?? pro.overall) * 0.35 + (a.bossas ?? pro.overall) * 0.25;
    case 'interprete':
      return (a.potenciaVocal ?? pro.overall) * 0.35 + (a.empolgacao ?? pro.overall) * 0.35 + (a.afinacao ?? pro.overall) * 0.3;
    case 'casal_mspb':
      return (a.sincronia ?? pro.overall) * 0.38 + (a.bailado ?? pro.overall) * 0.32 + (a.cortejo ?? pro.overall) * 0.3;
    case 'coreografo':
      return (a.impactoVisual ?? pro.overall) * 0.4 + (a.teatralidade ?? pro.overall) * 0.35 + (a.usoTripe ?? pro.overall) * 0.25;
    case 'diretor_carnaval':
      return (a.organizacao ?? pro.overall) * 0.38 + (a.gestaoTempo ?? pro.overall) * 0.32 + (a.comandoComunidade ?? pro.overall) * 0.3;
  }
}

export function getProfessionalReputation(pro: Professional): number {
  if (typeof pro.reputation === 'number') {
    return Math.max(20, Math.min(100, Math.round(pro.reputation)));
  }
  return Math.max(25, Math.min(99, pro.overall + (pro.isHistorical ? 4 : 0)));
}

/**
 * Atualiza a reputação de mercado e o boletim técnico de cada profissional com base
 * tanto na colocação da escola quanto nas NOTAS EXATAS do seu quesito na apuração.
 */
export function updateProfessionalsReputationFromResults(
  professionals: Record<string, Professional>,
  divisions: Record<DivisionId, Division>,
  currentResults: Partial<Record<DivisionId, SchoolParadeResult[]>>,
  year: number
): Record<string, Professional> {
  const resultBySchool = new Map<
    string,
    { result: SchoolParadeResult; total: number; tier: number; divShort: string; city: CityId }
  >();

  for (const [divId, list] of Object.entries(currentResults)) {
    if (!list || list.length === 0) continue;
    const div = divisions[divId as DivisionId];
    if (!div) continue;
    for (const r of list) {
      resultBySchool.set(r.schoolId, {
        result: r,
        total: list.length,
        tier: div.tier,
        divShort: div.shortName,
        city: div.city,
      });
    }
  }

  const next: Record<string, Professional> = {};
  for (const [id, p] of Object.entries(professionals)) {
    const curRep = getProfessionalReputation(p);
    const info = p.schoolId ? resultBySchool.get(p.schoolId) : undefined;
    if (!info) {
      // Sem escola: leve resfriamento de mercado (-1)
      next[id] = { ...p, reputation: Math.max(25, curRep - (curRep > 70 ? 1 : 0)) };
      continue;
    }

    const segEval = evaluateSegmentSeasonPerformance(
      p.role,
      info.result,
      info.total,
      Math.ceil(info.total * 0.5),
      info.city
    );

    let delta = 0;
    const tierWeight = info.tier === 1 ? 1.4 : info.tier === 2 ? 1.0 : 0.7;
    if (info.result.status === 'champion') delta += Math.round(4 * tierWeight);
    else if (info.result.status === 'promoted') delta += Math.round(3 * tierWeight);
    else if (info.result.rank <= 3) delta += Math.round(2 * tierWeight);
    else if (info.result.rank <= Math.ceil(info.total * 0.45)) delta += 1;
    else if (info.result.status === 'relegated') delta -= Math.round(4 * tierWeight);
    else if (info.result.rank >= Math.ceil(info.total * 0.8)) delta -= 1;

    // Impacto direto das notas do PRÓPRIO quesito na reputação de mercado!
    if (segEval.gabaritou) {
      delta += Math.round(4 * tierWeight);
    } else if (segEval.avgTenthsLostPerQuesito <= 1.0) {
      delta += 2;
    } else if (segEval.avgTenthsLostPerQuesito >= 4.5) {
      delta -= Math.round(4 * tierWeight);
    } else if (segEval.avgTenthsLostPerQuesito >= 2.5) {
      delta -= 2;
    }
    if (segEval.incidentHeat >= 2) delta -= 2;

    // Evolução sutil de overall por desempenho real na avenida (talentos jovens sobem; desgaste de idade/má fase reduz)
    let nextOverall = p.overall;
    if (segEval.gabaritou && p.age <= 54 && p.overall < 97 && Math.random() < 0.45) {
      nextOverall = Math.min(98, p.overall + 1);
    } else if (segEval.avgTenthsLostPerQuesito >= 5.0 && p.age >= 64 && p.overall > 60 && Math.random() < 0.35) {
      nextOverall = Math.max(58, p.overall - 1);
    }

    // Evolução dinâmica de afinidade: segmentos podem criar ou perder vínculo com a escola conforme resultados
    let nextAffinity = [...(p.affinitySchoolIds ?? [])];
    const hasAffHere = nextAffinity.includes(info.result.schoolId);
    if (!hasAffHere) {
      const bondChance =
        info.result.status === 'champion'
          ? 0.62
          : segEval.gabaritou
            ? 0.45
            : info.result.status === 'promoted' || info.result.rank <= 3
              ? 0.34
              : segEval.performanceScore >= 18
                ? 0.16
                : 0;
      if (bondChance > 0 && Math.random() < bondChance) {
        nextAffinity.push(info.result.schoolId);
      }
    } else if (
      (info.result.status === 'relegated' && Math.random() < 0.42) ||
      (segEval.verdict === 'critico' && Math.random() < 0.35)
    ) {
      nextAffinity = nextAffinity.filter((sid) => sid !== info.result.schoolId);
    }

    next[id] = {
      ...p,
      overall: nextOverall,
      reputation: clamp(curRep + delta, 20, 100),
      affinitySchoolIds: nextAffinity,
      lastResultLabel: `${info.result.rank}º · ${info.divShort} (${year})`,
      lastQuesitoNote: segEval.quesitoNote,
      lastPerformanceScore: segEval.performanceScore,
      lastVerdict: segEval.verdict,
    };
  }
  return next;
}

/**
 * Calcula a cotação real de contratação e a decisão multifatorial do segmento
 * considerando reputação da escola, divisão/vitrine, finanças/crise, último resultado,
 * identificação/rivalidade, concorrência de outras escolas e inflação de mercado.
 */
export function evaluateContractQuote(
  pro: Professional,
  targetSchool: School,
  schools: Record<string, School>,
  priceIndex = 1,
  options?: {
    divisions?: Record<DivisionId, Division>;
    councils?: GameState['councils'];
    marketHeatIndex?: number;
    offerBoostPct?: number; // ex: 0 (pedida padrão) ou 18 (+18% oferta agressiva)
  }
): NegotiationQuote {
  const hasAffinity = pro.affinitySchoolIds.includes(targetSchool.id);
  const currentSchool = pro.schoolId ? schools[pro.schoolId] : null;
  const isFromRival =
    Boolean(currentSchool && targetSchool.rivals.includes(currentSchool.id)) ||
    pro.affinitySchoolIds.some((affId) => targetSchool.rivals.includes(affId));

  const marketHeatIndex = Math.max(0.92, Math.min(1.85, options?.marketHeatIndex ?? 1));
  const offerBoostPct = Math.max(0, Math.min(45, options?.offerBoostPct ?? 0));
  const competingInterestCount = Math.max(0, pro.competingInterestCount ?? 0);

  const targetDiv = options?.divisions?.[targetSchool.divisionId];
  const currentDiv = currentSchool && options?.divisions ? options.divisions[currentSchool.divisionId] : null;

  const targetCouncil = targetDiv ? options?.councils?.[targetDiv.leagueId] : undefined;
  const currentCouncil = currentDiv ? options?.councils?.[currentDiv.leagueId] : undefined;
  const targetInHolding = Boolean(
    targetCouncil?.eliteHolding?.members.some((m) => m.schoolId === targetSchool.id)
  );
  const currentInHolding = Boolean(
    currentSchool && currentCouncil?.eliteHolding?.members.some((m) => m.schoolId === currentSchool.id)
  );
  const targetPresRel = targetCouncil?.president?.relationsBySchool?.[targetSchool.id] ?? 55;
  const currentPresRel =
    currentSchool ? (currentCouncil?.president?.relationsBySchool?.[currentSchool.id] ?? 55) : 55;

  // Consideração / respaldo político real da agremiação na liga
  const targetConsideracao = clamp(
    Math.round(
      (targetSchool.politicalInfluence ?? 55) * 0.62 +
        targetPresRel * 0.38 +
        (targetInHolding ? 12 : 0) +
        (targetSchool.patronId ? 5 : 0)
    ),
    15,
    100
  );
  const currentConsideracao = currentSchool
    ? clamp(
        Math.round(
          (currentSchool.politicalInfluence ?? 55) * 0.62 +
            currentPresRel * 0.38 +
            (currentInHolding ? 12 : 0) +
            (currentSchool.patronId ? 5 : 0)
        ),
        15,
        100
      )
    : 45;

  // Estatura composta da agremiação (porte + prestígio + consideração + grupo + comunidade)
  const targetStature = clamp(
    Math.round(
      targetSchool.prestige * 0.42 +
        targetConsideracao * 0.22 +
        targetSchool.community * 0.16 +
        Math.min(12, targetSchool.historicalTitles * 1.8) +
        (targetDiv ? (6 - targetDiv.tier) * 4.2 : 8) +
        (targetSchool.patronId ? 5 : 0) +
        (targetInHolding ? 8 : 0)
    ),
    18,
    100
  );
  const currentStature = currentSchool
    ? clamp(
        Math.round(
          currentSchool.prestige * 0.42 +
            currentConsideracao * 0.22 +
            currentSchool.community * 0.16 +
            Math.min(12, currentSchool.historicalTitles * 1.8) +
            (currentDiv ? (6 - currentDiv.tier) * 4.2 : 8) +
            (currentSchool.patronId ? 5 : 0) +
            (currentInHolding ? 8 : 0)
        ),
        18,
        100
      )
    : 0;

  let mult = 1.0;
  const notes: string[] = [];
  const factors: ContractDecisionFactor[] = [];

  // 1. Peso institucional e porte da escola
  const schoolWeight =
    targetSchool.prestige +
    Math.min(14, targetSchool.historicalTitles * 2) +
    (targetSchool.patronId ? 5 : 0) +
    (targetInHolding ? 6 : 0);

  if (schoolWeight >= 96 && !hasAffinity) {
    mult *= 1.18;
    notes.push('Peso de escola gigante (+18%)');
  } else if (schoolWeight >= 84 && !hasAffinity) {
    mult *= 1.10;
    notes.push('Peso de escola grande (+10%)');
  } else if (schoolWeight <= 52 && pro.overall <= 74) {
    mult *= 0.88;
    notes.push('Adequação a escola menor (-12%)');
  }

  // 2. Identificação vs Rivalidade — DINHEIRO É PRIORIDADE ("quem der mais, leva")
  const isPoaching = Boolean(currentSchool && currentSchool.id !== targetSchool.id);
  let acceptance = isPoaching ? 54 : 62;
  if (hasAffinity) {
    mult *= 0.94;
    acceptance += 9;
    notes.push('Afinidade com a escola (-6%)');
    factors.push({
      label: 'Afinidade com a escola',
      impact: 'positive',
      detail: 'Criou afinidade com a escola, mas a decisão continua guiada pelo maior salário.',
    });
  } else if (isFromRival) {
    mult *= 1.24;
    acceptance -= 10;
    notes.push('Rivalidade direta (+24%)');
    factors.push({
      label: 'Rivalidade direta',
      impact: 'negative',
      detail: 'Exige proposta salarial mais gorda (+24%) para cruzar a rivalidade — mas aceita se pagar mais.',
    });
  }

  // 3. Ponte aérea RJ-SP
  if (pro.cityOrigin !== targetSchool.city && !hasAffinity) {
    mult *= 1.12;
    acceptance -= 4;
    notes.push('Ponte aérea RJ-SP (+12%)');
    factors.push({
      label: 'Mudança de cidade',
      impact: 'negative',
      detail: `Origem ${pro.cityOrigin} exige compensação logística (+12%).`,
    });
  }

  // 4. Reputação e consideração da escola vs fama de mercado do profissional
  const proReputation = getProfessionalReputation(pro);
  const effectiveSchoolRep = clamp(
    Math.round(
      targetSchool.prestige * 0.72 +
        targetConsideracao * 0.28 +
        Math.min(7, targetSchool.historicalTitles) +
        (targetSchool.lastSeasonMovement === 'promoted' ? 3 : 0) -
        (targetSchool.lastSeasonMovement === 'relegated' ? 7 : 0)
    ),
    15,
    100
  );
  const gap = Math.max(pro.overall, proReputation) - effectiveSchoolRep;
  let isReluctant = false;
  let blockedByLowReputation = false;

  if (gap >= 28 && !hasAffinity && offerBoostPct < 20) {
    mult *= 1.48;
    isReluctant = true;
    blockedByLowReputation = true;
    acceptance -= 22;
    notes.push(`Exige salário alto para Rep. ${proReputation}`);
    factors.push({
      label: 'Reputação vs Dinheiro',
      impact: 'negative',
      detail: `Escola (${effectiveSchoolRep}) abaixo da fama do segmento (${proReputation}): só fecha mediante oferta salarial muito agressiva.`,
    });
  } else if (gap >= 14 && !hasAffinity) {
    mult *= 1.26;
    isReluctant = true;
    acceptance -= Math.round((gap - 10) * 1.1);
    notes.push(`Ágio financeiro por patamar (+26%)`);
    factors.push({
      label: 'Patamar da escola',
      impact: 'negative',
      detail: `Cobra ágio salarial para assinar com escola de prestígio ${effectiveSchoolRep} (Rep. ${proReputation}).`,
    });
  } else if (effectiveSchoolRep >= proReputation + 4) {
    acceptance += 12;
    factors.push({
      label: 'Vitrine de escola grande',
      impact: 'positive',
      detail: `Prestígio alto (${effectiveSchoolRep}) e poder financeiro seduzem o profissional.`,
    });
  } else {
    factors.push({
      label: 'Patamar compatível',
      impact: 'neutral',
      detail: `Patamar compatível (escola ${effectiveSchoolRep} vs mercado ${proReputation}).`,
    });
  }

  // 4b. Consideração política na liga, Holding Secreta e força da comunidade
  if (targetInHolding) {
    acceptance += 9;
    factors.push({
      label: 'Holding Secreta',
      impact: 'positive',
      detail: 'Escola do núcleo da elite garante vitrine e forte atratividade financeira.',
    });
  } else if (targetConsideracao >= 76) {
    acceptance += 5;
  } else if (targetConsideracao <= 42 && !hasAffinity) {
    acceptance -= 5;
  }

  if (targetSchool.community >= 86) {
    acceptance += 4;
  }

  // 5. Dinâmica de Grupo, Porte e Ambição: segmentos de escolas pequenas SEMPRE desejam saltar para escolas grandes!
  if (currentSchool && currentSchool.id !== targetSchool.id) {
    const tierJump = (currentDiv?.tier ?? 3) - (targetDiv?.tier ?? 3); // >0 sobe grupo, <0 desce grupo
    const statureJump = targetStature - currentStature;
    const hasAffinityAtCurrent = pro.affinitySchoolIds.includes(currentSchool.id);

    if (tierJump >= 1 || statureJump >= 10) {
      // Segmento de escola pequena / grupo inferior SEMPRE deseja ir para escola grande — rescinde facilmente!
      const temptationBonus = clamp(
        Math.round(
          20 +
            tierJump * 11 +
            Math.max(0, statureJump - 6) * 0.45 +
            (targetInHolding && !currentInHolding ? 8 : 0)
        ),
        20,
        42
      );
      acceptance += temptationBonus;
      notes.push(
        tierJump >= 1
          ? `Desejo de subir de grupo (+${tierJump} divisão · rescisão fácil)`
          : 'Desejo de ir para escola grande (rescisão fácil)'
      );
      factors.push({
        label: 'Desejo de escola grande',
        impact: 'positive',
        detail: `Segmentos de escolas menores (${currentSchool.shortName}) sempre ambicionam saltar para escolas maiores (${targetSchool.shortName}) e rescindem contrato facilmente por dinheiro.`,
      });

      // Afinidade na escola atual pesa muito pouco frente ao dinheiro e à vitrine de uma escola grande
      if (hasAffinityAtCurrent) {
        acceptance -= 6;
        factors.push({
          label: 'Afinidade na escola atual',
          impact: 'neutral',
          detail: `Tem afinidade com ${currentSchool.shortName}, mas cede facilmente a uma oferta financeira maior.`,
        });
      }
      if (pro.contractYears >= 2) {
        acceptance -= 3; // contrato vigente quase não impede rescisão repentina por escola maior!
      }
    } else if (tierJump <= -1 || (currentInHolding && !targetInHolding && statureJump <= -10)) {
      // Segmento de escola grande / grupo superior só aceita descer se o salário for MUITO maior!
      const tierDrop = Math.max(1, -tierJump);
      const famePenalty = proReputation >= 84 ? 16 : proReputation >= 76 ? 10 : 5;
      if (!hasAffinity) {
        acceptance -= tierDrop * 10 + famePenalty;
        mult *= 1 + tierDrop * 0.20 + (proReputation >= 82 ? 0.14 : 0);
        isReluctant = true;
        notes.push(`Exige salário alto para descer de grupo (Rep. ${proReputation})`);
        factors.push({
          label: 'Queda de grupo / exigência salarial',
          impact: 'negative',
          detail: `Sair do ${currentDiv?.shortName ?? 'grupo superior'} para a ${targetSchool.shortName} exige proposta financeira muito acima do atual.`,
        });
      }
    } else if (pro.contractYears >= 2 && !hasAffinity) {
      acceptance -= 4;
    }
  } else if (targetDiv) {
    if (targetDiv.tier === 1) {
      acceptance += 10;
      factors.push({
        label: 'Vitrine do Grupo Especial',
        impact: 'positive',
        detail: `${targetDiv.shortName} garante visibilidade máxima e maiores salários.`,
      });
    } else if (targetDiv.tier >= 2 && proReputation >= 78 && !hasAffinity) {
      const tierMismatch = (targetDiv.tier - 1) * (proReputation >= 86 ? 10 : 7);
      if (effectiveSchoolRep < proReputation - 5 || targetDiv.tier >= 3) {
        acceptance -= tierMismatch;
        mult *= 1 + (targetDiv.tier - 1) * 0.14;
        isReluctant = true;
        notes.push(`Segmento caro para ${targetDiv.shortName}`);
        factors.push({
          label: 'Fama vs grupo inferior',
          impact: 'negative',
          detail: `Profissional renomado (Rep. ${proReputation}) exige oferta salarial elevada para fechar com o ${targetDiv.shortName}.`,
        });
      }
    }
  }

  // 6. Saúde financeira, crise e projeto esportivo (último resultado / patrono)
  if (targetSchool.financialCrisis && !targetSchool.financialCrisis.settled) {
    acceptance -= 18;
    mult *= 1.16;
    isReluctant = true;
    factors.push({
      label: 'Crise financeira',
      impact: 'negative',
      detail: 'Crise interna e atraso no barracão geram receio de calote.',
    });
  } else if (targetSchool.budget < 0) {
    acceptance -= 12;
    factors.push({
      label: 'Caixa negativo',
      impact: 'negative',
      detail: 'Contas no vermelho reduzem a confiança no projeto.',
    });
  } else if (targetSchool.patronId || targetSchool.budget >= targetSchool.annualRevenue * 0.6) {
    acceptance += 7;
    factors.push({
      label: 'Projeto financeiro',
      impact: 'positive',
      detail: targetSchool.patronId
        ? 'Respaldo de patrono e caixa forte garantem estrutura de ponta.'
        : 'Caixa saudável passa segurança para brigar por nota máxima.',
    });
  }

  if (targetSchool.lastRank > 0 && targetSchool.lastRank <= 3 && targetSchool.lastSeasonMovement !== 'relegated') {
    acceptance += 6;
  } else if (targetSchool.lastSeasonMovement === 'relegated') {
    acceptance -= 10;
    factors.push({
      label: 'Recém-rebaixada',
      impact: 'negative',
      detail: 'Queda recente pesa contra o atrativo esportivo da agremiação.',
    });
  }

  // 7. Valorização por desempenho recente na apuração + leilão / concorrência da IA
  if (pro.lastVerdict === 'gabaritou') {
    mult *= 1.20;
    notes.push('Gabaritou quesito (+20%)');
    factors.push({
      label: 'Alta pós-apuração',
      impact: 'negative',
      detail: 'Gabaritou o quesito e está supervalorizado na janela (+20%).',
    });
  } else if (pro.lastVerdict === 'excelente') {
    mult *= 1.11;
    notes.push('Destaque na apuração (+11%)');
  }

  if (competingInterestCount > 0) {
    const compMult = 1 + Math.min(0.32, competingInterestCount * 0.11);
    mult *= compMult;
    acceptance -= Math.min(18, competingInterestCount * 6);
    notes.push(`${competingInterestCount} concorrente(s) na disputa (+${Math.round((compMult - 1) * 100)}%)`);
    factors.push({
      label: 'Concorrência aquecida',
      impact: 'negative',
      detail: `${competingInterestCount} escola(s) da IA disputam o passe, elevando a pedida.`,
    });
  }

  // 8. Inflação macro + inflação do mercado de segmentos (guerras de propostas)
  const effectiveIndex = getEffectiveStaffPriceIndex(priceIndex, marketHeatIndex);
  const marketInflationPct = Math.round((marketHeatIndex - 1) * 100);
  if (marketInflationPct >= 4) {
    notes.push(`Mercado inflacionado (+${marketInflationPct}%)`);
  }
  if (Math.abs(priceIndex - 1) >= 0.04) {
    notes.push(`Inflação geral (${priceIndex >= 1 ? '+' : ''}${Math.round((priceIndex - 1) * 100)}%)`);
  }

  // 9. REGRA DE OURO DO MERCADO: "Quem der mais, leva!" — Diferencial salarial domina a decisão
  const baseDemanded = Math.max(
    4000,
    Math.round((pro.salary * mult * effectiveIndex) / 1000) * 1000
  );
  const demandedSalary =
    offerBoostPct > 0
      ? Math.round((baseDemanded * (1 + offerBoostPct / 100)) / 1000) * 1000
      : baseDemanded;

  const salaryLiftPct = pro.salary > 0 ? Math.round(((demandedSalary - pro.salary) / pro.salary) * 100) : 0;
  if (salaryLiftPct >= 10) {
    const moneyDominance = Math.min(48, Math.round(salaryLiftPct * 1.15));
    acceptance += moneyDominance;
    factors.push({
      label: `Dinheiro fala mais alto (+${salaryLiftPct}%)`,
      impact: 'positive',
      detail: `Quem der mais leva: salto salarial de +${salaryLiftPct}% frente ao contrato atual acelera a assinatura.`,
    });
  }

  if (offerBoostPct > 0) {
    const boostPoints = Math.round(offerBoostPct * 1.35);
    acceptance += boostPoints;
    if (offerBoostPct >= 20) blockedByLowReputation = false;
    factors.push({
      label: `Oferta agressiva (+${offerBoostPct}%)`,
      impact: 'positive',
      detail: `Proposta acima do mercado (+${offerBoostPct}%) atropela resistências e facilita rescisão imediata.`,
    });
  }

  const buyoutFee =
    currentSchool && currentSchool.id !== targetSchool.id
      ? Math.round((pro.salary * effectiveIndex * 0.42 * Math.max(1, pro.contractYears)) / 1000) * 1000
      : 0;

  // Compressão logística sensível ao dinheiro e ao salto para escolas maiores
  const logit = (acceptance - 48) / 23;
  const acceptanceChance = clamp(Math.round(8 + 90 / (1 + Math.exp(-logit))), 8, 98);
  if (acceptanceChance < 55) isReluctant = true;

  return {
    demandedSalary,
    buyoutFee,
    totalUpfrontCost: demandedSalary + buyoutFee,
    hasAffinity,
    isFromRival,
    isReluctant,
    proReputation,
    acceptanceChance,
    blockedByLowReputation,
    marketInflationPct,
    competingInterestCount,
    offerBoostPct,
    factors,
    reason: notes.length > 0 ? notes.join(' · ') : 'Proposta padrão de mercado',
  };
}

/**
 * Avalia a pedida de aumento salarial de um segmento na hora de RENOVAR contrato,
 * baseada no desempenho na apuração, inflação do mercado e interesse de rivais.
 */
export function evaluateRenewalQuote(
  pro: Professional,
  school: School,
  state: GameState,
  years: number
): RenewalQuote {
  const heat = getStaffMarketHeat(state);
  const marketInflationPct = Math.round((heat.inflationIndex - 1) * 100);
  const hasAffinity = pro.affinitySchoolIds.includes(school.id);
  const competingInterestCount = Math.max(0, pro.competingInterestCount ?? 0);
  const factors: ContractDecisionFactor[] = [];

  let raisePct = 0;

  // 1. Impacto direto do resultado na apuração
  if (pro.lastVerdict === 'gabaritou') {
    raisePct += 26;
    factors.push({
      label: 'Gabaritou na apuração',
      impact: 'negative',
      detail: `${pro.lastQuesitoNote ?? 'Nota máxima no quesito'} — exige grande valorização (+26%).`,
    });
  } else if (pro.lastVerdict === 'excelente') {
    raisePct += 16;
    factors.push({
      label: 'Ótima apuração',
      impact: 'negative',
      detail: `${pro.lastQuesitoNote ?? 'Destaque técnico'} — pede reajuste relevante (+16%).`,
    });
  } else if (pro.lastVerdict === 'estavel') {
    raisePct += 6;
    factors.push({
      label: 'Desempenho estável',
      impact: 'neutral',
      detail: 'Pede correção salarial moderada (+6%).',
    });
  } else if (pro.lastVerdict === 'pressionado') {
    raisePct += 0;
    factors.push({
      label: 'Desempenho pressionado',
      impact: 'positive',
      detail: 'Sem força para exigir aumento após perda de décimos.',
    });
  } else if (pro.lastVerdict === 'critico') {
    raisePct -= 5;
    factors.push({
      label: 'Desempenho crítico',
      impact: 'positive',
      detail: 'Aceita manter ou até reduzir pedida após apuração ruim.',
    });
  } else {
    // Sem histórico de apuração ainda (ano inicial): usa prestígio e overall
    raisePct += pro.overall >= 86 ? 10 : 4;
  }

  // 2. Resultado coletivo da escola
  if (school.lastRank === 1 || school.lastSeasonMovement === 'promoted') {
    raisePct += 7;
    factors.push({
      label: school.lastRank === 1 ? 'Campeã' : 'Acesso conquistado',
      impact: 'negative',
      detail: 'Bônus de valorização pela campanha vitoriosa (+7%).',
    });
  } else if (school.lastRank > 0 && school.lastRank <= 3) {
    raisePct += 4;
  } else if (school.lastSeasonMovement === 'relegated' && pro.lastVerdict !== 'gabaritou') {
    raisePct -= 8;
  }

  // 3. Concorrência e mercado inflacionado
  if (competingInterestCount > 0) {
    const compAdd = Math.min(24, competingInterestCount * 11);
    raisePct += compAdd;
    factors.push({
      label: 'Assédio de rivais',
      impact: 'negative',
      detail: `${competingInterestCount} escola(s) da IA sondam o profissional (+${compAdd}% na pedida).`,
    });
  }
  if (marketInflationPct >= 4) {
    const mAdd = Math.round(marketInflationPct * 0.55);
    raisePct += mAdd;
    factors.push({
      label: 'Mercado inflacionado',
      impact: 'negative',
      detail: `Inflação de salários do carnaval (+${marketInflationPct}%) pressiona a renovação (+${mAdd}%).`,
    });
  }

  // 4. Afinidade e duração mais longa dão leve desconto
  if (hasAffinity) {
    raisePct -= 6;
    factors.push({
      label: 'Identificação',
      impact: 'positive',
      detail: 'Carinho pela escola modera a pedida (-6%) e facilita permanência.',
    });
  }
  if (years >= 3) {
    raisePct -= 3;
  }

  raisePct = clamp(Math.round(raisePct), -8, 55);
  const demandedSalary = Math.max(
    4000,
    Math.round((pro.salary * (1 + raisePct / 100)) / 1000) * 1000
  );
  const raiseAmount = demandedSalary - pro.salary;
  const demandsRaise = raiseAmount > 0;

  // Chance de aceitar COM o aumento pedido vs SEM aumento (mantendo salário atual)
  const proRep = getProfessionalReputation(pro);
  const repGap = proRep - school.prestige;
  const hasCrisis = Boolean(school.financialCrisis && !school.financialCrisis.settled);

  let acceptWithRaise =
    94 +
    (hasAffinity ? 6 : 0) -
    (hasCrisis ? 20 : 0) -
    (school.lastSeasonMovement === 'relegated' && !hasAffinity ? 18 : 0) -
    (repGap >= 16 && !hasAffinity ? 14 : 0) -
    competingInterestCount * 5;

  let acceptWithoutRaise =
    (demandsRaise ? 62 - raisePct * 1.45 : 88) +
    (hasAffinity ? 18 : 0) -
    competingInterestCount * 14 -
    (pro.lastVerdict === 'gabaritou' ? 20 : pro.lastVerdict === 'excelente' ? 10 : 0) -
    (hasCrisis ? 16 : 0);

  acceptWithRaise = clamp(Math.round(acceptWithRaise), 28, 99);
  acceptWithoutRaise = clamp(Math.round(acceptWithoutRaise), 8, 95);

  const reason = demandsRaise
    ? `${pro.name} pede reajuste de +${raisePct}% (${formatCurrency(demandedSalary)}/ano) para renovar${pro.lastQuesitoNote ? ` após ${pro.lastQuesitoNote}` : ''}.`
    : `${pro.name} aceita renovar sem aumento (${formatCurrency(demandedSalary)}/ano).`;

  return {
    currentSalary: pro.salary,
    demandedSalary,
    raiseAmount,
    raisePct,
    demandsRaise,
    acceptChanceWithRaise: acceptWithRaise,
    acceptChanceWithoutRaise: acceptWithoutRaise,
    competingInterestCount,
    marketInflationPct,
    factors,
    reason,
  };
}

export function getSchoolPayroll(
  schoolId: string,
  professionals: Record<string, Professional>
): number {
  return Object.values(professionals)
    .filter((p) => p.schoolId === schoolId)
    .reduce((acc, p) => acc + p.salary, 0);
}

/**
 * Executa a IA avançada de mercado e gestão de segmentos entre temporadas:
 * 1. Audita cada segmento por suas notas exatas de quesito, incidentes de pista e expectativa da escola.
 * 2. Renova proativamente (inclusive antes do fim do contrato) destaques que gabaritaram ou trouxeram título/acesso.
 * 3. Demite ou encerra ciclo de segmentos abaixo do esperado (mesmo com contrato ativo em crises/perdas pesadas)
 *    e considera trocas de presidência (novo presidente reformula barracão/direção).
 * 4. Contrata reposições com scouting inteligente (atributos do cargo, forma no quesito, afinidade, cidade e orçamento).
 * 5. Executa assédio de mercado IA→Jogador e batalhas IA→IA (com cobertura de oferta/retenção).
 */
function getCarnavalescoMarketVisibilityScore(pro: Professional): number {
  return clamp(Math.round(pro.marketVisibility ?? pro.reputation ?? pro.overall), 15, 100);
}

function isDemandingSchoolForCarnavalesco(school: School, div?: Division): boolean {
  return Boolean((div && div.tier === 1) || school.prestige >= 80);
}

function isCarnavalescoBlockedByLowVisibility(
  pro: Professional,
  school: School,
  div?: Division
): boolean {
  if (pro.role !== 'carnavalesco') return false;
  if (!isDemandingSchoolForCarnavalesco(school, div)) return false;
  const vis = getCarnavalescoMarketVisibilityScore(pro);
  const hasAffinity = pro.affinitySchoolIds.includes(school.id);
  if (pro.visibilityTrend === 'em_baixa' && (!hasAffinity || vis < 50)) return true;
  if (vis < (hasAffinity ? 48 : 54)) return true;
  return false;
}

export function runOffseasonMarketAI(
  year: number,
  schools: Record<string, School>,
  divisions: Record<DivisionId, Division>,
  professionals: Record<string, Professional>,
  relegatedSchoolIds: Set<string>,
  playerSchoolId: string | null,
  protectedProId: string | null = null,
  previousResults?: Partial<Record<DivisionId, SchoolParadeResult[]>>,
  priceIndex = 1,
  newPresidentSchoolIds?: Set<string>,
  previousMarketHeat?: StaffMarketHeatState,
  councils?: GameState['councils'],
  protectedSchoolId: string | null = null
): {
  updatedPros: Record<string, Professional>;
  news: MarketNewsItem[];
  poachOffers: StaffPoachOffer[];
  decisions: AiStaffDecision[];
  nextMarketHeat: StaffMarketHeatState;
} {
  const updatedPros: Record<string, Professional> = {};
  for (const [id, p] of Object.entries(professionals)) {
    updatedPros[id] = { ...p, age: p.age + 1, competingInterestCount: 0 };
  }
  const protectedCarnSchoolId =
    protectedSchoolId ??
    (protectedProId ? updatedPros[protectedProId]?.schoolId ?? null : null);

  const news: MarketNewsItem[] = [];
  const poachOffers: StaffPoachOffer[] = [];
  const decisions: AiStaffDecision[] = [];
  const prevHeatIndex = previousMarketHeat?.inflationIndex ?? 1.0;
  let biddingWarsCount = 0;
  const roleHeatCounter: Partial<Record<StaffRole, number>> = {};
  const safeIdx = getEffectiveStaffPriceIndex(priceIndex, prevHeatIndex);
  const expectedRankBySchool = buildExpectedRankMap(schools, divisions);

  // Mapeia resultados completos da apuração anterior por escola (incluindo notas por quesito e incidentes)
  const fullResultMap = new Map<
    string,
    { result: SchoolParadeResult; total: number; city: CityId }
  >();
  if (previousResults) {
    for (const [divId, list] of Object.entries(previousResults)) {
      if (!list || list.length === 0) continue;
      const div = divisions[divId as DivisionId];
      for (const r of list) {
        fullResultMap.set(r.schoolId, {
          result: r,
          total: list.length,
          city: div?.city ?? schools[r.schoolId]?.city ?? 'RJ',
        });
      }
    }
  }

  // Guarda avaliações por profissional para uso no scouting e assédio
  const segEvalByProId = new Map<string, SegmentSeasonEvaluation>();
  // Evita que uma escola recontrate na mesma janela alguém que ela acabou de demitir
  const dismissedBySchoolRole = new Set<string>();

  // 1. Auditoria individual por segmento: rescisões, demissões por resultado e renovações por mérito
  for (const pro of Object.values(updatedPros)) {
    if (!pro.schoolId) continue;
    if (protectedProId && pro.id === protectedProId) {
      pro.contractYears = Math.max(1, pro.contractYears);
      continue;
    }
    // Se acabou de renovar contrato na janela pós-apuração da temporada encerrada, preserva o novo vínculo!
    if (pro.renewedInYear === year - 1) {
      pro.contractYears = Math.max(1, pro.contractYears);
      continue;
    }
    const school = schools[pro.schoolId];
    if (!school) continue;
    const div = divisions[school.divisionId];
    const hasAffinity = pro.affinitySchoolIds.includes(school.id);
    const prevInfo = fullResultMap.get(school.id);
    const prevRes = prevInfo?.result;
    const isPlayerPro = pro.schoolId === playerSchoolId;
    const expectedRank = expectedRankBySchool.get(school.id) ?? Math.ceil((prevInfo?.total ?? 10) / 2);

    const segEval = prevInfo
      ? evaluateSegmentSeasonPerformance(
          pro.role,
          prevInfo.result,
          prevInfo.total,
          expectedRank,
          prevInfo.city
        )
      : null;
    if (segEval) {
      segEvalByProId.set(pro.id, segEval);
      pro.lastQuesitoNote = segEval.quesitoNote;
    }

    // 1a. Rescisão unilateral por rebaixamento (vale para JOGADOR e IA!)
    if (relegatedSchoolIds.has(school.id) && !hasAffinity) {
      const quitChance = isPlayerPro
        ? pro.overall >= 82
          ? 0.42
          : 0.16
        : pro.salary > div.baseBudget * 0.12
          ? 0.70
          : segEval && segEval.gabaritou
            ? 0.55 // quem gabaritou numa escola rebaixada quer sair para a elite
            : 0.28;
      if (Math.random() < quitChance) {
        const reason = segEval?.gabaritou
          ? `Rescindiu após rebaixamento mesmo tendo gabaritado (${segEval.quesitoNote}).`
          : `Deixou o cargo após o descenso de ${school.shortName}.`;
        pro.lastDecisionSummary = reason;
        decisions.push({
          schoolId: school.id,
          role: pro.role,
          action: 'expired',
          proId: pro.id,
          proName: pro.name,
          reason,
          quesitoNote: segEval?.quesitoNote,
        });
        news.push({
          id: `news_rel_${year}_${pro.id}`,
          year,
          city: school.city,
          type: 'release',
          headline: `${pro.name} rescinde com a ${school.shortName} após rebaixamento`,
          detail: `${STAFF_ROLE_LABELS[pro.role]} (OVR ${pro.overall}) deixou o cargo após o descenso e está livre no mercado.`,
        });
        pro.schoolId = null;
        pro.contractYears = 0;
        continue;
      }
    }

    // 1b. Estrela frustrada pede desligamento em campanha muito ruim (JOGADOR e IA)
    if (
      prevRes &&
      prevInfo &&
      prevRes.rank >= Math.ceil(prevInfo.total * 0.85) &&
      !hasAffinity &&
      pro.overall >= 85 &&
      (!segEval || segEval.performanceScore < 20) &&
      Math.random() < (isPlayerPro ? 0.16 : 0.24)
    ) {
      const reason = `Pediu desligamento insatisfeito com o ${prevRes.rank}º lugar.`;
      pro.lastDecisionSummary = reason;
      decisions.push({
        schoolId: school.id,
        role: pro.role,
        action: 'expired',
        proId: pro.id,
        proName: pro.name,
        reason,
        quesitoNote: segEval?.quesitoNote,
      });
      news.push({
        id: `news_bad_${year}_${pro.id}`,
        year,
        city: school.city,
        type: 'release',
        headline: `${pro.name} pede desligamento da ${school.shortName}`,
        detail: `Insatisfeito com o ${prevRes.rank}º lugar, o ${STAFF_ROLE_LABELS[pro.role]} rescindiu contrato.`,
      });
      pro.schoolId = null;
      pro.contractYears = 0;
      continue;
    }

    // Avança 1 ano de contrato
    if (pro.contractYears > 0) {
      pro.contractYears -= 1;
    }

    // Para a escola controlada pelo jogador, não executamos demissão/renovação automática da IA
    if (isPlayerPro) continue;

    const hadPresidentChange = Boolean(newPresidentSchoolIds?.has(school.id));
    const maxRoleSalary = Math.max(
      div.baseBudget * 0.16,
      school.annualRevenue * 0.19 * safeIdx
    );

    // 1c. DEMISSÃO ATIVA POR RESULTADO (IA troca segmento mesmo com contrato vigente se rendeu mal!)
    if (segEval && pro.contractYears >= 1) {
      let fireChance = 0;
      if (segEval.verdict === 'critico') {
        fireChance = 0.62;
      } else if (segEval.verdict === 'pressionado') {
        fireChance = segEval.expectationDelta <= -3 ? 0.36 : 0.18;
      }
      if (segEval.incidentHeat >= 2.2) {
        fireChance += 0.22;
      }
      if (relegatedSchoolIds.has(school.id) && !segEval.gabaritou) {
        fireChance += 0.30;
      }
      // Novo presidente tende a reformular Carnavalesco e Diretor de Carnaval se não brilharam
      if (
        hadPresidentChange &&
        (pro.role === 'carnavalesco' || pro.role === 'diretor_carnaval') &&
        segEval.verdict !== 'gabaritou' &&
        segEval.verdict !== 'excelente'
      ) {
        fireChance += 0.34;
      }
      // Ídolo da escola tem blindagem parcial, e campeã/gabarito quase nunca demite
      if (hasAffinity) fireChance *= 0.52;
      if (segEval.gabaritou || prevRes?.status === 'champion') fireChance = 0;
      // Escola muito sem caixa evita rescindir contrato longo com multa alta
      if (school.budget < 0 && pro.contractYears >= 2 && segEval.verdict !== 'critico') {
        fireChance *= 0.45;
      }

      if (fireChance > 0 && Math.random() < clamp(fireChance, 0, 0.90)) {
        const fireReason = segEval.incidentReason
          ? `Demitido após ${segEval.incidentReason} e ${segEval.quesitoNote} (${segEval.rank}º lugar).`
          : hadPresidentChange && (pro.role === 'carnavalesco' || pro.role === 'diretor_carnaval')
            ? `Dispensado na reformulação da nova presidência após ${segEval.rank}º lugar (${segEval.quesitoNote}).`
            : `Demitido por desempenho abaixo da meta (${segEval.quesitoNote} · ${segEval.rank}º lugar).`;

        pro.lastDecisionSummary = fireReason;
        dismissedBySchoolRole.add(`${school.id}:${pro.id}`);
        decisions.push({
          schoolId: school.id,
          role: pro.role,
          action: 'dismissed',
          proId: pro.id,
          proName: pro.name,
          reason: fireReason,
          quesitoNote: segEval.quesitoNote,
        });

        if (div.tier <= 2 || pro.overall >= 82) {
          news.push({
            id: `news_fire_ai_${year}_${pro.id}`,
            year,
            city: school.city,
            type: 'release',
            headline: `${school.shortName} dispensa ${pro.name} após apuração de ${year - 1}`,
            detail: `${STAFF_ROLE_LABELS[pro.role]} deixou o cargo — ${fireReason}`,
          });
        }
        pro.schoolId = null;
        pro.contractYears = 0;
        continue;
      }
    }

    // 1d. RENOVAÇÃO ANTECIPADA POR MÉRITO (IA blinda destaques que gabaritaram ou venceram!)
    if (
      segEval &&
      pro.contractYears === 1 &&
      (segEval.verdict === 'gabaritou' ||
        segEval.verdict === 'excelente' ||
        prevRes?.status === 'champion' ||
        prevRes?.status === 'promoted')
    ) {
      const earlyRenewChance =
        segEval.verdict === 'gabaritou'
          ? 0.78
          : prevRes?.status === 'champion'
            ? 0.72
            : 0.48;
      const meritRaiseMult =
        segEval.verdict === 'gabaritou'
          ? 1.12
          : prevRes?.status === 'champion'
            ? 1.10
            : 1.06;
      const nextSalary = Math.max(
        pro.salary,
        Math.round((pro.salary * meritRaiseMult * (1 + (safeIdx - 1) * 0.25)) / 1000) * 1000
      );
      if (nextSalary <= maxRoleSalary && Math.random() < earlyRenewChance) {
        const nextYears = segEval.verdict === 'gabaritou' || prevRes?.status === 'champion' ? 3 : 2;
        pro.salary = nextSalary;
        pro.contractYears = nextYears;
        const renewReason =
          segEval.verdict === 'gabaritou'
            ? `Renovação antecipada por ${nextYears} anos após gabaritar (${segEval.quesitoNote}).`
            : prevRes?.status === 'champion'
              ? `Renovado por ${nextYears} anos após conquista do título (${segEval.quesitoNote}).`
              : `Renovação antecipada por mérito após ${segEval.rank}º lugar (${segEval.quesitoNote}).`;
        pro.lastDecisionSummary = renewReason;
        decisions.push({
          schoolId: school.id,
          role: pro.role,
          action: 'renewed',
          proId: pro.id,
          proName: pro.name,
          reason: renewReason,
          quesitoNote: segEval.quesitoNote,
          newSalary: nextSalary,
          newContractYears: nextYears,
        });
        if ((div.tier === 1 && segEval.verdict === 'gabaritou') || (div.tier <= 2 && prevRes?.status === 'champion' && pro.role === 'carnavalesco')) {
          news.push({
            id: `news_renew_ai_${year}_${pro.id}`,
            year,
            city: school.city,
            type: 'signing',
            headline: `${school.shortName} renova com ${pro.name} por ${nextYears} anos`,
            detail: `${STAFF_ROLE_LABELS[pro.role]} valorizado (${formatCurrency(nextSalary)}/ano) — ${renewReason}`,
          });
        }
        continue;
      }
    }

    // 1e. FIM DE CONTRATO (contractYears === 0): IA decide renovar ou trocar com base nos resultados!
    if (pro.contractYears === 0) {
      let keepChance = 0.62;
      if (segEval) {
        switch (segEval.verdict) {
          case 'gabaritou':
            keepChance = 0.94;
            break;
          case 'excelente':
            keepChance = 0.86;
            break;
          case 'estavel':
            keepChance = 0.66;
            break;
          case 'pressionado':
            keepChance = 0.28;
            break;
          case 'critico':
            keepChance = 0.08;
            break;
        }
        if (prevRes?.status === 'champion') keepChance = Math.max(keepChance, 0.92);
        if (prevRes?.status === 'promoted') keepChance = Math.max(keepChance, 0.84);
      }
      if (hasAffinity) keepChance = Math.min(0.96, keepChance + 0.16);
      if (hadPresidentChange && (pro.role === 'carnavalesco' || pro.role === 'diretor_carnaval') && segEval?.verdict !== 'gabaritou') {
        keepChance *= 0.65;
      }

      const raiseFactor =
        segEval?.verdict === 'gabaritou'
          ? 1.14
          : segEval?.verdict === 'excelente' || (prevRes && prevRes.rank <= 3)
            ? 1.09
            : segEval?.verdict === 'pressionado'
              ? 0.96
              : 1.02;
      const demandedRenewal = Math.max(
        4000,
        Math.round((pro.salary * raiseFactor * (1 + (safeIdx - 1) * 0.2)) / 1000) * 1000
      );

      if (Math.random() < keepChance && demandedRenewal <= maxRoleSalary) {
        const renewYears =
          segEval && (segEval.verdict === 'gabaritou' || segEval.verdict === 'excelente')
            ? 2 + (Math.random() < 0.45 ? 1 : 0)
            : 1 + (Math.random() < 0.55 ? 1 : 0);
        pro.salary = demandedRenewal;
        pro.contractYears = renewYears;
        const renewReason = segEval
          ? `Contrato renovado por ${renewYears} ${renewYears === 1 ? 'ano' : 'anos'} (${segEval.quesitoNote} · ${segEval.rank}º lugar).`
          : `Contrato renovado pela diretoria por ${renewYears} ${renewYears === 1 ? 'ano' : 'anos'}.`;
        pro.lastDecisionSummary = renewReason;
        decisions.push({
          schoolId: school.id,
          role: pro.role,
          action: 'renewed',
          proId: pro.id,
          proName: pro.name,
          reason: renewReason,
          quesitoNote: segEval?.quesitoNote,
          newSalary: demandedRenewal,
          newContractYears: renewYears,
        });
      } else {
        const endReason =
          demandedRenewal > maxRoleSalary
            ? `Não renovou por pedida salarial acima do teto (${formatCurrency(demandedRenewal)}/ano).`
            : segEval && (segEval.verdict === 'critico' || segEval.verdict === 'pressionado')
              ? `Ciclo encerrado após desempenho abaixo do esperado (${segEval.quesitoNote} · ${segEval.rank}º lugar).`
              : `Fim de contrato sem acordo de renovação.`;
        pro.lastDecisionSummary = endReason;
        dismissedBySchoolRole.add(`${school.id}:${pro.id}`);
        decisions.push({
          schoolId: school.id,
          role: pro.role,
          action: segEval && (segEval.verdict === 'critico' || segEval.verdict === 'pressionado') ? 'dismissed' : 'expired',
          proId: pro.id,
          proName: pro.name,
          reason: endReason,
          quesitoNote: segEval?.quesitoNote,
        });
        if (div.tier <= 2 || pro.overall >= 84) {
          news.push({
            id: `news_exp_${year}_${pro.id}`,
            year,
            city: school.city,
            type: 'release',
            headline: `Fim de ciclo: ${pro.name} não renova com a ${school.shortName}`,
            detail: `${STAFF_ROLE_LABELS[pro.role]} entra livre no mercado — ${endReason}`,
          });
        }
        pro.schoolId = null;
        pro.contractYears = 0;
      }
    }
  }

  // 2. Scouting inteligente: escolas da IA preenchem vagas abertas priorizando necessidade técnica, forma recente e orçamento
  const cpuSchools = Object.values(schools)
    .filter((s) => s.id !== playerSchoolId)
    .sort((a, b) => {
      const ta = divisions[a.divisionId].tier;
      const tb = divisions[b.divisionId].tier;
      if (ta !== tb) return ta - tb;
      // Escolas recém-promovidas ou ricas com decepção recente se mexem com urgência no mercado
      const resA = fullResultMap.get(a.id)?.result;
      const resB = fullResultMap.get(b.id)?.result;
      const urgA = (a.lastSeasonMovement === 'promoted' ? 10 : 0) + (resA && resA.rank > (expectedRankBySchool.get(a.id) ?? 6) + 2 ? 6 : 0);
      const urgB = (b.lastSeasonMovement === 'promoted' ? 10 : 0) + (resB && resB.rank > (expectedRankBySchool.get(b.id) ?? 6) + 2 ? 6 : 0);
      return (
        b.prestige * 0.6 + (b.budget > 0 ? 14 : -10) + urgB -
        (a.prestige * 0.6 + (a.budget > 0 ? 14 : -10) + urgA)
      );
    });

  for (const school of cpuSchools) {
    const div = divisions[school.divisionId];
    for (const role of ALL_STAFF_ROLES) {
      if (role === 'carnavalesco' && protectedCarnSchoolId && school.id === protectedCarnSchoolId) {
        continue;
      }
      const current = Object.values(updatedPros).find(
        (p) => p.schoolId === school.id && p.role === role
      );
      if (current) continue;

      const maxAffordable =
        div.baseBudget *
        0.18 *
        (school.budget > div.baseBudget * 0.55 || school.patronId ? 1.24 : school.budget < 0 ? 0.85 : 1.0) *
        Math.max(0.9, safeIdx);

      const candidates = Object.values(updatedPros)
        .filter((p) => {
          if (p.schoolId !== null || p.role !== role) return false;
          if ((protectedProId && p.id === protectedProId) || p.id === 'pro_player_carnavalesco') return false;
          if (dismissedBySchoolRole.has(`${school.id}:${p.id}`)) return false;
          if (isCarnavalescoBlockedByLowVisibility(p, school, div)) return false;
          const quote = evaluateContractQuote(p, school, schools, priceIndex, {
            divisions,
            councils,
            marketHeatIndex: prevHeatIndex,
          });
          // Segmentos famosos / de alto patamar recusam propostas de grupos inferiores se a escola não compensar
          if (quote.blockedByLowReputation && div.tier >= 2) return false;
          if (quote.acceptanceChance < 26 && div.tier >= 2) return false;
          return quote.demandedSalary <= maxAffordable * 1.18;
        })
        .sort((a, b) => {
          const evalA = segEvalByProId.get(a.id);
          const evalB = segEvalByProId.get(b.id);
          const visBonusA =
            a.role === 'carnavalesco'
              ? (getCarnavalescoMarketVisibilityScore(a) - 64) * 0.35 +
                (a.visibilityTrend === 'em_alta' ? 10 : a.visibilityTrend === 'em_baixa' ? -11 : 0) +
                (a.lastDismissalType === 'contextual' && getCarnavalescoMarketVisibilityScore(a) >= 68 ? 6 : 0)
              : 0;
          const visBonusB =
            b.role === 'carnavalesco'
              ? (getCarnavalescoMarketVisibilityScore(b) - 64) * 0.35 +
                (b.visibilityTrend === 'em_alta' ? 10 : b.visibilityTrend === 'em_baixa' ? -11 : 0) +
                (b.lastDismissalType === 'contextual' && getCarnavalescoMarketVisibilityScore(b) >= 68 ? 6 : 0)
              : 0;
          const scoreA =
            a.overall * 0.72 +
            computeRoleAttributeFit(a, school, div) * 0.35 +
            getProfessionalReputation(a) * 0.28 +
            visBonusA +
            (evalA?.gabaritou ? 6 : evalA?.verdict === 'excelente' ? 3 : evalA?.verdict === 'critico' ? -4 : 0) +
            (a.affinitySchoolIds.includes(school.id) ? 9 : 0) +
            (a.cityOrigin === school.city ? 4 : 0);
          const scoreB =
            b.overall * 0.72 +
            computeRoleAttributeFit(b, school, div) * 0.35 +
            getProfessionalReputation(b) * 0.28 +
            visBonusB +
            (evalB?.gabaritou ? 6 : evalB?.verdict === 'excelente' ? 3 : evalB?.verdict === 'critico' ? -4 : 0) +
            (b.affinitySchoolIds.includes(school.id) ? 9 : 0) +
            (b.cityOrigin === school.city ? 4 : 0);
          return scoreB - scoreA;
        });

      // Fallback se o filtro de reputação/salário deixou sem opções (prioriza quem aceita a escola!)
      const chosen =
        candidates[0] ??
        Object.values(updatedPros)
          .filter(
            (p) =>
              p.schoolId === null &&
              p.role === role &&
              (!protectedProId || p.id !== protectedProId) &&
              p.id !== 'pro_player_carnavalesco' &&
              !isCarnavalescoBlockedByLowVisibility(p, school, div)
          )
          .sort((a, b) => a.salary - b.salary)[0] ??
        Object.values(updatedPros)
          .filter(
            (p) =>
              p.schoolId === null &&
              p.role === role &&
              (!protectedProId || p.id !== protectedProId) &&
              p.id !== 'pro_player_carnavalesco'
          )
          .sort((a, b) => a.salary - b.salary)[0];

      if (chosen) {
        // Verifica quantas escolas IA rivais também querem esse destaque -> LEILÃO COMPETITIVO!
        const isHotCarnavalesco =
          chosen.role === 'carnavalesco' &&
          (chosen.visibilityTrend === 'em_alta' || getCarnavalescoMarketVisibilityScore(chosen) >= 75);
        const rivalBidders =
          chosen.overall >= 76 || segEvalByProId.get(chosen.id)?.gabaritou || isHotCarnavalesco
            ? cpuSchools
                .filter((other) => {
                  if (other.id === school.id) return false;
                  if (role === 'carnavalesco' && protectedCarnSchoolId && other.id === protectedCarnSchoolId) {
                    return false;
                  }
                  const oDiv = divisions[other.divisionId];
                  if (!oDiv || oDiv.tier > div.tier + 1) return false;
                  if (isCarnavalescoBlockedByLowVisibility(chosen, other, oDiv)) return false;
                  const hasRole = Object.values(updatedPros).some(
                    (p) => p.schoolId === other.id && p.role === role
                  );
                  return !hasRole && (other.budget > oDiv.baseBudget * 0.22 || Boolean(other.patronId));
                })
                .slice(0, 4)
            : [];

        const competingBidders = [school, ...rivalBidders];
        let winnerSchool = school;
        let winnerQuote = evaluateContractQuote(chosen, school, schools, priceIndex, {
          divisions,
          councils,
          marketHeatIndex: prevHeatIndex,
        });
        let auctionPremium = 1.0;

        if (competingBidders.length >= 2) {
          biddingWarsCount += 1;
          roleHeatCounter[role] = (roleHeatCounter[role] ?? 0) + 1;
          // Cada concorrente extra eleva o leilão entre +12% e +38%
          auctionPremium = 1 + Math.min(0.40, (competingBidders.length - 1) * 0.13 + Math.random() * 0.09);
          // O PRÓPRIO SEGMENTO decide qual escola escolher com base em reputação, consideração, grupo, afinidade e proposta!
          const rankedOffers = competingBidders
            .map((bidder) => {
              const bDiv = divisions[bidder.divisionId];
              const q = evaluateContractQuote(chosen, bidder, schools, priceIndex, {
                divisions,
                councils,
                marketHeatIndex: prevHeatIndex,
                offerBoostPct: Math.round((auctionPremium - 1) * 100),
              });
              const bMax =
                bDiv.baseBudget *
                0.22 *
                (bidder.budget > bDiv.baseBudget * 0.45 || bidder.patronId ? 1.28 : 1.0) *
                Math.max(0.95, safeIdx);
              const canAfford = q.demandedSalary <= bMax * 1.12;
              const appeal =
                q.acceptanceChance +
                (canAfford ? 18 : -40) +
                (bidder.prestige - 65) * 0.45 +
                (Math.random() * 14 - 7);
              return { bidder, q, appeal, canAfford };
            })
            .sort((a, b) => b.appeal - a.appeal);

          const best = rankedOffers.find((r) => r.canAfford) ?? rankedOffers[0];
          if (best) {
            winnerSchool = best.bidder;
            winnerQuote = best.q;
          }
        }

        const winnerDiv = divisions[winnerSchool.divisionId];
        const winnerCap =
          winnerDiv.baseBudget *
          0.22 *
          (winnerSchool.budget > winnerDiv.baseBudget * 0.5 || winnerSchool.patronId ? 1.28 : 1.0) *
          Math.max(0.95, safeIdx);
        const agreedSalary = Math.max(
          4000,
          Math.min(
            Math.round(winnerCap),
            Math.round((winnerQuote.demandedSalary * (competingBidders.length >= 2 ? 1 : auctionPremium)) / 1000) * 1000
          )
        );
        const years =
          chosen.overall >= 84 || chosen.affinitySchoolIds.includes(winnerSchool.id)
            ? 2 + (Math.random() < 0.4 ? 1 : 0)
            : 1 + (Math.random() < 0.6 ? 1 : 0);

        chosen.schoolId = winnerSchool.id;
        chosen.salary = agreedSalary;
        chosen.contractYears = years;

        const chosenEval = segEvalByProId.get(chosen.id);
        const beatenNames = competingBidders
          .filter((b) => b.id !== winnerSchool.id)
          .map((b) => b.shortName);
        const signReason =
          beatenNames.length > 0
            ? `Venceu leilão contra ${beatenNames.slice(0, 2).join(' e ')} pagando ${formatCurrency(agreedSalary)}/ano (${chosenEval?.quesitoNote ?? `OVR ${chosen.overall}`}).`
            : chosen.affinitySchoolIds.includes(winnerSchool.id)
              ? `Retorno de ídolo da casa por ${years} ${years === 1 ? 'ano' : 'anos'} (${formatCurrency(agreedSalary)}/ano).`
              : chosenEval?.gabaritou
                ? `Contratado em alta após gabaritar em ${year - 1} (${chosenEval.quesitoNote}).`
                : `Contratado para reforçar ${STAFF_ROLE_LABELS[role]} (OVR ${chosen.overall}) por ${years} ${years === 1 ? 'ano' : 'anos'}.`;
        chosen.lastDecisionSummary = signReason;
        decisions.push({
          schoolId: winnerSchool.id,
          role,
          action: 'signed',
          proId: chosen.id,
          proName: chosen.name,
          reason: signReason,
          quesitoNote: chosenEval?.quesitoNote,
          newSalary: agreedSalary,
          newContractYears: years,
        });

        if (
          winnerDiv.tier <= 2 &&
          (beatenNames.length > 0 ||
            chosen.overall >= 83 ||
            chosenEval?.gabaritou ||
            chosen.affinitySchoolIds.includes(winnerSchool.id))
        ) {
          news.push({
            id: `news_sign_${year}_${chosen.id}`,
            year,
            city: winnerSchool.city,
            type: 'signing',
            headline:
              beatenNames.length > 0
                ? `Leilão no mercado: ${winnerSchool.shortName} vence disputa por ${chosen.name}`
                : `${winnerSchool.shortName} acerta com ${chosen.name}`,
            detail: `${STAFF_ROLE_LABELS[role]} (OVR ${chosen.overall}) assina por ${formatCurrency(agreedSalary)}/ano — ${signReason}`,
          });
        }
      }
    }
  }

  // 3. Assédio intenso e guerras de propostas: escolas ricas inflacionam o mercado mirando destaques da apuração!
  const richBuyers = cpuSchools.filter((s) => {
    const div = divisions[s.divisionId];
    return div.tier <= 2 && (s.budget > div.baseBudget * 0.24 || Boolean(s.patronId) || s.prestige >= 82);
  });

  // Marca interesse competitivo em profissionais valorizados (visível na negociação de renovação/contratação!)
  for (const pro of Object.values(updatedPros)) {
    if (!pro.schoolId && pro.overall < 76) continue;
    const ev = segEvalByProId.get(pro.id);
    let interest = 0;
    if (ev?.gabaritou) interest += 2 + (Math.random() < 0.55 ? 1 : 0);
    else if (ev?.verdict === 'excelente') interest += 1 + (Math.random() < 0.5 ? 1 : 0);
    else if (pro.overall >= 85) interest += 1 + (Math.random() < 0.4 ? 1 : 0);
    else if (pro.overall >= 79 && Math.random() < 0.35) interest += 1;
    pro.competingInterestCount = Math.min(4, interest);
  }

  // 3a) Assédio competitivo a profissionais da escola do JOGADOR (até 3 ofertas + leilões com múltiplas rivais!)
  if (playerSchoolId && schools[playerSchoolId]) {
    const pSchool = schools[playerSchoolId];
    const pInfo = fullResultMap.get(playerSchoolId);
    const pRes = pInfo?.result;
    const playerStars = Object.values(updatedPros)
      .filter((p) => {
        if (p.schoolId !== playerSchoolId || p.id === protectedProId || p.contractYears < 1) return false;
        const ev = segEvalByProId.get(p.id);
        return (
          ev?.gabaritou ||
          ev?.verdict === 'excelente' ||
          p.overall >= 78 ||
          Boolean(pRes && (pRes.rank <= 5 || pRes.status === 'promoted' || pRes.status === 'champion'))
        );
      })
      .sort((a, b) => {
        const ea = segEvalByProId.get(a.id)?.performanceScore ?? 0;
        const eb = segEvalByProId.get(b.id)?.performanceScore ?? 0;
        return eb + b.overall - (ea + a.overall);
      });

    for (const star of playerStars.slice(0, 3)) {
      if (poachOffers.length >= 3) break;
      const starEval = segEvalByProId.get(star.id);
      const triggerChance = starEval?.gabaritou
        ? 0.78
        : pRes && (pRes.status === 'champion' || pRes.rank <= 2)
          ? 0.66
          : pRes && (pRes.status === 'promoted' || pRes.rank <= 5)
            ? 0.50
            : 0.32;
      if (Math.random() > triggerChance) continue;

      const interestedBuyers = richBuyers.filter((b) => {
        if (b.id === playerSchoolId) return false;
        const curr = Object.values(updatedPros).find((p) => p.schoolId === b.id && p.role === star.role);
        const currEval = curr ? segEvalByProId.get(curr.id) : null;
        return (
          !curr ||
          curr.overall + 1 <= star.overall ||
          currEval?.verdict === 'critico' ||
          currEval?.verdict === 'pressionado'
        );
      });
      if (interestedBuyers.length === 0) continue;

      // Se 2+ escolas entrarem na briga, o leilão inflaciona ainda mais a oferta!
      const contenders = interestedBuyers.slice(0, Math.min(3, interestedBuyers.length));
      const buyer = contenders[0];
      const extraContenders = contenders.slice(1).map((c) => c.shortName);
      const bidRound = 1 + extraContenders.length;
      if (extraContenders.length > 0) {
        biddingWarsCount += 1;
        roleHeatCounter[star.role] = (roleHeatCounter[star.role] ?? 0) + 1;
      }

      const raisePct =
        (starEval?.gabaritou ? 1.32 : 1.24) +
        extraContenders.length * 0.11 +
        Math.random() * 0.14;
      const offeredSalary = Math.max(
        star.salary + 14_000,
        Math.round((star.salary * raisePct * (1 + (safeIdx - 1) * 0.35)) / 1000) * 1000
      );
      const buyoutCompensation =
        Math.round((star.salary * 0.48 * Math.max(1, star.contractYears)) / 1000) * 1000;
      const reason =
        extraContenders.length > 0
          ? `Leilão aquecido (${buyer.shortName} disputando com ${extraContenders.join(' e ')}) elevou a oferta em +${Math.round((offeredSalary / Math.max(1, star.salary) - 1) * 100)}%${starEval?.gabaritou ? ` após gabaritar (${starEval.quesitoNote})` : ''}!`
          : starEval?.gabaritou
            ? `Assediado com proposta agressiva após gabaritar na apuração (${starEval.quesitoNote}) pela ${pSchool.shortName}.`
            : pRes
              ? `Valorizado após o ${pRes.rank}º lugar de ${pSchool.shortName} (${starEval?.quesitoNote ?? `OVR ${star.overall}`}).`
              : `Destaque muito disputado no mercado (OVR ${star.overall}).`;

      star.competingInterestCount = Math.max(star.competingInterestCount ?? 0, contenders.length);

      poachOffers.push({
        id: `poach_${year}_${star.id}_${buyer.id}`,
        professionalId: star.id,
        professionalName: star.name,
        role: star.role,
        overall: star.overall,
        fromSchoolId: pSchool.id,
        fromSchoolName: pSchool.shortName,
        toSchoolId: buyer.id,
        toSchoolName: buyer.shortName,
        currentSalary: star.salary,
        offeredSalary,
        buyoutCompensation,
        competingSchoolNames: extraContenders.length > 0 ? extraContenders : undefined,
        bidRound,
        reason,
        year,
        status: 'pending',
      });
      news.push({
        id: `news_poach_p_${year}_${star.id}`,
        year,
        city: pSchool.city,
        type: 'signing',
        headline:
          extraContenders.length > 0
            ? `Guerra de propostas: ${buyer.shortName} e rivais inflacionam oferta por ${star.name}`
            : `${buyer.shortName} faz proposta pesada por ${star.name}`,
        detail: `Oferta de ${formatCurrency(offeredSalary)}/ano pelo ${STAFF_ROLE_LABELS[star.role]} da ${pSchool.shortName}. ${reason}`,
      });
    }
  }

  // 3b) Assédio intenso e leilões IA → IA (até 18 batalhas incluindo gigantes pescando destaques de escolas menores!)
  let aiPoachCount = 0;
  for (const buyer of richBuyers) {
    if (aiPoachCount >= 18) break;
    if (Math.random() > 0.78) continue;
    const buyerDiv = divisions[buyer.divisionId];

    const buyerSlots = ALL_STAFF_ROLES.map((role) => {
      const pro = Object.values(updatedPros).find((p) => p.schoolId === buyer.id && p.role === role);
      const ev = pro ? segEvalByProId.get(pro.id) : null;
      const weakPriority = (pro?.overall ?? 60) + (ev ? ev.performanceScore * 0.25 : 0);
      return { role, pro, ev, weakPriority };
    })
      .filter((slot) => {
        if (slot.role === 'carnavalesco' && protectedCarnSchoolId && buyer.id === protectedCarnSchoolId) {
          return false;
        }
        if (slot.pro && ((protectedProId && slot.pro.id === protectedProId) || slot.pro.id === 'pro_player_carnavalesco')) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.weakPriority - b.weakPriority);

    const weakestSlot = buyerSlots[0];
    if (!weakestSlot || weakestSlot.ev?.gabaritou) continue;

    const targetPro = Object.values(updatedPros)
      .filter((p) => {
        if (!p.schoolId || p.schoolId === buyer.id || p.schoolId === playerSchoolId) return false;
        if ((protectedProId && p.id === protectedProId) || p.id === 'pro_player_carnavalesco') return false;
        if (p.role !== weakestSlot.role) return false;
        if (isCarnavalescoBlockedByLowVisibility(p, buyer, buyerDiv)) return false;
        const seller = schools[p.schoolId];
        if (!seller) return false;
        const sellerDiv = divisions[seller.divisionId];
        const targetEval = segEvalByProId.get(p.id);
        const sellerRes = fullResultMap.get(seller.id)?.result;
        const carnavalescoHot =
          p.role === 'carnavalesco' &&
          (p.visibilityTrend === 'em_alta' || getCarnavalescoMarketVisibilityScore(p) >= 76);
        const isSmallSchoolGem = Boolean(
          sellerDiv &&
            sellerDiv.tier > buyerDiv.tier &&
            (p.overall >= 76 || targetEval?.gabaritou || targetEval?.verdict === 'excelente' || carnavalescoHot)
        );
        const isStandout = Boolean(
          isSmallSchoolGem ||
            carnavalescoHot ||
            targetEval?.gabaritou ||
            targetEval?.verdict === 'excelente' ||
            p.overall >= 81 ||
            (sellerRes && (sellerRes.rank <= 5 || sellerRes.status === 'promoted'))
        );
        const isClearUpgrade =
          p.overall >= (weakestSlot.pro?.overall ?? 70) + 1 ||
          (carnavalescoHot && p.overall >= (weakestSlot.pro?.overall ?? 70) - 2) ||
          Boolean(targetEval?.gabaritou && weakestSlot.ev && weakestSlot.ev.avgTenthsLostPerQuesito >= 1.2);
        return isStandout && isClearUpgrade && p.salary * 1.32 <= buyerDiv.baseBudget * 0.23 * safeIdx;
      })
      .sort((a, b) => {
        const ea = segEvalByProId.get(a.id)?.performanceScore ?? 0;
        const eb = segEvalByProId.get(b.id)?.performanceScore ?? 0;
        const va = a.role === 'carnavalesco' ? (getCarnavalescoMarketVisibilityScore(a) - 65) * 0.45 : 0;
        const vb = b.role === 'carnavalesco' ? (getCarnavalescoMarketVisibilityScore(b) - 65) * 0.45 : 0;
        return eb + b.overall + vb - (ea + a.overall + va);
      })[0];

    if (targetPro && targetPro.schoolId) {
      const seller = schools[targetPro.schoolId];
      const sellerDiv = divisions[seller.divisionId];
      const targetEval = segEvalByProId.get(targetPro.id);
      const isBigRaidOnSmall = sellerDiv.tier > buyerDiv.tier || buyer.prestige >= seller.prestige + 10;
      const bidLift = (targetEval?.gabaritou ? 1.36 : isBigRaidOnSmall ? 1.32 : 1.24) + Math.random() * 0.16;
      const newSal = Math.round((targetPro.salary * bidLift) / 1000) * 1000;

      // O segmento avalia aceitar a mudança para `buyer` considerando reputação, consideração, grupo, porte e fidelidade!
      const buyerQuote = evaluateContractQuote(targetPro, buyer, schools, priceIndex, {
        divisions,
        councils,
        marketHeatIndex: prevHeatIndex,
        offerBoostPct: Math.round((bidLift - 1) * 100),
      });

      biddingWarsCount += 1;
      roleHeatCounter[targetPro.role] = (roleHeatCounter[targetPro.role] ?? 0) + 1;

      const sellerCanMatch =
        sellerDiv.tier <= buyerDiv.tier &&
        (seller.budget > sellerDiv.baseBudget * 0.25 || Boolean(seller.patronId)) &&
        newSal <= seller.annualRevenue * 0.23 * safeIdx;

      // Dinheiro fala mais alto ("quem der mais, leva"): escola pequena/grupo inferior tem pouca chance de segurar!
      const smallRetentionCap = isBigRaidOnSmall ? 0.14 : 0.36;
      const proPrefersStay = Math.random() * 100 > Math.min(96, buyerQuote.acceptanceChance + (isBigRaidOnSmall ? 18 : 6));
      if ((sellerCanMatch && Math.random() < smallRetentionCap) || (proPrefersStay && !isBigRaidOnSmall)) {
        const counterSal = Math.round((newSal * (sellerCanMatch ? 1.08 : 1.02)) / 1000) * 1000;
        targetPro.salary = Math.max(targetPro.salary, counterSal);
        targetPro.contractYears = Math.max(2, targetPro.contractYears + 1);
        const holdReason = `Cobriu o leilão da ${buyer.shortName} com aumento pesado (${formatCurrency(targetPro.salary)}/ano) para evitar rescisão repentina.`;
        targetPro.lastDecisionSummary = holdReason;
        decisions.push({
          schoolId: seller.id,
          role: targetPro.role,
          action: 'retained_poach',
          proId: targetPro.id,
          proName: targetPro.name,
          reason: holdReason,
          quesitoNote: targetEval?.quesitoNote,
          newSalary: targetPro.salary,
          newContractYears: targetPro.contractYears,
        });
        news.push({
          id: `news_hold_ai_${year}_${targetPro.id}`,
          year,
          city: seller.city,
          type: 'signing',
          headline: `${seller.shortName} cobre oferta milionária e segura ${targetPro.name} contra a ${buyer.shortName}`,
          detail: `${STAFF_ROLE_LABELS[targetPro.role]} valorizado para ${formatCurrency(targetPro.salary)}/ano — quem paga mais leva.`,
        });
        aiPoachCount += 1;
        continue;
      }

      const oldBuyerPro = weakestSlot.pro;
      if (oldBuyerPro) {
        oldBuyerPro.schoolId = null;
        oldBuyerPro.contractYears = 0;
        oldBuyerPro.lastDecisionSummary = `Substituído por ${targetPro.name} após reformulação da ${buyer.shortName}.`;
      }
      targetPro.schoolId = buyer.id;
      targetPro.salary = newSal;
      targetPro.contractYears = 2;
      const poachReason = isBigRaidOnSmall
        ? `Aceitou proposta tentadora para dar salto de carreira da ${seller.shortName} (${sellerDiv.shortName}) para a ${buyer.shortName} (${buyerDiv.shortName}) por ${formatCurrency(newSal)}/ano.`
        : targetEval?.gabaritou
          ? `Tirado da ${seller.shortName} em proposta agressiva (${formatCurrency(newSal)}/ano) após gabaritar (${targetEval.quesitoNote}).`
          : `Tirado da ${seller.shortName} com proposta superior de ${formatCurrency(newSal)}/ano.`;
      targetPro.lastDecisionSummary = poachReason;
      decisions.push({
        schoolId: buyer.id,
        role: targetPro.role,
        action: 'poached',
        proId: targetPro.id,
        proName: targetPro.name,
        previousProName: oldBuyerPro?.name,
        reason: poachReason,
        quesitoNote: targetEval?.quesitoNote,
        newSalary: newSal,
        newContractYears: 2,
      });
      aiPoachCount += 1;
      news.push({
        id: `news_poach_ai_${year}_${targetPro.id}`,
        year,
        city: buyer.city,
        type: 'signing',
        headline: isBigRaidOnSmall
          ? `Salto de grupo: ${buyer.shortName} pesca ${targetPro.name} da ${seller.shortName}`
          : `Chapéu no mercado: ${buyer.shortName} tira ${targetPro.name} da ${seller.shortName}`,
        detail: `${STAFF_ROLE_LABELS[targetPro.role]} (OVR ${targetPro.overall}) aceitou ${formatCurrency(newSal)}/ano — ${poachReason}`,
      });
    }
  }

  // 4. Dança das cadeiras de agentes livres renomados (até 14 tentativas — famosos aceitam ou recusam conforme grupo/situação!)
  const eliteFreeAgents = Object.values(updatedPros)
    .filter(
      (p) =>
        p.schoolId === null &&
        !p.isHistorical &&
        (!protectedProId || p.id !== protectedProId) &&
        p.id !== 'pro_player_carnavalesco' &&
        (p.overall >= 80 ||
          (p.role === 'carnavalesco' &&
            (p.visibilityTrend === 'em_alta' || getCarnavalescoMarketVisibilityScore(p) >= 74)))
    )
    .sort((a, b) => {
      const va = a.role === 'carnavalesco' ? getCarnavalescoMarketVisibilityScore(a) * 0.32 : 0;
      const vb = b.role === 'carnavalesco' ? getCarnavalescoMarketVisibilityScore(b) * 0.32 : 0;
      return (
        b.overall +
        getProfessionalReputation(b) * 0.25 +
        vb -
        (a.overall + getProfessionalReputation(a) * 0.25 + va)
      );
    })
    .slice(0, 14);

  for (const fa of eliteFreeAgents) {
    const target = cpuSchools.find((s) => {
      const sDiv = divisions[s.divisionId];
      if (sDiv.tier > 3) return false;
      if (fa.role === 'carnavalesco' && protectedCarnSchoolId && s.id === protectedCarnSchoolId) return false;
      if (dismissedBySchoolRole.has(`${s.id}:${fa.id}`)) return false;
      if (isCarnavalescoBlockedByLowVisibility(fa, s, sDiv)) return false;
      const curr = Object.values(updatedPros).find(
        (p) => p.schoolId === s.id && p.role === fa.role
      );
      if (curr && ((protectedProId && curr.id === protectedProId) || curr.id === 'pro_player_carnavalesco')) return false;
      const currEval = curr ? segEvalByProId.get(curr.id) : null;
      if (currEval?.gabaritou) return false;
      const q = evaluateContractQuote(fa, s, schools, priceIndex, {
        divisions,
        councils,
        marketHeatIndex: prevHeatIndex,
        offerBoostPct: sDiv.tier >= 2 && s.patronId ? 18 : 0,
      });
      // Profissionais famosos rejeitam escolas de grupo inferior se a chance de aceite for muito baixa
      if (Math.random() * 100 > q.acceptanceChance) return false;
      const hotCarnavalescoAppeal =
        fa.role === 'carnavalesco' &&
        (fa.visibilityTrend === 'em_alta' || getCarnavalescoMarketVisibilityScore(fa) >= 76) &&
        (!curr || curr.overall <= fa.overall + 1);
      const clearUpgrade =
        !curr ||
        curr.overall + 2 <= fa.overall ||
        hotCarnavalescoAppeal ||
        (currEval && (currEval.verdict === 'pressionado' || currEval.verdict === 'critico') && curr.overall <= fa.overall);
      return clearUpgrade && q.demandedSalary <= s.annualRevenue * 0.22 * safeIdx;
    });
    if (target) {
      const targetDiv = divisions[target.divisionId];
      const q = evaluateContractQuote(fa, target, schools, priceIndex, {
        divisions,
        councils,
        marketHeatIndex: prevHeatIndex,
        offerBoostPct: targetDiv.tier >= 2 && target.patronId ? 18 : 0,
      });
      const old = Object.values(updatedPros).find(
        (p) => p.schoolId === target.id && p.role === fa.role
      );
      if (old) {
        old.schoolId = null;
        old.contractYears = 0;
        old.lastDecisionSummary = `Perdeu vaga para reforço de peso (${fa.name}).`;
      }
      fa.schoolId = target.id;
      fa.salary = q.demandedSalary;
      fa.contractYears = 2;
      const starReason = old
        ? `Contratado como reforço de peso (OVR ${fa.overall}) no lugar de ${old.name} (${formatCurrency(q.demandedSalary)}/ano).`
        : `Contratado como reforço de elite (OVR ${fa.overall}) por ${formatCurrency(q.demandedSalary)}/ano.`;
      fa.lastDecisionSummary = starReason;
      decisions.push({
        schoolId: target.id,
        role: fa.role,
        action: 'signed',
        proId: fa.id,
        proName: fa.name,
        previousProName: old?.name,
        reason: starReason,
        newSalary: fa.salary,
        newContractYears: 2,
      });
      news.push({
        id: `news_star_${year}_${fa.id}`,
        year,
        city: target.city,
        type: 'signing',
        headline:
          targetDiv.tier >= 2 && getProfessionalReputation(fa) >= 82
            ? `Surpresa no mercado: estrela ${fa.name} aceita projeto da ${target.shortName} (${targetDiv.shortName})`
            : `Bomba no mercado: ${target.shortName} contrata ${fa.name}`,
        detail: `Chega para assumir ${STAFF_ROLE_LABELS[fa.role]} (OVR ${fa.overall}) — ${starReason}`,
      });
    }
  }

  // 5. Recalcula o índice de inflação do mercado de segmentos com base nas guerras de propostas!
  const heatPush = Math.min(0.16, biddingWarsCount * 0.011);
  const cooling = prevHeatIndex > 1.25 ? 0.05 : prevHeatIndex > 1.08 ? 0.025 : 0.01;
  const nextHeatIndex = Number(clamp(prevHeatIndex + heatPush - cooling, 0.96, 1.78).toFixed(3));
  const annualDeltaPct = Number((((nextHeatIndex / prevHeatIndex) - 1) * 100).toFixed(1));

  let hottestRole: StaffRole | undefined;
  let maxHeat = 0;
  for (const [r, cnt] of Object.entries(roleHeatCounter) as Array<[StaffRole, number]>) {
    if (cnt > maxHeat) {
      maxHeat = cnt;
      hottestRole = r;
    }
  }

  const totalInfPct = Math.round((nextHeatIndex - 1) * 100);
  const heatHeadline =
    totalInfPct >= 22
      ? `Mercado de segmentos superaquecido (+${totalInfPct}%): ${biddingWarsCount} leilões dispararam salários${hottestRole ? ` (foco em ${STAFF_ROLE_LABELS[hottestRole]})` : ''}`
      : totalInfPct >= 8
        ? `Mercado aquecido (+${totalInfPct}%): ${biddingWarsCount} disputas entre escolas elevaram pedidas salariais`
        : `Mercado competitivo (${totalInfPct >= 0 ? '+' : ''}${totalInfPct}%): ${biddingWarsCount} disputa(s) registradas na janela`;

  if (biddingWarsCount >= 5) {
    news.unshift({
      id: `news_mkt_heat_${year}`,
      year,
      city: 'RJ',
      type: 'regulation',
      headline: `Inflação no mercado do Carnaval: salários de segmentos sobem ${annualDeltaPct >= 0 ? `+${annualDeltaPct}%` : `${annualDeltaPct}%`}`,
      detail: `${heatHeadline}. Profissionais em alta exigem reajustes maiores nas renovações.`,
    });
  }

  const nextMarketHeat: StaffMarketHeatState = {
    inflationIndex: nextHeatIndex,
    annualDeltaPct,
    biddingWarsThisYear: biddingWarsCount,
    hottestRole,
    headline: heatHeadline,
  };

  return { updatedPros, news: news.slice(0, 24), poachOffers, decisions, nextMarketHeat };
}

/**
 * Pressão competitiva mensal durante a janela aberta (meses 2 a 5):
 * Escolas ricas da IA lançam propostas inesperadas por destaques, inflacionando o mercado no meio da janela!
 */
export function runMidSeasonMarketPressureAI(state: GameState): GameState {
  if (state.phase !== 'preparation' || ![2, 3, 4, 5].includes(state.week)) return state;

  let nextPros: Record<string, Professional> = { ...state.professionals };
  let nextSchools: Record<string, School> = { ...state.schools };
  const addedNews: MarketNewsItem[] = [];
  const addedChanges: SchoolChangeEvent[] = [];
  const nextPoachOffers = [...(state.staffPoachOffers ?? [])];
  let prevHeat = getStaffMarketHeat(state);
  let heatDelta = 0;
  let extraWars = 0;
  let hottestRole = prevHeat.hottestRole;
  let lastHeadline = prevHeat.headline;

  const playerSchoolId =
    state.playerRole === 'carnavalesco' ? null : state.playerSchoolId;
  const protectedProId =
    state.playerRole === 'carnavalesco' ? (state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco') : null;
  const protectedCarnSchoolId =
    state.playerRole === 'carnavalesco' &&
    state.playerSchoolId &&
    state.carnavalescoCareer &&
    !state.carnavalescoCareer.isDismissed &&
    !state.carnavalescoCareer.isFreeAgent
      ? state.playerSchoolId
      : null;
  const existingPendingIds = new Set(
    nextPoachOffers.filter((o) => o.status === 'pending').map((o) => o.professionalId)
  );
  const macroPrice = state.economy?.priceIndex ?? 1;

  // 1. Assédio mensal de escolas grandes/ricas a destaques da escola do JOGADOR durante a janela aberta!
  if (playerSchoolId && nextSchools[playerSchoolId] && existingPendingIds.size < 3 && Math.random() < 0.48) {
    const pSchool = nextSchools[playerSchoolId];
    const pDiv = state.divisions[pSchool.divisionId];
    const stars = Object.values(nextPros)
      .filter(
        (p) =>
          p.schoolId === playerSchoolId &&
          p.id !== protectedProId &&
          !existingPendingIds.has(p.id) &&
          (p.overall >= 76 || p.lastVerdict === 'gabaritou' || p.lastVerdict === 'excelente')
      )
      .sort((a, b) => b.overall - a.overall);

    const target = stars[0];
    if (target) {
      const richRivals = Object.values(nextSchools)
        .filter((s) => {
          if (s.id === playerSchoolId) return false;
          const div = state.divisions[s.divisionId];
          if (!div) return false;
          // Escolas maiores/de grupo superior ou concorrentes ricas do mesmo grupo assediam o destaque!
          const isBiggerOrElite = div.tier < (pDiv?.tier ?? 1) || div.tier <= 2;
          return isBiggerOrElite && (s.budget > div.baseBudget * 0.22 || Boolean(s.patronId) || s.prestige >= 80);
        })
        .sort((a, b) => b.prestige + (b.patronId ? 10 : 0) - (a.prestige + (a.patronId ? 10 : 0)));

      const buyer = richRivals[Math.floor(Math.random() * Math.min(5, richRivals.length))];
      if (buyer) {
        const buyerDiv = state.divisions[buyer.divisionId];
        const isBigJump = Boolean(
          (buyerDiv && pDiv && buyerDiv.tier < pDiv.tier) ||
            buyer.prestige >= pSchool.prestige + 10
        );
        const offeredSalary = Math.max(
          target.salary + 15_000,
          Math.round((target.salary * ((isBigJump ? 1.38 : 1.28) + Math.random() * 0.20) * macroPrice) / 1000) * 1000
        );
        const buyoutCompensation =
          Math.round((target.salary * 0.42 * Math.max(1, target.contractYears)) / 1000) * 1000;

        // RESCISÃO REPENTINA UNILATERAL: quando uma escola grande/grupo superior oferece muito mais dinheiro
        // a um segmento de escola pequena/grupo inferior, o profissional pode rescindir de surpresa na hora!
        const suddenRescissionChance = isBigJump
          ? clamp(
              0.30 +
                (pDiv && buyerDiv ? (pDiv.tier - buyerDiv.tier) * 0.14 : 0) +
                (offeredSalary >= target.salary * 1.4 ? 0.16 : 0) -
                (target.affinitySchoolIds.includes(pSchool.id) ? 0.08 : 0),
              0.18,
              0.68
            )
          : 0.08;

        if (isBigJump && Math.random() < suddenRescissionChance) {
          const oldBuyerPro = Object.values(nextPros).find(
            (p) => p.schoolId === buyer.id && p.role === target.role
          );
          if (oldBuyerPro) {
            nextPros[oldBuyerPro.id] = { ...oldBuyerPro, schoolId: null, contractYears: 0 };
          }
          nextPros[target.id] = {
            ...target,
            schoolId: buyer.id,
            salary: offeredSalary,
            contractYears: 2,
            lastDecisionSummary: `Rescisão repentina! Deixou a ${pSchool.shortName} para aceitar oferta milionária da ${buyer.shortName} (${formatCurrency(offeredSalary)}/ano).`,
          };
          nextSchools[pSchool.id] = { ...pSchool, budget: pSchool.budget + buyoutCompensation };
          nextSchools[buyer.id] = { ...buyer, budget: buyer.budget - buyoutCompensation };
          heatDelta += 0.035;
          extraWars += 1;
          hottestRole = target.role;
          lastHeadline = `Rescisão repentina: ${target.name} troca ${pSchool.shortName} pela ${buyer.shortName} por dinheiro`;
          addedNews.push({
            id: `news_sudden_resc_${state.year}_${state.week}_${target.id}`,
            year: state.year,
            city: pSchool.city,
            type: 'release',
            headline: `BOMBA! ${target.name} rescinde de surpresa com a ${pSchool.shortName} e fecha com a ${buyer.shortName}`,
            detail: `Quem paga mais leva: atraído pela vitrine da ${buyer.shortName} (${buyerDiv?.shortName}) e salário de ${formatCurrency(offeredSalary)}/ano, o ${STAFF_ROLE_LABELS[target.role]} rompeu contrato repentinamente (multa recebida: +${formatCurrency(buyoutCompensation)}).`,
          });
          addedChanges.push(
            {
              id: `chg_mid_resc_out_${state.year}_${state.week}_${pSchool.id}_${target.id}`,
              year: state.year,
              city: pSchool.city,
              divisionId: pSchool.divisionId,
              schoolId: pSchool.id,
              schoolName: pSchool.shortName,
              type: 'staff',
              role: target.role,
              reason: 'release',
              previousName: target.name,
              summary: `${STAFF_ROLE_LABELS[target.role]}: ${target.name} rescindiu de surpresa para assinar com a ${buyer.shortName}.`,
            },
            {
              id: `chg_mid_resc_in_${state.year}_${state.week}_${buyer.id}_${target.id}`,
              year: state.year,
              city: buyer.city,
              divisionId: buyer.divisionId,
              schoolId: buyer.id,
              schoolName: buyer.shortName,
              type: 'staff',
              role: target.role,
              reason: 'signing',
              previousName: oldBuyerPro?.name,
              newName: target.name,
              summary: oldBuyerPro
                ? `${STAFF_ROLE_LABELS[target.role]}: sai ${oldBuyerPro.name}, entra ${target.name} (vindo da ${pSchool.shortName}).`
                : `${STAFF_ROLE_LABELS[target.role]}: contratado(a) ${target.name} (vindo da ${pSchool.shortName}).`,
            }
          );
        } else {
          const newOffer: StaffPoachOffer = {
            id: `poach_mid_${state.year}_${state.week}_${target.id}_${buyer.id}`,
            professionalId: target.id,
            professionalName: target.name,
            role: target.role,
            overall: target.overall,
            fromSchoolId: pSchool.id,
            fromSchoolName: pSchool.shortName,
            toSchoolId: buyer.id,
            toSchoolName: buyer.shortName,
            currentSalary: target.salary,
            offeredSalary,
            buyoutCompensation,
            bidRound: 2,
            reason: isBigJump
              ? `Alto risco de perda: ${buyer.shortName} (${buyerDiv.shortName}) oferece +${Math.round((offeredSalary / Math.max(1, target.salary) - 1) * 100)}% e o segmento deseja saltar para escola grande!`
              : `Quem der mais leva: ${buyer.shortName} ofereceu +${Math.round((offeredSalary / Math.max(1, target.salary) - 1) * 100)}% para tirar o destaque agora.`,
            year: state.year,
            status: 'pending',
          };

          nextPros[target.id] = {
            ...target,
            competingInterestCount: Math.min(4, (target.competingInterestCount ?? 0) + 1),
          };
          nextPoachOffers.unshift(newOffer);
          heatDelta += 0.025;
          extraWars += 1;
          hottestRole = target.role;
          lastHeadline = `${buyer.shortName} movimenta janela com proposta pesada por ${target.name}`;
          addedNews.push({
            id: `news_mid_poach_${state.year}_${state.week}_${target.id}`,
            year: state.year,
            city: pSchool.city,
            type: 'signing',
            headline: `Assédio na janela: ${buyer.shortName} faz proposta milionária por ${target.name}`,
            detail: `Oferta de ${formatCurrency(offeredSalary)}/ano pelo ${STAFF_ROLE_LABELS[target.role]} da ${pSchool.shortName}.`,
          });
        }
      }
    }
  }

  // 2. Batalhas ativas IA → IA no meio da janela (até 5 movimentações reais por mês: assédios grande→pequena e reforços!)
  const activeBuyers = Object.values(nextSchools)
    .filter((s) => {
      if (s.id === playerSchoolId) return false;
      const d = state.divisions[s.divisionId];
      return d && d.tier <= 3 && (s.budget > d.baseBudget * 0.20 || Boolean(s.patronId));
    })
    .sort(() => Math.random() - 0.5)
    .slice(0, 12);

  let midAiMoves = 0;
  for (const buyer of activeBuyers) {
    if (midAiMoves >= 5) break;
    if (Math.random() > 0.55) continue;
    const buyerDiv = state.divisions[buyer.divisionId];
    if (!buyerDiv) continue;

    // Identifica o cargo mais fraco da escola compradora (nunca sobrescreve o carnavalesco do jogador!)
    const roleSlots = ALL_STAFF_ROLES.map((r) => {
      const curr = Object.values(nextPros).find((p) => p.schoolId === buyer.id && p.role === r);
      return { role: r, curr, ovr: curr?.overall ?? 50 };
    })
      .filter((slot) => {
        if (slot.role === 'carnavalesco' && protectedCarnSchoolId && buyer.id === protectedCarnSchoolId) {
          return false;
        }
        if (slot.curr && ((protectedProId && slot.curr.id === protectedProId) || slot.curr.id === 'pro_player_carnavalesco')) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.ovr - b.ovr);
    const need = roleSlots[0];
    if (!need || need.ovr >= 88) continue;

    // 60% busca destaque contratado (inclusive em escola menor!), 40% disputa agente livre forte
    const tryPoach = Math.random() < 0.62;
    if (tryPoach) {
      const target = Object.values(nextPros)
        .filter((p) => {
          if (!p.schoolId || p.schoolId === buyer.id || p.schoolId === playerSchoolId) return false;
          if (p.id === protectedProId || p.id === 'pro_player_carnavalesco' || p.role !== need.role) return false;
          if (isCarnavalescoBlockedByLowVisibility(p, buyer, buyerDiv)) return false;
          const seller = nextSchools[p.schoolId];
          const sellerDiv = seller ? state.divisions[seller.divisionId] : null;
          if (!seller || !sellerDiv) return false;
          // Prioriza saltar de escola menor para maior, ou grande reforço no mesmo grupo
          const validUpgrade =
            p.overall >= need.ovr + 3 ||
            (p.role === 'carnavalesco' &&
              p.visibilityTrend === 'em_alta' &&
              p.overall >= need.ovr + 1);
          const reasonableStep = sellerDiv.tier >= buyerDiv.tier || Boolean(buyer.patronId);
          return validUpgrade && reasonableStep && p.salary * 1.28 <= buyerDiv.baseBudget * 0.22;
        })
        .sort((a, b) => {
          const va = a.role === 'carnavalesco' ? (getCarnavalescoMarketVisibilityScore(a) - 65) * 0.35 : 0;
          const vb = b.role === 'carnavalesco' ? (getCarnavalescoMarketVisibilityScore(b) - 65) * 0.35 : 0;
          return b.overall + vb - (a.overall + va);
        })[0];

      if (target && target.schoolId) {
        const seller = nextSchools[target.schoolId];
        const sellerDiv = state.divisions[seller.divisionId];
        const boostPct = sellerDiv.tier > buyerDiv.tier ? 26 : 18;
        const quote = evaluateContractQuote(target, buyer, nextSchools, macroPrice, {
          divisions: state.divisions,
          councils: state.councils,
          marketHeatIndex: prevHeat.inflationIndex,
          offerBoostPct: boostPct,
        });
        const accepted = Math.random() * 100 <= quote.acceptanceChance;
        extraWars += 1;
        heatDelta += 0.014;
        hottestRole = target.role;

        if (accepted && buyer.budget >= quote.buyoutFee * 0.5) {
          if (need.curr) {
            nextPros[need.curr.id] = { ...need.curr, schoolId: null, contractYears: 0 };
          }
          nextPros[target.id] = {
            ...target,
            schoolId: buyer.id,
            salary: quote.demandedSalary,
            contractYears: 2,
            lastDecisionSummary: `Aceitou proposta na janela de ${buyer.shortName} deixando a ${seller.shortName}.`,
          };
          nextSchools[buyer.id] = { ...buyer, budget: buyer.budget - quote.buyoutFee };
          nextSchools[seller.id] = { ...seller, budget: seller.budget + quote.buyoutFee };
          midAiMoves++;
          addedChanges.push(
            {
              id: `chg_mid_poach_out_${state.year}_${state.week}_${seller.id}_${target.id}`,
              year: state.year,
              city: seller.city,
              divisionId: seller.divisionId,
              schoolId: seller.id,
              schoolName: seller.shortName,
              type: 'staff',
              role: target.role,
              reason: 'release',
              previousName: target.name,
              summary: `${STAFF_ROLE_LABELS[target.role]}: ${target.name} deixou a ${seller.shortName} após proposta da ${buyer.shortName}.`,
            },
            {
              id: `chg_mid_poach_in_${state.year}_${state.week}_${buyer.id}_${target.id}`,
              year: state.year,
              city: buyer.city,
              divisionId: buyer.divisionId,
              schoolId: buyer.id,
              schoolName: buyer.shortName,
              type: 'staff',
              role: target.role,
              reason: 'signing',
              previousName: need.curr?.name,
              newName: target.name,
              summary: need.curr
                ? `${STAFF_ROLE_LABELS[target.role]}: sai ${need.curr.name}, entra ${target.name} (vindo da ${seller.shortName}).`
                : `${STAFF_ROLE_LABELS[target.role]}: contratado(a) ${target.name} (vindo da ${seller.shortName}).`,
            }
          );
          if (buyerDiv.tier <= 2 || sellerDiv.tier > buyerDiv.tier) {
            addedNews.push({
              id: `news_mid_ai_poach_${state.year}_${state.week}_${target.id}`,
              year: state.year,
              city: buyer.city,
              type: 'signing',
              headline:
                sellerDiv.tier > buyerDiv.tier
                  ? `Janela agitada: ${buyer.shortName} tira ${target.name} da ${seller.shortName}`
                  : `${buyer.shortName} paga multa e contrata ${target.name} da ${seller.shortName}`,
              detail: `${STAFF_ROLE_LABELS[target.role]} (OVR ${target.overall}) aceitou ${formatCurrency(quote.demandedSalary)}/ano (multa ${formatCurrency(quote.buyoutFee)}).`,
            });
          }
        } else if (!accepted) {
          // Profissional recusou a proposta por fidelidade ou por não querer descer de grupo/nível!
          nextPros[target.id] = {
            ...target,
            competingInterestCount: Math.min(4, (target.competingInterestCount ?? 0) + 1),
            lastDecisionSummary: `Recusou proposta da ${buyer.shortName} na janela e permaneceu na ${seller.shortName}.`,
          };
          midAiMoves++;
          if (buyerDiv.tier <= 2 && addedNews.length < 3) {
            const topReason = quote.factors.find((f) => f.impact === 'negative')?.label ?? 'situação da escola';
            addedNews.push({
              id: `news_mid_ai_ref_${state.year}_${state.week}_${target.id}`,
              year: state.year,
              city: seller.city,
              type: 'signing',
              headline: `${target.name} recusa oferta da ${buyer.shortName} e fica na ${seller.shortName}`,
              detail: `${STAFF_ROLE_LABELS[target.role]} (Rep. ${quote.proReputation}) recusou a transferência pesando ${topReason.toLowerCase()}.`,
            });
          }
        }
      }
    } else {
      // Contratação de agente livre forte na janela
      const fa = Object.values(nextPros)
        .filter(
          (p) =>
            !p.schoolId &&
            p.id !== protectedProId &&
            p.id !== 'pro_player_carnavalesco' &&
            p.role === need.role &&
            !isCarnavalescoBlockedByLowVisibility(p, buyer, buyerDiv) &&
            (p.overall >= need.ovr + 4 ||
              (p.role === 'carnavalesco' &&
                p.visibilityTrend === 'em_alta' &&
                p.overall >= need.ovr + 1))
        )
        .sort((a, b) => {
          const va = a.role === 'carnavalesco' ? (getCarnavalescoMarketVisibilityScore(a) - 65) * 0.35 : 0;
          const vb = b.role === 'carnavalesco' ? (getCarnavalescoMarketVisibilityScore(b) - 65) * 0.35 : 0;
          return b.overall + vb - (a.overall + va);
        })[0];
      if (fa) {
        const quote = evaluateContractQuote(fa, buyer, nextSchools, macroPrice, {
          divisions: state.divisions,
          councils: state.councils,
          marketHeatIndex: prevHeat.inflationIndex,
          offerBoostPct: 10,
        });
        if (Math.random() * 100 <= quote.acceptanceChance && quote.demandedSalary <= buyerDiv.baseBudget * 0.22) {
          if (need.curr) {
            nextPros[need.curr.id] = { ...need.curr, schoolId: null, contractYears: 0 };
          }
          nextPros[fa.id] = {
            ...fa,
            schoolId: buyer.id,
            salary: quote.demandedSalary,
            contractYears: 2,
            lastDecisionSummary: `Reforço contratado pela ${buyer.shortName} durante a janela.`,
          };
          midAiMoves++;
          addedChanges.push({
            id: `chg_mid_fa_in_${state.year}_${state.week}_${buyer.id}_${fa.id}`,
            year: state.year,
            city: buyer.city,
            divisionId: buyer.divisionId,
            schoolId: buyer.id,
            schoolName: buyer.shortName,
            type: 'staff',
            role: fa.role,
            reason: 'signing',
            previousName: need.curr?.name,
            newName: fa.name,
            summary: need.curr
              ? `${STAFF_ROLE_LABELS[fa.role]}: sai ${need.curr.name}, entra ${fa.name} na janela.`
              : `${STAFF_ROLE_LABELS[fa.role]}: contratado(a) ${fa.name} na janela.`,
          });
          if (buyerDiv.tier <= 2 && addedNews.length < 3) {
            addedNews.push({
              id: `news_mid_ai_fa_${state.year}_${state.week}_${fa.id}`,
              year: state.year,
              city: buyer.city,
              type: 'signing',
              headline: `${buyer.shortName} fecha com ${fa.name} na janela`,
              detail: `${STAFF_ROLE_LABELS[fa.role]} (OVR ${fa.overall}) aceitou projeto da diretoria por ${formatCurrency(quote.demandedSalary)}/ano.`,
            });
          }
        }
      }
    }
  }

  if (addedNews.length === 0 && addedChanges.length === 0 && midAiMoves === 0 && heatDelta === 0) {
    return state;
  }

  const bumpedHeat = Number(clamp(prevHeat.inflationIndex + heatDelta, 0.96, 1.78).toFixed(3));
  return {
    ...state,
    schools: nextSchools,
    professionals: nextPros,
    staffPoachOffers: nextPoachOffers.slice(0, 20),
    staffMarketHeat: {
      ...prevHeat,
      inflationIndex: bumpedHeat,
      biddingWarsThisYear: prevHeat.biddingWarsThisYear + extraWars,
      hottestRole,
      headline:
        heatDelta > 0
          ? `Mercado aquecido (+${Math.round((bumpedHeat - 1) * 100)}%): ${lastHeadline}`
          : prevHeat.headline,
    },
    changeLog:
      addedChanges.length > 0
        ? [...addedChanges, ...(state.changeLog ?? [])].slice(0, 500)
        : state.changeLog,
    news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
  };
}

/**
 * Jogador responde a uma proposta maior recebida por um segmento com contrato ativo:
 * - matchSalary = true: cobre a oferta (reajusta salário e renova por +2 anos).
 * - matchSalary = false: libera o profissional para a outra escola e recebe a multa rescisória.
 */
export function respondToStaffPoachOffer(
  state: GameState,
  offerId: string,
  matchSalary: boolean
): { nextState: GameState; ok: boolean; message: string } {
  const offers = state.staffPoachOffers ?? [];
  const offer = offers.find((o) => o.id === offerId && o.status === 'pending');
  if (!offer) {
    return { nextState: state, ok: false, message: 'Proposta não encontrada ou já respondida.' };
  }
  const pro = state.professionals[offer.professionalId];
  const fromSchool = state.schools[offer.fromSchoolId];
  const toSchool = state.schools[offer.toSchoolId];
  if (!pro || !fromSchool || !toSchool) {
    return { nextState: state, ok: false, message: 'Dados da negociação indisponíveis.' };
  }

  if (matchSalary) {
    const diff = Math.max(0, offer.offeredSalary - pro.salary);
    if (fromSchool.budget < diff) {
      return {
        nextState: state,
        ok: false,
        message: `Caixa insuficiente para cobrir a diferença salarial (${formatCurrency(diff)}).`,
      };
    }

    // Escola pequena / grupo inferior tem MENOS chance de segurar profissional mesmo cobrindo a oferta
    // diante de uma proposta de escola grande ou grupo superior!
    const fromDiv = state.divisions[fromSchool.divisionId];
    const toDiv = state.divisions[toSchool.divisionId];
    const tierGap = (fromDiv?.tier ?? 1) - (toDiv?.tier ?? 1);
    const prestigeGap = toSchool.prestige - fromSchool.prestige;
    const isBiggerBidder = tierGap >= 1 || prestigeGap >= 10;
    const hasAffHere = pro.affinitySchoolIds.includes(fromSchool.id);

    const retainChance = isBiggerBidder
      ? clamp(0.56 - tierGap * 0.16 - Math.max(0, prestigeGap - 8) * 0.012 + (hasAffHere ? 0.10 : 0), 0.18, 0.72)
      : 0.92;

    if (Math.random() <= retainChance) {
      return {
        ok: true,
        message: `Proposta coberta! ${pro.name} aceitou ficar na ${fromSchool.shortName} recebendo ${formatCurrency(offer.offeredSalary)}/ano.`,
        nextState: {
          ...state,
          schools: {
            ...state.schools,
            [fromSchool.id]: {
              ...fromSchool,
              budget: fromSchool.budget - diff,
            },
          },
          professionals: {
            ...state.professionals,
            [pro.id]: {
              ...pro,
              salary: offer.offeredSalary,
              contractYears: Math.max(2, pro.contractYears + 1),
            },
          },
          staffPoachOffers: offers.map((o) =>
            o.id === offerId ? { ...o, status: 'matched' as const } : o
          ),
          news: [
            {
              id: `news_poach_keep_${state.year}_${pro.id}`,
              year: state.year,
              city: fromSchool.city,
              type: 'signing' as const,
              headline: `${fromSchool.shortName} cobre oferta e segura ${pro.name}`,
              detail: `Após investida da ${toSchool.shortName}, o ${STAFF_ROLE_LABELS[pro.role]} renovou por ${formatCurrency(offer.offeredSalary)}/ano.`,
            },
            ...state.news,
          ].slice(0, 60),
          lastSavedAt: new Date().toISOString(),
        },
      };
    }

    // Mesmo igualando o valor, o segmento rescindiu para ir à escola maior / grupo superior!
    const nextProsFail: Record<string, Professional> = { ...state.professionals };
    const replacedFail = Object.values(nextProsFail).find(
      (p) => p.schoolId === toSchool.id && p.role === pro.role
    );
    if (replacedFail) {
      nextProsFail[replacedFail.id] = { ...replacedFail, schoolId: null, contractYears: 0 };
    }
    const counterUp = Math.round((offer.offeredSalary * 1.08) / 1000) * 1000;
    nextProsFail[pro.id] = {
      ...pro,
      schoolId: toSchool.id,
      salary: counterUp,
      contractYears: 2,
      lastDecisionSummary: `Recusou cobertura da ${fromSchool.shortName} e rescindiu para ir à escola maior ${toSchool.shortName} (${formatCurrency(counterUp)}/ano).`,
    };
    return {
      ok: true,
      message: `Não deu para segurar! Mesmo cobrindo o valor, ${pro.name} rescindiu para ir à ${toSchool.shortName} (${toDiv?.shortName ?? 'escola maior'}) que elevou a proposta para ${formatCurrency(counterUp)}/ano. Multa recebida: +${formatCurrency(offer.buyoutCompensation)}.`,
      nextState: {
        ...state,
        schools: {
          ...state.schools,
          [fromSchool.id]: {
            ...fromSchool,
            budget: fromSchool.budget + offer.buyoutCompensation,
          },
          [toSchool.id]: {
            ...toSchool,
            budget: toSchool.budget - offer.buyoutCompensation,
          },
        },
        professionals: nextProsFail,
        staffPoachOffers: offers.map((o) =>
          o.id === offerId ? { ...o, status: 'released' as const } : o
        ),
        changeLog: [
          {
            id: `chg_poach_esc_out_${state.year}_${fromSchool.id}_${pro.id}_${Date.now()}`,
            year: state.year,
            city: fromSchool.city,
            divisionId: fromSchool.divisionId,
            schoolId: fromSchool.id,
            schoolName: fromSchool.shortName,
            type: 'staff' as const,
            role: pro.role,
            reason: 'release' as const,
            previousName: pro.name,
            summary: `${STAFF_ROLE_LABELS[pro.role]}: ${pro.name} rescindiu para assinar com a ${toSchool.shortName}.`,
          },
          {
            id: `chg_poach_esc_in_${state.year}_${toSchool.id}_${pro.id}_${Date.now()}`,
            year: state.year,
            city: toSchool.city,
            divisionId: toSchool.divisionId,
            schoolId: toSchool.id,
            schoolName: toSchool.shortName,
            type: 'staff' as const,
            role: pro.role,
            reason: 'signing' as const,
            previousName: replacedFail?.name,
            newName: pro.name,
            summary: replacedFail
              ? `${STAFF_ROLE_LABELS[pro.role]}: sai ${replacedFail.name}, entra ${pro.name} (vindo da ${fromSchool.shortName}).`
              : `${STAFF_ROLE_LABELS[pro.role]}: contratado(a) ${pro.name} (vindo da ${fromSchool.shortName}).`,
          },
          ...(state.changeLog ?? []),
        ].slice(0, 500),
        news: [
          {
            id: `news_poach_escape_${state.year}_${pro.id}`,
            year: state.year,
            city: toSchool.city,
            type: 'signing' as const,
            headline: `Rescisão: ${pro.name} troca ${fromSchool.shortName} pela ${toSchool.shortName} mesmo após contraproposta`,
            detail: `Com peso de escola maior e contraproposta de ${formatCurrency(counterUp)}/ano, a ${toSchool.shortName} levou o ${STAFF_ROLE_LABELS[pro.role]} (multa: ${formatCurrency(offer.buyoutCompensation)}).`,
          },
          ...state.news,
        ].slice(0, 60),
        lastSavedAt: new Date().toISOString(),
      },
    };
  }

  // Libera profissional para a escola interessada e recebe multa rescisória
  const nextPros: Record<string, Professional> = { ...state.professionals };
  const replaced = Object.values(nextPros).find(
    (p) => p.schoolId === toSchool.id && p.role === pro.role
  );
  if (replaced) {
    nextPros[replaced.id] = { ...replaced, schoolId: null, contractYears: 0 };
  }
  nextPros[pro.id] = {
    ...pro,
    schoolId: toSchool.id,
    salary: offer.offeredSalary,
    contractYears: 2,
  };

  return {
    ok: true,
    message: `${pro.name} transferido para ${toSchool.shortName}. Multa recebida: +${formatCurrency(offer.buyoutCompensation)}.`,
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [fromSchool.id]: {
          ...fromSchool,
          budget: fromSchool.budget + offer.buyoutCompensation,
        },
        [toSchool.id]: {
          ...toSchool,
          budget: toSchool.budget - offer.buyoutCompensation,
        },
      },
      professionals: nextPros,
      staffPoachOffers: offers.map((o) =>
        o.id === offerId ? { ...o, status: 'released' as const } : o
      ),
      changeLog: [
        {
          id: `chg_poach_rel_out_${state.year}_${fromSchool.id}_${pro.id}_${Date.now()}`,
          year: state.year,
          city: fromSchool.city,
          divisionId: fromSchool.divisionId,
          schoolId: fromSchool.id,
          schoolName: fromSchool.shortName,
          type: 'staff' as const,
          role: pro.role,
          reason: 'release' as const,
          previousName: pro.name,
          summary: `${STAFF_ROLE_LABELS[pro.role]}: ${pro.name} transferido(a) para a ${toSchool.shortName}.`,
        },
        {
          id: `chg_poach_rel_in_${state.year}_${toSchool.id}_${pro.id}_${Date.now()}`,
          year: state.year,
          city: toSchool.city,
          divisionId: toSchool.divisionId,
          schoolId: toSchool.id,
          schoolName: toSchool.shortName,
          type: 'staff' as const,
          role: pro.role,
          reason: 'signing' as const,
          previousName: replaced?.name,
          newName: pro.name,
          summary: replaced
            ? `${STAFF_ROLE_LABELS[pro.role]}: sai ${replaced.name}, entra ${pro.name} (vindo da ${fromSchool.shortName}).`
            : `${STAFF_ROLE_LABELS[pro.role]}: contratado(a) ${pro.name} (vindo da ${fromSchool.shortName}).`,
        },
        ...(state.changeLog ?? []),
      ].slice(0, 500),
      news: [
        {
          id: `news_poach_go_${state.year}_${pro.id}`,
          year: state.year,
          city: toSchool.city,
          type: 'signing' as const,
          headline: `${toSchool.shortName} contrata ${pro.name} junto à ${fromSchool.shortName}`,
          detail: `Salário de ${formatCurrency(offer.offeredSalary)}/ano e multa de ${formatCurrency(offer.buyoutCompensation)}.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

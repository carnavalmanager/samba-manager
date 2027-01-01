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
import { computeSchoolBoardEffects } from './schoolBoard';
import { calculateBaseSalary } from '../data/professionals';
import {
  deriveCareerStartYear,
  isExclusiveAtHomeSchool,
  isExclusiveToOtherSchool,
  shouldProfessionalRetireByTenure,
  spawnNextGenerationProfessional,
} from './generationalLifecycle';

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
  acceptanceChance: number; // 0..99%
  blockedByLowReputation: boolean;
  blockedByExclusivity?: boolean;
  exclusiveSchoolName?: string;
  blockedByRecentRejection?: boolean;
  rejectionUnlocksYear?: number;
  marketInflationPct: number;
  competingInterestCount: number;
  offerBoostPct: number;
  schoolRelevanceScore?: number;
  schoolRelevanceLabel?: string;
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
  schoolRelevanceScore?: number;
  schoolRelevanceLabel?: string;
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

export type SchoolRelevanceTierLabel =
  | 'Gigante'
  | 'Grande'
  | 'Tradicional'
  | 'Em Consolidação'
  | 'Comunitária';

/**
 * Calcula a relevância institucional e de vitrine de uma escola de samba (18..100)
 * usada em negociações acirradas de mercado, leilões entre escolas e renovações sob assédio.
 */
export function computeSchoolRelevance(
  school: School,
  division?: Division,
  council?: NonNullable<GameState['councils']>[keyof NonNullable<GameState['councils']>]
): { score: number; tierLabel: SchoolRelevanceTierLabel } {
  const tierScore = division
    ? division.tier === 1
      ? 18
      : division.tier === 2
        ? 11
        : division.tier === 3
          ? 6
          : division.tier === 4
            ? 3
            : 1
    : 8;
  const titlesScore = Math.min(20, school.historicalTitles * 2.4 + school.accessTitles * 0.7);
  const longevityScore = Math.min(6, Math.max(0, (2027 - school.foundedYear) / 14));
  const inHolding = Boolean(
    council?.eliteHolding?.members?.some((m) => m.schoolId === school.id)
  );
  const recentTop3 =
    school.lastRank > 0 && school.lastRank <= 3 && school.lastSeasonMovement !== 'relegated'
      ? 3
      : 0;
  const relegatedPenalty = school.lastSeasonMovement === 'relegated' ? -4 : 0;

  const raw =
    school.prestige * 0.36 +
    titlesScore +
    tierScore +
    school.community * 0.14 +
    longevityScore +
    (school.politicalInfluence ?? 55) * 0.08 +
    (inHolding ? 7 : 0) +
    (school.patronId ? 3 : 0) +
    recentTop3 +
    relegatedPenalty;

  const score = clamp(Math.round(raw), 18, 100);
  const tierLabel: SchoolRelevanceTierLabel =
    score >= 86
      ? 'Gigante'
      : score >= 74
        ? 'Grande'
        : score >= 60
          ? 'Tradicional'
          : score >= 44
            ? 'Em Consolidação'
            : 'Comunitária';
  return { score, tierLabel };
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
 * Calcula o índice consolidado de renome de mercado de um segmento (20..100),
 * combinando overall, reputação, status histórico, títulos e desempenho recente.
 */
export function getProfessionalRenownScore(pro: Professional): number {
  const rep = getProfessionalReputation(pro);
  const peak = Math.max(pro.overall, rep);
  const titlesCount = (pro.careerSeasons ?? []).filter((s) => s.status === 'champion').length;
  const verdictBonus =
    pro.lastVerdict === 'gabaritou'
      ? 4
      : pro.lastVerdict === 'excelente'
        ? 2
        : pro.lastVerdict === 'critico'
          ? -3
          : 0;
  const raw =
    peak * 0.62 +
    pro.overall * 0.28 +
    rep * 0.1 +
    (pro.isHistorical ? 4 : 0) +
    Math.min(6, titlesCount * 2.5) +
    verdictBonus;
  return clamp(Math.round(raw), 20, 100);
}

/**
 * Piso salarial rigorosamente monotônico por renome:
 * garante que segmentos renomados (82+, 86+, 90+) sejam SEMPRE os mais caros em cada função.
 */
export function getRenownMinimumSalary(pro: Professional, priceIndex = 1): number {
  const renown = getProfessionalRenownScore(pro);
  const effectiveOvr = Math.max(pro.overall, Math.round(renown * 0.96));
  const base = calculateBaseSalary(effectiveOvr, pro.role);
  const safePrice = Math.max(0.85, Math.min(2.2, priceIndex));

  let renownPremium = 1.0;
  if (renown >= 94) renownPremium = 1.42;
  else if (renown >= 90) renownPremium = 1.3;
  else if (renown >= 86) renownPremium = 1.2;
  else if (renown >= 82) renownPremium = 1.1;
  else if (renown >= 76) renownPremium = 1.02;

  return Math.max(4000, Math.round((base * renownPremium * safePrice) / 1000) * 1000);
}

/**
 * Teto suave para segmentos de menor renome, evitando distorções em que um profissional comum
 * passe a custar mais do que um segmento renomado de elite na mesma função.
 */
export function getRenownSoftCeilingSalary(pro: Professional, priceIndex = 1): number {
  const renown = getProfessionalRenownScore(pro);
  const safePrice = Math.max(0.85, Math.min(2.2, priceIndex));
  const eliteFloorRef = calculateBaseSalary(86, pro.role) * 1.18 * safePrice;

  if (renown >= 86) {
    // Estrelas renomadas têm teto altíssimo (limitado apenas pelo teto econômico da elite)
    return Math.round((calculateBaseSalary(99, pro.role) * 2.1 * safePrice) / 1000) * 1000;
  }
  if (renown >= 80) {
    return Math.max(
      getRenownMinimumSalary(pro, safePrice),
      Math.round((eliteFloorRef * 0.96) / 1000) * 1000
    );
  }
  if (renown >= 72) {
    return Math.max(
      getRenownMinimumSalary(pro, safePrice),
      Math.round((eliteFloorRef * 0.72) / 1000) * 1000
    );
  }
  return Math.max(
    getRenownMinimumSalary(pro, safePrice),
    Math.round((eliteFloorRef * 0.48) / 1000) * 1000
  );
}

/**
 * Garante coerentemente que o salário de um profissional respeite o piso do seu renome
 * e o teto suave frente às estrelas renomadas do mesmo cargo.
 */
export function normalizeSalaryByRenown(
  pro: Professional,
  proposedSalary: number,
  priceIndex = 1
): number {
  const floor = getRenownMinimumSalary(pro, priceIndex);
  const ceiling = getRenownSoftCeilingSalary(pro, priceIndex);
  const rounded = Math.round(proposedSalary / 1000) * 1000;
  return Math.max(floor, Math.min(ceiling, rounded));
}

/**
 * Atualiza a reputação de mercado, o boletim técnico e a VALORIZAÇÃO SALARIAL de cada profissional
 * com base tanto no resultado oficial da escola na apuração (título, acesso, pódio, meio de tabela,
 * rebaixamento) quanto nas NOTAS EXATAS do seu quesito.
 * Idempotente por ano (`lastAppreciationYear`) para poder ser executado logo após a apuração sem duplicar.
 */
export function updateProfessionalsReputationFromResults(
  professionals: Record<string, Professional>,
  divisions: Record<DivisionId, Division>,
  currentResults: Partial<Record<DivisionId, SchoolParadeResult[]>>,
  year: number,
  schools?: Record<string, School>,
  priceIndex = 1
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
    // Idempotência: se esta apuração (year) já foi aplicada no reajuste pós-apuração, apenas preserva hierarquia salarial
    if (p.lastAppreciationYear === year) {
      next[id] = {
        ...p,
        salary: normalizeSalaryByRenown(p, p.salary, priceIndex),
      };
      continue;
    }

    const curRep = getProfessionalReputation(p);
    const info = p.schoolId ? resultBySchool.get(p.schoolId) : undefined;
    if (!info) {
      // Sem escola: leve resfriamento de mercado (-1) mantendo piso de renome
      const cooledRep = Math.max(25, curRep - (curRep > 70 ? 1 : 0));
      const cooledPro: Professional = {
        ...p,
        reputation: cooledRep,
        lastAppreciationYear: year,
      };
      next[id] = {
        ...cooledPro,
        salary: normalizeSalaryByRenown(cooledPro, cooledPro.salary, priceIndex),
      };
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

    // VALORIZAÇÃO SALARIAL PÓS-APURAÇÃO:
    // Os segmentos ficam mais caros de acordo com o resultado oficial da escola na apuração + rendimento no quesito!
    let schoolOutcomePct = 0;
    let outcomeLabel = `${info.result.rank}º lugar no ${info.divShort}`;
    if (info.result.status === 'champion') {
      schoolOutcomePct = info.tier === 1 ? 30 : info.tier === 2 ? 24 : 18;
      outcomeLabel = `título no ${info.divShort}`;
    } else if (info.result.status === 'promoted') {
      schoolOutcomePct = info.tier === 2 ? 22 : 16;
      outcomeLabel = `acesso no ${info.divShort}`;
    } else if (info.result.rank <= 3) {
      schoolOutcomePct = info.tier === 1 ? 16 : info.tier === 2 ? 12 : 9;
      outcomeLabel = `${info.result.rank}º lugar (Desfile das Campeãs / pódio) no ${info.divShort}`;
    } else if (info.result.rank <= Math.ceil(info.total * 0.5)) {
      schoolOutcomePct = info.tier === 1 ? 7 : 5;
      outcomeLabel = `metade superior (${info.result.rank}º) no ${info.divShort}`;
    } else if (info.result.status === 'relegated') {
      schoolOutcomePct = -10;
      outcomeLabel = `rebaixamento no ${info.divShort}`;
    } else if (info.result.rank >= Math.ceil(info.total * 0.8)) {
      schoolOutcomePct = -4;
      outcomeLabel = `parte de baixo (${info.result.rank}º) no ${info.divShort}`;
    } else {
      schoolOutcomePct = 1;
    }

    // Camada individual do quesito (quem gabaritou valoriza ainda mais mesmo em campanha modesta)
    let quesitoPct = 0;
    if (segEval.gabaritou) {
      quesitoPct = info.result.status === 'relegated' ? 14 : 9;
    } else if (segEval.verdict === 'excelente') {
      quesitoPct = info.result.status === 'relegated' ? 9 : 5;
    } else if (segEval.verdict === 'pressionado') {
      quesitoPct = -3;
    } else if (segEval.verdict === 'critico') {
      quesitoPct = -6;
    }

    // Escolas grandes / vitrine amplificam valorização quando vencem ou vão ao pódio
    const schoolObj = schools?.[info.result.schoolId];
    const showcaseExtraPct =
      schoolObj &&
      schoolObj.prestige >= 82 &&
      (info.result.status === 'champion' || info.result.rank <= 3)
        ? 4
        : 0;

    const totalPriceDeltaPct = clamp(
      Math.round(schoolOutcomePct + quesitoPct + showcaseExtraPct),
      -14,
      40
    );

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

    const updatedCandidate: Professional = {
      ...p,
      overall: nextOverall,
      reputation: clamp(curRep + delta, 20, 100),
      affinitySchoolIds: nextAffinity,
      lastResultLabel: `${info.result.rank}º · ${info.divShort} (${year})`,
      lastQuesitoNote: segEval.quesitoNote,
      lastPerformanceScore: segEval.performanceScore,
      lastVerdict: segEval.verdict,
      lastAppreciationYear: year,
    };

    const rawNextSalary = Math.max(
      4000,
      Math.round((p.salary * (1 + totalPriceDeltaPct / 100)) / 1000) * 1000
    );
    const normalizedSalary = normalizeSalaryByRenown(updatedCandidate, rawNextSalary, priceIndex);
    const actualDeltaPct =
      p.salary > 0 ? Math.round(((normalizedSalary - p.salary) / p.salary) * 100) : totalPriceDeltaPct;

    const priceReason =
      actualDeltaPct > 0
        ? `Valorizou +${actualDeltaPct}% após ${outcomeLabel}${segEval.gabaritou ? ' e gabarito no quesito' : ''} (${year})`
        : actualDeltaPct < 0
          ? `Desvalorizou ${actualDeltaPct}% após ${outcomeLabel} (${year})`
          : `Manteve cotação após ${outcomeLabel} (${year})`;

    next[id] = {
      ...updatedCandidate,
      salary: normalizedSalary,
      lastSeasonPriceDeltaPct: actualDeltaPct,
      lastPriceDeltaReason: priceReason,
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
    currentYear?: number;
    rejectedStaffOffers?: Record<string, number>;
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

  // BLOQUEIO ABSOLUTO DE FIDELIDADE VITALÍCIA (ex.: Neguinho da Beija-Flor, Ernesto Teixeira)
  if (isExclusiveToOtherSchool(pro, targetSchool.id)) {
    const homeSchoolId = pro.exclusiveSchoolId ?? pro.schoolId ?? '';
    const homeSchoolName = schools[homeSchoolId]?.shortName ?? 'sua escola do coração';
    const proRep = getProfessionalReputation(pro);
    return {
      demandedSalary: pro.salary,
      buyoutFee: 0,
      totalUpfrontCost: pro.salary,
      hasAffinity: false,
      isFromRival,
      isReluctant: true,
      proReputation: proRep,
      acceptanceChance: 0,
      blockedByLowReputation: false,
      blockedByExclusivity: true,
      exclusiveSchoolName: homeSchoolName,
      marketInflationPct: Math.round((marketHeatIndex - 1) * 100),
      competingInterestCount: 0,
      offerBoostPct,
      factors: [
        {
          label: `Fidelidade exclusiva (${homeSchoolName})`,
          impact: 'negative',
          detail: `${pro.name} jamais canta em outra agremiação e só atuará pela ${homeSchoolName} até sua aposentadoria.`,
        },
      ],
      reason: `Ídolo exclusivo da ${homeSchoolName}: não aceita propostas de outras escolas.`,
    };
  }

  // BLOQUEIO DE 1 TEMPORADA APÓS RECUSA RECENTE (impede insistência no mesmo ano)
  const rejectionKey = `${targetSchool.id}:${pro.id}`;
  const rejectedInYear =
    options?.currentYear !== undefined
      ? options?.rejectedStaffOffers?.[rejectionKey]
      : undefined;
  if (
    options?.currentYear !== undefined &&
    rejectedInYear !== undefined &&
    rejectedInYear >= options.currentYear
  ) {
    const unlockYear = options.currentYear + 1;
    const proRep = getProfessionalReputation(pro);
    return {
      demandedSalary: pro.salary,
      buyoutFee: 0,
      totalUpfrontCost: pro.salary,
      hasAffinity,
      isFromRival,
      isReluctant: true,
      proReputation: proRep,
      acceptanceChance: 0,
      blockedByLowReputation: false,
      blockedByRecentRejection: true,
      rejectionUnlocksYear: unlockYear,
      marketInflationPct: Math.round((marketHeatIndex - 1) * 100),
      competingInterestCount,
      offerBoostPct,
      factors: [
        {
          label: `Proposta recusada em ${options.currentYear}`,
          impact: 'negative',
          detail: `${pro.name} já recusou oferta da ${targetSchool.shortName} nesta temporada e encerrou conversas até o Carnaval ${unlockYear}.`,
        },
      ],
      reason: `Recusou proposta nesta temporada · novas conversas somente em ${unlockYear}.`,
    };
  }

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

  // Consideração / respaldo político real da agremiação na liga (inclui Vice-Presidência e Conselho)
  const targetBoardFx = computeSchoolBoardEffects(targetSchool);
  const targetConsideracao = clamp(
    Math.round(
      (targetSchool.politicalInfluence ?? 55) * 0.62 +
        targetPresRel * 0.38 +
        (targetInHolding ? 12 : 0) +
        (targetSchool.patronId ? 5 : 0) +
        targetBoardFx.politicalInfluenceBonus
    ),
    15,
    100
  );
  const currentBoardFx = currentSchool ? computeSchoolBoardEffects(currentSchool) : null;
  const currentConsideracao = currentSchool
    ? clamp(
        Math.round(
          (currentSchool.politicalInfluence ?? 55) * 0.62 +
            currentPresRel * 0.38 +
            (currentInHolding ? 12 : 0) +
            (currentSchool.patronId ? 5 : 0) +
            (currentBoardFx?.politicalInfluenceBonus ?? 0)
        ),
        15,
        100
      )
    : 45;

  // Estatura composta da agremiação (porte + prestígio + consideração + grupo + comunidade + diretoria executiva)
  const targetStature = clamp(
    Math.round(
      targetSchool.prestige * 0.42 +
        targetConsideracao * 0.22 +
        targetSchool.community * 0.16 +
        Math.min(12, targetSchool.historicalTitles * 1.8) +
        (targetDiv ? (6 - targetDiv.tier) * 4.2 : 8) +
        (targetSchool.patronId ? 5 : 0) +
        (targetInHolding ? 8 : 0) +
        targetBoardFx.marketNegotiationBonus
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
    const comebackPlan = targetSchool.relegationComebackPlan;
    const isRelevantRelegated =
      comebackPlan?.intensity === 'total' ||
      comebackPlan?.intensity === 'competitivo' ||
      targetSchool.prestige >= 72 ||
      targetSchool.historicalTitles >= 2;
    if (isRelevantRelegated) {
      const comebackPull = comebackPlan?.intensity === 'total' || targetSchool.prestige >= 80 ? 12 : 7;
      acceptance += comebackPull;
      factors.push({
        label: 'Operação Retorno de escola relevante',
        impact: 'positive',
        detail: `Apesar do descenso, o projeto agressivo de retorno da ${targetSchool.shortName} com caixa reforçado atrai reforços para voltar imediatamente ao grupo superior.`,
      });
    } else {
      acceptance -= 10;
      factors.push({
        label: 'Recém-rebaixada',
        impact: 'negative',
        detail: 'Queda recente pesa contra o atrativo esportivo da agremiação.',
      });
    }
  }

  // 7. Valorização por desempenho recente na apuração + leilão / concorrência da IA
  if ((pro.lastSeasonPriceDeltaPct ?? 0) >= 8 && pro.lastPriceDeltaReason) {
    notes.push(`Em alta pós-apuração (+${pro.lastSeasonPriceDeltaPct}%)`);
    factors.push({
      label: 'Valorização pós-apuração',
      impact: 'negative',
      detail: `${pro.lastPriceDeltaReason}.`,
    });
  }
  if (pro.lastVerdict === 'gabaritou') {
    mult *= 1.18;
    notes.push('Gabaritou quesito (+18%)');
    factors.push({
      label: 'Alta pós-apuração',
      impact: 'negative',
      detail: 'Gabaritou o quesito e está supervalorizado na janela (+18%).',
    });
  } else if (pro.lastVerdict === 'excelente') {
    mult *= 1.09;
    notes.push('Destaque na apuração (+9%)');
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

  const targetRelObj = computeSchoolRelevance(targetSchool, targetDiv, targetCouncil);
  const currentRelObj = currentSchool
    ? computeSchoolRelevance(currentSchool, currentDiv ?? undefined, currentCouncil)
    : null;
  const targetRelevance = targetRelObj.score;
  const currentRelevance = currentRelObj?.score ?? 0;
  const proRenown = getProfessionalRenownScore(pro);

  // 7a. Privilégio permanente de escolas grandes para contratar e manter segmentos renomados
  if (proRenown >= 82) {
    if (targetRelevance >= 78 || targetInHolding) {
      const elitePrivilege = clamp(
        Math.round(12 + (targetRelevance - 76) * 0.65 + (targetInHolding ? 4 : 0)),
        12,
        24
      );
      acceptance += elitePrivilege;
      factors.push({
        label: 'Privilégio de escola grande',
        impact: 'positive',
        detail: `Segmentos renomados (Renome ${proRenown}) priorizam o prestígio, estrutura e caixa de escolas grandes como a ${targetSchool.shortName} (${targetRelObj.tierLabel} · ${targetRelevance}/100).`,
      });
    } else if (targetRelevance < 64 && !hasAffinity) {
      const eliteResistance = clamp(
        Math.round(16 + (66 - targetRelevance) * 0.55 + (proRenown >= 88 ? 8 : 0)),
        16,
        30
      );
      acceptance -= eliteResistance;
      mult *= 1.24;
      isReluctant = true;
      if (proRenown >= 86 && offerBoostPct < 28) {
        blockedByLowReputation = true;
      }
      notes.push(`Segmento renomado prioriza escolas grandes (+24%)`);
      factors.push({
        label: 'Segmento renomado prioriza escolas grandes',
        impact: 'negative',
        detail: `Profissional de grife (Renome ${proRenown}) dá preferência natural às escolas grandes e cobra ágio alto para considerar a ${targetSchool.shortName} (${targetRelevance}/100).`,
      });
    }
  }

  // 7b. Peso decisivo da RELEVÂNCIA DA ESCOLA em negociações acirradas (disputas, leilões e sondagens diretas)
  const isHeatedNegotiation = competingInterestCount >= 1 || offerBoostPct > 0 || isPoaching;
  if (isHeatedNegotiation) {
    if (targetRelevance >= 82) {
      const relBonus = clamp(
        Math.round((targetRelevance - 76) * 0.85) + (competingInterestCount >= 1 ? 6 : 3),
        10,
        22
      );
      acceptance += relBonus;
      if (competingInterestCount >= 1) {
        mult *= 0.94;
      }
      notes.push(`Relevância ${targetRelObj.tierLabel} (${targetRelevance}/100)`);
      factors.push({
        label: 'Relevância da escola na disputa',
        impact: 'positive',
        detail: `Em negociações acirradas, a estatura ${targetRelObj.tierLabel.toLowerCase()} da ${targetSchool.shortName} (relevância ${targetRelevance}/100) pesa fortemente na escolha do segmento.`,
      });
    } else if (targetRelevance >= 72) {
      const relBonus = competingInterestCount >= 1 ? 8 : 5;
      acceptance += relBonus;
      factors.push({
        label: 'Relevância da escola na disputa',
        impact: 'positive',
        detail: `O peso de vitrine da ${targetSchool.shortName} (relevância ${targetRelevance}/100) ajuda a vencer a concorrência.`,
      });
    } else if (competingInterestCount >= 1 && targetRelevance < 62 && !hasAffinity) {
      const relPenalty = clamp(
        Math.round((64 - targetRelevance) * 0.55) + competingInterestCount * 3,
        10,
        22
      );
      acceptance -= relPenalty;
      mult *= 1.12;
      isReluctant = true;
      notes.push(`Menor relevância em disputa acirrada (+12%)`);
      factors.push({
        label: 'Relevância da escola na disputa',
        impact: 'negative',
        detail: `Com ${competingInterestCount} concorrente(s) na mesa, o segmento pondera a relevância menor da ${targetSchool.shortName} (${targetRelevance}/100) e exige contrapartida maior.`,
      });
    }
  }

  if (isPoaching && currentSchool) {
    const relevanceGap = targetRelevance - currentRelevance;
    if (relevanceGap >= 12) {
      const jumpBonus = clamp(Math.round(relevanceGap * 0.65), 10, 22);
      acceptance += jumpBonus;
      factors.push({
        label: 'Salto de relevância',
        impact: 'positive',
        detail: `Trocar ${currentSchool.shortName} (${currentRelevance}/100) pela ${targetSchool.shortName} (${targetRelevance}/100) representa grande ganho de vitrine e projeção.`,
      });
    } else if (relevanceGap <= -12 && !hasAffinity) {
      const dropPen = clamp(Math.round(Math.abs(relevanceGap) * 0.72), 12, 24);
      acceptance -= dropPen;
      mult *= 1.18;
      isReluctant = true;
      notes.push(`Queda de relevância (+18%)`);
      factors.push({
        label: 'Queda de relevância',
        impact: 'negative',
        detail: `O profissional reluta em trocar a relevância de ${currentSchool.shortName} (${currentRelevance}/100) pela ${targetSchool.shortName} (${targetRelevance}/100) sem oferta muito superior.`,
      });
    }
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

  // 9. Equilíbrio de Mercado: segmentos renomados respeitam piso de grife + relevância da escola
  const renownFloor = getRenownMinimumSalary(pro, effectiveIndex);
  const baseDemanded = Math.max(
    renownFloor,
    Math.round((pro.salary * mult * effectiveIndex) / 1000) * 1000
  );
  const demandedSalary =
    offerBoostPct > 0
      ? Math.round((baseDemanded * (1 + offerBoostPct / 100)) / 1000) * 1000
      : baseDemanded;

  const salaryLiftPct = pro.salary > 0 ? Math.round(((demandedSalary - pro.salary) / pro.salary) * 100) : 0;
  if (salaryLiftPct >= 10) {
    const moneyDominance = Math.min(44, Math.round(salaryLiftPct * 1.05));
    acceptance += moneyDominance;
    factors.push({
      label: `Proposta financeira forte (+${salaryLiftPct}%)`,
      impact: 'positive',
      detail: `Salto salarial de +${salaryLiftPct}% frente ao contrato atual fortalece a proposta na mesa.`,
    });
  }

  if (offerBoostPct > 0) {
    const boostPoints = Math.round(offerBoostPct * 1.3);
    acceptance += boostPoints;
    if (offerBoostPct >= 20) blockedByLowReputation = false;
    factors.push({
      label: `Oferta agressiva (+${offerBoostPct}%)`,
      impact: 'positive',
      detail: `Proposta acima do mercado (+${offerBoostPct}%) ajuda a superar resistências na negociação.`,
    });
  }

  const buyoutFee =
    currentSchool && currentSchool.id !== targetSchool.id
      ? Math.round((pro.salary * effectiveIndex * 0.42 * Math.max(1, pro.contractYears)) / 1000) * 1000
      : 0;

  // Compressão logística sensível ao dinheiro, relevância e salto para escolas maiores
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
    schoolRelevanceScore: targetRelevance,
    schoolRelevanceLabel: targetRelObj.tierLabel,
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

  // 2. Resultado coletivo da escola (valorização pós-apuração impacta diretamente a pedida!)
  if (school.lastRank === 1) {
    raisePct += 14;
    factors.push({
      label: 'Campeã na apuração',
      impact: 'negative',
      detail: 'Título valoriza o elenco e eleva fortemente a pedida salarial (+14%).',
    });
  } else if (school.lastSeasonMovement === 'promoted') {
    raisePct += 11;
    factors.push({
      label: 'Acesso conquistado',
      impact: 'negative',
      detail: 'Acesso ao grupo superior valoriza o passe do segmento (+11%).',
    });
  } else if (school.lastRank > 0 && school.lastRank <= 3) {
    raisePct += 7;
    factors.push({
      label: 'Desfile das Campeãs / Pódio',
      impact: 'negative',
      detail: 'Campanha no G3 valoriza o profissional no mercado (+7%).',
    });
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

  // 4. Afinidade, relevância da escola sob assédio e duração mais longa
  const div = state.divisions[school.divisionId];
  const council = div ? state.councils?.[div.leagueId] : undefined;
  const relObj = computeSchoolRelevance(school, div, council);
  let relevanceWithRaiseAdj = 0;
  let relevanceWithoutRaiseAdj = 0;

  if (competingInterestCount > 0) {
    if (relObj.score >= 80) {
      raisePct -= 6;
      relevanceWithRaiseAdj = 10;
      relevanceWithoutRaiseAdj = 12;
      factors.push({
        label: `Relevância ${relObj.tierLabel} na disputa`,
        impact: 'positive',
        detail: `Mesmo com assédio de rivais, o peso e a vitrine da ${school.shortName} (${relObj.score}/100) facilitam a renovação (-6% na pedida).`,
      });
    } else if (relObj.score >= 70) {
      raisePct -= 3;
      relevanceWithRaiseAdj = 5;
      relevanceWithoutRaiseAdj = 6;
    } else if (relObj.score < 58 && !hasAffinity) {
      raisePct += 5;
      relevanceWithRaiseAdj = -10;
      relevanceWithoutRaiseAdj = -12;
      factors.push({
        label: 'Assédio de escolas mais relevantes',
        impact: 'negative',
        detail: `Sob disputa acirrada, a menor relevância da ${school.shortName} (${relObj.score}/100) dificulta segurar o segmento (+5% na pedida).`,
      });
    }
  }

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

  raisePct = clamp(Math.round(raisePct), -8, 60);
  const effIdx = getEffectiveStaffPriceIndex(state.economy?.priceIndex ?? 1, heat.inflationIndex);
  const renownFloor = getRenownMinimumSalary(pro, effIdx);
  const demandedSalary = Math.max(
    renownFloor,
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
    (hasAffinity ? 6 : 0) +
    relevanceWithRaiseAdj -
    (hasCrisis ? 20 : 0) -
    (school.lastSeasonMovement === 'relegated' && !hasAffinity ? 18 : 0) -
    (repGap >= 16 && !hasAffinity ? 14 : 0) -
    competingInterestCount * 5;

  let acceptWithoutRaise =
    (demandsRaise ? 62 - raisePct * 1.45 : 88) +
    (hasAffinity ? 18 : 0) +
    relevanceWithoutRaiseAdj -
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
    schoolRelevanceScore: relObj.score,
    schoolRelevanceLabel: relObj.tierLabel,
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
  const news: MarketNewsItem[] = [];
  const poachOffers: StaffPoachOffer[] = [];
  const decisions: AiStaffDecision[] = [];
  let newGenSeq = 0;

  for (const [id, p] of Object.entries(professionals)) {
    const isPlayerAvatar =
      (protectedProId && id === protectedProId) || id === 'pro_player_carnavalesco';
    const nextAge = p.age + 1;
    const careerStartYear = deriveCareerStartYear(p.careerStartYear, p.age, year - 1, id);

    // Ciclo geracional avançado: aposenta profissionais da IA com 60+ anos de atuação no Carnaval
    // (ou data fixa, ex.: Neguinho da Beija-Flor após 10 temporadas) e gera novas gerações continuamente!
    const retirementCheck = shouldProfessionalRetireByTenure(
      { ...p, careerStartYear },
      year,
      Boolean(isPlayerAvatar)
    );
    if (retirementCheck.retire) {
      const prevSchool = p.schoolId ? schools[p.schoolId] : null;
      const prevDiv = prevSchool ? divisions[prevSchool.divisionId] : null;
      if (prevSchool) {
        decisions.push({
          schoolId: prevSchool.id,
          role: p.role,
          action: 'expired',
          proId: p.id,
          proName: p.name,
          reason: `Aposentadoria após ${retirementCheck.tenureYears} anos no Carnaval (${retirementCheck.reason}).`,
        });
      }
      if (
        p.isHistorical ||
        p.overall >= 82 ||
        Boolean(p.fixedRetirementYear) ||
        (prevDiv && prevDiv.tier <= 2) ||
        (prevSchool && prevSchool.id === playerSchoolId)
      ) {
        news.push({
          id: `news_retire_pro_${year}_${p.id}`,
          year,
          city: prevSchool?.city ?? p.cityOrigin,
          type: 'release',
          headline: `Aposentadoria no Carnaval: ${p.name} encerra carreira após ${retirementCheck.tenureYears} anos de samba`,
          detail: prevSchool
            ? `${STAFF_ROLE_LABELS[p.role]} se despede da ${prevSchool.shortName} (${retirementCheck.reason}), abrindo espaço para a nova geração.`
            : `${STAFF_ROLE_LABELS[p.role]} encerra sua história no mundo do Carnaval e passa o bastão à nova safra de talentos.`,
        });
      }
      // Para cada profissional aposentado, nasce um talento da nova geração no mesmo segmento e cidade!
      newGenSeq += 1;
      const rookie = spawnNextGenerationProfessional({
        role: p.role,
        city: prevSchool?.city ?? p.cityOrigin,
        nextYear: year,
        sequence: newGenSeq,
        targetOverall: p.overall,
        retiredMentorName: p.name,
      });
      updatedPros[rookie.id] = rookie;
      continue;
    }

    updatedPros[id] = {
      ...p,
      age: nextAge,
      careerStartYear,
      competingInterestCount: 0,
    };
  }
  const protectedCarnSchoolId =
    protectedSchoolId ??
    (protectedProId ? updatedPros[protectedProId]?.schoolId ?? null : null);

  const prevHeatIndex = previousMarketHeat?.inflationIndex ?? 1.0;
  let biddingWarsCount = 0;
  const roleHeatCounter: Partial<Record<StaffRole, number>> = {};
  const safeIdx = getEffectiveStaffPriceIndex(priceIndex, prevHeatIndex);
  const expectedRankBySchool = buildExpectedRankMap(schools, divisions);

  // Mapeia resultados completos da apuração anterior por escola (incluindo notas por quesito e incidentes)
  const fullResultMap = new Map<
    string,
    { result: SchoolParadeResult; total: number; city: CityId; gapToChampTenths: number }
  >();
  if (previousResults) {
    for (const [divId, list] of Object.entries(previousResults)) {
      if (!list || list.length === 0) continue;
      const div = divisions[divId as DivisionId];
      const champTenths = list[0]?.finalTotalTenths ?? 0;
      for (const r of list) {
        fullResultMap.set(r.schoolId, {
          result: r,
          total: list.length,
          city: div?.city ?? schools[r.schoolId]?.city ?? 'RJ',
          gapToChampTenths: Math.max(0, champTenths - r.finalTotalTenths),
        });
      }
    }
  }

  // Perfil de urgência pós-apuração para reforço intenso de segmentos por escola IA
  type PostApuracaoUrgency =
    | 'title_heartbreak'
    | 'relegation_overhaul'
    | 'promoted_fortify'
    | 'underperformed'
    | 'steady';
  const schoolUrgencyMap = new Map<string, PostApuracaoUrgency>();
  for (const s of Object.values(schools)) {
    const info = fullResultMap.get(s.id);
    const expRank = expectedRankBySchool.get(s.id) ?? Math.ceil((info?.total ?? 10) / 2);
    if (relegatedSchoolIds.has(s.id) || (info && info.result.rank >= Math.max(2, info.total - 1))) {
      schoolUrgencyMap.set(s.id, 'relegation_overhaul');
    } else if (s.lastSeasonMovement === 'promoted') {
      schoolUrgencyMap.set(s.id, 'promoted_fortify');
    } else if (info && info.result.rank >= 2 && info.result.rank <= 3 && info.gapToChampTenths <= 12) {
      schoolUrgencyMap.set(s.id, 'title_heartbreak');
    } else if (info && info.result.rank - expRank >= 3) {
      schoolUrgencyMap.set(s.id, 'underperformed');
    } else {
      schoolUrgencyMap.set(s.id, 'steady');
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
    // Fidelidade vitalícia ao pavilhão (ex.: Neguinho da Beija-Flor, Ernesto Teixeira):
    // nunca é dispensado, nunca pede rescisão e renova automaticamente até a aposentadoria!
    if (isExclusiveAtHomeSchool(pro)) {
      const yearsUntilFixed =
        typeof pro.fixedRetirementYear === 'number'
          ? Math.max(1, pro.fixedRetirementYear - year)
          : Math.max(2, pro.contractYears);
      pro.contractYears = yearsUntilFixed;
      pro.lastDecisionSummary = `Fidelidade exclusiva ao pavilhão mantida para ${year}.`;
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
    const schoolRelScore = computeSchoolRelevance(school, div, councils?.[div.leagueId]).score;
    const isBigSchoolBudget = schoolRelScore >= 76 || Boolean(councils?.[div.leagueId]?.eliteHolding?.members.some((m) => m.schoolId === school.id));
    const isComebackRelegated =
      relegatedSchoolIds.has(school.id) &&
      (school.relegationComebackPlan?.intensity === 'total' ||
        school.relegationComebackPlan?.intensity === 'competitivo' ||
        school.prestige >= 66);
    const maxRoleSalary = Math.max(
      div.baseBudget * (isBigSchoolBudget ? 0.27 : isComebackRelegated ? 0.25 : 0.16),
      school.annualRevenue * (isBigSchoolBudget ? 0.29 : isComebackRelegated ? 0.26 : 0.19) * safeIdx
    );

    // 1c. DEMISSÃO ATIVA POR RESULTADO (IA troca segmento mesmo com contrato vigente se rendeu mal!)
    if (segEval && pro.contractYears >= 1) {
      let fireChance = 0;
      const isDemandingDiv = div.tier <= 2 || school.prestige >= 74;
      if (segEval.verdict === 'critico') {
        fireChance = isDemandingDiv ? 0.74 : 0.64;
      } else if (segEval.verdict === 'pressionado') {
        fireChance =
          segEval.expectationDelta <= -3
            ? 0.44
            : segEval.avgTenthsLostPerQuesito >= 2.2 && isDemandingDiv
              ? 0.34
              : 0.22;
      } else if (
        segEval.verdict === 'estavel' &&
        isDemandingDiv &&
        segEval.avgTenthsLostPerQuesito >= 2.5 &&
        segEval.expectationDelta <= -2
      ) {
        fireChance = 0.20;
      }
      if (segEval.incidentHeat >= 2.0) {
        fireChance += 0.26;
      }
      if (relegatedSchoolIds.has(school.id) && !segEval.gabaritou) {
        fireChance += 0.34;
      }
      // Novo presidente tende a reformular Carnavalesco e Diretor de Carnaval se não brilharam
      if (
        hadPresidentChange &&
        (pro.role === 'carnavalesco' || pro.role === 'diretor_carnaval') &&
        segEval.verdict !== 'gabaritou' &&
        segEval.verdict !== 'excelente'
      ) {
        fireChance += 0.38;
      }
      const schoolUrgency = schoolUrgencyMap.get(school.id) ?? 'steady';
      // REFORÇO INTENSO PÓS-APURAÇÃO:
      // - Vice/3º que perdeu título por décimos troca cirurgicamente o segmento que perdeu nota!
      // - Ameaçadas/rebaixadas fazem reformulação agressiva dos pontos fracos!
      // - Recém-promovidas trocam segmentos cujo OVR ficou muito abaixo do novo grupo!
      if (schoolUrgency === 'title_heartbreak' && segEval.avgTenthsLostPerQuesito >= 1.4 && !segEval.gabaritou) {
        fireChance += 0.34;
      } else if (schoolUrgency === 'relegation_overhaul' && segEval.verdict !== 'gabaritou' && segEval.verdict !== 'excelente') {
        fireChance += 0.32;
      } else if (schoolUrgency === 'underperformed' && segEval.avgTenthsLostPerQuesito >= 1.6) {
        fireChance += 0.24;
      } else if (schoolUrgency === 'promoted_fortify') {
        const tierBaselineOvr = div.tier === 1 ? 82 : div.tier === 2 ? 73 : div.tier === 3 ? 64 : 56;
        if (pro.overall <= tierBaselineOvr - 6 && !segEval.gabaritou) {
          fireChance += 0.42;
        }
      }
      // Ídolo da escola tem blindagem parcial, e campeã/gabarito quase nunca demite
      if (hasAffinity) fireChance *= 0.50;
      if (segEval.gabaritou || prevRes?.status === 'champion') fireChance = 0;
      // Escola muito sem caixa evita rescindir contrato longo com multa alta
      if (school.budget < 0 && pro.contractYears >= 2 && segEval.verdict !== 'critico') {
        fireChance *= 0.48;
      }

      if (fireChance > 0 && Math.random() < clamp(fireChance, 0, 0.94)) {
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
    // REGRA CONTRATUAL: carnavalescos SÓ recebem pedido de renovação quando o contrato chega ao fim (bloco 1e).
    if (
      pro.role !== 'carnavalesco' &&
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
        if ((div.tier === 1 && segEval.verdict === 'gabaritou') || (div.tier <= 2 && prevRes?.status === 'champion' && pro.role === 'diretor_carnaval')) {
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

  // 2. Scouting inteligente: escolas grandes têm prioridade pelos melhores segmentos e rebaixadas relevantes reagem agressivamente!
  const cpuSchools = Object.values(schools)
    .filter((s) => s.id !== playerSchoolId)
    .sort((a, b) => {
      const da = divisions[a.divisionId];
      const db = divisions[b.divisionId];
      const relA = computeSchoolRelevance(a, da, da ? councils?.[da.leagueId] : undefined).score;
      const relB = computeSchoolRelevance(b, db, db ? councils?.[db.leagueId] : undefined).score;
      const comebackA =
        relegatedSchoolIds.has(a.id)
          ? a.relegationComebackPlan?.intensity === 'total' || a.prestige >= 74
            ? 26
            : a.relegationComebackPlan?.intensity === 'competitivo' || a.prestige >= 60
              ? 16
              : 6
          : 0;
      const comebackB =
        relegatedSchoolIds.has(b.id)
          ? b.relegationComebackPlan?.intensity === 'total' || b.prestige >= 74
            ? 26
            : b.relegationComebackPlan?.intensity === 'competitivo' || b.prestige >= 60
              ? 16
              : 6
          : 0;
      const resA = fullResultMap.get(a.id)?.result;
      const resB = fullResultMap.get(b.id)?.result;
      const urgA =
        comebackA +
        (a.lastSeasonMovement === 'promoted' ? 10 : 0) +
        (resA && resA.rank > (expectedRankBySchool.get(a.id) ?? 6) + 2 ? 6 : 0);
      const urgB =
        comebackB +
        (b.lastSeasonMovement === 'promoted' ? 10 : 0) +
        (resB && resB.rank > (expectedRankBySchool.get(b.id) ?? 6) + 2 ? 6 : 0);

      // Escolas grandes do Grupo Especial sempre vão primeiro ao mercado; logo depois rebaixadas em Operação Retorno e demais divisões
      const priorityA = (6 - da.tier) * 24 + relA * 1.15 + (a.budget > 0 ? 12 : -8) + urgA;
      const priorityB = (6 - db.tier) * 24 + relB * 1.15 + (b.budget > 0 ? 12 : -8) + urgB;
      return priorityB - priorityA;
    });

  for (const school of cpuSchools) {
    const div = divisions[school.divisionId];
    const schoolRel = computeSchoolRelevance(school, div, councils?.[div.leagueId]).score;
    const isBigBuyer =
      schoolRel >= 76 ||
      Boolean(councils?.[div.leagueId]?.eliteHolding?.members.some((m) => m.schoolId === school.id));
    const isComebackBuyer =
      relegatedSchoolIds.has(school.id) &&
      (school.relegationComebackPlan?.intensity === 'total' ||
        school.relegationComebackPlan?.intensity === 'competitivo' ||
        school.prestige >= 66);

    for (const role of ALL_STAFF_ROLES) {
      if (role === 'carnavalesco' && protectedCarnSchoolId && school.id === protectedCarnSchoolId) {
        continue;
      }
      const current = Object.values(updatedPros).find(
        (p) => p.schoolId === school.id && p.role === role
      );
      if (current) continue;

      const schoolUrgency = schoolUrgencyMap.get(school.id) ?? 'steady';
      const urgencyBudgetLift =
        schoolUrgency === 'relegation_overhaul'
          ? 1.24
          : schoolUrgency === 'title_heartbreak'
            ? 1.22
            : schoolUrgency === 'promoted_fortify'
              ? 1.20
              : schoolUrgency === 'underperformed'
                ? 1.14
                : 1.0;
      const baseRatio = isBigBuyer ? 0.27 : isComebackBuyer ? 0.25 : 0.18;
      const budgetMult =
        (school.budget > div.baseBudget * 0.55 || school.patronId || isBigBuyer || isComebackBuyer
          ? 1.28
          : school.budget < 0
            ? 0.85
            : 1.0) * urgencyBudgetLift;
      const maxAffordable =
        Math.max(div.baseBudget, school.annualRevenue) *
        baseRatio *
        budgetMult *
        Math.max(0.95, safeIdx);

      const candidates = Object.values(updatedPros)
        .filter((p) => {
          if (p.schoolId !== null || p.role !== role) return false;
          if ((protectedProId && p.id === protectedProId) || p.id === 'pro_player_carnavalesco') return false;
          if (isExclusiveToOtherSchool(p, school.id)) return false;
          if (dismissedBySchoolRole.has(`${school.id}:${p.id}`)) return false;
          if (isCarnavalescoBlockedByLowVisibility(p, school, div)) return false;
          const quote = evaluateContractQuote(p, school, schools, priceIndex, {
            divisions,
            councils,
            marketHeatIndex: prevHeatIndex,
          });
          // Segmentos famosos / de alto patamar recusam propostas de grupos inferiores se a escola não compensar
          if (quote.blockedByExclusivity) return false;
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
              !isExclusiveToOtherSchool(p, school.id) &&
              !isCarnavalescoBlockedByLowVisibility(p, school, div)
          )
          .sort((a, b) => a.salary - b.salary)[0] ??
        Object.values(updatedPros)
          .filter(
            (p) =>
              p.schoolId === null &&
              p.role === role &&
              (!protectedProId || p.id !== protectedProId) &&
              p.id !== 'pro_player_carnavalesco' &&
              !isExclusiveToOtherSchool(p, school.id)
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
          // O PRÓPRIO SEGMENTO decide qual escola escolher ponderando fortemente a RELEVÂNCIA DA ESCOLA + proposta!
          const bidderRelMap = new Map<string, { score: number; tierLabel: SchoolRelevanceTierLabel }>();
          let maxBidderRel = 0;
          for (const b of competingBidders) {
            const bDiv = divisions[b.divisionId];
            const rel = computeSchoolRelevance(b, bDiv, bDiv ? councils?.[bDiv.leagueId] : undefined);
            bidderRelMap.set(b.id, rel);
            if (rel.score > maxBidderRel) maxBidderRel = rel.score;
          }

          const rankedOffers = competingBidders
            .map((bidder) => {
              const bDiv = divisions[bidder.divisionId];
              const bRel = bidderRelMap.get(bidder.id) ?? { score: 50, tierLabel: 'Em Consolidação' as const };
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
              // Em disputa acirrada (2+ escolas), relevância da agremiação pesa decisivamente!
              const relGapFromLeader = maxBidderRel - bRel.score;
              const relevanceWeight =
                bRel.score * 0.85 +
                (relGapFromLeader <= 2 ? 12 : -relGapFromLeader * 0.48);
              const appeal =
                q.acceptanceChance +
                relevanceWeight +
                (canAfford ? 18 : -40) +
                (Math.random() * 12 - 6);
              return { bidder, bRel, q, appeal, canAfford };
            })
            .sort((a, b) => b.appeal - a.appeal);

          const best = rankedOffers.find((r) => r.canAfford) ?? rankedOffers[0];
          if (best) {
            winnerSchool = best.bidder;
            winnerQuote = best.q;
          }
        }

        const winnerDiv = divisions[winnerSchool.divisionId];
        const winnerRelScore = computeSchoolRelevance(
          winnerSchool,
          winnerDiv,
          councils?.[winnerDiv.leagueId]
        ).score;
        const winnerIsBigOrComeback =
          winnerRelScore >= 76 ||
          winnerSchool.relegationComebackPlan?.intensity === 'total' ||
          winnerSchool.relegationComebackPlan?.intensity === 'competitivo';
        const winnerCap =
          Math.max(winnerDiv.baseBudget, winnerSchool.annualRevenue) *
          (winnerIsBigOrComeback ? 0.29 : 0.22) *
          (winnerSchool.budget > winnerDiv.baseBudget * 0.5 || winnerSchool.patronId || winnerIsBigOrComeback ? 1.3 : 1.0) *
          Math.max(0.95, safeIdx);
        const rawAgreed = Math.min(
          Math.round(winnerCap),
          Math.round((winnerQuote.demandedSalary * (competingBidders.length >= 2 ? 1 : auctionPremium)) / 1000) * 1000
        );
        const agreedSalary = normalizeSalaryByRenown(chosen, rawAgreed, safeIdx);
        const years =
          chosen.overall >= 84 || chosen.affinitySchoolIds.includes(winnerSchool.id)
            ? 2 + (Math.random() < 0.4 ? 1 : 0)
            : 1 + (Math.random() < 0.6 ? 1 : 0);

        chosen.schoolId = winnerSchool.id;
        chosen.salary = agreedSalary;
        chosen.contractYears = years;

        const chosenEval = segEvalByProId.get(chosen.id);
        const beatenBidders = competingBidders.filter((b) => b.id !== winnerSchool.id);
        const beatenNames = beatenBidders.map((b) => b.shortName);
        const winnerRel = computeSchoolRelevance(
          winnerSchool,
          winnerDiv,
          councils?.[winnerDiv.leagueId]
        );
        const maxBeatenRel = beatenBidders.reduce((mx, b) => {
          const bDiv = divisions[b.divisionId];
          const r = computeSchoolRelevance(b, bDiv, bDiv ? councils?.[bDiv.leagueId] : undefined).score;
          return Math.max(mx, r);
        }, 0);
        const wonByRelevance = beatenNames.length > 0 && winnerRel.score >= 76 && winnerRel.score >= maxBeatenRel + 6;
        const signReason =
          beatenNames.length > 0
            ? wonByRelevance
              ? `Venceu disputa acirrada contra ${beatenNames.slice(0, 2).join(' e ')} pelo peso e relevância (${winnerRel.tierLabel} · ${winnerRel.score}/100) pagando ${formatCurrency(agreedSalary)}/ano.`
              : `Venceu leilão contra ${beatenNames.slice(0, 2).join(' e ')} pagando ${formatCurrency(agreedSalary)}/ano (${chosenEval?.quesitoNote ?? `OVR ${chosen.overall}`}).`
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

  // 3. Assédio intenso e guerras de propostas: escolas grandes e rebaixadas em Operação Retorno vão com força ao mercado!
  const richBuyers = cpuSchools.filter((s) => {
    const div = divisions[s.divisionId];
    const relScore = computeSchoolRelevance(s, div, councils?.[div.leagueId]).score;
    const isRelegatedComeback =
      relegatedSchoolIds.has(s.id) &&
      (s.relegationComebackPlan?.intensity === 'total' ||
        s.relegationComebackPlan?.intensity === 'competitivo' ||
        s.prestige >= 66);
    return (
      isRelegatedComeback ||
      relScore >= 74 ||
      (div.tier <= 2 && (s.budget > div.baseBudget * 0.22 || Boolean(s.patronId) || s.prestige >= 80))
    );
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
        if (isExclusiveAtHomeSchool(p)) return false;
        // REGRA CONTRATUAL: carnavalesco com contrato vigente só pode sair após o fim da apuração ou término contratual
        if (p.role === 'carnavalesco' && p.contractYears >= 1) return false;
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

  // 3b) Assédio intenso e leilões IA → IA (reforço agressivo pós-apuração: até 26 disputas priorizando escolas urgentes!)
  const urgencyWeight = (sid: string): number => {
    const u = schoolUrgencyMap.get(sid);
    if (u === 'title_heartbreak') return 30;
    if (u === 'relegation_overhaul') return 26;
    if (u === 'promoted_fortify') return 24;
    if (u === 'underperformed') return 16;
    return 0;
  };
  const prioritizedBuyers = [...richBuyers].sort(
    (a, b) => urgencyWeight(b.id) + b.prestige * 0.25 - (urgencyWeight(a.id) + a.prestige * 0.25)
  );
  let aiPoachCount = 0;
  for (const buyer of prioritizedBuyers) {
    if (aiPoachCount >= 26) break;
    const buyerUrgency = schoolUrgencyMap.get(buyer.id) ?? 'steady';
    const engageProb = buyerUrgency === 'steady' ? 0.76 : 0.94;
    if (Math.random() > engageProb) continue;
    const buyerDiv = divisions[buyer.divisionId];

    const buyerSlots = ALL_STAFF_ROLES.map((role) => {
      const pro = Object.values(updatedPros).find((p) => p.schoolId === buyer.id && p.role === role);
      const ev = pro ? segEvalByProId.get(pro.id) : null;
      const weakPriority =
        (pro?.overall ?? 60) +
        (ev ? ev.performanceScore * 0.35 - ev.avgTenthsLostPerQuesito * 3.5 : 0);
      return { role, pro, ev, weakPriority };
    })
      .filter((slot) => {
        if (slot.role === 'carnavalesco' && protectedCarnSchoolId && buyer.id === protectedCarnSchoolId) {
          return false;
        }
        if (slot.pro && ((protectedProId && slot.pro.id === protectedProId) || slot.pro.id === 'pro_player_carnavalesco')) {
          return false;
        }
        if (slot.pro && isExclusiveAtHomeSchool(slot.pro)) {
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
        if (isExclusiveToOtherSchool(p, buyer.id) || isExclusiveAtHomeSchool(p)) return false;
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
      const buyerRel = computeSchoolRelevance(buyer, buyerDiv, councils?.[buyerDiv.leagueId]);
      const sellerRel = computeSchoolRelevance(seller, sellerDiv, councils?.[sellerDiv.leagueId]);
      const relevanceGap = buyerRel.score - sellerRel.score;
      const isBigRaidOnSmall =
        sellerDiv.tier > buyerDiv.tier || relevanceGap >= 12 || buyer.prestige >= seller.prestige + 10;
      const bidLift = (targetEval?.gabaritou ? 1.36 : isBigRaidOnSmall ? 1.32 : 1.24) + Math.random() * 0.16;
      const newSal = Math.round((targetPro.salary * bidLift) / 1000) * 1000;

      // O segmento avalia aceitar a mudança para `buyer` considerando relevância da escola, grupo, porte e proposta!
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

      // Em negociações acirradas, a diferença de relevância entre compradora e vendedora pesa decisivamente!
      const smallRetentionCap = isBigRaidOnSmall
        ? clamp(0.16 - Math.max(0, relevanceGap - 10) * 0.005, 0.06, 0.20)
        : clamp(0.40 - relevanceGap * 0.012, 0.18, 0.72);
      const proPrefersStay =
        Math.random() * 100 >
        clamp(buyerQuote.acceptanceChance + (isBigRaidOnSmall ? 14 : 4) + relevanceGap * 0.45, 10, 96);
      if ((sellerCanMatch && Math.random() < smallRetentionCap) || (proPrefersStay && !isBigRaidOnSmall)) {
        const counterSal = Math.round((newSal * (sellerCanMatch ? 1.08 : 1.02)) / 1000) * 1000;
        targetPro.salary = Math.max(targetPro.salary, counterSal);
        // Regra contratual: carnavalesco não renova antecipadamente se ainda tem contrato vigente
        if (targetPro.role !== 'carnavalesco' || targetPro.contractYears <= 0) {
          targetPro.contractYears = Math.max(2, targetPro.contractYears + 1);
        }
        const holdReason =
          sellerRel.score >= buyerRel.score + 6
            ? `Segurou o assédio da ${buyer.shortName} apoiada na maior relevância da ${seller.shortName} (${sellerRel.score}/100) e valorização para ${formatCurrency(targetPro.salary)}/ano.`
            : `Cobriu o leilão da ${buyer.shortName} com aumento pesado (${formatCurrency(targetPro.salary)}/ano) para manter o segmento.`;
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
          headline: `${seller.shortName} cobre oferta e segura ${targetPro.name} contra a ${buyer.shortName}`,
          detail: `${STAFF_ROLE_LABELS[targetPro.role]} valorizado para ${formatCurrency(targetPro.salary)}/ano — ${holdReason}`,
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

  // 3c) OPERAÇÃO RETORNO DE REBAIXADAS: escolas rebaixadas de maior relevância se reforçam ativamente
  // para tentar voltar imediatamente ao grupo superior (proporcional à sua relevância)!
  const relegatedComebackSchools = cpuSchools.filter((s) => relegatedSchoolIds.has(s.id));
  for (const relSchool of relegatedComebackSchools) {
    const relDiv = divisions[relSchool.divisionId];
    if (!relDiv) continue;
    const plan = relSchool.relegationComebackPlan;
    const relScore = Math.max(
      plan?.relevanceScore ?? 0,
      computeSchoolRelevance(relSchool, relDiv, councils?.[relDiv.leagueId]).score
    );
    const maxUpgrades =
      plan?.intensity === 'total' || relScore >= 72
        ? 3
        : plan?.intensity === 'competitivo' || relScore >= 56
          ? 2
          : 1;
    const comebackCap =
      Math.max(relDiv.baseBudget, relSchool.annualRevenue) *
      (maxUpgrades === 3 ? 0.30 : maxUpgrades === 2 ? 0.24 : 0.18) *
      Math.max(1.0, safeIdx);

    const weakRoles = ALL_STAFF_ROLES.map((role) => {
      if (role === 'carnavalesco' && protectedCarnSchoolId && relSchool.id === protectedCarnSchoolId) {
        return null;
      }
      const curr = Object.values(updatedPros).find((p) => p.schoolId === relSchool.id && p.role === role);
      if (curr && ((protectedProId && curr.id === protectedProId) || curr.id === 'pro_player_carnavalesco')) {
        return null;
      }
      // Preserva quem gabaritou ou é destaque absoluto mesmo na queda
      const ev = curr ? segEvalByProId.get(curr.id) : null;
      if (ev?.gabaritou && curr && curr.overall >= 82) return null;
      return { role, curr, ovr: curr?.overall ?? 55 };
    })
      .filter((x): x is { role: StaffRole; curr: Professional | undefined; ovr: number } => Boolean(x))
      .sort((a, b) => a.ovr - b.ovr);

    let upgradesDone = 0;
    for (const slot of weakRoles) {
      if (upgradesDone >= maxUpgrades) break;
      // Busca primeiro agentes livres fortes ou destaques de divisões iguais/inferiores
      const reinforcement = Object.values(updatedPros)
        .filter((p) => {
          if (p.role !== slot.role) return false;
          if (p.id === slot.curr?.id || p.schoolId === relSchool.id || p.schoolId === playerSchoolId) return false;
          if ((protectedProId && p.id === protectedProId) || p.id === 'pro_player_carnavalesco') return false;
          if (dismissedBySchoolRole.has(`${relSchool.id}:${p.id}`)) return false;
          if (isCarnavalescoBlockedByLowVisibility(p, relSchool, relDiv)) return false;
          if (p.overall < slot.ovr + 3) return false;
          if (p.schoolId) {
            const seller = schools[p.schoolId];
            const sellerDiv = seller ? divisions[seller.divisionId] : undefined;
            if (!seller || !sellerDiv) return false;
            const sellerRel = computeSchoolRelevance(seller, sellerDiv, councils?.[sellerDiv.leagueId]).score;
            // Rebaixada relevante só pesca de escola de divisão igual/inferior ou de menor relevância
            if (sellerDiv.tier < relDiv.tier && sellerRel >= relScore - 6) return false;
          }
          const q = evaluateContractQuote(p, relSchool, schools, priceIndex, {
            divisions,
            councils,
            marketHeatIndex: prevHeatIndex,
            offerBoostPct: maxUpgrades === 3 ? 22 : 12,
          });
          return q.acceptanceChance >= 36 && q.demandedSalary <= comebackCap;
        })
        .sort((a, b) => {
          const freeBonusA = a.schoolId === null ? 5 : 0;
          const freeBonusB = b.schoolId === null ? 5 : 0;
          return b.overall + freeBonusB - (a.overall + freeBonusA);
        })[0];

      if (!reinforcement) continue;
      const seller = reinforcement.schoolId ? schools[reinforcement.schoolId] : null;
      const q = evaluateContractQuote(reinforcement, relSchool, schools, priceIndex, {
        divisions,
        councils,
        marketHeatIndex: prevHeatIndex,
        offerBoostPct: maxUpgrades === 3 ? 22 : 12,
      });
      const agreed = normalizeSalaryByRenown(
        reinforcement,
        Math.min(comebackCap, q.demandedSalary),
        safeIdx
      );
      if (slot.curr) {
        slot.curr.schoolId = null;
        slot.curr.contractYears = 0;
        slot.curr.lastDecisionSummary = `Substituído(a) na Operação Retorno da ${relSchool.shortName} por ${reinforcement.name}.`;
      }
      reinforcement.schoolId = relSchool.id;
      reinforcement.salary = agreed;
      reinforcement.contractYears = 2;
      const cbReason = seller
        ? `Reforço da Operação Retorno da ${relSchool.shortName} (relevância ${relScore}/100) tirado da ${seller.shortName} para brigar pelo acesso imediato.`
        : `Reforço da Operação Retorno da ${relSchool.shortName} (relevância ${relScore}/100) contratado para voltar ao grupo superior.`;
      reinforcement.lastDecisionSummary = cbReason;
      decisions.push({
        schoolId: relSchool.id,
        role: slot.role,
        action: seller ? 'poached' : 'signed',
        proId: reinforcement.id,
        proName: reinforcement.name,
        previousProName: slot.curr?.name,
        reason: cbReason,
        newSalary: agreed,
        newContractYears: 2,
      });
      if (upgradesDone === 0 && (maxUpgrades >= 2 || relDiv.tier <= 3)) {
        news.push({
          id: `news_comeback_${year}_${relSchool.id}_${reinforcement.id}`,
          year,
          city: relSchool.city,
          type: 'signing',
          headline: `Operação Retorno: ${relSchool.shortName} se reforça com ${reinforcement.name} para voltar à elite`,
          detail: `Rebaixada de peso (relevância ${relScore}/100), a ${relSchool.shortName} investiu ${formatCurrency(agreed)}/ano no ${STAFF_ROLE_LABELS[slot.role]} (OVR ${reinforcement.overall}).`,
        });
      }
      upgradesDone += 1;
    }
  }

  // 4. Dança das cadeiras de agentes livres renomados (escolas grandes têm privilégio natural sobre estrelas!)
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
      const sRel = computeSchoolRelevance(s, sDiv, councils?.[sDiv.leagueId]).score;
      const faRenown = getProfessionalRenownScore(fa);
      // Privilégio de escolas grandes: estrelas renomadas (84+) só assinam com escolas grandes ou rebaixadas gigantes em Operação Retorno
      const isRelegatedPower =
        relegatedSchoolIds.has(s.id) &&
        (s.relegationComebackPlan?.intensity === 'total' || s.prestige >= 74);
      if (faRenown >= 84 && sRel < 72 && !isRelegatedPower && !fa.affinitySchoolIds.includes(s.id)) {
        return false;
      }
      const q = evaluateContractQuote(fa, s, schools, priceIndex, {
        divisions,
        councils,
        marketHeatIndex: prevHeatIndex,
        offerBoostPct: sDiv.tier >= 2 && (s.patronId || isRelegatedPower) ? 20 : 0,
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
      const eliteCapRatio = sRel >= 76 || isRelegatedPower ? 0.30 : 0.22;
      return clearUpgrade && q.demandedSalary <= Math.max(sDiv.baseBudget, s.annualRevenue) * eliteCapRatio * safeIdx;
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
      fa.salary = normalizeSalaryByRenown(fa, q.demandedSalary, safeIdx);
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
    state.playerRole === 'carnavalesco' || state.presidency?.councilOppositionMode
      ? null
      : state.playerSchoolId;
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
          // REGRA CONTRATUAL: carnavalesco com contrato ativo não pode sair antes do fim da apuração ou término do contrato
          !(p.role === 'carnavalesco' && p.contractYears > 0) &&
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
  const movedProIdsThisWindow = new Set<string>();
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
        if (slot.curr && isExclusiveAtHomeSchool(slot.curr)) {
          return false;
        }
        // REGRA CONTRATUAL: durante a preparação, a escola NÃO pode dispensar/trocar seu carnavalesco sob contrato ativo
        if (slot.role === 'carnavalesco' && slot.curr && slot.curr.contractYears > 0) {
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
          if (movedProIdsThisWindow.has(p.id)) return false;
          if (p.id === protectedProId || p.id === 'pro_player_carnavalesco' || p.role !== need.role) return false;
          if (isExclusiveToOtherSchool(p, buyer.id) || isExclusiveAtHomeSchool(p)) return false;
          // REGRA CONTRATUAL: carnavalesco contratado só pode sair após o fim da apuração ou término contratual
          if (p.role === 'carnavalesco' && p.contractYears > 0) return false;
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
            movedProIdsThisWindow.add(need.curr.id);
          }
          nextPros[target.id] = {
            ...target,
            schoolId: buyer.id,
            salary: quote.demandedSalary,
            contractYears: 2,
            lastDecisionSummary: `Aceitou proposta na janela de ${buyer.shortName} deixando a ${seller.shortName}.`,
          };
          movedProIdsThisWindow.add(target.id);
          nextSchools[buyer.id] = { ...buyer, budget: buyer.budget - quote.buyoutFee };
          nextSchools[seller.id] = { ...seller, budget: seller.budget + quote.buyoutFee };
          midAiMoves++;
          addedChanges.push(
            {
              id: `chg_mid_poach_out_${state.year}_${state.week}_${seller.id}_${buyer.id}_${target.id}_${midAiMoves}`,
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
              id: `chg_mid_poach_in_${state.year}_${state.week}_${buyer.id}_${seller.id}_${target.id}_${midAiMoves}`,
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
              id: `news_mid_ai_poach_${state.year}_${state.week}_${buyer.id}_${target.id}_${midAiMoves}`,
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
              id: `news_mid_ai_ref_${state.year}_${state.week}_${buyer.id}_${target.id}_${midAiMoves}`,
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
            !movedProIdsThisWindow.has(p.id) &&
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
            movedProIdsThisWindow.add(need.curr.id);
          }
          nextPros[fa.id] = {
            ...fa,
            schoolId: buyer.id,
            salary: quote.demandedSalary,
            contractYears: 2,
            lastDecisionSummary: `Reforço contratado pela ${buyer.shortName} durante a janela.`,
          };
          movedProIdsThisWindow.add(fa.id);
          midAiMoves++;
          addedChanges.push({
            id: `chg_mid_fa_in_${state.year}_${state.week}_${buyer.id}_${fa.id}_${midAiMoves}`,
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
              id: `news_mid_ai_fa_${state.year}_${state.week}_${buyer.id}_${fa.id}_${midAiMoves}`,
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

    // Em negociações acirradas, a RELEVÂNCIA DA ESCOLA pesa fortemente na decisão de ficar ou sair!
    const fromDiv = state.divisions[fromSchool.divisionId];
    const toDiv = state.divisions[toSchool.divisionId];
    const fromRel = computeSchoolRelevance(
      fromSchool,
      fromDiv,
      fromDiv ? state.councils?.[fromDiv.leagueId] : undefined
    );
    const toRel = computeSchoolRelevance(
      toSchool,
      toDiv,
      toDiv ? state.councils?.[toDiv.leagueId] : undefined
    );
    const tierGap = (fromDiv?.tier ?? 1) - (toDiv?.tier ?? 1);
    const relevanceGap = toRel.score - fromRel.score;
    const isBiggerBidder = tierGap >= 1 || relevanceGap >= 10 || toSchool.prestige - fromSchool.prestige >= 10;
    const hasAffHere = pro.affinitySchoolIds.includes(fromSchool.id);

    const retainChance = isBiggerBidder
      ? clamp(
          0.54 - tierGap * 0.14 - Math.max(0, relevanceGap - 6) * 0.014 + (hasAffHere ? 0.10 : 0),
          0.16,
          0.74
        )
      : clamp(0.90 + Math.max(0, -relevanceGap) * 0.004 + (hasAffHere ? 0.04 : 0), 0.88, 0.98);

    if (Math.random() <= retainChance) {
      return {
        ok: true,
        message: `Proposta coberta! ${pro.name} aceitou ficar na ${fromSchool.shortName} (relevância ${fromRel.score}/100) recebendo ${formatCurrency(offer.offeredSalary)}/ano.`,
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
              contractYears:
                pro.role === 'carnavalesco' && pro.contractYears >= 1
                  ? pro.contractYears
                  : Math.max(2, pro.contractYears + 1),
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

/**
 * Dinâmica pós-apuração viva e competitiva para TODOS os 6 segmentos das escolas controladas pela IA:
 * executa logo após o encerramento da apuração (`finalizeSeasonToOffseason`), avaliando as notas
 * exatas de cada quesito, incidentes de pista, expectativa da escola, título, acesso e rebaixamento.
 * - Demite ou encerra ciclo de segmentos que perderam décimos decisivos ou falharam na meta.
 * - Blinda e renova imediatamente quem gabaritou, brilhou ou conquistou título/acesso.
 * - Abre uma dança das cadeiras realista (contratações de agentes livres + pescaria competitiva
 *   de destaques de escolas menores + trocas ambiciosas por upgrade) com registro completo no
 *   histórico (`changeLog`) e manchetes (`news`).
 * - Marca novos contratos e renovações com `renewedInYear = state.year` para que `runOffseasonMarketAI`
 *   na virada de ano preserve integralmente as movimentações já concluídas pós-apuração.
 */
export function processPostApuracaoAiSegmentChanges(state: GameState): GameState {
  const nextPros: Record<string, Professional> = {};
  for (const [id, p] of Object.entries(state.professionals)) {
    nextPros[id] = { ...p };
  }

  const isPresidentMode =
    !state.directorMode &&
    (state.playerRole ?? 'president') === 'president' &&
    !state.presidency?.councilOppositionMode;
  const playerPresSchoolId = isPresidentMode ? state.playerSchoolId : null;
  const isCarnavalescoMode = state.playerRole === 'carnavalesco';
  const protectedProId = isCarnavalescoMode
    ? (state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco')
    : null;
  const protectedCarnSchoolId =
    isCarnavalescoMode &&
    state.playerSchoolId &&
    state.carnavalescoCareer &&
    !state.carnavalescoCareer.isDismissed &&
    !state.carnavalescoCareer.isFreeAgent
      ? state.playerSchoolId
      : null;

  const expectedRankBySchool = buildExpectedRankMap(state.schools, state.divisions);
  const priceIndex = state.economy?.priceIndex ?? 1;
  const prevHeatIndex = state.staffMarketHeat?.inflationIndex ?? 1;
  const safeIdx = getEffectiveStaffPriceIndex(priceIndex, prevHeatIndex);

  // Mapeia todos os resultados da apuração recém-encerrada
  const fullResultMap = new Map<
    string,
    { result: SchoolParadeResult; total: number; city: CityId; div: Division }
  >();
  for (const [divId, list] of Object.entries(state.currentResults)) {
    if (!list || list.length === 0) continue;
    const div = state.divisions[divId as DivisionId];
    if (!div) continue;
    for (const r of list) {
      fullResultMap.set(r.schoolId, {
        result: r,
        total: list.length,
        city: div.city,
        div,
      });
    }
  }
  if (fullResultMap.size === 0) return state;

  const segEvalByProId = new Map<string, SegmentSeasonEvaluation>();
  const dismissedBySchoolPro = new Set<string>();
  const vacatedInfoBySchoolRole = new Map<
    string,
    { previousName: string; reason: string; isDismissal: boolean }
  >();
  const addedChanges: SchoolChangeEvent[] = [];
  const addedNews: MarketNewsItem[] = [];

  // 1. Avalia TODOS os segmentos (exceto carnavalescos, já auditados por processPostApuracaoAiCarnavalescoRenewals)
  const nonCarnRoles: StaffRole[] = [
    'interprete',
    'mestre_bateria',
    'casal_mspb',
    'coreografo',
    'diretor_carnaval',
  ];

  // Também pré-calcula avaliação dos carnavalescos para auxiliar o scouting/pescaria na fase 2
  for (const pro of Object.values(nextPros)) {
    if (!pro.schoolId) continue;
    const info = fullResultMap.get(pro.schoolId);
    if (!info) continue;
    const expectedRank = expectedRankBySchool.get(pro.schoolId) ?? Math.ceil(info.total / 2);
    const ev = evaluateSegmentSeasonPerformance(
      pro.role,
      info.result,
      info.total,
      expectedRank,
      info.city
    );
    segEvalByProId.set(pro.id, ev);
  }

  for (const pro of Object.values(nextPros)) {
    if (!pro.schoolId) continue;
    if (!nonCarnRoles.includes(pro.role)) continue;
    if (pro.id === protectedProId || pro.id === 'pro_player_carnavalesco') continue;
    if (isExclusiveAtHomeSchool(pro)) {
      pro.renewedInYear = state.year;
      continue;
    }
    if (pro.renewedInYear === state.year) continue;

    const school = state.schools[pro.schoolId];
    const info = fullResultMap.get(pro.schoolId);
    if (!school || !info) continue;
    if (school.id === playerPresSchoolId) continue;

    const { result: res, div } = info;
    const segEval = segEvalByProId.get(pro.id);
    if (!segEval) continue;

    const hasAffinity = pro.affinitySchoolIds.includes(school.id);
    const isRelegated = res.status === 'relegated';
    const isChampion = res.status === 'champion';
    const isPromoted = res.status === 'promoted';
    const isDemanding = div.tier <= 2 || school.prestige >= 74;

    pro.lastQuesitoNote = segEval.quesitoNote;
    pro.lastResultLabel = `${res.rank}º · ${div.shortName} (${state.year})`;

    // Atualiza interesse de mercado conforme a apuração
    let interest = 0;
    if (segEval.gabaritou) interest += 2 + (Math.random() < 0.55 ? 1 : 0);
    else if (segEval.verdict === 'excelente') interest += 1 + (Math.random() < 0.5 ? 1 : 0);
    else if (pro.overall >= 84) interest += 1;
    pro.competingInterestCount = Math.min(4, interest);

    // 1a. Destaque ou estrela em escola rebaixada / lanterna pede desligamento logo após a apuração
    if (
      !hasAffinity &&
      (isRelegated || (res.rank >= Math.ceil(info.total * 0.85) && pro.overall >= 82)) &&
      (segEval.gabaritou || segEval.verdict === 'excelente' || pro.overall >= 78)
    ) {
      const quitChance = isRelegated
        ? segEval.gabaritou
          ? 0.68
          : 0.44
        : 0.24;
      if (Math.random() < quitChance) {
        const quitReason = segEval.gabaritou
          ? `Pediu desligamento pós-apuração após ${isRelegated ? 'o rebaixamento' : `o ${res.rank}º lugar`} mesmo tendo gabaritado (${segEval.quesitoNote}).`
          : `Rescindiu após a campanha (${res.rank}º lugar · ${segEval.quesitoNote}) para ouvir propostas.`;
        pro.schoolId = null;
        pro.contractYears = 0;
        pro.lastDecisionSummary = quitReason;
        dismissedBySchoolPro.add(`${school.id}:${pro.id}`);
        vacatedInfoBySchoolRole.set(`${school.id}:${pro.role}`, {
          previousName: pro.name,
          reason: quitReason,
          isDismissal: false,
        });
        addedChanges.push({
          id: `chg_pa_quit_${state.year}_${school.id}_${pro.role}_${pro.id}`,
          year: state.year,
          city: school.city,
          divisionId: school.divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          type: 'staff',
          role: pro.role,
          reason: 'release',
          previousName: pro.name,
          summary: `${STAFF_ROLE_LABELS[pro.role]}: ${pro.name} pediu desligamento pós-apuração — ${quitReason}`,
        });
        if (div.tier <= 2 || pro.overall >= 78 || segEval.gabaritou) {
          addedNews.push({
            id: `news_pa_quit_${state.year}_${pro.id}`,
            year: state.year,
            city: school.city,
            type: 'release',
            headline: `${pro.name} deixa a ${school.shortName} logo após a apuração`,
            detail: `${STAFF_ROLE_LABELS[pro.role]} (${segEval.quesitoNote}) entrou livre no mercado.`,
          });
        }
        continue;
      }
    }

    // 1b. DEMISSÃO IMEDIATA PÓS-APURAÇÃO por notas ruins, incidentes de pista ou rebaixamento
    // Nas divisões de base (tier >= 4), perder 0.3–0.4 por quesito é natural — cobra-se mais pela colocação vs meta e incidentes
    const tierTolerance = div.tier >= 5 ? 1.8 : div.tier >= 3 ? 0.9 : 0;
    const effectiveTenthsLost = Math.max(0, segEval.avgTenthsLostPerQuesito - tierTolerance);

    let fireChance = 0;
    if (segEval.verdict === 'critico' && (isDemanding || effectiveTenthsLost >= 2.2 || segEval.expectationDelta <= -2)) {
      fireChance = isDemanding ? 0.68 : 0.42;
    } else if (segEval.verdict === 'pressionado') {
      fireChance =
        segEval.expectationDelta <= -3
          ? isDemanding
            ? 0.46
            : 0.30
          : effectiveTenthsLost >= 2.0
            ? isDemanding
              ? 0.34
              : 0.20
            : isDemanding && segEval.expectationDelta <= -1
              ? 0.20
              : 0.08;
    } else if (
      segEval.verdict === 'estavel' &&
      isDemanding &&
      effectiveTenthsLost >= 2.3 &&
      segEval.expectationDelta <= -2
    ) {
      fireChance = 0.18;
    }

    if (segEval.incidentHeat >= 2.0) {
      fireChance += 0.26;
    }
    if (isRelegated && !segEval.gabaritou) {
      fireChance += 0.34;
    }
    // Contrato no último ano facilita troca quando o rendimento não empolgou
    if (pro.contractYears <= 1 && (segEval.verdict === 'pressionado' || segEval.verdict === 'critico') && fireChance > 0) {
      fireChance += 0.12;
    }
    // Escolas que ficaram no G3 ou subiram raramente demitem segmentos pós-apuração
    if (isPromoted || res.rank <= 3) {
      fireChance *= 0.22;
    }
    if (hasAffinity) fireChance *= 0.48;
    if (segEval.gabaritou || isChampion) fireChance = 0;

    if (fireChance > 0 && Math.random() < clamp(fireChance, 0, 0.92)) {
      const fireReason = segEval.incidentReason
        ? `Dispensado(a) pós-apuração após ${segEval.incidentReason} e ${segEval.quesitoNote} (${res.rank}º lugar).`
        : isRelegated
          ? `Dispensado(a) na reformulação após o rebaixamento (${segEval.quesitoNote} · ${res.rank}º lugar).`
          : `Dispensado(a) pós-apuração por desempenho abaixo da meta (${segEval.quesitoNote} · ${res.rank}º lugar).`;

      pro.schoolId = null;
      pro.contractYears = 0;
      pro.lastDecisionSummary = fireReason;
      dismissedBySchoolPro.add(`${school.id}:${pro.id}`);
      vacatedInfoBySchoolRole.set(`${school.id}:${pro.role}`, {
        previousName: pro.name,
        reason: fireReason,
        isDismissal: true,
      });

      addedChanges.push({
        id: `chg_pa_dis_${state.year}_${school.id}_${pro.role}_${pro.id}`,
        year: state.year,
        city: school.city,
        divisionId: school.divisionId,
        schoolId: school.id,
        schoolName: school.shortName,
        type: 'staff',
        role: pro.role,
        reason: 'dismissal',
        previousName: pro.name,
        summary: `${STAFF_ROLE_LABELS[pro.role]}: ${pro.name} dispensado(a) pós-apuração — ${fireReason}`,
      });

      if (div.tier <= 3 || pro.overall >= 76) {
        addedNews.push({
          id: `news_pa_dis_${state.year}_${pro.id}`,
          year: state.year,
          city: school.city,
          type: 'release',
          headline: `Troca de comando: ${school.shortName} dispensa ${pro.name} após a apuração`,
          detail: `${STAFF_ROLE_LABELS[pro.role]} não resistiu ao resultado (${segEval.quesitoNote} · ${res.rank}º lugar).`,
        });
      }
      continue;
    }

    // 1c. RENOVAÇÃO IMEDIATA PÓS-APURAÇÃO por mérito (gabarito, excelência, título ou acesso)
    if (
      segEval.verdict === 'gabaritou' ||
      segEval.verdict === 'excelente' ||
      isChampion ||
      isPromoted
    ) {
      const shouldRenewNow =
        segEval.verdict === 'gabaritou' ||
        isChampion ||
        isPromoted ||
        pro.contractYears <= 1;
      if (!shouldRenewNow) continue;

      const maxRoleSalary = Math.max(
        div.baseBudget * 0.17,
        school.annualRevenue * 0.20 * safeIdx
      );
      const meritRaise =
        segEval.verdict === 'gabaritou'
          ? 1.13
          : isChampion
            ? 1.11
            : isPromoted
              ? 1.09
              : 1.06;
      const nextSalary = Math.min(
        Math.round(maxRoleSalary / 1000) * 1000,
        Math.max(pro.salary, Math.round((pro.salary * meritRaise) / 1000) * 1000)
      );

      // Destaque em grupo inferior pode recusar renovação para buscar escola de divisão acima!
      const wantsBiggerStage =
        div.tier >= 2 &&
        !isPromoted &&
        !hasAffinity &&
        (segEval.gabaritou || (segEval.verdict === 'excelente' && pro.overall >= 72)) &&
        pro.contractYears <= 1 &&
        Math.random() < 0.28;

      if (wantsBiggerStage) {
        const declReason = `Recusou renovação pós-apuração em alta (${segEval.quesitoNote}) para ouvir propostas de grupos maiores.`;
        pro.schoolId = null;
        pro.contractYears = 0;
        pro.lastDecisionSummary = declReason;
        vacatedInfoBySchoolRole.set(`${school.id}:${pro.role}`, {
          previousName: pro.name,
          reason: declReason,
          isDismissal: false,
        });
        addedChanges.push({
          id: `chg_pa_decl_${state.year}_${school.id}_${pro.role}_${pro.id}`,
          year: state.year,
          city: school.city,
          divisionId: school.divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          type: 'staff',
          role: pro.role,
          reason: 'release',
          previousName: pro.name,
          summary: `${STAFF_ROLE_LABELS[pro.role]}: ${pro.name} recusou renovação pós-apuração (${segEval.quesitoNote}) e ficou livre no mercado.`,
        });
        if (div.tier <= 3) {
          addedNews.push({
            id: `news_pa_decl_${state.year}_${pro.id}`,
            year: state.year,
            city: school.city,
            type: 'release',
            headline: `${pro.name} recusa renovação na ${school.shortName} e agita o mercado`,
            detail: `${STAFF_ROLE_LABELS[pro.role]} valorizado(a) após ${segEval.quesitoNote} busca novos ares.`,
          });
        }
        continue;
      }

      const renewChance =
        segEval.verdict === 'gabaritou'
          ? 0.84
          : isChampion
            ? 0.80
            : isPromoted
              ? 0.68
              : 0.52;
      if (nextSalary <= maxRoleSalary * 1.04 && Math.random() < renewChance) {
        const termYears =
          segEval.verdict === 'gabaritou' || isChampion ? 3 : 2;
        const renewReason = segEval.gabaritou
          ? `Renovado(a) pós-apuração por ${termYears}a após gabaritar (${segEval.quesitoNote}).`
          : isChampion
            ? `Renovado(a) pós-apuração por ${termYears}a após o título (${segEval.quesitoNote}).`
            : isPromoted
              ? `Renovado(a) pós-apuração por ${termYears}a após o acesso (${segEval.quesitoNote}).`
              : `Renovado(a) pós-apuração por mérito (${segEval.quesitoNote} · ${res.rank}º lugar).`;

        pro.salary = nextSalary;
        pro.contractYears = termYears;
        pro.renewedInYear = state.year;
        pro.lastDecisionSummary = renewReason;
        if (segEval.gabaritou && !hasAffinity && Math.random() < 0.30) {
          pro.affinitySchoolIds = [...pro.affinitySchoolIds, school.id];
        }

        addedChanges.push({
          id: `chg_pa_ren_${state.year}_${school.id}_${pro.role}_${pro.id}`,
          year: state.year,
          city: school.city,
          divisionId: school.divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          type: 'staff',
          role: pro.role,
          reason: 'renewal',
          previousName: pro.name,
          newName: pro.name,
          summary: `${STAFF_ROLE_LABELS[pro.role]}: ${pro.name} — ${renewReason}`,
        });
        if (div.tier <= 2 && (segEval.gabaritou || isChampion)) {
          addedNews.push({
            id: `news_pa_ren_${state.year}_${pro.id}`,
            year: state.year,
            city: school.city,
            type: 'signing',
            headline: `${school.shortName} garante permanência de ${pro.name} após a apuração`,
            detail: `${STAFF_ROLE_LABELS[pro.role]} renova por ${termYears} anos (${formatCurrency(nextSalary)}/ano) — ${segEval.quesitoNote}.`,
          });
        }
      }
    }
  }

  // 2. DANÇA DAS CADEIRAS PÓS-APURAÇÃO:
  // Escolas grandes têm privilégio para garantir os melhores segmentos logo após a apuração!
  const cpuSchoolsSorted = Object.values(state.schools)
    .filter((s) => s.id !== playerPresSchoolId)
    .sort((a, b) => {
      const da = state.divisions[a.divisionId];
      const db = state.divisions[b.divisionId];
      const relA = computeSchoolRelevance(a, da, da ? state.councils?.[da.leagueId] : undefined).score;
      const relB = computeSchoolRelevance(b, db, db ? state.councils?.[db.leagueId] : undefined).score;
      const ra = fullResultMap.get(a.id)?.result;
      const rb = fullResultMap.get(b.id)?.result;
      const urgA =
        (ra?.status === 'relegated' && relA >= 66 ? 18 : 0) +
        (ra?.status === 'promoted' ? 12 : 0) +
        (ra && ra.rank > (expectedRankBySchool.get(a.id) ?? 6) + 2 ? 7 : 0);
      const urgB =
        (rb?.status === 'relegated' && relB >= 66 ? 18 : 0) +
        (rb?.status === 'promoted' ? 12 : 0) +
        (rb && rb.rank > (expectedRankBySchool.get(b.id) ?? 6) + 2 ? 7 : 0);
      const prioA = (6 - (da?.tier ?? 5)) * 22 + relA * 1.15 + urgA;
      const prioB = (6 - (db?.tier ?? 5)) * 22 + relB * 1.15 + urgB;
      return prioB - prioA;
    });

  let postApuracaoPoaches = 0;

  // 2a. Reforço intenso pós-apuração (até 22 trocas proativas em escolas que perderam décimos decisivos na apuração!)
  let proactiveUpgrades = 0;
  for (const buyer of cpuSchoolsSorted) {
    if (proactiveUpgrades >= 22) break;
    const buyerDiv = state.divisions[buyer.divisionId];
    if (!buyerDiv || buyerDiv.tier > 3) continue;
    const buyerInfo = fullResultMap.get(buyer.id);
    if (!buyerInfo) continue;
    const isChampion = buyerInfo.result.status === 'champion';
    const isRunnerUpOrTop3 = !isChampion && buyerInfo.result.rank <= 3;
    const isRelegatedOrDanger =
      buyerInfo.result.status === 'relegated' || buyerInfo.result.rank >= Math.max(2, buyerInfo.total - 2);
    const isPromotedBuyer = buyerInfo.result.status === 'promoted';
    if (isChampion) continue;
    if (buyer.budget < 0 && !buyer.patronId && !isRelegatedOrDanger) continue;

    // Identifica os segmentos que mais perderam décimos na apuração dessa escola
    const weakSlots = ALL_STAFF_ROLES.map((role) => {
      if (role === 'carnavalesco' && protectedCarnSchoolId && buyer.id === protectedCarnSchoolId) {
        return null;
      }
      const curr = Object.values(nextPros).find((p) => p.schoolId === buyer.id && p.role === role);
      if (!curr) return null;
      if (isExclusiveAtHomeSchool(curr)) return null;
      if (curr.renewedInYear === state.year) return null;
      if (curr.id === protectedProId || curr.id === 'pro_player_carnavalesco') return null;
      const ev = segEvalByProId.get(curr.id);
      if (!ev || ev.gabaritou || ev.verdict === 'excelente') return null;
      const tenthsThreshold = isRunnerUpOrTop3 ? 1.1 : isRelegatedOrDanger || isPromotedBuyer ? 1.3 : 1.6;
      if (ev.avgTenthsLostPerQuesito < tenthsThreshold && ev.verdict !== 'pressionado' && ev.verdict !== 'critico') {
        return null;
      }
      return { role, curr, ev };
    })
      .filter((x): x is { role: StaffRole; curr: Professional; ev: SegmentSeasonEvaluation } => Boolean(x))
      .sort((a, b) => a.ev.performanceScore - b.ev.performanceScore);

    const weakest = weakSlots[0];
    const upgradeChance = isRunnerUpOrTop3 || isRelegatedOrDanger || isPromotedBuyer ? 0.80 : 0.62;
    if (!weakest || Math.random() > upgradeChance) continue;

    // Procura destaque em escola menor (que gabaritou ou foi excelente) ou agente livre superior
    const target = Object.values(nextPros)
      .filter((p) => {
        if (p.role !== weakest.role) return false;
        if (p.id === weakest.curr.id || p.id === protectedProId || p.id === 'pro_player_carnavalesco') {
          return false;
        }
        if (isExclusiveToOtherSchool(p, buyer.id) || isExclusiveAtHomeSchool(p)) return false;
        if (p.schoolId === buyer.id || p.schoolId === playerPresSchoolId) return false;
        if (p.renewedInYear === state.year) return false;
        if (dismissedBySchoolPro.has(`${buyer.id}:${p.id}`)) return false;
        if (isCarnavalescoBlockedByLowVisibility(p, buyer, buyerDiv)) return false;

        const targetEval = segEvalByProId.get(p.id);
        if (p.schoolId) {
          const seller = state.schools[p.schoolId];
          const sellerDiv = seller ? state.divisions[seller.divisionId] : undefined;
          if (!seller || !sellerDiv) return false;
          const buyerRel = computeSchoolRelevance(buyer, buyerDiv, state.councils?.[buyerDiv.leagueId]);
          const sellerRel = computeSchoolRelevance(seller, sellerDiv, state.councils?.[sellerDiv.leagueId]);
          if (sellerDiv.tier <= buyerDiv.tier && sellerRel.score >= buyerRel.score - 5) return false;
          if (!targetEval?.gabaritou && targetEval?.verdict !== 'excelente') return false;
        }
        const clearUpgrade =
          p.overall >= weakest.curr.overall + 1 ||
          Boolean(targetEval?.gabaritou && p.overall >= weakest.curr.overall - 3);
        const cap = buyerDiv.baseBudget * 0.22 * safeIdx;
        return clearUpgrade && p.salary * 1.28 <= cap;
      })
      .sort((a, b) => {
        const ea = segEvalByProId.get(a.id)?.performanceScore ?? 0;
        const eb = segEvalByProId.get(b.id)?.performanceScore ?? 0;
        return eb + b.overall - (ea + a.overall);
      })[0];

    if (!target) continue;

    const seller = target.schoolId ? state.schools[target.schoolId] : null;
    const targetEval = segEvalByProId.get(target.id);
    const quote = evaluateContractQuote(target, buyer, state.schools, priceIndex, {
      divisions: state.divisions,
      councils: state.councils,
      marketHeatIndex: prevHeatIndex,
      offerBoostPct: seller ? 24 : 8,
    });
    if (Math.random() * 100 > Math.min(96, quote.acceptanceChance + (seller ? 10 : 4))) continue;

    const newSalary = Math.max(
      4000,
      Math.min(
        Math.round((buyerDiv.baseBudget * 0.22 * safeIdx) / 1000) * 1000,
        Math.round((Math.max(quote.demandedSalary, target.salary * (seller ? 1.24 : 1.05))) / 1000) * 1000
      )
    );
    const oldPro = weakest.curr;
    oldPro.schoolId = null;
    oldPro.contractYears = 0;
    oldPro.lastDecisionSummary = `Substituído(a) pós-apuração por ${target.name} após ${weakest.ev.quesitoNote}.`;

    if (seller) {
      vacatedInfoBySchoolRole.set(`${seller.id}:${target.role}`, {
        previousName: target.name,
        reason: `Levado(a) pela ${buyer.shortName} após destaque na apuração.`,
        isDismissal: false,
      });
      postApuracaoPoaches += 1;
    }

    target.schoolId = buyer.id;
    target.salary = newSalary;
    target.contractYears = 2;
    target.renewedInYear = state.year;
    const upgradeReason = seller
      ? `Pescado(a) da ${seller.shortName} pós-apuração${targetEval?.gabaritou ? ` após gabaritar (${targetEval.quesitoNote})` : ''} no lugar de ${oldPro.name} (${weakest.ev.quesitoNote}).`
      : `Contratado(a) pós-apuração como reforço de impacto no lugar de ${oldPro.name} (${weakest.ev.quesitoNote}).`;
    target.lastDecisionSummary = upgradeReason;

    addedChanges.push({
      id: `chg_pa_upg_${state.year}_${buyer.id}_${target.role}_${target.id}`,
      year: state.year,
      city: buyer.city,
      divisionId: buyer.divisionId,
      schoolId: buyer.id,
      schoolName: buyer.shortName,
      type: 'staff',
      role: target.role,
      reason: 'signing',
      previousName: oldPro.name,
      newName: target.name,
      summary: `${STAFF_ROLE_LABELS[target.role]}: sai ${oldPro.name} (${weakest.ev.quesitoNote}), entra ${target.name} — ${upgradeReason}`,
    });
    addedNews.push({
      id: `news_pa_upg_${state.year}_${target.id}`,
      year: state.year,
      city: buyer.city,
      type: 'signing',
      headline: seller
        ? `Dança das cadeiras: ${buyer.shortName} tira ${target.name} da ${seller.shortName}`
        : `Reforço pós-apuração: ${buyer.shortName} contrata ${target.name}`,
      detail: `${STAFF_ROLE_LABELS[target.role]} (OVR ${target.overall}) substitui ${oldPro.name} após ${weakest.ev.quesitoNote}.`,
    });
    proactiveUpgrades += 1;
  }

  // 2b. Preenchimento imediato de cargos vagos pós-apuração (2 passadas para cobrir escolas que perderam destaque por pescaria)
  for (let pass = 0; pass < 2; pass++) {
    for (const school of cpuSchoolsSorted) {
      const div = state.divisions[school.divisionId];
      if (!div) continue;

      for (const role of ALL_STAFF_ROLES) {
        if (role === 'carnavalesco' && protectedCarnSchoolId && school.id === protectedCarnSchoolId) {
          continue;
        }
        const current = Object.values(nextPros).find(
          (p) => p.schoolId === school.id && p.role === role
        );
        if (current) continue;

        const maxAffordable =
          div.baseBudget *
          0.19 *
          (school.budget > div.baseBudget * 0.5 || school.patronId ? 1.24 : school.budget < 0 ? 0.85 : 1.0) *
          Math.max(0.9, safeIdx);

        // Primeiro tenta pescar um destaque de divisão inferior (se pass === 0 e escola tem ambição)
        let hiredFromPoach = false;
        if (pass === 0 && postApuracaoPoaches < 16 && div.tier <= 3 && Math.random() < 0.34) {
          const poachTarget = Object.values(nextPros)
            .filter((p) => {
              if (!p.schoolId || p.schoolId === school.id || p.schoolId === playerPresSchoolId) {
                return false;
              }
              if (p.role !== role) return false;
              if (p.renewedInYear === state.year) return false;
              if (p.id === protectedProId || p.id === 'pro_player_carnavalesco') return false;
              if (isExclusiveToOtherSchool(p, school.id) || isExclusiveAtHomeSchool(p)) return false;
              if (isCarnavalescoBlockedByLowVisibility(p, school, div)) return false;
              const seller = state.schools[p.schoolId];
              const sellerDiv = seller ? state.divisions[seller.divisionId] : undefined;
              if (!seller || !sellerDiv || sellerDiv.tier <= div.tier) return false;
              const ev = segEvalByProId.get(p.id);
              if (!ev?.gabaritou && ev?.verdict !== 'excelente') return false;
              return p.salary * 1.30 <= maxAffordable * 1.15;
            })
            .sort((a, b) => {
              const ea = segEvalByProId.get(a.id)?.performanceScore ?? 0;
              const eb = segEvalByProId.get(b.id)?.performanceScore ?? 0;
              return eb + b.overall - (ea + a.overall);
            })[0];

          if (poachTarget && poachTarget.schoolId) {
            const seller = state.schools[poachTarget.schoolId];
            const sellerDiv = state.divisions[seller.divisionId];
            const ev = segEvalByProId.get(poachTarget.id);
            const offerSalary = Math.max(
              4000,
              Math.min(
                Math.round((maxAffordable * 1.15) / 1000) * 1000,
                Math.round((poachTarget.salary * 1.28) / 1000) * 1000
              )
            );
            const vacated = vacatedInfoBySchoolRole.get(`${school.id}:${role}`);

            vacatedInfoBySchoolRole.set(`${seller.id}:${role}`, {
              previousName: poachTarget.name,
              reason: `Aceitou salto de grupo para a ${school.shortName}.`,
              isDismissal: false,
            });
            poachTarget.schoolId = school.id;
            poachTarget.salary = offerSalary;
            poachTarget.contractYears = 2;
            poachTarget.renewedInYear = state.year;
            const pReason = `Contratado(a) pós-apuração da ${seller.shortName} (${sellerDiv?.shortName ?? ''})${ev?.gabaritou ? ` após gabaritar (${ev.quesitoNote})` : ` após destaque (${ev?.quesitoNote ?? `OVR ${poachTarget.overall}`})`}.`;
            poachTarget.lastDecisionSummary = pReason;

            addedChanges.push({
              id: `chg_pa_poach_${state.year}_${school.id}_${role}_${poachTarget.id}`,
              year: state.year,
              city: school.city,
              divisionId: school.divisionId,
              schoolId: school.id,
              schoolName: school.shortName,
              type: 'staff',
              role,
              reason: 'signing',
              previousName: vacated?.previousName,
              newName: poachTarget.name,
              summary: vacated
                ? `${STAFF_ROLE_LABELS[role]}: sai ${vacated.previousName}, entra ${poachTarget.name} (OVR ${poachTarget.overall} · ${pReason})`
                : `${STAFF_ROLE_LABELS[role]}: ${poachTarget.name} contratado(a) pós-apuração (${pReason})`,
            });
            if (div.tier <= 3) {
              addedNews.push({
                id: `news_pa_poach_${state.year}_${poachTarget.id}`,
                year: state.year,
                city: school.city,
                type: 'signing',
                headline: `Salto de grupo: ${school.shortName} contrata ${poachTarget.name} da ${seller.shortName}`,
                detail: `${STAFF_ROLE_LABELS[role]} brilhou na apuração (${ev?.quesitoNote ?? `OVR ${poachTarget.overall}`}) e assina por ${formatCurrency(offerSalary)}/ano.`,
              });
            }
            postApuracaoPoaches += 1;
            hiredFromPoach = true;
          }
        }
        if (hiredFromPoach) continue;

        // Contratação de agente livre com scouting por atributos, forma na apuração, cidade e afinidade
        const candidates = Object.values(nextPros)
          .filter((p) => {
            if (p.schoolId !== null || p.role !== role) return false;
            if (p.id === protectedProId || p.id === 'pro_player_carnavalesco') return false;
            if (isExclusiveToOtherSchool(p, school.id)) return false;
            if (dismissedBySchoolPro.has(`${school.id}:${p.id}`)) return false;
            if (isCarnavalescoBlockedByLowVisibility(p, school, div)) return false;
            const quote = evaluateContractQuote(p, school, state.schools, priceIndex, {
              divisions: state.divisions,
              councils: state.councils,
              marketHeatIndex: prevHeatIndex,
            });
            if (quote.blockedByExclusivity) return false;
            if (quote.blockedByLowReputation && div.tier >= 2) return false;
            if (quote.acceptanceChance < 24 && div.tier >= 2) return false;
            return quote.demandedSalary <= maxAffordable * 1.18;
          })
          .sort((a, b) => {
            const evalA = segEvalByProId.get(a.id);
            const evalB = segEvalByProId.get(b.id);
            const scoreA =
              a.overall * 0.72 +
              computeRoleAttributeFit(a, school, div) * 0.34 +
              getProfessionalReputation(a) * 0.25 +
              (evalA?.gabaritou ? 7 : evalA?.verdict === 'excelente' ? 4 : evalA?.verdict === 'critico' ? -4 : 0) +
              (a.affinitySchoolIds.includes(school.id) ? 9 : 0) +
              (a.cityOrigin === school.city ? 5 : 0);
            const scoreB =
              b.overall * 0.72 +
              computeRoleAttributeFit(b, school, div) * 0.34 +
              getProfessionalReputation(b) * 0.25 +
              (evalB?.gabaritou ? 7 : evalB?.verdict === 'excelente' ? 4 : evalB?.verdict === 'critico' ? -4 : 0) +
              (b.affinitySchoolIds.includes(school.id) ? 9 : 0) +
              (b.cityOrigin === school.city ? 5 : 0);
            return scoreB - scoreA;
          });

        const chosen =
          candidates[0] ??
          Object.values(nextPros)
            .filter(
              (p) =>
                p.schoolId === null &&
                p.role === role &&
                p.id !== protectedProId &&
                p.id !== 'pro_player_carnavalesco' &&
                !isExclusiveToOtherSchool(p, school.id) &&
                !dismissedBySchoolPro.has(`${school.id}:${p.id}`)
            )
            .sort((a, b) => {
              const cityA = a.cityOrigin === school.city ? 8 : 0;
              const cityB = b.cityOrigin === school.city ? 8 : 0;
              return (b.overall + cityB) - (a.overall + cityA);
            })[0];

        if (!chosen) continue;

        const q = evaluateContractQuote(chosen, school, state.schools, priceIndex, {
          divisions: state.divisions,
          councils: state.councils,
          marketHeatIndex: prevHeatIndex,
        });
        const agreedSalary = normalizeSalaryByRenown(
          chosen,
          Math.min(
            Math.round((maxAffordable * 1.25) / 1000) * 1000,
            Math.round(q.demandedSalary / 1000) * 1000
          ),
          safeIdx
        );
        const years =
          chosen.overall >= 82 || chosen.affinitySchoolIds.includes(school.id)
            ? 2
            : 1 + (Math.random() < 0.55 ? 1 : 0);

        const chosenEval = segEvalByProId.get(chosen.id);
        const vacated = vacatedInfoBySchoolRole.get(`${school.id}:${role}`);
        const signReason = chosen.affinitySchoolIds.includes(school.id)
          ? `Retorno de ídolo da casa pós-apuração por ${years}a (${formatCurrency(agreedSalary)}/ano).`
          : chosenEval?.gabaritou
            ? `Contratado(a) pós-apuração após gabaritar (${chosenEval.quesitoNote}).`
            : `Contratado(a) pós-apuração para reforçar ${STAFF_ROLE_LABELS[role]} (OVR ${chosen.overall}) por ${years}a.`;

        chosen.schoolId = school.id;
        chosen.salary = agreedSalary;
        chosen.contractYears = years;
        chosen.renewedInYear = state.year;
        chosen.lastDecisionSummary = signReason;

        addedChanges.push({
          id: `chg_pa_sign_${state.year}_${school.id}_${role}_${chosen.id}`,
          year: state.year,
          city: school.city,
          divisionId: school.divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          type: 'staff',
          role,
          reason: 'signing',
          previousName: vacated?.previousName,
          newName: chosen.name,
          summary: vacated
            ? `${STAFF_ROLE_LABELS[role]}: sai ${vacated.previousName}, entra ${chosen.name} (OVR ${chosen.overall} · ${signReason})`
            : `${STAFF_ROLE_LABELS[role]}: ${chosen.name} contratado(a) pós-apuração (${signReason})`,
        });

        if (div.tier <= 2 && (chosen.overall >= 78 || chosenEval?.gabaritou || chosen.affinitySchoolIds.includes(school.id))) {
          addedNews.push({
            id: `news_pa_sign_${state.year}_${chosen.id}`,
            year: state.year,
            city: school.city,
            type: 'signing',
            headline: `${school.shortName} anuncia ${chosen.name} para ${STAFF_ROLE_LABELS[role]}`,
            detail: `Acerto imediato pós-apuração (${formatCurrency(agreedSalary)}/ano) — ${signReason}`,
          });
        }
      }
    }
  }

  return {
    ...state,
    professionals: nextPros,
    changeLog: [...addedChanges, ...(state.changeLog ?? [])].slice(0, 500),
    news: [...addedNews, ...state.news].slice(0, 60),
  };
}


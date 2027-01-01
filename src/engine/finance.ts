/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BankLoan,
  Division,
  DivisionId,
  EconomyState,
  GameState,
  MarketNewsItem,
  Professional,
  School,
  SchoolInfrastructure,
  SchoolParadeResult,
  SchoolRelegationComebackPlan,
  SponsorDeal,
  SponsorObjective,
  SponsorProposal,
  SponsorTier,
  SubsidyRecord,
} from '../types/carnaval';
import {
  getSchoolCommercialMoral,
  pickSponsorBrandsForSchool,
  searchSponsorBrands,
  TOTAL_SPONSOR_BRANDS,
} from '../data/sponsorCatalog';
import { getEconomyState } from './economy';
import { computeSchoolRelevance, getSchoolPayroll } from './market';
import { formatCurrency } from './scoring';

export { getSchoolCommercialMoral, searchSponsorBrands, TOTAL_SPONSOR_BRANDS };

export interface BrandCatalogItem {
  name: string;
  sector: string;
  minPrestige: number;
  multiplier: number; // multiplicador sobre a base da divisão
  maxTermYears: number;
}

export const REAL_SPONSOR_BRANDS: BrandCatalogItem[] = [
  { name: 'Brahma', sector: 'Bebidas', minPrestige: 55, multiplier: 1.25, maxTermYears: 3 },
  { name: 'Itaú', sector: 'Financeiro', minPrestige: 72, multiplier: 1.38, maxTermYears: 3 },
  { name: 'Petrobras', sector: 'Energia & Cultura', minPrestige: 76, multiplier: 1.45, maxTermYears: 2 },
  { name: 'Mercado Livre', sector: 'E-commerce', minPrestige: 68, multiplier: 1.32, maxTermYears: 2 },
  { name: 'Nubank', sector: 'Fintech', minPrestige: 64, multiplier: 1.22, maxTermYears: 2 },
  { name: 'Ambev', sector: 'Bebidas', minPrestige: 60, multiplier: 1.28, maxTermYears: 3 },
  { name: 'Magazine Luiza', sector: 'Varejo', minPrestige: 52, multiplier: 1.12, maxTermYears: 2 },
  { name: 'Natura', sector: 'Cosméticos', minPrestige: 58, multiplier: 1.18, maxTermYears: 2 },
  { name: 'O Boticário', sector: 'Cosméticos', minPrestige: 54, multiplier: 1.14, maxTermYears: 2 },
  { name: 'Guaraná Antarctica', sector: 'Bebidas', minPrestige: 48, multiplier: 1.08, maxTermYears: 2 },
  { name: 'Vivo', sector: 'Telecomunicações', minPrestige: 62, multiplier: 1.20, maxTermYears: 2 },
  { name: 'Claro', sector: 'Telecomunicações', minPrestige: 56, multiplier: 1.16, maxTermYears: 2 },
  { name: 'Coca-Cola Brasil', sector: 'Bebidas', minPrestige: 70, multiplier: 1.35, maxTermYears: 3 },
  { name: 'Skol', sector: 'Bebidas', minPrestige: 45, multiplier: 1.02, maxTermYears: 2 },
  { name: 'Lojas Americanas', sector: 'Varejo', minPrestige: 38, multiplier: 0.90, maxTermYears: 1 },
  { name: 'Guanabara Supermercados', sector: 'Varejo', minPrestige: 32, multiplier: 0.86, maxTermYears: 2 },
  { name: 'Assaí Atacadista', sector: 'Atacarejo', minPrestige: 35, multiplier: 0.92, maxTermYears: 2 },
  { name: 'Havaianas', sector: 'Moda & Cultura', minPrestige: 44, multiplier: 1.04, maxTermYears: 2 },
];

export interface BankOffer {
  bankName: string;
  interestRatePct: number; // taxa anual base
  maxTermYears: number;
  creditFactor: number; // multiplicador base sobre annualRevenue
}

export interface DynamicBankOffer extends BankOffer {
  effectiveInterestRatePct: number; // taxa anual ajustada pela inflação e risco
  inflationSpreadPct: number; // variação de juros causada pela inflação atual
  effectiveCreditFactor: number;
  effectiveMaxCredit: number;
  effectiveMaxTermYears: number;
  approvalChancePct: number; // 20..98%
  difficultyLabel: 'Facilitado' | 'Normal' | 'Restrito' | 'Muito Difícil';
}

export const REAL_BRAZILIAN_BANKS: BankOffer[] = [
  { bankName: 'Banco do Brasil', interestRatePct: 11, maxTermYears: 3, creditFactor: 0.55 },
  { bankName: 'Caixa Econômica Federal', interestRatePct: 10, maxTermYears: 3, creditFactor: 0.50 },
  { bankName: 'Itaú Unibanco', interestRatePct: 13, maxTermYears: 3, creditFactor: 0.65 },
  { bankName: 'Bradesco', interestRatePct: 13, maxTermYears: 3, creditFactor: 0.60 },
  { bankName: 'Santander Brasil', interestRatePct: 14, maxTermYears: 2, creditFactor: 0.52 },
  { bankName: 'BTG Pactual', interestRatePct: 16, maxTermYears: 2, creditFactor: 0.72 },
  { bankName: 'Banco Safra', interestRatePct: 12, maxTermYears: 3, creditFactor: 0.48 },
  { bankName: 'Nubank Empresas', interestRatePct: 15, maxTermYears: 2, creditFactor: 0.45 },
];

/**
 * Calcula juros bancários dinâmicos, limite de crédito e dificuldade de aprovação
 * reagindo diretamente à inflação anual, índice de preços e risco da agremiação.
 */
export function getDynamicBankOffer(
  bank: BankOffer,
  economy: EconomyState,
  school?: School
): DynamicBankOffer {
  // Referência neutra: inflação de 4,5% a.a.
  const inflationDelta = economy.annualRatePct - 4.5;
  const inflationSpreadPct = Number(
    Math.max(-3.5, Math.min(18.5, inflationDelta * 1.18 + (economy.priceIndex - 1) * 2.2)).toFixed(1)
  );

  // Risco de crédito específico da escola
  let riskSpread = 0;
  let approvalPenalty = 0;
  if (school) {
    const activeLoansCount = (school.loans ?? []).filter((l) => l.remainingBalance > 0).length;
    if (school.financialCrisis && !school.financialCrisis.settled) {
      riskSpread += 4.0;
      approvalPenalty += 22;
    }
    if (school.budget < 0) {
      riskSpread += 2.2;
      approvalPenalty += 12;
    }
    if (activeLoansCount >= 1) {
      riskSpread += 2.4;
      approvalPenalty += 14;
    }
    if (school.prestige >= 82) {
      riskSpread -= 1.0;
      approvalPenalty -= 10;
    } else if (school.prestige < 55) {
      riskSpread += 1.4;
      approvalPenalty += 8;
    }
  }

  const effectiveInterestRatePct = Number(
    Math.max(6.5, Math.min(38.0, bank.interestRatePct + inflationSpreadPct + riskSpread)).toFixed(1)
  );

  // Em inflação alta/crise os bancos encurtam crédito e prazo
  const creditTightening =
    economy.regime === 'crise'
      ? 0.58
      : economy.regime === 'alta'
        ? 0.74
        : economy.regime === 'moderada'
          ? 0.88
          : economy.regime === 'deflacao'
            ? 1.12
            : 1.0;

  const effectiveCreditFactor = Number((bank.creditFactor * creditTightening).toFixed(3));
  const baseRevenue = school ? Math.max(80_000, school.annualRevenue) : 1_000_000;
  const effectiveMaxCredit = roundThousand(baseRevenue * effectiveCreditFactor);
  const effectiveMaxTermYears =
    economy.regime === 'crise' ? Math.min(2, bank.maxTermYears) : bank.maxTermYears;

  const regimeBaseApproval =
    economy.regime === 'deflacao'
      ? 96
      : economy.regime === 'estavel'
        ? 92
        : economy.regime === 'moderada'
          ? 82
          : economy.regime === 'alta'
            ? 64
            : 46;

  const approvalChancePct = Math.max(
    18,
    Math.min(98, Math.round(regimeBaseApproval - approvalPenalty))
  );

  const difficultyLabel: DynamicBankOffer['difficultyLabel'] =
    approvalChancePct >= 85
      ? 'Facilitado'
      : approvalChancePct >= 68
        ? 'Normal'
        : approvalChancePct >= 48
          ? 'Restrito'
          : 'Muito Difícil';

  return {
    ...bank,
    effectiveInterestRatePct,
    inflationSpreadPct,
    effectiveCreditFactor,
    effectiveMaxCredit,
    effectiveMaxTermYears,
    approvalChancePct,
    difficultyLabel,
  };
}

function roundThousand(val: number): number {
  return Math.max(2000, Math.round(val / 1000) * 1000);
}

export function getSchoolInfrastructure(school: School): SchoolInfrastructure {
  if (school.infrastructure) return school.infrastructure;
  const baseLvl = school.prestige >= 88 ? 3 : school.prestige >= 70 ? 2 : 1;
  return {
    barracaoLevel: baseLvl,
    quadraLevel: baseLvl,
    socioTorcedorLevel: school.prestige >= 82 ? 1 : 0,
    socioMembers: school.prestige >= 82 ? Math.round(school.community * 18) : 0,
  };
}

/**
 * Calcula as subvenções oficiais anuais da Prefeitura e do Governo do Estado
 * proporcionais à cidade (RJ/SP) e ao grupo da escola.
 */
export function computeAnnualSubsidy(division: Division, year: number): SubsidyRecord {
  const municipalRate = division.city === 'RJ' ? 0.19 : 0.20;
  const stateRate = division.city === 'RJ' ? 0.13 : 0.11;
  const municipalAmount = roundThousand(division.baseBudget * municipalRate);
  const stateAmount = roundThousand(division.baseBudget * stateRate);
  return {
    year,
    municipalAmount,
    stateAmount,
    totalAmount: municipalAmount + stateAmount,
  };
}

export function getUpgradeCost(
  division: Division,
  kind: 'barracao' | 'quadra' | 'socio',
  currentLevel: number,
  priceIndex = 1
): number {
  const baseRate = kind === 'barracao' ? 0.11 : kind === 'quadra' ? 0.095 : 0.055;
  const scale = 1 + currentLevel * 0.48;
  return roundThousand(division.baseBudget * baseRate * scale * Math.max(0.72, priceIndex));
}

export function computeMonthlySocioRevenue(
  school: School,
  division: Division,
  priceIndex = 1
): number {
  const infra = getSchoolInfrastructure(school);
  if (infra.socioTorcedorLevel <= 0) return 0;
  const perMember = division.tier === 1 ? 32 : division.tier === 2 ? 18 : division.tier === 3 ? 11 : 7;
  // Mensalidade acompanha parcialmente a inflação (60%)
  const adjustedFee = perMember * (1 + (priceIndex - 1) * 0.6);
  return Math.round((infra.socioMembers * adjustedFee) / 100) * 100;
}

/**
 * Gera metas contratuais obrigatórias e diversificadas impostas pelo patrocinador.
 * Regra válida para jogador e IA: TODA proposta de patrocínio exige no mínimo 2 objetivos distintos.
 */
export function buildSponsorObjectives(
  school: School,
  division: Division,
  tier: SponsorTier,
  seed = 0
): { objectives: SponsorObjective[]; terminationRiskOnFail: number } {
  const objectives: SponsorObjective[] = [];
  const usedTypes = new Set<string>();
  const addObj = (obj: SponsorObjective) => {
    const key = obj.quesitoId ? `${obj.type}:${obj.quesitoId}` : obj.type;
    if (usedTypes.has(key)) return;
    usedTypes.add(key);
    objectives.push(obj);
  };

  const total = Math.max(6, division.regulation.targetSchoolCount || 12);
  const isPromoted = school.lastSeasonMovement === 'promoted';
  const isBottomTier = division.tier >= (division.city === 'RJ' ? 5 : 8);
  const isTopTier = division.tier === 1;
  const h = Math.abs(
    seed * 31 +
      school.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) +
      division.tier * 17
  );

  const featuredQuesitos: Array<{ id: import('../types/carnaval').QuesitoId; name: string }> = [
    { id: 'bateria', name: 'Bateria' },
    { id: 'samba_enredo', name: 'Samba-Enredo' },
    { id: 'alegorias', name: division.city === 'RJ' ? 'Alegorias e Adereços' : 'Alegoria' },
    { id: 'fantasias', name: division.city === 'RJ' ? 'Fantasias' : 'Fantasia' },
    { id: 'harmonia', name: 'Harmonia' },
    { id: 'evolucao', name: 'Evolução' },
    { id: 'enredo', name: 'Enredo' },
    { id: 'comissao_frente', name: 'Comissão de Frente' },
    { id: 'mestre_sala_porta_bandeira', name: 'Mestre-Sala e Porta-Bandeira' },
  ];
  const pickQ1 = featuredQuesitos[h % featuredQuesitos.length];
  const pickQ2 = featuredQuesitos[(h + 4) % featuredQuesitos.length];

  // 1) Meta principal de tabela / permanência / acesso / título
  if (isPromoted && !isBottomTier) {
    addObj({
      id: `obj_stay_${seed}_${h % 97}`,
      type: 'avoid_relegation',
      label: `Permanecer no ${division.shortName} (não ser rebaixada)`,
      targetValue: 1,
      status: 'pending',
    });
  } else if (tier === 'elite') {
    if (school.prestige >= 90 && isTopTier && h % 3 === 0) {
      addObj({
        id: `obj_champ_${seed}`,
        type: 'champion',
        label: `Conquistar o título do ${division.shortName}`,
        targetValue: 1,
        status: 'pending',
      });
    } else if (!isTopTier && school.prestige >= 74 && h % 2 === 0 && division.regulation.promotionCount > 0) {
      addObj({
        id: `obj_prom_${seed}`,
        type: 'promote',
        label: `Conquistar o acesso no ${division.shortName} (Top ${division.regulation.promotionCount})`,
        targetValue: division.regulation.promotionCount,
        status: 'pending',
      });
    } else {
      const targetRank =
        school.prestige >= 86
          ? Math.max(3, Math.ceil(total * 0.35))
          : Math.max(4, Math.ceil(total * 0.5));
      addObj({
        id: `obj_rank_${seed}`,
        type: 'top_rank',
        label: `Terminar entre as ${targetRank} primeiras no ${division.shortName}`,
        targetValue: targetRank,
        status: 'pending',
      });
    }
  } else if (tier === 'regional') {
    if (!isTopTier && school.prestige >= 72 && h % 4 === 0 && division.regulation.promotionCount > 0) {
      addObj({
        id: `obj_prom_r_${seed}`,
        type: 'promote',
        label: `Garantir acesso à divisão superior`,
        targetValue: division.regulation.promotionCount,
        status: 'pending',
      });
    } else {
      const targetRank = Math.max(4, Math.ceil(total * (school.prestige >= 75 ? 0.55 : 0.72)));
      addObj({
        id: `obj_rank_r_${seed}`,
        type: 'top_rank',
        label: `Ficar no Top ${targetRank} da apuração`,
        targetValue: targetRank,
        status: 'pending',
      });
    }
  } else {
    if (!isBottomTier && h % 2 === 0) {
      addObj({
        id: `obj_stay_loc_${seed}`,
        type: 'avoid_relegation',
        label: `Permanecer no ${division.shortName}`,
        targetValue: 1,
        status: 'pending',
      });
    } else {
      const targetRank = Math.max(4, Math.ceil(total * 0.75));
      addObj({
        id: `obj_rank_loc_${seed}`,
        type: 'top_rank',
        label: `Terminar até o ${targetRank}º lugar no ${division.shortName}`,
        targetValue: targetRank,
        status: 'pending',
      });
    }
  }

  // 2) Meta técnica / de quesito / disciplina de pista (sempre variada)
  const desiredCount = tier === 'elite' ? 3 : 2;
  const secondaryCandidates: SponsorObjective[] = [
    {
      id: `obj_maxq_${seed}`,
      type: 'max_quesito',
      label:
        tier === 'elite' && school.prestige >= 85
          ? 'Nota máxima (10,0 válidas) em pelo menos 2 quesitos'
          : 'Nota máxima (10,0 válidas) em pelo menos 1 quesito',
      targetValue: tier === 'elite' && school.prestige >= 85 ? 2 : 1,
      status: 'pending',
    },
    {
      id: `obj_q1_${seed}_${pickQ1.id}`,
      type: 'quesito_score',
      quesitoId: pickQ1.id,
      label: `Média mínima de ${tier === 'elite' ? '9,9' : tier === 'regional' ? '9,8' : '9,7'} em ${pickQ1.name}`,
      targetValue: tier === 'elite' ? 99 : tier === 'regional' ? 98 : 97,
      status: 'pending',
    },
    {
      id: `obj_nopen_${seed}`,
      type: 'no_penalty',
      label: 'Desfilar sem sofrer penalidades na pista',
      targetValue: 0,
      status: 'pending',
    },
    {
      id: `obj_q2_${seed}_${pickQ2.id}`,
      type: 'quesito_score',
      quesitoId: pickQ2.id,
      label: `Média mínima de ${tier === 'elite' ? '9,9' : '9,7'} em ${pickQ2.name}`,
      targetValue: tier === 'elite' ? 99 : 97,
      status: 'pending',
    },
    {
      id: `obj_barr_${seed}`,
      type: 'barracao_ready',
      label: `Entregar barracão com acabamento sólido (mín. ${tier === 'elite' ? 88 : 75}%)`,
      targetValue: tier === 'elite' ? 88 : 75,
      status: 'pending',
    },
  ];

  // Rotaciona candidatos pelo hash para gerar enorme variedade entre propostas
  const startIdx = h % secondaryCandidates.length;
  for (let i = 0; i < secondaryCandidates.length && objectives.length < desiredCount; i++) {
    addObj(secondaryCandidates[(startIdx + i) % secondaryCandidates.length]);
  }

  // Garantia absoluta: nunca menos de 2 objetivos
  if (objectives.length < 2) {
    addObj({
      id: `obj_fallback_nopen_${seed}`,
      type: 'no_penalty',
      label: 'Não estourar tempo nem sofrer penalidades',
      targetValue: 0,
      status: 'pending',
    });
  }

  const terminationRiskOnFail =
    tier === 'elite' ? 0.8 : tier === 'regional' ? 0.6 : 0.45;
  return { objectives, terminationRiskOnFail };
}

function countPerfectQuesitos(result: SchoolParadeResult): number {
  let count = 0;
  for (const q of Object.values(result.quesitos)) {
    const valid = q.scores.filter((sc) => !sc.discarded);
    if (valid.length > 0 && valid.every((sc) => sc.value >= 100)) {
      count += 1;
    }
  }
  return count;
}

function getQuesitoAverageTenths(
  result: SchoolParadeResult,
  quesitoId: import('../types/carnaval').QuesitoId
): number {
  const q = result.quesitos[quesitoId];
  if (!q) return 0;
  const valid = q.scores.filter((sc) => !sc.discarded);
  if (valid.length === 0) return 0;
  return valid.reduce((sum, sc) => sum + sc.value, 0) / valid.length;
}

function evaluateSponsorObjective(
  obj: SponsorObjective,
  result: SchoolParadeResult,
  school?: School
): boolean {
  switch (obj.type) {
    case 'champion':
      return result.status === 'champion' || result.rank === 1;
    case 'promote':
      return result.status === 'promoted' || result.status === 'champion' || result.rank <= obj.targetValue;
    case 'avoid_relegation':
      return result.status !== 'relegated';
    case 'top_rank':
      return result.rank <= obj.targetValue;
    case 'max_quesito':
      return countPerfectQuesitos(result) >= obj.targetValue;
    case 'min_avg_score':
      return result.finalTotalTenths >= obj.targetValue;
    case 'no_penalty':
      return (result.totalPenaltyTenths ?? 0) === 0;
    case 'quesito_score':
      return obj.quesitoId
        ? getQuesitoAverageTenths(result, obj.quesitoId) >= obj.targetValue
        : true;
    case 'barracao_ready': {
      if (!school) return true;
      const avg = (school.preparation.alegoriasProgress + school.preparation.fantasiasProgress) / 2;
      return avg >= obj.targetValue || countPerfectQuesitos(result) >= 1;
    }
    default:
      return true;
  }
}

export function upgradeSchoolInfrastructure(
  state: GameState,
  schoolId: string,
  kind: 'barracao' | 'quadra' | 'socio'
): { nextState: GameState; ok: boolean; message: string } {
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  const div = state.divisions[school.divisionId];
  const infra = getSchoolInfrastructure(school);

  const curLvl =
    kind === 'barracao'
      ? infra.barracaoLevel
      : kind === 'quadra'
        ? infra.quadraLevel
        : infra.socioTorcedorLevel;

  if (curLvl >= 5) {
    return { nextState: state, ok: false, message: 'Esta estrutura já atingiu o nível máximo (5/5).' };
  }

  const priceIndex = getEconomyState(state).priceIndex;
  const cost = getUpgradeCost(div, kind, curLvl, priceIndex);
  if (school.budget < cost) {
    return {
      nextState: state,
      ok: false,
      message: `Caixa insuficiente: são necessários ${formatCurrency(cost)}.`,
    };
  }

  const nextLvl = curLvl + 1;
  let nextCommunity = school.community;
  let nextPrestige = school.prestige;
  const nextInfra: SchoolInfrastructure = { ...infra };
  let label = '';

  if (kind === 'barracao') {
    nextInfra.barracaoLevel = nextLvl;
    nextPrestige = Math.min(100, school.prestige + 1);
    label = `Barracão reformado para o Nível ${nextLvl}/5 (+velocidade orgânica de alegorias e fantasias)!`;
  } else if (kind === 'quadra') {
    nextInfra.quadraLevel = nextLvl;
    nextCommunity = Math.min(100, school.community + 2);
    label = `Quadra reformada para o Nível ${nextLvl}/5 (+2 comunidade e maior engajamento nos ensaios)!`;
  } else {
    nextInfra.socioTorcedorLevel = nextLvl;
    nextInfra.socioMembers = Math.round(
      (school.community * 14 + school.prestige * 10) * nextLvl * (div.tier === 1 ? 1.5 : div.tier === 2 ? 0.9 : 0.45)
    );
    const monthlyRev = computeMonthlySocioRevenue({ ...school, infrastructure: nextInfra }, div);
    label =
      curLvl === 0
        ? `Programa de Sócio-Torcedor lançado! ${nextInfra.socioMembers.toLocaleString('pt-BR')} sócios (~${formatCurrency(monthlyRev)}/mês).`
        : `Sócio-Torcedor expandido (Nível ${nextLvl}/5): ${nextInfra.socioMembers.toLocaleString('pt-BR')} sócios (~${formatCurrency(monthlyRev)}/mês).`;
  }

  return {
    ok: true,
    message: label,
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [school.id]: {
          ...school,
          budget: school.budget - cost,
          community: nextCommunity,
          prestige: nextPrestige,
          infrastructure: nextInfra,
        },
      },
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Gera ofertas de patrocínio do catálogo de 50.000+ marcas reais compatíveis com
 * o grupo (divisão), a moral/prestígio da escola e o cenário inflacionário atual.
 */
export function getAvailableSponsorOffers(
  school: School,
  division: Division,
  year: number,
  seed = 0,
  searchQuery = '',
  sponsorMultiplier = 1
): Array<{
  brandName: string;
  sector: string;
  tier: SponsorTier;
  annualValue: number;
  termYears: number;
  acceptedChance: number;
  minMoral: number;
  objectives: SponsorObjective[];
  terminationRiskOnFail: number;
}> {
  const activeNames = new Set(
    (school.sponsors ?? []).filter((s) => s.endYear >= year).map((s) => s.brandName)
  );
  const moral = getSchoolCommercialMoral(school, division);
  const baseVal = division.baseBudget * 0.085 * Math.max(0.5, sponsorMultiplier);
  const rawList = searchQuery.trim()
    ? searchSponsorBrands(searchQuery, school, division, 12).filter((b) => !activeNames.has(b.name))
    : pickSponsorBrandsForSchool(school, division, year, seed, 10, activeNames);

  return rawList.map((b, idx) => {
    const repFactor = 0.72 + (moral / 100) * 0.62;
    const annualValue = roundThousand(baseVal * b.multiplier * repFactor);
    const diff = moral - b.minMoral;
    const tierPenalty = b.tier === 'elite' ? -6 : b.tier === 'regional' ? 0 : 8;
    const econBonus = sponsorMultiplier < 0.85 ? -10 : sponsorMultiplier > 1.08 ? 6 : 0;
    const acceptedChance = Math.max(
      18,
      Math.min(96, Math.round(66 + diff * 1.6 + tierPenalty + econBonus))
    );
    const { objectives, terminationRiskOnFail } = buildSponsorObjectives(
      school,
      division,
      b.tier,
      seed + idx * 13 + year
    );
    return {
      brandName: b.name,
      sector: b.sector,
      tier: b.tier,
      annualValue,
      termYears: b.maxTermYears,
      acceptedChance,
      minMoral: b.minMoral,
      objectives,
      terminationRiskOnFail,
    };
  });
}

export function negotiateSponsorDeal(
  state: GameState,
  schoolId: string,
  brandName: string,
  explicitOffer?: {
    brandName: string;
    sector: string;
    tier: SponsorTier;
    annualValue: number;
    termYears: number;
    acceptedChance: number;
    objectives?: SponsorObjective[];
    terminationRiskOnFail?: number;
  }
): { nextState: GameState; ok: boolean; message: string } {
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  const div = state.divisions[school.divisionId];
  const econ = getEconomyState(state);
  const active = (school.sponsors ?? []).filter((s) => s.endYear >= state.year);

  if (active.length >= 3) {
    return {
      nextState: state,
      ok: false,
      message: 'Limite de 3 patrocinadores ativos simultâneos atingido.',
    };
  }

  const offer =
    explicitOffer ??
    getAvailableSponsorOffers(school, div, state.year, 0, '', econ.sponsorMultiplier).find(
      (o) => o.brandName === brandName
    );
  if (!offer) {
    return { nextState: state, ok: false, message: 'Proposta de patrocínio indisponível.' };
  }

  const accepted = Math.random() * 100 <= offer.acceptedChance;
  if (!accepted) {
    return {
      nextState: state,
      ok: false,
      message: `${offer.brandName} recusou o pedido neste momento (chance era ${offer.acceptedChance}%). Melhore a moral ou tente outra marca.`,
    };
  }

  const fallbackMeta = buildSponsorObjectives(school, div, offer.tier, state.year + active.length);
  const deal: SponsorDeal = {
    id: `spon_${state.year}_${school.id}_${brandName.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase().slice(0, 32)}_${Date.now().toString(36)}`,
    brandName: offer.brandName,
    sector: offer.sector,
    tier: offer.tier,
    annualValue: offer.annualValue,
    startYear: state.year,
    endYear: state.year + offer.termYears - 1,
    objectives: offer.objectives ?? fallbackMeta.objectives,
    terminationRiskOnFail: offer.terminationRiskOnFail ?? fallbackMeta.terminationRiskOnFail,
  };

  return {
    ok: true,
    message: `Contrato fechado com ${deal.brandName}! +${formatCurrency(deal.annualValue)}/ano por ${offer.termYears} temporada(s).`,
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [school.id]: {
          ...school,
          budget: school.budget + deal.annualValue,
          sponsors: [...active, deal],
          preparation: {
            ...school.preparation,
            patrocinioRecebido: school.preparation.patrocinioRecebido + deal.annualValue,
          },
        },
      },
      news: [
        {
          id: `news_spon_${state.year}_${school.id}_${Date.now()}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: `${school.shortName} fecha patrocínio com ${deal.brandName}`,
          detail: `Acordo de ${formatCurrency(deal.annualValue)} por temporada (${deal.sector}) até ${deal.endYear}.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

function buildProposalMessage(brandName: string, tier: SponsorTier, school: School, div: Division): string {
  if (tier === 'elite') {
    return `A diretoria de marketing da ${brandName} procurou a ${school.shortName} impressionada com a projeção no ${div.shortName} e a força da comunidade.`;
  }
  if (tier === 'regional') {
    return `${brandName} apresentou proposta oficial para estampar sua marca na quadra e nos ensaios da ${school.shortName} durante o ciclo de ${div.shortName}.`;
  }
  return `A unidade ${brandName} deseja apoiar a ${school.shortName} com patrocínio de bairro e ações junto aos componentes da quadra.`;
}

function createProposalForSchool(
  school: School,
  div: Division,
  year: number,
  monthIndex: number,
  seed: number,
  excludeNames: Set<string>,
  sponsorMultiplier = 1,
  context?: { inHolding?: boolean; patronInvestigated?: boolean }
): SponsorProposal | null {
  const picks = pickSponsorBrandsForSchool(school, div, year, seed, 4, excludeNames);
  if (picks.length === 0) return null;
  const chosen = picks[Math.abs(seed) % picks.length];
  const moral = getSchoolCommercialMoral(school, div);
  const baseVal = div.baseBudget * 0.092 * Math.max(0.5, sponsorMultiplier);
  const repFactor = 0.76 + (moral / 100) * 0.66;
  // Bônus comercial real para campeãs, escolas da Holding (exposição de topo) ou penalidade por crise/investigação
  let marketHeatFactor = 1.06;
  if (school.lastRank === 1) marketHeatFactor += 0.1;
  else if (school.lastRank > 0 && school.lastRank <= 3) marketHeatFactor += 0.05;
  if (school.lastSeasonMovement === 'promoted') marketHeatFactor += 0.04;
  if (context?.inHolding) marketHeatFactor += 0.07;
  if (school.financialCrisis && !school.financialCrisis.settled) marketHeatFactor -= 0.12;
  if (context?.patronInvestigated) marketHeatFactor -= 0.14;

  const annualValue = roundThousand(baseVal * chosen.multiplier * repFactor * Math.max(0.75, marketHeatFactor));
  const { objectives, terminationRiskOnFail } = buildSponsorObjectives(
    school,
    div,
    chosen.tier,
    seed + year
  );
  const validityMonths = chosen.tier === 'elite' ? 2 : 3;
  const expiresMonth = Math.min(12, monthIndex + validityMonths);
  const competingInterest =
    chosen.tier === 'elite'
      ? `Concorrência acirrada · Marca também avalia outras escolas do ${div.shortName} (válida até mês ${expiresMonth}).`
      : chosen.tier === 'regional'
        ? `Interesse regional · Prazo de resposta até o mês ${expiresMonth}.`
        : undefined;

  return {
    id: `sprop_${year}_${monthIndex}_${school.id}_${seed}`,
    schoolId: school.id,
    brandName: chosen.name,
    sector: chosen.sector,
    tier: chosen.tier,
    annualValue,
    termYears: chosen.maxTermYears,
    monthSent: monthIndex,
    expiresMonth,
    year,
    minMoralRequired: chosen.minMoral,
    message: buildProposalMessage(chosen.name, chosen.tier, school, div),
    competingInterest,
    objectives,
    terminationRiskOnFail,
    status: 'pending',
  };
}

/**
 * Avalia se uma escola da IA decide aceitar uma proposta de patrocínio recebida do mercado.
 * Escolas ricas e de alta moral rejeitam ofertas locais fracas para guardar vaga para marcas maiores;
 * escolas com caixa apertado ou em luta contra descenso pós-virada aceitam propostas sólidas rapidamente.
 */
function shouldAiSchoolAcceptIncomingProposal(
  school: School,
  div: Division,
  prop: SponsorProposal,
  activeCount: number
): boolean {
  const moral = getSchoolCommercialMoral(school, div);
  const cashUrgent = school.budget < div.baseBudget * 0.35;
  const cashRich = school.budget > div.baseBudget * 0.85;
  const survivalPressure = (div.regulation.compensatoryRelegationAdded ?? 0) > 0;
  const lastSlot = activeCount >= 2;

  if (prop.tier === 'elite') {
    // Marca famosa: quase sempre aceita, salvo se as metas forem arriscadas demais para escola em crise
    const riskyForWeak =
      (prop.terminationRiskOnFail ?? 0) >= 65 && school.prestige < 68 && !cashUrgent;
    return riskyForWeak ? Math.random() < 0.68 : Math.random() < 0.92;
  }

  if (prop.tier === 'regional') {
    if (cashUrgent || survivalPressure || activeCount === 0) return Math.random() < 0.86;
    if (lastSlot && cashRich && moral >= 78 && div.tier === 1) return Math.random() < 0.42;
    return Math.random() < 0.72;
  }

  // Oferta local: escolas grandes/ricas guardam vagas para marcas maiores
  if (div.tier === 1 && moral >= 72 && !cashUrgent) {
    return lastSlot ? false : Math.random() < 0.24;
  }
  if (cashUrgent || activeCount === 0 || div.tier >= 3) return Math.random() < 0.82;
  return Math.random() < 0.52;
}

/**
 * Processa o envio mensal automático de propostas de patrocínio DO MERCADO para a escola do jogador
 * e para as escolas geridas pela IA (nenhuma escola propõe patrocínio — todas recebem ofertas do mercado!).
 */
export function processMonthlySponsorProposals(
  state: GameState,
  monthIndex: number
): { nextState: GameState; notes: string[] } {
  const notes: string[] = [];
  const nextSchools: Record<string, School> = { ...state.schools };
  const addedNews: MarketNewsItem[] = [];

  // 0. Expira propostas antigas sem resposta (marcas redirecionam verba no mercado!)
  const nextProposals: SponsorProposal[] = [];
  for (const p of state.sponsorProposals ?? []) {
    if (p.year !== state.year) continue;
    if (p.status === 'pending' && p.expiresMonth && monthIndex > p.expiresMonth) {
      if (p.schoolId === state.playerSchoolId) {
        notes.push(
          `Proposta de patrocínio da ${p.brandName} expirou sem resposta e a marca buscou outras agremiações.`
        );
      }
      continue;
    }
    if (p.status === 'pending' || p.status === 'accepted') {
      nextProposals.push(p);
    }
  }

  const playerManagedId =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode
      ? state.playerSchoolId
      : null;

  const econ = getEconomyState(state);
  const econActivityFactor =
    econ.regime === 'crise'
      ? 0.62
      : econ.regime === 'alta'
        ? 0.8
        : econ.regime === 'deflacao' || econ.regime === 'estavel'
          ? 1.16
          : 0.98;

  const isInHolding = (schoolId: string, leagueId: string) =>
    Boolean(state.councils?.[leagueId]?.eliteHolding?.members.some((m) => m.schoolId === schoolId));
  const hasInvestigatedPatron = (school: School) => {
    const p = school.patronId ? state.patrons?.[school.patronId] : undefined;
    return Boolean(p && p.investigatedUntilYear && p.investigatedUntilYear >= state.year);
  };

  // 1. Mercado envia propostas para a escola do jogador (se tiver vaga e menos de 4 pendentes)
  if (playerManagedId && nextSchools[playerManagedId]) {
    const pSchool = nextSchools[playerManagedId];
    const pDiv = state.divisions[pSchool.divisionId];
    const activeSponsors = (pSchool.sponsors ?? []).filter((s) => s.endYear >= state.year);
    const pendingForPlayer = nextProposals.filter(
      (p) => p.schoolId === playerManagedId && p.status === 'pending'
    );
    const moral = getSchoolCommercialMoral(pSchool, pDiv);
    const inHolding = isInHolding(pSchool.id, pDiv.leagueId);
    const patronInvestigated = hasInvestigatedPatron(pSchool);

    const emptyBonus = activeSponsors.length === 0 && pendingForPlayer.length === 0 ? 0.2 : 0;
    const holdingBonus = inHolding ? 0.1 : 0;
    const hypeBonus = pSchool.lastRank === 1 ? 0.12 : pSchool.lastSeasonMovement === 'promoted' ? 0.08 : 0;
    const scandalPenalty =
      (patronInvestigated ? 0.18 : 0) +
      (pSchool.financialCrisis && !pSchool.financialCrisis.settled ? 0.12 : 0);

    const baseInviteChance =
      (pDiv.tier === 1 ? 0.72 : pDiv.tier === 2 ? 0.6 : 0.48) +
      (moral / 100) * 0.18 +
      emptyBonus +
      holdingBonus +
      hypeBonus -
      scandalPenalty;
    const inviteChance = Math.max(0.22, Math.min(0.94, baseInviteChance * econActivityFactor));

    if (activeSponsors.length < 3 && pendingForPlayer.length < 4 && Math.random() < inviteChance) {
      const exclude = new Set<string>([
        ...activeSponsors.map((s) => s.brandName),
        ...nextProposals.filter((p) => p.schoolId === playerManagedId).map((p) => p.brandName),
      ]);
      const prop = createProposalForSchool(
        pSchool,
        pDiv,
        state.year,
        monthIndex,
        monthIndex * 131 + Math.floor(Math.random() * 997),
        exclude,
        econ.sponsorMultiplier,
        { inHolding, patronInvestigated }
      );
      if (prop) {
        nextProposals.unshift(prop);
        const tierTag =
          prop.tier === 'elite' ? 'marca famosa' : prop.tier === 'regional' ? 'marca regional' : 'comércio local';
        notes.push(
          `Nova proposta de patrocínio (${tierTag}): ${prop.brandName} ofereceu ${formatCurrency(prop.annualValue)}/ano (válida até mês ${prop.expiresMonth}).`
        );
      }
    }
  }

  // 2. Mercado envia propostas intensas às escolas IA (que avaliam estrategicamente se aceitam ou recusam!)
  for (const s of Object.values(nextSchools)) {
    if (s.id === playerManagedId) continue;
    const div = state.divisions[s.divisionId];
    if (!div) continue;
    const active = (s.sponsors ?? []).filter((sp) => sp.endYear >= state.year);
    if (active.length >= 3) continue;

    const moral = getSchoolCommercialMoral(s, div);
    const inHolding = isInHolding(s.id, div.leagueId);
    const patronInvestigated = hasInvestigatedPatron(s);
    const hasCommercialEnredo = s.preparation.enredo?.category === 'patrocinado';
    const recentlyPromoted = s.lastSeasonMovement === 'promoted';

    // Probabilidade ampliada de o mercado procurar esta escola neste mês (maior para alta moral, campeãs, acesso, enredo patrocinado e Holding)
    const slotFactor = active.length === 0 ? 0.38 : active.length === 1 ? 0.22 : 0.1;
    const visibilityFactor =
      0.82 +
      (moral / 100) * 0.62 +
      (inHolding ? 0.24 : 0) +
      (s.lastRank === 1 ? 0.26 : s.lastRank <= 4 ? 0.12 : 0) +
      (hasCommercialEnredo ? 0.22 : 0) +
      (recentlyPromoted ? 0.14 : 0) +
      (s.community >= 80 ? 0.08 : 0) -
      (patronInvestigated ? 0.28 : 0);
    if (Math.random() > slotFactor * Math.max(0.4, visibilityFactor) * econActivityFactor) continue;

    const exclude = new Set(active.map((sp) => sp.brandName));
    const prop = createProposalForSchool(
      s,
      div,
      state.year,
      monthIndex,
      monthIndex * 97 + Math.floor(Math.random() * 5000),
      exclude,
      econ.sponsorMultiplier,
      { inHolding, patronInvestigated }
    );
    if (!prop) continue;

    if (!shouldAiSchoolAcceptIncomingProposal(s, div, prop, active.length)) continue;

    const deal: SponsorDeal = {
      id: `spon_ai_${state.year}_${monthIndex}_${s.id}_${Math.floor(Math.random() * 9999)}`,
      brandName: prop.brandName,
      sector: prop.sector,
      tier: prop.tier,
      annualValue: prop.annualValue,
      startYear: state.year,
      endYear: state.year + prop.termYears - 1,
      objectives: prop.objectives,
      terminationRiskOnFail: prop.terminationRiskOnFail,
    };

    nextSchools[s.id] = {
      ...s,
      budget: s.budget + deal.annualValue,
      sponsors: [...active, deal],
      preparation: {
        ...s.preparation,
        patrocinioRecebido: s.preparation.patrocinioRecebido + deal.annualValue,
      },
    };

    if (s.id === state.playerSchoolId && state.playerRole === 'carnavalesco') {
      notes.push(
        `Diretoria da ${s.shortName} aceitou proposta do mercado da ${deal.brandName} (+${formatCurrency(deal.annualValue)}/ano).`
      );
    } else if ((div.tier <= 2 || prop.tier === 'elite') && addedNews.length < 4) {
      addedNews.push({
        id: `news_spon_m_${state.year}_${monthIndex}_${s.id}`,
        year: state.year,
        city: s.city,
        type: 'regulation',
        headline: `Mercado de patrocínios: ${deal.brandName} procura e fecha com ${s.shortName}`,
        detail: `Proposta recebida e aceita pela diretoria: ${formatCurrency(deal.annualValue)}/ano (${deal.sector}) até ${deal.endYear}.`,
      });
    }
  }

  return {
    nextState: {
      ...state,
      schools: nextSchools,
      sponsorProposals: nextProposals.slice(0, 24),
      news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
    },
    notes,
  };
}

/**
 * Jogador aceita ou recusa uma proposta de patrocínio recebida.
 */
export function respondToSponsorProposal(
  state: GameState,
  proposalId: string,
  accept: boolean
): { nextState: GameState; ok: boolean; message: string } {
  const proposals = state.sponsorProposals ?? [];
  const target = proposals.find((p) => p.id === proposalId && p.status === 'pending');
  if (!target) {
    return { nextState: state, ok: false, message: 'Proposta não encontrada ou já respondida.' };
  }

  const school = state.schools[target.schoolId];
  if (!school) {
    return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  }

  if (!accept) {
    return {
      ok: true,
      message: `Proposta da ${target.brandName} recusada.`,
      nextState: {
        ...state,
        sponsorProposals: proposals.map((p) =>
          p.id === proposalId ? { ...p, status: 'declined' as const } : p
        ),
        lastSavedAt: new Date().toISOString(),
      },
    };
  }

  const active = (school.sponsors ?? []).filter((s) => s.endYear >= state.year);
  if (active.length >= 3) {
    return {
      nextState: state,
      ok: false,
      message: 'Você já possui 3 patrocinadores ativos simultâneos.',
    };
  }

  const deal: SponsorDeal = {
    id: `spon_prop_${state.year}_${school.id}_${Date.now().toString(36)}`,
    brandName: target.brandName,
    sector: target.sector,
    tier: target.tier,
    annualValue: target.annualValue,
    startYear: state.year,
    endYear: state.year + target.termYears - 1,
    objectives: target.objectives,
    terminationRiskOnFail: target.terminationRiskOnFail,
  };

  return {
    ok: true,
    message: `Patrocínio aceito! ${deal.brandName} depositou ${formatCurrency(deal.annualValue)}/ano (até ${deal.endYear}).`,
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [school.id]: {
          ...school,
          budget: school.budget + deal.annualValue,
          sponsors: [...active, deal],
          preparation: {
            ...school.preparation,
            patrocinioRecebido: school.preparation.patrocinioRecebido + deal.annualValue,
          },
        },
      },
      sponsorProposals: proposals.map((p) =>
        p.id === proposalId ? { ...p, status: 'accepted' as const } : p
      ),
      news: [
        {
          id: `news_spon_acc_${state.year}_${school.id}_${Date.now()}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: `${school.shortName} aceita patrocínio de ${deal.brandName}`,
          detail: `Contrato de ${formatCurrency(deal.annualValue)} por temporada (${deal.sector}) até ${deal.endYear}.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function takeBankLoan(
  state: GameState,
  schoolId: string,
  bankName: string,
  amount: number,
  termYears: number,
  options?: { isAi?: boolean }
): { nextState: GameState; ok: boolean; message: string } {
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  const bank = REAL_BRAZILIAN_BANKS.find((b) => b.bankName === bankName);
  if (!bank) return { nextState: state, ok: false, message: 'Banco não encontrado.' };

  const activeLoans = (school.loans ?? []).filter((l) => l.remainingBalance > 0 && l.yearsRemaining > 0);
  if (activeLoans.length >= 2) {
    return { nextState: state, ok: false, message: 'Limite de 2 empréstimos bancários ativos atingido.' };
  }

  const economy = getEconomyState(state);
  const dynamicOffer = getDynamicBankOffer(bank, economy, school);

  // Sob inflação alta/crise ou endividamento prévio, o banco pode recusar a análise de crédito!
  if (dynamicOffer.approvalChancePct < 92 && Math.random() * 100 > dynamicOffer.approvalChancePct) {
    return {
      nextState: state,
      ok: false,
      message: `${bank.bankName} recusou o crédito (${dynamicOffer.difficultyLabel}): com inflação em ${economy.annualRatePct.toFixed(1)}% a.a. e juros de ${dynamicOffer.effectiveInterestRatePct}% a.a., o comitê de risco barrou o empréstimo.`,
    };
  }

  const maxCredit = dynamicOffer.effectiveMaxCredit;
  const clampedAmount = Math.min(
    maxCredit,
    Math.max(roundThousand(school.annualRevenue * 0.08), roundThousand(amount))
  );
  const clampedYears = Math.max(1, Math.min(dynamicOffer.effectiveMaxTermYears, termYears));
  const rate = dynamicOffer.effectiveInterestRatePct;
  const totalWithInterest = roundThousand(clampedAmount * (1 + (rate / 100) * clampedYears));
  const annualInstallment = roundThousand(totalWithInterest / clampedYears);

  const loan: BankLoan = {
    id: `loan_${state.year}_${school.id}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    bankName: bank.bankName,
    principal: clampedAmount,
    remainingBalance: totalWithInterest,
    interestRatePct: rate,
    annualInstallment,
    yearsRemaining: clampedYears,
    takenYear: state.year,
  };

  const div = state.divisions[school.divisionId];
  const shouldEmitNews = !options?.isAi || (div && div.tier <= 2 && Math.random() < 0.35);
  const nextNews: MarketNewsItem[] = shouldEmitNews
    ? [
        {
          id: `news_loan_${state.year}_${school.id}_${Date.now()}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: `${school.shortName} fecha empréstimo de ${formatCurrency(clampedAmount)} no ${bank.bankName}`,
          detail: `Taxa efetiva de ${rate}% a.a. (inflação em ${economy.annualRatePct.toFixed(1)}% · ${clampedYears}x de ${formatCurrency(annualInstallment)}/ano).`,
        },
        ...state.news,
      ].slice(0, 60)
    : state.news;

  return {
    ok: true,
    message: `Empréstimo aprovado no ${bank.bankName}: +${formatCurrency(clampedAmount)} (${clampedYears}x de ${formatCurrency(annualInstallment)}/ano · juros ${rate}% a.a.).`,
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [school.id]: {
          ...school,
          budget: school.budget + clampedAmount,
          loans: [...activeLoans, loan],
        },
      },
      news: nextNews,
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function payoffBankLoan(
  state: GameState,
  schoolId: string,
  loanId: string
): { nextState: GameState; ok: boolean; message: string } {
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  const loans = school.loans ?? [];
  const target = loans.find((l) => l.id === loanId);
  if (!target) return { nextState: state, ok: false, message: 'Empréstimo não encontrado.' };
  if (school.budget < target.remainingBalance) {
    return {
      nextState: state,
      ok: false,
      message: `Saldo insuficiente para quitar (${formatCurrency(target.remainingBalance)}).`,
    };
  }
  return {
    ok: true,
    message: `Empréstimo com ${target.bankName} quitado (${formatCurrency(target.remainingBalance)})!`,
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [school.id]: {
          ...school,
          budget: school.budget - target.remainingBalance,
          loans: loans.filter((l) => l.id !== loanId),
        },
      },
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Garante que todas as escolas tenham subvenção inicial registrada (compatível com saves antigos).
 */
export function ensureSchoolsFinanceState(state: GameState): GameState {
  let changed = false;
  const nextSchools: Record<string, School> = { ...state.schools };
  for (const s of Object.values(state.schools)) {
    const div = state.divisions[s.divisionId];
    if (!div) continue;
    if (!s.infrastructure || !s.lastSubsidy) {
      changed = true;
      nextSchools[s.id] = {
        ...s,
        infrastructure: s.infrastructure ?? getSchoolInfrastructure(s),
        sponsors: s.sponsors ?? [],
        loans: s.loans ?? [],
        lastSubsidy: s.lastSubsidy ?? computeAnnualSubsidy(div, state.year),
      };
    }
  }

  let nextProposals = state.sponsorProposals;
  const playerManagedId =
    !state.directorMode && state.playerRole !== 'carnavalesco' ? state.playerSchoolId : null;
  if (playerManagedId && nextSchools[playerManagedId] && (!nextProposals || nextProposals.length === 0)) {
    const pSchool = nextSchools[playerManagedId];
    const pDiv = state.divisions[pSchool.divisionId];
    if (pDiv) {
      const exclude = new Set((pSchool.sponsors ?? []).map((sp) => sp.brandName));
      const seeded: SponsorProposal[] = [];
      for (let i = 0; i < 2; i++) {
        const prop = createProposalForSchool(
          pSchool,
          pDiv,
          state.year,
          1,
          17 + i * 53,
          exclude
        );
        if (prop) {
          exclude.add(prop.brandName);
          seeded.push(prop);
        }
      }
      if (seeded.length > 0) {
        nextProposals = seeded;
        changed = true;
      }
    }
  }

  if (!changed) return state;
  return { ...state, schools: nextSchools, sponsorProposals: nextProposals };
}

/**
 * Dinâmica de IA financeira na virada de temporada:
 * - Credita subvenções (ajustadas parcialmente pela inflação).
 * - Avalia metas/objetivos contratuais dos patrocinadores com base na apuração real:
 *   se descumprir, a marca pode rescindir o contrato (jogador e IA); se cumprir, paga bônus.
 * - Atualiza o número de sócios-torcedores conforme o resultado da apuração e crises internas (jogador e IA).
 * - Escolas IA buscam patrocínios e empréstimos de forma inteligente conforme o cenário inflacionário.
 */
export function rolloverFinanceForNextSeason(
  schools: Record<string, School>,
  divisions: GameState['divisions'],
  nextYear: number,
  playerManagedId: string | null,
  previousResults?: Partial<Record<DivisionId, SchoolParadeResult[]>>,
  economy?: EconomyState
): { schools: Record<string, School>; news: MarketNewsItem[] } {
  const nextSchools: Record<string, School> = { ...schools };
  const news: MarketNewsItem[] = [];

  const priceIndex = economy?.priceIndex ?? 1;
  const sponsorMult = economy?.sponsorMultiplier ?? 1;
  const inflationHarshness =
    economy?.regime === 'crise' ? 0.18 : economy?.regime === 'alta' ? 0.1 : 0;

  // Mapeia o resultado da última apuração por escola
  const resultBySchool = new Map<string, { result: SchoolParadeResult; total: number }>();
  if (previousResults) {
    for (const list of Object.values(previousResults)) {
      if (!list || list.length === 0) continue;
      for (const r of list) {
        resultBySchool.set(r.schoolId, { result: r, total: list.length });
      }
    }
  }

  for (const s of Object.values(schools)) {
    const div = divisions[s.divisionId];
    if (!div) continue;
    const isPlayer = s.id === playerManagedId;

    let budget = s.budget;
    // Subvenção acompanha parcialmente a inflação (45%) — em inflação alta, o poder de compra cai
    const rawSub = computeAnnualSubsidy(div, nextYear);
    const subAdj = 1 + (priceIndex - 1) * 0.45;
    const subsidy: SubsidyRecord = {
      year: nextYear,
      municipalAmount: roundThousand(rawSub.municipalAmount * subAdj),
      stateAmount: roundThousand(rawSub.stateAmount * subAdj),
      totalAmount: 0,
    };
    subsidy.totalAmount = subsidy.municipalAmount + subsidy.stateAmount;
    budget += subsidy.totalAmount;

    // 1. Avalia metas contratuais de patrocínios vigentes (rescisão por descumprimento!)
    const prevInfo = resultBySchool.get(s.id);
    const survivingSponsors: SponsorDeal[] = [];

    for (const sp of s.sponsors ?? []) {
      if (sp.endYear < nextYear) continue;

      const objs = sp.objectives ?? [];
      if (objs.length > 0 && prevInfo) {
        const evaluated = objs.map((o) => ({
          ...o,
          status: (evaluateSponsorObjective(o, prevInfo.result, s) ? 'met' : 'failed') as
            | 'met'
            | 'failed',
        }));
        const failed = evaluated.filter((o) => o.status === 'failed');
        if (failed.length > 0) {
          const baseRisk = sp.terminationRiskOnFail ?? 0.55;
          const failRisk = Math.min(0.95, baseRisk + (failed.length - 1) * 0.14 + inflationHarshness);
          if (Math.random() < failRisk) {
            // Rescisão contratual por descumprimento de meta!
            if (isPlayer || div.tier === 1 || news.length < 10) {
              news.push({
                id: `news_spon_term_${nextYear}_${s.id}_${sp.id}`,
                year: nextYear,
                city: s.city,
                type: 'regulation',
                headline: `${sp.brandName} rescinde patrocínio com ${s.shortName}`,
                detail: `Meta não cumprida em ${nextYear - 1}: ${failed[0].label}. Contrato encerrado antecipadamente.`,
              });
            }
            continue;
          }
        } else {
          // Cumpriu todas as metas: bônus de desempenho (+8%)
          const bonus = roundThousand(sp.annualValue * 0.08);
          budget += bonus;
        }
        // Renova metas para o novo ano do contrato
        const refreshed = buildSponsorObjectives(
          s,
          div,
          sp.tier ?? 'regional',
          nextYear + survivingSponsors.length * 19
        );
        const updatedDeal: SponsorDeal = {
          ...sp,
          objectives: refreshed.objectives,
          terminationRiskOnFail: refreshed.terminationRiskOnFail,
        };
        survivingSponsors.push(updatedDeal);
        budget += updatedDeal.annualValue;
      } else {
        survivingSponsors.push(sp);
        budget += sp.annualValue;
      }
    }

    // 2. Parcelas anuais de empréstimos bancários
    const nextLoans: BankLoan[] = [];
    for (const loan of s.loans ?? []) {
      if (loan.yearsRemaining <= 0 || loan.remainingBalance <= 0) continue;
      const charge = Math.min(loan.remainingBalance, loan.annualInstallment);
      budget -= charge;
      const rem = Math.max(0, loan.remainingBalance - charge);
      const yrs = loan.yearsRemaining - 1;
      if (rem > 0 && yrs > 0) {
        nextLoans.push({ ...loan, remainingBalance: rem, yearsRemaining: yrs });
      }
    }

    // 3. Mercado de entressafra: marcas procuram escolas IA de destaque (escolas grandes fecham até 3 cotas!)
    const moral = getSchoolCommercialMoral({ ...s, sponsors: survivingSponsors }, div);
    const isBigCommercialPower =
      (div.tier === 1 && s.prestige >= 78) || s.historicalTitles >= 3 || s.prestige >= 84;
    const maxAiSponsors = isBigCommercialPower ? 3 : 2;
    const marketApproachChance =
      (isBigCommercialPower ? 0.78 : div.tier === 1 ? 0.50 : div.tier === 2 ? 0.36 : 0.24) *
      (0.75 + (moral / 100) * 0.5) *
      (s.lastRank === 1 ? 1.25 : 1) *
      (economy?.regime === 'crise' ? 0.72 : economy?.regime === 'alta' ? 0.86 : 1.08);
    if (!isPlayer && survivingSponsors.length < maxAiSponsors && Math.random() < marketApproachChance) {
      const exclude = new Set(survivingSponsors.map((sp) => sp.brandName));
      const incomingProp = createProposalForSchool(
        { ...s, sponsors: survivingSponsors },
        div,
        nextYear,
        1,
        nextYear * 41 + s.id.length * 13 + Math.floor(Math.random() * 400),
        exclude,
        sponsorMult
      );
      if (
        incomingProp &&
        shouldAiSchoolAcceptIncomingProposal(s, div, incomingProp, survivingSponsors.length)
      ) {
        const deal: SponsorDeal = {
          id: `spon_ai_${nextYear}_${s.id}_${incomingProp.brandName.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase().slice(0, 28)}`,
          brandName: incomingProp.brandName,
          sector: incomingProp.sector,
          tier: incomingProp.tier,
          annualValue: incomingProp.annualValue,
          startYear: nextYear,
          endYear: nextYear + incomingProp.termYears - 1,
          objectives: incomingProp.objectives,
          terminationRiskOnFail: incomingProp.terminationRiskOnFail,
        };
        survivingSponsors.push(deal);
        budget += deal.annualValue;
        if (div.tier === 1 && news.length < 12) {
          news.push({
            id: `news_spon_ai_${nextYear}_${s.id}`,
            year: nextYear,
            city: s.city,
            type: 'regulation',
            headline: `Mercado procura ${s.shortName}: ${deal.brandName} fecha patrocínio`,
            detail: `Proposta espontânea de ${formatCurrency(deal.annualValue)}/ano até ${deal.endYear} (${deal.objectives?.[0]?.label ?? 'sem metas'}).`,
          });
        }
      }
    }

    // 4. IA: avalia juros dinâmicos da inflação e busca crédito bancário para cobrir déficit ou impulsionar campanha
    const econForLoans = economy ?? getEconomyState({ economy, year: nextYear });
    const needsEmergencyLoan = budget < -div.baseBudget * 0.04;
    const wantsStrategicLoan =
      !needsEmergencyLoan &&
      budget < div.baseBudget * 0.24 &&
      (s.prestige >= 74 || s.lastSeasonMovement === 'promoted' || div.tier <= 2) &&
      econForLoans.regime !== 'crise' &&
      nextLoans.length === 0;
    if (
      !isPlayer &&
      nextLoans.length < 2 &&
      (needsEmergencyLoan ? Math.random() < 0.78 : wantsStrategicLoan && Math.random() < 0.32)
    ) {
      const dynamicOffers = REAL_BRAZILIAN_BANKS.map((b) =>
        getDynamicBankOffer(b, econForLoans, { ...s, budget, loans: nextLoans })
      ).sort((a, b) => a.effectiveInterestRatePct - b.effectiveInterestRatePct);
      const chosen = dynamicOffers[Math.floor(Math.random() * Math.min(3, dynamicOffers.length))];
      const approved =
        chosen.approvalChancePct >= 90 || Math.random() * 100 <= chosen.approvalChancePct;
      if (chosen && approved) {
        const desiredPrincipal = needsEmergencyLoan
          ? Math.abs(budget) + div.baseBudget * 0.18
          : div.baseBudget * 0.24;
        const principal = roundThousand(
          Math.min(chosen.effectiveMaxCredit, Math.max(div.baseBudget * 0.1, desiredPrincipal))
        );
        const term = Math.min(2, chosen.effectiveMaxTermYears);
        const total = roundThousand(
          principal * (1 + (chosen.effectiveInterestRatePct / 100) * term)
        );
        nextLoans.push({
          id: `loan_ai_${nextYear}_${s.id}_${nextLoans.length}`,
          bankName: chosen.bankName,
          principal,
          remainingBalance: total,
          interestRatePct: chosen.effectiveInterestRatePct,
          annualInstallment: roundThousand(total / term),
          yearsRemaining: term,
          takenYear: nextYear,
        });
        budget += principal;
        if (div.tier <= 2 && news.length < 14) {
          news.push({
            id: `news_loan_ai_${nextYear}_${s.id}`,
            year: nextYear,
            city: s.city,
            type: 'regulation',
            headline: `${s.shortName} contrata empréstimo no ${chosen.bankName} (${chosen.effectiveInterestRatePct}% a.a.)`,
            detail: needsEmergencyLoan
              ? `Diretoria buscou ${formatCurrency(principal)} para reequilibrar o caixa sob inflação de ${econForLoans.annualRatePct.toFixed(1)}%.`
              : `Escola levantou ${formatCurrency(principal)} para investir pesado na disputa de ${nextYear}.`,
          });
        }
      }
    }

    // 5. Dinâmica de Sócios-Torcedores (aumenta ou diminui conforme apuração e crises internas — jogador e IA)
    const baseInfra = getSchoolInfrastructure(s);
    let nextInfra: SchoolInfrastructure = { ...baseInfra };
    if (baseInfra.socioTorcedorLevel > 0 && baseInfra.socioMembers > 0) {
      let pctDelta = 0;
      const reasons: string[] = [];

      if (prevInfo) {
        const { result, total } = prevInfo;
        if (result.status === 'champion' || result.rank === 1) {
          pctDelta += 0.18 + Math.random() * 0.08;
          reasons.push(`título em ${nextYear - 1}`);
        } else if (result.status === 'promoted') {
          pctDelta += 0.14 + Math.random() * 0.07;
          reasons.push(`acesso em ${nextYear - 1}`);
        } else if (result.status === 'relegated') {
          pctDelta -= 0.18 + Math.random() * 0.10;
          reasons.push(`rebaixamento em ${nextYear - 1}`);
        } else if (result.rank <= Math.max(3, Math.ceil(total * 0.28))) {
          pctDelta += 0.07 + Math.random() * 0.05;
          reasons.push(`${result.rank}º lugar`);
        } else if (result.rank <= Math.ceil(total * 0.55)) {
          pctDelta += 0.02 + Math.random() * 0.03;
          reasons.push('campanha segura');
        } else if (result.rank >= Math.ceil(total * 0.8)) {
          pctDelta -= 0.06 + Math.random() * 0.05;
          reasons.push(`${result.rank}º lugar (risco de queda)`);
        }
      }

      if (s.financialCrisis && !s.financialCrisis.settled) {
        pctDelta -= s.financialCrisis.severity === 'severe' ? 0.16 : 0.10;
        reasons.push('crise financeira interna');
      } else if (budget < 0) {
        pctDelta -= 0.04;
        reasons.push('dificuldade financeira');
      }

      if (economy?.regime === 'crise') {
        pctDelta -= 0.05;
        reasons.push('inflação em crise');
      } else if (economy?.regime === 'deflacao') {
        pctDelta += 0.03;
      }

      const rawNext = Math.round(baseInfra.socioMembers * (1 + pctDelta));
      const minFloor = Math.max(60, baseInfra.socioTorcedorLevel * 75);
      const maxCap = Math.round(
        (div.tier === 1 ? 26000 : div.tier === 2 ? 12000 : 5000) * (baseInfra.socioTorcedorLevel / 3)
      );
      const clampedMembers = Math.max(minFloor, Math.min(maxCap, rawNext));
      const delta = clampedMembers - baseInfra.socioMembers;
      nextInfra = {
        ...baseInfra,
        socioMembers: clampedMembers,
        lastSocioDelta: delta,
        lastSocioReason:
          reasons.length > 0
            ? reasons.join(' · ')
            : delta >= 0
              ? 'estabilidade na quadra'
              : 'ajuste natural',
      };
    }

    nextSchools[s.id] = {
      ...s,
      budget,
      infrastructure: nextInfra,
      sponsors: survivingSponsors,
      loans: nextLoans,
      lastSubsidy: subsidy,
    };
  }

  return { schools: nextSchools, news };
}

/**
 * Dinâmica inteligente e competitiva de reforço financeiro da IA na virada de temporada:
 * 1. ESCOLAS GRANDES: sempre se reforçam financeiramente (pacotes comerciais/patrocínios máster,
 *    campanhas de sócio-torcedor, aportes de beneméritos/conselheiros e fundo de elite) para manter
 *    caixa robusto e contratar/segurar os melhores e mais caros segmentos do Carnaval.
 * 2. ESCOLAS REBAIXADAS ("Operação Retorno"): conforme sua relevância institucional, mobilizam
 *    caixa de transição, conselheiros e patrocínios de retorno para se reforçar e tentar voltar
 *    imediatamente ao grupo superior.
 */
export function runAiFinancialReinforcementAndComebackAI(
  schools: Record<string, School>,
  divisions: GameState['divisions'],
  professionals: Record<string, Professional>,
  councils: GameState['councils'] | undefined,
  nextYear: number,
  playerManagedId: string | null,
  relegatedFromDivMap: Map<string, DivisionId>,
  economy?: EconomyState
): { schools: Record<string, School>; news: MarketNewsItem[] } {
  const nextSchools: Record<string, School> = { ...schools };
  const news: MarketNewsItem[] = [];
  const priceIndex = Math.max(0.9, economy?.priceIndex ?? 1);
  const sponsorMult = Math.max(0.7, economy?.sponsorMultiplier ?? 1);

  for (const s of Object.values(schools)) {
    const div = divisions[s.divisionId];
    if (!div) continue;
    const isPlayer = s.id === playerManagedId;
    const council = councils?.[div.leagueId];
    const inHolding = Boolean(
      council?.eliteHolding?.members.some((m) => m.schoolId === s.id)
    );

    const currRel = computeSchoolRelevance(s, div, council).score;
    const fromDivId = relegatedFromDivMap.get(s.id);
    const fromDiv = fromDivId ? divisions[fromDivId] : undefined;
    const originRel = fromDiv
      ? computeSchoolRelevance(s, fromDiv, councils?.[fromDiv.leagueId]).score
      : currRel;
    const effectiveRel = fromDiv
      ? Math.max(currRel, Math.round(originRel * 0.88 + s.prestige * 0.12))
      : currRel;

    if (isPlayer) {
      // Para o jogador, limpa plano antigo de retorno caso não tenha sido rebaixado neste ano
      if (!fromDiv && s.relegationComebackPlan) {
        nextSchools[s.id] = { ...s, relegationComebackPlan: null };
      }
      continue;
    }

    let budget = s.budget;
    let annualRevenue = s.annualRevenue;
    const sponsors: SponsorDeal[] = [...(s.sponsors ?? [])];
    const infra: SchoolInfrastructure = { ...getSchoolInfrastructure(s) };
    let comebackPlan: SchoolRelegationComebackPlan | null = null;

    // 1. OPERAÇÃO RETORNO PARA ESCOLAS REBAIXADAS (intensidade proporcional à relevância!)
    if (fromDiv) {
      const intensity: SchoolRelegationComebackPlan['intensity'] =
        effectiveRel >= 70 || s.historicalTitles >= 2 || s.prestige >= 76
          ? 'total'
          : effectiveRel >= 54 || s.prestige >= 60
            ? 'competitivo'
            : 'estabilizacao';

      const baseInjection =
        intensity === 'total'
          ? Math.max(div.baseBudget * 0.62, fromDiv.baseBudget * 0.24)
          : intensity === 'competitivo'
            ? div.baseBudget * 0.36
            : div.baseBudget * 0.14;
      const warChestInjected = roundThousand(baseInjection * priceIndex);

      budget += warChestInjected;
      annualRevenue += roundThousand(warChestInjected * (intensity === 'total' ? 0.48 : 0.32));

      // Rebaixada relevante fecha patrocínio de retorno se tiver menos de 2 cotas ativas
      if (intensity !== 'estabilizacao' && sponsors.length < 2) {
        const exclude = new Set(sponsors.map((sp) => sp.brandName));
        const prop = createProposalForSchool(
          { ...s, sponsors },
          div,
          nextYear,
          1,
          nextYear * 73 + s.id.length * 19,
          exclude,
          sponsorMult * (intensity === 'total' ? 1.25 : 1.1)
        );
        const dealValue = prop
          ? prop.annualValue
          : roundThousand(div.baseBudget * (intensity === 'total' ? 0.22 : 0.14) * sponsorMult);
        const comebackDeal: SponsorDeal = {
          id: `spon_cb_${nextYear}_${s.id}`,
          brandName: prop?.brandName ?? `Consórcio Retorno ${s.shortName}`,
          sector: prop?.sector ?? 'Varejo & Serviços',
          tier: prop?.tier ?? (intensity === 'total' ? 'elite' : 'regional'),
          annualValue: dealValue,
          startYear: nextYear,
          endYear: nextYear + 1,
          objectives: prop?.objectives,
          terminationRiskOnFail: prop?.terminationRiskOnFail,
        };
        sponsors.push(comebackDeal);
        budget += comebackDeal.annualValue;
        annualRevenue += roundThousand(comebackDeal.annualValue * 0.6);
      }

      const planSummary =
        intensity === 'total'
          ? `Operação Retorno Total: caixa reforçado em ${formatCurrency(warChestInjected)} (relevância ${effectiveRel}/100) para contratar reforços de ponta e voltar imediatamente ao ${fromDiv.shortName}.`
          : intensity === 'competitivo'
            ? `Projeto de Reconstrução: aporte de ${formatCurrency(warChestInjected)} (relevância ${effectiveRel}/100) para reforçar o elenco e disputar o acesso ao ${fromDiv.shortName}.`
            : `Mobilização comunitária de ${formatCurrency(warChestInjected)} para buscar reação no ${div.shortName}.`;

      comebackPlan = {
        year: nextYear,
        fromDivisionName: fromDiv.shortName,
        toDivisionName: div.shortName,
        relevanceScore: effectiveRel,
        intensity,
        warChestInjected,
        summary: planSummary,
      };

      if (intensity !== 'estabilizacao' && news.length < 18) {
        news.push({
          id: `news_comeback_fin_${nextYear}_${s.id}`,
          year: nextYear,
          city: s.city,
          type: 'regulation',
          headline:
            intensity === 'total'
              ? `Operação Retorno: ${s.shortName} mobiliza ${formatCurrency(warChestInjected)} para voltar ao ${fromDiv.shortName}`
              : `${s.shortName} reforça caixa em ${formatCurrency(warChestInjected)} para tentar voltar ao ${fromDiv.shortName}`,
          detail: planSummary,
        });
      }
    }

    // 2. REFORÇO FINANCEIRO CONTÍNUO DAS ESCOLAS GRANDES (para sempre bancar os melhores segmentos!)
    const isBigSchool =
      effectiveRel >= 74 || inHolding || (div.tier === 1 && s.prestige >= 78);

    if (isBigSchool) {
      const currentPayroll = getSchoolPayroll(s.id, professionals);
      const targetEliteWarChest = roundThousand(
        Math.max(div.baseBudget * 0.95, currentPayroll * 1.65 + div.baseBudget * 0.42) * priceIndex
      );
      let bigReinforcedTotal = 0;
      const reinforcementSources: string[] = [];

      // 2a. Fecha pacotes comerciais/patrocínios máster até manter 2–3 patrocinadores fortes
      const desiredSponsors = effectiveRel >= 82 || inHolding ? 3 : 2;
      while (sponsors.length < desiredSponsors) {
        const exclude = new Set(sponsors.map((sp) => sp.brandName));
        const prop = createProposalForSchool(
          { ...s, sponsors },
          div,
          nextYear,
          1,
          nextYear * 97 + s.id.length * 31 + sponsors.length * 17,
          exclude,
          sponsorMult * (effectiveRel >= 84 ? 1.24 : 1.12)
        );
        const dealValue = prop
          ? Math.max(prop.annualValue, roundThousand(div.baseBudget * 0.14 * sponsorMult))
          : roundThousand(div.baseBudget * (effectiveRel >= 84 ? 0.20 : 0.15) * sponsorMult);
        const deal: SponsorDeal = {
          id: `spon_big_${nextYear}_${s.id}_${sponsors.length}`,
          brandName: prop?.brandName ?? `Parceiro Master ${s.shortName} ${nextYear}`,
          sector: prop?.sector ?? 'Corporativo & Mídia',
          tier: prop?.tier ?? (effectiveRel >= 80 ? 'elite' : 'regional'),
          annualValue: dealValue,
          startYear: nextYear,
          endYear: nextYear + (prop?.termYears ?? 2) - 1,
          objectives: prop?.objectives,
          terminationRiskOnFail: prop?.terminationRiskOnFail,
        };
        sponsors.push(deal);
        budget += deal.annualValue;
        annualRevenue += roundThousand(deal.annualValue * 0.65);
        bigReinforcedTotal += deal.annualValue;
        reinforcementSources.push(`patrocínio ${deal.brandName}`);
      }

      // 2b. Campanha de Sócio-Torcedor e valorização comercial recorrente
      if (infra.socioTorcedorLevel < 4) {
        infra.socioTorcedorLevel = Math.min(4, infra.socioTorcedorLevel + 1);
      }
      const socioCap = Math.round((div.tier === 1 ? 26000 : 12000) * (infra.socioTorcedorLevel / 3));
      const socioGrowth = Math.round(Math.max(450, infra.socioMembers * 0.14));
      infra.socioMembers = Math.min(socioCap, Math.max(1200, infra.socioMembers + socioGrowth));
      if (infra.barracaoLevel < 3) {
        infra.barracaoLevel = 3;
      }

      // 2c. Aporte estratégico de Conselheiros Beneméritos / Fundo de Elite / Patrono se o caixa ainda estiver abaixo do ideal
      if (budget < targetEliteWarChest) {
        const gap = targetEliteWarChest - budget;
        const maxCapitalInjection = roundThousand(
          div.baseBudget * (effectiveRel >= 86 || inHolding ? 0.58 : 0.42) * priceIndex
        );
        const injection = roundThousand(Math.min(maxCapitalInjection, gap * 0.78));
        if (injection >= 80_000) {
          budget += injection;
          annualRevenue += roundThousand(injection * 0.35);
          bigReinforcedTotal += injection;
          reinforcementSources.push(
            s.patronId
              ? 'aporte do patrono e conselheiros'
              : inHolding
                ? 'fundo comercial da elite e beneméritos'
                : 'aporte de conselheiros beneméritos'
          );
        }
      }

      if (bigReinforcedTotal >= div.baseBudget * 0.16 && div.tier <= 2 && news.length < 22) {
        news.push({
          id: `news_big_fin_${nextYear}_${s.id}`,
          year: nextYear,
          city: s.city,
          type: 'regulation',
          headline: `Reforço financeiro na ${s.shortName}: caixa recebe +${formatCurrency(bigReinforcedTotal)} para buscar estrelas`,
          detail: `Escola grande (relevância ${effectiveRel}/100) mobilizou ${reinforcementSources.slice(0, 2).join(' e ')} para sustentar folha de elite e contratar os melhores segmentos em ${nextYear}.`,
        });
      }
    }

    nextSchools[s.id] = {
      ...s,
      budget: Math.round(budget),
      annualRevenue: Math.round(annualRevenue),
      sponsors,
      infrastructure: infra,
      financialCrisis: fromDiv || isBigSchool ? null : s.financialCrisis,
      relegationComebackPlan: comebackPlan,
    };
  }

  return { schools: nextSchools, news };
}

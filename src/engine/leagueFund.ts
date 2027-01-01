/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { INITIAL_DIVISIONS, getDivisionOrderForCity } from '../data/leagues';
import {
  BroadcastChannelType,
  BroadcastContract,
  BroadcastNetworkOffer,
  CaixinhaAdjustmentRecord,
  CaixinhaTierLabel,
  Division,
  DivisionFundState,
  DivisionId,
  DivisionSizeVoteBallot,
  DivisionSizeVoteRecord,
  GameState,
  League,
  LeagueId,
  LeagueSchoolObligation,
  MarketNewsItem,
  School,
  SchoolFinancialCrisis,
} from '../types/carnaval';
import { getSchoolInfluence, getSchoolPresidentName } from './council';
import { getEconomyState } from './economy';
import { canPlayerActInDivision } from './governance';
import {
  evaluateAltaCupulaSurvivalPressure,
  getAltaCupulaProtectedSchoolIds,
} from './altaCupula';
import { formatCurrency, rankDivisionResults } from './scoring';

/** Mês limite oficial para quitação da caixinha da liga (6 = Agosto, abertura do barracão). */
export const CAIXINHA_DUE_MONTH = 6;
/** Ano-base do ciclo de reajuste da caixinha das ligas. */
export const CAIXINHA_BASE_YEAR = 2027;
/** Periodicidade oficial do reajuste da caixinha: a cada 5 temporadas (anos de Carnaval). */
export const CAIXINHA_ADJUSTMENT_INTERVAL_YEARS = 5;
/** Percentual oficial de aumento composto por ciclo quinquenal (+7%). */
export const CAIXINHA_ADJUSTMENT_RATE = 0.07;
/** Sobretaxa de recuperação aplicada à contribuição das escolas quando o caixa da liga fica negativo (+30%). */
export const CAIXINHA_DEFICIT_SURCHARGE_RATE = 0.30;

export interface CaixinhaAdjustmentMeta {
  cycle: number;
  multiplier: number;
  previousMultiplier: number;
  ratePct: number;
  lastAdjustmentYear?: number;
  nextAdjustmentYear: number;
  yearsUntilNext: number;
  isAdjustmentYear: boolean;
}

/** Teto de ciclos compostos efetivos para manter o multiplicador equilibrado e finito em jogos infinitos (~2,58x). */
export const CAIXINHA_MAX_EFFECTIVE_CYCLE = 14;

export function getCaixinhaAdjustmentMeta(year: number): CaixinhaAdjustmentMeta {
  const elapsed = Math.max(0, year - CAIXINHA_BASE_YEAR);
  const cycle = Math.floor(elapsed / CAIXINHA_ADJUSTMENT_INTERVAL_YEARS);
  const effectiveCycle = Math.min(cycle, CAIXINHA_MAX_EFFECTIVE_CYCLE);
  const prevEffectiveCycle = Math.min(Math.max(0, cycle - 1), CAIXINHA_MAX_EFFECTIVE_CYCLE);
  const multiplier = Number(Math.pow(1 + CAIXINHA_ADJUSTMENT_RATE, effectiveCycle).toFixed(4));
  const previousMultiplier =
    cycle > 0 ? Number(Math.pow(1 + CAIXINHA_ADJUSTMENT_RATE, prevEffectiveCycle).toFixed(4)) : 1;
  const lastAdjustmentYear =
    cycle > 0 ? CAIXINHA_BASE_YEAR + cycle * CAIXINHA_ADJUSTMENT_INTERVAL_YEARS : undefined;
  const nextAdjustmentYear =
    CAIXINHA_BASE_YEAR + (cycle + 1) * CAIXINHA_ADJUSTMENT_INTERVAL_YEARS;
  const yearsUntilNext = Math.max(1, nextAdjustmentYear - year);
  const isAdjustmentYear =
    year > CAIXINHA_BASE_YEAR && elapsed % CAIXINHA_ADJUSTMENT_INTERVAL_YEARS === 0;

  return {
    cycle,
    multiplier,
    previousMultiplier,
    ratePct: Math.round(CAIXINHA_ADJUSTMENT_RATE * 100),
    lastAdjustmentYear,
    nextAdjustmentYear,
    yearsUntilNext,
    isAdjustmentYear,
  };
}

function roundThousand(val: number): number {
  return Math.max(2000, Math.round(val / 1000) * 1000);
}

export function getDivisionSizeBounds(_divisionId: DivisionId): { min: number; max: number } {
  return { min: 8, max: 18 };
}

export function isBottomTierDivision(division: Division): boolean {
  const order = getDivisionOrderForCity(division.city);
  return order[order.length - 1] === division.id;
}

export function computeAnnualCostPerSchool(division: Division, multiplier = 1): number {
  // Custo anual de estrutura/subvenção da liga por agremiação no grupo (~4,2% do orçamento base × reajuste quinquenal)
  return roundThousand(division.baseBudget * 0.042 * multiplier);
}

export function computeHealthyFundTarget(division: Division, multiplier = 1): number {
  // Meta saudável: cobrir ~1,25 temporada do tamanho-alvo oficial já corrigida pelo ciclo de +7%/5 anos
  const costPerSchool = computeAnnualCostPerSchool(division, multiplier);
  return roundThousand(costPerSchool * Math.max(4, division.regulation.targetSchoolCount) * 1.25);
}

/**
 * Calcula a cota progressiva da caixinha da liga para cada escola do grupo.
 * Escolas com mais condições financeiras arcam com cotas mais altas (Cota Alta),
 * enquanto agremiações mais modestas pagam a Cota Básica.
 * Aplica automaticamente o reajuste composto de +7% a cada 5 temporadas.
 */
export function buildObligationsForDivision(
  division: Division,
  groupSchools: School[],
  year: number,
  existing?: Record<string, LeagueSchoolObligation>,
  multiplier?: number,
  deficitSurchargeActive = false
): Record<string, LeagueSchoolObligation> {
  if (groupSchools.length === 0) return {};
  const effMult = multiplier ?? getCaixinhaAdjustmentMeta(year).multiplier;
  const deficitMult = deficitSurchargeActive ? 1 + CAIXINHA_DEFICIT_SURCHARGE_RATE : 1;

  const ranked = [...groupSchools].sort((a, b) => {
    const capA = a.annualRevenue + Math.max(0, a.budget) * 0.35;
    const capB = b.annualRevenue + Math.max(0, b.budget) * 0.35;
    if (capB !== capA) return capB - capA;
    return b.prestige - a.prestige;
  });

  const n = ranked.length;
  const highCut = Math.max(1, Math.ceil(n / 3));
  const midCut = Math.max(highCut, Math.ceil((n * 2) / 3));
  const result: Record<string, LeagueSchoolObligation> = {};

  ranked.forEach((school, idx) => {
    let tierLabel: CaixinhaTierLabel;
    let rate: number;
    if (idx < highCut) {
      tierLabel = 'Cota Alta';
      rate = 0.068; // ~6,8% do orçamento base do grupo
    } else if (idx < midCut) {
      tierLabel = 'Cota Média';
      rate = 0.042; // ~4,2%
    } else {
      tierLabel = 'Cota Básica';
      rate = 0.022; // ~2,2%
    }

    const computedDue = roundThousand(division.baseBudget * rate * effMult * deficitMult);
    const prev = existing?.[school.id];
    if (prev && prev.year === year && prev.divisionId === division.id) {
      // Se ainda não foi paga, sincroniza o valor com o estado de caixa negativo (+30%) ou regularizado
      const syncedDue =
        prev.status === 'pending' && prev.amountPaid === 0 ? computedDue : prev.amountDue;
      result[school.id] = {
        ...prev,
        schoolName: school.shortName,
        amountDue: syncedDue,
      };
      return;
    }

    result[school.id] = {
      schoolId: school.id,
      schoolName: school.shortName,
      divisionId: division.id,
      year,
      tierLabel,
      amountDue: computedDue,
      amountPaid: 0,
      fineAmount: 0,
      dueMonth: CAIXINHA_DUE_MONTH,
      status: 'pending',
    };
  });

  return result;
}

/**
 * Garante que todas as divisões tenham seu estado de caixinha (orçamento da liga)
 * inicializado e sincronizado com o ano, o ciclo quinquenal (+7% / 5 anos) e as escolas atuais.
 */
export function ensureDivisionFundsState(state: GameState): GameState {
  const existingFunds = state.divisionFunds ?? {};
  let changed = !state.divisionFunds;
  const nextFunds: Partial<Record<DivisionId, DivisionFundState>> = { ...existingFunds };
  const adjMeta = getCaixinhaAdjustmentMeta(state.year);

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const div = state.divisions[divId];
    const groupSchools = Object.values(state.schools).filter((s) => s.divisionId === divId);
    const costPerSchool = computeAnnualCostPerSchool(div, adjMeta.multiplier);
    const healthyTarget = computeHealthyFundTarget(div, adjMeta.multiplier);
    const prev = existingFunds[divId];

    if (!prev) {
      changed = true;
      // Começa com reserva saudável (~95% a 112% da meta dependendo da divisão)
      const jitter = 0.94 + ((div.tier * 7 + divId.length * 3) % 18) / 100;
      const initialBalance = roundThousand(healthyTarget * jitter);
      nextFunds[divId] = {
        divisionId: divId,
        year: state.year,
        balance: initialBalance,
        healthyTarget,
        annualCostPerSchool: costPerSchool,
        collectedThisYear: 0,
        finesCollectedThisYear: 0,
        adjustmentCycle: adjMeta.cycle,
        adjustmentMultiplier: adjMeta.multiplier,
        lastAdjustmentYear: adjMeta.lastAdjustmentYear,
        nextAdjustmentYear: adjMeta.nextAdjustmentYear,
        adjustmentHistory: [],
        obligations: buildObligationsForDivision(div, groupSchools, state.year, undefined, adjMeta.multiplier),
        sizeVoteHistory: [],
      };
      continue;
    }

    const deficitActive = prev.balance < 0;
    const obligations = buildObligationsForDivision(
      div,
      groupSchools,
      state.year,
      prev.obligations,
      adjMeta.multiplier,
      deficitActive
    );
    const prevKeys = Object.keys(prev.obligations);
    const nextKeys = Object.keys(obligations);
    const obligationsChanged =
      prev.year !== state.year ||
      prevKeys.length !== nextKeys.length ||
      nextKeys.some(
        (k) =>
          !prev.obligations[k] ||
          prev.obligations[k].amountDue !== obligations[k].amountDue
      );

    const prunedHistory = (prev.sizeVoteHistory ?? []).filter((v) => v.year >= state.year - 2);
    const historyChanged = prunedHistory.length !== (prev.sizeVoteHistory ?? []).length;
    const adjChanged =
      prev.adjustmentCycle !== adjMeta.cycle ||
      prev.adjustmentMultiplier !== adjMeta.multiplier ||
      prev.nextAdjustmentYear !== adjMeta.nextAdjustmentYear ||
      Boolean(prev.deficitSurchargeActive) !== deficitActive;

    if (
      obligationsChanged ||
      historyChanged ||
      adjChanged ||
      prev.healthyTarget !== healthyTarget ||
      prev.annualCostPerSchool !== costPerSchool
    ) {
      changed = true;
      nextFunds[divId] = {
        ...prev,
        year: state.year,
        healthyTarget,
        annualCostPerSchool: costPerSchool,
        collectedThisYear: prev.year === state.year ? prev.collectedThisYear : 0,
        finesCollectedThisYear: prev.year === state.year ? prev.finesCollectedThisYear : 0,
        adjustmentCycle: adjMeta.cycle,
        adjustmentMultiplier: adjMeta.multiplier,
        lastAdjustmentYear: prev.lastAdjustmentYear ?? adjMeta.lastAdjustmentYear,
        nextAdjustmentYear: adjMeta.nextAdjustmentYear,
        adjustmentHistory: prev.adjustmentHistory ?? [],
        deficitSurchargeActive: deficitActive,
        obligations,
        sizeVoteHistory: prunedHistory,
      };
    }
  }

  if (!changed) return state;
  return { ...state, divisionFunds: nextFunds };
}

/**
 * Aplica a punição por inadimplência na caixinha da liga:
 * multa financeira + crise administrativa que atrasa o desenvolvimento do barracão
 * e reflete diretamente na apuração.
 */
function applyDefaultPenalty(
  school: School,
  ob: LeagueSchoolObligation,
  division: Division,
  year: number,
  monthIndex: number
): { updatedSchool: School; updatedOb: LeagueSchoolObligation; fineCollected: number } {
  const unpaid = Math.max(0, ob.amountDue - ob.amountPaid);
  const fineAmount = roundThousand(unpaid * 0.45);
  const totalCharge = fineAmount; // multa cobrada imediatamente; a cota segue em aberto até regularizar
  const severe = school.budget < unpaid * 0.35 || school.budget - fineAmount < 0;

  const crisis: SchoolFinancialCrisis = {
    year,
    fineAmount,
    unpaidQuota: unpaid,
    severity: severe ? 'severe' : 'moderate',
    barracaoDelayPct: severe ? 45 : 30,
    scorePenaltyTenths: 0, // Sem perda de pontos na apuração: impacto apenas no desenvolvimento do desfile!
    settled: false,
    reason: `Inadimplência na caixinha da liga (${ob.tierLabel} de ${formatCurrency(unpaid)} em aberto no ${division.shortName}). Impacta o barracão, sem desconto direto na apuração.`,
  };

  // Atraso imediato no barracão já construído (paralisação de fornecedores / equipe)
  const drop = severe ? 8 : 5;
  const currentInf = getSchoolInfluence(school);
  let nextInfra = school.infrastructure;
  if (nextInfra && nextInfra.socioTorcedorLevel > 0 && nextInfra.socioMembers > 0) {
    const lossRate = severe ? 0.14 : 0.09;
    const lost = Math.max(10, Math.round(nextInfra.socioMembers * lossRate));
    nextInfra = {
      ...nextInfra,
      socioMembers: Math.max(60, nextInfra.socioMembers - lost),
      lastSocioDelta: -lost,
      lastSocioReason: 'crise por multa na caixinha da liga',
    };
  }
  const updatedSchool: School = {
    ...school,
    budget: school.budget - totalCharge,
    politicalInfluence: Math.max(15, currentInf - (severe ? 7 : 5)),
    financialCrisis: crisis,
    infrastructure: nextInfra,
    preparation: {
      ...school.preparation,
      alegoriasProgress: Math.max(0, school.preparation.alegoriasProgress - drop),
      fantasiasProgress: Math.max(0, school.preparation.fantasiasProgress - drop),
    },
  };

  const updatedOb: LeagueSchoolObligation = {
    ...ob,
    fineAmount,
    status: 'defaulted',
    defaultedAtMonth: monthIndex,
  };

  // A liga recupera ao menos parte da multa (retenção de cota de subvenção)
  const fineCollected = Math.round(fineAmount * 0.7);
  return { updatedSchool, updatedOb, fineCollected };
}

/**
 * Permite que a escola do jogador (ou Modo Diretor) quite a cota da caixinha da liga.
 * Se já estiver inadimplente, regularizar a cota pendente atenua a crise e reduz o impacto na apuração.
 */
export function paySchoolCaixinha(
  rawState: GameState,
  schoolId: string
): { nextState: GameState; ok: boolean; message: string } {
  const state = ensureDivisionFundsState(rawState);
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  if (
    !state.directorMode &&
    (state.playerRole === 'carnavalesco' ||
      state.playerSchoolId !== schoolId ||
      Boolean(state.presidency?.councilOppositionMode))
  ) {
    return {
      nextState: state,
      ok: false,
      message: 'Apenas a presidência em exercício da própria escola pode movimentar a caixinha desta agremiação.',
    };
  }

  const div = state.divisions[school.divisionId];
  const fund = state.divisionFunds?.[div.id];
  const ob = fund?.obligations[school.id];
  if (!div || !fund || !ob) {
    return { nextState: state, ok: false, message: 'Obrigação da liga não encontrada.' };
  }

  if (ob.status === 'paid') {
    return { nextState: state, ok: false, message: 'A caixinha desta temporada já está quitada.' };
  }

  const remaining = Math.max(0, ob.amountDue - ob.amountPaid);
  if (school.budget <= 0) {
    return {
      nextState: state,
      ok: false,
      message: `Saldo financeiro negativo/zerado (${formatCurrency(school.budget)}): não é possível pagar a caixinha. Quitação bloqueada até recuperar o caixa (sujeito a multa).`,
    };
  }

  // Paga conforme disponibilidade de caixa (quitação total ou abatimento parcial)
  const payAmount = Math.min(remaining, Math.floor(school.budget / 1000) * 1000 || school.budget);
  if (payAmount <= 0) {
    return {
      nextState: state,
      ok: false,
      message: `Caixa insuficiente para abater a ${ob.tierLabel}.`,
    };
  }

  const isFullPayment = ob.amountPaid + payAmount >= ob.amountDue;
  const wasDefaulted = ob.status === 'defaulted';
  const updatedOb: LeagueSchoolObligation = {
    ...ob,
    amountPaid: ob.amountPaid + payAmount,
    status: isFullPayment ? 'paid' : ob.status,
    paidAtMonth: isFullPayment ? state.week : ob.paidAtMonth,
  };

  // Se estava em crise e regularizou totalmente, atenua atraso no barracão (sempre 0 penalidade na apuração)
  const nextCrisis: SchoolFinancialCrisis | null =
    isFullPayment && wasDefaulted && school.financialCrisis
      ? {
          ...school.financialCrisis,
          unpaidQuota: 0,
          barracaoDelayPct: Math.max(10, Math.round(school.financialCrisis.barracaoDelayPct * 0.35)),
          scorePenaltyTenths: 0,
          settled: true,
          reason: `Cota regularizada com atraso. Atraso no barracão reduzido (sem punição de pontos na apuração).`,
        }
      : !isFullPayment && school.financialCrisis
        ? {
            ...school.financialCrisis,
            unpaidQuota: Math.max(0, ob.amountDue - (ob.amountPaid + payAmount)),
            scorePenaltyTenths: 0,
          }
        : null;

  const updatedSchool: School = {
    ...school,
    budget: school.budget - payAmount,
    politicalInfluence: Math.min(100, getSchoolInfluence(school) + (isFullPayment ? (wasDefaulted ? 2 : 1) : 0)),
    financialCrisis: nextCrisis,
  };

  const updatedFund: DivisionFundState = {
    ...fund,
    balance: fund.balance + payAmount,
    collectedThisYear: fund.collectedThisYear + payAmount,
    obligations: {
      ...fund.obligations,
      [school.id]: updatedOb,
    },
  };

  const leagueAcronym = state.leagues[div.leagueId].acronym;
  const stillOwed = Math.max(0, ob.amountDue - updatedOb.amountPaid);
  const message = !isFullPayment
    ? `Pagamento parcial de ${formatCurrency(payAmount)} depositado na caixinha da ${leagueAcronym} (restam ${formatCurrency(stillOwed)}).`
    : wasDefaulted
      ? `Dívida da caixinha regularizada (${formatCurrency(payAmount)}). Atraso no barracão atenuado na ${leagueAcronym}!`
      : `Caixinha da ${leagueAcronym} quitada (${formatCurrency(payAmount)} · ${ob.tierLabel}). Escola em dia!`;

  const nextState = ensureDivisionFundsState({
    ...state,
    schools: {
      ...state.schools,
      [school.id]: updatedSchool,
    },
    divisionFunds: {
      ...state.divisionFunds,
      [div.id]: updatedFund,
    },
    news: [
      {
        id: `news_caix_pay_${state.year}_${school.id}_${Date.now()}`,
        year: state.year,
        city: div.city,
        type: 'regulation' as const,
        headline: wasDefaulted
          ? `${school.shortName} regulariza pendência na caixinha da ${leagueAcronym}`
          : `${school.shortName} quita cota da caixinha da ${leagueAcronym}`,
        detail: `${ob.tierLabel}: ${formatCurrency(payAmount)} depositado no fundo do ${div.shortName} (usado pela liga em contratos de TV/transmissão).`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  });

  return {
    ok: true,
    message,
    nextState,
  };
}

/**
 * Processa pagamentos mensais das escolas IA e aplica multas/crises após o vencimento (Agosto = mês 6).
 * Chamado a cada avanço de mês na preparação e também como fechamento antes da apuração.
 */
export function processMonthlyCaixinha(
  rawState: GameState,
  monthIndex: number,
  forceCloseAll = false
): { nextState: GameState; notes: string[] } {
  const state = ensureDivisionFundsState(rawState);
  const nextSchools: Record<string, School> = { ...state.schools };
  const nextFunds: Partial<Record<DivisionId, DivisionFundState>> = { ...state.divisionFunds };
  const addedNews: MarketNewsItem[] = [];
  const notes: string[] = [];

  const playerManagedId =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode
      ? state.playerSchoolId
      : null;
  const carnavalescoSchoolId =
    !state.directorMode &&
    (state.playerRole === 'carnavalesco' || Boolean(state.presidency?.councilOppositionMode))
      ? state.playerSchoolId
      : null;
  const deadlinePassed = forceCloseAll || monthIndex > CAIXINHA_DUE_MONTH;

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const div = state.divisions[divId];
    const fund = nextFunds[divId];
    if (!fund) continue;

    let balance = fund.balance;
    let collectedThisYear = fund.collectedThisYear;
    let finesCollectedThisYear = fund.finesCollectedThisYear;
    const obligations: Record<string, LeagueSchoolObligation> = { ...fund.obligations };
    let divChanged = false;
    const defaultedNames: string[] = [];

    for (const [schoolId, ob] of Object.entries(obligations)) {
      if (ob.status !== 'pending') continue;
      const school = nextSchools[schoolId];
      if (!school || school.divisionId !== divId) continue;

      const isPlayer = schoolId === playerManagedId;
      const isCarnavalescoSchool = schoolId === carnavalescoSchoolId;
      const remainingDue = Math.max(0, ob.amountDue - ob.amountPaid);

      if (isPlayer) {
        if (deadlinePassed) {
          const { updatedSchool, updatedOb, fineCollected } = applyDefaultPenalty(
            school,
            ob,
            div,
            state.year,
            monthIndex
          );
          nextSchools[schoolId] = updatedSchool;
          obligations[schoolId] = updatedOb;
          balance += fineCollected;
          finesCollectedThisYear += fineCollected;
          divChanged = true;
          defaultedNames.push(school.shortName);
          notes.push(
            `CRISE: ${school.shortName} foi multada em ${formatCurrency(updatedOb.fineAmount)} por não pagar a caixinha da liga!`
          );
        }
        continue;
      }

      // Escola gerida pela IA (inclui a escola do jogador quando atua como Carnavalesco):
      // resolve a caixinha de forma inteligente acompanhando os reajustes quinquenais (+7% / 5 anos).
      const adjMeta = getCaixinhaAdjustmentMeta(state.year);
      const isAdjustmentPressure = adjMeta.isAdjustmentYear || adjMeta.yearsUntilNext === 1;
      const canComfortablyPay = school.budget >= remainingDue * 1.15;
      const canStretchPay = school.budget >= remainingDue;
      const canPartialPay = school.budget > 0 && remainingDue > 0 && school.budget >= remainingDue * 0.22;

      if (monthIndex >= 2 && monthIndex <= CAIXINHA_DUE_MONTH && !forceCloseAll) {
        const payChance =
          (canComfortablyPay ? 0.38 + monthIndex * 0.08 : 0.15) +
          (isAdjustmentPressure ? 0.12 : 0) +
          (school.prestige >= 80 ? 0.06 : 0);
        if (canComfortablyPay && (Math.random() < payChance || (monthIndex === CAIXINHA_DUE_MONTH && isCarnavalescoSchool))) {
          nextSchools[schoolId] = { ...school, budget: school.budget - remainingDue };
          obligations[schoolId] = {
            ...ob,
            amountPaid: ob.amountDue,
            status: 'paid',
            paidAtMonth: monthIndex,
          };
          balance += remainingDue;
          collectedThisYear += remainingDue;
          divChanged = true;
          if (isCarnavalescoSchool) {
            notes.push(
              `Diretoria da ${school.shortName} quitou a caixinha da liga (${formatCurrency(remainingDue)}).`
            );
          }
        } else if (monthIndex === CAIXINHA_DUE_MONTH && canStretchPay) {
          nextSchools[schoolId] = { ...school, budget: school.budget - remainingDue };
          obligations[schoolId] = {
            ...ob,
            amountPaid: ob.amountDue,
            status: 'paid',
            paidAtMonth: monthIndex,
          };
          balance += remainingDue;
          collectedThisYear += remainingDue;
          divChanged = true;
          if (isCarnavalescoSchool) {
            notes.push(
              `Diretoria da ${school.shortName} quitou a caixinha da liga no limite do prazo (${formatCurrency(remainingDue)}).`
            );
          }
        } else if (monthIndex >= 4 && canPartialPay && Math.random() < (isAdjustmentPressure ? 0.52 : 0.36)) {
          // Abatimento parcial antecipado para acompanhar o reajuste da caixinha e reduzir risco de multa
          const partial = Math.round((school.budget * 0.58) / 1000) * 1000;
          const applied = Math.min(remainingDue, Math.max(0, partial));
          if (applied > 0) {
            const newPaid = ob.amountPaid + applied;
            const fullyPaid = newPaid >= ob.amountDue;
            nextSchools[schoolId] = { ...school, budget: school.budget - applied };
            obligations[schoolId] = {
              ...ob,
              amountPaid: fullyPaid ? ob.amountDue : newPaid,
              status: fullyPaid ? 'paid' : 'pending',
              paidAtMonth: fullyPaid ? monthIndex : ob.paidAtMonth,
            };
            balance += applied;
            collectedThisYear += applied;
            divChanged = true;
            if (isCarnavalescoSchool) {
              notes.push(
                fullyPaid
                  ? `Diretoria da ${school.shortName} quitou a caixinha da liga (${formatCurrency(applied)}).`
                  : `Diretoria da ${school.shortName} pagou parcela da caixinha (${formatCurrency(applied)} de ${formatCurrency(ob.amountDue)}).`
              );
            }
          }
        }
      } else if (deadlinePassed) {
        // Fechamento do prazo: escolas IA com caixa positivo suficiente quitam; sem saldo sofrem multa
        const lowMoneyDefaultRisk = !canStretchPay
          ? 1.0
          : !canComfortablyPay
            ? isCarnavalescoSchool
              ? 0.08
              : 0.25
            : school.prestige < 60 && ob.tierLabel === 'Cota Básica'
              ? 0.08
              : 0.02;

        if (school.budget > 0 && canStretchPay && Math.random() >= lowMoneyDefaultRisk) {
          nextSchools[schoolId] = { ...school, budget: school.budget - remainingDue };
          obligations[schoolId] = {
            ...ob,
            amountPaid: ob.amountDue,
            status: 'paid',
            paidAtMonth: monthIndex,
          };
          balance += remainingDue;
          collectedThisYear += remainingDue;
          divChanged = true;
          if (isCarnavalescoSchool) {
            notes.push(
              `Diretoria da ${school.shortName} quitou a caixinha da liga (${formatCurrency(remainingDue)}).`
            );
          }
        } else {
          // Se houver algum saldo positivo, abate antes de aplicar a multa do saldo devedor
          let workingSchool = school;
          let workingOb = ob;
          if (workingSchool.budget > 0 && remainingDue > 0) {
            const abate = Math.min(remainingDue, Math.floor(workingSchool.budget * 0.6));
            if (abate > 0) {
              workingSchool = { ...workingSchool, budget: workingSchool.budget - abate };
              workingOb = { ...workingOb, amountPaid: workingOb.amountPaid + abate };
              balance += abate;
              collectedThisYear += abate;
            }
          }
          const { updatedSchool, updatedOb, fineCollected } = applyDefaultPenalty(
            workingSchool,
            workingOb,
            div,
            state.year,
            monthIndex
          );
          nextSchools[schoolId] = updatedSchool;
          obligations[schoolId] = updatedOb;
          balance += fineCollected;
          finesCollectedThisYear += fineCollected;
          divChanged = true;
          defaultedNames.push(school.shortName);
          if (isCarnavalescoSchool) {
            notes.push(
              `Diretoria da ${school.shortName} não teve caixa para a caixinha e sofreu multa de ${formatCurrency(updatedOb.fineAmount)}.`
            );
          }
        }
      }
    }

    if (divChanged) {
      nextFunds[divId] = {
        ...fund,
        balance,
        collectedThisYear,
        finesCollectedThisYear,
        obligations,
      };
    }

    if (defaultedNames.length > 0 && (div.tier <= 2 || defaultedNames.some((n) => n === nextSchools[playerManagedId ?? '']?.shortName))) {
      const leagueAcronym = state.leagues[div.leagueId].acronym;
      addedNews.push({
        id: `news_caix_def_${state.year}_${divId}_${monthIndex}`,
        year: state.year,
        city: div.city,
        type: 'regulation',
        headline: `${leagueAcronym} multa ${defaultedNames.length === 1 ? defaultedNames[0] : `${defaultedNames.length} escolas`} por atraso na caixinha`,
        detail: `${defaultedNames.join(', ')} não cumpriu a obrigação do ${div.shortName}, sofreu multa e enfrenta crise que atrasa o barracão.`,
      });
    }
  }

  return {
    nextState: {
      ...state,
      schools: nextSchools,
      divisionFunds: nextFunds,
      news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
    },
    notes,
  };
}

/**
 * Sincroniza o número efetivo de rebaixadas de uma divisão com base no `targetSchoolCount`
 * decidido pela liga. Se houver excesso de agremiações (ex.: após uma virada de mesa ou
 * redução do grupo votada em plenária), aumenta automaticamente `relegationCount` para
 * compensar e devolver o grupo ao tamanho oficial no carnaval seguinte.
 */
/**
 * Calcula a linha exata de corte do rebaixamento compensatório.
 * Regra oficial:
 * - Se o regulamento prevê `targetSchoolCount = 12` e `baseRelegationCount = 1`,
 *   a zona de rebaixamento original começa no **12º lugar** (preservando o **11º lugar** e acima).
 * - Se viradas de mesa elevarem o grupo para 13, 14 ou 15 escolas, o rebaixamento compensatório
 *   rebaixará TODAS as escolas a partir do **12º lugar para baixo** (12º, 13º, 14º...),
 *   preservando integralmente a penúltima colocação acima da zona original (11º lugar).
 */
export function getLowerDivisionId(division: Division): DivisionId | null {
  const order = getDivisionOrderForCity(division.city);
  const idx = order.indexOf(division.id);
  if (idx < 0 || idx >= order.length - 1) return null;
  return order[idx + 1];
}

export function computeCompensatoryRelegationSpec(
  division: Division,
  currentSchoolCount: number,
  incomingPromotions?: number
): {
  baseRel: number;
  excess: number;
  effectiveRel: number;
  added: number;
  cutoffRank: number;
  preservedPenultimateRank: number;
} {
  const reg = division.regulation;
  if (isBottomTierDivision(division)) {
    return {
      baseRel: 0,
      excess: 0,
      effectiveRel: 0,
      added: 0,
      cutoffRank: currentSchoolCount + 1,
      preservedPenultimateRank: currentSchoolCount,
    };
  }

  // Ancora o teto oficial do regulamento (targetSchoolCount) ANTES de calcular baseRel,
  // impedindo que um inchaço temporário pós-virada (ex.: 12 -> 13) contamine o descenso base!
  const fallbackBaseRel = Math.max(
    1,
    INITIAL_DIVISIONS[division.id]?.regulation.relegationCount ?? 1
  );
  const storedBaseRel =
    typeof reg.baseRelegationCount === 'number' && reg.baseRelegationCount > 0
      ? reg.baseRelegationCount
      : typeof reg.previousRelegationCount === 'number' && reg.previousRelegationCount > 0
        ? reg.previousRelegationCount
        : reg.relegationCount > 0 && (reg.compensatoryRelegationAdded ?? 0) > 0
          ? Math.max(1, reg.relegationCount - (reg.compensatoryRelegationAdded ?? 0))
          : reg.relegationCount > 0
            ? reg.relegationCount
            : fallbackBaseRel;

  const rawTarget = Math.max(
    4,
    reg.targetSchoolCount || INITIAL_DIVISIONS[division.id]?.regulation.targetSchoolCount || currentSchoolCount
  );

  // Regra oficial ancorada ao TETO do regulamento (`rawTarget`):
  // Em grupos cujo teto oficial é <= 12 escolas, o descenso regular é SEMPRE 1 (1 cai, 1 sobe).
  // Mesmo quando uma virada de mesa incha temporariamente o grupo para 13 ou 14 escolas,
  // `baseRel` permanece 1 e o excedente entra EXCLUSIVAMENTE como rebaixamento compensatório!
  const baseRel =
    rawTarget <= 12
      ? 1
      : Math.max(1, Math.min(storedBaseRel, Math.max(1, rawTarget - 2)));

  // Expansão aprovada na temporada: rebaixamento cancelado automaticamente
  if (reg.expansionRelegationCancelled) {
    return {
      baseRel,
      excess: 0,
      effectiveRel: 0,
      added: 0,
      cutoffRank: currentSchoolCount + 1,
      preservedPenultimateRank: currentSchoolCount,
    };
  }

  const target = Math.max(baseRel + 2, rawTarget);

  // Última colocação prevista originalmente que abre a zona de descenso (ex.: 12 - 1 + 1 = 12º)
  const originalCutoffRank = Math.max(3, target - baseRel + 1);
  // Penúltima posição imediatamente acima da zona original — SEMPRE preservada (ex.: 11º num grupo de 12/1)
  const preservedPenultimateRank = Math.max(2, originalCutoffRank - 1);

  if (currentSchoolCount <= target) {
    const safeRel = Math.min(Math.max(1, currentSchoolCount - 2), baseRel);
    const cutoff = Math.max(3, currentSchoolCount - safeRel + 1);
    return {
      baseRel,
      excess: 0,
      effectiveRel: safeRel,
      added: 0,
      cutoffRank: cutoff,
      preservedPenultimateRank: Math.max(2, cutoff - 1),
    };
  }

  // Em divisões com 12 ou menos participantes sem redução explícita de grupo, nunca rebaixa mais de 1
  if (currentSchoolCount <= 12 && reg.compensatoryReason !== 'group_reduction') {
    const safeRel = Math.min(Math.max(1, currentSchoolCount - 2), 1);
    const cutoff = Math.max(3, currentSchoolCount - safeRel + 1);
    return {
      baseRel: 1,
      excess: 0,
      effectiveRel: safeRel,
      added: 0,
      cutoffRank: cutoff,
      preservedPenultimateRank: Math.max(2, cutoff - 1),
    };
  }

  // Com excesso (virada de mesa ou redução de grupo aprovada):
  // rebaixa TODAS as agremiações a partir do corte original (`originalCutoffRank` até `currentSchoolCount`),
  // preservando SEMPRE `preservedPenultimateRank` (ex.: 12/1 inchado para 13 -> caem 12ª e 13ª, preserva 11ª;
  // inchado para 14 -> caem 12ª, 13ª e 14ª, preserva 11ª; 14/2 inchado para 16 -> caem 13ª..16ª, preserva 12ª!).
  const excess = currentSchoolCount - target;
  // Acessos vindos do grupo inferior durante readequação nunca podem violar o teto de baseRel
  const expectedIncoming =
    typeof incomingPromotions === 'number'
      ? Math.max(0, Math.min(incomingPromotions, baseRel))
      : baseRel;
  // Limite máximo de quedas que preserva inviolavelmente `preservedPenultimateRank` (ex.: 13 - 11 = 2)
  const maxPreservingPenultimate = Math.max(1, currentSchoolCount - preservedPenultimateRank);
  // Quantidade exata para devolver o grupo ao `target` recebendo `expectedIncoming` acessos
  const exactTargetReturnRel = Math.max(1, excess + expectedIncoming);
  const effectiveRel = Math.min(
    Math.max(1, currentSchoolCount - 2),
    maxPreservingPenultimate,
    exactTargetReturnRel
  );
  const added = Math.max(0, effectiveRel - baseRel);
  const cutoffRank = Math.max(originalCutoffRank, currentSchoolCount - effectiveRel + 1);
  return {
    baseRel,
    excess,
    effectiveRel,
    added,
    cutoffRank,
    preservedPenultimateRank: Math.max(preservedPenultimateRank, cutoffRank - 1),
  };
}

export function syncCompensatoryRelegationForDivision(
  division: Division,
  currentSchoolCount: number,
  nextYear: number,
  incomingPromotions?: number,
  reason?: 'virada_de_mesa' | 'group_reduction' | 'excess_schools'
): { division: Division; news?: MarketNewsItem } {
  const reg = division.regulation;
  if (isBottomTierDivision(division)) {
    return {
      division: {
        ...division,
        regulation: {
          ...reg,
          baseRelegationCount: 0,
          relegationCount: 0,
          compensatoryRelegationAdded: 0,
          compensatoryReason: undefined,
          viradaDeMesaSourceYear: undefined,
          expansionRelegationCancelled: false,
          relegationCutoffRank: undefined,
          preservedPenultimateRank: undefined,
        },
      },
    };
  }

  const spec = computeCompensatoryRelegationSpec(division, currentSchoolCount, incomingPromotions);

  if (reg.viradaDeMesaActive || reg.expansionRelegationCancelled) {
    return {
      division: {
        ...division,
        regulation: {
          ...reg,
          baseRelegationCount: spec.baseRel,
          relegationCount: 0,
          compensatoryRelegationAdded: 0,
          compensatoryReason: undefined,
          relegationCutoffRank: reg.expansionRelegationCancelled ? undefined : spec.cutoffRank,
          preservedPenultimateRank: reg.expansionRelegationCancelled
            ? undefined
            : spec.preservedPenultimateRank,
        },
      },
    };
  }

  const resolvedReason =
    spec.added > 0
      ? (reason ?? reg.compensatoryReason ?? (reg.viradaDeMesaSourceYear ? 'virada_de_mesa' : 'excess_schools'))
      : undefined;

  const updated: Division = {
    ...division,
    regulation: {
      ...reg,
      baseRelegationCount: spec.baseRel,
      relegationCount: spec.effectiveRel,
      compensatoryRelegationAdded: spec.added,
      compensatoryReason: resolvedReason,
      viradaDeMesaSourceYear: spec.added > 0 ? reg.viradaDeMesaSourceYear : undefined,
      relegationCutoffRank: spec.cutoffRank,
      preservedPenultimateRank: spec.preservedPenultimateRank,
    },
  };

  if (spec.added > 0) {
    const isFromVirada = resolvedReason === 'virada_de_mesa';
    const cutRange =
      spec.cutoffRank < currentSchoolCount
        ? `do ${spec.cutoffRank}º ao ${currentSchoolCount}º`
        : `${spec.cutoffRank}º lugar`;
    return {
      division: updated,
      news: {
        id: `news_comp_rel_${nextYear}_${division.id}`,
        year: nextYear,
        city: division.city,
        type: 'regulation',
        headline: isFromVirada
          ? `Readequação pós-virada no ${division.shortName}: caem ${spec.effectiveRel} escolas (${cutRange})`
          : `Rebaixamento compensatório no ${division.shortName}: caem ${cutRange} (${spec.effectiveRel} escolas)`,
        detail: isFromVirada
          ? `Inchado para ${currentSchoolCount} escolas (limite: ${reg.targetSchoolCount}), o ${division.shortName} rebaixará automaticamente ${spec.effectiveRel} agremiações (${cutRange}) em ${nextYear} para retornar ao padrão de ${reg.targetSchoolCount} escolas.`
          : `O grupo tem ${currentSchoolCount} escolas (limite oficial: ${reg.targetSchoolCount}). Para readequar o regulamento, serão rebaixadas todas as escolas ${cutRange} (+${spec.added} compensatória${spec.added > 1 ? 's' : ''}) em ${nextYear}.`,
      },
    };
  }

  return { division: updated };
}

/**
 * Sincroniza o rebaixamento compensatório e a zona de corte de TODAS as divisões
 * considerando o total real de escolas no grupo e o número de acessos do grupo inferior.
 * Garante consistência antes da apuração, ao carregar saves ou após mudanças de regulamento.
 */
export function syncAllDivisionsCompensatoryRelegation(
  state: GameState,
  options?: { emitNews?: boolean; year?: number }
): GameState {
  const year = options?.year ?? state.year;
  const nextDivisions: Record<DivisionId, Division> = { ...state.divisions };
  const addedNews: MarketNewsItem[] = [];
  let changed = false;

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const div = state.divisions[divId];
    const currentCount = Object.values(state.schools).filter((s) => s.divisionId === divId).length;
    const isTop = div.tier === 1;
    // Regra oficial: em divisões com 12 ou menos participantes, o acesso regular é SEMPRE 1 (ou 0 na elite)
    const enforcedPromotion =
      isTop
        ? 0
        : currentCount <= 12
          ? 1
          : Math.max(1, div.regulation.promotionCount);
    const normalizedDiv: Division =
      enforcedPromotion !== div.regulation.promotionCount
        ? {
            ...div,
            regulation: {
              ...div.regulation,
              promotionCount: enforcedPromotion,
            },
          }
        : div;
    const lowerDivId = getLowerDivisionId(normalizedDiv);
    const lowerCount = lowerDivId
      ? Object.values(state.schools).filter((s) => s.divisionId === lowerDivId).length
      : 0;
    const incomingPromotions = lowerDivId
      ? lowerCount <= 12
        ? 1
        : state.divisions[lowerDivId]?.regulation.promotionCount
      : undefined;
    const synced = syncCompensatoryRelegationForDivision(
      normalizedDiv,
      currentCount,
      year,
      incomingPromotions
    );
    const prevReg = div.regulation;
    const nextReg = synced.division.regulation;
    if (
      prevReg.promotionCount !== nextReg.promotionCount ||
      prevReg.relegationCount !== nextReg.relegationCount ||
      prevReg.baseRelegationCount !== nextReg.baseRelegationCount ||
      prevReg.compensatoryRelegationAdded !== nextReg.compensatoryRelegationAdded ||
      prevReg.relegationCutoffRank !== nextReg.relegationCutoffRank ||
      prevReg.preservedPenultimateRank !== nextReg.preservedPenultimateRank ||
      prevReg.compensatoryReason !== nextReg.compensatoryReason
    ) {
      changed = true;
    }
    nextDivisions[divId] = synced.division;
    if (options?.emitNews && synced.news) {
      addedNews.push(synced.news);
    }
  }

  if (!changed && addedNews.length === 0) return state;

  return {
    ...state,
    divisions: nextDivisions,
    news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
  };
}

/**
 * Aplica imediatamente os efeitos oficiais inter-divisões quando uma liga aprova
 * aumento (expansão) ou redução no número de agremiações (`targetSchoolCount`):
 *
 * - **Expansão (`newTarget > currentCount`)**:
 *   1. Cancela automaticamente o rebaixamento na divisão (`expansionRelegationCancelled = true`, `relegationCount = 0`).
 *   2. Ajusta o acesso do grupo imediatamente inferior para subir a quantidade EXATA de agremiações
 *      necessária para completar as novas vagas (`exactPromotions = newTarget - currentCount`),
 *      respeitando rigorosamente a ordem de classificação do grupo inferior.
 *
 * - **Redução (`newTarget < currentCount`)**:
 *   1. Remove eventual cancelamento de rebaixamento/override de expansão.
 *   2. Ajusta o rebaixamento para descer a quantidade exata necessária (considerando quem sobe do grupo inferior),
 *      garantindo que o grupo inferior receba automaticamente todas as agremiações rebaixadas.
 *
 * Se a apuração da temporada já tiver sido concluída (`phase === 'offseason'`), reclassifica imediatamente
 * as tabelas de resultados (`currentResults`) das divisões afetadas.
 */
export function applyGroupSizeDecisionToDivisions(
  state: GameState,
  divisionId: DivisionId,
  newTarget: number,
  options?: { reasonLabel?: string }
): {
  nextState: GameState;
  effectNote: string;
  addedNews: MarketNewsItem[];
} {
  const div = state.divisions[divisionId];
  if (!div) return { nextState: state, effectNote: '', addedNews: [] };

  const currentCount = Object.values(state.schools).filter((s) => s.divisionId === divisionId).length;
  const lowerDivId = getLowerDivisionId(div);
  const lowerDiv = lowerDivId ? state.divisions[lowerDivId] : null;
  const lowerSchoolsCount = lowerDivId
    ? Object.values(state.schools).filter((s) => s.divisionId === lowerDivId).length
    : 0;
  const league = state.leagues[div.leagueId];
  const leagueAcronym = league?.acronym ?? div.shortName;

  const baseRel = isBottomTierDivision(div)
    ? 0
    : Math.max(
        1,
        div.regulation.baseRelegationCount ??
          div.regulation.previousRelegationCount ??
          (div.regulation.relegationCount > 0
            ? div.regulation.relegationCount
            : INITIAL_DIVISIONS[divisionId].regulation.relegationCount)
      );

  const nextDivisions: Record<DivisionId, Division> = { ...state.divisions };
  const nextCurrentResults = { ...state.currentResults };
  const addedNews: MarketNewsItem[] = [];
  let effectNote = '';

  if (newTarget > currentCount && lowerDiv && lowerDivId) {
    // EXPANSÃO: cancela rebaixamento automaticamente e sobe do grupo inferior respeitando o limite
    // (grupos inferiores com ≤ 12 escolas promovem apenas 1 por temporada; grupos com 13+ podem preencher até as novas vagas)
    const vacancies = newTarget - currentCount;
    const lowerMaxPromo = lowerSchoolsCount <= 12 ? 1 : Math.max(1, lowerSchoolsCount - 2);
    const exactPromotions = Math.max(1, Math.min(vacancies, lowerMaxPromo));

    const updatedUpperDiv: Division = {
      ...div,
      regulation: {
        ...div.regulation,
        targetSchoolCount: newTarget,
        baseRelegationCount: baseRel,
        expansionRelegationCancelled: true,
        relegationCount: 0,
        compensatoryRelegationAdded: 0,
        relegationCutoffRank: undefined,
        preservedPenultimateRank: undefined,
        lastSizeReviewYear: state.year,
      },
    };

    const originalLowerPromo =
      lowerDiv.regulation.previousPromotionCount ?? lowerDiv.regulation.promotionCount;
    const updatedLowerDiv: Division = {
      ...lowerDiv,
      regulation: {
        ...lowerDiv.regulation,
        previousPromotionCount: originalLowerPromo,
        promotionCount: exactPromotions,
        expansionPromotionOverride: exactPromotions,
      },
    };

    nextDivisions[divisionId] = updatedUpperDiv;
    nextDivisions[lowerDivId] = updatedLowerDiv;

    // Se já houve apuração na temporada atual, reclassifica imediatamente as duas tabelas!
    if (state.phase === 'offseason') {
      const upperRes = nextCurrentResults[divisionId];
      if (upperRes && upperRes.length > 0) {
        nextCurrentResults[divisionId] = rankDivisionResults(
          upperRes,
          updatedUpperDiv.regulation,
          updatedUpperDiv.city,
          updatedUpperDiv.tier === 1,
          getAltaCupulaProtectedSchoolIds(state, divisionId)
        );
      }
      const lowerRes = nextCurrentResults[lowerDivId];
      if (lowerRes && lowerRes.length > 0) {
        nextCurrentResults[lowerDivId] = rankDivisionResults(
          lowerRes,
          updatedLowerDiv.regulation,
          updatedLowerDiv.city,
          updatedLowerDiv.tier === 1,
          getAltaCupulaProtectedSchoolIds(state, lowerDivId)
        );
      }
    }

    effectNote = `Rebaixamento automaticamente CANCELADO no ${div.shortName}; subirão exatamente ${exactPromotions} ${exactPromotions === 1 ? 'escola' : 'escolas'} do ${lowerDiv.shortName} (em ordem de classificação) para completar ${newTarget} vagas.`;
    addedNews.push({
      id: `news_exp_auto_${state.year}_${divisionId}_${Date.now()}`,
      year: state.year,
      city: div.city,
      type: 'regulation',
      headline: `Expansão no ${div.shortName} cancela rebaixamento e abre ${exactPromotions} ${exactPromotions === 1 ? 'vaga' : 'vagas'} no ${lowerDiv.shortName}!`,
      detail: `${options?.reasonLabel ? `${options.reasonLabel}: ` : ''}${leagueAcronym} ampliou o grupo de ${currentCount} para ${newTarget} agremiações. Ninguém cai neste Carnaval e as ${exactPromotions} melhores colocadas do ${lowerDiv.shortName} sobem automaticamente pela classificação oficial.`,
    });
  } else if (newTarget < currentCount && lowerDiv && lowerDivId) {
    // REDUÇÃO: restaura eventual override no grupo inferior e calcula descenso exato recebido automaticamente pelo grupo inferior
    let restoredLowerDiv = lowerDiv;
    if (lowerDiv.regulation.expansionPromotionOverride !== undefined) {
      const restoredPromo =
        lowerDiv.regulation.previousPromotionCount ??
        INITIAL_DIVISIONS[lowerDivId].regulation.promotionCount;
      restoredLowerDiv = {
        ...lowerDiv,
        regulation: {
          ...lowerDiv.regulation,
          promotionCount: restoredPromo,
          previousPromotionCount: undefined,
          expansionPromotionOverride: undefined,
        },
      };
      nextDivisions[lowerDivId] = restoredLowerDiv;
    }

    const incomingPromotions = restoredLowerDiv.regulation.promotionCount;
    const draftUpper: Division = {
      ...div,
      regulation: {
        ...div.regulation,
        targetSchoolCount: newTarget,
        baseRelegationCount: baseRel,
        expansionRelegationCancelled: false,
        compensatoryReason: 'group_reduction',
        lastSizeReviewYear: state.year,
      },
    };
    const spec = computeCompensatoryRelegationSpec(draftUpper, currentCount, incomingPromotions);
    const effectiveRel = draftUpper.regulation.viradaDeMesaActive ? 0 : spec.effectiveRel;

    const updatedUpperDiv: Division = {
      ...draftUpper,
      regulation: {
        ...draftUpper.regulation,
        relegationCount: effectiveRel,
        compensatoryRelegationAdded: draftUpper.regulation.viradaDeMesaActive ? 0 : spec.added,
        compensatoryReason: draftUpper.regulation.viradaDeMesaActive ? undefined : 'group_reduction',
        relegationCutoffRank: spec.cutoffRank,
        preservedPenultimateRank: spec.preservedPenultimateRank,
      },
    };
    nextDivisions[divisionId] = updatedUpperDiv;

    if (state.phase === 'offseason') {
      const upperRes = nextCurrentResults[divisionId];
      if (upperRes && upperRes.length > 0) {
        nextCurrentResults[divisionId] = rankDivisionResults(
          upperRes,
          updatedUpperDiv.regulation,
          updatedUpperDiv.city,
          updatedUpperDiv.tier === 1,
          getAltaCupulaProtectedSchoolIds(state, divisionId)
        );
      }
      const lowerRes = nextCurrentResults[lowerDivId];
      if (lowerRes && lowerRes.length > 0) {
        nextCurrentResults[lowerDivId] = rankDivisionResults(
          lowerRes,
          restoredLowerDiv.regulation,
          restoredLowerDiv.city,
          restoredLowerDiv.tier === 1,
          getAltaCupulaProtectedSchoolIds(state, lowerDivId)
        );
      }
    }

    effectNote = `Redução de ${currentCount} → ${newTarget} escolas: cairão ${effectiveRel} agremiações (do ${spec.cutoffRank}º ao ${currentCount}º), que serão recebidas automaticamente pelo ${restoredLowerDiv.shortName}.`;
    addedNews.push({
      id: `news_red_auto_${state.year}_${divisionId}_${Date.now()}`,
      year: state.year,
      city: div.city,
      type: 'regulation',
      headline: `Redução no ${div.shortName} rebaixa ${effectiveRel} escolas — ${restoredLowerDiv.shortName} recebe o descenso`,
      detail: `${options?.reasonLabel ? `${options.reasonLabel}: ` : ''}${leagueAcronym} enxugou o grupo para ${newTarget} vagas. Considerando ${incomingPromotions} acesso(s), cairão do ${spec.cutoffRank}º ao ${currentCount}º lugar (${effectiveRel} escolas), incorporadas automaticamente ao ${restoredLowerDiv.shortName}.`,
    });
  } else {
    // Igual ao tamanho atual (ou divisão de base sem grupo inferior): limpa cancelamento/override se existiam
    let updatedUpperDiv: Division = {
      ...div,
      regulation: {
        ...div.regulation,
        targetSchoolCount: newTarget,
        baseRelegationCount: baseRel,
        expansionRelegationCancelled: false,
        lastSizeReviewYear: state.year,
      },
    };
    const incomingPromos = lowerDiv
      ? lowerDiv.regulation.previousPromotionCount ?? lowerDiv.regulation.promotionCount
      : 0;
    if (lowerDiv && lowerDivId && lowerDiv.regulation.expansionPromotionOverride !== undefined) {
      nextDivisions[lowerDivId] = {
        ...lowerDiv,
        regulation: {
          ...lowerDiv.regulation,
          promotionCount: incomingPromos,
          previousPromotionCount: undefined,
          expansionPromotionOverride: undefined,
        },
      };
    }
    const synced = syncCompensatoryRelegationForDivision(
      updatedUpperDiv,
      currentCount,
      state.year,
      incomingPromos
    );
    updatedUpperDiv = synced.division;
    nextDivisions[divisionId] = updatedUpperDiv;

    if (state.phase === 'offseason') {
      const upperRes = nextCurrentResults[divisionId];
      if (upperRes && upperRes.length > 0) {
        nextCurrentResults[divisionId] = rankDivisionResults(
          upperRes,
          updatedUpperDiv.regulation,
          updatedUpperDiv.city,
          updatedUpperDiv.tier === 1,
          getAltaCupulaProtectedSchoolIds(state, divisionId)
        );
      }
      if (lowerDivId && nextCurrentResults[lowerDivId]?.length) {
        nextCurrentResults[lowerDivId] = rankDivisionResults(
          nextCurrentResults[lowerDivId]!,
          nextDivisions[lowerDivId].regulation,
          nextDivisions[lowerDivId].city,
          nextDivisions[lowerDivId].tier === 1,
          getAltaCupulaProtectedSchoolIds(state, lowerDivId)
        );
      }
    }
  }

  return {
    nextState: {
      ...state,
      divisions: nextDivisions,
      currentResults: nextCurrentResults,
    },
    effectNote,
    addedNews,
  };
}

/**
 * Liquida os custos anuais da caixinha na virada de temporada (subvenção/estrutura por escola
 * que desfilou) e retorna o novo saldo inicial da temporada seguinte.
 */
export function rolloverDivisionFundsForNextSeason(
  prevFunds: Partial<Record<DivisionId, DivisionFundState>> | undefined,
  divisions: Record<DivisionId, Division>,
  schools: Record<string, School>,
  nextYear: number
): Partial<Record<DivisionId, DivisionFundState>> {
  const nextFunds: Partial<Record<DivisionId, DivisionFundState>> = {};
  const nextMeta = getCaixinhaAdjustmentMeta(nextYear);

  for (const divId of Object.keys(divisions) as DivisionId[]) {
    const div = divisions[divId];
    const groupSchools = Object.values(schools).filter((s) => s.divisionId === divId);
    const prevCostPerSchool = computeAnnualCostPerSchool(div, nextMeta.previousMultiplier);
    const costPerSchool = computeAnnualCostPerSchool(div, nextMeta.multiplier);
    const healthyTarget = computeHealthyFundTarget(div, nextMeta.multiplier);
    const prev = prevFunds?.[divId];

    // Gasto anual da liga proporcional ao número de escolas no grupo (já corrigido pelo reajuste quinquenal)
    const operationalSpend = roundThousand(costPerSchool * Math.max(1, groupSchools.length) * 0.94);
    const prevBalance = prev ? prev.balance : healthyTarget;
    const minFloor = roundThousand(healthyTarget * 0.25);
    const maxCap = roundThousand(healthyTarget * 2.1);
    const newBalance = Math.max(minFloor, Math.min(maxCap, prevBalance - operationalSpend));

    const prevHistory = prev?.adjustmentHistory ?? [];
    let adjustmentHistory = prevHistory;
    if (nextMeta.isAdjustmentYear && !prevHistory.some((h) => h.year === nextYear)) {
      const rec: CaixinhaAdjustmentRecord = {
        year: nextYear,
        cycle: nextMeta.cycle,
        ratePct: nextMeta.ratePct,
        multiplier: nextMeta.multiplier,
        avgQuotaBefore: prevCostPerSchool,
        avgQuotaAfter: costPerSchool,
        note: `Reajuste quinquenal #${nextMeta.cycle} (+${nextMeta.ratePct}%): custo por escola sobe de ${formatCurrency(prevCostPerSchool)} para ${formatCurrency(costPerSchool)} (fator ${nextMeta.multiplier.toFixed(2)}×).`,
      };
      adjustmentHistory = [rec, ...prevHistory].slice(0, 10);
    }

    nextFunds[divId] = {
      divisionId: divId,
      year: nextYear,
      balance: newBalance,
      healthyTarget,
      annualCostPerSchool: costPerSchool,
      collectedThisYear: 0,
      finesCollectedThisYear: 0,
      adjustmentCycle: nextMeta.cycle,
      adjustmentMultiplier: nextMeta.multiplier,
      lastAdjustmentYear: nextMeta.isAdjustmentYear
        ? nextYear
        : (prev?.lastAdjustmentYear ?? nextMeta.lastAdjustmentYear),
      nextAdjustmentYear: nextMeta.nextAdjustmentYear,
      adjustmentHistory,
      obligations: buildObligationsForDivision(
        div,
        groupSchools,
        nextYear,
        undefined,
        nextMeta.multiplier
      ),
      lastSizeVote: prev?.lastSizeVote,
      sizeVoteHistory: (prev?.sizeVoteHistory ?? []).filter((v) => v.year >= nextYear - 2),
    };
  }

  return nextFunds;
}

/**
 * Gera comunicados oficiais das ligas quando ocorre o reajuste quinquenal de +7% da caixinha
 * (a cada 5 temporadas: 2032, 2037, 2042...) ou o aviso prévio de 1 temporada antes.
 */
export function buildCaixinhaAdjustmentNews(
  divisions: Record<DivisionId, Division>,
  leagues: Record<LeagueId, League>,
  funds: Partial<Record<DivisionId, DivisionFundState>>,
  nextYear: number
): MarketNewsItem[] {
  const meta = getCaixinhaAdjustmentMeta(nextYear);
  const news: MarketNewsItem[] = [];

  if (meta.isAdjustmentYear) {
    for (const city of ['RJ', 'SP'] as const) {
      const topDiv = Object.values(divisions).find((d) => d.city === city && d.tier === 1);
      if (!topDiv) continue;
      const topLeague = leagues[topDiv.leagueId];
      const fund = funds[topDiv.id];
      const costTxt = fund ? formatCurrency(fund.annualCostPerSchool) : '';
      news.push({
        id: `news_caixinha_adj_${nextYear}_${city}`,
        year: nextYear,
        city,
        type: 'regulation',
        headline: `Reajuste quinquenal: caixinha das ligas (${city}) sobe +${meta.ratePct}% em ${nextYear}!`,
        detail: `Entra em vigor o ${meta.cycle}º reajuste automático de 5 anos (fator acumulado ${meta.multiplier.toFixed(2)}×). Na ${topLeague?.acronym ?? city}, o custo anual por agremiação passa para ${costTxt} e todas as escolas terão que acompanhar as novas cotas. Próximo reajuste em ${meta.nextAdjustmentYear}.`,
      });
    }
  } else if (meta.yearsUntilNext === 1) {
    for (const city of ['RJ', 'SP'] as const) {
      news.push({
        id: `news_caixinha_warn_${nextYear}_${city}`,
        year: nextYear,
        city,
        type: 'regulation',
        headline: `Ligas (${city}) anunciam reajuste de +${meta.ratePct}% na caixinha para ${meta.nextAdjustmentYear}`,
        detail: `Seguindo o ciclo oficial de 5 temporadas, as cotas da caixinha e a meta das ligas serão reajustadas em +${meta.ratePct}% no próximo Carnaval. Agremiações já ajustam o caixa.`,
      });
    }
  }

  return news;
}

/**
 * Conduz a votação da liga e dos presidentes das escolas do grupo (IA + jogador)
 * para decidir se alteram a quantidade oficial de agremiações (`targetSchoolCount`)
 * de acordo com o orçamento da liga (caixinha).
 */
export function runGroupSizeReviewPlenary(
  rawState: GameState,
  divisionId: DivisionId,
  playerVote?: 'expand' | 'keep' | 'shrink',
  options?: { aiAuto?: boolean }
): { nextState: GameState; record: DivisionSizeVoteRecord | null } {
  const state = ensureDivisionFundsState(rawState);
  const div = state.divisions[divisionId];
  const fund = state.divisionFunds?.[divisionId];
  if (!div || !fund) return { nextState: state, record: null };

  // Jurisdição estrita: jogador só pode acionar/votar vagas no SEU próprio grupo
  if (!options?.aiAuto && !canPlayerActInDivision(state, divisionId)) {
    return { nextState: state, record: null };
  }

  const groupSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  if (groupSchools.length === 0) return { nextState: state, record: null };

  const bounds = getDivisionSizeBounds(divisionId);
  const currentTarget = div.regulation.targetSchoolCount;
  const fundRatio = fund.balance / Math.max(1, fund.healthyTarget);
  const canExpand = currentTarget < bounds.max;
  const canShrink = currentTarget > bounds.min && !isBottomTierDivision(div);

  const playerManagedId =
    !options?.aiAuto &&
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode &&
    canPlayerActInDivision(state, divisionId)
      ? state.playerSchoolId
      : null;

  // Avalia pressão de sobrevivência das escolas IA contra blindagens do Mod Alta Cúpula
  const survivalPressure = evaluateAltaCupulaSurvivalPressure(state, divisionId, bounds.max);
  const protectedIdSet = new Set(survivalPressure.protectedIds);

  const ballots: DivisionSizeVoteBallot[] = [];
  let votesExpand = 0;
  let votesKeep = 0;
  let votesShrink = 0;

  for (const s of groupSchools) {
    let vote: 'expand' | 'keep' | 'shrink';
    let reason: string;

    if (s.id === playerManagedId && playerVote) {
      vote =
        playerVote === 'expand' && !canExpand
          ? 'keep'
          : playerVote === 'shrink' && !canShrink
            ? 'keep'
            : playerVote;
      reason = 'Voto oficial registrado pela sua presidência na plenária.';
    } else {
      const ob = fund.obligations[s.id];
      const isRich = ob?.tierLabel === 'Cota Alta';
      const isThreatened = s.lastRank >= Math.max(1, groupSchools.length - 3);
      const inCrisis = Boolean(s.financialCrisis && !s.financialCrisis.settled);
      const isUnprotectedUnderCupula =
        survivalPressure.mobilized && !protectedIdSet.has(s.id);
      const isProtectedUnderCupula =
        survivalPressure.mobilized && protectedIdSet.has(s.id);

      let expandWeight = 0.14;
      let shrinkWeight = 0.14;
      let keepWeight = 0.72;

      if (fundRatio >= 1.24) {
        expandWeight += 0.48;
        keepWeight -= 0.34;
        shrinkWeight -= 0.1;
      } else if (fundRatio <= 0.76) {
        shrinkWeight += 0.48;
        keepWeight -= 0.34;
        expandWeight -= 0.1;
      }

      if (isRich && fundRatio < 0.95) shrinkWeight += 0.18;
      if (isThreatened && canExpand) expandWeight += 0.22;
      if (inCrisis && canShrink) shrinkWeight -= 0.12; // em crise teme cair se o grupo enxugar

      // BLOCO DE SOBREVIVÊNCIA (Mod Alta Cúpula):
      // Escolas desprotegidas percebem a compressão matemática do risco de descenso e fecham bloco
      // coeso para expandir o grupo na plenária (podendo aprovar por maioria mesmo contra o jogador!)
      if (isUnprotectedUnderCupula && canExpand) {
        const urgencyBoost = 2.4 + (survivalPressure.pressureScore / 28) + (isThreatened ? 1.2 : 0.4);
        expandWeight += urgencyBoost;
        keepWeight = Math.max(0.05, keepWeight * 0.14);
        shrinkWeight = 0;
      } else if (isProtectedUnderCupula) {
        // Escolas blindadas tendem a defender o status quo enxuto, mas parte delas cede se a pressão for extrema
        keepWeight += survivalPressure.pressureScore >= 70 ? 0.35 : 0.65;
        if (survivalPressure.pressureScore >= 75 && canExpand) {
          expandWeight += 0.35; // cede à pressão política para evitar racha/boicote na liga
        }
      }

      if (!canExpand) expandWeight = 0;
      if (!canShrink) shrinkWeight = 0;

      const totalW = Math.max(0.01, expandWeight + keepWeight + shrinkWeight);
      const roll = Math.random() * totalW;
      if (roll < expandWeight) {
        vote = 'expand';
        reason = isUnprotectedUnderCupula
          ? `Bloco de Sobrevivência: com ${survivalPressure.shieldProtectedCount} escola(s) blindada(s), nosso risco real de queda subiu para ${survivalPressure.compressedRelegationOddsPct}% (${survivalPressure.compressionFactor}x) — votou em bloco por expandir o grupo.`
          : fundRatio >= 1.15
            ? 'Caixinha da liga superavitária comporta mais uma agremiação.'
            : 'Defendeu ampliar o grupo para fortalecer a representatividade.';
      } else if (roll < expandWeight + shrinkWeight) {
        vote = 'shrink';
        reason =
          fundRatio <= 0.85
            ? 'Caixinha apertada exige enxugar o grupo para manter a subvenção.'
            : 'Preferiu um grupo mais enxuto e financeiramente sustentável.';
      } else {
        vote = 'keep';
        reason = isProtectedUnderCupula
          ? 'Integrante do bloco protegido, defendeu manter o formato atual do grupo.'
          : 'Considerou o tamanho atual equilibrado para o orçamento da liga.';
      }
    }

    if (vote === 'expand') votesExpand += 1;
    else if (vote === 'shrink') votesShrink += 1;
    else votesKeep += 1;

    ballots.push({
      schoolId: s.id,
      schoolName: s.shortName,
      presidentName: getSchoolPresidentName(s),
      vote,
      reason,
    });
  }

  let newTarget = currentTarget;
  if (votesExpand > votesKeep && votesExpand > votesShrink && canExpand) {
    const survivalDoubleStep =
      survivalPressure.mobilized &&
      survivalPressure.desiredExpansionDelta >= 2 &&
      votesExpand >= Math.ceil(groupSchools.length * 0.58) &&
      currentTarget + 2 <= bounds.max;
    const strongExpandStep =
      survivalDoubleStep ||
      (fundRatio >= 1.42 &&
        votesExpand >= Math.ceil(groupSchools.length * 0.65) &&
        currentTarget + 2 <= bounds.max)
        ? 2
        : 1;
    newTarget = Math.min(bounds.max, currentTarget + strongExpandStep);
  } else if (votesShrink > votesKeep && votesShrink > votesExpand && canShrink) {
    const strongShrinkStep =
      fundRatio <= 0.62 && votesShrink >= Math.ceil(groupSchools.length * 0.65) && currentTarget - 2 >= bounds.min
        ? 2
        : 1;
    newTarget = Math.max(bounds.min, currentTarget - strongShrinkStep);
  }

  const changed = newTarget !== currentTarget;
  const actionText =
    newTarget > currentTarget
      ? survivalPressure.mobilized
        ? `Expansão aprovada pelo Bloco de Sobrevivência: ${currentTarget} → ${newTarget} agremiações`
        : `Expansão aprovada: ${currentTarget} → ${newTarget} agremiações`
      : newTarget < currentTarget
        ? `Enxugamento aprovado: ${currentTarget} → ${newTarget} agremiações`
        : `Tamanho mantido em ${currentTarget} agremiações`;

  const appliedDecision = changed
    ? applyGroupSizeDecisionToDivisions(state, divisionId, newTarget, {
        reasonLabel: 'Plenária de Vagas',
      })
    : {
        nextState: {
          ...state,
          divisions: {
            ...state.divisions,
            [divisionId]: {
              ...div,
              regulation: {
                ...div.regulation,
                lastSizeReviewYear: state.year,
              },
            },
          },
        },
        effectNote: '',
        addedNews: [] as MarketNewsItem[],
      };

  const stateAfterDecision = appliedDecision.nextState;
  const updatedDiv = stateAfterDecision.divisions[divisionId];

  const record: DivisionSizeVoteRecord = {
    id: `sizevote_${state.year}_${divisionId}_${Date.now()}`,
    year: state.year,
    divisionId,
    previousTarget: currentTarget,
    newTarget,
    fundBalance: fund.balance,
    fundHealthyTarget: fund.healthyTarget,
    votesExpand,
    votesKeep,
    votesShrink,
    changed,
    summary: `${actionText} (Expandir ${votesExpand} · Manter ${votesKeep} · Reduzir ${votesShrink}).${appliedDecision.effectNote ? ` ${appliedDecision.effectNote}` : ''} Saldo da caixinha: ${formatCurrency(fund.balance)}.`,
    ballots,
  };

  const league = state.leagues[div.leagueId];
  const updatedFund: DivisionFundState = {
    ...fund,
    healthyTarget: computeHealthyFundTarget(updatedDiv),
    lastSizeVote: record,
    sizeVoteHistory: [record, ...(fund.sizeVoteHistory ?? [])].filter((v) => v.year >= state.year - 2),
  };

  // Também registra na ata de plenárias da liga (mantendo limite de 3 temporadas)
  const existingCouncil = state.councils?.[div.leagueId];
  const nextCouncils = existingCouncil
    ? {
        ...state.councils!,
        [div.leagueId]: {
          ...existingCouncil,
          plenaryHistory: [
            {
              id: record.id,
              year: state.year,
              leagueId: div.leagueId,
              divisionId,
              type: 'group_size_review' as const,
              title: `Vagas do Grupo · ${div.shortName} (${state.year})`,
              summary: record.summary,
              votesFor: newTarget > currentTarget ? votesExpand : newTarget < currentTarget ? votesShrink : votesKeep,
              votesAgainst: groupSchools.length - Math.max(votesExpand, votesKeep, votesShrink),
              decidedBySchoolId: groupSchools[0].id,
              decidedBySchoolName: `Plenária ${div.shortName}`,
              decidedByPresidentName: `${groupSchools.length} presidentes`,
              topPresidentVote: changed ? ('for' as const) : ('against' as const),
              approved: changed,
              ballots: ballots.map((b) => ({
                schoolId: b.schoolId,
                schoolName: b.schoolName,
                presidentName: b.presidentName,
                vote:
                  (changed && ((newTarget > currentTarget && b.vote === 'expand') || (newTarget < currentTarget && b.vote === 'shrink'))) ||
                  (!changed && b.vote === 'keep')
                    ? ('for' as const)
                    : ('against' as const),
                isTopPresident: false,
                reason: `[${b.vote === 'expand' ? 'Expandir' : b.vote === 'shrink' ? 'Reduzir' : 'Manter'}] ${b.reason}`,
              })),
            },
            ...existingCouncil.plenaryHistory,
          ].filter((v) => v.year >= state.year - 2),
        },
      }
    : state.councils;

  return {
    record,
    nextState: {
      ...stateAfterDecision,
      divisionFunds: {
        ...stateAfterDecision.divisionFunds,
        [divisionId]: updatedFund,
      },
      councils: nextCouncils,
      news: [
        {
          id: `news_sizevote_${state.year}_${divisionId}_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: changed
            ? `${league.acronym} altera tamanho do ${div.shortName}: ${currentTarget} → ${newTarget} escolas`
            : `${league.acronym} mantém ${currentTarget} agremiações no ${div.shortName}`,
          detail: record.summary,
        },
        ...appliedDecision.addedNews,
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Periodicamente (a cada ~3 temporadas ou sob pressão forte da caixinha),
 * a liga e os presidentes das escolas geridas pela IA votam a revisão de vagas do grupo.
 */
export function runPeriodicGroupSizeReviews(rawState: GameState): GameState {
  let state = ensureDivisionFundsState(rawState);

  // Sistema antigo "Plenária de Vagas do Grupo" removido: ajustes de acesso e descenso
  // agora são propostos e votados diretamente nas plenárias de regulamento conforme a caixinha.
  return state;
}

export interface BroadcastOfferEvaluation {
  offer: BroadcastNetworkOffer;
  canAffordFee: boolean;
  postSignBalance: number;
  postSignFundRatio: number;
  estimatedRescissionRiskPct: number;
  fitLabel: 'ideal' | 'viavel' | 'arriscado' | 'inviavel';
  aiScore: number; // 0..100 compatibilidade estratégica com o caixa da liga
  recommendation: string;
}

export const BROADCAST_CHANNEL_LABELS: Record<BroadcastChannelType, string> = {
  tv_aberta: 'TV Aberta',
  tv_fechada: 'Canal Fechado',
  streaming: 'Streaming',
};

/**
 * Emissoras reais de TV Aberta, Canais Fechados e Plataformas de Streaming
 * que enviam propostas às ligas de acordo com o grupo, prestígio médio,
 * inflação e saúde financeira da caixinha da liga.
 */
export function getBroadcastOffersForDivision(
  division: Division,
  state?: GameState
): BroadcastNetworkOffer[] {
  const base = division.baseBudget;
  const econ = state ? getEconomyState(state) : null;
  const payoutMult = econ ? Math.max(0.75, Math.min(1.28, econ.sponsorMultiplier * (0.94 + econ.priceIndex * 0.06))) : 1;
  const feeMult = econ ? Math.max(0.85, Math.min(1.35, econ.priceIndex)) : 1;

  const fund = state?.divisionFunds?.[division.id];
  const fundRatio = fund ? fund.balance / Math.max(1, fund.healthyTarget) : 0.85;
  const divSchools = state
    ? Object.values(state.schools).filter((s) => s.divisionId === division.id)
    : [];
  const avgPrestige =
    divSchools.length > 0
      ? divSchools.reduce((acc, s) => acc + s.prestige, 0) / divSchools.length
      : division.tier === 1
        ? 84
        : division.tier === 2
          ? 68
          : 52;

  // Verifica se alguma emissora rescindiu recentemente com esta divisão (afeta confiança do mercado)
  const recentRescissions = (state?.terminatedBroadcastContracts ?? []).filter(
    (c) => c.divisionId === division.id && (!state || c.terminatedYear === undefined || c.terminatedYear >= state.year - 1)
  );
  const recentRescindedNetworks = new Set(recentRescissions.map((c) => c.networkName));
  const marketTrustPenalty = recentRescissions.length > 0 ? 14 : 0;

  type RawOffer = Omit<BroadcastNetworkOffer, 'annualPayoutPerSchool' | 'leagueFundFee' | 'aiInterestScore' | 'pitchNote'> & {
    payoutFactor: number;
    feeFactor: number;
    baseInterest: number;
    pitchTemplate: string;
  };

  let rawCatalog: RawOffer[];

  if (division.tier === 1) {
    rawCatalog = [
      // TV Aberta (Elite)
      {
        id: 'tv_globo',
        networkName: 'TV Globo',
        channelType: 'tv_aberta',
        format: 'TV + Streaming',
        payoutFactor: 0.25,
        feeFactor: 0.145,
        minFundRatioRequired: 0.68,
        termYears: 3,
        prestigeBonus: 4,
        reachLabel: 'TV aberta nacional + Globoplay em 4K',
        exclusivityLabel: 'Exclusividade TV Aberta + Digital',
        baseInterest: 92,
        pitchTemplate: 'Maior audiência do país, exige caixa sólido e governança impecável da liga.',
      },
      {
        id: 'tv_record',
        networkName: 'Record TV',
        channelType: 'tv_aberta',
        format: 'TV Aberta',
        payoutFactor: 0.20,
        feeFactor: 0.105,
        minFundRatioRequired: 0.58,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Rede nacional aberta em horário nobre',
        exclusivityLabel: 'TV Aberta Nacional',
        baseInterest: 81,
        pitchTemplate: 'Cota competitiva de TV aberta com exigência moderada de contrapartida.',
      },
      {
        id: 'tv_band',
        networkName: 'Band',
        channelType: 'tv_aberta',
        format: 'TV Aberta',
        payoutFactor: 0.18,
        feeFactor: 0.085,
        minFundRatioRequired: 0.52,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Cobertura multiplataforma Band Folia',
        exclusivityLabel: 'TV Aberta + Bandplay',
        baseInterest: 80,
        pitchTemplate: 'Tradição na folia e contrapartida mais acessível para o caixa da liga.',
      },
      // Canais Fechados (TV por Assinatura)
      {
        id: 'cable_multishow',
        networkName: 'Multishow',
        channelType: 'tv_fechada',
        format: 'Canal Fechado',
        payoutFactor: 0.165,
        feeFactor: 0.072,
        minFundRatioRequired: 0.48,
        termYears: 2,
        prestigeBonus: 3,
        reachLabel: 'TV por assinatura HD + bastidores exclusivos na concentração',
        exclusivityLabel: 'TV Fechada Premium',
        baseInterest: 84,
        pitchTemplate: 'Foco em produção musical de alta qualidade com risco financeiro reduzido.',
      },
      {
        id: 'cable_bandsports_arte1',
        networkName: 'Arte 1 / BandNews',
        channelType: 'tv_fechada',
        format: 'Canal Fechado',
        payoutFactor: 0.135,
        feeFactor: 0.055,
        minFundRatioRequired: 0.42,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Cobertura cultural em TV fechada e jornalismo ao vivo',
        exclusivityLabel: 'Sinal Fechado Cultural',
        baseInterest: 74,
        pitchTemplate: 'Contrato enxuto em TV fechada para ligas que priorizam preservar caixa.',
      },
      // Plataformas de Streaming
      {
        id: 'stream_globoplay',
        networkName: 'Globoplay',
        channelType: 'streaming',
        format: 'Streaming',
        payoutFactor: 0.175,
        feeFactor: 0.062,
        minFundRatioRequired: 0.40,
        termYears: 2,
        prestigeBonus: 3,
        reachLabel: 'Streaming líder no Brasil com sinal multicâmera',
        exclusivityLabel: 'Streaming Exclusivo',
        baseInterest: 86,
        pitchTemplate: 'Alta penetração digital e exigência financeira mais flexível que TV aberta.',
      },
      {
        id: 'stream_prime_video',
        networkName: 'Amazon Prime Video',
        channelType: 'streaming',
        format: 'Streaming',
        payoutFactor: 0.185,
        feeFactor: 0.068,
        minFundRatioRequired: 0.44,
        termYears: 2,
        prestigeBonus: 3,
        reachLabel: 'Transmissão internacional em 4K para toda a América Latina',
        exclusivityLabel: 'Streaming Global',
        baseInterest: 82,
        pitchTemplate: 'Aposta internacional com excelente cota por escola e cláusula de caixa equilibrada.',
      },
      {
        id: 'stream_youtube_caze',
        networkName: 'YouTube / CazéTV',
        channelType: 'streaming',
        format: 'Streaming',
        payoutFactor: 0.155,
        feeFactor: 0.042,
        minFundRatioRequired: 0.30,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Alcance digital global gratuito com picos milionários ao vivo',
        exclusivityLabel: 'Streaming Aberto',
        baseInterest: 88,
        pitchTemplate: 'Baixíssima contrapartida da caixinha e altíssima tolerância a oscilações de caixa.',
      },
    ];
  } else if (division.tier === 2) {
    rawCatalog = [
      // TV Aberta (Acesso 1 / Série Ouro)
      {
        id: 'tv_band_acesso',
        networkName: 'Band',
        channelType: 'tv_aberta',
        format: 'TV Aberta',
        payoutFactor: 0.225,
        feeFactor: 0.105,
        minFundRatioRequired: 0.58,
        termYears: 2,
        prestigeBonus: 3,
        reachLabel: 'Transmissão oficial da Série Ouro / Acesso em TV aberta',
        exclusivityLabel: 'TV Aberta Regional + Nacional',
        baseInterest: 89,
        pitchTemplate: 'Principal vitrine da divisão de acesso, exige caixinha em dia.',
      },
      {
        id: 'tv_sbt',
        networkName: 'SBT',
        channelType: 'tv_aberta',
        format: 'TV Aberta',
        payoutFactor: 0.19,
        feeFactor: 0.082,
        minFundRatioRequired: 0.50,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'SBT Folia em TV aberta com boletins nacionais',
        exclusivityLabel: 'TV Aberta',
        baseInterest: 82,
        pitchTemplate: 'Ótimo equilíbrio entre receita por escola e exigência de caixa.',
      },
      {
        id: 'tv_redetv',
        networkName: 'RedeTV!',
        channelType: 'tv_aberta',
        format: 'TV Aberta',
        payoutFactor: 0.15,
        feeFactor: 0.058,
        minFundRatioRequired: 0.42,
        termYears: 2,
        prestigeBonus: 1,
        reachLabel: 'Bastidores, camarotes e pista ao vivo em TV aberta',
        exclusivityLabel: 'TV Aberta',
        baseInterest: 77,
        pitchTemplate: 'Custo operacional moderado para grupos em consolidação financeira.',
      },
      // Canais Fechados
      {
        id: 'cable_multishow_acesso',
        networkName: 'Multishow',
        channelType: 'tv_fechada',
        format: 'Canal Fechado',
        payoutFactor: 0.175,
        feeFactor: 0.068,
        minFundRatioRequired: 0.46,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Transmissão integral em TV por assinatura HD',
        exclusivityLabel: 'TV Fechada',
        baseInterest: 80,
        pitchTemplate: 'Boa cota em TV fechada com cláusula financeira intermediária.',
      },
      {
        id: 'cable_canal_brasil',
        networkName: 'Canal Brasil',
        channelType: 'tv_fechada',
        format: 'Canal Fechado',
        payoutFactor: 0.145,
        feeFactor: 0.048,
        minFundRatioRequired: 0.38,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Cobertura cultural dedicada às escolas do acesso',
        exclusivityLabel: 'Canal Fechado Cultural',
        baseInterest: 78,
        pitchTemplate: 'Parceiro cultural estável com baixa pressão sobre a caixinha.',
      },
      // Streaming
      {
        id: 'stream_cazetv_acesso',
        networkName: 'YouTube / CazéTV',
        channelType: 'streaming',
        format: 'Streaming',
        payoutFactor: 0.16,
        feeFactor: 0.045,
        minFundRatioRequired: 0.32,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Cobertura interativa ao vivo com grande engajamento jovem',
        exclusivityLabel: 'Streaming Digital',
        baseInterest: 85,
        pitchTemplate: 'Contrapartida enxuta e risco mínimo de rescisão contratual.',
      },
      {
        id: 'stream_paramount',
        networkName: 'Paramount+ / Pluto TV',
        channelType: 'streaming',
        format: 'Streaming',
        payoutFactor: 0.14,
        feeFactor: 0.036,
        minFundRatioRequired: 0.28,
        termYears: 1,
        prestigeBonus: 1,
        reachLabel: 'Streaming gratuito (Pluto TV) + sob demanda no Paramount+',
        exclusivityLabel: 'FAST + Streaming',
        baseInterest: 79,
        pitchTemplate: 'Alternativa segura para caixas apertados com pagamento garantido.',
      },
    ];
  } else {
    rawCatalog = [
      // TV Aberta (Prata / Bronze / Avaliação / Acesso 2 / Bairros)
      {
        id: 'tv_cultura',
        networkName: 'TV Cultura / TV Brasil',
        channelType: 'tv_aberta',
        format: 'TV Aberta',
        payoutFactor: 0.185,
        feeFactor: 0.072,
        minFundRatioRequired: 0.46,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Rede pública cultural em sinal aberto estadual e nacional',
        exclusivityLabel: 'TV Aberta Pública',
        baseInterest: 84,
        pitchTemplate: 'Forte visibilidade cultural, exige caixinha equilibrada para estrutura de transmissão.',
      },
      {
        id: 'tv_gazeta_redetv',
        networkName: division.city === 'SP' ? 'TV Gazeta' : 'RedeTV! Rio',
        channelType: 'tv_aberta',
        format: 'TV Aberta',
        payoutFactor: 0.165,
        feeFactor: 0.060,
        minFundRatioRequired: 0.42,
        termYears: 1,
        prestigeBonus: 1,
        reachLabel: 'Compactos e transmissões regionais em TV aberta',
        exclusivityLabel: 'TV Aberta Regional',
        baseInterest: 76,
        pitchTemplate: 'Boa exposição local com contrato anual renovável.',
      },
      // Canais Fechados
      {
        id: 'cable_canal_brasil_base',
        networkName: 'Canal Brasil',
        channelType: 'tv_fechada',
        format: 'Canal Fechado',
        payoutFactor: 0.155,
        feeFactor: 0.052,
        minFundRatioRequired: 0.38,
        termYears: 2,
        prestigeBonus: 2,
        reachLabel: 'Documentário + exibição dos desfiles das comunidades',
        exclusivityLabel: 'TV Fechada Cultural',
        baseInterest: 79,
        pitchTemplate: 'Valoriza as agremiações de base com exigência moderada de caixa.',
      },
      {
        id: 'cable_tv_publica_leg',
        networkName: division.city === 'SP' ? 'TV Alesp / Prime Box Brazil' : 'TV Alerj / Prime Box Brazil',
        channelType: 'tv_fechada',
        format: 'Canal Fechado',
        payoutFactor: 0.13,
        feeFactor: 0.036,
        minFundRatioRequired: 0.30,
        termYears: 2,
        prestigeBonus: 1,
        reachLabel: 'TV por assinatura institucional e canais culturais fechados',
        exclusivityLabel: 'Canal Fechado',
        baseInterest: 75,
        pitchTemplate: 'Baixo custo operacional para ligas com orçamento modesto.',
      },
      // Streaming
      {
        id: 'stream_youtube_bairros',
        networkName: 'YouTube (Carnaval ao Vivo)',
        channelType: 'streaming',
        format: 'Streaming',
        payoutFactor: 0.145,
        feeFactor: 0.030,
        minFundRatioRequired: 0.25,
        termYears: 2,
        prestigeBonus: 1,
        reachLabel: 'Transmissão digital comunitária aberta em Full HD',
        exclusivityLabel: 'Streaming Comunitário',
        baseInterest: 88,
        pitchTemplate: 'A opção mais resiliente para grupos de base e caixas em recuperação.',
      },
      {
        id: 'stream_pluto_tiktok',
        networkName: 'Pluto TV / TikTok Live',
        channelType: 'streaming',
        format: 'Streaming',
        payoutFactor: 0.135,
        feeFactor: 0.026,
        minFundRatioRequired: 0.22,
        termYears: 1,
        prestigeBonus: 1,
        reachLabel: 'Cortes virais e transmissão vertical + canal FAST gratuito',
        exclusivityLabel: 'Streaming Social',
        baseInterest: 83,
        pitchTemplate: 'Entrada quase sem custo na caixinha e alcance massivo nas redes.',
      },
    ];
  }

  return rawCatalog
    .map((item) => {
      // Se essa emissora acabou de rescindir com esta divisão, ela exige mais caixa e tem menos interesse
      const recentlyRescindedHere = recentRescindedNetworks.has(item.networkName);
      const trustMod = recentlyRescindedHere ? 0.85 : recentRescissions.length > 0 ? 0.94 : 1.0;
      const prestigeMod = 0.92 + Math.min(18, Math.max(0, avgPrestige - 45)) * 0.005;

      const annualPayoutPerSchool = roundThousand(
        base * item.payoutFactor * payoutMult * trustMod * prestigeMod
      );
      const leagueFundFee = roundThousand(base * item.feeFactor * feeMult);

      const rawInterest =
        item.baseInterest +
        (fundRatio >= item.minFundRatioRequired ? 7 : -12) +
        (avgPrestige >= 75 ? 4 : avgPrestige < 50 ? -4 : 0) -
        marketTrustPenalty -
        (recentlyRescindedHere ? 22 : 0);

      const aiInterestScore = Math.max(20, Math.min(99, Math.round(rawInterest)));
      const pitchNote = recentlyRescindedHere
        ? `Rescindiu recentemente com o grupo: exige recuperação firme da caixinha (>= ${Math.round(item.minFundRatioRequired * 100)}%).`
        : item.pitchTemplate;

      return {
        id: item.id,
        networkName: item.networkName,
        channelType: item.channelType,
        format: item.format,
        annualPayoutPerSchool,
        leagueFundFee,
        minFundRatioRequired: item.minFundRatioRequired,
        termYears: item.termYears,
        prestigeBonus: item.prestigeBonus,
        reachLabel: item.reachLabel,
        exclusivityLabel: item.exclusivityLabel,
        aiInterestScore,
        pitchNote,
      };
    })
    // Emissoras que acabaram de rescindir só voltam a enviar proposta se a caixinha estiver razoável (>= 45%)
    .filter((o) => !(recentRescindedNetworks.has(o.networkName) && fundRatio < 0.45));
}

/**
 * Avalia estrategicamente se uma proposta de emissora cabe no caixa da liga
 * e qual o risco projetado de rescisão pela emissora após assinar.
 */
export function evaluateBroadcastOfferForLeague(
  state: GameState,
  divisionId: DivisionId,
  offer: BroadcastNetworkOffer
): BroadcastOfferEvaluation {
  const fund = state.divisionFunds?.[divisionId];
  const econ = getEconomyState(state);
  const balance = fund?.balance ?? 0;
  const healthyTarget = Math.max(1, fund?.healthyTarget ?? 100_000);
  const canAffordFee = balance >= offer.leagueFundFee;
  const postSignBalance = Math.max(0, balance - offer.leagueFundFee);
  const postSignFundRatio = postSignBalance / healthyTarget;

  const obligations = fund ? Object.values(fund.obligations) : [];
  const unpaidCount = obligations.filter((o) => o.status === 'defaulted').length;
  const defaultRate = obligations.length > 0 ? unpaidCount / obligations.length : 0;

  const ratioGap = offer.minFundRatioRequired - postSignFundRatio;
  const inflationRisk = econ.regime === 'crise' ? 14 : econ.regime === 'alta' ? 7 : 0;
  const rawRisk =
    (ratioGap > 0 ? ratioGap * 115 : Math.max(0, 8 - Math.abs(ratioGap) * 18)) +
    defaultRate * 38 +
    inflationRisk;
  const estimatedRescissionRiskPct = !canAffordFee
    ? 100
    : Math.max(3, Math.min(95, Math.round(rawRisk)));

  let fitLabel: BroadcastOfferEvaluation['fitLabel'];
  let recommendation: string;
  if (!canAffordFee) {
    fitLabel = 'inviavel';
    recommendation = `Caixinha insuficiente (${formatCurrency(balance)} < ${formatCurrency(offer.leagueFundFee)}).`;
  } else if (postSignFundRatio >= offer.minFundRatioRequired + 0.08 && estimatedRescissionRiskPct <= 22) {
    fitLabel = 'ideal';
    recommendation = `Ideal para o caixa atual: reserva pós-assinatura de ${Math.round(postSignFundRatio * 100)}% mantém a emissora segura.`;
  } else if (postSignFundRatio >= offer.minFundRatioRequired * 0.86 && estimatedRescissionRiskPct <= 48) {
    fitLabel = 'viavel';
    recommendation = `Viável, mas exige manter a caixinha em dia (mínimo exigido: ${Math.round(offer.minFundRatioRequired * 100)}%).`;
  } else {
    fitLabel = 'arriscado';
    recommendation = `Alto risco de rescisão (${estimatedRescissionRiskPct}%): deixaria o caixa em ${Math.round(postSignFundRatio * 100)}% (exige ${Math.round(offer.minFundRatioRequired * 100)}%).`;
  }

  const div = state.divisions[divisionId];
  const payoutNorm = div ? (offer.annualPayoutPerSchool / Math.max(1, div.baseBudget)) * 220 : 35;
  const safetyScore = Math.max(0, 100 - estimatedRescissionRiskPct);
  const interestBonus = (offer.aiInterestScore ?? 75) * 0.15;
  const aiScore = !canAffordFee
    ? 0
    : Math.max(5, Math.min(99, Math.round(payoutNorm * 0.45 + safetyScore * 0.48 + interestBonus * 0.5)));

  return {
    offer,
    canAffordFee,
    postSignBalance,
    postSignFundRatio,
    estimatedRescissionRiskPct,
    fitLabel,
    aiScore,
    recommendation,
  };
}

/**
 * Audita a situação financeira da liga em relação a um contrato de transmissão ativo.
 */
export function computeContractFinancialAudit(
  state: GameState,
  divisionId: DivisionId,
  contract: BroadcastContract
): {
  status: 'saudavel' | 'alerta' | 'critico';
  rescissionRiskPct: number;
  fundRatio: number;
  defaultRate: number;
  auditNote: string;
} {
  const fund = state.divisionFunds?.[divisionId];
  const econ = getEconomyState(state);
  const minRatio = contract.minFundRatioRequired ?? (contract.channelType === 'tv_aberta' ? 0.58 : contract.channelType === 'tv_fechada' ? 0.44 : 0.30);
  const fundRatio = fund ? fund.balance / Math.max(1, fund.healthyTarget) : 0.7;

  const obligations = fund ? Object.values(fund.obligations) : [];
  const totalObs = Math.max(1, obligations.length);
  const lateOrDefaulted = obligations.filter((o) => o.status === 'defaulted').length;
  const defaultRate = lateOrDefaulted / totalObs;

  const divSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  const crisisSchools = divSchools.filter((s) => s.financialCrisis && !s.financialCrisis.settled).length;
  const crisisRate = divSchools.length > 0 ? crisisSchools / divSchools.length : 0;

  // TV Aberta exige mais estabilidade que Streaming
  const formatStrictness =
    contract.channelType === 'tv_aberta' ? 1.18 : contract.channelType === 'tv_fechada' ? 1.0 : 0.78;
  const inflationStress = econ.regime === 'crise' ? 16 : econ.regime === 'alta' ? 8 : econ.regime === 'deflacao' ? -4 : 0;

  const ratioDeficit = Math.max(0, minRatio - fundRatio);
  const rawRisk =
    (ratioDeficit * 145 + defaultRate * 42 + crisisRate * 28 + (contract.warningCount ?? 0) * 14 + inflationStress) *
    formatStrictness;
  const rescissionRiskPct = Math.max(2, Math.min(96, Math.round(rawRisk)));

  if (fundRatio < minRatio * 0.74 || rescissionRiskPct >= 62) {
    return {
      status: 'critico',
      rescissionRiskPct,
      fundRatio,
      defaultRate,
      auditNote: `Caixa crítico (${Math.round(fundRatio * 100)}% vs mín. ${Math.round(minRatio * 100)}%) e ${Math.round(defaultRate * 100)}% de inadimplência — ${contract.networkName} avalia rescisão imediata.`,
    };
  }

  if (fundRatio < minRatio || defaultRate >= 0.25 || rescissionRiskPct >= 34) {
    return {
      status: 'alerta',
      rescissionRiskPct,
      fundRatio,
      defaultRate,
      auditNote: `Emissora em alerta financeiro: caixa em ${Math.round(fundRatio * 100)}% (exigido ${Math.round(minRatio * 100)}%). Quitação da caixinha evita ruptura.`,
    };
  }

  return {
    status: 'saudavel',
    rescissionRiskPct,
    fundRatio,
    defaultRate,
    auditNote: `Auditoria aprovada pela ${contract.networkName}: caixa da liga saudável (${Math.round(fundRatio * 100)}%).`,
  };
}

/**
 * Conduz a votação em plenária com TODAS as escolas do grupo para assinar
 * direitos de transmissão com uma emissora (TV Aberta, Canal Fechado ou Streaming)
 * de acordo com o caixa da liga.
 */
export function voteBroadcastContractPlenary(
  rawState: GameState,
  divisionId: DivisionId,
  offerId: string,
  playerVote: 'for' | 'against' = 'for',
  options?: { aiAuto?: boolean }
): { nextState: GameState; ok: boolean; approved: boolean; message: string } {
  const state = ensureDivisionFundsState(rawState);
  const div = state.divisions[divisionId];
  const fund = state.divisionFunds?.[divisionId];
  if (!div || !fund) {
    return { nextState: state, ok: false, approved: false, message: 'Divisão ou fundo não encontrado.' };
  }

  // Jurisdição estrita: jogador só pode votar direitos de transmissão na SUA própria divisão
  if (!options?.aiAuto && !canPlayerActInDivision(state, divisionId)) {
    return {
      nextState: state,
      ok: false,
      approved: false,
      message: `Jurisdição bloqueada: apenas escolas do ${div.shortName} podem votar direitos de transmissão deste grupo.`,
    };
  }

  const offer = getBroadcastOffersForDivision(div, state).find((o) => o.id === offerId);
  if (!offer) {
    return { nextState: state, ok: false, approved: false, message: 'Proposta de emissora inválida ou retirada do mercado.' };
  }

  if (fund.balance < offer.leagueFundFee) {
    return {
      nextState: state,
      ok: false,
      approved: false,
      message: `Caixinha insuficiente! A ${offer.networkName} (${offer.format}) exige ${formatCurrency(offer.leagueFundFee)} de contrapartida da liga (saldo atual: ${formatCurrency(fund.balance)}).`,
    };
  }

  const evaluation = evaluateBroadcastOfferForLeague(state, divisionId, offer);
  const groupSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  const playerManagedId =
    !options?.aiAuto && !state.directorMode && canPlayerActInDivision(state, divisionId)
      ? state.playerSchoolId
      : null;

  let votesFor = 0;
  let votesAgainst = 0;
  const ballots: Array<{
    schoolId: string;
    schoolName: string;
    presidentName: string;
    vote: 'for' | 'against' | 'abstain';
    isTopPresident: boolean;
    reason: string;
  }> = [];

  for (const s of groupSchools) {
    let vote: 'for' | 'against';
    let reason: string;
    if (s.id === playerManagedId) {
      vote = playerVote;
      reason = 'Voto oficial da sua presidência na plenária de direitos de transmissão.';
    } else {
      const needsCash = s.budget < div.baseBudget * 0.48;
      const isRichSchool = s.budget > div.baseBudget * 0.95;
      const riskPenalty =
        evaluation.fitLabel === 'arriscado'
          ? -0.34
          : evaluation.fitLabel === 'viavel'
            ? -0.05
            : 0.14;
      const prestigePull = offer.channelType === 'tv_aberta' && s.prestige >= 75 ? 0.10 : offer.channelType === 'streaming' && !isRichSchool ? 0.08 : 0.04;
      const approvalProb =
        (offer.annualPayoutPerSchool >= div.baseBudget * 0.16 ? 0.64 : 0.54) +
        (needsCash ? 0.16 : 0) +
        riskPenalty +
        prestigePull;
      vote = Math.random() < Math.max(0.12, Math.min(0.95, approvalProb)) ? 'for' : 'against';
      reason =
        vote === 'for'
          ? `Aprovou ${offer.networkName} (${offer.format}): cota de ${formatCurrency(offer.annualPayoutPerSchool)}/escola com caixa em ${Math.round(evaluation.postSignFundRatio * 100)}%.`
          : evaluation.fitLabel === 'arriscado'
            ? `Votou contra por temer rescisão contratual (risco ${evaluation.estimatedRescissionRiskPct}%) com o caixa atual.`
            : `Preferiu preservar a caixinha da liga (${formatCurrency(offer.leagueFundFee)}).`;
    }
    if (vote === 'for') votesFor += 1;
    else votesAgainst += 1;
    ballots.push({
      schoolId: s.id,
      schoolName: s.shortName,
      presidentName: getSchoolPresidentName(s),
      vote,
      isTopPresident: false,
      reason,
    });
  }

  // Presidente da liga tem poder de desempate ou veto técnico quando risco de rescisão é extremo
  const leagueCouncil = state.councils?.[div.leagueId];
  const leaguePres = leagueCouncil?.president;
  let approved = votesFor > votesAgainst;
  if (votesFor === votesAgainst && leaguePres) {
    approved = evaluation.fitLabel !== 'arriscado';
  }

  const league = state.leagues[div.leagueId];
  const nextSchools = { ...state.schools };
  let nextFund = fund;
  const nextContracts = { ...(state.broadcastContracts ?? {}) };

  if (approved) {
    nextFund = {
      ...fund,
      balance: Math.max(0, fund.balance - offer.leagueFundFee),
    };
    for (const s of groupSchools) {
      nextSchools[s.id] = {
        ...s,
        budget: s.budget + offer.annualPayoutPerSchool,
      };
    }
    const postRatio = nextFund.balance / Math.max(1, nextFund.healthyTarget);
    const initialHealth: BroadcastContract['financialHealthStatus'] =
      postRatio < offer.minFundRatioRequired * 0.78
        ? 'critico'
        : postRatio < offer.minFundRatioRequired
          ? 'alerta'
          : 'saudavel';

    const contract: BroadcastContract = {
      id: `bc_${state.year}_${divisionId}_${offer.id}_${Date.now()}`,
      leagueId: div.leagueId,
      divisionId,
      networkName: offer.networkName,
      channelType: offer.channelType,
      format: offer.format,
      annualPayoutPerSchool: offer.annualPayoutPerSchool,
      leagueFundFee: offer.leagueFundFee,
      minFundRatioRequired: offer.minFundRatioRequired,
      startYear: state.year,
      endYear: state.year + offer.termYears - 1,
      votesFor,
      votesAgainst,
      financialHealthStatus: initialHealth,
      warningCount: 0,
      rescissionRiskPct: evaluation.estimatedRescissionRiskPct,
      lastAuditNote:
        initialHealth === 'saudavel'
          ? `Assinado com reserva saudável (${Math.round(postRatio * 100)}% da meta da caixinha).`
          : `Assinado com caixa apertado (${Math.round(postRatio * 100)}% vs mín. ${Math.round(offer.minFundRatioRequired * 100)}%): emissora monitorando a caixinha.`,
      signedByAi: Boolean(options?.aiAuto),
      summary: `Contrato assinado com ${offer.networkName} (${offer.format} · ${votesFor}x${votesAgainst}): ${formatCurrency(offer.annualPayoutPerSchool)}/escola até ${state.year + offer.termYears - 1}.`,
    };
    nextContracts[divisionId] = contract;
  }

  const existingCouncil = state.councils?.[div.leagueId];
  const nextCouncils = existingCouncil
    ? {
        ...state.councils!,
        [div.leagueId]: {
          ...existingCouncil,
          plenaryHistory: [
            {
              id: `plen_tv_${state.year}_${divisionId}_${Date.now()}`,
              year: state.year,
              leagueId: div.leagueId,
              divisionId,
              type: 'broadcast_contract' as const,
              title: `Transmissão (${offer.format}): ${offer.networkName} · ${div.shortName}`,
              summary: approved
                ? `Aprovado por ${votesFor}x${votesAgainst}. Caixinha aplicou ${formatCurrency(offer.leagueFundFee)} e cada escola recebeu ${formatCurrency(offer.annualPayoutPerSchool)}.`
                : `Rejeitado por ${votesAgainst}x${votesFor} na plenária do ${div.shortName}.`,
              votesFor,
              votesAgainst,
              decidedBySchoolId: groupSchools[0]?.id ?? '',
              decidedBySchoolName: `Plenária ${div.shortName}`,
              decidedByPresidentName: leaguePres ? `Pres. ${leaguePres.name}` : `${groupSchools.length} presidentes`,
              topPresidentVote: approved ? ('for' as const) : ('against' as const),
              approved,
              ballots,
            },
            ...existingCouncil.plenaryHistory,
          ].filter((v) => v.year >= state.year - 2),
        },
      }
    : state.councils;

  const msg = approved
    ? `Contrato de ${offer.format} com ${offer.networkName} APROVADO (${votesFor}x${votesAgainst})! Cada escola recebeu ${formatCurrency(offer.annualPayoutPerSchool)}.`
    : `Proposta de ${offer.networkName} (${offer.format}) REJEITADA em plenária (${votesFor}x${votesAgainst}).`;

  return {
    ok: true,
    approved,
    message: msg,
    nextState: {
      ...state,
      schools: nextSchools,
      divisionFunds: { ...state.divisionFunds, [divisionId]: nextFund },
      broadcastContracts: nextContracts,
      councils: nextCouncils,
      news: [
        {
          id: `news_tv_${state.year}_${divisionId}_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: approved
            ? `${league.acronym} fecha transmissão (${offer.format}) do ${div.shortName} com ${offer.networkName}`
            : `Plenária da ${league.acronym} recusa proposta da ${offer.networkName}`,
          detail: msg,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Motor mensal inteligente (IA) de Direitos de Transmissão:
 * 1. Audita contratos ativos em todas as divisões conforme a situação financeira da liga.
 *    Emissoras emitem notificações e podem RESCINDIR unilateralmente se o caixa colapsar ou houver inadimplência grave.
 * 2. Ligas geridas pela IA assinam contratos (TV Aberta, Canal Fechado ou Streaming) compatíveis com o seu caixa.
 */
export function processMonthlyBroadcastMarketAndAudits(
  rawState: GameState,
  monthIndex: number
): { nextState: GameState; notes: string[] } {
  let state = ensureDivisionFundsState(rawState);
  const notes: string[] = [];
  const addedNews: MarketNewsItem[] = [];
  const nextContracts: Partial<Record<DivisionId, BroadcastContract>> = {
    ...(state.broadcastContracts ?? {}),
  };
  const nextTerminated: BroadcastContract[] = [...(state.terminatedBroadcastContracts ?? [])];
  const nextFunds: Partial<Record<DivisionId, DivisionFundState>> = {
    ...(state.divisionFunds ?? {}),
  };

  const playerDivId =
    !state.directorMode && state.playerSchoolId
      ? state.schools[state.playerSchoolId]?.divisionId ?? null
      : null;

  // 1. Auditoria financeira mensal das emissoras nos contratos ativos
  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const contract = nextContracts[divId];
    const div = state.divisions[divId];
    const fund = nextFunds[divId];
    if (!contract || !div || !fund) continue;

    const audit = computeContractFinancialAudit(state, divId, contract);
    const prevWarnings = contract.warningCount ?? 0;

    if (audit.status === 'saudavel') {
      nextContracts[divId] = {
        ...contract,
        financialHealthStatus: 'saudavel',
        rescissionRiskPct: audit.rescissionRiskPct,
        warningCount: Math.max(0, prevWarnings - (monthIndex % 2 === 0 ? 1 : 0)),
        lastAuditNote: audit.auditNote,
      };
      continue;
    }

    // A partir de Maio (mês 3), emissoras passam a notificar formalmente e podem rescindir
    let shouldRescind = false;
    let nextWarnings = prevWarnings;

    if (monthIndex >= 3 && audit.status === 'alerta') {
      if (monthIndex >= CAIXINHA_DUE_MONTH && audit.defaultRate >= 0.30) {
        nextWarnings += 1;
      } else if (prevWarnings === 0 && monthIndex >= 5) {
        nextWarnings = 1;
      }
      if (nextWarnings > prevWarnings && divId === playerDivId) {
        notes.push(
          `alerta da emissora ${contract.networkName}: caixa da liga em ${Math.round(audit.fundRatio * 100)}% (risco de rescisão ${audit.rescissionRiskPct}%)`
        );
      }
    }

    if (monthIndex >= 4 && audit.status === 'critico') {
      nextWarnings += 1;
      // Probabilidade inteligente de rescisão: cresce com avisos, pós-vencimento da caixinha e rigor do formato
      const postDueBoost = monthIndex >= CAIXINHA_DUE_MONTH + 1 ? 0.24 : 0.08;
      const warningBoost = nextWarnings >= 2 ? 0.30 : 0.10;
      const rescindProb = Math.min(
        0.88,
        (audit.rescissionRiskPct / 100) * 0.55 + postDueBoost + warningBoost - 0.18
      );
      if (nextWarnings >= 2 && Math.random() < rescindProb) {
        shouldRescind = true;
      } else if (divId === playerDivId) {
        notes.push(
          `notificação extrajudicial da ${contract.networkName}: caixa crítico (${Math.round(audit.fundRatio * 100)}%) pode gerar rescisão!`
        );
      }
    }

    if (shouldRescind) {
      const league = state.leagues[div.leagueId];
      // Multa contratual moderada na caixinha (limitada a 10% do fee e no máximo 20% do saldo)
      const breachFine = Math.min(
        Math.round(contract.leagueFundFee * 0.10),
        Math.round(fund.balance * 0.20)
      );
      nextFunds[divId] = {
        ...fund,
        balance: Math.max(0, fund.balance - breachFine),
      };
      const reason = `Situação financeira crítica da ${league.acronym} (caixa em ${Math.round(audit.fundRatio * 100)}% da meta e ${Math.round(audit.defaultRate * 100)}% de inadimplência na caixinha).`;
      const terminatedRecord: BroadcastContract = {
        ...contract,
        financialHealthStatus: 'rescindido',
        rescissionRiskPct: 100,
        warningCount: nextWarnings,
        terminatedYear: state.year,
        terminatedMonth: monthIndex,
        terminatedReason: reason,
        lastAuditNote: `CONTRATO RESCINDIDO pela ${contract.networkName}: ${reason}`,
      };
      nextTerminated.unshift(terminatedRecord);
      delete nextContracts[divId];

      addedNews.push({
        id: `news_tv_rescind_${state.year}_${monthIndex}_${divId}`,
        year: state.year,
        city: div.city,
        type: 'regulation',
        headline: `RESCISÃO! ${contract.networkName} rompe contrato de transmissão com ${league.acronym} (${div.shortName})`,
        detail: `${reason}${breachFine > 0 ? ` Multa retida da caixinha: ${formatCurrency(breachFine)}.` : ''} A liga precisará renegociar com canais compatíveis com o caixa atual.`,
      });
      if (divId === playerDivId) {
        notes.push(
          `${contract.networkName} RESCINDIU o contrato do ${div.shortName} por crise no caixa da liga!`
        );
      }
    } else {
      nextContracts[divId] = {
        ...contract,
        financialHealthStatus: audit.status,
        rescissionRiskPct: audit.rescissionRiskPct,
        warningCount: nextWarnings,
        lastAuditNote: audit.auditNote,
      };
    }
  }

  state = {
    ...state,
    divisionFunds: nextFunds,
    broadcastContracts: nextContracts,
    terminatedBroadcastContracts: nextTerminated.slice(0, 40),
    news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
  };

  // 2. Ligas sem contrato: IA avalia propostas (TV Aberta / Canal Fechado / Streaming) de acordo com o caixa e assina!
  // Ocorre entre Abril (2) e Setembro (7) para divisões da IA (ou após rescisão para recolocação em canal compatível)
  if (monthIndex >= 2 && monthIndex <= 9) {
    for (const divId of Object.keys(state.divisions) as DivisionId[]) {
      const existing = state.broadcastContracts?.[divId];
      if (existing && existing.endYear >= state.year) continue;

      const div = state.divisions[divId];
      const isPlayerPresInDiv =
        divId === playerDivId && state.playerRole === 'president' && !state.directorMode;

      // Na divisão onde o jogador é presidente, damos autonomia ao jogador para votar;
      // apenas lembramos em Abril/Maio que há propostas aguardando plenária.
      if (isPlayerPresInDiv) {
        if (monthIndex === 2 || monthIndex === 4) {
          notes.push(`propostas de TV Aberta, Canal Fechado e Streaming disponíveis para o ${div.shortName}`);
        }
        continue;
      }

      // Escolhe em qual mês cada divisão da IA negocia para criar dinamismo realista (não todas de uma vez)
      const hashMonth = 2 + (divId.length % 3); // meses 2, 3 ou 4 (e re-negocia imediatamente após rescisão)
      const hadRescission = (state.terminatedBroadcastContracts ?? []).some(
        (t) => t.divisionId === divId && t.terminatedYear === state.year
      );
      if (monthIndex < hashMonth && !hadRescission) continue;
      if (monthIndex > hashMonth + 2 && !hadRescission && Math.random() > 0.35) continue;

      const offers = getBroadcastOffersForDivision(div, state);
      const evaluated = offers
        .map((o) => evaluateBroadcastOfferForLeague(state, divId, o))
        .filter((e) => e.canAffordFee)
        .sort((a, b) => b.aiScore - a.aiScore);

      // IA prioriza ofertas 'ideal' ou 'viavel' (evita assinar contratos que quebrem o caixa e causem rescisão!)
      const bestSafe =
        evaluated.find((e) => e.fitLabel === 'ideal') ??
        evaluated.find((e) => e.fitLabel === 'viavel') ??
        evaluated.find((e) => e.offer.channelType === 'streaming');

      if (bestSafe) {
        const res = voteBroadcastContractPlenary(state, divId, bestSafe.offer.id, 'for', {
          aiAuto: true,
        });
        if (res.ok && res.approved) {
          state = res.nextState;
        }
      }
    }
  }

  return { nextState: state, notes };
}

/**
 * Auditoria de virada de temporada (chamada no rollover para o próximo ano):
 * Verifica contratos plurianuais vigentes antes de liberar a cota anual às escolas.
 * Se a liga terminou em situação financeira crítica, a emissora pode rescindir o contrato na virada!
 */
export function auditBroadcastContractsOnSeasonRollover(
  state: GameState,
  nextYear: number,
  schools: Record<string, School>,
  nextFunds: Partial<Record<DivisionId, DivisionFundState>>
): {
  nextBroadcastContracts: Partial<Record<DivisionId, BroadcastContract>>;
  terminatedBroadcastContracts: BroadcastContract[];
  news: MarketNewsItem[];
} {
  const nextBroadcastContracts: Partial<Record<DivisionId, BroadcastContract>> = {
    ...(state.broadcastContracts ?? {}),
  };
  const terminatedBroadcastContracts: BroadcastContract[] = [
    ...(state.terminatedBroadcastContracts ?? []),
  ];
  const news: MarketNewsItem[] = [];

  const auditSnapshot: GameState = {
    ...state,
    schools,
    divisionFunds: nextFunds,
  };

  for (const [divIdRaw, contract] of Object.entries(nextBroadcastContracts)) {
    const divId = divIdRaw as DivisionId;
    if (!contract) continue;
    if (contract.endYear < nextYear) {
      delete nextBroadcastContracts[divId];
      continue;
    }

    const div = state.divisions[divId];
    const league = div ? state.leagues[div.leagueId] : null;
    const audit = computeContractFinancialAudit(auditSnapshot, divId, contract);

    // Se caixa está crítico na virada de temporada, emissora pode rescindir antes de pagar a nova cota
    if (audit.status === 'critico' && Math.random() < Math.min(0.85, audit.rescissionRiskPct / 100)) {
      const reason = `Balanço anual reprovado pela ${contract.networkName} na virada para ${nextYear} (caixa em ${Math.round(audit.fundRatio * 100)}%).`;
      terminatedBroadcastContracts.unshift({
        ...contract,
        financialHealthStatus: 'rescindido',
        rescissionRiskPct: 100,
        terminatedYear: nextYear,
        terminatedMonth: 1,
        terminatedReason: reason,
        lastAuditNote: `CONTRATO RESCINDIDO na virada para ${nextYear}: ${reason}`,
      });
      delete nextBroadcastContracts[divId];
      if (div && league) {
        news.push({
          id: `news_tv_rollover_rescind_${nextYear}_${divId}`,
          year: nextYear,
          city: div.city,
          type: 'regulation',
          headline: `${contract.networkName} rescinde contrato de ${div.shortName} na abertura de ${nextYear}`,
          detail: `${reason} As cotas de transmissão foram suspensas até a liga fechar novo acordo.`,
        });
      }
      continue;
    }

    // Contrato renovado/vigente para o novo ano: paga cota anual a cada escola do grupo!
    for (const sc of Object.values(schools)) {
      if (sc.divisionId === divId) {
        sc.budget += contract.annualPayoutPerSchool;
      }
    }
    nextBroadcastContracts[divId] = {
      ...contract,
      financialHealthStatus: audit.status,
      rescissionRiskPct: audit.rescissionRiskPct,
      lastAuditNote: audit.auditNote,
    };
  }

  return {
    nextBroadcastContracts,
    terminatedBroadcastContracts: terminatedBroadcastContracts.slice(0, 40),
    news,
  };
}



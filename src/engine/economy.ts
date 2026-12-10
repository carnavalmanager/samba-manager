/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EconomyRegime, EconomyState, GameState, MarketNewsItem } from '../types/carnaval';

export const ECONOMY_REGIME_LABELS: Record<EconomyRegime, string> = {
  deflacao: 'Deflação / Queda de Preços',
  estavel: 'Inflação Controlada',
  moderada: 'Inflação Moderada',
  alta: 'Inflação Alta',
  crise: 'Crise Inflacionária',
};

export function classifyEconomyRegime(annualRatePct: number): EconomyRegime {
  if (annualRatePct < 1.5) return 'deflacao';
  if (annualRatePct < 5.5) return 'estavel';
  if (annualRatePct < 9.5) return 'moderada';
  if (annualRatePct < 14.0) return 'alta';
  return 'crise';
}

function computeMultipliersForRate(annualRatePct: number, priceIndex: number): {
  sponsorMultiplier: number;
  patronMultiplier: number;
} {
  // Em inflação baixa/estável o mercado investe forte; em alta/crise patrocinadores retraem ofertas
  let sponsorMultiplier = 1.0;
  if (annualRatePct < 1.5) {
    sponsorMultiplier = 1.12 - Math.max(0, -annualRatePct) * 0.02;
  } else if (annualRatePct < 5.5) {
    sponsorMultiplier = 1.06 + (4.0 - annualRatePct) * 0.015;
  } else if (annualRatePct < 9.5) {
    sponsorMultiplier = 0.98 - (annualRatePct - 5.5) * 0.025;
  } else if (annualRatePct < 14.0) {
    sponsorMultiplier = 0.86 - (annualRatePct - 9.5) * 0.032;
  } else {
    sponsorMultiplier = 0.70 - (annualRatePct - 14.0) * 0.028;
  }

  // Índice de preços corrige parcialmente o valor nominal, mas sem cobrir 100% em crise
  const nominalPassThrough = annualRatePct >= 9.5 ? 0.45 : 0.75;
  const effectiveSponsor = sponsorMultiplier * (1 + (priceIndex - 1) * nominalPassThrough);

  // Patronos/contraventores sofrem menos que marcas, mas também ajustam repasses em cenários extremos
  let patronBase = 1.0;
  if (annualRatePct < 1.5) patronBase = 1.08;
  else if (annualRatePct < 6.0) patronBase = 1.04;
  else if (annualRatePct < 10.0) patronBase = 0.96;
  else if (annualRatePct < 14.0) patronBase = 0.87;
  else patronBase = 0.76;

  const effectivePatron = patronBase * (1 + (priceIndex - 1) * 0.55);

  return {
    sponsorMultiplier: Number(Math.max(0.54, Math.min(1.85, effectiveSponsor)).toFixed(3)),
    patronMultiplier: Number(Math.max(0.68, Math.min(1.90, effectivePatron)).toFixed(3)),
  };
}

function buildEconomyHeadline(regime: EconomyRegime, rate: number): string {
  const rateTxt = `${rate >= 0 ? '+' : ''}${rate.toFixed(1)}%`;
  switch (regime) {
    case 'deflacao':
      return `Alívio econômico (${rateTxt}): materiais de barracão, plumas e aço ficam mais baratos.`;
    case 'estavel':
      return `Economia estável (${rateTxt}): ambiente favorável para investimentos e novos patrocínios.`;
    case 'moderada':
      return `Inflação moderada (${rateTxt}): custos sobem gradualmente e marcas ficam mais seletivas.`;
    case 'alta':
      return `Pressão inflacionária (${rateTxt}): barracão encarece e patrocinadores reduzem aportes.`;
    case 'crise':
      return `Crise inflacionária (${rateTxt}): disparada de preços ameaça escolas de menor caixa!`;
  }
}

export function createInitialEconomyState(_year = 2027): EconomyState {
  const annualRatePct = 4.5;
  const priceIndex = 1.0;
  const regime = classifyEconomyRegime(annualRatePct);
  const { sponsorMultiplier, patronMultiplier } = computeMultipliersForRate(
    annualRatePct,
    priceIndex
  );
  const headline = buildEconomyHeadline(regime, annualRatePct);
  return {
    annualRatePct,
    priceIndex,
    regime,
    trend: 'stable',
    sponsorMultiplier,
    patronMultiplier,
    cycleMomentum: 0.35,
    lastHeadline: headline,
  };
}

export function ensureEconomyState(state: GameState): GameState {
  if (state.economy) return state;
  return {
    ...state,
    economy: createInitialEconomyState(state.year),
  };
}

export function getEconomyState(state?: Pick<GameState, 'economy' | 'year'> | null): EconomyState {
  if (state?.economy) return state.economy;
  return createInitialEconomyState(state?.year ?? 2027);
}

export function getPriceIndex(state?: Pick<GameState, 'economy' | 'year'> | null): number {
  return getEconomyState(state).priceIndex;
}

/**
 * Reajusta qualquer preço/custo pelo índice inflacionário flutuante atual.
 */
export function applyInflationToCost(
  baseAmount: number,
  priceIndex: number,
  roundStep = 1000
): number {
  const raw = baseAmount * priceIndex;
  if (roundStep <= 1) return Math.max(1, Math.round(raw));
  return Math.max(roundStep, Math.round(raw / roundStep) * roundStep);
}

/**
 * Pequena flutuação mensal durante a preparação (preços sobem e descem suavemente).
 */
export function applyMonthlyInflationDrift(
  rawState: GameState,
  monthIndex: number
): { nextState: GameState; note: string | null } {
  const state = ensureEconomyState(rawState);
  const cur = state.economy!;

  // Reversão suave à média (5.2%) + momentum + ruído mensal
  const meanPull = (5.2 - cur.annualRatePct) * 0.06;
  const noise = (Math.random() - 0.5) * 1.1;
  const nextMomentum = Math.max(-1.6, Math.min(1.6, cur.cycleMomentum * 0.72 + (Math.random() - 0.5) * 0.65));
  const nextRate = Number(
    Math.max(-4.5, Math.min(20.5, cur.annualRatePct + meanPull + nextMomentum * 0.25 + noise)).toFixed(2)
  );

  // Variação mensal do índice de preços (1/12 da taxa anual)
  const monthlyFactor = 1 + nextRate / 100 / 12;
  const nextIndex = Number(Math.max(0.76, Math.min(2.45, cur.priceIndex * monthlyFactor)).toFixed(4));
  const nextRegime = classifyEconomyRegime(nextRate);
  const delta = nextRate - cur.annualRatePct;
  const trend: EconomyState['trend'] =
    delta > 0.2 ? 'rising' : delta < -0.2 ? 'falling' : 'stable';

  const { sponsorMultiplier, patronMultiplier } = computeMultipliersForRate(nextRate, nextIndex);
  const headline = buildEconomyHeadline(nextRegime, nextRate);

  const regimeChanged = nextRegime !== cur.regime;
  const addedNews: MarketNewsItem[] = [];
  let note: string | null = null;

  if (regimeChanged && monthIndex >= 2) {
    note = `Economia: ${ECONOMY_REGIME_LABELS[nextRegime]} (${nextRate >= 0 ? '+' : ''}${nextRate.toFixed(1)}% a.a., índice ${nextIndex.toFixed(2)}x).`;
    addedNews.push({
      id: `news_econ_${state.year}_${monthIndex}_${Date.now()}`,
      year: state.year,
      city: 'RJ',
      type: 'regulation',
      headline: `Cenário econômico muda: ${ECONOMY_REGIME_LABELS[nextRegime]}`,
      detail: `${headline} Índice de custos em ${nextIndex.toFixed(2)}x.`,
    });
  }

  return {
    nextState: {
      ...state,
      economy: {
        ...cur,
        annualRatePct: nextRate,
        priceIndex: nextIndex,
        regime: nextRegime,
        trend,
        sponsorMultiplier,
        patronMultiplier,
        cycleMomentum: Number(nextMomentum.toFixed(3)),
        lastHeadline: headline,
      },
      news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
    },
    note,
  };
}

/**
 * Virada anual de ciclo econômico: pode acelerar inflação, desacelerar ou gerar deflação,
 * garantindo que os preços subam e desçam de forma realista e desafiadora.
 */
export function rolloverAnnualInflation(
  rawState: GameState,
  nextYear: number
): { nextState: GameState; news: MarketNewsItem[] } {
  const state = ensureEconomyState(rawState);
  const cur = state.economy!;

  // Choque macroeconômico ocasional (22% de chance: boom ou crise/arrefecimento)
  const shockRoll = Math.random();
  let shock = 0;
  let shockLabel = '';
  if (shockRoll < 0.11) {
    // Dispara inflação (exceto se já estiver em crise extrema, aí reverte)
    if (cur.annualRatePct >= 15) {
      shock = -(4.5 + Math.random() * 4.5);
      shockLabel = 'Pacote de estabilização derruba a inflação e alivia o custo do Carnaval.';
    } else {
      shock = 4.2 + Math.random() * 5.2;
      shockLabel = 'Alta do dólar e insumos (aço, plumas, tecidos) pressiona os custos das escolas.';
    }
  } else if (shockRoll < 0.22) {
    // Arrefecimento / deflação
    shock = -(3.5 + Math.random() * 4.2);
    shockLabel = 'Queda nos insumos e incentivo ao setor cultural reduzem preços de barracão.';
  }

  const meanPull = (5.0 - cur.annualRatePct) * 0.28;
  const cycleWave = Math.sin(nextYear * 0.85) * 1.4;
  const randomDelta = (Math.random() - 0.5) * 3.0;
  const nextRate = Number(
    Math.max(-4.5, Math.min(20.5, cur.annualRatePct + meanPull + cycleWave + randomDelta + shock)).toFixed(2)
  );

  // Ajuste anual mais perceptível no índice (com âncora suave para não explodir ou zerar)
  const effectiveFactor = 1 + (nextRate / 100) * 0.55;
  let nextIndex = cur.priceIndex * effectiveFactor;
  if (nextIndex > 2.2) nextIndex -= (nextIndex - 2.2) * 0.25;
  if (nextIndex < 0.82) nextIndex += (0.82 - nextIndex) * 0.25;
  nextIndex = Number(Math.max(0.76, Math.min(2.45, nextIndex)).toFixed(4));

  const nextRegime = classifyEconomyRegime(nextRate);
  const trend: EconomyState['trend'] =
    nextRate > cur.annualRatePct + 0.5
      ? 'rising'
      : nextRate < cur.annualRatePct - 0.5
        ? 'falling'
        : 'stable';
  const { sponsorMultiplier, patronMultiplier } = computeMultipliersForRate(nextRate, nextIndex);
  const headline = shockLabel || buildEconomyHeadline(nextRegime, nextRate);

  const news: MarketNewsItem[] = [
    {
      id: `news_econ_yr_${nextYear}`,
      year: nextYear,
      city: 'RJ',
      type: 'regulation',
      headline: `Economia ${nextYear}: ${ECONOMY_REGIME_LABELS[nextRegime]} (${nextRate >= 0 ? '+' : ''}${nextRate.toFixed(1)}%)`,
      detail: `${headline} Custos em ${Math.round(nextIndex * 100)}% da base · Patrocínios em ${Math.round(sponsorMultiplier * 100)}%.`,
    },
  ];

  return {
    nextState: {
      ...state,
      economy: {
        annualRatePct: nextRate,
        priceIndex: nextIndex,
        regime: nextRegime,
        trend,
        sponsorMultiplier,
        patronMultiplier,
        cycleMomentum: Number((shock * 0.15 + (Math.random() - 0.5) * 0.8).toFixed(3)),
        lastHeadline: headline,
      },
    },
    news,
  };
}

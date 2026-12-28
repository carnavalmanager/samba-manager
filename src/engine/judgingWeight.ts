/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Division,
  DivisionId,
  GameState,
  JudgeArchetype,
  QuesitoId,
  School,
  SchoolJudgingWeightSummary,
} from '../types/carnaval';
import { computeQuadraProfile } from './aiBinaryEngine';
import { computeSchoolBoardEffects } from './schoolBoard';

export const JUDGE_ARCHETYPE_LABELS: Record<JudgeArchetype, string> = {
  tecnico_rigoroso: 'Cabine Técnica Rigorosa',
  tradicionalista: 'Cabine Tradicionalista',
  sensivel_arquibancada: 'Cabine Sensível à Arquibancada',
  alinhado_bastidores: 'Cabine Influenciada por Bastidores',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getFallbackInfluence(school: School): number {
  if (typeof school.politicalInfluence === 'number') {
    return clamp(school.politicalInfluence, 0, 100);
  }
  const titleBonus = Math.min(18, school.historicalTitles * 1.1 + school.accessTitles * 0.6);
  const ageBonus = Math.min(8, Math.max(0, (2026 - school.foundedYear) / 14));
  return clamp(Math.round(school.prestige * 0.62 + school.community * 0.14 + titleBonus + ageBonus), 25, 98);
}

/** Janela oficial de memória positiva dos jurados após boas notas na apuração */
export const JUDGE_GOOD_IMPRESSION_WINDOW_YEARS = 4;

/**
 * Calcula o PESO DA BANDEIRA da agremiação (0..100), usado pelos jurados para calibrar
 * o quanto "pesam a caneta" quando a escola sobe de divisão.
 * Bandeiras multicampeãs/tradicionais sofrem rigor mínimo; bandeiras leves/estreantes enfrentam caneta pesada.
 */
export function computeSchoolFlagWeight(school: School, year: number): number {
  const titleWeight = Math.min(36, school.historicalTitles * 4.5 + school.accessTitles * 1.6);
  const ageWeight = Math.min(14, Math.max(0, (year - school.foundedYear) / 6.5));
  const prestigeWeight = school.prestige * 0.42;
  const communityWeight = school.community * 0.14;
  return clamp(Math.round(titleWeight + ageWeight + prestigeWeight + communityWeight), 18, 100);
}

/**
 * Calcula a RELEVÂNCIA GERAL DA ESCOLA (18..100) sob o olhar das cabines de julgamento:
 * escolas grandes, tradicionais e multicampeãs entram na avenida sempre mais bem vistas pelos jurados.
 */
export function computeSchoolJudgingRelevance(
  school: School,
  division: Division,
  year: number,
  options?: {
    isHoldingMember?: boolean;
    sizeTier?: SchoolJudgingWeightSummary['sizeTier'];
  }
): { relevanceScore: number; relevanceGoodwillBonus: number } {
  const tierWeight =
    division.tier === 1
      ? 18
      : division.tier === 2
        ? 11
        : division.tier === 3
          ? 6
          : division.tier === 4
            ? 3
            : 1;
  const titlesWeight = Math.min(20, school.historicalTitles * 2.4 + school.accessTitles * 0.7);
  const ageWeight = Math.min(7, Math.max(0, (year - school.foundedYear) / 13));
  const sizeLift =
    options?.sizeTier === 'Gigante' ? 4 : options?.sizeTier === 'Grande' ? 2.5 : 0;

  const raw =
    school.prestige * 0.36 +
    titlesWeight +
    tierWeight +
    school.community * 0.14 +
    ageWeight +
    getFallbackInfluence(school) * 0.08 +
    (options?.isHoldingMember ? 7 : 0) +
    (school.patronId ? 3 : 0) +
    sizeLift;

  const relevanceScore = clamp(Math.round(raw), 18, 100);

  let relevanceGoodwillBonus = 0;
  if (relevanceScore >= 84) {
    relevanceGoodwillBonus = 1.55 + ((relevanceScore - 84) / 16) * 0.85; // 1.55..2.40
  } else if (relevanceScore >= 74) {
    relevanceGoodwillBonus = 0.85 + ((relevanceScore - 74) / 10) * 0.70; // 0.85..1.55
  } else if (relevanceScore >= 64) {
    relevanceGoodwillBonus = 0.25 + ((relevanceScore - 64) / 10) * 0.60; // 0.25..0.85
  }

  return {
    relevanceScore,
    relevanceGoodwillBonus: Number(relevanceGoodwillBonus.toFixed(2)),
  };
}

/**
 * Calcula a boa impressão acumulada pelos jurados nos últimos 4 Carnavais (`year - 4 .. year - 1`).
 * Escolas que tiraram boas notas recentemente entram na avenida bem vistas pelas cabines.
 */
export function computeJudgeGoodImpressionMemory(
  school: School,
  year: number,
  history?: GameState['history']
): {
  goodImpressionBonus: number;
  goodImpressionYearsCount: number;
  recentGoodYears: number[];
} {
  const byYear = new Map<number, number>(); // year -> raw strength (0.25..0.85)
  const minYear = year - JUDGE_GOOD_IMPRESSION_WINDOW_YEARS;

  // 1) Lê memória direta gravada na escola
  for (const entry of school.judgeGoodImpressionHistory ?? []) {
    if (entry.year >= minYear && entry.year < year) {
      byYear.set(entry.year, Math.max(byYear.get(entry.year) ?? 0, entry.bonusStrength));
    }
  }

  // 2) Complementa com o histórico oficial de apurações (retrocompatível com saves existentes!)
  for (const h of history ?? []) {
    if (h.year < minYear || h.year >= year) continue;
    const row = h.standings?.find((st) => st.schoolId === school.id);
    if (!row) continue;
    const totalSchools = Math.max(4, h.standings.length);
    const topCutoff = Math.max(3, Math.ceil(totalSchools * 0.35));
    const maxScore = h.standings[0]?.finalTotalTenths ?? row.finalTotalTenths;
    const gapFromTop = maxScore - row.finalTotalTenths;
    const earnedGoodGrades = row.rank <= topCutoff || gapFromTop <= 18;
    if (!earnedGoodGrades) continue;

    const rawStrength =
      row.rank === 1
        ? 0.85
        : row.rank <= 3
          ? 0.68
          : row.rank <= topCutoff
            ? 0.50
            : 0.38;
    byYear.set(h.year, Math.max(byYear.get(h.year) ?? 0, rawStrength));
  }

  if (byYear.size === 0) {
    return { goodImpressionBonus: 0, goodImpressionYearsCount: 0, recentGoodYears: [] };
  }

  let weightedSum = 0;
  const recentGoodYears: number[] = [];
  for (const [y, strength] of byYear.entries()) {
    const age = year - y; // 1..4
    const recencyWeight = age <= 1 ? 1.0 : age === 2 ? 0.8 : age === 3 ? 0.6 : 0.4;
    weightedSum += strength * recencyWeight;
    recentGoodYears.push(y);
  }
  recentGoodYears.sort((a, b) => b - a);

  return {
    goodImpressionBonus: Number(clamp(weightedSum * 0.92, 0, 1.75).toFixed(2)),
    goodImpressionYearsCount: recentGoodYears.length,
    recentGoodYears,
  };
}

/**
 * Avalia o quanto os jurados "pesam a caneta" sobre uma escola que subiu de grupo,
 * calibrado pelo peso da bandeira (títulos, tradição, prestígio e comunidade).
 */
export function evaluatePromotedSchoolFlagScrutiny(
  school: School,
  year: number,
  isHoldingMember: boolean
): {
  isPromotedUnderScrutiny: boolean;
  flagWeightScore: number;
  strengthPenalty: number; // 0 .. -2.35
  strictnessBoost: number; // 0 .. +0.24
  tierLabel: 'pesada' | 'media' | 'leve';
} {
  const flagWeightScore = computeSchoolFlagWeight(school, year);
  const tierLabel: 'pesada' | 'media' | 'leve' =
    flagWeightScore >= 76 ? 'pesada' : flagWeightScore >= 56 ? 'media' : 'leve';

  if (isHoldingMember) {
    return {
      isPromotedUnderScrutiny: false,
      flagWeightScore,
      strengthPenalty: 0,
      strictnessBoost: 0,
      tierLabel,
    };
  }

  const isFirstYearUp =
    school.lastSeasonMovement === 'promoted' || school.promotedToCurrentDivisionYear === year;
  const isSecondYearUp =
    !isFirstYearUp &&
    (school.promotedToCurrentDivisionYear === year - 1 ||
      (typeof school.seasonsInCurrentDivision === 'number' && school.seasonsInCurrentDivision === 1));

  if (!isFirstYearUp && !isSecondYearUp) {
    return {
      isPromotedUnderScrutiny: false,
      flagWeightScore,
      strengthPenalty: 0,
      strictnessBoost: 0,
      tierLabel,
    };
  }

  const yearMultiplier = isFirstYearUp ? 1.0 : 0.42;
  let basePenalty = 0;
  let baseStrictness = 0;

  if (flagWeightScore >= 76) {
    // Bandeira pesada/tradicional voltando ao grupo: jurados respeitam a história (rigor leve)
    basePenalty = -0.18;
    baseStrictness = 0.02;
  } else if (flagWeightScore >= 56) {
    // Bandeira intermediária: régua exigente de afirmação no novo grupo
    const frac = (76 - flagWeightScore) / 20; // 0..1
    basePenalty = -(0.55 + frac * 0.65); // -0.55 .. -1.20
    baseStrictness = 0.06 + frac * 0.07; // 0.06 .. 0.13
  } else {
    // Bandeira leve / estreante: jurados PESAM A CANETA com rigor severo nas cabines!
    const frac = clamp((56 - flagWeightScore) / 36, 0, 1);
    basePenalty = -(1.55 + frac * 0.80); // -1.55 .. -2.35
    baseStrictness = 0.15 + frac * 0.09; // 0.15 .. 0.24
  }

  return {
    isPromotedUnderScrutiny: true,
    flagWeightScore,
    strengthPenalty: Number((basePenalty * yearMultiplier).toFixed(2)),
    strictnessBoost: Number((baseStrictness * yearMultiplier).toFixed(3)),
    tierLabel,
  };
}

/**
 * Calcula o perfil completo de Peso Institucional nas Cabines de Julgamento
 * para TODAS as escolas de uma divisão, combinando:
 * - Prestígio, títulos históricos e tradição
 * - Consideração / moral na liga e relação com o presidente da liga
 * - Força da comunidade e mobilização de quadra
 * - Sócio-torcedor e base social organizada
 * - Porte real da escola (Gigante / Grande / Média / Emergente / Pequena)
 * - Influência com patronos (e risco de escrutínio se o patrono estiver sob investigação do MP)
 * - Participação na Holding Secreta da Elite (núcleo duro / membro / observação)
 */
export function computeDivisionJudgingWeights(
  division: Division,
  schools: Record<string, School>,
  context?: GameState
): Record<string, SchoolJudgingWeightSummary> {
  const year = context?.year ?? 2027;
  const divSchools = Object.values(schools).filter((s) => s.divisionId === division.id);
  const council = context?.councils?.[division.leagueId];
  const holding = council?.eliteHolding;
  const leaguePres = council?.president;
  const fundObligations = context?.divisionFunds?.[division.id]?.obligations;

  interface RawSchoolWeight {
    school: School;
    overallIndex: number;
    sizeTier: SchoolJudgingWeightSummary['sizeTier'];
    components: SchoolJudgingWeightSummary['components'];
    holdingStatus: SchoolJudgingWeightSummary['holdingStatus'];
    patronStatus: SchoolJudgingWeightSummary['patronStatus'];
    holdingCohesion: number;
    holdingPresAligned: boolean;
    patronPower: number;
    nominatedLeaguePres: boolean;
    activeSponsorsCount: number;
    socioMembers: number;
    socioLevel: number;
    goodImpressionBonus: number;
    goodImpressionYearsCount: number;
    flagWeightScore: number;
    promotedScrutinyPenalty: number;
    promotedScrutinyTier: 'pesada' | 'media' | 'leve';
    isPromotedUnderScrutiny: boolean;
    relevanceScore: number;
    relevanceGoodwillBonus: number;
  }

  const rawList: RawSchoolWeight[] = divSchools.map((school) => {
    const quadra = computeQuadraProfile(school, division, year);
    const activeSponsors = (school.sponsors ?? []).filter((sp) => sp.endYear >= year);

    // 1. Prestígio & Tradição Histórica (0..100)
    const titlesBoost = Math.min(20, school.historicalTitles * 2.2 + school.accessTitles * 0.9);
    const ageBoost = Math.min(10, Math.max(0, (year - school.foundedYear) / 9));
    const reigningBoost = school.lastRank === 1 && school.lastSeasonMovement === 'stayed' ? 6 : 0;
    const prestigeComp = clamp(
      Math.round(school.prestige * 0.72 + titlesBoost + ageBoost + reigningBoost),
      15,
      100
    );

    // 2. Consideração / Moral na Liga (0..100)
    const baseInfluence = getFallbackInfluence(school);
    const presRel = leaguePres?.relationsBySchool?.[school.id] ?? 55;
    const nominatedLeaguePres = Boolean(leaguePres?.nominatedBySchoolId === school.id);
    const ob = fundObligations?.[school.id];
    const complianceAdj =
      ob?.status === 'paid'
        ? 4
        : ob?.status === 'defaulted' || (school.financialCrisis && !school.financialCrisis.settled)
          ? -14
          : 0;
    const boardPoliticalDelta = computeSchoolBoardEffects(school).politicalInfluenceBonus;
    const considerationComp = clamp(
      Math.round(
        baseInfluence * 0.64 +
          presRel * 0.28 +
          (nominatedLeaguePres ? 11 : 0) +
          complianceAdj +
          boardPoliticalDelta
      ),
      10,
      100
    );

    // 3. Comunidade (0..100)
    const ensaiosLift = Math.min(10, school.preparation.ensaiosCount * 0.85);
    const quadraLift = (quadra.quadraLevel - 2) * 3.5;
    const communityComp = clamp(
      Math.round(school.community * 0.84 + ensaiosLift + quadraLift),
      15,
      100
    );

    // 4. Sócio-Torcedor & Base Social (0..100)
    const socioMembersFactor = Math.min(40, (quadra.socioMembers / 3200) * 40);
    const socioLevelFactor = quadra.socioLevel * 12; // 0..60
    const socioComp = clamp(
      Math.round(socioLevelFactor + socioMembersFactor + (quadra.socioLevel > 0 ? 5 : 0)),
      0,
      100
    );

    // 5. Porte da Escola (Gigante / Grande vs Emergente / Pequena) (0..100)
    const sizeComp = clamp(
      Math.round(quadra.sizeScore + Math.min(8, activeSponsors.length * 2.5)),
      12,
      100
    );

    // 6. Influência com Patronos (0..100) + Risco de Investigação do MP
    const patron = school.patronId ? context?.patrons?.[school.patronId] : undefined;
    let patronStatus: SchoolJudgingWeightSummary['patronStatus'] = 'none';
    let patronComp = 0;
    let patronPower = 0;
    if (patron) {
      const isInvestigated = Boolean(patron.investigatedUntilYear && patron.investigatedUntilYear >= year);
      if (isInvestigated) {
        patronStatus = 'investigated';
        patronComp = 18; // visibilidade negativa sob olhares do MP
        patronPower = -10;
      } else {
        patronStatus = 'active';
        patronPower = patron.influencePower;
        const fortunePart = clamp(((patron.fortune - 90_000_000) / 110_000_000) * 28, 6, 30);
        const powerPart = clamp((patron.influencePower / 28) * 70, 22, 70);
        patronComp = clamp(Math.round(powerPart + fortunePart), 28, 100);
      }
    }

    // 7. Participação na Holding Secreta da Elite (0..100 — "incaíveis" sempre com vantagem nas cabines!)
    let holdingStatus: SchoolJudgingWeightSummary['holdingStatus'] = 'none';
    let holdingComp = 0;
    const holdingCohesion = holding?.cohesion ?? 55;
    const holdingPresAligned = Boolean(holding?.presidentAligned);
    const holdingMember = holding?.members?.find((m) => m.schoolId === school.id);
    if (holdingMember) {
      holdingStatus = holdingMember.status;
      const statusBase =
        holdingMember.status === 'core' ? 96 : holdingMember.status === 'member' ? 88 : 76;
      const cohesionLift = Math.round(((holdingCohesion - 50) / 50) * 8);
      const presLift = holdingPresAligned ? 6 : 0;
      holdingComp = clamp(statusBase + cohesionLift + presLift, 70, 100);
    }

    // 8. Memória positiva dos jurados nos últimos 4 Carnavais + Rigor sobre recém-promovida + Relevância de escola grande
    const goodMemory = computeJudgeGoodImpressionMemory(school, year, context?.history);
    const promotedScrutiny = evaluatePromotedSchoolFlagScrutiny(
      school,
      year,
      holdingStatus !== 'none'
    );
    const { relevanceScore, relevanceGoodwillBonus } = computeSchoolJudgingRelevance(
      school,
      division,
      year,
      {
        isHoldingMember: holdingStatus !== 'none',
        sizeTier: quadra.sizeTier,
      }
    );

    const memoryIndexLift = Math.round(goodMemory.goodImpressionBonus * 5.2);
    const promotedIndexPenalty = Math.round(promotedScrutiny.strengthPenalty * 4.8);
    const relevanceIndexLift = Math.round(relevanceGoodwillBonus * 4.2);

    // Ponderação composta do peso institucional da escola (0..100)
    const weightedRaw =
      prestigeComp * 0.21 +
      considerationComp * 0.15 +
      communityComp * 0.14 +
      sizeComp * 0.14 +
      holdingComp * 0.18 +
      socioComp * 0.08 +
      (patronStatus === 'investigated' ? -8 : patronComp * 0.08) +
      memoryIndexLift +
      relevanceIndexLift +
      promotedIndexPenalty;

    const overallIndex = clamp(Math.round(weightedRaw), 10, 99);

    return {
      school,
      overallIndex,
      sizeTier: quadra.sizeTier,
      components: {
        prestige: prestigeComp,
        consideration: considerationComp,
        community: communityComp,
        socio: socioComp,
        size: sizeComp,
        patron: patronComp,
        holding: holdingComp,
      },
      holdingStatus,
      patronStatus,
      holdingCohesion,
      holdingPresAligned,
      patronPower,
      nominatedLeaguePres,
      activeSponsorsCount: activeSponsors.length,
      socioMembers: quadra.socioMembers,
      socioLevel: quadra.socioLevel,
      goodImpressionBonus: goodMemory.goodImpressionBonus,
      goodImpressionYearsCount: goodMemory.goodImpressionYearsCount,
      flagWeightScore: promotedScrutiny.flagWeightScore,
      promotedScrutinyPenalty: promotedScrutiny.strengthPenalty,
      promotedScrutinyTier: promotedScrutiny.tierLabel,
      isPromotedUnderScrutiny: promotedScrutiny.isPromotedUnderScrutiny,
      relevanceScore,
      relevanceGoodwillBonus,
    };
  });

  const avgIndex =
    rawList.length > 0
      ? rawList.reduce((acc, item) => acc + item.overallIndex, 0) / rawList.length
      : 52;

  const map: Record<string, SchoolJudgingWeightSummary> = {};

  for (const item of rawList) {
    const relativeDelta = Math.round(item.overallIndex - avgIndex);
    // Impacto base líquido na força dos quesitos (-2.6 a +3.4 pontos de força)
    // Combina vantagem relativa dentro da divisão (70%) + peso absoluto de camisa (30%)
    const relTerm = clamp(relativeDelta / 9.5, -2.2, 2.6);
    const absTerm = clamp((item.overallIndex - 52) / 36, -0.7, 0.9);
    const netStrengthBonus = Number(
      clamp(
        relTerm * 0.72 +
          absTerm * 0.48 +
          item.goodImpressionBonus * 0.45 +
          item.relevanceGoodwillBonus * 0.58 +
          item.promotedScrutinyPenalty * 0.55,
        -3.2,
        4.6
      ).toFixed(2)
    );

    let impactTier: SchoolJudgingWeightSummary['impactTier'];
    if (netStrengthBonus >= 1.45 || item.overallIndex >= 78 || item.relevanceScore >= 84) impactTier = 'dominante';
    else if (netStrengthBonus >= 0.45 || item.overallIndex >= 64 || item.relevanceScore >= 74) impactTier = 'forte';
    else if (netStrengthBonus <= -0.65 || item.overallIndex <= 42) impactTier = 'desafiador';
    else impactTier = 'equilibrado';

    const highlights: string[] = [];
    if (item.holdingStatus === 'core') {
      highlights.push(`Holding Secreta · Incaível (${item.holdingPresAligned ? 'Núcleo + Presidência' : 'Núcleo Duro'})`);
    } else if (item.holdingStatus === 'member') {
      highlights.push('Holding Secreta · Incaível');
    } else if (item.holdingStatus === 'probation') {
      highlights.push('Holding Secreta · Incaível (Observação)');
    }

    if (item.relevanceScore >= 76) {
      highlights.push(
        `Alta relevância (${item.relevanceScore}/100) · Sempre bem vista nas cabines`
      );
    }

    if (item.goodImpressionYearsCount > 0 && item.goodImpressionBonus >= 0.25) {
      highlights.push(
        `Boa impressão recente (${item.goodImpressionYearsCount} Carnaval(is) de destaque nos últimos 4 anos)`
      );
    }

    if (item.isPromotedUnderScrutiny && item.promotedScrutinyPenalty <= -0.5) {
      highlights.push(
        item.promotedScrutinyTier === 'leve'
          ? `Recém-promovida (bandeira ${item.flagWeightScore}/100 · caneta pesada nas cabines)`
          : `Recém-promovida (bandeira ${item.flagWeightScore}/100 · régua rigorosa)`
      );
    }

    if (item.patronStatus === 'active') {
      highlights.push(`Patrono influente (poder ${item.patronPower})`);
    } else if (item.patronStatus === 'investigated') {
      highlights.push('Patrono sob escrutínio do MP');
    }

    if (item.sizeTier === 'Gigante' || item.sizeTier === 'Grande') {
      highlights.push(`Porte ${item.sizeTier}`);
    } else if (item.sizeTier === 'Média-Grande' && item.overallIndex >= 68) {
      highlights.push(`Porte de peso (${item.sizeTier})`);
    } else if (item.sizeTier === 'Pequena' || item.sizeTier === 'Emergente') {
      highlights.push(`Porte ${item.sizeTier} (régua rigorosa)`);
    } else if (impactTier === 'desafiador') {
      highlights.push('Menor peso político no grupo (régua rigorosa)');
    }

    if (item.components.prestige >= 84) {
      highlights.push(`Alto prestígio (${item.school.prestige})`);
    }
    if (item.components.community >= 84) {
      highlights.push(`Comunidade pulsante (${item.school.community})`);
    }
    if (item.socioLevel >= 3) {
      highlights.push(`Sócio-torcedor forte (${item.socioMembers.toLocaleString('pt-BR')})`);
    }
    if (item.nominatedLeaguePres) {
      highlights.push('Presidência da liga aliada');
    }
    if (item.school.financialCrisis && !item.school.financialCrisis.settled) {
      highlights.push('Desgaste institucional por inadimplência');
    }

    if (highlights.length === 0) {
      highlights.push(`Porte ${item.sizeTier} · Peso equilibrado na divisão`);
    }

    let summary: string;
    if (item.isPromotedUnderScrutiny && item.promotedScrutinyPenalty <= -1.2) {
      summary = `Recém-promovida com bandeira de menor peso no grupo (${item.flagWeightScore}/100): os jurados tendem a pesar a caneta nas cabines, exigindo desfile técnico impecável para fugir da degola.`;
    } else if (impactTier === 'dominante') {
      summary = `Peso de camisa dominante na divisão (${item.overallIndex}/100, ${relativeDelta >= 0 ? `+${relativeDelta}` : relativeDelta} vs média). Tende a receber benefício da dúvida nas cabines tradicionais e de bastidores.`;
    } else if (impactTier === 'forte') {
      summary = `Forte respaldo institucional (${item.overallIndex}/100). Impõe respeito nas cabines, especialmente junto a jurados tradicionalistas e sensíveis à arquibancada.`;
    } else if (impactTier === 'desafiador') {
      summary = `Escola de menor peso político/porte no grupo (${item.overallIndex}/100, ${relativeDelta} vs média). Enfrenta régua mais rigorosa nas cabines, mas pode encantar jurados técnicos com desfile impecável.`;
    } else {
      summary = `Peso institucional equilibrado (${item.overallIndex}/100). O julgamento nas cabines depende prioritariamente da execução técnica e do calor da comunidade na pista.`;
    }

    map[item.school.id] = {
      overallIndex: item.overallIndex,
      relativeDelta,
      sizeTier: item.sizeTier,
      impactTier,
      netStrengthBonus,
      components: item.components,
      holdingStatus: item.holdingStatus,
      patronStatus: item.patronStatus,
      goodImpressionBonus: item.goodImpressionBonus,
      goodImpressionYearsCount: item.goodImpressionYearsCount,
      flagWeightScore: item.flagWeightScore,
      promotedScrutinyPenalty: item.promotedScrutinyPenalty,
      relevanceScore: item.relevanceScore,
      relevanceGoodwillBonus: item.relevanceGoodwillBonus,
      highlights: highlights.slice(0, 4),
      summary,
    };
  }

  return map;
}

/**
 * Define os arquétipos de cada cabine de julgamento (J1..J5) para um quesito específico.
 * Garante diversidade real de perfis: sempre existe pelo menos 1 cabine puramente técnica rigorosa,
 * mantendo o mérito da avenida vivo enquanto tradicão, arquibancada e bastidores disputam décimos!
 */
export function assignJudgeCabinArchetypes(
  divisionId: DivisionId,
  year: number,
  quesitoId: QuesitoId,
  judgeCount: number,
  holdingCohesion = 55,
  holdingPresAligned = false
): JudgeArchetype[] {
  const crowdQuesitos: QuesitoId[] = ['harmonia', 'samba_enredo', 'evolucao', 'bateria'];
  const craftQuesitos: QuesitoId[] = ['alegorias', 'fantasias', 'enredo', 'comissao_frente'];
  const isCrowdQ = crowdQuesitos.includes(quesitoId);
  const isCraftQ = craftQuesitos.includes(quesitoId);

  const archetypes: JudgeArchetype[] = [];
  const seedBase = hashSeed(`${divisionId}_${year}_${quesitoId}`);

  // Cabine de índice determinado pelo seed é SEMPRE técnica rigorosa (âncora de mérito!)
  const guaranteedTechIdx = seedBase % Math.max(1, judgeCount);

  for (let j = 0; j < judgeCount; j++) {
    if (j === guaranteedTechIdx) {
      archetypes.push('tecnico_rigoroso');
      continue;
    }

    const r = ((hashSeed(`${seedBase}_cabin_${j}`) % 1000) / 1000);
    // Probabilidades dinâmicas por tipo de quesito e força da holding na liga
    const backstageWeight =
      0.16 +
      (holdingCohesion >= 72 ? 0.05 : 0) +
      (holdingPresAligned ? 0.04 : 0);
    const crowdWeight = isCrowdQ ? 0.34 : isCraftQ ? 0.14 : 0.22;
    const tradWeight = quesitoId === 'mestre_sala_porta_bandeira' ? 0.34 : isCraftQ ? 0.28 : 0.24;

    if (r < backstageWeight) {
      archetypes.push('alinhado_bastidores');
    } else if (r < backstageWeight + crowdWeight) {
      archetypes.push('sensivel_arquibancada');
    } else if (r < backstageWeight + crowdWeight + tradWeight) {
      archetypes.push('tradicionalista');
    } else {
      archetypes.push('tecnico_rigoroso');
    }
  }

  return archetypes;
}

export interface JudgeCabinEvaluation {
  /** Ajuste de força específico desta cabine para este quesito (-3.6 a +4.2) */
  strengthDelta: number;
  /** Chance (0..0.38) de segurar uma nota 9,9 limítrofe para 10,0 pelo peso da escola */
  benefitOfDoubtProb: number;
  /** Chance (0..0.28) de apertar um 10,0 limítrofe para 9,9 (cobrança de gigante ou régua rígida p/ pequena) */
  strictnessPenaltyProb: number;
  /** Rótulo contextual curto para enriquecer justificativas de perda de décimos */
  justificationPrefix?: string;
}

/**
 * Calcula como UMA cabine específica (com seu próprio arquétipo psicológico)
 * reage ao peso institucional, porte, comunidade, sócio-torcedor, patrono e holding da escola.
 */
export function evaluateJudgeCabinAdjustment(params: {
  profile: SchoolJudgingWeightSummary;
  archetype: JudgeArchetype;
  quesitoId: QuesitoId;
  school: School;
  hasQuesitoIncident: boolean;
  isUnderprepared: boolean;
  isBrilliantParade: boolean;
}): JudgeCabinEvaluation {
  const { profile, archetype, quesitoId, school, hasQuesitoIncident, isUnderprepared, isBrilliantParade } =
    params;
  const c = profile.components;

  // Normaliza cada dimensão em torno de 50 (-1..+1)
  const nPrestige = (c.prestige - 55) / 45;
  const nConsider = (c.consideration - 52) / 48;
  const nCommunity = (c.community - 58) / 42;
  const nSocio = (c.socio - 32) / 68;
  const nSize = (c.size - 52) / 48;
  const nPatron =
    profile.patronStatus === 'investigated'
      ? -0.65
      : profile.patronStatus === 'active'
        ? (c.patron - 20) / 80
        : -0.05;
  const nHolding =
    profile.holdingStatus === 'core'
      ? 1.05
      : profile.holdingStatus === 'member'
        ? 0.78
        : profile.holdingStatus === 'probation'
          ? 0.45
          : -0.1;

  const isCrowdQ = ['harmonia', 'samba_enredo', 'evolucao', 'bateria'].includes(quesitoId);
  const isVisualQ = ['alegorias', 'fantasias', 'comissao_frente', 'enredo'].includes(quesitoId);
  const isFlagQ = quesitoId === 'mestre_sala_porta_bandeira';

  const isGiant =
    profile.sizeTier === 'Gigante' ||
    profile.sizeTier === 'Grande' ||
    (profile.sizeTier === 'Média-Grande' && profile.overallIndex >= 68) ||
    profile.impactTier === 'dominante';
  const isSmall =
    profile.sizeTier === 'Pequena' ||
    profile.sizeTier === 'Emergente' ||
    profile.impactTier === 'desafiador';

  let strengthDelta = 0;
  let benefitOfDoubtProb = 0;
  let strictnessPenaltyProb = 0;
  let justificationPrefix: string | undefined;

  if (archetype === 'tecnico_rigoroso') {
    strengthDelta =
      nCommunity * (isCrowdQ ? 0.9 : 0.35) +
      nPrestige * 0.42 +
      nSize * (isVisualQ ? 0.42 : 0.22) +
      (profile.patronStatus === 'investigated' ? -0.45 : 0);

    // "Encantamento da Zebra": escola pequena/emergente muito bem preparada arranca admiração técnica!
    if (isSmall && isBrilliantParade && !hasQuesitoIncident) {
      strengthDelta += 1.45;
      benefitOfDoubtProb = 0.20;
    } else if (isGiant && !hasQuesitoIncident) {
      // Escolas grandes são bem vistas mesmo nas cabines técnicas (caneta mais comedida)
      benefitOfDoubtProb = clamp(0.08 + Math.max(0, nPrestige) * 0.10, 0.05, 0.20);
    }
  } else if (archetype === 'tradicionalista') {
    strengthDelta =
      nPrestige * (isFlagQ ? 1.65 : 1.38) +
      nSize * (isVisualQ ? 1.25 : 0.95) +
      nCommunity * (isCrowdQ ? 1.05 : 0.55) +
      nSocio * 0.45 +
      nConsider * 0.50 +
      nHolding * 0.55;

    if (isGiant && !hasQuesitoIncident) {
      benefitOfDoubtProb = clamp(
        0.16 + Math.max(0, nPrestige) * 0.16 + (profile.relativeDelta > 6 ? 0.08 : 0) - (isUnderprepared ? 0.06 : 0),
        0.08,
        0.38
      );
    } else if (isSmall) {
      if (isBrilliantParade && !hasQuesitoIncident) {
        strengthDelta += 0.65;
      } else {
        strengthDelta -= 0.55;
        strictnessPenaltyProb = 0.16;
        justificationPrefix = 'Régua tradicional rigorosa para agremiação em ascensão';
      }
    }
  } else if (archetype === 'sensivel_arquibancada') {
    strengthDelta =
      nCommunity * (isCrowdQ ? 1.85 : 1.1) +
      nSocio * (isCrowdQ ? 1.15 : 0.75) +
      nSize * 0.5 +
      nPrestige * 0.55;

    if ((c.community >= 82 || c.socio >= 65) && !hasQuesitoIncident) {
      benefitOfDoubtProb = clamp(0.14 + Math.max(0, nCommunity) * 0.16 + Math.max(0, nSocio) * 0.1, 0, 0.34);
    } else if (c.community < 62 && c.socio < 25) {
      strictnessPenaltyProb = 0.14;
      justificationPrefix = 'Baixo calor popular na passagem diante da cabine';
    }
  } else {
    // 'alinhado_bastidores': fortemente influenciado por Holding Secreta, Patrono, Moral e Presidência da Liga
    strengthDelta =
      nHolding * 2.35 +
      nPatron * 1.35 +
      nConsider * 1.15 +
      nSize * 0.65 +
      nPrestige * 0.45 +
      nSocio * 0.25;

    if (profile.patronStatus === 'investigated' && profile.holdingStatus === 'none') {
      strengthDelta -= 0.85;
      strictnessPenaltyProb = 0.24;
      justificationPrefix = 'Julgamento sob forte escrutínio institucional';
    } else if (
      (profile.holdingStatus !== 'none' ||
        profile.patronStatus === 'active' ||
        c.consideration >= 78) &&
      !hasQuesitoIncident
    ) {
      const holdingBoost =
        profile.holdingStatus === 'core'
          ? 0.34
          : profile.holdingStatus === 'member'
            ? 0.28
            : profile.holdingStatus === 'probation'
              ? 0.20
              : 0;
      const patronBoost = profile.patronStatus === 'active' ? 0.1 : 0;
      benefitOfDoubtProb = clamp(0.08 + holdingBoost + patronBoost + Math.max(0, nConsider) * 0.08, 0, 0.52);
    } else if (isSmall && profile.holdingStatus === 'none' && profile.patronStatus === 'none') {
      strengthDelta -= 0.7;
      strictnessPenaltyProb = 0.18;
      justificationPrefix = 'Rigidez elevada da cabine com agremiação de menor peso político';
    }
  }

  // 1) BOA IMPRESSÃO NOS ÚLTIMOS 4 CARNAVAIS: escolas que tiraram boas notas recentemente entram bem vistas nas cabines!
  const goodImp = profile.goodImpressionBonus ?? 0;
  if (goodImp > 0) {
    const archetypeMult =
      archetype === 'tecnico_rigoroso'
        ? 0.68
        : archetype === 'tradicionalista'
          ? 1.05
          : 0.92;
    strengthDelta += goodImp * archetypeMult;
    if (!hasQuesitoIncident) {
      benefitOfDoubtProb = clamp(benefitOfDoubtProb + goodImp * 0.075, 0, 0.54);
    }
  }

  // 1b) RELEVÂNCIA E PORTE DE ESCOLA GRANDE: escolas de maior relevância são SEMPRE mais bem vistas pelos jurados!
  const relScore = profile.relevanceScore ?? profile.overallIndex;
  const relGoodwill = profile.relevanceGoodwillBonus ?? 0;
  if (relGoodwill > 0) {
    const relArchMult =
      archetype === 'tradicionalista'
        ? 1.15
        : archetype === 'alinhado_bastidores'
          ? 1.10
          : archetype === 'sensivel_arquibancada'
            ? 0.95
            : 0.72;
    const prepScale = isUnderprepared && profile.holdingStatus === 'none' ? 0.58 : 1.0;
    strengthDelta += relGoodwill * relArchMult * prepScale;

    if (relScore >= 76 && !hasQuesitoIncident) {
      const relDoubtBoost = clamp(((relScore - 74) / 26) * 0.22, 0.06, 0.24);
      benefitOfDoubtProb = clamp(benefitOfDoubtProb + relDoubtBoost * prepScale, 0, 0.58);
    }
    if (relScore >= 82) {
      strictnessPenaltyProb *= 0.35;
    } else if (relScore >= 74) {
      strictnessPenaltyProb *= 0.60;
    }
  }

  // 2) CANETA PESADA COM ESCOLA RECÉM-PROMOVIDA (calibrada pelo peso da bandeira):
  const promPen = profile.promotedScrutinyPenalty ?? 0;
  if (promPen < 0 && profile.holdingStatus === 'none') {
    const penMult =
      archetype === 'tradicionalista'
        ? 1.15
        : archetype === 'alinhado_bastidores'
          ? 1.10
          : archetype === 'tecnico_rigoroso'
            ? 0.85
            : 0.72;
    strengthDelta += promPen * penMult;
    const strictAdd = Math.min(0.24, Math.abs(promPen) * 0.095);
    strictnessPenaltyProb = clamp(strictnessPenaltyProb + strictAdd, 0, 0.34);
    if (!justificationPrefix && Math.abs(promPen) >= 0.75) {
      justificationPrefix =
        (profile.flagWeightScore ?? 50) < 56
          ? 'Caneta pesada das cabines sobre bandeira recém-promovida'
          : 'Régua exigente de afirmação para escola recém-promovida';
    }
  }

  // 3) ESCOLAS DA HOLDING ("INCAÍVEIS"): sempre têm vantagem consistente nas cabines sem inflar todas para nota máxima artificial
  if (profile.holdingStatus !== 'none' && profile.holdingStatus !== 'ousted_consideration') {
    const holdingFloorLift =
      profile.holdingStatus === 'core' ? 1.15 : profile.holdingStatus === 'member' ? 0.90 : 0.62;
    strengthDelta += holdingFloorLift;
    benefitOfDoubtProb = Math.max(
      benefitOfDoubtProb,
      profile.holdingStatus === 'core' ? 0.24 : profile.holdingStatus === 'member' ? 0.19 : 0.14
    );
    strictnessPenaltyProb = profile.holdingStatus === 'probation' ? Math.min(strictnessPenaltyProb, 0.04) : 0.01;
  }

  // Ancora o ajuste pela diferença relativa dentro da divisão para evitar inflação geral de notas
  const relAnchor = clamp(profile.relativeDelta / 24, -0.8, 0.85);
  const finalDelta = clamp(strengthDelta * 0.78 + relAnchor * 0.48, -3.4, 3.6);

  return {
    strengthDelta: Number(finalDelta.toFixed(2)),
    benefitOfDoubtProb:
      hasQuesitoIncident && profile.holdingStatus === 'none'
        ? 0
        : clamp(benefitOfDoubtProb * 0.72, 0, 0.34),
    strictnessPenaltyProb: clamp(strictnessPenaltyProb, 0, 0.34),
    justificationPrefix,
  };
}

export interface MaxScoreGateEvaluation {
  /** Índice composto 0..100 do merecimento real da nota 10,0 nesta cabine */
  readinessIndex: number;
  /** Probabilidade (0.04..0.96) de uma nota 10,0 sorteada ser efetivamente CONFIRMADA pela cabine */
  confirmTenProb: number;
  /** Probabilidade (0..0.34) de uma nota 9,9 limítrofe subir para 10,0 pelo conjunto da obra */
  upgradeNineNineProb: number;
  /** Justificativa contextual realista quando a cabine segura o 10,0 em 9,9 */
  withholdReason: string;
}

/**
 * Crivo inteligente, vivo e realista da NOTA MÁXIMA (10,0) nas cabines de julgamento.
 * Ao decidir conceder ou segurar um 10,0, cada cabine pondera dinamicamente os 5 pilares reais do Carnaval:
 *  1) O desfile na avenida (execução do quesito, barracão/fantasias/ensaios, ausência de falhas e impacto na pista)
 *  2) Segmentos renomados (reputação, títulos e maestria técnica do profissional responsável pelo quesito)
 *  3) Tamanho / porte da escola (Gigante / Grande vs Média / Pequena, relevância e força de comunidade)
 *  4) Tradição e peso da bandeira (títulos históricos, idade, prestígio e boa impressão recente)
 *  5) Participação na Holding Secreta (peso político de bastidores conforme o arquétipo da cabine)
 */
export function evaluateMaxScoreEligibility(params: {
  profile?: SchoolJudgingWeightSummary;
  archetype: JudgeArchetype;
  school: School;
  tier: number;
  baseQuesitoStrength: number;
  segmentMasteryRating: number;
  segmentReputation: number;
  hasQuesitoIncident: boolean;
  hasMajorTrackFailure: boolean;
  isUnderprepared: boolean;
  isBrilliantParade: boolean;
  isArrebatador: boolean;
  prepAvg: number;
  ensaiosCount: number;
}): MaxScoreGateEvaluation {
  const {
    profile,
    archetype,
    school,
    tier,
    baseQuesitoStrength,
    segmentMasteryRating,
    segmentReputation,
    hasQuesitoIncident,
    hasMajorTrackFailure,
    isUnderprepared,
    isBrilliantParade,
    isArrebatador,
    prepAvg,
    ensaiosCount,
  } = params;

  // Referência de excelência da pista ajustada pela divisão (Especial exige sarrafo altíssimo; grupos inferiores são relativos)
  const tierParadeRef = Math.max(48, 90 - (tier - 1) * 7.2);

  // 1) PILAR DESFILE (0..100): execução real do quesito + acabamento do barracão + ensaios + clima na avenida
  const execScore = clamp(52 + (baseQuesitoStrength - tierParadeRef) * 3.4, 8, 100);
  const prepComponent = clamp((prepAvg - 54) * 1.9 + Math.min(10, ensaiosCount) * 2.2, 10, 100);
  let paradeScore = execScore * 0.68 + prepComponent * 0.32;
  if (isBrilliantParade) paradeScore += 9;
  if (isArrebatador) paradeScore += 7;
  if (hasMajorTrackFailure) paradeScore -= 14;
  if (isUnderprepared) paradeScore -= 18;
  if (hasQuesitoIncident) paradeScore -= 34;
  paradeScore = clamp(paradeScore, 5, 100);

  // 2) PILAR SEGMENTOS RENOMADOS (0..100): renome + maestria técnica na avenida
  const segTierOffset = (tier - 1) * 5.2;
  const segCombined = segmentMasteryRating * 0.62 + segmentReputation * 0.38 + segTierOffset;
  const segmentScore = clamp((segCombined - 53) * 2.25, 10, 100);

  // 3) PILAR TAMANHO / PORTE DA ESCOLA (0..100): Gigante/Grande vs Média/Pequena + relevância + massa
  const sizeTierBase =
    profile?.sizeTier === 'Gigante'
      ? 96
      : profile?.sizeTier === 'Grande'
        ? 85
        : profile?.sizeTier === 'Média-Grande'
          ? 72
          : profile?.sizeTier === 'Média'
            ? 58
            : profile?.sizeTier === 'Emergente'
              ? 44
              : 34;
  const relevanceBase = profile?.relevanceScore ?? school.prestige;
  const sizeScore = clamp(
    sizeTierBase * 0.52 + relevanceBase * 0.32 + (profile?.components.community ?? school.community) * 0.16,
    18,
    100
  );

  // 4) PILAR TRADIÇÃO (0..100): títulos históricos, antiguidade, prestígio, peso da bandeira e memória recente
  const titlesFactor = Math.min(34, school.historicalTitles * 4.2 + school.accessTitles * 1.6);
  const ageFactor = Math.min(16, Math.max(0, (2027 - school.foundedYear) / 5.5));
  const memoryFactor = Math.min(10, (profile?.goodImpressionBonus ?? 0) * 6);
  const promotedDrag = Math.max(-16, (profile?.promotedScrutinyPenalty ?? 0) * 7.5);
  const traditionScore = clamp(
    school.prestige * 0.48 + titlesFactor + ageFactor + memoryFactor + promotedDrag,
    15,
    100
  );

  // 5) PILAR HOLDING SECRETA (0..100): cúpula dominante vs fora da Holding
  const holdingScore =
    profile?.holdingStatus === 'core'
      ? 98
      : profile?.holdingStatus === 'member'
        ? 87
        : profile?.holdingStatus === 'probation'
          ? 72
          : profile?.patronStatus === 'active'
            ? 58
            : 34;

  // Cada arquétipo de cabine pesa os 5 pilares de forma viva e distinta!
  let wParade = 0.42;
  let wSegment = 0.22;
  let wSize = 0.14;
  let wTradition = 0.12;
  let wHolding = 0.10;

  if (archetype === 'tecnico_rigoroso') {
    wParade = 0.50;
    wSegment = 0.27;
    wSize = 0.10;
    wTradition = 0.08;
    wHolding = 0.05;
  } else if (archetype === 'tradicionalista') {
    wParade = 0.34;
    wSegment = 0.21;
    wSize = 0.17;
    wTradition = 0.20;
    wHolding = 0.08;
  } else if (archetype === 'sensivel_arquibancada') {
    wParade = 0.45;
    wSegment = 0.18;
    wSize = 0.19;
    wTradition = 0.12;
    wHolding = 0.06;
  } else {
    // alinhado_bastidores
    wParade = 0.30;
    wSegment = 0.18;
    wSize = 0.15;
    wTradition = 0.12;
    wHolding = 0.25;
  }

  let readiness =
    paradeScore * wParade +
    segmentScore * wSegment +
    sizeScore * wSize +
    traditionScore * wTradition +
    holdingScore * wHolding;

  // Em divisões de acesso/bairros (tier >= 2), os jurados calibram o porte e a tradição relativamente ao nível da divisão!
  if (tier >= 2) {
    const tierStatureRelief = Math.min(13, (tier - 1) * 4.2);
    readiness = readiness * 0.86 + paradeScore * 0.14 + tierStatureRelief;
  }

  // Sem desfile forte, nem escola gigante gabarita todas as cabines; com incidente no quesito, o 10,0 despenca!
  if (hasQuesitoIncident) {
    readiness = Math.min(readiness, 44);
  } else if (isUnderprepared && profile?.holdingStatus === 'none') {
    readiness = Math.min(readiness, 58);
  }

  // "Zebra brilhante": escola menor que faz desfile antológico com segmento afinado conquista a cabine técnica/arquibancada!
  if (
    !hasQuesitoIncident &&
    isBrilliantParade &&
    paradeScore >= 82 &&
    (archetype === 'tecnico_rigoroso' || archetype === 'sensivel_arquibancada')
  ) {
    readiness += 6;
  }

  const readinessIndex = clamp(Math.round(readiness), 5, 99);

  // Curva sigmoide realista para confirmação do 10,0:
  //  - readiness ~92 (Gigante + Holding + Segmento Renomado + Desfile impecável): ~91% confirma 10,0
  //  - readiness ~82 (Escola grande bem preparada + bom segmento): ~80% confirma 10,0
  //  - readiness ~70 (Escola média com bom desfile): ~58% confirma 10,0
  //  - readiness ~58 (Escola emergente/pequena ou segmento comum): ~31% confirma 10,0
  //  - readiness ~42 (Desfile irregular ou incidente): ~9% confirma 10,0
  let confirmTenProb = 1 / (1 + Math.exp(-(readinessIndex - 66.5) / 10.5));
  if (hasQuesitoIncident) {
    confirmTenProb = Math.min(confirmTenProb, profile?.holdingStatus === 'core' ? 0.18 : 0.08);
  }
  confirmTenProb = clamp(confirmTenProb, 0.05, 0.94);

  // Chance de um 9,9 limítrofe ser premiado com 10,0 pelo peso do conjunto (só se o desfile não teve falha!)
  let upgradeNineNineProb = 0;
  if (!hasQuesitoIncident && !isUnderprepared && readinessIndex >= 72) {
    upgradeNineNineProb = clamp(((readinessIndex - 70) / 30) * 0.30, 0.04, 0.32);
    if (profile?.holdingStatus === 'core' && archetype === 'alinhado_bastidores') {
      upgradeNineNineProb = Math.min(0.36, upgradeNineNineProb + 0.06);
    }
  }

  // Identifica o fator mais fraco para gerar justificativa autêntica quando o jurado segura o 10,0 em 9,9
  let withholdReason = 'Cabine exigiu excelência absoluta para conceder a nota máxima neste quesito';
  if (hasQuesitoIncident) {
    withholdReason = 'Intercorrência visível na passagem impediu a concessão da nota máxima';
  } else if (isUnderprepared || paradeScore < 65) {
    withholdReason = 'Acabamento e preparo da passagem ficaram abaixo do sarrafo de nota máxima';
  } else if (segmentScore < 62) {
    withholdReason = 'Execução do segmento ainda sem a assinatura de excelência exigida para o 10,0';
  } else if (sizeScore < 55 || traditionScore < 55) {
    withholdReason = 'Régua rigorosa da cabine com agremiação de menor porte e tradição na divisão';
  } else if (archetype === 'tecnico_rigoroso') {
    withholdReason = 'Cabine técnica detectou detalhe milimétrico que impediu o 10,0 absoluto';
  }

  return {
    readinessIndex,
    confirmTenProb: Number(confirmTenProb.toFixed(3)),
    upgradeNineNineProb: Number(upgradeNineNineProb.toFixed(3)),
    withholdReason,
  };
}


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
    const considerationComp = clamp(
      Math.round(baseInfluence * 0.64 + presRel * 0.28 + (nominatedLeaguePres ? 11 : 0) + complianceAdj),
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

    // 8. Memória positiva dos jurados nos últimos 4 Carnavais + Rigor sobre recém-promovida pelo peso da bandeira
    const goodMemory = computeJudgeGoodImpressionMemory(school, year, context?.history);
    const promotedScrutiny = evaluatePromotedSchoolFlagScrutiny(
      school,
      year,
      holdingStatus !== 'none'
    );

    const memoryIndexLift = Math.round(goodMemory.goodImpressionBonus * 5.2);
    const promotedIndexPenalty = Math.round(promotedScrutiny.strengthPenalty * 4.8);

    // Ponderação composta do peso institucional da escola (0..100)
    const weightedRaw =
      prestigeComp * 0.21 +
      considerationComp * 0.16 +
      communityComp * 0.15 +
      sizeComp * 0.13 +
      holdingComp * 0.19 +
      socioComp * 0.08 +
      (patronStatus === 'investigated' ? -8 : patronComp * 0.08) +
      memoryIndexLift +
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
        relTerm * 0.76 +
          absTerm * 0.52 +
          item.goodImpressionBonus * 0.45 +
          item.promotedScrutinyPenalty * 0.55,
        -3.2,
        4.0
      ).toFixed(2)
    );

    let impactTier: SchoolJudgingWeightSummary['impactTier'];
    if (netStrengthBonus >= 1.45 || item.overallIndex >= 78) impactTier = 'dominante';
    else if (netStrengthBonus >= 0.45 || item.overallIndex >= 64) impactTier = 'forte';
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

    if (item.goodImpressionYearsCount > 0 && item.goodImpressionBonus >= 0.25) {
      highlights.push(
        `Bem vista pelos jurados (${item.goodImpressionYearsCount} Carnaval(is) de destaque nos últimos 4 anos)`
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
      nPrestige * 0.25 +
      nSize * (isVisualQ ? 0.3 : 0.05) +
      (profile.patronStatus === 'investigated' ? -0.45 : 0);

    // "Encantamento da Zebra": escola pequena/emergente muito bem preparada arranca admiração técnica!
    if (isSmall && isBrilliantParade && !hasQuesitoIncident) {
      strengthDelta += 1.65;
      benefitOfDoubtProb = 0.22;
    } else if (isGiant && isUnderprepared && profile.holdingStatus === 'none') {
      strengthDelta -= 1.25;
      strictnessPenaltyProb = 0.22;
      justificationPrefix = 'Cobrança técnica elevada pelo porte da escola';
    }
  } else if (archetype === 'tradicionalista') {
    strengthDelta =
      nPrestige * (isFlagQ ? 1.55 : 1.25) +
      nSize * (isVisualQ ? 1.15 : 0.85) +
      nCommunity * (isCrowdQ ? 1.05 : 0.55) +
      nSocio * 0.45 +
      nConsider * 0.45 +
      nHolding * 0.55;

    if (isGiant && !hasQuesitoIncident && !isUnderprepared) {
      benefitOfDoubtProb = clamp(
        0.12 + nPrestige * 0.16 + (profile.relativeDelta > 8 ? 0.07 : 0),
        0,
        0.34
      );
    } else if (isGiant && isUnderprepared && profile.holdingStatus === 'none') {
      strengthDelta -= 1.05;
      strictnessPenaltyProb = 0.2;
      justificationPrefix = 'Exigência tradicional incompatível com acabamento apresentado';
    } else if (isSmall) {
      if (isBrilliantParade && !hasQuesitoIncident) {
        strengthDelta += 0.7;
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

  // 3) ESCOLAS DA HOLDING ("INCAÍVEIS"): sempre têm vantagem decisiva nas cabines com as melhores notas, fugindo das últimas colocações!
  if (profile.holdingStatus !== 'none' && profile.holdingStatus !== 'ousted_consideration') {
    const holdingFloorLift =
      profile.holdingStatus === 'core' ? 1.75 : profile.holdingStatus === 'member' ? 1.45 : 1.05;
    strengthDelta += holdingFloorLift;
    benefitOfDoubtProb = Math.max(
      benefitOfDoubtProb,
      profile.holdingStatus === 'core' ? 0.42 : profile.holdingStatus === 'member' ? 0.35 : 0.26
    );
    strictnessPenaltyProb = profile.holdingStatus === 'probation' ? Math.min(strictnessPenaltyProb, 0.02) : 0;
  }

  // Ancora o ajuste pela diferença relativa dentro da divisão para evitar inflação geral de notas
  const relAnchor = clamp(profile.relativeDelta / 22, -0.85, 0.95);
  const finalDelta = clamp(strengthDelta + relAnchor * 0.55, -3.8, 5.2);

  return {
    strengthDelta: Number(finalDelta.toFixed(2)),
    benefitOfDoubtProb: hasQuesitoIncident && profile.holdingStatus === 'none' ? 0 : clamp(benefitOfDoubtProb, 0, 0.55),
    strictnessPenaltyProb: clamp(strictnessPenaltyProb, 0, 0.34),
    justificationPrefix,
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Division,
  EnredoOption,
  Professional,
  SambaCandidate,
  School,
} from '../types/carnaval';
import { applyInflationToCost } from './economy';

export interface DirectorSambaDecision {
  chosen: SambaCandidate;
  runnerUp: SambaCandidate | null;
  margin: number;
  directorName: string;
  directorOverall: number;
  isInterim: boolean;
  supportCost: number;
  rationale: string;
  headline: string;
  detail: string;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Motor inteligente do Diretor de Carnaval (IA) para escolha do Samba-Enredo campeão.
 * Usado automaticamente quando o presidente não escolhe diretamente a parceria na final,
 * quando delega a decisão ao Diretor de Carnaval, e para todas as escolas controladas pela IA.
 *
 * Avalia de forma viva e competitiva:
 * 1. Perfil do Enredo (afro/folclórico/homenagem vs histórico/crítico vs patrocinado/cultural);
 * 2. Qualidade técnica das obras (melodia, letra, empolgação e equilíbrio entre quesitos);
 * 3. Disputa interna da escola (calor da quadra/comunidade, caixa/crise, pressão por acesso/permanência,
 *    recomendação do carnavalesco, bastidores de patrono e nível técnico do próprio Diretor de Carnaval).
 */
export function chooseSambaByCarnavalDirector(params: {
  school: School;
  division: Division;
  year: number;
  candidates: SambaCandidate[];
  enredo: EnredoOption | null;
  professionals?: Record<string, Professional>;
  recommendedSambaId?: string | null;
  priceIndex?: number;
  isAutomatic?: boolean;
}): DirectorSambaDecision | null {
  const {
    school,
    division,
    year,
    candidates,
    enredo,
    professionals,
    recommendedSambaId,
    priceIndex = 1,
    isAutomatic = true,
  } = params;

  if (!candidates || candidates.length === 0) return null;

  const schoolPros = professionals
    ? Object.values(professionals).filter((p) => p.schoolId === school.id)
    : [];
  const hiredDirector = schoolPros.find((p) => p.role === 'diretor_carnaval');
  const hiredCarnavalesco = schoolPros.find((p) => p.role === 'carnavalesco');
  const hiredMestre = schoolPros.find((p) => p.role === 'mestre_bateria');

  const directorName = hiredDirector?.name ?? 'Comissão Interina de Carnaval';
  const directorOverall = hiredDirector?.overall ?? 64;
  const isInterim = !hiredDirector;

  // Contexto competitivo e financeiro da agremiação
  const isCompensatoryDanger = (division.regulation.compensatoryRelegationAdded ?? 0) > 0;
  const isSurvivalMode =
    school.lastSeasonMovement === 'promoted' ||
    school.lastRank >= Math.max(4, division.regulation.targetSchoolCount - 3) ||
    (isCompensatoryDanger && school.prestige < 78);
  const isTitleOrBounceContender =
    school.lastRank <= 3 ||
    school.lastSeasonMovement === 'relegated' ||
    (division.tier === 1 && school.prestige >= 84);
  const tightBudget =
    Boolean(school.financialCrisis && !school.financialCrisis.settled) ||
    school.budget < division.baseBudget * 0.22;

  // Perfil temático do enredo
  const cat = enredo?.category ?? 'cultural';
  const isSponsored = cat === 'patrocinado' || (enredo?.sponsorshipBonus ?? 0) > 0;
  const isPoeticTheme = cat === 'historico' || cat === 'critico';
  const isChaoTheme = cat === 'afro' || cat === 'homenagem' || cat === 'folclorico';

  // Pesos base definidos pelo perfil do enredo
  let wMelodia = 1.16;
  let wLetra = 1.1;
  let wQuadra = 1.04;

  if (isSponsored) {
    // Enredo patrocinado precisa de letra fiel ao briefing e refrão forte para conquistar a quadra
    wLetra = 1.24;
    wQuadra = 1.18;
    wMelodia = 1.06;
  } else if (isPoeticTheme) {
    // Enredo histórico/crítico cobra leitura clara de enredo e melodia firme
    wLetra = 1.28;
    wMelodia = 1.16;
    wQuadra = 0.92;
  } else if (isChaoTheme) {
    // Enredo afro/folclórico/homenagem explode no canto da comunidade e balanço de melodia
    wQuadra = 1.26;
    wMelodia = 1.2;
    wLetra = 0.96;
  }

  // Ajuste pela situação interna da escola na temporada
  if (isSurvivalMode) {
    wQuadra += 0.22; // Chão e canto da comunidade salvam em ano de pressão contra o descenso
    wMelodia += 0.06;
  } else if (isTitleOrBounceContender) {
    wMelodia += 0.1;
    wLetra += 0.1;
  }

  // Comunidade forte pressiona a final na quadra
  if (school.community >= 86) {
    wQuadra += 0.1;
  }
  // Bateria de elite valoriza melodia de fácil andamento e bossas
  if ((hiredMestre?.overall ?? 70) >= 85) {
    wMelodia += 0.08;
  }

  // Diretor menos experiente tende a se empolgar mais com a torcida na quadra e menos com equilíbrio técnico
  const directorSkillFactor = Math.max(0, Math.min(1, (directorOverall - 55) / 40));
  const imbalancePenaltyWeight = 0.08 + directorSkillFactor * 0.24; // 0.08..0.32
  const hypeBias = (1 - directorSkillFactor) * 0.14; // diretores mais crus caem mais no calor da quadra
  const noiseAmplitude = 1.4 + (1 - directorSkillFactor) * 3.8; // ±1.4 (elite) até ±5.2 (inexperiente)

  const avgSupportCost =
    candidates.reduce((acc, c) => acc + c.custoApoio, 0) / Math.max(1, candidates.length);

  const scored = candidates.map((cand, idx) => {
    const technical =
      cand.melodia * wMelodia +
      cand.letra * wLetra +
      cand.empolgacaoQuadra * (wQuadra + hypeBias);

    // Penaliza obras desequilibradas (ex: melodia 92 mas letra 70 perde décimo em apuração)
    const imbalance =
      Math.abs(cand.melodia - cand.letra) +
      Math.abs(cand.melodia - cand.empolgacaoQuadra) * 0.4;
    const balancePenalty = imbalance * imbalancePenaltyWeight;

    // Disputa interna: custo de apoio vs caixa da escola
    const inflatedCost = applyInflationToCost(cand.custoApoio, priceIndex, 1000);
    let costAdj = 0;
    if (tightBudget && cand.custoApoio > avgSupportCost) {
      costAdj -= ((cand.custoApoio - avgSupportCost) / Math.max(1, avgSupportCost)) * 10;
    } else if (!tightBudget && school.patronId && cand.custoApoio >= avgSupportCost * 1.05) {
      // Bastidores de escola com patrono dão leve tração a parcerias de maior estrutura na disputa
      costAdj += 2.6;
    }

    // Recomendação técnica do Carnavalesco (peso maior quando há boa sinergia profissional)
    let carnBonus = 0;
    if (recommendedSambaId && cand.id === recommendedSambaId) {
      const carnRep = hiredCarnavalesco?.overall ?? 74;
      carnBonus = 4.5 + (carnRep - 65) * 0.12;
    }

    // Dinâmica orgânica da noite da final na quadra (oscilação realista de apresentação ao vivo)
    const h = hashSeed(`${school.id}_${year}_${cand.id}_${idx}_${directorName}`);
    const unit = ((h % 1000) / 500) - 1; // -1..+1
    const liveFinalSwing = unit * noiseAmplitude;

    const total = technical - balancePenalty + costAdj + carnBonus + liveFinalSwing;
    return {
      cand,
      total,
      inflatedCost,
      followedCarnavalesco: Boolean(recommendedSambaId && cand.id === recommendedSambaId),
      wonByQuadra: cand.empolgacaoQuadra >= Math.max(cand.melodia, cand.letra) + 2,
      wonByTechnique: cand.melodia + cand.letra >= cand.empolgacaoQuadra * 2 + 2,
    };
  });

  scored.sort((a, b) => b.total - a.total);
  const top = scored[0];
  const second = scored[1] ?? null;
  const margin = second ? Math.max(0.1, Number((top.total - second.total).toFixed(1))) : 5.0;

  // Monta justificativa realista e contextual da escolha
  const themeReason = isSponsored
    ? 'alinhou a letra ao enredo patrocinado sem perder o refrão popular'
    : isPoeticTheme
      ? 'traduziu com mais clareza poética e firmeza melódica o enredo histórico/crítico'
      : isChaoTheme
        ? 'levantou a quadra com balanço ideal para o perfil cultural/comunitário do enredo'
        : 'entregou o melhor equilíbrio entre melodia, poesia e rendimento de pista';

  const internalContext = top.followedCarnavalesco
    ? 'em sintonia com a indicação técnica do carnavalesco'
    : isSurvivalMode
      ? 'priorizando canto forte e segurança para a briga pela permanência'
      : tightBudget
        ? 'respeitando o controle de caixa na disputa interna da quadra'
        : margin <= 3.2 && second
          ? `após final acirradíssima na quadra contra a parceria de ${second.cand.composers}`
          : top.wonByQuadra
            ? 'puxado pela explosão da comunidade na madrugada da final'
            : 'prevalecendo pelo acabamento técnico exigido nas cabines de jurados';

  const rationale = `${directorName} (OVR ${directorOverall}) consagrou "${top.cand.composers}" (Melodia ${top.cand.melodia} · Letra ${top.cand.letra} · Quadra ${top.cand.empolgacaoQuadra}): ${themeReason}, ${internalContext}.`;

  const headline = isAutomatic
    ? `Diretor de Carnaval define o samba da ${school.shortName}`
    : `${directorName} consagra o hino oficial da ${school.shortName}`;

  const detail = isAutomatic
    ? `Sem definição direta da presidência até o encerramento da disputa, ${rationale}`
    : `Por delegação da presidência, ${rationale}`;

  return {
    chosen: top.cand,
    runnerUp: second?.cand ?? null,
    margin,
    directorName,
    directorOverall,
    isInterim,
    supportCost: top.inflatedCost,
    rationale,
    headline,
    detail,
  };
}

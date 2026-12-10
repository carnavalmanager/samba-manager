/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Division,
  DivisionId,
  GameState,
  MarketNewsItem,
  ParadeDrawEvent,
  ParadeSlotCategory,
  ParadeSlotImpact,
  ParadeSwapOffer,
  ParadeSwapRecord,
  Professional,
  QuesitoId,
  School,
} from '../types/carnaval';
import { getRecentAppealPoliticalMemory, getSchoolRelation } from './appeals';
import { canPlayerActInDivision } from './governance';
import { buildParadeOrderForDivision, getParadeOrderFixedOpeners } from './season';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getSchoolCarnavalesco(
  schoolId: string,
  professionals?: Record<string, Professional>
): Professional | undefined {
  if (!professionals) return undefined;
  return Object.values(professionals).find(
    (p) => p.schoolId === schoolId && p.role === 'carnavalesco'
  );
}

/**
 * Calcula a noite e a posição dentro da noite para um índice (0-based) na ordem de desfile.
 */
export function getNightPositionInfo(
  slotIndex: number,
  totalSchools: number,
  paradeNights: number
): { night: number; posInNight: number; schoolsInNight: number } {
  const nights = Math.max(1, paradeNights);
  const safeTotal = Math.max(1, totalSchools);
  const perNight = Math.ceil(safeTotal / nights);
  const night = Math.min(nights, Math.floor(slotIndex / perNight) + 1);
  const nightStartIdx = (night - 1) * perNight;
  const nightEndIdx = Math.min(safeTotal, night * perNight);
  const schoolsInNight = Math.max(1, nightEndIdx - nightStartIdx);
  const posInNight = Math.max(1, Math.min(schoolsInNight, slotIndex - nightStartIdx + 1));
  return { night, posInNight, schoolsInNight };
}

/**
 * Classifica o impacto real de uma posição na ordem de desfile sobre a apuração,
 * cruzando as condições de pista/horário com o perfil técnico da agremiação.
 */
export function evaluateParadeSlotProfile(
  slotIndex: number,
  totalSchools: number,
  paradeNights: number,
  school?: School,
  professionals?: Record<string, Professional>
): ParadeSlotImpact {
  const { night, posInNight, schoolsInNight } = getNightPositionInfo(
    slotIndex,
    totalSchools,
    paradeNights
  );

  // Características reais da escola (quando disponíveis)
  const community = school?.community ?? 75;
  const prestige = school?.prestige ?? 72;
  const carn = school ? getSchoolCarnavalesco(school.id, professionals) : undefined;
  const luxo = carn?.attributes.luxo ?? carn?.overall ?? 72;
  const criatividade = carn?.attributes.criatividade ?? carn?.overall ?? 72;
  const plannedFloats = school?.preparation.alegoriasPlanned ?? 5;
  const isHeavyLedVisual = luxo >= 78 || plannedFloats >= 5;
  const isStrongCommunity = community >= 82;
  const isHugeCommunity = community >= 86;

  // Categoria do horário dentro da noite
  let category: ParadeSlotCategory;
  if (posInNight === 1) {
    category = 'opening';
  } else if (posInNight === schoolsInNight && schoolsInNight >= 3) {
    category = 'dawn_closing';
  } else if (posInNight === 2 && schoolsInNight >= 5) {
    category = 'warmup';
  } else if (posInNight === schoolsInNight - 1 && schoolsInNight >= 6) {
    category = 'late_night';
  } else {
    category = 'prime';
  }

  const quesitoModifiers: Partial<Record<QuesitoId, number>> = {};
  let timeRiskMultiplier = 1.0;
  let label = '';
  let shortLabel = '';
  let explanation = '';

  if (category === 'opening') {
    const isColdestNight = night === 1 && paradeNights >= 2;
    const isLaterNightOpener = night >= 2 && paradeNights >= 2;
    label = isColdestNight
      ? 'Abertura da 1ª Noite (Pista Mais Fria)'
      : isLaterNightOpener
        ? `Abertura da ${night}ª Noite (Pista Aquecendo)`
        : 'Abertura da Noite (Pista Fria)';
    shortLabel = isColdestNight
      ? 'Abertura N1 · Pista Fria'
      : isLaterNightOpener
        ? `Abertura N${night} · Aquecendo`
        : 'Abertura · Pista Fria';
    const commMitigation = isHugeCommunity ? 0.65 : isStrongCommunity ? 0.35 : 0;
    if (isColdestNight) {
      // Abrir a 1ª noite é o maior desafio do Carnaval: arquibancada fria e jurados calibrando a régua
      quesitoModifiers.harmonia = Number((-1.65 + commMitigation).toFixed(2));
      quesitoModifiers.evolucao = Number((-1.05 + commMitigation * 0.4).toFixed(2));
      quesitoModifiers.comissao_frente = -0.8;
      quesitoModifiers.samba_enredo = -0.55;
      explanation = isStrongCommunity
        ? 'Abrir a 1ª noite traz a régua mais rígida dos jurados e arquibancada ainda fria, mas sua forte comunidade ameniza a perda de décimos.'
        : 'Abrir o 1º dia é a posição mais difícil na apuração: arquibancada fria e jurados inaugurando a régua penalizam Harmonia, Evolução e Comissão de Frente.';
    } else if (isLaterNightOpener) {
      // Abrir 2ª ou 3ª noite (prêmio da Campeã/2ª do Acesso) já tem público embalado e melhor memória dos jurados
      quesitoModifiers.harmonia = Number((-0.8 + commMitigation).toFixed(2));
      quesitoModifiers.evolucao = Number((-0.45 + commMitigation * 0.4).toFixed(2));
      quesitoModifiers.comissao_frente = -0.35;
      quesitoModifiers.samba_enredo = -0.2;
      explanation = `Abrir a ${night}ª noite é bem menos punitivo do que abrir o 1º dia: arquibancada mais aquecida e memória recente dos jurados reduzem o rigor inicial.`;
    } else {
      quesitoModifiers.harmonia = Number((-1.35 + commMitigation).toFixed(2));
      quesitoModifiers.evolucao = Number((-0.85 + commMitigation * 0.4).toFixed(2));
      quesitoModifiers.comissao_frente = -0.65;
      quesitoModifiers.samba_enredo = -0.4;
      explanation = isStrongCommunity
        ? 'Abrir a noite traz jurados mais rigorosos e arquibancada ainda aquecendo, mas sua forte comunidade reduz o impacto.'
        : 'Abrir a noite é desafiador: arquibancada fria e jurados calibrando a régua tendem a penalizar Harmonia e Comissão de Frente.';
    }
    timeRiskMultiplier = 0.85; // Pista limpa, menos atraso de concentração
  } else if (category === 'warmup') {
    label = '2ª Posição (Aquecimento Noturno)';
    shortLabel = 'Aquecimento';
    quesitoModifiers.alegorias = isHeavyLedVisual ? 0.8 : 0.45;
    quesitoModifiers.harmonia = 0.25;
    quesitoModifiers.comissao_frente = 0.3;
    timeRiskMultiplier = 0.95;
    explanation =
      'Boa posição noturna: pista já aquecida e escuridão ideal para efeitos de iluminação das alegorias, sem desgaste de madrugada.';
  } else if (category === 'prime') {
    label = 'Horário Nobre (Clímax da Avenida)';
    shortLabel = 'Horário Nobre';
    quesitoModifiers.harmonia = isStrongCommunity ? 1.65 : 1.25;
    quesitoModifiers.alegorias = isHeavyLedVisual ? 1.35 : 0.9;
    quesitoModifiers.samba_enredo = 0.9;
    quesitoModifiers.comissao_frente = 0.9;
    quesitoModifiers.bateria = 0.6;
    timeRiskMultiplier = 1.0;
    explanation =
      'Faixa nobre da noite! Arquibancada lotada, noite escura valorizando LED/alegorias e público no auge favorecem Harmonia e notas máximas.';
  } else if (category === 'late_night') {
    label = 'Madrugada Alta';
    shortLabel = 'Madrugada Alta';
    quesitoModifiers.harmonia = isStrongCommunity ? 0.8 : -0.55;
    quesitoModifiers.bateria = 0.6;
    quesitoModifiers.alegorias = isHeavyLedVisual ? 0.75 : 0.35;
    quesitoModifiers.evolucao = isStrongCommunity ? 0.25 : -0.45;
    timeRiskMultiplier = 1.06;
    explanation = isStrongCommunity
      ? 'Madrugada quente: grandes comunidades inflamam a arquibancada nesse horário e arrancam notas altas em Bateria e Harmonia.'
      : 'Madrugada avançada exige fôlego da comunidade; escolas de canto mais contido podem sentir leve queda em Harmonia e Evolução.';
  } else {
    // dawn_closing
    label = 'Encerramento ao Amanhecer (Dia Claro)';
    shortLabel = 'Amanhecer · Dia Claro';
    timeRiskMultiplier = 1.12;
    const alegPenalty = isHeavyLedVisual ? -1.55 : -0.8;
    const fantBonus = criatividade >= 78 || luxo >= 76 ? 1.1 : 0.6;
    const harmDelta = isHugeCommunity ? 0.35 : isStrongCommunity ? -0.35 : -1.2;
    quesitoModifiers.alegorias = alegPenalty;
    quesitoModifiers.fantasias = fantBonus;
    quesitoModifiers.harmonia = harmDelta;
    quesitoModifiers.evolucao = isStrongCommunity ? -0.25 : -0.8;
    explanation = isHeavyLedVisual
      ? 'Desfilar com o dia clareando apaga efeitos de iluminação/LED das alegorias e cansa parte da arquibancada, embora realce o colorido das fantasias.'
      : isHugeCommunity
        ? 'Apesar do amanhecer reduzir impacto de luzes, sua comunidade gigante segura a arquibancada e o sol destaca o brilho das fantasias.'
        : 'Encerrar ao amanhecer traz arquibancada mais vazia e luz natural que expõe imperfeições de acabamento nas alegorias.';
  }

  // Efeito de noite (quando há 2 ou mais noites: noites finais favorecem memória recente dos jurados)
  if (paradeNights >= 2) {
    if (night === paradeNights) {
      quesitoModifiers.enredo = Number(((quesitoModifiers.enredo ?? 0) + 0.55).toFixed(2));
      quesitoModifiers.harmonia = Number(((quesitoModifiers.harmonia ?? 0) + 0.45).toFixed(2));
    } else if (night > 1) {
      quesitoModifiers.enredo = Number(((quesitoModifiers.enredo ?? 0) + 0.2).toFixed(2));
      quesitoModifiers.harmonia = Number(((quesitoModifiers.harmonia ?? 0) + 0.15).toFixed(2));
    } else if (night === 1) {
      quesitoModifiers.enredo = Number(((quesitoModifiers.enredo ?? 0) - 0.35).toFixed(2));
    }
  }

  // Calcula nota estratégica personalizada (-10 a +10)
  const rawSum = Object.values(quesitoModifiers).reduce((acc, v) => acc + (v ?? 0), 0);
  const prestigeNeedPrime = prestige >= 82 && category === 'prime' ? 1.2 : 0;
  const fitScore = clamp(Math.round(rawSum * 2.1 + prestigeNeedPrime), -10, 10);

  const verdict: ParadeSlotImpact['verdict'] =
    fitScore >= 3 ? 'vantagem' : fitScore <= -2 ? 'desvantagem' : 'equilibrado';

  return {
    night,
    posInNight,
    schoolsInNight,
    category,
    label,
    shortLabel,
    quesitoModifiers,
    timeRiskMultiplier,
    fitScore,
    verdict,
    explanation,
  };
}

/**
 * Avalia se uma escola controlada pela IA aceitaria trocar de posição com outra escola no sorteio de Abril.
 */
export function evaluateAiSwapDecision(
  state: GameState,
  divisionId: DivisionId,
  proposerSchoolId: string,
  targetSchoolId: string
): {
  eligible: boolean;
  willAccept: boolean;
  acceptanceChance: number;
  proposerGain: number;
  targetGain: number;
  sameNight: boolean;
  reason: string;
  synergyNote: string;
} {
  const div = state.divisions[divisionId];
  const proposer = state.schools[proposerSchoolId];
  const target = state.schools[targetSchoolId];
  const drawEvent = state.paradeDrawEvents?.[divisionId];

  if (!div || !proposer || !target || proposer.divisionId !== divisionId || target.divisionId !== divisionId) {
    return {
      eligible: false,
      willAccept: false,
      acceptanceChance: 0,
      proposerGain: 0,
      targetGain: 0,
      sameNight: false,
      reason: 'Apenas escolas do mesmo grupo podem trocar de posição no sorteio.',
      synergyNote: '',
    };
  }

  if (proposerSchoolId === targetSchoolId) {
    return {
      eligible: false,
      willAccept: false,
      acceptanceChance: 0,
      proposerGain: 0,
      targetGain: 0,
      sameNight: true,
      reason: 'Selecione outra agremiação do grupo para negociar a troca.',
      synergyNote: '',
    };
  }

  const fixedIds = new Set(
    drawEvent?.fixedOpenerIds ??
      getParadeOrderFixedOpeners(div, state.schools).openersByNight.map((o) => o.schoolId)
  );
  if (fixedIds.has(proposerSchoolId) || fixedIds.has(targetSchoolId)) {
    const lockedName = fixedIds.has(proposerSchoolId) ? proposer.shortName : target.shortName;
    return {
      eligible: false,
      willAccept: false,
      acceptanceChance: 0,
      proposerGain: 0,
      targetGain: 0,
      sameNight: false,
      reason: `${lockedName} ocupa posição fixa obrigatória de abertura pelo regulamento e não pode trocar.`,
      synergyNote: '',
    };
  }

  const swappedSet = new Set(drawEvent?.swappedSchoolIds ?? []);
  if (swappedSet.has(proposerSchoolId) || swappedSet.has(targetSchoolId)) {
    const usedName = swappedSet.has(proposerSchoolId) ? proposer.shortName : target.shortName;
    return {
      eligible: false,
      willAccept: false,
      acceptanceChance: 0,
      proposerGain: 0,
      targetGain: 0,
      sameNight: false,
      reason: `${usedName} já realizou sua troca permitida no sorteio deste ano.`,
      synergyNote: '',
    };
  }

  const order = div.paradeOrder;
  const idxA = order.indexOf(proposerSchoolId);
  const idxB = order.indexOf(targetSchoolId);
  if (idxA < 0 || idxB < 0) {
    return {
      eligible: false,
      willAccept: false,
      acceptanceChance: 0,
      proposerGain: 0,
      targetGain: 0,
      sameNight: false,
      reason: 'Ordem de desfile indisponível para troca.',
      synergyNote: '',
    };
  }

  const n = order.length;
  const nights = div.regulation.paradeNights;
  const aCurr = evaluateParadeSlotProfile(idxA, n, nights, proposer, state.professionals);
  const aNext = evaluateParadeSlotProfile(idxB, n, nights, proposer, state.professionals);
  const bCurr = evaluateParadeSlotProfile(idxB, n, nights, target, state.professionals);
  const bNext = evaluateParadeSlotProfile(idxA, n, nights, target, state.professionals);

  const sameNight = aCurr.night === bCurr.night;
  const proposerGain = aNext.fitScore - aCurr.fitScore;
  const targetGain = bNext.fitScore - bCurr.fitScore;

  const relation = getSchoolRelation(state.schools, target.id, proposerSchoolId);
  const isRival = target.rivals.includes(proposerSchoolId) || relation < 34;
  const isAlly = relation >= 68;
  const politicalWeight = clamp(
    ((proposer.politicalInfluence ?? 50) - (target.politicalInfluence ?? 50)) / 40,
    -0.15,
    0.18
  );

  // Consciência de zona de corte expandida (pós-virada de mesa): escolas sob risco de queda protegem posições boas
  const hasExpandedCut = (div.regulation.compensatoryRelegationAdded ?? 0) > 0;
  const cutoffRank = div.regulation.relegationCutoffRank ?? Math.max(3, n - div.regulation.relegationCount + 1);
  const targetSurvivalUrgency =
    hasExpandedCut &&
    (target.lastSeasonMovement === 'promoted' || target.lastRank >= Math.max(4, cutoffRank - 2));

  // Modelo inteligente de aceitação da IA (alvo = target):
  // 1. Se target ganha na troca (targetGain > 0), quase sempre aceita (exceto se ajudar demais um rival direto).
  // 2. Se target empata (targetGain >= -1), aceita se tiver boa diplomacia ou sinergia na mesma noite.
  // 3. Se target perde moderadamente (-2..-4), só aceita para aliados íntimos (>= 72) com grande peso político.
  // 4. Se target perde muito (<= -5), recusa firmemente (ninguém entrega horário nobre pela pista fria de graça).
  // Memória política ativa do histórico de recursos nas plenárias (vigente até o fechamento de Abril!)
  const appealMemory = getRecentAppealPoliticalMemory(state, target.id, proposerSchoolId);

  let prob = 0.42;
  prob += targetGain * 0.13;
  prob += sameNight ? 0.10 : -0.12;
  prob += isAlly ? 0.24 : (relation - 50) * 0.005;
  prob += politicalWeight;
  prob += appealMemory.scoreDelta * 0.01;

  if (targetSurvivalUrgency) {
    if (targetGain > 0) prob += 0.15;
    else if (targetGain < 0) prob -= 0.18;
  }

  if (isRival && proposerGain > 0) {
    prob -= 0.35;
  }
  if (targetGain <= -5) {
    prob = Math.min(prob, isAlly && relation >= 84 ? 0.18 : 0.04);
  }
  if (targetGain >= 3 && !isRival) {
    prob = Math.max(prob, 0.82);
  }

  const acceptanceChance = clamp(Math.round(prob * 100), 3, 96);
  const willAccept = acceptanceChance >= 55;

  let reason: string;
  let synergyNote: string;

  if (targetGain >= 2) {
    synergyNote = targetSurvivalUrgency
      ? `Sob pressão do corte ampliado (${div.regulation.relegationCount} rebaixadas), ${target.shortName} agarra ${bNext.shortLabel} (+${targetGain}).`
      : `Troca ganha-ganha: ${target.shortName} sobe para ${bNext.shortLabel} (N${bNext.night}, +${targetGain} encaixe).`;
    reason = `${target.shortName} viu vantagem clara em assumir a ${idxA + 1}ª posição (${bNext.shortLabel}) e aprova o acordo.`;
  } else if (targetGain >= -1 && isAlly && !(targetSurvivalUrgency && targetGain < 0)) {
    synergyNote = `Aliança diplomática (${relation}/100) facilita ajuste estratégico entre as coirmãs.`;
    reason = `Pela boa relação entre as presidências (${relation}/100), ${target.shortName} aceita trocar para ${bNext.shortLabel}.`;
  } else if (targetGain >= 0 && !isRival) {
    synergyNote = `Horário compatível com o perfil da ${target.shortName} (${bNext.shortLabel}).`;
    reason = `${target.shortName} considera a ${idxA + 1}ª posição adequada ao seu desfile e tende a aceitar.`;
  } else if (isRival) {
    synergyNote = `Rivalidade histórica bloqueia concessões de horário.`;
    reason = `${target.shortName} recusou: não facilita horário nobre para rival direta na avenida.`;
  } else if (targetSurvivalUrgency && targetGain < 0) {
    synergyNote = `Zona de rebaixamento ampliada (${div.regulation.relegationCount} caem) faz ${target.shortName} proteger seu horário.`;
    reason = `${target.shortName} recusou: com ${div.regulation.relegationCount} escolas caindo neste ano, não pode abrir mão de ${bCurr.shortLabel}.`;
  } else if (targetGain <= -3) {
    synergyNote = `${target.shortName} perderia muito saindo de ${bCurr.shortLabel} para ${bNext.shortLabel}.`;
    reason = `${target.shortName} rejeitou a troca: sair de ${bCurr.shortLabel} para ${bNext.shortLabel} prejudicaria sua apuração (${targetGain} pts de encaixe).`;
  } else {
    synergyNote = appealMemory.summary
      ? `${appealMemory.summary}.`
      : `Equilíbrio técnico apertado — relação diplomática (${relation}/100) será decisiva.`;
    reason = appealMemory.summary
      ? `${target.shortName} pesa ${appealMemory.summary.toLowerCase()} ao avaliar troca de ${bCurr.shortLabel} por ${bNext.shortLabel}.`
      : `${target.shortName} avalia com cautela trocar ${bCurr.shortLabel} por ${bNext.shortLabel}.`;
  }

  return {
    eligible: true,
    willAccept,
    acceptanceChance,
    proposerGain,
    targetGain,
    sameNight,
    reason,
    synergyNote,
  };
}

/**
 * Executa trocas estratégicas 100% controladas pela IA entre as escolas elegíveis de uma divisão.
 */
function executeAiStrategicSwapsInDivision(
  state: GameState,
  divisionId: DivisionId,
  excludeSchoolId?: string | null
): {
  paradeOrder: string[];
  swappedSchoolIds: string[];
  swaps: ParadeSwapRecord[];
  updatedSchools: Record<string, School>;
} {
  const div = state.divisions[divisionId];
  const drawEvent = state.paradeDrawEvents?.[divisionId];
  const order = [...div.paradeOrder];
  const swappedSet = new Set<string>(drawEvent?.swappedSchoolIds ?? []);
  const fixedSet = new Set<string>(
    drawEvent?.fixedOpenerIds ??
      getParadeOrderFixedOpeners(div, state.schools).openersByNight.map((o) => o.schoolId)
  );
  const swaps: ParadeSwapRecord[] = [...(drawEvent?.swaps ?? [])];
  const updatedSchools: Record<string, School> = { ...state.schools };
  const n = order.length;
  const nights = div.regulation.paradeNights;

  if (n < 3 || div.regulation.orderMethod === 'previous_rank') {
    return {
      paradeOrder: order,
      swappedSchoolIds: [...swappedSet],
      swaps,
      updatedSchools,
    };
  }

  // Ordena escolas mais insatisfeitas com seu horário sorteado para buscar troca primeiro
  const candidates = order
    .map((id, idx) => ({
      id,
      idx,
      school: updatedSchools[id],
      impact: evaluateParadeSlotProfile(idx, n, nights, updatedSchools[id], state.professionals),
    }))
    .filter(
      (c) =>
        c.school &&
        c.id !== excludeSchoolId &&
        !fixedSet.has(c.id) &&
        !swappedSet.has(c.id) &&
        c.impact.fitScore <= 1
    )
    .sort((a, b) => a.impact.fitScore - b.impact.fitScore);

  const tempState: GameState = {
    ...state,
    schools: updatedSchools,
    divisions: {
      ...state.divisions,
      [divisionId]: { ...div, paradeOrder: order },
    },
    paradeDrawEvents: {
      ...(state.paradeDrawEvents ?? {}),
      [divisionId]: {
        year: state.year,
        divisionId,
        drawnInMonth: 2,
        status: 'swap_window_open',
        initialOrder: drawEvent?.initialOrder ?? [...order],
        fixedOpenerIds: [...fixedSet],
        swappedSchoolIds: [...swappedSet],
        offers: drawEvent?.offers ?? [],
        swaps,
        summary: '',
      },
    },
  };

  let swapsThisRound = 0;
  const maxSwapsPerDivision = Math.max(1, Math.min(3, Math.floor(n / 4)));

  for (const cand of candidates) {
    if (swapsThisRound >= maxSwapsPerDivision) break;
    if (swappedSet.has(cand.id)) continue;

    // Procura o melhor parceiro de troca elegível
    let bestPartner: {
      targetId: string;
      score: number;
      reason: string;
      proposerGain: number;
      targetGain: number;
    } | null = null;

    for (const otherId of order) {
      if (otherId === cand.id || otherId === excludeSchoolId) continue;
      if (fixedSet.has(otherId) || swappedSet.has(otherId)) continue;

      tempState.divisions[divisionId] = { ...div, paradeOrder: order };
      if (tempState.paradeDrawEvents?.[divisionId]) {
        tempState.paradeDrawEvents[divisionId]!.swappedSchoolIds = [...swappedSet];
      }

      const evalRes = evaluateAiSwapDecision(tempState, divisionId, cand.id, otherId);
      if (!evalRes.eligible) continue;
      // IA só propõe se realmente melhorar sua própria posição (proposerGain >= 2)
      if (evalRes.proposerGain < 2) continue;
      // Parceiro IA aceita por ganho mútuo ou aliança diplomática forte
      if (evalRes.acceptanceChance < 56) continue;

      const combinedScore = evalRes.proposerGain * 1.4 + evalRes.targetGain * 1.2 + (evalRes.sameNight ? 2 : 0) + evalRes.acceptanceChance / 25;
      if (!bestPartner || combinedScore > bestPartner.score) {
        bestPartner = {
          targetId: otherId,
          score: combinedScore,
          reason: evalRes.synergyNote || evalRes.reason,
          proposerGain: evalRes.proposerGain,
          targetGain: evalRes.targetGain,
        };
      }
    }

    if (bestPartner && Math.random() < 0.85) {
      const idxA = order.indexOf(cand.id);
      const idxB = order.indexOf(bestPartner.targetId);
      if (idxA >= 0 && idxB >= 0) {
        const sA = updatedSchools[cand.id];
        const sB = updatedSchools[bestPartner.targetId];
        order[idxA] = bestPartner.targetId;
        order[idxB] = cand.id;
        swappedSet.add(cand.id);
        swappedSet.add(bestPartner.targetId);
        swapsThisRound += 1;

        // Troca amigável fortalece diplomacia entre as duas presidentes (+4)
        updatedSchools[sA.id] = {
          ...sA,
          diplomacy: {
            ...(sA.diplomacy ?? {}),
            [sB.id]: clamp(getSchoolRelation(updatedSchools, sA.id, sB.id) + 4, 5, 100),
          },
        };
        updatedSchools[sB.id] = {
          ...sB,
          diplomacy: {
            ...(sB.diplomacy ?? {}),
            [sA.id]: clamp(getSchoolRelation(updatedSchools, sB.id, sA.id) + 4, 5, 100),
          },
        };

        swaps.push({
          id: `swap_${state.year}_${divisionId}_${sA.id}_${sB.id}`,
          divisionId,
          year: state.year,
          schoolAId: sA.id,
          schoolAName: sA.shortName,
          schoolBId: sB.id,
          schoolBName: sB.shortName,
          oldSlotA: idxA + 1,
          oldSlotB: idxB + 1,
          newSlotA: idxB + 1,
          newSlotB: idxA + 1,
          initiatedBy: 'ai',
          reason: bestPartner.reason,
        });
      }
    }
  }

  return {
    paradeOrder: order,
    swappedSchoolIds: [...swappedSet],
    swaps,
    updatedSchools,
  };
}

/**
 * Evento oficial de Sorteio da Ordem dos Desfiles em ABRIL (mês 2):
 * Sorteia todas as divisões, gera ofertas inteligentes de troca para a escola do jogador
 * e executa a lógica estratégica de troca da IA nas demais divisões.
 */
export function runAprilParadeDrawForAllDivisions(state: GameState): {
  nextState: GameState;
  notes: string[];
} {
  const nextDivisions: Record<DivisionId, Division> = { ...state.divisions };
  let nextSchools: Record<string, School> = { ...state.schools };
  const nextDrawEvents: Partial<Record<DivisionId, ParadeDrawEvent>> = {
    ...(state.paradeDrawEvents ?? {}),
  };
  const addedNews: MarketNewsItem[] = [];
  const notes: string[] = [];

  const playerSchool =
    !state.directorMode && state.playerSchoolId ? state.schools[state.playerSchoolId] : null;
  const playerDivId = playerSchool?.divisionId ?? null;
  const playerCanNegotiateDraw =
    state.directorMode || (Boolean(playerSchool) && state.playerRole === 'president');

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const div = nextDivisions[divId];
    // Se já foi sorteado neste ano, não repete
    if (nextDrawEvents[divId]?.year === state.year && nextDrawEvents[divId]?.status !== 'awaiting_april') {
      continue;
    }

    const drawnOrder = buildParadeOrderForDivision(div, nextSchools);
    nextDivisions[divId] = { ...div, paradeOrder: drawnOrder };

    const fixedOpeners = getParadeOrderFixedOpeners(nextDivisions[divId], nextSchools);
    const fixedOpenerIds = fixedOpeners.openersByNight.map((o) => o.schoolId);
    const fixedSet = new Set(fixedOpenerIds);

    const isPlayerInteractiveDiv =
      div.regulation.orderMethod === 'draw' &&
      playerCanNegotiateDraw &&
      ((divId === playerDivId && !state.directorMode) ||
        (state.directorMode && divId === state.selectedDivisionId));

    if (isPlayerInteractiveDiv && playerSchool && divId === playerDivId && !state.directorMode) {
      // Gera ofertas inteligentes da IA para o jogador (escolas que querem trocar com a escola do jogador!)
      const offers: ParadeSwapOffer[] = [];
      const playerIdx = drawnOrder.indexOf(playerSchool.id);
      const n = drawnOrder.length;
      const nights = div.regulation.paradeNights;

      if (playerIdx >= 0 && !fixedSet.has(playerSchool.id)) {
        const playerCurrImpact = evaluateParadeSlotProfile(
          playerIdx,
          n,
          nights,
          playerSchool,
          state.professionals
        );

        const aiOfferCandidates: Array<{
          school: School;
          idx: number;
          aiGain: number;
          playerGain: number;
          sameNight: boolean;
          reason: string;
          playerBenefit: string;
        }> = [];

        for (let idx = 0; idx < drawnOrder.length; idx++) {
          const sId = drawnOrder[idx];
          if (sId === playerSchool.id || fixedSet.has(sId)) continue;
          const aiSchool = nextSchools[sId];
          if (!aiSchool) continue;
          if (aiSchool.rivals.includes(playerSchool.id)) continue;

          const aiCurr = evaluateParadeSlotProfile(idx, n, nights, aiSchool, state.professionals);
          const aiAtPlayer = evaluateParadeSlotProfile(playerIdx, n, nights, aiSchool, state.professionals);
          const playerAtAi = evaluateParadeSlotProfile(idx, n, nights, playerSchool, state.professionals);

          const aiGain = aiAtPlayer.fitScore - aiCurr.fitScore;
          const playerGain = playerAtAi.fitScore - playerCurrImpact.fitScore;
          const sameNight = aiCurr.night === playerCurrImpact.night;

          // Escola IA envia oferta se ela ganha ou se enxerga troca sinérgica interessante
          if (aiGain >= 2 || (aiGain >= 1 && playerGain >= 1)) {
            const reason =
              aiCurr.category === 'dawn_closing'
                ? `${aiSchool.shortName} quer fugir do amanhecer (dia claro prejudica suas alegorias) e busca a ${playerIdx + 1}ª posição.`
                : aiCurr.category === 'opening'
                  ? `${aiSchool.shortName} tenta sair da abertura fria da Noite ${aiCurr.night} para ganhar fôlego na avenida.`
                  : `${aiSchool.shortName} avaliou que a ${playerIdx + 1}ª posição (${aiAtPlayer.shortLabel}) potencializa seu samba e barracão.`;

            const playerBenefit =
              playerGain > 0
                ? `Você ganharia +${playerGain} de encaixe indo para ${playerAtAi.shortLabel} (Noite ${playerAtAi.night}).`
                : playerGain === 0
                  ? `Posição equilibrada (${playerAtAi.shortLabel} · Noite ${playerAtAi.night}) + bônus de diplomacia (+5).`
                  : `Troca favorece mais a ${aiSchool.shortName} (${playerGain} encaixe), mas fortalece aliança política (+5 diplomacia).`;

            aiOfferCandidates.push({
              school: aiSchool,
              idx,
              aiGain,
              playerGain,
              sameNight,
              reason,
              playerBenefit,
            });
          }
        }

        aiOfferCandidates
          .sort((a, b) => (b.sameNight ? 1 : 0) - (a.sameNight ? 1 : 0) || b.playerGain + b.aiGain - (a.playerGain + a.aiGain))
          .slice(0, 2)
          .forEach((c) => {
            offers.push({
              id: `swap_offer_${state.year}_${divId}_${c.school.id}`,
              divisionId: divId,
              year: state.year,
              fromSchoolId: c.school.id,
              fromSchoolName: c.school.shortName,
              fromSlotIndex: c.idx,
              toSchoolId: playerSchool.id,
              toSchoolName: playerSchool.shortName,
              toSlotIndex: playerIdx,
              sameNight: c.sameNight,
              reason: c.reason,
              strategicBenefitForReceiver: c.playerBenefit,
              status: 'pending',
            });
          });
      }

      const playerSlot = playerIdx + 1;
      const playerImpact =
        playerIdx >= 0
          ? evaluateParadeSlotProfile(playerIdx, n, nights, playerSchool, state.professionals)
          : null;

      const playerOpenerInfo = fixedOpeners.openersByNight.find((o) => o.schoolId === playerSchool.id);
      const openerSummaryNote = playerOpenerInfo
        ? ` Regra oficial de abertura (${playerOpenerInfo.badgeLabel}): posição fixa na abertura da ${playerOpenerInfo.night}ª noite.`
        : '';

      nextDrawEvents[divId] = {
        year: state.year,
        divisionId: divId,
        drawnInMonth: 2,
        status: 'swap_window_open',
        initialOrder: [...drawnOrder],
        fixedOpenerIds,
        swappedSchoolIds: [],
        offers,
        swaps: [],
        summary:
          playerImpact
            ? `Sorteio de Abril realizado! ${playerSchool.shortName} definida na ${playerSlot}ª posição (Noite ${playerImpact.night} · ${playerImpact.shortLabel}).${openerSummaryNote} ${playerOpenerInfo ? 'As demais escolas negociam trocas na janela.' : 'Janela de troca aberta!'}`
            : `Sorteio de Abril do ${div.shortName} realizado. Janela de trocas aberta!`,
      };

      notes.push(
        `Sorteio de Abril: ${playerSchool.shortName} saiu em ${playerSlot}º (${playerImpact?.shortLabel ?? ''})${playerOpenerInfo ? ` [${playerOpenerInfo.badgeLabel}]` : ' — janela de troca de posição aberta!'}`
      );
      addedNews.push({
        id: `news_draw_${state.year}_${divId}`,
        year: state.year,
        city: div.city,
        type: 'regulation',
        headline: `Sorteio de Abril define ordem do ${div.shortName} ${state.year}!`,
        detail: `${playerSchool.shortName} ficou na ${playerSlot}ª posição (${playerImpact?.label ?? ''}).${openerSummaryNote} ${offers.length > 0 ? `${offers.length} coirmã(s) propuseram troca imediata de posição!` : 'As presidentes têm janela estratégica para negociar trocas de posição.'}`,
      });
    } else {
      // Divisão controlada pela IA (ou ordenação por classificação anterior): executa trocas estratégicas da IA imediatamente
      const tempState: GameState = {
        ...state,
        divisions: nextDivisions,
        schools: nextSchools,
        paradeDrawEvents: nextDrawEvents,
      };
      nextDrawEvents[divId] = {
        year: state.year,
        divisionId: divId,
        drawnInMonth: 2,
        status: 'finalized',
        initialOrder: [...drawnOrder],
        fixedOpenerIds,
        swappedSchoolIds: [],
        offers: [],
        swaps: [],
        summary: `Ordem de desfile de ${state.year} definida em Abril.`,
      };
      const aiResult = executeAiStrategicSwapsInDivision(tempState, divId, null);
      nextDivisions[divId] = { ...nextDivisions[divId], paradeOrder: aiResult.paradeOrder };
      nextSchools = aiResult.updatedSchools;
      nextDrawEvents[divId] = {
        ...nextDrawEvents[divId]!,
        swappedSchoolIds: aiResult.swappedSchoolIds,
        swaps: aiResult.swaps,
        summary:
          aiResult.swaps.length > 0
            ? `Sorteio de Abril concluído com ${aiResult.swaps.length} troca(s) estratégica(s) entre coirmãs.`
            : `Sorteio de Abril concluído — todas as agremiações mantiveram suas posições sorteadas.`,
      };

      if (aiResult.swaps.length > 0 && div.tier <= 2) {
        const firstSwap = aiResult.swaps[0];
        addedNews.push({
          id: `news_draw_ai_${state.year}_${divId}`,
          year: state.year,
          city: div.city,
          type: 'regulation',
          headline: `Sorteio de Abril (${div.shortName}): ${firstSwap.schoolAName} e ${firstSwap.schoolBName} trocam de posição!`,
          detail: `${firstSwap.schoolAName} (${firstSwap.oldSlotA}º → ${firstSwap.newSlotA}º) e ${firstSwap.schoolBName} (${firstSwap.oldSlotB}º → ${firstSwap.newSlotB}º). ${firstSwap.reason}`,
        });
      }
    }
  }

  return {
    nextState: {
      ...state,
      divisions: nextDivisions,
      schools: nextSchools,
      paradeDrawEvents: nextDrawEvents,
      news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
    },
    notes,
  };
}

/**
 * Jogador propõe troca de posição para uma agremiação específica da SUA divisão durante a janela de Abril.
 */
export function proposePlayerParadeSwap(
  state: GameState,
  divisionId: DivisionId,
  targetSchoolId: string
): { nextState: GameState; ok: boolean; accepted: boolean; message: string } {
  const div = state.divisions[divisionId];
  if (!div) {
    return { nextState: state, ok: false, accepted: false, message: 'Divisão não encontrada.' };
  }

  if (!canPlayerActInDivision(state, divisionId)) {
    return {
      nextState: state,
      ok: false,
      accepted: false,
      message: `Jurisdição bloqueada: você só pode negociar trocas de desfile no ${div.shortName} se sua escola pertencer a este grupo.`,
    };
  }

  const drawEvent = state.paradeDrawEvents?.[divisionId];
  if (!drawEvent || drawEvent.year !== state.year || drawEvent.status !== 'swap_window_open') {
    return {
      nextState: state,
      ok: false,
      accepted: false,
      message: 'A janela de troca do sorteio de Abril não está aberta nesta divisão.',
    };
  }

  const playerSchoolId = state.playerSchoolId;
  if (!playerSchoolId || state.schools[playerSchoolId]?.divisionId !== divisionId) {
    return {
      nextState: state,
      ok: false,
      accepted: false,
      message: 'Nenhuma escola sua está inscrita neste sorteio.',
    };
  }

  const evalRes = evaluateAiSwapDecision(state, divisionId, playerSchoolId, targetSchoolId);
  if (!evalRes.eligible) {
    return { nextState: state, ok: false, accepted: false, message: evalRes.reason };
  }

  const roll = Math.random() * 100;
  const accepted = roll <= evalRes.acceptanceChance;
  const playerSchool = state.schools[playerSchoolId];
  const targetSchool = state.schools[targetSchoolId];

  if (!accepted) {
    return {
      nextState: state,
      ok: true,
      accepted: false,
      message: `${targetSchool.shortName} recusou a troca (chance ${evalRes.acceptanceChance}%): ${evalRes.reason}`,
    };
  }

  // Troca aceita!
  const nextOrder = [...div.paradeOrder];
  const idxA = nextOrder.indexOf(playerSchoolId);
  const idxB = nextOrder.indexOf(targetSchoolId);
  nextOrder[idxA] = targetSchoolId;
  nextOrder[idxB] = playerSchoolId;

  const swapRec: ParadeSwapRecord = {
    id: `swap_player_${state.year}_${divisionId}_${Date.now()}`,
    divisionId,
    year: state.year,
    schoolAId: playerSchool.id,
    schoolAName: playerSchool.shortName,
    schoolBId: targetSchool.id,
    schoolBName: targetSchool.shortName,
    oldSlotA: idxA + 1,
    oldSlotB: idxB + 1,
    newSlotA: idxB + 1,
    newSlotB: idxA + 1,
    initiatedBy: 'player',
    reason: evalRes.synergyNote || evalRes.reason,
  };

  const nextSchools: Record<string, School> = {
    ...state.schools,
    [playerSchool.id]: {
      ...playerSchool,
      diplomacy: {
        ...(playerSchool.diplomacy ?? {}),
        [targetSchool.id]: clamp(getSchoolRelation(state.schools, playerSchool.id, targetSchool.id) + 5, 5, 100),
      },
    },
    [targetSchool.id]: {
      ...targetSchool,
      diplomacy: {
        ...(targetSchool.diplomacy ?? {}),
        [playerSchool.id]: clamp(getSchoolRelation(state.schools, targetSchool.id, playerSchool.id) + 5, 5, 100),
      },
    },
  };

  const updatedEvent: ParadeDrawEvent = {
    ...drawEvent,
    status: 'finalized',
    swappedSchoolIds: [...new Set([...drawEvent.swappedSchoolIds, playerSchool.id, targetSchool.id])],
    offers: drawEvent.offers.map((o) => (o.status === 'pending' ? { ...o, status: 'expired' as const } : o)),
    swaps: [...drawEvent.swaps, swapRec],
    summary: `Troca oficial fechada: ${playerSchool.shortName} (${idxA + 1}º → ${idxB + 1}º) trocou com ${targetSchool.shortName} (${idxB + 1}º → ${idxA + 1}º).`,
  };

  const intermediateState: GameState = {
    ...state,
    schools: nextSchools,
    divisions: {
      ...state.divisions,
      [divisionId]: { ...div, paradeOrder: nextOrder },
    },
    paradeDrawEvents: {
      ...(state.paradeDrawEvents ?? {}),
      [divisionId]: updatedEvent,
    },
  };

  // Demais escolas da IA na divisão concluem suas próprias trocas estratégicas
  const aiRest = executeAiStrategicSwapsInDivision(intermediateState, divisionId, playerSchoolId);

  const finalEvent: ParadeDrawEvent = {
    ...updatedEvent,
    swappedSchoolIds: aiRest.swappedSchoolIds,
    swaps: aiRest.swaps,
    summary: `Ordem oficial de ${state.year} fechada! ${playerSchool.shortName} assumiu a ${idxB + 1}ª posição após acordo com ${targetSchool.shortName}.`,
  };

  return {
    nextState: {
      ...intermediateState,
      schools: aiRest.updatedSchools,
      divisions: {
        ...intermediateState.divisions,
        [divisionId]: { ...div, paradeOrder: aiRest.paradeOrder },
      },
      paradeDrawEvents: {
        ...(intermediateState.paradeDrawEvents ?? {}),
        [divisionId]: finalEvent,
      },
      news: [
        {
          id: `news_swap_player_${state.year}_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: `Troca no Sorteio de Abril! ${playerSchool.shortName} e ${targetSchool.shortName} mudam de horário`,
          detail: `${playerSchool.shortName} foi para a ${idxB + 1}ª posição e ${targetSchool.shortName} assumiu a ${idxA + 1}ª posição no ${div.shortName}. (+5 diplomacia entre as coirmãs).`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
    ok: true,
    accepted: true,
    message: `Acordo fechado! ${targetSchool.shortName} aceitou trocar: você agora desfila em ${idxB + 1}º lugar (+5 diplomacia).`,
  };
}

/**
 * Jogador responde a uma oferta de troca enviada por uma escola da IA no sorteio de Abril.
 */
export function respondToParadeSwapOffer(
  state: GameState,
  divisionId: DivisionId,
  offerId: string,
  accept: boolean
): { nextState: GameState; ok: boolean; message: string } {
  const div = state.divisions[divisionId];
  const drawEvent = state.paradeDrawEvents?.[divisionId];
  if (!div || !drawEvent || drawEvent.status !== 'swap_window_open') {
    return { nextState: state, ok: false, message: 'Janela de troca indisponível.' };
  }

  if (!canPlayerActInDivision(state, divisionId)) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição bloqueada: apenas escolas do ${div.shortName} podem responder a ofertas deste sorteio.`,
    };
  }

  const offer = drawEvent.offers.find((o) => o.id === offerId && o.status === 'pending');
  if (!offer) {
    return { nextState: state, ok: false, message: 'Proposta de troca não encontrada ou já respondida.' };
  }

  if (!accept) {
    const updatedOffers = drawEvent.offers.map((o) =>
      o.id === offerId ? { ...o, status: 'declined' as const } : o
    );
    return {
      nextState: {
        ...state,
        paradeDrawEvents: {
          ...(state.paradeDrawEvents ?? {}),
          [divisionId]: { ...drawEvent, offers: updatedOffers },
        },
      },
      ok: true,
      message: `Proposta de troca da ${offer.fromSchoolName} recusada. Você ainda pode negociar com outra escola ou manter sua posição.`,
    };
  }

  // Aceita a oferta da IA!
  const nextOrder = [...div.paradeOrder];
  const idxFrom = nextOrder.indexOf(offer.fromSchoolId);
  const idxTo = nextOrder.indexOf(offer.toSchoolId);
  if (idxFrom < 0 || idxTo < 0) {
    return { nextState: state, ok: false, message: 'Posições inválidas para concluir a troca.' };
  }

  nextOrder[idxFrom] = offer.toSchoolId;
  nextOrder[idxTo] = offer.fromSchoolId;

  const sFrom = state.schools[offer.fromSchoolId];
  const sTo = state.schools[offer.toSchoolId];

  const swapRec: ParadeSwapRecord = {
    id: `swap_offer_acc_${state.year}_${Date.now()}`,
    divisionId,
    year: state.year,
    schoolAId: sFrom.id,
    schoolAName: sFrom.shortName,
    schoolBId: sTo.id,
    schoolBName: sTo.shortName,
    oldSlotA: idxFrom + 1,
    oldSlotB: idxTo + 1,
    newSlotA: idxTo + 1,
    newSlotB: idxFrom + 1,
    initiatedBy: 'ai',
    reason: offer.reason,
  };

  const nextSchools: Record<string, School> = {
    ...state.schools,
    [sFrom.id]: {
      ...sFrom,
      diplomacy: {
        ...(sFrom.diplomacy ?? {}),
        [sTo.id]: clamp(getSchoolRelation(state.schools, sFrom.id, sTo.id) + 5, 5, 100),
      },
    },
    [sTo.id]: {
      ...sTo,
      diplomacy: {
        ...(sTo.diplomacy ?? {}),
        [sFrom.id]: clamp(getSchoolRelation(state.schools, sTo.id, sFrom.id) + 5, 5, 100),
      },
    },
  };

  const updatedEvent: ParadeDrawEvent = {
    ...drawEvent,
    status: 'finalized',
    swappedSchoolIds: [...new Set([...drawEvent.swappedSchoolIds, sFrom.id, sTo.id])],
    offers: drawEvent.offers.map((o) =>
      o.id === offerId ? { ...o, status: 'accepted' as const } : o.status === 'pending' ? { ...o, status: 'expired' as const } : o
    ),
    swaps: [...drawEvent.swaps, swapRec],
    summary: `Acordo fechado com ${sFrom.shortName}: ${sTo.shortName} assumiu a ${idxFrom + 1}ª posição!`,
  };

  const intermediateState: GameState = {
    ...state,
    schools: nextSchools,
    divisions: {
      ...state.divisions,
      [divisionId]: { ...div, paradeOrder: nextOrder },
    },
    paradeDrawEvents: {
      ...(state.paradeDrawEvents ?? {}),
      [divisionId]: updatedEvent,
    },
  };

  const aiRest = executeAiStrategicSwapsInDivision(intermediateState, divisionId, sTo.id);

  return {
    nextState: {
      ...intermediateState,
      schools: aiRest.updatedSchools,
      divisions: {
        ...intermediateState.divisions,
        [divisionId]: { ...div, paradeOrder: aiRest.paradeOrder },
      },
      paradeDrawEvents: {
        ...(intermediateState.paradeDrawEvents ?? {}),
        [divisionId]: {
          ...updatedEvent,
          swappedSchoolIds: aiRest.swappedSchoolIds,
          swaps: aiRest.swaps,
        },
      },
      news: [
        {
          id: `news_swap_offer_${state.year}_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: `${sTo.shortName} aceita troca com ${sFrom.shortName} no Sorteio de Abril`,
          detail: `${sTo.shortName} assumiu a ${idxFrom + 1}ª posição e ${sFrom.shortName} foi para a ${idxTo + 1}ª posição no ${div.shortName}.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
    ok: true,
    message: `Troca concluída com ${sFrom.shortName}! Você agora desfila na ${idxFrom + 1}ª posição (+5 diplomacia).`,
  };
}

/**
 * Encerra a janela de trocas do sorteio de Abril mantendo a posição do jogador
 * e permitindo que as demais escolas da IA na divisão concluam suas trocas entre si.
 */
export function finalizeParadeDrawWindow(
  state: GameState,
  divisionId: DivisionId,
  options?: { aiAuto?: boolean }
): { nextState: GameState; ok: boolean; message: string } {
  const div = state.divisions[divisionId];
  const drawEvent = state.paradeDrawEvents?.[divisionId];
  if (!div || !drawEvent || drawEvent.status !== 'swap_window_open') {
    return { nextState: state, ok: false, message: 'Sorteio já encerrado.' };
  }

  if (!options?.aiAuto && !canPlayerActInDivision(state, divisionId)) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição bloqueada: apenas escolas do ${div.shortName} podem encerrar esta janela de troca.`,
    };
  }

  const aiRest = executeAiStrategicSwapsInDivision(state, divisionId, state.playerSchoolId);
  const newSwapsCount = aiRest.swaps.length - drawEvent.swaps.length;

  const finalEvent: ParadeDrawEvent = {
    ...drawEvent,
    status: 'finalized',
    swappedSchoolIds: aiRest.swappedSchoolIds,
    offers: drawEvent.offers.map((o) =>
      o.status === 'pending' ? { ...o, status: 'expired' as const } : o
    ),
    swaps: aiRest.swaps,
    summary:
      newSwapsCount > 0
        ? `Ordem oficial de ${state.year} homologada! ${newSwapsCount} troca(s) entre coirmãs registradas na janela.`
        : `Ordem oficial de ${state.year} homologada sem novas trocas.`,
  };

  return {
    nextState: {
      ...state,
      schools: aiRest.updatedSchools,
      divisions: {
        ...state.divisions,
        [divisionId]: { ...div, paradeOrder: aiRest.paradeOrder },
      },
      paradeDrawEvents: {
        ...(state.paradeDrawEvents ?? {}),
        [divisionId]: finalEvent,
      },
      lastSavedAt: new Date().toISOString(),
    },
    ok: true,
    message: finalEvent.summary,
  };
}

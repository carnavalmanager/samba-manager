/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_QUESITOS,
  CityId,
  DiscardRule,
  DivisionRegulation,
  IntTenths,
  JudgeArchetype,
  JudgeScore,
  QuesitoId,
  QuesitoResult,
  SchoolParadeResult,
  getQuesitoLabel,
} from '../types/carnaval';

/**
 * Formata um inteiro em décimos (ex: 2698 -> "269,8", 100 -> "10,0", -2 -> "-0,2").
 * Evita qualquer imprecisão de ponto flutuante (9.9 + 9.8 !== 19.700000000000003).
 */
export function formatTenths(value: IntTenths, useComma = true): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(Math.round(value));
  const whole = Math.floor(abs / 10);
  const dec = abs % 10;
  return `${sign}${whole}${useComma ? ',' : '.'}${dec}`;
}

export function formatCurrency(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(Math.round(value));
  if (abs >= 1_000_000) {
    const millions = (abs / 1_000_000).toFixed(2).replace('.', ',');
    return `${sign}R$ ${millions}M`;
  }
  if (abs >= 1_000) {
    const thousands = Math.round(abs / 1_000);
    return `${sign}R$ ${thousands} mil`;
  }
  return `${sign}R$ ${abs.toLocaleString('pt-BR')}`;
}

export function formatCurrencyFull(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

/**
 * Aplica a regra de descarte oficial a um conjunto de notas inteiras (90..100).
 */
export function applyDiscardRule(
  rawScores: Array<{
    judgeIndex: number;
    value: IntTenths;
    justification?: string;
    judgeArchetype?: JudgeArchetype;
  }>,
  discardRule: DiscardRule
): { scores: JudgeScore[]; validSum: IntTenths; discardedSum: IntTenths } {
  const scores: JudgeScore[] = rawScores.map((s) => ({
    judgeIndex: s.judgeIndex,
    value: Math.max(90, Math.min(100, Math.round(s.value))),
    discarded: false,
    justification: s.justification,
    judgeArchetype: s.judgeArchetype,
  }));

  if (scores.length === 0) {
    return { scores, validSum: 0, discardedSum: 0 };
  }

  if (discardRule === 'lowest' && scores.length >= 2) {
    let minIdx = 0;
    for (let i = 1; i < scores.length; i++) {
      if (scores[i].value < scores[minIdx].value) {
        minIdx = i;
      }
    }
    scores[minIdx].discarded = true;
    scores[minIdx].discardReason = 'lowest';
  } else if (discardRule === 'highest_and_lowest' && scores.length >= 3) {
    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 1; i < scores.length; i++) {
      if (scores[i].value < scores[minIdx].value) minIdx = i;
      if (scores[i].value > scores[maxIdx].value) maxIdx = i;
    }
    if (minIdx === maxIdx) {
      // Todas iguais: descarta a primeira como menor e a última como maior
      minIdx = 0;
      maxIdx = scores.length - 1;
    }
    scores[minIdx].discarded = true;
    scores[minIdx].discardReason = 'lowest';
    scores[maxIdx].discarded = true;
    scores[maxIdx].discardReason = 'highest';
  }

  let validSum = 0;
  let discardedSum = 0;
  for (const s of scores) {
    if (s.discarded) {
      discardedSum += s.value;
    } else {
      validSum += s.value;
    }
  }

  return { scores, validSum, discardedSum };
}

export interface TiebreakerComparable {
  finalTotalTenths: IntTenths;
  totalDiscardedTenths: IntTenths;
  totalPenaltyTenths?: IntTenths;
  validTenCount?: number;
  totalTenCount?: number;
  sortedAllScores?: IntTenths[];
  paradeSlot?: number;
  schoolId?: string;
  quesitoValidSums: Partial<Record<QuesitoId, IntTenths>>;
  quesitoDiscardedSums?: Partial<Record<QuesitoId, IntTenths>>;
}

function countTensFromQuesitos(
  quesitos: Partial<Record<QuesitoId, QuesitoResult>>
): { validTenCount: number; totalTenCount: number; sortedAllScores: IntTenths[] } {
  let validTenCount = 0;
  let totalTenCount = 0;
  const allScores: IntTenths[] = [];
  for (const qId of ALL_QUESITOS) {
    const q = quesitos[qId];
    if (!q) continue;
    for (const sc of q.scores) {
      allScores.push(sc.value);
      if (sc.value >= 100) {
        totalTenCount += 1;
        if (!sc.discarded) validTenCount += 1;
      }
    }
  }
  allScores.sort((x, y) => y - x);
  return { validTenCount, totalTenCount, sortedAllScores: allScores };
}

/**
 * Compara duas escolas usando a cascata completa e realista de desempate do Carnaval:
 * 1. Total final com penalidades
 * 2. Quesito a quesito na tiebreakerOrder pela soma das notas válidas
 * 3. Quesito a quesito na tiebreakerOrder pelas notas descartadas (regra real das ligas)
 * 4. Soma geral das notas descartadas
 * 5. Quantidade de notas 10,0 (válidas primeiro, depois totais)
 * 6. Menor total de penalidades de pista
 * 7. Distribuição de notas individuais mais altas (9,9, 9,8, ...)
 * 8. Quando `resolveAbsoluteTie` é true (fim da apuração): desempate regulamentar final
 *    (ordem oficial de desfile / sorteio da liga), impedindo empate absoluto no resultado final.
 *
 * Retorna < 0 se A fica na frente de B, > 0 se B fica na frente de A, 0 apenas durante parciais.
 */
export function compareParadeResults(
  a: TiebreakerComparable,
  b: TiebreakerComparable,
  tiebreakerOrder: QuesitoId[],
  city: CityId,
  options?: { resolveAbsoluteTie?: boolean }
): { diff: number; reason?: string; detail?: string } {
  if (a.finalTotalTenths !== b.finalTotalTenths) {
    return { diff: b.finalTotalTenths - a.finalTotalTenths };
  }

  // 1. Ordem oficial de quesitos (notas válidas)
  for (let idx = 0; idx < tiebreakerOrder.length; idx++) {
    const qId = tiebreakerOrder[idx];
    const va = a.quesitoValidSums[qId] ?? 0;
    const vb = b.quesitoValidSums[qId] ?? 0;
    if (va !== vb) {
      const qLabel = getQuesitoLabel(qId, city);
      return {
        diff: vb - va,
        reason: `Desempate (${idx + 1}º critério): ${qLabel} (${formatTenths(va)} × ${formatTenths(vb)})`,
        detail: `${idx + 1}º quesito de desempate · ${qLabel} (válidas ${formatTenths(va)} × ${formatTenths(vb)})`,
      };
    }
  }

  // 2. Notas descartadas quesito a quesito na mesma ordem oficial de desempate
  if (a.quesitoDiscardedSums && b.quesitoDiscardedSums) {
    for (let idx = 0; idx < tiebreakerOrder.length; idx++) {
      const qId = tiebreakerOrder[idx];
      const da = a.quesitoDiscardedSums[qId] ?? 0;
      const db = b.quesitoDiscardedSums[qId] ?? 0;
      if (da !== db) {
        const qLabel = getQuesitoLabel(qId, city);
        return {
          diff: db - da,
          reason: `Desempate (descarte em ${qLabel}): ${formatTenths(da)} × ${formatTenths(db)}`,
          detail: `Nota descartada em ${qLabel} (${idx + 1}º desempate: ${formatTenths(da)} × ${formatTenths(db)})`,
        };
      }
    }
  }

  // 3. Soma geral das notas descartadas
  if (a.totalDiscardedTenths !== b.totalDiscardedTenths) {
    return {
      diff: b.totalDiscardedTenths - a.totalDiscardedTenths,
      reason: `Desempate na soma das descartadas (${formatTenths(a.totalDiscardedTenths)} × ${formatTenths(b.totalDiscardedTenths)})`,
      detail: `Soma geral das notas descartadas (${formatTenths(a.totalDiscardedTenths)} × ${formatTenths(b.totalDiscardedTenths)})`,
    };
  }

  // 4. Quantidade de notas máximas 10,0 válidas
  const aValid10 = a.validTenCount ?? 0;
  const bValid10 = b.validTenCount ?? 0;
  if (aValid10 !== bValid10) {
    return {
      diff: bValid10 - aValid10,
      reason: `Desempate por notas 10,0 válidas (${aValid10} × ${bValid10})`,
      detail: `Número de notas 10,0 válidas nas cabines (${aValid10} × ${bValid10})`,
    };
  }

  // 5. Quantidade total de notas 10,0 (incluindo descartadas)
  const aTotal10 = a.totalTenCount ?? 0;
  const bTotal10 = b.totalTenCount ?? 0;
  if (aTotal10 !== bTotal10) {
    return {
      diff: bTotal10 - aTotal10,
      reason: `Desempate por total de notas 10,0 (${aTotal10} × ${bTotal10})`,
      detail: `Total de notas 10,0 considerando descartes (${aTotal10} × ${bTotal10})`,
    };
  }

  // 6. Menor total de penalidades (valores são <= 0; maior valor = menos penalidade)
  const aPen = a.totalPenaltyTenths ?? 0;
  const bPen = b.totalPenaltyTenths ?? 0;
  if (aPen !== bPen) {
    return {
      diff: bPen - aPen,
      reason: `Desempate por disciplina de pista (${formatTenths(aPen)} × ${formatTenths(bPen)})`,
      detail: `Menor desconto de penalidades na avenida (${formatTenths(aPen)} × ${formatTenths(bPen)})`,
    };
  }

  // 7. Distribuição de notas individuais mais altas (ex: mais notas 9,9 antes de 9,8)
  if (a.sortedAllScores && b.sortedAllScores) {
    const len = Math.max(a.sortedAllScores.length, b.sortedAllScores.length);
    for (let idx = 0; idx < len; idx++) {
      const sa = a.sortedAllScores[idx] ?? 0;
      const sb = b.sortedAllScores[idx] ?? 0;
      if (sa !== sb) {
        return {
          diff: sb - sa,
          reason: `Desempate pela maior sequência de notas (${formatTenths(sa)} × ${formatTenths(sb)})`,
          detail: `Distribuição de notas individuais nas cabines (${formatTenths(sa)} × ${formatTenths(sb)})`,
        };
      }
    }
  }

  // 8. Desempate regulamentar final (impede empate absoluto ao fim da apuração)
  if (options?.resolveAbsoluteTie) {
    const slotA = a.paradeSlot ?? 0;
    const slotB = b.paradeSlot ?? 0;
    if (slotA !== slotB) {
      return {
        diff: slotA - slotB,
        reason: `Desempate regulamentar final (ordem oficial de desfile: ${slotA}ª × ${slotB}ª)`,
        detail: `Critério final do regulamento da liga (ordem de desfile: ${slotA}ª × ${slotB}ª)`,
      };
    }
    const idA = a.schoolId ?? '';
    const idB = b.schoolId ?? '';
    if (idA !== idB) {
      return {
        diff: idA.localeCompare(idB),
        reason: 'Desempate regulamentar final (sorteio oficial da liga)',
        detail: 'Critério final do regulamento definido por sorteio oficial da liga',
      };
    }
  }

  return {
    diff: 0,
    reason: 'Empate parcial em andamento',
    detail: 'Empate parcial enquanto há envelopes pendentes de leitura',
  };
}

/**
 * Classifica o resultado final completo de uma divisão, aplicando desempates e zonas
 * (Campeã, Promovidas, Rebaixadas, Mantidas).
 */
export function rankDivisionResults(
  results: SchoolParadeResult[],
  regulation: DivisionRegulation,
  city: CityId,
  isTopTier: boolean,
  protectedSchoolIds?: Set<string>
): SchoolParadeResult[] {
  const cloned = results.map((r) => ({
    ...r,
    isTied: false,
    tiebreakerUsed: undefined as string | undefined,
    tiebreakerDetail: undefined as string | undefined,
  }));

  const toComparable = (r: SchoolParadeResult): TiebreakerComparable => {
    const quesitoValidSums: Partial<Record<QuesitoId, IntTenths>> = {};
    const quesitoDiscardedSums: Partial<Record<QuesitoId, IntTenths>> = {};
    for (const qId of ALL_QUESITOS) {
      quesitoValidSums[qId] = r.quesitos[qId]?.validSum ?? 0;
      quesitoDiscardedSums[qId] = r.quesitos[qId]?.discardedSum ?? 0;
    }
    const tens = countTensFromQuesitos(r.quesitos);
    return {
      finalTotalTenths: r.finalTotalTenths,
      totalDiscardedTenths: r.totalDiscardedTenths,
      totalPenaltyTenths: r.totalPenaltyTenths,
      validTenCount: tens.validTenCount,
      totalTenCount: tens.totalTenCount,
      sortedAllScores: tens.sortedAllScores,
      paradeSlot: r.paradeSlot,
      schoolId: r.schoolId,
      quesitoValidSums,
      quesitoDiscardedSums,
    };
  };

  cloned.sort((a, b) => {
    const cmp = compareParadeResults(
      toComparable(a),
      toComparable(b),
      regulation.tiebreakerOrder,
      city,
      { resolveAbsoluteTie: true }
    );
    if (cmp.diff !== 0) return cmp.diff;
    return a.paradeSlot - b.paradeSlot;
  });

  // Atribui posições únicas (nunca permite empate absoluto ao final da apuração!)
  for (let i = 0; i < cloned.length; i++) {
    if (i === 0) {
      cloned[i].rank = 1;
      continue;
    }
    const prev = cloned[i - 1];
    const curr = cloned[i];
    curr.rank = i + 1;
    if (curr.finalTotalTenths === prev.finalTotalTenths) {
      const cmp = compareParadeResults(
        toComparable(prev),
        toComparable(curr),
        regulation.tiebreakerOrder,
        city,
        { resolveAbsoluteTie: true }
      );
      prev.tiebreakerUsed = prev.tiebreakerUsed ?? cmp.reason;
      curr.tiebreakerUsed = cmp.reason;
      prev.tiebreakerDetail = prev.tiebreakerDetail ?? cmp.detail;
      curr.tiebreakerDetail = cmp.detail;
    }
  }

  const totalSchools = cloned.length;
  const relegationCancelled = Boolean(
    regulation.viradaDeMesaActive || regulation.expansionRelegationCancelled
  );
  const relCount = relegationCancelled
    ? 0
    : Math.min(regulation.relegationCount, Math.max(0, totalSchools - 1));
  const promCount = isTopTier ? 0 : Math.min(regulation.promotionCount, totalSchools);
  const useCutoffRank =
    !relegationCancelled &&
    relCount > 0 &&
    typeof regulation.relegationCutoffRank === 'number' &&
    totalSchools > regulation.targetSchoolCount;

  // Determina escolas rebaixadas respeitando a blindagem "incaível" dos membros da Holding Secreta
  const relegatedSchoolIds = new Set<string>();
  if (relCount > 0) {
    const targetRelegations = useCutoffRank
      ? Math.max(relCount, totalSchools - regulation.relegationCutoffRank! + 1)
      : relCount;
    for (let i = totalSchools - 1; i >= 0 && relegatedSchoolIds.size < targetRelegations; i--) {
      const candidate = cloned[i];
      if (candidate.rank === 1) continue;
      if (!isTopTier && i < promCount) continue;
      if (protectedSchoolIds?.has(candidate.schoolId)) continue;
      relegatedSchoolIds.add(candidate.schoolId);
    }
  }

  for (let i = 0; i < cloned.length; i++) {
    const r = cloned[i];
    if (r.rank === 1) {
      r.status = 'champion';
    } else if (!isTopTier && i < promCount) {
      r.status = 'promoted';
    } else if (relegatedSchoolIds.has(r.schoolId)) {
      r.status = 'relegated';
    } else {
      r.status = 'safe';
    }
  }

  return cloned;
}

export interface LiveRowStanding {
  schoolId: string;
  rank: number;
  isTied: boolean;
  totalValidTenths: IntTenths;
  totalDiscardedTenths: IntTenths;
  totalPenaltyTenths: IntTenths;
  finalTotalTenths: IntTenths;
  revealedQuesitos: Partial<Record<QuesitoId, QuesitoResult>>;
  tiebreakerUsed?: string;
  tiebreakerDetail?: string;
}

/**
 * Calcula a classificação parcial ao vivo durante a abertura dos envelopes.
 * revealedCount: quantas notas individuais já foram lidas na ordem oficial:
 *   quesito -> jurado -> escola (ordem de desfile).
 */
export function computeLiveStandings(
  results: SchoolParadeResult[],
  regulation: DivisionRegulation,
  city: CityId,
  revealedCount: number,
  includePenalties: boolean
): LiveRowStanding[] {
  const numSchools = results.length;
  const numJudges = regulation.judgeCount;
  const perQuesitoEnvelopes = numSchools * numJudges;

  // Ordena escolas pela ordem de desfile para mapear exatamente os envelopes lidos
  const byParade = [...results].sort((a, b) => a.paradeSlot - b.paradeSlot);

  const rows: LiveRowStanding[] = byParade.map((res, sIdx) => {
    const revealedQuesitos: Partial<Record<QuesitoId, QuesitoResult>> = {};
    let totalValid = 0;
    let totalDiscarded = 0;

    for (let qIdx = 0; qIdx < regulation.readingOrder.length; qIdx++) {
      const qId = regulation.readingOrder[qIdx];
      const qStart = qIdx * perQuesitoEnvelopes;
      const qFull = res.quesitos[qId];
      if (!qFull) continue;

      const revealedRaw: Array<{ judgeIndex: number; value: IntTenths; justification?: string }> = [];
      for (let jIdx = 0; jIdx < numJudges; jIdx++) {
        const envelopeIdx = qStart + jIdx * numSchools + sIdx;
        if (envelopeIdx < revealedCount) {
          const js = qFull.scores[jIdx];
          if (js) {
            revealedRaw.push({
              judgeIndex: js.judgeIndex,
              value: js.value,
              justification: js.justification,
            });
          }
        }
      }

      if (revealedRaw.length > 0) {
        // Só aplica descarte oficial quando TODAS as notas daquele quesito da escola foram lidas
        const applyDiscardNow = revealedRaw.length === numJudges;
        const computed = applyDiscardNow
          ? applyDiscardRule(revealedRaw, regulation.discardRule)
          : {
              scores: revealedRaw.map((r) => ({ ...r, discarded: false })),
              validSum: revealedRaw.reduce((acc, r) => acc + r.value, 0),
              discardedSum: 0,
            };

        revealedQuesitos[qId] = {
          quesitoId: qId,
          scores: computed.scores,
          validSum: computed.validSum,
          discardedSum: computed.discardedSum,
        };
        totalValid += computed.validSum;
        totalDiscarded += computed.discardedSum;
      }
    }

    const penalty = includePenalties ? res.totalPenaltyTenths : 0;
    return {
      schoolId: res.schoolId,
      rank: 1,
      isTied: false,
      totalValidTenths: totalValid,
      totalDiscardedTenths: totalDiscarded,
      totalPenaltyTenths: penalty,
      finalTotalTenths: totalValid + penalty,
      revealedQuesitos,
    };
  });

  const paradeSlotBySchool = new Map(byParade.map((r) => [r.schoolId, r.paradeSlot]));
  const totalDivisionEnvelopes = numSchools * numJudges * regulation.readingOrder.length;
  const allEnvelopesRevealed = totalDivisionEnvelopes > 0 && revealedCount >= totalDivisionEnvelopes;

  const toComparable = (r: LiveRowStanding): TiebreakerComparable => {
    const quesitoValidSums: Partial<Record<QuesitoId, IntTenths>> = {};
    const quesitoDiscardedSums: Partial<Record<QuesitoId, IntTenths>> = {};
    for (const qId of ALL_QUESITOS) {
      quesitoValidSums[qId] = r.revealedQuesitos[qId]?.validSum ?? 0;
      quesitoDiscardedSums[qId] = r.revealedQuesitos[qId]?.discardedSum ?? 0;
    }
    const tens = countTensFromQuesitos(r.revealedQuesitos);
    return {
      finalTotalTenths: r.finalTotalTenths,
      totalDiscardedTenths: r.totalDiscardedTenths,
      totalPenaltyTenths: r.totalPenaltyTenths,
      validTenCount: tens.validTenCount,
      totalTenCount: tens.totalTenCount,
      sortedAllScores: tens.sortedAllScores,
      paradeSlot: paradeSlotBySchool.get(r.schoolId) ?? 0,
      schoolId: r.schoolId,
      quesitoValidSums,
      quesitoDiscardedSums,
    };
  };

  rows.sort((a, b) => {
    const cmp = compareParadeResults(
      toComparable(a),
      toComparable(b),
      regulation.tiebreakerOrder,
      city,
      { resolveAbsoluteTie: allEnvelopesRevealed }
    );
    if (cmp.diff !== 0) return cmp.diff;
    return (paradeSlotBySchool.get(a.schoolId) ?? 0) - (paradeSlotBySchool.get(b.schoolId) ?? 0);
  });

  for (let i = 0; i < rows.length; i++) {
    if (i === 0) {
      rows[i].rank = 1;
      continue;
    }
    const prev = rows[i - 1];
    const curr = rows[i];
    if (curr.finalTotalTenths === prev.finalTotalTenths) {
      const cmp = compareParadeResults(
        toComparable(prev),
        toComparable(curr),
        regulation.tiebreakerOrder,
        city,
        { resolveAbsoluteTie: allEnvelopesRevealed }
      );
      if (cmp.diff === 0 && !allEnvelopesRevealed) {
        curr.rank = prev.rank;
        curr.isTied = true;
        prev.isTied = true;
        curr.tiebreakerUsed = cmp.reason;
        prev.tiebreakerUsed = cmp.reason;
        curr.tiebreakerDetail = cmp.detail;
        prev.tiebreakerDetail = cmp.detail;
      } else {
        curr.rank = i + 1;
        prev.tiebreakerUsed = prev.tiebreakerUsed ?? cmp.reason;
        curr.tiebreakerUsed = cmp.reason;
        prev.tiebreakerDetail = prev.tiebreakerDetail ?? cmp.detail;
        curr.tiebreakerDetail = cmp.detail;
      }
    } else {
      curr.rank = i + 1;
    }
  }

  return rows;
}

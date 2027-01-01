/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AiDiplomacyEvent,
  Division,
  DivisionId,
  GameState,
  LeagueId,
  MarketNewsItem,
  School,
  SchoolParadeResult,
} from '../types/carnaval';
import { getAltaCupulaProtectedSchoolIds } from './altaCupula';
import { getDivisionHoldingMemberIds } from './holding';

function hashDip(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clampRelation(v: number): number {
  return Math.max(5, Math.min(98, Math.round(v)));
}

function getBilateral(schools: Record<string, School>, aId: string, bId: string): number {
  const a = schools[aId];
  const b = schools[bId];
  if (!a || !b) return 50;
  if (a.diplomacy?.[bId] !== undefined) return a.diplomacy[bId];
  if (b.diplomacy?.[aId] !== undefined) return b.diplomacy[aId];
  if (a.rivals.includes(bId) || b.rivals.includes(aId)) return 26;
  return a.divisionId === b.divisionId ? 54 : 50;
}

function applySymmetricDelta(
  schools: Record<string, School>,
  aId: string,
  bId: string,
  delta: number
): number {
  const a = schools[aId];
  const b = schools[bId];
  if (!a || !b || aId === bId) return 50;
  const current = getBilateral(schools, aId, bId);
  const nextVal = clampRelation(current + delta);
  schools[aId] = {
    ...a,
    diplomacy: { ...(a.diplomacy ?? {}), [bId]: nextVal },
  };
  schools[bId] = {
    ...b,
    diplomacy: { ...(b.diplomacy ?? {}), [aId]: nextVal },
  };
  return nextVal;
}

/**
 * Motor super avançado de diplomacia autônoma entre escolas controladas pela IA (IA <-> IA).
 *
 * Dinâmicas simuladas em cada temporada:
 * 1. Pactos de Sobrevivência (contra pressão da Alta Cúpula ou risco de queda comprimida)
 * 2. Visitas de Coirmãs e Alianças Estratégicas na mesma divisão/liga
 * 3. Atritos e Rivalidades pós-apuração (disputa direta por título ou recursos/impugnações)
 * 4. Integração Diplomática de Escolas Recém-Promovidas
 * 5. Reconciliação promovida por novos presidentes eleitos
 *
 * Todas as relações bilaterais atualizadas impactam diretamente votações de plenárias,
 * eleições de presidente da liga, virada de mesa e alianças para novas ligas!
 */
export function runAdvancedAiToAiDiplomacy(params: {
  state: GameState;
  schools: Record<string, School>;
  divisions: Record<DivisionId, Division>;
  resultsByDiv: Partial<Record<DivisionId, SchoolParadeResult[]>>;
  newPresidentSchoolIds: Set<string>;
  year: number;
  playerSchoolId: string | null;
}): {
  schools: Record<string, School>;
  events: AiDiplomacyEvent[];
  news: MarketNewsItem[];
} {
  const {
    state,
    divisions,
    resultsByDiv,
    newPresidentSchoolIds,
    year,
    playerSchoolId,
  } = params;
  const schools: Record<string, School> = { ...params.schools };
  const events: AiDiplomacyEvent[] = [];
  const news: MarketNewsItem[] = [];
  const actedPairs = new Set<string>();

  const pairKey = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);

  const recordEvent = (
    actor: School,
    target: School,
    div: Division,
    kind: AiDiplomacyEvent['kind'],
    delta: number,
    headline: string,
    detail: string,
    publishNews: boolean
  ) => {
    const pk = pairKey(actor.id, target.id);
    if (actedPairs.has(pk)) return;
    actedPairs.add(pk);

    const newRelation = applySymmetricDelta(schools, actor.id, target.id, delta);
    const id = `aidip_${year}_${actor.id}_${target.id}_${kind}`;
    events.push({
      id,
      year,
      city: actor.city,
      leagueId: div.leagueId as LeagueId,
      divisionId: div.id,
      actorSchoolId: actor.id,
      targetSchoolId: target.id,
      kind,
      relationDelta: delta,
      newRelation,
      headline,
      detail,
    });

    if (publishNews) {
      news.push({
        id: `news_${id}`,
        year,
        city: actor.city,
        type: 'regulation',
        headline,
        detail,
      });
    }
  };

  for (const div of Object.values(divisions)) {
    const divSchools = Object.values(schools)
      .filter((s) => s.divisionId === div.id && s.id !== playerSchoolId)
      .sort((a, b) => a.lastRank - b.lastRank);
    if (divSchools.length < 2) continue;

    const results = resultsByDiv[div.id] ?? [];
    const altaShielded = getAltaCupulaProtectedSchoolIds(state, div.id);
    const holdingShielded = getDivisionHoldingMemberIds(state, div.id);
    const totalShielded = new Set<string>([...altaShielded, ...holdingShielded]);

    // 1. PACTOS DE SOBREVIVÊNCIA (especialmente sob Alta Cúpula / bloco de desprotegidas)
    if (totalShielded.size > 0) {
      const unprotected = divSchools.filter((s) => !totalShielded.has(s.id));
      const maxPacts = Math.min(3, Math.floor(unprotected.length / 2));
      for (let i = 0; i < maxPacts; i++) {
        const a = unprotected[i];
        const b = unprotected[unprotected.length - 1 - i];
        if (!a || !b || a.id === b.id) continue;
        const delta = 10 + (hashDip(`pact-${year}-${a.id}-${b.id}`) % 6);
        recordEvent(
          a,
          b,
          div,
          'survival_pact',
          delta,
          `Pacto de sobrevivência no ${div.shortName}: ${a.shortName} e ${b.shortName} fecham bloco político`,
          `Diante das ${totalShielded.size} escola(s) blindada(s) no grupo, as diretorias de ${a.shortName} e ${b.shortName} selaram aliança de plenária (+${delta} relação) para votar juntas por proteção e expansão.`,
          div.tier <= 2 && i === 0
        );
      }
    }

    // 2. ATRITO DE TÍTULO / DISPUTA ACIRRADA NA APURAÇÃO
    if (results.length >= 2) {
      const first = results[0];
      const second = results[1];
      const gapTenths = Math.abs(first.finalTotalTenths - second.finalTotalTenths);
      if (
        gapTenths <= 8 &&
        first.schoolId !== playerSchoolId &&
        second.schoolId !== playerSchoolId
      ) {
        const s1 = schools[first.schoolId];
        const s2 = schools[second.schoolId];
        if (s1 && s2 && s1.divisionId === div.id && s2.divisionId === div.id) {
          const delta = -(7 + (hashDip(`riv-${year}-${s1.id}-${s2.id}`) % 6));
          recordEvent(
            s2,
            s1,
            div,
            'rivalry',
            delta,
            `Clima tenso no ${div.shortName}: disputa décimo a décimo esfria relação entre ${s1.shortName} e ${s2.shortName}`,
            `Separadas por apenas ${(gapTenths / 10).toFixed(1)} ponto(s) na apuração, as diretorias trocaram farpas nos bastidores (${delta} relação).`,
            div.tier <= 2
          );
        }
      }
    }

    // 3. INTEGRAÇÃO DIPLOMÁTICA DE RECÉM-PROMOVIDAS
    const promotedPeers = divSchools.filter((s) => s.lastSeasonMovement === 'promoted');
    const veteranPeers = divSchools.filter(
      (s) => s.lastSeasonMovement !== 'promoted' && s.prestige >= 55
    );
    for (const newcomer of promotedPeers.slice(0, 2)) {
      if (veteranPeers.length === 0) continue;
      const pick =
        veteranPeers[hashDip(`promo-visit-${year}-${newcomer.id}`) % veteranPeers.length];
      if (!pick || pick.id === newcomer.id) continue;
      const delta = 7 + (hashDip(`pv-delta-${year}-${newcomer.id}`) % 5);
      recordEvent(
        newcomer,
        pick,
        div,
        'visit',
        delta,
        `Diplomacia de acesso: ${newcomer.shortName} visita a quadra da ${pick.shortName}`,
        `Recém-chegada ao ${div.shortName}, a diretoria da ${newcomer.shortName} buscou aproximação institucional com a ${pick.shortName} (+${delta} relação) visando respaldo nas plenárias.`,
        div.tier === 1
      );
    }

    // 4. RECONCILIAÇÃO COM NOVOS PRESIDENTES ELEITOS
    for (const school of divSchools) {
      if (!newPresidentSchoolIds.has(school.id)) continue;
      const strainedPeer = divSchools
        .filter((other) => other.id !== school.id)
        .sort(
          (x, y) =>
            getBilateral(schools, school.id, x.id) - getBilateral(schools, school.id, y.id)
        )[0];
      if (!strainedPeer) continue;
      const currentRel = getBilateral(schools, school.id, strainedPeer.id);
      if (currentRel >= 48) continue;
      const delta = 8 + (hashDip(`reconcile-${year}-${school.id}-${strainedPeer.id}`) % 6);
      recordEvent(
        school,
        strainedPeer,
        div,
        'reconciliation',
        delta,
        `Distensão na liga: nova gestão da ${school.shortName} reabre diálogo com ${strainedPeer.shortName}`,
        `O(a) recém-empossado(a) presidente da ${school.shortName} promoveu encontro de reaproximação com a ${strainedPeer.shortName} (+${delta} relação).`,
        div.tier <= 2 && events.length < 18
      );
    }

    // 5. VISITAS DE COIRMÃS E CONSOLIDAÇÃO DE ALIANÇAS ESTRATÉGICAS
    const pairAttempts = div.tier <= 2 ? 3 : 2;
    for (let k = 0; k < pairAttempts; k++) {
      const h = hashDip(`coirma-${year}-${div.id}-${k}`);
      const a = divSchools[h % divSchools.length];
      // Prefere escolas próximas em prestígio ou já com afinidade >= 52 (ou forma eixo de oposição)
      const candidates = divSchools
        .filter((b) => b.id !== a.id && !actedPairs.has(pairKey(a.id, b.id)))
        .sort((x, y) => {
          const rx = getBilateral(schools, a.id, x.id);
          const ry = getBilateral(schools, a.id, y.id);
          return ry - rx;
        });
      if (candidates.length === 0) continue;
      const target = candidates[h % Math.min(3, candidates.length)];
      const curRel = getBilateral(schools, a.id, target.id);
      const isStrongAlliance = curRel >= 66;
      const delta = isStrongAlliance ? 5 + (h % 5) : 7 + (h % 6);
      recordEvent(
        a,
        target,
        div,
        isStrongAlliance ? 'alliance' : 'visit',
        delta,
        isStrongAlliance
          ? `Aliança consolidada no ${div.shortName}: ${a.shortName} e ${target.shortName} alinham votos`
          : `Intercâmbio de coirmãs: ${a.shortName} e ${target.shortName} estreitam laços`,
        isStrongAlliance
          ? `Em reunião de bastidores, ${a.shortName} e ${target.shortName} reafirmaram bloco comum para eleições da liga e pautas de regulamento (+${delta} relação).`
          : `As diretorias de ${a.shortName} e ${target.shortName} realizaram visita oficial de quadra e troca de pavilhões (+${delta} relação).`,
        div.tier === 1 && k === 0
      );
    }
  }

  // 6. IMPACTO DE RECURSOS/IMPUGNAÇÕES ENTRE ESCOLAS IA DA TEMPORADA ENCERRADA
  const recentAppeals = (state.appeals ?? []).filter(
    (ap) => ap.year === year - 1 && ap.targetSchoolId && ap.appellantSchoolId !== ap.targetSchoolId
  );
  for (const ap of recentAppeals) {
    if (
      ap.appellantSchoolId === playerSchoolId ||
      ap.targetSchoolId === playerSchoolId ||
      !ap.targetSchoolId
    ) {
      continue;
    }
    const a = schools[ap.appellantSchoolId];
    const b = schools[ap.targetSchoolId];
    if (!a || !b) continue;
    const div = divisions[a.divisionId];
    if (!div) continue;
    const delta = -10;
    recordEvent(
      a,
      b,
      div,
      'rivalry',
      delta,
      `Desgaste pós-recurso: relação entre ${a.shortName} e ${b.shortName} azeda após julgamento`,
      `A disputa jurídica protocolada no último Carnaval deixou marcas entre as diretorias (${delta} relação).`,
      div.tier <= 2
    );
  }

  // Limita notícias para não poluir o feed (máx. 8 manchetes diplomáticas por temporada)
  return {
    schools,
    events: events.slice(0, 36),
    news: news.slice(0, 8),
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getDivisionOrderForCity } from '../data/leagues';
import {
  ALL_QUESITOS,
  Division,
  DivisionId,
  ElectionCooldown,
  GameState,
  InterLeaguePromotionAccord,
  LeagueCouncil,
  LeagueId,
  LeaguePlenaryBallot,
  LeaguePlenaryVote,
  LeaguePresidentDecision,
  MarketNewsItem,
  Professional,
  School,
} from '../types/carnaval';
import { formatCurrency } from './scoring';
import { computeCompensatoryRelegationSpec } from './leagueFund';
import { applyInflationToCost, getPriceIndex } from './economy';
import { getRecentAppealPoliticalMemory } from './appeals';

export const ELECTION_COOLDOWN_YEARS = 5;
export const ALLIANCE_THRESHOLD = 72;
/** Diplomacia mínima bilateral para escolas fora da Holding se unirem na Aliança de Oposição */
export const OUTSIDER_ALLIANCE_PAIR_THRESHOLD = 68;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getBilateralRel(schools: Record<string, School>, aId: string, bId: string): number {
  if (aId === bId) return 100;
  const a = schools[aId];
  const b = schools[bId];
  if (!a || !b) return 50;
  const direct = a.diplomacy?.[bId];
  if (typeof direct === 'number') return clamp(direct, 0, 100);
  const rev = b.diplomacy?.[aId];
  if (typeof rev === 'number') return clamp(rev, 0, 100);
  if (a.rivals.includes(bId) || b.rivals.includes(aId)) return 26;
  return 54;
}

function getSchoolPresName(school: School): string {
  return school.presidentName?.trim() || `Diretoria ${school.shortName}`;
}

/* ============================================================================
 * 0. JURISDIÇÃO ESTRITA POR GRUPO (DIVISÃO) E POR LIGA (JOGADOR E IA)
 * ========================================================================== */

/** Retorna true se a escola pertence exatamente à divisão informada. */
export function isSchoolInDivision(
  state: GameState,
  schoolId: string | null | undefined,
  divisionId: DivisionId
): boolean {
  if (!schoolId) return false;
  return state.schools[schoolId]?.divisionId === divisionId;
}

/** Retorna true se a escola pertence a alguma divisão vinculada à liga informada. */
export function isSchoolInLeague(
  state: GameState,
  schoolId: string | null | undefined,
  leagueId: LeagueId
): boolean {
  if (!schoolId) return false;
  const school = state.schools[schoolId];
  if (!school) return false;
  return state.divisions[school.divisionId]?.leagueId === leagueId;
}

/**
 * Verifica se o jogador pode votar ou tomar decisões de governança em uma divisão específica.
 * No modo normal, apenas presidentes de escolas QUE PERTENCEM àquela divisão podem votar/decidir.
 */
export function canPlayerActInDivision(state: GameState, divisionId: DivisionId): boolean {
  if (state.directorMode) return true;
  if (state.playerRole === 'carnavalesco') return false;
  if (state.presidency?.councilOppositionMode) return false;
  return isSchoolInDivision(state, state.playerSchoolId, divisionId);
}

/**
 * Verifica se o jogador pode votar ou tomar decisões institucionais em uma liga específica
 * (eleição de presidente da liga, indicação de candidato, conselho, articulação presidencial).
 */
export function canPlayerActInLeague(state: GameState, leagueId: LeagueId): boolean {
  if (state.directorMode) return true;
  if (state.playerRole === 'carnavalesco') return false;
  if (state.presidency?.councilOppositionMode) return false;
  return isSchoolInLeague(state, state.playerSchoolId, leagueId);
}

/* ============================================================================
 * 1. DECISÃO DO NÚMERO DE ALEGORIAS PELO CARNAVALESCO (JOGADOR E IA)
 * ========================================================================== */

export function getDivisionAlegoriaBounds(division: Division): { min: number; max: number } {
  const defaultMin = division.tier === 1 ? 5 : division.tier === 2 ? 3 : 3;
  const defaultMax = division.tier === 1 ? 6 : division.tier === 2 ? 5 : 4;
  const min = clamp(division.regulation.minAlegorias ?? defaultMin, 3, 8);
  const max = clamp(Math.max(min, division.regulation.maxAlegorias ?? defaultMax), min, 8);
  return { min, max };
}

/**
 * O carnavalesco decide autonomamente o número de carros alegóricos dentro dos limites
 * do regulamento da liga, avaliando luxo/criatividade, custo-benefício, caixa e crise.
 */
export function decideCarnavalescoAlegorias(
  school: School,
  division: Division,
  carnavalesco?: Professional | null
): { count: number; decidedBy: string; rationale: string } {
  const { min, max } = getDivisionAlegoriaBounds(division);
  const name = carnavalesco?.name ?? 'Comissão de Carnaval';

  if (min === max) {
    return {
      count: min,
      decidedBy: name,
      rationale: `Regulamento da liga fixa exatamente ${min} alegorias no ${division.shortName}.`,
    };
  }

  const luxo = carnavalesco?.attributes.luxo ?? carnavalesco?.overall ?? 68;
  const criat = carnavalesco?.attributes.criatividade ?? carnavalesco?.overall ?? 68;
  const custoBen = carnavalesco?.attributes.custoBeneficio ?? carnavalesco?.overall ?? 68;
  const hasCrisis = Boolean(school.financialCrisis && !school.financialCrisis.settled);
  const cashRatio = school.annualRevenue > 0 ? school.budget / school.annualRevenue : 0.4;

  // Score de ambição plástica (0..1)
  let ambition = 0.48 + ((luxo + criat) / 2 - 70) * 0.014 - (custoBen - 72) * 0.006;
  if (cashRatio >= 0.85) ambition += 0.22;
  else if (cashRatio >= 0.5) ambition += 0.08;
  else if (cashRatio < 0.22) ambition -= 0.26;
  if (school.patronId) ambition += 0.14;
  if (school.prestige >= 84) ambition += 0.1;
  if (hasCrisis) ambition -= 0.35;

  const span = max - min;
  const chosen = clamp(Math.round(min + clamp(ambition, 0, 1) * span), min, max);

  let rationale: string;
  if (chosen === max) {
    rationale = `${name} optou pelo teto do regulamento (${chosen} carros) para maximizar o impacto visual na avenida.`;
  } else if (chosen === min) {
    rationale = hasCrisis || cashRatio < 0.28
      ? `${name} enxugou o projeto para ${chosen} carros (mínimo da liga) priorizando acabamento e equilíbrio financeiro.`
      : `${name} escolheu ${chosen} carros mais compactos e bem acabados (foco em leitura de enredo e cronômetro).`;
  } else {
    rationale = `${name} planejou ${chosen} carros alegóricos (faixa ${min}–${max}) equilibrando grandiosidade e custo de barracão.`;
  }

  return { count: chosen, decidedBy: name, rationale };
}

export function setSchoolAlegoriasPlanned(
  state: GameState,
  schoolId: string,
  count: number,
  decidedByOverride?: string
): { nextState: GameState; ok: boolean; message: string } {
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  const div = state.divisions[school.divisionId];
  if (!div) return { nextState: state, ok: false, message: 'Divisão não encontrada.' };

  const { min, max } = getDivisionAlegoriaBounds(div);
  const clamped = clamp(Math.round(count), min, max);
  const carn = Object.values(state.professionals).find(
    (p) => p.schoolId === schoolId && p.role === 'carnavalesco'
  );
  const decider = decidedByOverride ?? carn?.name ?? 'Carnavalesco(a)';
  const rationale =
    clamped === max
      ? `Projeto monumental com ${clamped} alegorias (máximo permitido pelo regulamento do ${div.shortName}).`
      : clamped === min
        ? `Projeto enxuto com ${clamped} alegorias (mínimo do regulamento) para acabamento refinado.`
        : `Projeto equilibrado com ${clamped} alegorias dentro da faixa oficial (${min}–${max}).`;

  return {
    ok: true,
    message: `${decider} definiu ${clamped} alegorias para o desfile da ${school.shortName}.`,
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [schoolId]: {
          ...school,
          preparation: {
            ...school.preparation,
            alegoriasPlanned: clamped,
            alegoriasDecidedBy: decider,
            alegoriasRationale: rationale,
          },
        },
      },
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Garante que todas as escolas tenham seu número de alegorias definido pelo carnavalesco
 * e sempre enquadrado dentro do regulamento vigente da liga (após votação ou virada de ano).
 */
export function syncAllSchoolsAlegoriasByCarnavalesco(state: GameState): GameState {
  const carnBySchool = new Map<string, Professional>();
  for (const pro of Object.values(state.professionals)) {
    if (pro.schoolId && pro.role === 'carnavalesco') {
      carnBySchool.set(pro.schoolId, pro);
    }
  }

  let changed = false;
  const nextSchools: Record<string, School> = { ...state.schools };

  for (const s of Object.values(state.schools)) {
    const div = state.divisions[s.divisionId];
    if (!div) continue;
    const { min, max } = getDivisionAlegoriaBounds(div);
    const cur = s.preparation.alegoriasPlanned;

    if (typeof cur !== 'number' || cur < min || cur > max) {
      const carn = carnBySchool.get(s.id) ?? null;
      const decision = decideCarnavalescoAlegorias(s, div, carn);
      nextSchools[s.id] = {
        ...s,
        preparation: {
          ...s.preparation,
          alegoriasPlanned: decision.count,
          alegoriasDecidedBy: decision.decidedBy,
          alegoriasRationale: decision.rationale,
        },
      };
      changed = true;
    }
  }

  return changed ? { ...state, schools: nextSchools } : state;
}

/* ============================================================================
 * 2. RELAÇÃO COM O PRESIDENTE DA LIGA & PALAVRA FINAL EM PLENÁRIA
 * ========================================================================== */

export function seedLeaguePresidentRelations(
  state: GameState,
  leagueId: LeagueId,
  nominatedBySchoolId: string | null,
  existing?: Record<string, number>
): Record<string, number> {
  const rels: Record<string, number> = { ...(existing ?? {}) };
  const league = state.leagues[leagueId];
  const holdingSet = new Set(league?.holdingSchoolIds ?? []);

  for (const s of Object.values(state.schools)) {
    const div = state.divisions[s.divisionId];
    if (!div || div.leagueId !== leagueId) continue;
    if (typeof rels[s.id] === 'number') continue;

    let base = 48 + Math.round((s.prestige - 65) * 0.25);
    if (nominatedBySchoolId && s.id === nominatedBySchoolId) base += 28;
    else if (nominatedBySchoolId) {
      const bil = getBilateralRel(state.schools, s.id, nominatedBySchoolId);
      if (bil >= 70) base += 12;
      else if (bil <= 34) base -= 14;
    }
    if (holdingSet.has(s.id)) base += 16;
    if (s.patronId) base += 7;
    if (s.financialCrisis && !s.financialCrisis.settled) base -= 10;

    rels[s.id] = clamp(base, 18, 96);
  }
  return rels;
}

export function getLeaguePresidentRelation(
  state: GameState,
  leagueId: LeagueId,
  schoolId?: string | null
): number {
  if (!schoolId) return 55;
  const pres = state.councils?.[leagueId]?.president;
  if (!pres) return 55;
  const existing = pres.relationsBySchool?.[schoolId];
  if (typeof existing === 'number') return clamp(existing, 0, 100);
  if (pres.nominatedBySchoolId === schoolId) return 82;
  const s = state.schools[schoolId];
  if (!s) return 55;
  let base = 50 + Math.round((s.prestige - 68) * 0.22) + (s.patronId ? 6 : 0);
  if (pres.nominatedBySchoolId) {
    const bil = getBilateralRel(state.schools, schoolId, pres.nominatedBySchoolId);
    base += Math.round((bil - 52) * 0.28);
  }
  return clamp(base, 15, 95);
}

export function adjustLeaguePresidentRelation(
  state: GameState,
  leagueId: LeagueId,
  schoolId: string,
  delta: number
): GameState {
  const council = state.councils?.[leagueId];
  if (!council?.president) return state;
  const current = getLeaguePresidentRelation(state, leagueId, schoolId);
  const nextVal = clamp(Math.round(current + delta), 0, 100);
  const seeded = seedLeaguePresidentRelations(
    state,
    leagueId,
    council.president.nominatedBySchoolId,
    council.president.relationsBySchool
  );
  seeded[schoolId] = nextVal;
  return {
    ...state,
    councils: {
      ...state.councils!,
      [leagueId]: {
        ...council,
        president: {
          ...council.president,
          relationsBySchool: seeded,
        },
      },
    },
  };
}

export type PresidentDiplomacyAction = 'visit' | 'align' | 'fund_support';

export function getPresidentDiplomacyCost(
  state: GameState,
  divisionBaseBudget: number,
  action: PresidentDiplomacyAction
): number {
  if (action === 'visit') return 0;
  const raw =
    action === 'align'
      ? Math.max(5_000, Math.round((divisionBaseBudget * 0.008) / 1000) * 1000)
      : Math.max(12_000, Math.round((divisionBaseBudget * 0.02) / 1000) * 1000);
  return applyInflationToCost(raw, getPriceIndex(state), 1000);
}

export function performPresidentDiplomacy(
  state: GameState,
  leagueId: LeagueId,
  schoolId: string,
  action: PresidentDiplomacyAction
): { nextState: GameState; ok: boolean; message: string } {
  const council = state.councils?.[leagueId];
  const league = state.leagues[leagueId];
  const school = state.schools[schoolId];
  if (!council?.president || !league || !school) {
    return { nextState: state, ok: false, message: 'Presidência da liga indisponível.' };
  }
  const div = state.divisions[school.divisionId];
  if (!div) return { nextState: state, ok: false, message: 'Divisão inválida.' };
  if (div.leagueId !== leagueId) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição bloqueada: a ${school.shortName} não pertence à ${league.acronym} e não pode articular decisões em outra liga.`,
    };
  }
  if (!state.directorMode && (state.playerRole === 'carnavalesco' || state.playerSchoolId !== schoolId)) {
    return {
      nextState: state,
      ok: false,
      message: 'Apenas a presidência da própria agremiação pode articular diretamente com o presidente da liga.',
    };
  }

  const periodKey = state.year * 100 + Math.max(1, Math.round(state.week || 1));
  const actKey = `${schoolId}:${leagueId}`;
  if ((state.presidentDiplomacyActed?.[actKey] ?? 0) === periodKey && !state.directorMode) {
    return {
      nextState: state,
      ok: false,
      message: `A ${school.shortName} já realizou articulação com ${council.president.name} neste mês.`,
    };
  }

  const cost = getPresidentDiplomacyCost(state, div.baseBudget, action);
  let gain = 0;
  let desc = '';
  if (action === 'visit') {
    gain = 4 + (school.prestige >= 75 ? 2 : 0);
    desc = `Visita institucional de cortesia a ${council.president.name} (${league.acronym})`;
  } else if (action === 'align') {
    gain = 9 + (school.patronId ? 2 : 0);
    desc = `Alinhamento político e apoio a eventos oficiais da ${league.acronym}`;
  } else {
    gain = 15;
    desc = `Aporte voluntário à caixinha institucional da ${league.acronym}`;
  }

  if (cost > 0 && school.budget < cost) {
    return {
      nextState: state,
      ok: false,
      message: `Caixa insuficiente (${formatCurrency(cost)} necessários).`,
    };
  }

  let next = adjustLeaguePresidentRelation(state, leagueId, schoolId, gain);
  const nextSchool: School = {
    ...next.schools[schoolId],
    budget: next.schools[schoolId].budget - cost,
    politicalInfluence: clamp((next.schools[schoolId].politicalInfluence ?? 55) + (action === 'fund_support' ? 2 : 1), 10, 100),
  };
  next = {
    ...next,
    schools: { ...next.schools, [schoolId]: nextSchool },
    presidentDiplomacyActed: {
      ...(next.presidentDiplomacyActed ?? {}),
      [actKey]: periodKey,
    },
    lastSavedAt: new Date().toISOString(),
  };

  if (action === 'fund_support' && next.divisionFunds?.[div.id]) {
    const f = next.divisionFunds[div.id]!;
    next = {
      ...next,
      divisionFunds: {
        ...next.divisionFunds,
        [div.id]: { ...f, balance: f.balance + cost, collectedThisYear: f.collectedThisYear + cost },
      },
    };
  }

  const newRel = getLeaguePresidentRelation(next, leagueId, schoolId);
  return {
    ok: true,
    nextState: next,
    message: `${desc}: relação com ${council.president.name} subiu para ${newRel}/100 (+${gain}).`,
  };
}

/**
 * Avalia a **PALAVRA FINAL** do Presidente da Liga em qualquer plenária!
 * As escolas (jogador e IA) precisam manter boa relação com o presidente da liga:
 * - Relação baixa (< 38 ou < 46 em votação apertada / virada de mesa) pode gerar **VETO presidencial** mesmo com maioria!
 * - Em empate, o presidente decide pelo seu nível de relação com o proponente/beneficiados.
 * - Em derrota apertada (diferença <= 2 votos), relação excelente (>= 74 ou indicado >= 66) pode gerar **aprovação por palavra final**!
 */
export function evaluateLeaguePresidentFinalSay(
  state: GameState,
  leagueId: LeagueId,
  params: {
    votesFor: number;
    votesAgainst: number;
    proposerSchoolId?: string | null;
    beneficiarySchoolIds?: string[];
    isViradaDeMesa?: boolean;
    isInterLeagueAccord?: boolean;
    directorAutoApprove?: boolean;
    holdingShieldBonus?: number;
    holdingCodename?: string;
    mpRiskScore?: number;
    mpHasActiveTac?: boolean;
    mpOfficeShort?: string;
  }
): {
  approved: boolean;
  decision: LeaguePresidentDecision;
  presidentName: string;
  relation: number;
  note: string;
} {
  const council = state.councils?.[leagueId];
  const pres = council?.president;
  const presName = pres?.name ?? 'Presidência da Liga';

  const keySchoolIds = [
    ...(params.proposerSchoolId ? [params.proposerSchoolId] : []),
    ...(params.beneficiarySchoolIds ?? []),
  ];
  const uniqueIds = Array.from(new Set(keySchoolIds));

  const relation =
    uniqueIds.length > 0
      ? Math.round(
          uniqueIds.reduce((sum, id) => sum + getLeaguePresidentRelation(state, leagueId, id), 0) /
            uniqueIds.length
        )
      : 56;

  const isSponsorAlly = Boolean(
    pres?.nominatedBySchoolId && uniqueIds.includes(pres.nominatedBySchoolId)
  );
  const holdingBonus = Math.max(0, params.holdingShieldBonus ?? 0);
  const holdingTag = params.holdingCodename ? ` (${params.holdingCodename})` : '';
  const mpRisk = params.mpRiskScore ?? 0;
  const mpTac = Boolean(params.mpHasActiveTac);
  const mpTag = params.mpOfficeShort ?? 'MP';
  const effectiveRel = clamp(relation + (isSponsorAlly ? 8 : 0) + holdingBonus, 0, 100);
  const margin = params.votesFor - params.votesAgainst;

  if (params.directorAutoApprove) {
    return {
      approved: true,
      decision: 'sanctioned',
      presidentName: presName,
      relation,
      note: `${presName} homologou a deliberação soberana do Modo Diretor.`,
    };
  }

  // Avaliação jurídica da presidência diante de risco elevado do Ministério Público / TAC ativo
  if (params.isViradaDeMesa && (mpTac || mpRisk >= 56)) {
    const mpPressureVetoChance = clamp(
      (mpTac ? 0.54 : 0.18) +
        Math.max(0, (mpRisk - 54) * 0.014) -
        (holdingBonus >= 10 ? 0.14 : 0) -
        (effectiveRel >= 82 ? 0.1 : 0),
      0.12,
      0.86
    );
    if (margin >= 0 && Math.random() < mpPressureVetoChance) {
      return {
        approved: false,
        decision: 'vetoed',
        presidentName: presName,
        relation,
        note: mpTac
          ? `VETO POR RISCO JURÍDICO: ${presName} barrou a virada de mesa (${params.votesFor}×${params.votesAgainst}) para evitar descumprimento do TAC do ${mpTag} e multa de até 50% na caixinha.`
          : `VETO PREVENTIVO (${mpTag}): Apesar do placar (${params.votesFor}×${params.votesAgainst}), ${presName} vetou a virada de mesa diante do risco elevado de intervenção do ${mpTag} (${mpRisk}%).`,
      };
    }
  }

  // Caso 1: Empate na plenária -> Presidente tem o voto de minerva / palavra final
  if (margin === 0) {
    const tieReq = params.isViradaDeMesa && (mpTac || mpRisk >= 60) ? 72 : 52;
    if (effectiveRel >= tieReq) {
      return {
        approved: true,
        decision: 'tiebreaker_approved',
        presidentName: presName,
        relation,
        note:
          holdingBonus > 0
            ? `Empate (${params.votesFor}×${params.votesAgainst}): ${presName} desempatou A FAVOR em sintonia com o pacto da cúpula${holdingTag} (relação ${relation}/100).`
            : `Empate (${params.votesFor}×${params.votesAgainst}): ${presName} deu a palavra final A FAVOR pela boa relação institucional (${relation}/100).`,
      };
    }
    return {
      approved: false,
      decision: 'vetoed',
      presidentName: presName,
      relation,
      note:
        params.isViradaDeMesa && (mpTac || mpRisk >= 60)
          ? `Empate (${params.votesFor}×${params.votesAgainst}): ${presName} recusou a virada de mesa pelo alerta do ${mpTag} (${mpRisk}%).`
          : `Empate (${params.votesFor}×${params.votesAgainst}): ${presName} vetou a pauta por falta de alinhamento com a presidência (${relation}/100).`,
    };
  }

  // Caso 2: Maioria votou A FAVOR -> Presidente pode sancionar ou VETAR
  if (margin > 0) {
    const vetoThreshold = params.isViradaDeMesa ? 46 : params.isInterLeagueAccord ? 42 : 36;
    const isNarrow = margin <= 2;
    const effectiveThreshold = isNarrow ? vetoThreshold + 6 : vetoThreshold;

    if (effectiveRel < effectiveThreshold) {
      const vetoChance = clamp(0.45 + (effectiveThreshold - effectiveRel) * 0.03, 0.35, 0.92);
      if (Math.random() < vetoChance) {
        return {
          approved: false,
          decision: 'vetoed',
          presidentName: presName,
          relation,
          note: `VETO PRESIDENCIAL: Apesar da maioria (${params.votesFor}×${params.votesAgainst}), ${presName} usou a palavra final e barrou a decisão devido à relação desgastada (${relation}/100).`,
        };
      }
    }

    return {
      approved: true,
      decision: 'sanctioned',
      presidentName: presName,
      relation,
      note:
        holdingBonus >= 10
          ? `${presName} sancionou a blindagem aprovada pela plenária em alinhamento com os patronos da cúpula${holdingTag} (${params.votesFor}×${params.votesAgainst}).`
          : `${presName} sancionou a aprovação da plenária (${params.votesFor}×${params.votesAgainst} · relação ${relation}/100).`,
    };
  }

  // Caso 3: Maioria votou CONTRA -> Se derrota for apertada e relação (ou pacto da holding) for altíssima, presidente pode usar palavra final
  // Bloqueia canetada presidencial se houver TAC vigente ou risco crítico do MP!
  const mpBlocksOverride = Boolean(params.isViradaDeMesa && (mpTac || mpRisk >= 68));
  const deficit = Math.abs(margin);
  const maxOverrideDeficit = holdingBonus >= 14 ? 3 : 2;
  const overrideReq = params.isViradaDeMesa ? (holdingBonus >= 10 ? 72 : 78) : 74;
  if (!mpBlocksOverride && deficit <= maxOverrideDeficit && effectiveRel >= overrideReq) {
    const overrideChance = clamp(
      0.34 +
        (effectiveRel - overrideReq) * 0.035 +
        (isSponsorAlly ? 0.14 : 0) +
        (holdingBonus >= 10 ? 0.16 : 0) -
        (params.isViradaDeMesa ? Math.max(0, (mpRisk - 35) * 0.008) : 0),
      0.18,
      0.86
    );
    if (Math.random() < overrideChance) {
      return {
        approved: true,
        decision: 'override_approved',
        presidentName: presName,
        relation,
        note:
          holdingBonus >= 10
            ? `PALAVRA FINAL DA CÚPULA: Mesmo com placar desfavorável (${params.votesFor}×${params.votesAgainst}), ${presName} bancou a proteção à elite sob articulação direta${holdingTag}.`
            : `PALAVRA FINAL: Mesmo com placar apertado contra (${params.votesFor}×${params.votesAgainst}), ${presName} bancou e aprovou a pauta graças ao forte prestígio político (${relation}/100).`,
      };
    }
  }

  return {
    approved: false,
    decision: 'vetoed',
    presidentName: presName,
    relation,
    note: mpBlocksOverride
      ? `${presName} acatou a rejeição da plenária (${params.votesFor}×${params.votesAgainst}) — risco jurídico no ${mpTag} (${mpRisk}%) impediu qualquer manobra presidencial.`
      : `${presName} manteve a rejeição da plenária (${params.votesFor}×${params.votesAgainst} · relação ${relation}/100).`,
  };
}

export function recordPresidentDecisionStats(
  state: GameState,
  leagueId: LeagueId,
  decision: LeaguePresidentDecision
): GameState {
  const council = state.councils?.[leagueId];
  if (!council?.president) return state;
  const isVeto = decision === 'vetoed';
  return {
    ...state,
    councils: {
      ...state.councils!,
      [leagueId]: {
        ...council,
        president: {
          ...council.president,
          sanctionCount: (council.president.sanctionCount ?? 0) + (isVeto ? 0 : 1),
          vetoCount: (council.president.vetoCount ?? 0) + (isVeto ? 1 : 0),
        },
      },
    },
  };
}

/* ============================================================================
 * 3. ACORDOS ENTRE LIGAS INFERIORES E SUPERIORES (NÚMERO DE ACESSOS)
 * ========================================================================== */

export function getUpperDivisionFor(
  divisions: Record<DivisionId, Division>,
  lowerDivId: DivisionId
): Division | null {
  const lower = divisions[lowerDivId];
  if (!lower) return null;
  const order = getDivisionOrderForCity(lower.city);
  const idx = order.indexOf(lowerDivId);
  if (idx <= 0) return null;
  return divisions[order[idx - 1]] ?? null;
}

export function getLowerDivisionFor(
  divisions: Record<DivisionId, Division>,
  upperDivId: DivisionId
): Division | null {
  const upper = divisions[upperDivId];
  if (!upper) return null;
  const order = getDivisionOrderForCity(upper.city);
  const idx = order.indexOf(upperDivId);
  if (idx < 0 || idx >= order.length - 1) return null;
  return divisions[order[idx + 1]] ?? null;
}

/**
 * Avalia estrategicamente a viabilidade político-financeira (0..100) e o pacote de concessão
 * ideal para um pedido de acordo de vagas de acesso entre uma liga inferior e sua liga superior.
 */
export function evaluateInterLeagueAccordPackage(
  state: GameState,
  lowerDivisionId: DivisionId,
  requestedPromotionCount: number
): {
  negotiationScore: number;
  concessionType: NonNullable<InterLeaguePromotionAccord['concessionType']>;
  concessionLabel: string;
} {
  const lower = state.divisions[lowerDivisionId];
  const upper = lower ? getUpperDivisionFor(state.divisions, lowerDivisionId) : null;
  if (!lower || !upper) {
    return {
      negotiationScore: 50,
      concessionType: 'standard',
      concessionLabel: 'Protocolo padrão de calendário interligas',
    };
  }

  const lowerSchools = Object.values(state.schools).filter((s) => s.divisionId === lower.id);
  const upperSchools = Object.values(state.schools).filter((s) => s.divisionId === upper.id);
  const isExpanding = requestedPromotionCount > lower.regulation.promotionCount;
  const delta = Math.abs(requestedPromotionCount - lower.regulation.promotionCount);
  const excessInUpper = Math.max(0, upperSchools.length - upper.regulation.targetSchoolCount);
  const upperFund = state.divisionFunds?.[upper.id];
  const fundRatio = upperFund ? upperFund.balance / Math.max(1, upperFund.healthyTarget) : 1;

  // Escolas tradicionais ou fortes presas no grupo inferior elevam apelo comercial/audiência
  const strongLowerContenders = lowerSchools.filter(
    (s) => s.prestige >= 74 || s.historicalTitles > 0 || s.lastSeasonMovement === 'relegated'
  );

  // Mede ponte diplomática real entre as escolas do grupo superior e as candidatas do grupo inferior
  let alliedPairs = 0;
  for (const us of upperSchools) {
    const hasAllyBelow = lowerSchools.some(
      (ls) =>
        (ls.lastRank <= 5 || ls.prestige >= 68) &&
        getBilateralRel(state.schools, us.id, ls.id) >= 66 &&
        !us.rivals.includes(ls.id)
    );
    if (hasAllyBelow) alliedPairs++;
  }
  const allyShare = upperSchools.length > 0 ? alliedPairs / upperSchools.length : 0;

  let concessionType: NonNullable<InterLeaguePromotionAccord['concessionType']> = 'standard';
  let concessionLabel = 'Protocolo padrão de equilíbrio de acessos entre divisões';
  let concessionBonus = 0;

  if (isExpanding) {
    if (excessInUpper > 0) {
      concessionType = 'compensatory_guarantee';
      concessionLabel =
        'Cláusula de rebaixamento compensatório automático na liga superior para evitar inchaço';
      concessionBonus = 10;
    } else if (fundRatio < 0.96) {
      concessionType = 'revenue_share';
      concessionLabel =
        'Contrapartida solidária de 5% da caixinha inferior para custear estrutura da divisão superior';
      concessionBonus = 12;
    } else if (delta >= 2 || requestedPromotionCount >= 3) {
      concessionType = 'gradual_cycle';
      concessionLabel =
        'Compromisso de revisão técnica bianual da média de notas e audiência das promovidas';
      concessionBonus = 8;
    }
  } else {
    concessionType = 'gradual_cycle';
    concessionLabel = 'Pacto de estabilidade financeira e proteção contra rotatividade excessiva';
    concessionBonus = 14;
  }

  let score = isExpanding ? 44 : 66;
  if (isExpanding) {
    score += Math.round(allyShare * 26);
    score += Math.min(14, strongLowerContenders.length * 4);
    score += fundRatio >= 1.12 ? 10 : fundRatio < 0.8 ? -16 : 0;
    score -= excessInUpper * 14;
    score -= Math.max(0, delta - 1) * 18;
    if (requestedPromotionCount >= 3) score -= 10;
  } else {
    score += excessInUpper * 10;
    score += fundRatio < 0.9 ? 10 : 0;
  }
  score += concessionBonus;

  return {
    negotiationScore: clamp(Math.round(score), 8, 95),
    concessionType,
    concessionLabel,
  };
}

export function proposeInterLeaguePromotionAccord(
  state: GameState,
  lowerDivisionId: DivisionId,
  requestedPromotionCount: number,
  options?: {
    proposerSchoolId?: string;
    proposedByAI?: boolean;
    rationale?: string;
    deferUpperVote?: boolean;
  }
): { nextState: GameState; ok: boolean; accord?: InterLeaguePromotionAccord; message: string } {
  const lower = state.divisions[lowerDivisionId];
  if (!lower) return { nextState: state, ok: false, message: 'Divisão inferior não encontrada.' };
  const upper = getUpperDivisionFor(state.divisions, lowerDivisionId);
  if (!upper) {
    return {
      nextState: state,
      ok: false,
      message: `${lower.shortName} já é a elite da cidade e não possui divisão superior.`,
    };
  }

  // Jurisdição estrita: jogador só pode propor acordo pela SUA própria divisão inferior
  if (!options?.proposedByAI && !canPlayerActInDivision(state, lowerDivisionId)) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição bloqueada: apenas escolas pertencentes ao ${lower.shortName} podem propor acordo de acessos para este grupo.`,
    };
  }
  // Jurisdição estrita para IA: proponente deve pertencer à divisão inferior
  if (options?.proposerSchoolId && !isSchoolInDivision(state, options.proposerSchoolId, lowerDivisionId)) {
    return {
      nextState: state,
      ok: false,
      message: `A escola proponente não pertence ao ${lower.shortName}.`,
    };
  }

  const lowerSchools = Object.values(state.schools).filter((s) => s.divisionId === lowerDivisionId);
  const req = clamp(Math.round(requestedPromotionCount), 1, 4);
  if (lowerSchools.length <= 12 && req >= 2) {
    return {
      nextState: state,
      ok: false,
      message: `O ${lower.shortName} possui ${lowerSchools.length} escolas (≤ 12): acesso de 2 ou mais agremiações só é permitido em divisões com 13 ou mais participantes.`,
    };
  }
  if (req === lower.regulation.promotionCount) {
    return {
      nextState: state,
      ok: false,
      message: `O ${lower.shortName} já possui ${req} vaga(s) de acesso acordada(s).`,
    };
  }

  const existingActive = (state.interLeagueAccords ?? []).find(
    (a) =>
      a.lowerDivisionId === lowerDivisionId &&
      a.year === state.year &&
      (a.status === 'pending_upper_vote' || a.status === 'pending_lower_plenary')
  );
  if (existingActive) {
    return {
      nextState: state,
      ok: false,
      message:
        existingActive.status === 'pending_lower_plenary'
          ? `Já existe um acordo aprovado pelo ${upper.shortName} (${existingActive.requestedPromotionCount} acessos) aguardando votação final na plenária do ${lower.shortName}!`
          : `Já existe um pedido de acordo pendente de votação no ${upper.shortName} (${existingActive.requestedPromotionCount} acessos).`,
    };
  }

  const proposerSchool =
    options?.proposerSchoolId && isSchoolInDivision(state, options.proposerSchoolId, lowerDivisionId)
      ? state.schools[options.proposerSchoolId]
      : !state.directorMode && isSchoolInDivision(state, state.playerSchoolId, lowerDivisionId)
        ? state.schools[state.playerSchoolId!]
        : [...lowerSchools].sort((a, b) => (b.politicalInfluence ?? 55) - (a.politicalInfluence ?? 55))[0];

  const lowerLeague = state.leagues[lower.leagueId];
  const upperLeague = state.leagues[upper.leagueId];
  const pkg = evaluateInterLeagueAccordPackage(state, lowerDivisionId, req);

  const accord: InterLeaguePromotionAccord = {
    id: `accord_${state.year}_${lowerDivisionId}_${Date.now()}`,
    year: state.year,
    city: lower.city,
    lowerDivisionId,
    lowerLeagueId: lower.leagueId,
    upperDivisionId: upper.id,
    upperLeagueId: upper.leagueId,
    currentPromotionCount: lower.regulation.promotionCount,
    requestedPromotionCount: req,
    proposerSchoolId: proposerSchool?.id,
    proposerSchoolName: proposerSchool?.shortName ?? lowerLeague?.acronym ?? lower.shortName,
    proposedByAI: Boolean(options?.proposedByAI),
    rationale:
      options?.rationale ??
      (req > lower.regulation.promotionCount
        ? `A ${lowerLeague?.acronym ?? lower.shortName} propõe acordo à ${upperLeague?.acronym ?? upper.shortName} para ampliar o acesso de ${lower.regulation.promotionCount} para ${req} escolas antes de votar na própria plenária.`
        : `A ${lowerLeague?.acronym ?? lower.shortName} propõe alinhar o acesso de ${lower.regulation.promotionCount} para ${req} vaga(s) junto à ${upperLeague?.acronym ?? upper.shortName} antes da votação em sua plenária.`),
    concessionType: pkg.concessionType,
    concessionLabel: pkg.concessionLabel,
    negotiationScore: pkg.negotiationScore,
    status: 'pending_upper_vote',
  };

  const newsItem: MarketNewsItem = {
    id: `news_accord_prop_${accord.id}`,
    year: state.year,
    city: lower.city,
    type: 'regulation',
    headline: `${lowerLeague?.acronym ?? lower.shortName} busca acordo de ${req} acessos com a ${upperLeague?.acronym ?? upper.shortName}`,
    detail: `Etapa 1/2: antes de votar em sua própria plenária, a liga inferior enviou o pacto para análise e voto das escolas do ${upper.shortName} (${pkg.concessionLabel}).`,
  };

  let nextState: GameState = {
    ...state,
    interLeagueAccords: [accord, ...(state.interLeagueAccords ?? [])].slice(0, 30),
    news: [newsItem, ...state.news].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };

  // Se o grupo superior é controlado 100% pela IA (jogador não pertence ao grupo superior e não está em directorMode),
  // a plenária da liga superior delibera imediatamente com IA altamente inteligente!
  const upperControlledByPlayer = state.directorMode || canPlayerActInDivision(nextState, upper.id);
  if (!options?.deferUpperVote && !upperControlledByPlayer) {
    const upperRes = voteInterLeagueAccordPlenary(nextState, accord.id, undefined, { aiAuto: true });
    if (upperRes.ok && upperRes.accord) {
      return {
        ok: true,
        accord: upperRes.accord,
        nextState: upperRes.nextState,
        message: upperRes.message,
      };
    }
  }

  return {
    ok: true,
    accord,
    message: `Etapa 1/2: proposta de acordo (${req} acessos · viabilidade ${pkg.negotiationScore}%) enviada para votação das escolas do ${upper.shortName}!`,
    nextState,
  };
}

/**
 * ETAPA 1 — Plenária da liga SUPERIOR vota o acordo de acessos enviado pela liga INFERIOR.
 * Jurisdição estrita: APENAS escolas da divisão superior votam!
 * Se aprovado pela liga superior, avança para `pending_lower_plenary` (Etapa 2: plenária da liga inferior).
 */
export function voteInterLeagueAccordPlenary(
  state: GameState,
  accordId: string,
  playerVote?: 'for' | 'against' | 'abstain',
  options?: { aiAuto?: boolean }
): { nextState: GameState; ok: boolean; accord?: InterLeaguePromotionAccord; message: string } {
  const accords = state.interLeagueAccords ?? [];
  const target = accords.find((a) => a.id === accordId);
  if (!target || target.status !== 'pending_upper_vote') {
    return { nextState: state, ok: false, message: 'Acordo interligas não encontrado ou já votado pela liga superior.' };
  }

  const upperDiv = state.divisions[target.upperDivisionId];
  const lowerDiv = state.divisions[target.lowerDivisionId];
  const upperLeague = state.leagues[target.upperLeagueId];
  const lowerLeague = state.leagues[target.lowerLeagueId];
  if (!upperDiv || !lowerDiv) {
    return { nextState: state, ok: false, message: 'Divisões do acordo inválidas.' };
  }

  // Jurisdição estrita: jogador de outro grupo/liga NÃO pode votar ou acionar a plenária superior
  if (!options?.aiAuto && !canPlayerActInDivision(state, upperDiv.id)) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição bloqueada: apenas escolas do ${upperDiv.shortName} (${upperLeague?.acronym ?? upperDiv.leagueId}) podem votar acordos recebidos por este grupo.`,
    };
  }

  // Somente escolas pertencentes exatamente à divisão superior participam desta plenária
  const upperSchools = Object.values(state.schools)
    .filter((s) => s.divisionId === upperDiv.id)
    .sort((a, b) => (b.politicalInfluence ?? 55) - (a.politicalInfluence ?? 55));

  const lowerSchools = Object.values(state.schools)
    .filter((s) => s.divisionId === lowerDiv.id)
    .sort((a, b) => a.lastRank - b.lastRank || b.prestige - a.prestige);

  const topLowerContenders = lowerSchools.slice(0, Math.min(5, lowerSchools.length));
  const traditionalLowerGiants = lowerSchools.filter(
    (s) => s.historicalTitles > 0 || s.prestige >= 76
  );

  const upperFund = state.divisionFunds?.[upperDiv.id];
  const fundRatio = upperFund ? upperFund.balance / Math.max(1, upperFund.healthyTarget) : 1;
  const isExpanding = target.requestedPromotionCount > target.currentPromotionCount;
  const deltaSpots = Math.abs(target.requestedPromotionCount - target.currentPromotionCount);
  const excessInUpper = Math.max(0, upperSchools.length - upperDiv.regulation.targetSchoolCount);
  const upperBaseRel = upperDiv.regulation.baseRelegationCount ?? upperDiv.regulation.relegationCount;

  const ballots: LeaguePlenaryBallot[] = [];
  let votesFor = 0;
  let votesAgainst = 0;
  let abstentions = 0;

  for (let i = 0; i < upperSchools.length; i++) {
    const voter = upperSchools[i];

    const isPlayerVoter =
      !options?.aiAuto &&
      !state.directorMode &&
      state.playerRole !== 'carnavalesco' &&
      state.playerSchoolId === voter.id &&
      voter.divisionId === upperDiv.id;

    // 1. Análise de risco de rebaixamento do votante no grupo superior
    const bottomThresholdRank = Math.max(2, upperSchools.length - Math.max(3, upperBaseRel + 2));
    const inCrisis = Boolean(voter.financialCrisis && !voter.financialCrisis.settled);
    const survivalRisk =
      (voter.lastRank >= bottomThresholdRank ? 0.34 : 0) +
      (voter.lastSeasonMovement === 'promoted' ? 0.24 : 0) +
      (inCrisis ? 0.26 : 0) +
      (voter.prestige < 68 ? 0.16 : 0);
    const isSecureElite = survivalRisk === 0 && voter.prestige >= 80 && voter.budget > upperDiv.baseBudget * 0.35;

    // 2. Coirmãs aliadas e rivais entre as candidatas reais ao acesso no grupo inferior
    const alliedContenders = topLowerContenders.filter(
      (ls) => getBilateralRel(state.schools, voter.id, ls.id) >= 66 && !voter.rivals.includes(ls.id)
    );
    const rivalContenders = topLowerContenders.filter(
      (ls) => voter.rivals.includes(ls.id) || ls.rivals.includes(voter.id) || getBilateralRel(state.schools, voter.id, ls.id) <= 30
    );

    // 3. Alinhamento com a presidência da liga superior
    const presRel = getLeaguePresidentRelation(state, upperDiv.leagueId, voter.id);

    let vote: 'for' | 'against' | 'abstain';
    let reason: string;

    if (isPlayerVoter && playerVote) {
      vote = playerVote;
      reason = 'Voto oficial registrado pela sua presidência na plenária interligas.';
    } else if (!isExpanding) {
      // Pedido de REDUÇÃO de vagas de acesso: protege escolas ameaçadas e controla inchaço
      let probFor = 0.52;
      if (survivalRisk >= 0.24) probFor += 0.28;
      if (excessInUpper > 0) probFor += 0.2;
      if (fundRatio < 0.9) probFor += 0.12;
      if (alliedContenders.length > 0) probFor -= 0.24;
      if (rivalContenders.length > 0) probFor += 0.14;
      if (presRel >= 72) probFor += 0.06;

      const r = Math.random();
      if (r < clamp(probFor, 0.12, 0.92)) {
        vote = 'for';
        reason =
          survivalRisk >= 0.24
            ? 'Aprovou conter os acessos para reduzir a pressão de descenso e dar estabilidade ao grupo.'
            : excessInUpper > 0
              ? `Votou a favor para enxugar o ${upperDiv.shortName} (${upperSchools.length}/${upperDiv.regulation.targetSchoolCount}) e preservar a caixinha.`
              : 'Defendeu a redução de vagas para consolidar o nível técnico e as cotas de TV.';
      } else if (r < clamp(probFor + 0.07, 0.18, 0.96)) {
        vote = 'abstain';
        reason = 'Absteve-se aguardando consenso técnico entre as duas ligas.';
      } else {
        vote = 'against';
        reason =
          alliedContenders.length > 0
            ? `Rejeitou cortar vagas para não prejudicar a aliada ${alliedContenders[0].shortName} no ${lowerDiv.shortName}.`
            : 'Defendeu manter maior oxigenação e competitividade entre as divisões.';
      }
    } else {
      // Pedido de AMPLIAÇÃO de vagas de acesso: decisão estratégica multifatorial
      let score = 0.30;
      const drivers: { weight: number; text: string; pro: boolean }[] = [];

      // Fator A: Risco de queda (se sobem mais, caem mais no grupo superior!)
      if (survivalRisk > 0) {
        const pen = -Math.min(0.42, survivalRisk * 0.62);
        score += pen;
        drivers.push({
          weight: Math.abs(pen),
          pro: false,
          text: inCrisis
            ? 'Rejeitou por enfrentar crise financeira e temer aumento da zona de rebaixamento.'
            : 'Votou contra para não ampliar o risco de rebaixamento na próxima apuração.',
        });
      }

      // Fator B: Aliadas fortes presas no grupo inferior
      if (alliedContenders.length > 0) {
        const bonus = Math.min(0.34, 0.17 + (alliedContenders.length - 1) * 0.1);
        score += bonus;
        drivers.push({
          weight: bonus,
          pro: true,
          text: `Articulou voto favorável para facilitar o retorno da coirmã aliada ${alliedContenders[0].shortName} (${lowerDiv.shortName}).`,
        });
      }

      // Fator C: Bloqueio estratégico de rival forte abaixo
      if (rivalContenders.length > 0) {
        const pen = -0.26;
        score += pen;
        drivers.push({
          weight: Math.abs(pen),
          pro: false,
          text: `Votou contra para barrar a ascensão facilitada da rival ${rivalContenders[0].shortName}.`,
        });
      }

      // Fator D: Superlotação & caixinha do grupo superior
      if (excessInUpper > 0) {
        const pen = -Math.min(0.36, 0.22 + excessInUpper * 0.08);
        score += pen;
        drivers.push({
          weight: Math.abs(pen),
          pro: false,
          text: `Contra ampliar acessos com o ${upperDiv.shortName} acima da meta (${upperSchools.length}/${upperDiv.regulation.targetSchoolCount}).`,
        });
      } else if (fundRatio >= 1.15) {
        score += 0.14;
        drivers.push({
          weight: 0.14,
          pro: true,
          text: 'Caixinha superavitária permite absorver mais intercâmbio sem diluir subvenções.',
        });
      } else if (fundRatio < 0.82) {
        score -= 0.16;
        drivers.push({
          weight: 0.16,
          pro: false,
          text: 'Rejeitou para evitar diluição das cotas da caixinha e de TV em ano de orçamento apertado.',
        });
      }

      // Fator E: Elites seguras valorizam gigantes tradicionais abaixo (audiência/espetáculo)
      if (isSecureElite && traditionalLowerGiants.length > 0) {
        const bonus = 0.15;
        score += bonus;
        drivers.push({
          weight: bonus,
          pro: true,
          text: `Apoiou pela atratividade comercial de trazer de volta escolas tradicionais (${traditionalLowerGiants[0].shortName}).`,
        });
      }

      // Fator F: Pacote de concessões oferecido pela liga inferior
      if (target.concessionType === 'compensatory_guarantee' && excessInUpper > 0) {
        score += 0.13;
        drivers.push({
          weight: 0.13,
          pro: true,
          text: 'Aceitou a cláusula de garantia compensatória proposta pela liga inferior.',
        });
      } else if (target.concessionType === 'revenue_share') {
        score += 0.15;
        drivers.push({
          weight: 0.15,
          pro: true,
          text: 'Valorizou a contrapartida solidária de 5% da caixinha oferecida no acordo.',
        });
      }

      // Fator G: Pedidos muito agressivos (+2 ou >= 3 vagas) sofrem resistência extra
      if (deltaSpots >= 2) score -= 0.18;
      if (target.requestedPromotionCount >= 3) score -= 0.12;
      if (presRel >= 74 && (target.negotiationScore ?? 50) >= 58) score += 0.08;

      const clampedScore = clamp(score, 0.06, 0.9);
      const r = Math.random();
      if (r < clampedScore) {
        vote = 'for';
        const bestPro = drivers.filter((d) => d.pro).sort((a, b) => b.weight - a.weight)[0];
        reason =
          bestPro?.text ??
          'Acreditou que ampliar o intercâmbio fortalece o espetáculo e a renovação competitiva.';
      } else if (r < clamp(clampedScore + 0.07, 0.12, 0.95)) {
        vote = 'abstain';
        reason = 'Optou pela abstenção, deixando a definição para a maioria e a presidência da liga.';
      } else {
        vote = 'against';
        const bestCon = drivers.filter((d) => !d.pro).sort((a, b) => b.weight - a.weight)[0];
        reason =
          bestCon?.text ??
          'Defendeu cautela orçamentária na divisão de cotas de TV e subvenções do grupo superior.';
      }
    }

    if (vote === 'for') votesFor++;
    else if (vote === 'against') votesAgainst++;
    else abstentions++;

    ballots.push({
      schoolId: voter.id,
      schoolName: voter.shortName,
      presidentName: getSchoolPresName(voter),
      vote,
      isTopPresident: i === 0,
      reason,
    });
  }

  // Palavra final do Presidente da liga SUPERIOR
  const supporterIds = ballots.filter((b) => b.vote === 'for').map((b) => b.schoolId);
  const presFinal = evaluateLeaguePresidentFinalSay(state, upperDiv.leagueId, {
    votesFor,
    votesAgainst,
    beneficiarySchoolIds: supporterIds.slice(0, 3),
    isInterLeagueAccord: true,
    directorAutoApprove: Boolean(state.directorMode && playerVote === 'for'),
  });

  const upperApproved =
    state.directorMode && playerVote && playerVote !== 'abstain'
      ? playerVote === 'for'
      : presFinal.approved;

  const counterOffer =
    !upperApproved && isExpanding && target.requestedPromotionCount - target.currentPromotionCount >= 2
      ? target.currentPromotionCount + 1
      : undefined;

  const nextStatus: InterLeaguePromotionAccord['status'] = upperApproved
    ? 'pending_lower_plenary'
    : votesFor > votesAgainst
      ? 'vetoed'
      : 'rejected';

  const summary = upperApproved
    ? `Etapa 1/2 APROVADA na ${upperLeague?.acronym ?? upperDiv.shortName} (${votesFor}×${votesAgainst}): acordo de ${target.requestedPromotionCount} acesso(s) liberado para votação final na plenária do ${lowerDiv.shortName}! ${presFinal.note}`
    : `Etapa 1/2 ${nextStatus === 'vetoed' ? 'VETADA' : 'REJEITADA'} na ${upperLeague?.acronym ?? upperDiv.shortName} (${votesFor}×${votesAgainst}): mantido acesso de ${target.currentPromotionCount} escola(s) no ${lowerDiv.shortName}.${counterOffer ? ` Sinalização: contraproposta mais viável seria ${counterOffer} acessos.` : ''} ${presFinal.note}`;

  const resolvedStage1: InterLeaguePromotionAccord = {
    ...target,
    status: nextStatus,
    counterOfferPromotionCount: counterOffer,
    upperVotesFor: votesFor,
    upperVotesAgainst: votesAgainst,
    upperAbstentions: abstentions,
    upperBallots: ballots,
    upperPresidentDecision: presFinal.decision,
    upperPresidentName: presFinal.presidentName,
    upperPresidentNote: presFinal.note,
    summary,
  };

  const upperPlenaryVote: LeaguePlenaryVote = {
    id: `plenary_accord_up_${state.year}_${target.id}`,
    year: state.year,
    leagueId: upperDiv.leagueId,
    divisionId: upperDiv.id,
    type: 'inter_league_accord',
    title: `Acordo de Acessos (Etapa 1): ${lowerLeague?.acronym ?? lowerDiv.shortName} → ${upperLeague?.acronym ?? upperDiv.shortName}`,
    summary,
    votesFor,
    votesAgainst,
    abstentions,
    proposerSchoolId: target.proposerSchoolId,
    proposerSchoolName: `${lowerLeague?.acronym ?? lowerDiv.shortName} (${target.proposerSchoolName})`,
    proposedByAI: target.proposedByAI,
    decidedBySchoolId: upperSchools[0]?.id ?? '',
    decidedBySchoolName: upperLeague?.acronym ?? upperDiv.shortName,
    decidedByPresidentName: presFinal.presidentName,
    topPresidentVote: upperApproved ? 'for' : 'against',
    presidentDecision: presFinal.decision,
    presidentName: presFinal.presidentName,
    presidentRelation: presFinal.relation,
    presidentNote: presFinal.note,
    approved: upperApproved,
    ballots,
  };

  let nextState: GameState = {
    ...state,
    interLeagueAccords: accords.map((a) => (a.id === accordId ? resolvedStage1 : a)),
    news: [
      {
        id: `news_accord_up_${accordId}`,
        year: state.year,
        city: target.city,
        type: 'regulation' as const,
        headline: upperApproved
          ? `${upperLeague?.acronym ?? upperDiv.shortName} aprova acordo de ${target.requestedPromotionCount} acessos; pauta vai à plenária do ${lowerDiv.shortName}`
          : `${upperLeague?.acronym ?? upperDiv.shortName} barra pedido de ${target.requestedPromotionCount} acessos do ${lowerDiv.shortName}`,
        detail: summary,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };

  const upperCouncil = nextState.councils?.[upperDiv.leagueId];
  if (upperCouncil) {
    nextState = {
      ...nextState,
      councils: {
        ...nextState.councils!,
        [upperDiv.leagueId]: {
          ...upperCouncil,
          plenaryHistory: [upperPlenaryVote, ...upperCouncil.plenaryHistory].filter(
            (v) => v.year >= state.year - 2
          ),
        },
      },
    };
  }
  nextState = recordPresidentDecisionStats(nextState, upperDiv.leagueId, presFinal.decision);

  // Se a liga superior aprovou e o grupo INFERIOR é controlado 100% pela IA (sem jogador lá e sem directorMode),
  // a plenária do grupo inferior já ratifica automaticamente na sequência!
  if (upperApproved && !state.directorMode && !canPlayerActInDivision(nextState, lowerDiv.id)) {
    const lowerRes = ratifyInterLeagueAccordLowerPlenary(nextState, accordId, undefined, { aiAuto: true });
    if (lowerRes.ok && lowerRes.accord) {
      return {
        ok: true,
        accord: lowerRes.accord,
        nextState: lowerRes.nextState,
        message: lowerRes.message,
      };
    }
  }

  return { ok: true, accord: resolvedStage1, nextState, message: summary };
}

/**
 * ETAPA 2 — Após o acordo ser aprovado pela liga SUPERIOR, a liga INFERIOR realiza sua própria
 * plenária (somente escolas do grupo inferior!) para ratificar no regulamento o novo número de vagas de acesso.
 */
export function ratifyInterLeagueAccordLowerPlenary(
  state: GameState,
  accordId: string,
  playerVote?: 'for' | 'against' | 'abstain',
  options?: { aiAuto?: boolean }
): { nextState: GameState; ok: boolean; accord?: InterLeaguePromotionAccord; message: string } {
  const accords = state.interLeagueAccords ?? [];
  const target = accords.find((a) => a.id === accordId);
  if (!target || target.status !== 'pending_lower_plenary') {
    return {
      nextState: state,
      ok: false,
      message: 'Acordo não está liberado para votação final na plenária inferior.',
    };
  }

  const lowerDiv = state.divisions[target.lowerDivisionId];
  const upperDiv = state.divisions[target.upperDivisionId];
  const lowerLeague = state.leagues[target.lowerLeagueId];
  const upperLeague = state.leagues[target.upperLeagueId];
  if (!lowerDiv || !upperDiv) {
    return { nextState: state, ok: false, message: 'Divisões do acordo inválidas.' };
  }

  // Jurisdição estrita: apenas escolas da divisão INFERIOR podem votar nesta etapa
  if (!options?.aiAuto && !canPlayerActInDivision(state, lowerDiv.id)) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição bloqueada: apenas escolas do ${lowerDiv.shortName} podem votar a ratificação de vagas de acesso do próprio grupo.`,
    };
  }

  const lowerSchools = Object.values(state.schools)
    .filter((s) => s.divisionId === lowerDiv.id)
    .sort((a, b) => (b.politicalInfluence ?? 55) - (a.politicalInfluence ?? 55));
  const upperSchools = Object.values(state.schools).filter((s) => s.divisionId === upperDiv.id);
  const isExpanding = target.requestedPromotionCount > target.currentPromotionCount;

  const lowerBallots: LeaguePlenaryBallot[] = [];
  let votesFor = 0;
  let votesAgainst = 0;
  let abstentions = 0;

  for (let i = 0; i < lowerSchools.length; i++) {
    const voter = lowerSchools[i];

    const isPlayerVoter =
      !options?.aiAuto &&
      !state.directorMode &&
      state.playerRole !== 'carnavalesco' &&
      state.playerSchoolId === voter.id &&
      voter.divisionId === lowerDiv.id;
    const isContender = voter.lastRank <= Math.max(4, target.requestedPromotionCount + 2) || voter.prestige >= 66;
    const isProposer = target.proposerSchoolId === voter.id;

    let vote: 'for' | 'against' | 'abstain';
    let reason: string;

    if (isPlayerVoter && playerVote) {
      vote = playerVote;
      reason = 'Voto oficial registrado pela sua presidência na plenária de ratificação do grupo.';
    } else if (isProposer) {
      vote = 'for';
      reason = 'Autora da negociação interligas aprovada pela divisão superior.';
    } else if (isExpanding) {
      let prob = isContender ? 0.91 : 0.74;
      if (target.concessionType === 'revenue_share' && voter.budget < lowerDiv.baseBudget * 0.25) {
        prob -= 0.22;
      }
      const r = Math.random();
      if (r < clamp(prob, 0.25, 0.96)) {
        vote = 'for';
        reason = isContender
          ? `Votou a favor: ampliar para ${target.requestedPromotionCount} vaga(s) aumenta diretamente as chances de acesso.`
          : 'Aprovou o acordo histórico conquistado junto à liga superior.';
      } else if (r < clamp(prob + 0.06, 0.3, 0.98)) {
        vote = 'abstain';
        reason = 'Absteve-se após avaliar os termos de contrapartida do acordo.';
      } else {
        vote = 'against';
        reason =
          target.concessionType === 'revenue_share'
            ? 'Divergiu da contrapartida financeira na caixinha exigida no acordo.'
            : 'Receou que a mudança aumente a exigência técnica e os custos do grupo.';
      }
    } else {
      // Reduzir vagas de acesso costuma enfrentar forte resistência das candidatas do grupo inferior
      let prob = isContender ? 0.22 : 0.48;
      const presRel = getLeaguePresidentRelation(state, lowerDiv.leagueId, voter.id);
      if (presRel >= 74) prob += 0.14;
      const r = Math.random();
      if (r < clamp(prob, 0.1, 0.8)) {
        vote = 'for';
        reason = 'Acompanhou o alinhamento institucional com a liga superior para evitar atritos no calendário.';
      } else if (r < clamp(prob + 0.08, 0.18, 0.88)) {
        vote = 'abstain';
        reason = 'Absteve-se diante da divisão de opiniões no grupo.';
      } else {
        vote = 'against';
        reason = 'Rejeitou reduzir vagas de acesso do próprio grupo mesmo com aval da liga superior.';
      }
    }

    if (vote === 'for') votesFor++;
    else if (vote === 'against') votesAgainst++;
    else abstentions++;

    lowerBallots.push({
      schoolId: voter.id,
      schoolName: voter.shortName,
      presidentName: getSchoolPresName(voter),
      vote,
      isTopPresident: i === 0,
      reason,
    });
  }

  const presFinal = evaluateLeaguePresidentFinalSay(state, lowerDiv.leagueId, {
    votesFor,
    votesAgainst,
    proposerSchoolId: target.proposerSchoolId,
    isInterLeagueAccord: true,
    directorAutoApprove: Boolean(state.directorMode && playerVote === 'for'),
  });

  const ratified =
    state.directorMode && playerVote && playerVote !== 'abstain'
      ? playerVote === 'for'
      : presFinal.approved;

  const finalStatus: InterLeaguePromotionAccord['status'] = ratified ? 'approved' : 'lower_rejected';
  const summary = ratified
    ? `ACORDO HOMOLOGADO (Etapa 2/2 · ${votesFor}×${votesAgainst} no ${lowerDiv.shortName}): ${lowerDiv.shortName} passa oficialmente a subir ${target.requestedPromotionCount} escola(s) para o ${upperDiv.shortName}! ${presFinal.note}`
    : `Etapa 2/2 REJEITADA na plenária do ${lowerDiv.shortName} (${votesFor}×${votesAgainst}): apesar do aval do ${upperDiv.shortName}, o grupo inferior manteve ${target.currentPromotionCount} acesso(s). ${presFinal.note}`;

  const resolvedFinal: InterLeaguePromotionAccord = {
    ...target,
    status: finalStatus,
    lowerVotesFor: votesFor,
    lowerVotesAgainst: votesAgainst,
    lowerAbstentions: abstentions,
    lowerBallots,
    lowerPresidentDecision: presFinal.decision,
    lowerPresidentName: presFinal.presidentName,
    lowerPresidentNote: presFinal.note,
    summary,
  };

  let nextDivisions = { ...state.divisions };
  let nextFunds = state.divisionFunds ? { ...state.divisionFunds } : state.divisionFunds;

  if (ratified) {
    const updatedLower: Division = {
      ...lowerDiv,
      regulation: {
        ...lowerDiv.regulation,
        promotionCount: target.requestedPromotionCount,
      },
    };
    const nextUpperBaseRel = Math.max(1, target.requestedPromotionCount);
    const upperDraft: Division = {
      ...upperDiv,
      regulation: {
        ...upperDiv.regulation,
        baseRelegationCount: nextUpperBaseRel,
      },
    };
    const spec = computeCompensatoryRelegationSpec(
      upperDraft,
      upperSchools.length,
      target.requestedPromotionCount
    );
    const updatedUpper: Division = {
      ...upperDraft,
      regulation: {
        ...upperDraft.regulation,
        relegationCount: upperDiv.regulation.viradaDeMesaActive ? 0 : spec.effectiveRel,
        compensatoryRelegationAdded: upperDiv.regulation.viradaDeMesaActive ? 0 : spec.added,
        relegationCutoffRank: spec.cutoffRank,
        preservedPenultimateRank: spec.preservedPenultimateRank,
      },
    };
    nextDivisions[lowerDiv.id] = updatedLower;
    nextDivisions[upperDiv.id] = updatedUpper;

    // Executa contrapartida solidária de 5% da caixinha se prevista no acordo
    if (
      target.concessionType === 'revenue_share' &&
      nextFunds &&
      nextFunds[lowerDiv.id] &&
      nextFunds[upperDiv.id]
    ) {
      const lowerF = nextFunds[lowerDiv.id]!;
      const upperF = nextFunds[upperDiv.id]!;
      const transfer = Math.round((lowerF.balance * 0.05) / 1000) * 1000;
      if (transfer > 0 && lowerF.balance > transfer) {
        nextFunds[lowerDiv.id] = { ...lowerF, balance: lowerF.balance - transfer };
        nextFunds[upperDiv.id] = { ...upperF, balance: upperF.balance + transfer };
      }
    }
  }

  const lowerPlenaryVote: LeaguePlenaryVote = {
    id: `plenary_accord_low_${state.year}_${target.id}`,
    year: state.year,
    leagueId: lowerDiv.leagueId,
    divisionId: lowerDiv.id,
    type: 'inter_league_accord',
    title: `Ratificação de Acessos (Etapa 2): ${lowerLeague?.acronym ?? lowerDiv.shortName} (${target.requestedPromotionCount} vagas)`,
    summary,
    votesFor,
    votesAgainst,
    abstentions,
    proposerSchoolId: target.proposerSchoolId,
    proposerSchoolName: target.proposerSchoolName,
    proposedByAI: target.proposedByAI,
    decidedBySchoolId: lowerSchools[0]?.id ?? '',
    decidedBySchoolName: lowerLeague?.acronym ?? lowerDiv.shortName,
    decidedByPresidentName: presFinal.presidentName,
    topPresidentVote: ratified ? 'for' : 'against',
    presidentDecision: presFinal.decision,
    presidentName: presFinal.presidentName,
    presidentRelation: presFinal.relation,
    presidentNote: presFinal.note,
    approved: ratified,
    ballots: lowerBallots,
  };

  let nextState: GameState = {
    ...state,
    divisions: nextDivisions,
    divisionFunds: nextFunds,
    interLeagueAccords: accords.map((a) => (a.id === accordId ? resolvedFinal : a)),
    news: [
      {
        id: `news_accord_low_${accordId}`,
        year: state.year,
        city: target.city,
        type: 'regulation' as const,
        headline: ratified
          ? `Oficial: ${lowerDiv.shortName} ratifica acordo e subirá ${target.requestedPromotionCount} escola(s) ao ${upperDiv.shortName}`
          : `Plenária do ${lowerDiv.shortName} recusa ratificar acordo com a ${upperLeague?.acronym ?? upperDiv.shortName}`,
        detail: summary,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };

  const lowerCouncil = nextState.councils?.[lowerDiv.leagueId];
  if (lowerCouncil) {
    nextState = {
      ...nextState,
      councils: {
        ...nextState.councils!,
        [lowerDiv.leagueId]: {
          ...lowerCouncil,
          plenaryHistory: [lowerPlenaryVote, ...lowerCouncil.plenaryHistory].filter(
            (v) => v.year >= state.year - 2
          ),
        },
      },
    };
  }
  nextState = recordPresidentDecisionStats(nextState, lowerDiv.leagueId, presFinal.decision);

  return { ok: true, accord: resolvedFinal, nextState, message: summary };
}

/**
 * IA altamente inteligente das ligas inferiores negocia acordos de acesso com as ligas superiores
 * antes de votar na própria plenária (em Abril/Maio).
 * - Se o jogador estiver na liga SUPERIOR (como presidente): o acordo aguarda seu voto em `pending_upper_vote`!
 * - Se o jogador estiver na liga INFERIOR (como presidente): a IA superior vota; se aprovar, aguarda o jogador em `pending_lower_plenary`!
 * - Se o jogador não estiver em nenhuma das duas: a IA conduz ambas as etapas com realismo completo!
 */
export function runAiInterLeagueAccordProposals(state: GameState): {
  nextState: GameState;
  notes: string[];
} {
  let working = state;
  const notes: string[] = [];
  const playerDivId =
    !state.directorMode && state.playerRole !== 'carnavalesco' && state.playerSchoolId
      ? state.schools[state.playerSchoolId]?.divisionId ?? null
      : null;

  const lowerDivs = Object.values(state.divisions)
    .filter((d) => d.tier > 1)
    .sort((a, b) => {
      // Prioriza divisões diretamente adjacentes à divisão do jogador para gerar dinamismo visível
      const aUpper = getUpperDivisionFor(state.divisions, a.id)?.id;
      const bUpper = getUpperDivisionFor(state.divisions, b.id)?.id;
      const aTouchesPlayer = a.id === playerDivId || aUpper === playerDivId ? 1 : 0;
      const bTouchesPlayer = b.id === playerDivId || bUpper === playerDivId ? 1 : 0;
      return bTouchesPlayer - aTouchesPlayer || a.tier - b.tier;
    });

  let created = 0;

  for (const lower of lowerDivs) {
    if (created >= 2) break;
    const upper = getUpperDivisionFor(working.divisions, lower.id);
    if (!upper) continue;
    const already = (working.interLeagueAccords ?? []).some(
      (a) => a.lowerDivisionId === lower.id && a.year === working.year
    );
    if (already) continue;

    const lowerSchools = Object.values(working.schools).filter((s) => s.divisionId === lower.id);
    const upperSchools = Object.values(working.schools).filter((s) => s.divisionId === upper.id);
    if (lowerSchools.length < 3 || upperSchools.length < 3) continue;

    const curProm = lower.regulation.promotionCount;
    const crowdedLower = lowerSchools.length > lower.regulation.targetSchoolCount;
    const giantsTrappedBelow = lowerSchools.filter(
      (s) => s.historicalTitles > 0 || s.prestige >= 74 || s.lastSeasonMovement === 'relegated'
    );
    const upperExcess = Math.max(0, upperSchools.length - upper.regulation.targetSchoolCount);

    // Escolhe pedido estrategicamente racional
    let requested = curProm;
    let smartRationale: string | undefined;

    if (upperExcess === 0 && curProm < 3 && (crowdedLower || giantsTrappedBelow.length >= 2 || Math.random() < 0.72)) {
      requested = curProm + 1;
      const giantName = giantsTrappedBelow[0]?.shortName;
      smartRationale = giantName
        ? `Com ${giantName} e outras forças disputando o ${lower.shortName}, a liga inferior busca acordo prévio de ${requested} acessos junto ao ${upper.shortName} antes de submeter a reforma à sua plenária.`
        : `Pressionada pelo equilíbrio técnico do ${lower.shortName} (${lowerSchools.length} escolas), a liga busca pacto com o ${upper.shortName} para ampliar o acesso para ${requested} vagas.`;
    } else if (curProm > 1 && upperExcess > 0) {
      requested = curProm - 1;
      smartRationale = `Diante do excesso de escolas no ${upper.shortName} (${upperSchools.length}/${upper.regulation.targetSchoolCount}), a liga inferior propõe pacto diplomático ajustando temporariamente o acesso para ${requested} vaga(s).`;
    }
    if (requested === curProm) continue;

    // Avalia viabilidade antes de protocolar (IA evita propostas completamente suicidas com frequência excessiva)
    const pkg = evaluateInterLeagueAccordPackage(working, lower.id, requested);
    const touchesPlayer = playerDivId === upper.id || playerDivId === lower.id;
    const triggerChance =
      (crowdedLower ? 0.36 : giantsTrappedBelow.length >= 2 ? 0.30 : 0.16) +
      (pkg.negotiationScore >= 58 ? 0.12 : -0.06) +
      (touchesPlayer ? 0.12 : 0);

    if (Math.random() > clamp(triggerChance, 0.08, 0.65)) continue;

    // Apenas escolas IA pertencentes à própria divisão inferior podem liderar a proposta
    const aiLowerCandidates = lowerSchools
      .filter((s) => state.directorMode || s.id !== state.playerSchoolId)
      .sort((a, b) => (b.politicalInfluence ?? 55) - (a.politicalInfluence ?? 55));
    const leader = aiLowerCandidates[0];
    if (!leader) continue;

    const propRes = proposeInterLeaguePromotionAccord(working, lower.id, requested, {
      proposerSchoolId: leader.id,
      proposedByAI: true,
      rationale: smartRationale,
      deferUpperVote: true,
    });
    if (!propRes.ok || !propRes.accord) continue;
    working = propRes.nextState;
    created++;

    // Se o jogador é presidente no grupo SUPERIOR, fica pendente em Etapa 1 para o jogador votar!
    if (playerDivId === upper.id) {
      notes.push(
        `Acordo interligas pendente: ${lower.shortName} pede ${requested} acesso(s) para votação na plenária do ${upper.shortName}`
      );
      continue;
    }

    // Caso contrário, a plenária da liga superior (IA) vota o acordo
    const voteRes = voteInterLeagueAccordPlenary(working, propRes.accord.id, undefined, { aiAuto: true });
    if (voteRes.ok && voteRes.accord) {
      working = voteRes.nextState;
      if (playerDivId === lower.id) {
        if (voteRes.accord.status === 'pending_lower_plenary') {
          notes.push(
            `${upper.shortName} aprovou acordo de ${requested} acessos! Falta votar na plenária do ${lower.shortName} para ratificar.`
          );
        } else {
          notes.push(
            `Acordo de ${requested} acessos foi ${voteRes.accord.status === 'vetoed' ? 'vetado' : 'rejeitado'} na plenária do ${upper.shortName}.`
          );
        }
      }
    }
  }

  return { nextState: working, notes };
}

/* ============================================================================
 * 4. IA DIPLOMÁTICA AVANÇADA (COIRMÃS ALIADAS + PRESIDENTE DA LIGA)
 * ========================================================================== */

export interface SchoolAllianceInfo {
  schoolId: string;
  schoolName: string;
  shortName: string;
  divisionId: DivisionId;
  divisionName: string;
  relation: number;
  isHoldingMember: boolean;
  sameDivision: boolean;
}

/**
 * Retorna todas as alianças diplomáticas formais (relação >= 72, sem rivalidade direta)
 * formadas por uma escola (jogador ou IA) na mesma cidade.
 */
export function getSchoolAlliances(state: GameState, schoolId: string): SchoolAllianceInfo[] {
  const school = state.schools[schoolId];
  if (!school) return [];
  const div = state.divisions[school.divisionId];
  const leagueHoldingSet = new Set<string>(
    div ? (state.councils?.[div.leagueId]?.eliteHolding?.members ?? []).map((m) => m.schoolId) : []
  );

  const allies: SchoolAllianceInfo[] = [];
  for (const other of Object.values(state.schools)) {
    if (other.id === schoolId || other.city !== school.city) continue;
    if (school.rivals.includes(other.id) || other.rivals.includes(schoolId)) continue;
    const rel = getBilateralRel(state.schools, schoolId, other.id);
    if (rel >= ALLIANCE_THRESHOLD) {
      const otherDiv = state.divisions[other.divisionId];
      allies.push({
        schoolId: other.id,
        schoolName: other.name,
        shortName: other.shortName,
        divisionId: other.divisionId,
        divisionName: otherDiv?.shortName ?? other.divisionId,
        relation: rel,
        isHoldingMember: leagueHoldingSet.has(other.id),
        sameDivision: other.divisionId === school.divisionId,
      });
    }
  }
  return allies.sort((a, b) => b.relation - a.relation || Number(b.sameDivision) - Number(a.sameDivision));
}

/**
 * Todo mês, escolas geridas pela IA articulam ativamente:
 * - Fortalecem diplomacia bilateral com coirmãs afins e selam alianças formais (>= 72).
 * - Buscam alianças tanto para entrar na Holding quanto para montar blocos de oposição/dissidentes.
 * - Cultivam relação com o presidente independente da liga (visitas e alinhamentos).
 */
export function runMonthlyAiDiplomacyTick(state: GameState, monthIndex: number): GameState {
  const nextSchools: Record<string, School> = { ...state.schools };
  const playerManagedId = !state.directorMode ? state.playerSchoolId : null;
  const allianceNews: MarketNewsItem[] = [];

  // 1) Aproximação intensa entre coirmãs, formação de alianças, cortejo à Holding e blocos de oposição
  for (const div of Object.values(state.divisions)) {
    const group = Object.values(nextSchools).filter((s) => s.divisionId === div.id);
    if (group.length < 3) continue;

    const holdingMembers = new Set<string>(
      (state.councils?.[div.leagueId]?.eliteHolding?.members ?? []).map((m) => m.schoolId)
    );
    const council = state.councils?.[div.leagueId];
    const electionApproaching = Boolean(
      council?.president && council.president.termEndYear - state.year <= 1
    );

    // 8 pares ativos por divisão/mês articulam blocos políticos e alianças formais (incluindo Frente de Oposição fora da Holding)
    for (let step = 0; step < 8; step++) {
      const a = group[(monthIndex * 8 + step * 3 + div.tier) % group.length];
      if (!a || a.id === playerManagedId) continue;

      const appealMem = getRecentAppealPoliticalMemory(state, div.leagueId, a.id);
      const isOutsideHolding = !holdingMembers.has(a.id) && holdingMembers.size > 0;
      const isAspiringHolding =
        isOutsideHolding && a.prestige >= 70 && appealMem.oppositionCount === 0 && !electionApproaching;
      const isOppositionBuilder =
        isOutsideHolding &&
        (electionApproaching ||
          getLeaguePresidentRelation(state, div.leagueId, a.id) < 58 ||
          appealMem.oppositionCount > 0 ||
          a.lastRank >= Math.max(6, group.length - 4));

      // Escolas fora da Holding articulam ativamente alianças entre si para lançar candidato à presidência da liga!
      const holdingTargets = isAspiringHolding
        ? group.filter((b) => b.id !== a.id && holdingMembers.has(b.id) && !a.rivals.includes(b.id))
        : [];
      const outsiderTargets = isOutsideHolding
        ? group.filter((b) => b.id !== a.id && !holdingMembers.has(b.id) && !a.rivals.includes(b.id))
        : [];
      const normalCandidates = group.filter((b) => b.id !== a.id && !a.rivals.includes(b.id));

      const pool =
        outsiderTargets.length > 0 &&
        (isOppositionBuilder ? Math.random() < 0.80 : Math.random() < 0.56)
          ? outsiderTargets
          : holdingTargets.length > 0 && Math.random() < 0.58
            ? holdingTargets
            : normalCandidates;
      if (pool.length === 0) continue;

      const b = pool[Math.floor(Math.random() * pool.length)];
      const cur = getBilateralRel(nextSchools, a.id, b.id);
      const samePatronBloc = Boolean(a.patronId && b.patronId);
      const prestigeClose = Math.abs(a.prestige - b.prestige) <= 18;
      const courtingHolding = holdingMembers.has(b.id) && isAspiringHolding;
      const forgingOpposition = isOutsideHolding && !holdingMembers.has(b.id);
      const positiveChance =
        forgingOpposition
          ? electionApproaching
            ? 0.91
            : 0.84
          : courtingHolding
            ? 0.83
            : samePatronBloc
              ? 0.80
              : prestigeClose
                ? 0.74
                : 0.64;

      const delta =
        Math.random() < positiveChance
          ? Math.floor((forgingOpposition || courtingHolding ? 4 : 3) + Math.random() * 4) // +3..+7 selando alianças!
          : -Math.floor(1 + Math.random() * 2);

      const updatedVal = clamp(cur + delta, 10, 99);
      nextSchools[a.id] = {
        ...nextSchools[a.id],
        diplomacy: { ...(nextSchools[a.id].diplomacy ?? {}), [b.id]: updatedVal },
      };
      nextSchools[b.id] = {
        ...nextSchools[b.id],
        diplomacy: { ...(nextSchools[b.id].diplomacy ?? {}), [a.id]: updatedVal },
      };

      if (cur < OUTSIDER_ALLIANCE_PAIR_THRESHOLD && updatedVal >= OUTSIDER_ALLIANCE_PAIR_THRESHOLD && allianceNews.length < 2) {
        allianceNews.push({
          id: `news_ally_${state.year}_${monthIndex}_${a.id}_${b.id}`,
          year: state.year,
          city: div.city,
          type: 'regulation',
          headline: forgingOpposition
            ? `Aliança fora da Holding no ${div.shortName}: ${a.shortName} e ${b.shortName} estreitam laços pela presidência da liga`
            : `Aliança diplomática no ${div.shortName}: ${a.shortName} e ${b.shortName} selam pacto político`,
          detail: forgingOpposition
            ? `Unidas fora da cúpula, ${a.shortName} e ${b.shortName} alcançaram diplomacia ${updatedVal}/100 e articulam frente única para disputar a presidência da liga contra a Holding.`
            : `As diretorias de ${a.shortName} e ${b.shortName} firmaram aliança oficial (${updatedVal}/100) para fortalecer sua articulação na liga.`,
        });
      }
    }

    // Fricção realista entre rivais diretas disputando o topo (muda clima político da liga)
    const topContenders = group.filter((s) => s.lastRank <= 4 && s.rivals.length > 0);
    if (topContenders.length > 0 && Math.random() < 0.4) {
      const a = topContenders[Math.floor(Math.random() * topContenders.length)];
      const rivalId = a.rivals.find((rid) => nextSchools[rid]?.divisionId === div.id);
      if (rivalId && a.id !== playerManagedId && rivalId !== playerManagedId) {
        const cur = getBilateralRel(nextSchools, a.id, rivalId);
        const updatedVal = clamp(cur - Math.floor(1 + Math.random() * 3), 8, 95);
        nextSchools[a.id] = {
          ...nextSchools[a.id],
          diplomacy: { ...(nextSchools[a.id].diplomacy ?? {}), [rivalId]: updatedVal },
        };
        nextSchools[rivalId] = {
          ...nextSchools[rivalId],
          diplomacy: { ...(nextSchools[rivalId].diplomacy ?? {}), [a.id]: updatedVal },
        };
      }
    }
  }

  let working: GameState = {
    ...state,
    schools: nextSchools,
    news: allianceNews.length > 0 ? [...allianceNews, ...state.news].slice(0, 60) : state.news,
  };

  // 2) Escolas IA articulam ativamente relação com o presidente da liga (ou se afastam quando preteridas)
  if (working.councils) {
    for (const leagueId of Object.keys(working.councils) as LeagueId[]) {
      const council = working.councils?.[leagueId];
      if (!council?.president) continue;
      const holdingMembers = new Set<string>(
        (council.eliteHolding?.members ?? []).map((m) => m.schoolId)
      );
      const leagueSchools = Object.values(working.schools).filter(
        (s) => working.divisions[s.divisionId]?.leagueId === leagueId && s.id !== playerManagedId
      );
      for (const sc of leagueSchools) {
        if (Math.random() > 0.56) continue;
        const curRel = getLeaguePresidentRelation(working, leagueId, sc.id);
        const inCrisis = Boolean(sc.financialCrisis && !sc.financialCrisis.settled);
        const appealMem = getRecentAppealPoliticalMemory(working, leagueId, sc.id);
        let delta = 0;
        if (inCrisis || appealMem.oppositionCount > 0) {
          delta = -3;
        } else if (!holdingMembers.has(sc.id) && sc.lastRank >= 9 && Math.random() < 0.52) {
          // Escolas fora da Holding e preteridas na pista acumulam desgaste real contra a cúpula
          delta = -2 - (Math.random() < 0.4 ? 1 : 0);
        } else if (curRel < 64 && sc.budget > sc.annualRevenue * 0.25 && holdingMembers.has(sc.id)) {
          delta = 3 + Math.floor(Math.random() * 4);
        } else if (holdingMembers.has(sc.id) || sc.patronId) {
          delta = Math.random() < 0.78 ? 2 + (Math.random() < 0.35 ? 1 : 0) : -1;
        } else {
          delta = Math.random() < 0.52 ? 2 : -2;
        }
        if (delta !== 0) {
          working = adjustLeaguePresidentRelation(working, leagueId, sc.id, delta);
        }
      }
    }
  }

  return working;
}

/* ============================================================================
 * 4B. ALIANÇA DIPLOMÁTICA DAS ESCOLAS FORA DA HOLDING (ELEIÇÃO PRESIDENCIAL DA LIGA)
 * ========================================================================== */

export interface OutsiderLeagueAllianceReport {
  leagueId: LeagueId;
  holdingMemberIds: string[];
  outsiderSchoolIds: string[];
  alliedSchoolIds: string[];
  alliedSchoolNames: string[];
  requiredAllies: number;
  isAllianceFormed: boolean;
  avgAllianceDiplomacy: number;
  allianceStrengthScore: number; // 0..100
  leaderSchoolId: string | null;
  leaderSchoolName: string | null;
  nominatedCandidateName: string | null;
  nominatedBySchoolId: string | null;
  summary: string;
}

/**
 * Avalia se as escolas FORA da Holding formaram uma aliança diplomática sólida na liga
 * para lançar um candidato unificado de oposição à presidência da liga contra a Holding.
 *
 * Regra oficial:
 * - Enquanto a aliança fora da Holding NÃO estiver formada, somente escolas DA HOLDING podem
 *   individualmente indicar representantes para disputar a eleição presidencial da liga.
 * - Quando escolas fora da Holding alcançam relações diplomáticas >= 68 entre si e atingem
 *   o quórum mínimo do bloco (2 ou 3+ escolas conforme o porte da liga), elas se unem para
 *   lançar 1 candidato conjunto de oposição contra o(s) candidato(s) da Holding.
 */
export function evaluateOutsiderLeagueAlliance(
  state: GameState,
  leagueId: LeagueId
): OutsiderLeagueAllianceReport {
  const council = state.councils?.[leagueId];
  const league = state.leagues[leagueId];
  const leagueSchools = Object.values(state.schools).filter(
    (s) => state.divisions[s.divisionId]?.leagueId === leagueId
  );

  const holdingSet = new Set<string>(
    (council?.eliteHolding?.members ?? []).map((m) => m.schoolId)
  );
  if (holdingSet.size === 0 && league?.holdingSchoolIds?.length) {
    for (const id of league.holdingSchoolIds) holdingSet.add(id);
  }
  const holdingMemberIds = leagueSchools
    .filter((s) => holdingSet.has(s.id))
    .map((s) => s.id);
  const outsiderSchools = leagueSchools.filter((s) => !holdingSet.has(s.id));
  const outsiderSchoolIds = outsiderSchools.map((s) => s.id);

  const requiredAllies =
    outsiderSchools.length >= 5 ? 3 : Math.min(2, outsiderSchools.length);

  if (outsiderSchools.length < 2 || requiredAllies < 2) {
    return {
      leagueId,
      holdingMemberIds,
      outsiderSchoolIds,
      alliedSchoolIds: outsiderSchoolIds,
      alliedSchoolNames: outsiderSchools.map((s) => s.shortName),
      requiredAllies: Math.max(2, requiredAllies),
      isAllianceFormed: false,
      avgAllianceDiplomacy: 50,
      allianceStrengthScore: 0,
      leaderSchoolId: outsiderSchools[0]?.id ?? null,
      leaderSchoolName: outsiderSchools[0]?.shortName ?? null,
      nominatedCandidateName: null,
      nominatedBySchoolId: null,
      summary:
        "Não há escolas suficientes fora da Holding nesta liga para formar uma aliança presidencial de oposição.",
    };
  }

  let bestCluster: School[] = [];
  let bestAvgDip = 0;

  for (const anchor of outsiderSchools) {
    const neighbors = outsiderSchools.filter(
      (other) =>
        other.id !== anchor.id &&
        getBilateralRel(state.schools, anchor.id, other.id) >= OUTSIDER_ALLIANCE_PAIR_THRESHOLD
    );
    const cluster: School[] = [anchor];
    const sortedNeighbors = [...neighbors].sort(
      (x, y) =>
        getBilateralRel(state.schools, anchor.id, y.id) -
        getBilateralRel(state.schools, anchor.id, x.id)
    );
    for (const cand of sortedNeighbors) {
      const avgWithCluster =
        cluster.reduce((acc, m) => acc + getBilateralRel(state.schools, cand.id, m.id), 0) /
        cluster.length;
      if (avgWithCluster >= OUTSIDER_ALLIANCE_PAIR_THRESHOLD - 4) {
        cluster.push(cand);
      }
    }

    if (cluster.length >= 2) {
      let pairSum = 0;
      let pairCount = 0;
      for (let i = 0; i < cluster.length; i++) {
        for (let j = i + 1; j < cluster.length; j++) {
          pairSum += getBilateralRel(state.schools, cluster[i].id, cluster[j].id);
          pairCount += 1;
        }
      }
      const avgDip = pairCount > 0 ? Math.round(pairSum / pairCount) : 50;
      if (
        cluster.length > bestCluster.length ||
        (cluster.length === bestCluster.length && avgDip > bestAvgDip)
      ) {
        bestCluster = cluster;
        bestAvgDip = avgDip;
      }
    }
  }

  const getInf = (s: School): number =>
    typeof s.politicalInfluence === 'number'
      ? clamp(s.politicalInfluence, 0, 100)
      : clamp(Math.round(s.prestige * 0.72), 20, 95);

  const isAllianceFormed = bestCluster.length >= requiredAllies;
  const sortedCluster = [...bestCluster].sort(
    (a, b) => getInf(b) + b.prestige * 0.5 - (getInf(a) + a.prestige * 0.5)
  );
  const alliedSchoolIds = sortedCluster.map((s) => s.id);
  const alliedSchoolNames = sortedCluster.map((s) => s.shortName);
  const leader = sortedCluster[0] ?? null;

  const nominatedMap = council?.nominatedCandidateBySchool ?? {};
  let nominatedCandidateName: string | null = null;
  let nominatedBySchoolId: string | null = null;
  for (const sId of alliedSchoolIds) {
    if (nominatedMap[sId]) {
      nominatedCandidateName = nominatedMap[sId];
      nominatedBySchoolId = sId;
      break;
    }
  }

  const avgInfluence =
    sortedCluster.length > 0
      ? sortedCluster.reduce((acc, s) => acc + getInf(s), 0) / sortedCluster.length
      : 45;
  const sizeRatio = outsiderSchools.length > 0 ? alliedSchoolIds.length / outsiderSchools.length : 0;
  const allianceStrengthScore = isAllianceFormed
    ? clamp(Math.round(sizeRatio * 46 + bestAvgDip * 0.34 + avgInfluence * 0.25), 25, 98)
    : clamp(
        Math.round((alliedSchoolIds.length / Math.max(1, requiredAllies)) * 45 + bestAvgDip * 0.2),
        0,
        58
      );

  const summary = isAllianceFormed
    ? `Aliança de Oposição FORMADA (${alliedSchoolIds.length}/${outsiderSchools.length} escolas fora da Holding · diplomacia média ${bestAvgDip}/100): ${alliedSchoolNames.slice(0, 5).join(", ")}. O bloco já pode lançar candidato unificado à presidência da ${league?.acronym ?? leagueId} contra a Holding.`
    : `Sem aliança consolidada fora da Holding (${alliedSchoolIds.length}/${requiredAllies} aliadas com diplomacia ≥ ${OUTSIDER_ALLIANCE_PAIR_THRESHOLD}). Enquanto o bloco não se formar, apenas escolas da Holding podem indicar representantes individualmente à presidência da ${league?.acronym ?? leagueId}.`;

  return {
    leagueId,
    holdingMemberIds,
    outsiderSchoolIds,
    alliedSchoolIds,
    alliedSchoolNames,
    requiredAllies,
    isAllianceFormed,
    avgAllianceDiplomacy: bestAvgDip || 50,
    allianceStrengthScore,
    leaderSchoolId: leader?.id ?? null,
    leaderSchoolName: leader?.shortName ?? null,
    nominatedCandidateName,
    nominatedBySchoolId,
    summary,
  };
}

/**
 * Determina se uma escola específica pode indicar candidato à presidência da liga agora:
 * - Membro da Holding: pode indicar individualmente a qualquer momento.
 * - Escola fora da Holding: somente se a Aliança de Oposição estiver formada E ela integrar o bloco aliado
 *   (indicando o candidato unificado da Aliança contra a Holding).
 */
export function canSchoolNominateLeaguePresident(
  state: GameState,
  leagueId: LeagueId,
  schoolId: string
): {
  allowed: boolean;
  role: "holding" | "outsider_alliance" | "blocked";
  alliance: OutsiderLeagueAllianceReport;
  reason: string;
} {
  const alliance = evaluateOutsiderLeagueAlliance(state, leagueId);
  const leagueAcronym = state.leagues[leagueId]?.acronym ?? leagueId;

  if (alliance.holdingMemberIds.includes(schoolId)) {
    return {
      allowed: true,
      role: "holding",
      alliance,
      reason: `Membro da Holding — autorizado a indicar representante individual à presidência da ${leagueAcronym}.`,
    };
  }

  if (alliance.isAllianceFormed && alliance.alliedSchoolIds.includes(schoolId)) {
    return {
      allowed: true,
      role: "outsider_alliance",
      alliance,
      reason: `Integrante da Aliança de Oposição (${alliance.alliedSchoolIds.length} escolas fora da Holding) — autorizada a indicar o candidato unificado da frente contra a Holding.`,
    };
  }

  if (alliance.isAllianceFormed) {
    return {
      allowed: false,
      role: "blocked",
      alliance,
      reason: `Existe uma Aliança de Oposição na ${leagueAcronym} (${alliance.alliedSchoolNames.slice(0, 4).join(", ")}), mas sua escola ainda não atingiu diplomacia ≥ ${OUTSIDER_ALLIANCE_PAIR_THRESHOLD} com o bloco para indicar o candidato conjunto.`,
    };
  }

  return {
    allowed: false,
    role: "blocked",
    alliance,
    reason: `Enquanto a aliança diplomática das escolas fora da Holding não estiver formada (${alliance.alliedSchoolIds.length}/${alliance.requiredAllies} aliadas com diplomacia ≥ ${OUTSIDER_ALLIANCE_PAIR_THRESHOLD}), apenas escolas da Holding podem indicar candidatos à presidência da ${leagueAcronym}.`,
  };
}

/**
 * Identifica escolas rebaixadas que possuem uma coalizão de coirmãs aliadas (relação >= 68)
 * dispostas a se unir em plenária para salvá-las numa virada de mesa.
 */
export function findAlliedRelegatedCoalition(
  state: GameState,
  divisionId: DivisionId
): {
  relegated: School[];
  savedTargets: School[];
  alliesByTarget: Record<string, School[]>;
  coalitionSchools: School[];
} {
  const results = state.currentResults[divisionId] ?? [];
  const relegated = results
    .filter((r) => r.status === 'relegated')
    .map((r) => state.schools[r.schoolId])
    .filter((s): s is School => Boolean(s));

  const groupSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  const alliesByTarget: Record<string, School[]> = {};
  const coalitionSet = new Map<string, School>();
  const savedTargets: School[] = [];

  for (const rel of relegated) {
    const allies = groupSchools.filter(
      (other) =>
        other.id !== rel.id &&
        getBilateralRel(state.schools, other.id, rel.id) >= 68 &&
        !other.rivals.includes(rel.id)
    );
    alliesByTarget[rel.id] = allies;
    if (allies.length >= 2 || rel.historicalTitles >= 2 || rel.prestige >= 82 || Boolean(rel.patronId)) {
      savedTargets.push(rel);
      for (const a of allies) coalitionSet.set(a.id, a);
    }
  }

  return {
    relegated,
    savedTargets,
    alliesByTarget,
    coalitionSchools: Array.from(coalitionSet.values()),
  };
}

/* ============================================================================
 * 5. QUARENTENA ELEITORAL DE 5 ANOS (JOGADOR E IA)
 * ========================================================================== */

export function recordElectionLossCooldown(
  existing: ElectionCooldown[] | undefined,
  params: {
    schoolId: string;
    schoolName: string;
    personName: string;
    isPlayer: boolean;
    lostYear: number;
    reason: ElectionCooldown['reason'];
  }
): ElectionCooldown[] {
  const list = [...(existing ?? [])].filter(
    (c) =>
      !(
        c.schoolId === params.schoolId &&
        c.isPlayer === params.isPlayer &&
        c.personName.toLowerCase() === params.personName.toLowerCase()
      )
  );
  list.unshift({
    id: `ec_${params.lostYear}_${params.schoolId}_${params.isPlayer ? 'p' : 'ai'}_${Date.now()}`,
    schoolId: params.schoolId,
    schoolName: params.schoolName,
    personName: params.personName,
    isPlayer: params.isPlayer,
    lostYear: params.lostYear,
    eligibleYear: params.lostYear + ELECTION_COOLDOWN_YEARS,
    reason: params.reason,
  });
  return list.slice(0, 80);
}

export function getPlayerSchoolElectionCooldown(
  state: GameState,
  schoolId: string
): {
  record: ElectionCooldown | null;
  blocked: boolean;
  yearsRemaining: number;
  requiresComebackElection: boolean;
} {
  const rec = (state.electionCooldowns ?? []).find(
    (c) => c.isPlayer && c.schoolId === schoolId
  );
  if (!rec) {
    return { record: null, blocked: false, yearsRemaining: 0, requiresComebackElection: false };
  }
  const yearsRemaining = Math.max(0, rec.eligibleYear - state.year);
  return {
    record: rec,
    blocked: yearsRemaining > 0,
    yearsRemaining,
    requiresComebackElection: yearsRemaining === 0,
  };
}

export function isAiPersonBlockedFromSchool(
  cooldowns: ElectionCooldown[] | undefined,
  schoolId: string,
  personName: string,
  currentYear: number
): boolean {
  const norm = personName.trim().toLowerCase();
  return (cooldowns ?? []).some(
    (c) =>
      !c.isPlayer &&
      c.schoolId === schoolId &&
      c.personName.trim().toLowerCase() === norm &&
      currentYear < c.eligibleYear
  );
}

/**
 * Após cumprir os 5 anos de quarentena, o jogador precisa disputar e VENCER uma eleição
 * para voltar à presidência da mesma escola! Se perder novamente, renova mais 5 anos.
 */
export function resolvePlayerComebackElection(
  state: GameState,
  schoolId: string,
  playerName?: string
): {
  nextState: GameState;
  won: boolean;
  votesFor: number;
  votesAgainst: number;
  message: string;
} {
  const school = state.schools[schoolId];
  if (!school) {
    return { nextState: state, won: false, votesFor: 0, votesAgainst: 0, message: 'Escola não encontrada.' };
  }

  const info = getPlayerSchoolElectionCooldown(state, schoolId);
  if (info.blocked && info.record) {
    return {
      nextState: state,
      won: false,
      votesFor: 0,
      votesAgainst: 0,
      message: `Quarentena eleitoral: você só poderá concorrer novamente na ${school.shortName} em ${info.record.eligibleYear} (faltam ${info.yearsRemaining} ano${info.yearsRemaining > 1 ? 's' : ''}).`,
    };
  }

  const candidateName = playerName?.trim() || info.record?.personName || 'Você';
  const totalVoters = 100;
  // Base justa (48%) + bônus por tempo fora / reputação da carreira
  const baseShare = 0.5 + (Math.random() - 0.5) * 0.28;
  const votesFor = clamp(Math.round(baseShare * totalVoters), 18, 84);
  const votesAgainst = totalVoters - votesFor;
  const won = votesFor > votesAgainst;

  if (won) {
    // Limpa quarentena dessa escola ao vencer a eleição de retorno
    const remainingCooldowns = (state.electionCooldowns ?? []).filter(
      (c) => !(c.isPlayer && c.schoolId === schoolId)
    );
    return {
      won: true,
      votesFor,
      votesAgainst,
      message: `Vitória histórica! Você venceu a eleição de retorno na ${school.shortName} por ${votesFor}×${votesAgainst}!`,
      nextState: {
        ...state,
        electionCooldowns: remainingCooldowns,
        news: [
          {
            id: `news_comeback_win_${state.year}_${schoolId}_${Date.now()}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: `Retorno triunfal: ${candidateName} vence eleição na ${school.shortName} (${votesFor}×${votesAgainst})`,
            detail: `Após cumprir 5 anos fora da presidência, ex-presidente reconquista a quadra pelo voto dos sócios.`,
          },
          ...state.news,
        ].slice(0, 60),
      },
    };
  }

  // Perdeu a eleição de retorno -> nova quarentena de 5 anos!
  const renewed = recordElectionLossCooldown(state.electionCooldowns, {
    schoolId,
    schoolName: school.shortName,
    personName: candidateName,
    isPlayer: true,
    lostYear: state.year,
    reason: 'election_lost',
  });
  return {
    won: false,
    votesFor,
    votesAgainst,
    message: `Derrota na eleição da ${school.shortName} (${votesAgainst}×${votesFor}). Nova quarentena: você só poderá concorrer novamente em ${state.year + ELECTION_COOLDOWN_YEARS}.`,
    nextState: {
      ...state,
      electionCooldowns: renewed,
      news: [
        {
          id: `news_comeback_loss_${state.year}_${schoolId}_${Date.now()}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: `${candidateName} perde eleição de retorno na ${school.shortName} (${votesAgainst}×${votesFor})`,
          detail: `Só poderá voltar a se candidatar na agremiação a partir de ${state.year + ELECTION_COOLDOWN_YEARS}.`,
        },
        ...state.news,
      ].slice(0, 60),
    },
  };
}

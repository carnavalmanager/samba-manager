/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildAttributesForRole, calculateBaseSalary } from '../data/professionals';
import {
  CarnavalescoCareer,
  CarnavalescoEnredoObligation,
  CarnavalescoExternalOffer,
  CarnavalescoRenewalOffer,
  CharacterCareerEntry,
  Division,
  DivisionId,
  EnredoCategory,
  EnredoOption,
  GameState,
  MarketNewsItem,
  MarketVisibilityTrend,
  PlayerRole,
  PresidencyEvent,
  PresidencyState,
  Professional,
  QuesitoId,
  School,
  SchoolChangeEvent,
  SchoolParadeResult,
} from '../types/carnaval';
import {
  ELECTION_COOLDOWN_YEARS,
  getPlayerSchoolElectionCooldown,
  recordElectionLossCooldown,
} from './governance';
import { computeCarnavalescoCareerSummary } from './carnavalescoHistory';
import {
  buildInitialSchoolBoard,
  computeBoardGovernanceHealth,
  computeFormerPresidentCouncilOdds,
  computeSchoolBoardEffects,
  deriveCouncilStance,
  installFormerPresidentCouncilSeat,
  resolveAiFormerPresidentCouncilPermanence,
} from './schoolBoard';
import {
  recordSchoolPresidentChange,
  recordSchoolPresidentReelection,
} from './presidentHistory';

export const TERM_LENGTH_YEARS = 3;
export const PLAYER_CARNAVALESCO_ID = 'pro_player_carnavalesco';

const OPPONENT_FIRST_NAMES = [
  'Antônio', 'Carlos', 'Roberto', 'Fernando', 'Marcelo', 'Paulo', 'Cláudia', 'Patrícia',
  'Mônica', 'Sandra', 'Jorge', 'Sérgio', 'Wagner', 'Flávio', 'Lúcia', 'Cristina',
];
const OPPONENT_LAST_NAMES = [
  'Almeida', 'Cardoso', 'Nogueira', 'Ferreira', 'Mendes', 'Teixeira', 'Barbosa', 'Cavalcanti',
  'Oliveira', 'Santana', 'Ribeiro', 'Guimarães', 'Monteiro', 'Azevedo', 'Machado', 'Peixoto',
];

function pickOpponentPresidentName(schoolId: string, year: number, prevName?: string): string {
  const seedStr = `opp-pres-${schoolId}-${year}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const base = Math.abs(h);
  for (let attempt = 0; attempt < 12; attempt++) {
    const fn = OPPONENT_FIRST_NAMES[(base + attempt * 7) % OPPONENT_FIRST_NAMES.length];
    const ln = OPPONENT_LAST_NAMES[((base >> 4) + attempt * 11) % OPPONENT_LAST_NAMES.length];
    const full = `${fn} ${ln}`;
    if (!prevName || full.toLowerCase() !== prevName.toLowerCase()) return full;
  }
  return `Chapa de Oposição (${year})`;
}

export function getEffectivePlayerRole(state: GameState): PlayerRole {
  if (state.playerRole === 'carnavalesco') return 'carnavalesco';
  return 'president';
}

export function isPlayerInCouncilOpposition(state: GameState): boolean {
  if (state.directorMode) return false;
  if (getEffectivePlayerRole(state) !== 'president') return false;
  return Boolean(state.presidency?.councilOppositionMode && state.playerSchoolId);
}

export function isPlayerExecutivePresident(state: GameState): boolean {
  if (state.directorMode) return false;
  if (getEffectivePlayerRole(state) !== 'president') return false;
  if (state.presidency?.councilOppositionMode) return false;
  return Boolean(state.playerSchoolId);
}

/**
 * Quando o jogador opta por sair da escola enquanto ocupava assento no Conselho Deliberativo,
 * transfere o assento para condução pela IA até a próxima eleição daquela escola (continuidade viva).
 */
export function detachPlayerFromFormerPresidentSeat(
  schools: Record<string, School>,
  schoolId: string | null | undefined
): Record<string, School> {
  if (!schoolId) return schools;
  const sc = schools[schoolId];
  const seat = sc?.internalBoard?.deliberativeCouncil.formerPresidentSeat;
  if (!sc || !sc.internalBoard || !seat || !seat.isPlayer) return schools;
  const nextBoard = structuredClone(sc.internalBoard);
  if (nextBoard.deliberativeCouncil.formerPresidentSeat) {
    nextBoard.deliberativeCouncil.formerPresidentSeat.isPlayer = false;
    nextBoard.deliberativeCouncil.formerPresidentSeat.councilElectionPending = false;
  }
  return {
    ...schools,
    [schoolId]: {
      ...sc,
      internalBoard: nextBoard,
    },
  };
}

export interface CarnavalescoContractRuleCheck {
  allowed: boolean;
  isContractExpired: boolean;
  yearsRemaining: number;
  reason?: string;
}

/**
 * Regra oficial de permanência contratual dos carnavalescos (JOGADOR e IA):
 * - Ao assinar um contrato, o carnavalesco só pode sair da escola após o fim da apuração
 *   (`phase === 'offseason'`) OU quando o tempo contratual chegar ao fim.
 * - Durante `preparation` ou `apuracao`, qualquer saída/rescisão/aliciamento com contrato ativo é bloqueada.
 */
export function canCarnavalescoLeaveSchool(
  state: GameState,
  pro?: Professional | null,
  career?: CarnavalescoCareer | null
): CarnavalescoContractRuleCheck {
  // Modo Jogador Carnavalesco
  if (career) {
    if (career.isDismissed || career.isFreeAgent || !state.playerSchoolId) {
      return { allowed: true, isContractExpired: true, yearsRemaining: 0 };
    }
    const endYear = career.contractEndYear ?? state.year;
    const isOffseason = state.phase === 'offseason';
    const yearsAfterThisSeason = Math.max(0, endYear - state.year);
    const isContractExpired = isOffseason
      ? state.year >= endYear
      : state.year > endYear;

    if (!isOffseason && !isContractExpired) {
      return {
        allowed: false,
        isContractExpired: false,
        yearsRemaining: yearsAfterThisSeason + 1,
        reason: `Contrato em vigor até ${endYear}: você só pode deixar a escola após o fim da apuração de ${state.year} ou o término do vínculo contratual.`,
      };
    }
    return {
      allowed: true,
      isContractExpired,
      yearsRemaining: isOffseason ? yearsAfterThisSeason : yearsAfterThisSeason + 1,
    };
  }

  // Profissional Carnavalesco (IA ou contratado pelo Presidente)
  if (!pro || pro.role !== 'carnavalesco' || !pro.schoolId || pro.contractYears <= 0) {
    return { allowed: true, isContractExpired: true, yearsRemaining: 0 };
  }

  const isOffseason = state.phase === 'offseason';
  const isContractExpired = isOffseason ? pro.contractYears <= 1 : pro.contractYears <= 0;
  const remaining = isOffseason ? Math.max(0, pro.contractYears - 1) : pro.contractYears;

  if (!isOffseason) {
    return {
      allowed: false,
      isContractExpired: false,
      yearsRemaining: remaining,
      reason: `${pro.name} tem contrato ativo (${pro.contractYears} ${pro.contractYears === 1 ? 'temporada' : 'temporadas'}). Carnavalescos só podem sair da escola após o fim da apuração ou término do contrato.`,
    };
  }

  return {
    allowed: true,
    isContractExpired,
    yearsRemaining: remaining,
  };
}

/**
 * Regra oficial de renovação de carnavalescos (JOGADOR e IA):
 * - A escola SÓ pode solicitar/propor renovação quando o contrato chegar ao fim.
 */
export function canSchoolRequestCarnavalescoRenewal(
  state: GameState,
  pro?: Professional | null,
  career?: CarnavalescoCareer | null
): CarnavalescoContractRuleCheck {
  if (career) {
    if (career.isDismissed || career.isFreeAgent || !state.playerSchoolId) {
      return {
        allowed: false,
        isContractExpired: true,
        yearsRemaining: 0,
        reason: 'Sem contrato ativo com a escola para renovação.',
      };
    }
    const endYear = career.contractEndYear ?? state.year;
    const isOffseason = state.phase === 'offseason';
    const yearsAfterThisSeason = Math.max(0, endYear - state.year);
    const atContractEnd = isOffseason && state.year >= endYear;
    if (!atContractEnd) {
      const rem = isOffseason ? yearsAfterThisSeason : yearsAfterThisSeason + 1;
      return {
        allowed: false,
        isContractExpired: false,
        yearsRemaining: rem,
        reason: `A renovação só será solicitada ao término do contrato em ${endYear} (restam ${rem} ${rem === 1 ? 'temporada' : 'temporadas'}).`,
      };
    }
    return { allowed: true, isContractExpired: true, yearsRemaining: 0 };
  }

  if (!pro || pro.role !== 'carnavalesco' || !pro.schoolId) {
    return { allowed: true, isContractExpired: true, yearsRemaining: 0 };
  }

  const isOffseason = state.phase === 'offseason';
  // Se o carnavalesco acabou de assinar ou renovar nesta mesma entressafra, o novo contrato ainda não começou a vencer!
  if (isOffseason && pro.renewedInYear === state.year && pro.contractYears >= 1) {
    return {
      allowed: false,
      isContractExpired: false,
      yearsRemaining: pro.contractYears,
      reason: `Contrato já firmado/renovado nesta entressafra (${pro.contractYears} ${pro.contractYears === 1 ? 'temporada' : 'temporadas'} pela frente).`,
    };
  }
  // Na offseason (pós-apuração, antes da virada de ano), contractYears <= 1 significa último ano concluído!
  // Em qualquer fase, contractYears <= 0 significa contrato vencido.
  const atContractEnd = pro.contractYears <= 0 || (isOffseason && pro.contractYears <= 1);
  const rem = isOffseason ? Math.max(0, pro.contractYears - 1) : pro.contractYears;
  if (!atContractEnd) {
    return {
      allowed: false,
      isContractExpired: false,
      yearsRemaining: rem,
      reason: `Renovação de carnavalesco só pode ser solicitada quando o contrato chegar ao fim (restam ${rem} ${rem === 1 ? 'temporada' : 'temporadas'}).`,
    };
  }
  return { allowed: true, isContractExpired: true, yearsRemaining: 0 };
}

/** Relevância resumida da escola (0..100) usada nas decisões de renovação e carreira de carnavalescos. */
function computeCareerSchoolRelevance(school: School, div?: Division): number {
  const tierPts = div ? Math.max(2, (6 - div.tier) * 4.2) : 8;
  const titlesPts = Math.min(20, school.historicalTitles * 2.5 + school.accessTitles * 0.7);
  const raw =
    school.prestige * 0.48 +
    school.community * 0.16 +
    titlesPts +
    tierPts +
    (school.patronId ? 4 : 0);
  return Math.max(18, Math.min(100, Math.round(raw)));
}

export function createPresidency(schoolId: string, year: number): PresidencyState {
  return {
    schoolId,
    termStartYear: year,
    termEndYear: year + TERM_LENGTH_YEARS - 1,
    approval: 74,
    reElections: 0,
    impeachmentPending: false,
    electionPending: false,
    canChangeSchool: false,
  };
}

const ENREDO_OBLIGATION_CATALOG: Array<{
  category: EnredoCategory;
  title: string;
  desc: string;
}> = [
  {
    category: 'afro',
    title: 'Diretriz Afro-Brasileira da Diretoria',
    desc: 'A presidência e a comunidade cobram um enredo de matriz afro-brasileira com força ancestral na avenida.',
  },
  {
    category: 'historico',
    title: 'Resgate Histórico Solicitado pelo Conselho',
    desc: 'A diretoria exige um enredo histórico de grande pesquisa para elevar a leitura de enredo nos jurados.',
  },
  {
    category: 'folclorico',
    title: 'Valorização Folclórica e Popular',
    desc: 'A quadra pediu um enredo folclórico vibrante, de fácil comunicação com o público das arquibancadas.',
  },
  {
    category: 'homenagem',
    title: 'Enredo de Grande Homenagem',
    desc: 'A cúpula da escola determinou um enredo de homenagem capaz de mobilizar mídia, artistas e comunidade.',
  },
  {
    category: 'historico',
    title: 'Agenda Ambiental e Histórica na Avenida',
    desc: 'A diretoria alinhou compromisso por um enredo histórico de forte apelo visual e identidade nacional.',
  },
  {
    category: 'critico',
    title: 'Enredo de Crítica Social e Identidade',
    desc: 'A comunidade cobra um enredo de crítica social marcante, que coloque a escola no debate do Carnaval.',
  },
  {
    category: 'patrocinado',
    title: 'Meta Comercial de Enredo Patrocinado',
    desc: 'Para reforçar o caixa do barracão, a presidência estipulou um enredo com potencial de patrocínio cultural.',
  },
];

/**
 * Gera a obrigação anual renovável de escolha de enredo para o jogador no Modo Carnavalesco.
 */
export function generateCarnavalescoEnredoObligation(
  year: number,
  school: School,
  divisionTier: number
): CarnavalescoEnredoObligation {
  const seed = year * 37 + school.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const lowBudget = school.budget < school.annualRevenue * 0.25;
  const pickIdx = lowBudget ? 6 : Math.abs(seed) % ENREDO_OBLIGATION_CATALOG.length;
  const tpl = ENREDO_OBLIGATION_CATALOG[pickIdx];
  const minQuality = divisionTier === 1 ? 76 : divisionTier === 2 ? 70 : 64;
  const requireCategory = Math.abs(seed) % 3 !== 0; // 2/3 pedem categoria + qualidade, 1/3 pede qualidade mínima livre

  return {
    id: `obl_${year}_${school.id}`,
    year,
    schoolId: school.id,
    schoolName: school.shortName,
    title: requireCategory ? tpl.title : `Meta de Excelência Artística (${year})`,
    description: requireCategory
      ? `${tpl.desc} (Qualidade mínima recomendada: ${minQuality}/100, prazo até Junho).`
      : `A presidência da ${school.shortName} deu liberdade temática, mas exige um enredo com qualidade mínima de ${minQuality}/100 até Junho.`,
    requiredCategory: requireCategory ? tpl.category : undefined,
    minQuality,
    deadlineMonth: 4, // Junho
    rewardReputation: divisionTier === 1 ? 5 : 4,
    penaltyReputation: 5,
    status: 'pending',
  };
}

/**
 * Avalia se o carnavalesco cumpriu a obrigação anual de escolha do enredo.
 */
export function evaluateCarnavalescoEnredoObligation(
  state: GameState,
  chosenEnredo?: EnredoOption | null,
  options?: { missedDeadline?: boolean }
): GameState {
  if (state.playerRole !== 'carnavalesco' || !state.carnavalescoCareer || !state.playerSchoolId) {
    return state;
  }
  const career = state.carnavalescoCareer;
  const obl = career.enredoObligation;
  if (!obl || obl.status !== 'pending') return state;

  const school = state.schools[state.playerSchoolId];
  if (!school) return state;

  let fulfilled = false;
  let evaluated = false;

  if (chosenEnredo) {
    evaluated = true;
    const catOk = !obl.requiredCategory || chosenEnredo.category === obl.requiredCategory;
    const enredoQuality = Math.round(
      (chosenEnredo.potencialEnredo + chosenEnredo.potencialVisual + chosenEnredo.potencialComunidade) / 3
    );
    const qualOk = !obl.minQuality || enredoQuality >= obl.minQuality;
    fulfilled = catOk && qualOk;
  } else if (options?.missedDeadline) {
    evaluated = true;
    fulfilled = false;
  }

  if (!evaluated) return state;

  const resolvedObl: CarnavalescoEnredoObligation = {
    ...obl,
    status: fulfilled ? 'fulfilled' : 'missed',
    chosenEnredoTitle: chosenEnredo?.title,
  };
  const repDelta = fulfilled ? obl.rewardReputation : -obl.penaltyReputation;
  const commDelta = fulfilled ? 6 : -8;
  const nextRep = Math.max(25, Math.min(100, (career.reputation ?? career.overall) + repDelta));
  const nextComm = Math.max(10, Math.min(100, (career.communityApproval ?? 70) + commDelta));

  const nextHistory = [
    resolvedObl,
    ...(career.enredoObligationHistory ?? []).filter((h) => h.id !== resolvedObl.id),
  ].slice(0, 20);

  return {
    ...state,
    carnavalescoCareer: {
      ...career,
      reputation: nextRep,
      communityApproval: nextComm,
      enredoObligation: resolvedObl,
      enredoObligationHistory: nextHistory,
    },
    news: [
      {
        id: `news_obl_${state.year}_${school.id}_${Date.now()}`,
        year: state.year,
        city: school.city,
        type: 'regulation' as const,
        headline: fulfilled
          ? `${career.name} cumpre diretriz de enredo da ${school.shortName} (+${obl.rewardReputation} reputação)`
          : `Atrito no barracão: ${career.name} descumpre diretriz de enredo da ${school.shortName}`,
        detail: fulfilled
          ? `A escolha de "${chosenEnredo?.title}" atendeu integralmente à meta da presidência (${obl.title}).`
          : chosenEnredo
            ? `"${chosenEnredo.title}" não cumpriu a diretriz "${obl.title}" exigida pela diretoria (-${obl.penaltyReputation} reputação).`
            : `O prazo de Junho expirou sem cumprimento da diretriz "${obl.title}" (-${obl.penaltyReputation} reputação).`,
      },
      ...state.news,
    ].slice(0, 60),
  };
}

/**
 * Garante a integridade estrita do vínculo do jogador no Modo Carnavalesco:
 * - Enquanto estiver contratado (não demitido / não livre no mercado), o registro
 *   `pro_player_carnavalesco` existe, pertence à `playerSchoolId` e é o ÚNICO carnavalesco lá.
 * - Qualquer outro carnavalesco que tenha ocupado indevidamente a escola do jogador é desligado.
 * - Se estiver demitido ou livre no mercado, `pro_player_carnavalesco` permanece com `schoolId: null`.
 */
export function syncPlayerCarnavalescoOwnership(state: GameState): GameState {
  if (state.playerRole !== 'carnavalesco' || !state.carnavalescoCareer) return state;

  const career = state.carnavalescoCareer;
  const proId = career.proId || PLAYER_CARNAVALESCO_ID;
  const activeContractSchoolId =
    !career.isDismissed &&
    !career.isFreeAgent &&
    state.playerSchoolId &&
    state.schools[state.playerSchoolId]
      ? state.playerSchoolId
      : null;

  let changed = false;
  const nextPros: Record<string, Professional> = { ...state.professionals };
  const existingPlayerPro = nextPros[proId];

  if (activeContractSchoolId) {
    const school = state.schools[activeContractSchoolId];
    // Remove qualquer outro carnavalesco duplicado ou intruso na escola do jogador
    for (const [id, pro] of Object.entries(nextPros)) {
      if (id !== proId && pro.role === 'carnavalesco' && pro.schoolId === activeContractSchoolId) {
        nextPros[id] = {
          ...pro,
          schoolId: null,
          contractYears: 0,
        };
        changed = true;
      }
    }

    const effectiveStartYear = state.phase === 'offseason' ? state.year + 1 : state.year;
    const expectedYears = Math.max(
      1,
      Math.min(5, (career.contractEndYear ?? effectiveStartYear) - effectiveStartYear + 1)
    );
    if (!existingPlayerPro) {
      nextPros[proId] = {
        id: proId,
        name: career.name || 'Carnavalesco(a) Titular',
        role: 'carnavalesco',
        cityOrigin: school.city,
        overall: career.overall,
        reputation: career.reputation ?? career.overall,
        marketVisibility: career.marketVisibility ?? career.reputation ?? career.overall,
        visibilityTrend: career.visibilityTrend ?? 'estavel',
        lastDismissalType: null,
        age: 36,
        salary: career.salary,
        contractYears: expectedYears,
        schoolId: activeContractSchoolId,
        renewedInYear: state.year,
        affinitySchoolIds: [activeContractSchoolId],
        bio: 'Carnavalesco(a) controlado(a) pelo jogador. Responsável pela criação artística de enredo, alegorias e fantasias.',
        attributes: buildAttributesForRole('carnavalesco', career.overall, state.year * 17 + career.overall),
      };
      changed = true;
    } else if (
      existingPlayerPro.schoolId !== activeContractSchoolId ||
      existingPlayerPro.role !== 'carnavalesco' ||
      existingPlayerPro.name !== career.name ||
      existingPlayerPro.overall !== career.overall ||
      existingPlayerPro.salary !== career.salary ||
      existingPlayerPro.contractYears < 1
    ) {
      nextPros[proId] = {
        ...existingPlayerPro,
        name: career.name || existingPlayerPro.name,
        role: 'carnavalesco',
        overall: career.overall,
        reputation: career.reputation ?? existingPlayerPro.reputation ?? career.overall,
        marketVisibility: career.marketVisibility ?? existingPlayerPro.marketVisibility,
        visibilityTrend: career.visibilityTrend ?? existingPlayerPro.visibilityTrend,
        salary: career.salary,
        contractYears: Math.max(1, existingPlayerPro.contractYears || expectedYears),
        schoolId: activeContractSchoolId,
        affinitySchoolIds: Array.from(
          new Set([...(existingPlayerPro.affinitySchoolIds ?? []), activeContractSchoolId])
        ),
      };
      changed = true;
    }
  } else if (existingPlayerPro && existingPlayerPro.schoolId !== null) {
    nextPros[proId] = {
      ...existingPlayerPro,
      schoolId: null,
      contractYears: 0,
    };
    changed = true;
  }

  if (!changed) return state;
  return {
    ...state,
    professionals: nextPros,
  };
}

/**
 * Normaliza saves antigos garantindo playerRole, presidency, remoção de Modo Diretor legado
 * e integridade do vínculo do carnavalesco do jogador.
 */
export function ensureCareerState(state: GameState): GameState {
  const role = getEffectivePlayerRole(state);
  let changed = state.playerRole !== role || Boolean(state.directorMode);
  let presidency = state.presidency;
  let carnavalescoCareer = state.carnavalescoCareer;
  let playerSchoolId = state.playerSchoolId;

  if (!playerSchoolId && state.directorMode) {
    playerSchoolId = Object.keys(state.schools)[0] ?? null;
    changed = true;
  }

  if (role === 'president' && playerSchoolId && !presidency) {
    presidency = createPresidency(playerSchoolId, state.year);
    changed = true;
  }

  if (role === 'carnavalesco' && playerSchoolId && carnavalescoCareer) {
    const school = state.schools[playerSchoolId];
    const div = school ? state.divisions[school.divisionId] : null;
    if (
      school &&
      div &&
      (!carnavalescoCareer.enredoObligation || carnavalescoCareer.enredoObligation.year !== state.year)
    ) {
      carnavalescoCareer = {
        ...carnavalescoCareer,
        enredoObligation: generateCarnavalescoEnredoObligation(state.year, school, div.tier),
      };
      changed = true;
    }
  }

  const baseState = changed
    ? {
        ...state,
        playerSchoolId,
        playerRole: role,
        directorMode: false,
        presidency,
        carnavalescoCareer,
      }
    : state;

  return syncPlayerCarnavalescoOwnership(baseState);
}

/**
 * Atualiza a aprovação presidencial (ou evolução do carnavalesco) ao fim da temporada
 * (`finalizeSeasonToOffseason`). Dispara processo de impeachment em caso de crise grave
 * e abre eleição interna no último ano do mandato.
 */
export function evaluateCareerAfterSeason(state: GameState): GameState {
  const role = getEffectivePlayerRole(state);
  if (!state.playerSchoolId) return state;
  const school = state.schools[state.playerSchoolId];
  if (!school) return state;

  const div = state.divisions[school.divisionId];
  const results = state.currentResults[school.divisionId] ?? [];
  const res = results.find((r) => r.schoolId === school.id);
  const total = Math.max(1, results.length);

  if (role === 'president') {
    const prev = state.presidency ?? createPresidency(school.id, state.year);

    // Se o jogador está atuando como Ex-Presidente em Assento no Conselho Deliberativo (Oposição Institucional)
    if (prev.councilOppositionMode) {
      const board = school.internalBoard
        ? structuredClone(school.internalBoard)
        : buildInitialSchoolBoard(school, div, state.year);
      const seat = board.deliberativeCouncil.formerPresidentSeat;
      const presTermEnd = school.presidentTermEndYear ?? prev.councilSeatExpiresYear ?? state.year;
      const expiresYear = seat?.expiresAtElectionYear ?? prev.councilSeatExpiresYear ?? presTermEnd;
      const impeachmentTriggeredEarly = Boolean(
        seat?.isPlayer &&
          seat.impeachmentMotionYear === state.year &&
          board.deliberativeCouncil.governmentSupportPct <= 38
      );
      const reachedNextElection =
        state.year >= expiresYear || state.year >= presTermEnd || impeachmentTriggeredEarly;
      const newsItems = [...state.news];

      if (seat && seat.isPlayer) {
        seat.councilReelectionOddsPct = computeFormerPresidentCouncilOdds(seat, school, total);
        seat.councilElectionPending = reachedNextElection;
        if (reachedNextElection) {
          newsItems.unshift({
            id: `news_pl_council_elec_open_${state.year}_${school.id}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: impeachmentTriggeredEarly
              ? `Eleição Extraordinária na ${school.shortName} (${state.year}): você pode disputar a Presidência!`
              : `Eleição na ${school.shortName} (${state.year}): Presidência e Conselho em disputa`,
            detail: impeachmentTriggeredEarly
              ? `A pressão do Conselho derrubou a base de ${school.presidentName}. Como conselheiro, ${seat.personName} pode lançar chapa para voltar à Presidência ou renovar vaga no Conselho!`
              : `Chegou o ano eleitoral (${state.year}) na ${school.shortName}. Como conselheiro deliberativo, ${seat.personName} pode disputar a volta à Presidência contra ${school.presidentName}, concorrer à reeleição no Conselho ou encerrar o ciclo.`,
          });
        }
      }

      return {
        ...state,
        schools: {
          ...state.schools,
          [school.id]: {
            ...school,
            internalBoard: board,
          },
        },
        presidency: {
          ...prev,
          schoolId: school.id,
          impeachmentPending: false,
          impeachmentReason: undefined,
          electionPending: false,
          councilElectionPending: Boolean(seat?.isPlayer && reachedNextElection),
          councilPresidentialElectionPending: Boolean(seat?.isPlayer && reachedNextElection),
          councilSeatExpiresYear: expiresYear,
          canChangeSchool: true,
        },
        news: newsItems.slice(0, 60),
      };
    }

    let delta = 0;

    if (res) {
      if (res.rank === 1) delta += 20;
      else if (res.rank <= 3) delta += 10;
      else if (res.rank <= Math.ceil(total / 2)) delta += 3;
      else if (res.status === 'relegated') delta -= 28;
      else if (res.rank >= total - 1) delta -= 12;
      else delta -= 4;

      if (res.totalPenaltyTenths < 0) {
        delta -= Math.min(10, Math.abs(res.totalPenaltyTenths) * 3);
      }
    }

    // Impacto financeiro
    const severeDeficit = school.budget < -school.annualRevenue * 0.25;
    if (severeDeficit) delta -= 14;
    else if (school.budget < 0) delta -= 5;
    else if (school.budget > school.annualRevenue * 0.2) delta += 3;

    // Pressão reativa de eventual ex-presidente IA sentado na oposição institucional do Conselho da escola do jogador
    const aiOppSeat = school.internalBoard?.deliberativeCouncil.formerPresidentSeat;
    const struggledThisYear =
      res?.status === 'relegated' || severeDeficit || (res ? res.rank >= Math.ceil(total * 0.7) : false);
    if (aiOppSeat && !aiOppSeat.isPlayer && struggledThisYear) {
      delta -= aiOppSeat.posture === 'oposicao_ofensiva' ? 6 : 3;
    }

    const approval = Math.max(8, Math.min(99, prev.approval + delta));

    // Critérios de abertura de impeachment (sensível à oposição no Conselho)
    const boardFx = computeSchoolBoardEffects(school);
    const oppImpeachBoost = aiOppSeat && !aiOppSeat.isPlayer && boardFx.impeachmentRiskDelta >= 0.14;
    const reasons: string[] = [];
    if (res?.status === 'relegated') reasons.push('rebaixamento na avenida');
    if (severeDeficit) reasons.push('grave déficit financeiro no caixa');
    if (approval <= 32) reasons.push(`aprovação crítica (${approval}%)`);
    if (oppImpeachBoost && approval <= 44 && reasons.length === 0) {
      reasons.push(`ofensiva da oposição institucional liderada por ${aiOppSeat!.personName}`);
    }

    const impeachmentPending =
      approval <= 32 ||
      (res?.status === 'relegated' && approval <= 52) ||
      (severeDeficit && approval <= 48) ||
      (Boolean(oppImpeachBoost) && approval <= 44 && struggledThisYear);
    const electionPending = state.year >= prev.termEndYear;

    const newsItems = [...state.news];
    if (impeachmentPending) {
      newsItems.unshift({
        id: `news_imp_open_${state.year}_${school.id}`,
        year: state.year,
        city: school.city,
        type: 'regulation' as const,
        headline: `Crise na ${school.shortName}: Conselho abre pedido de impeachment!`,
        detail: `Motivo: ${reasons.join(' e ')}. A votação definirá a continuidade do presidente.`,
      });
    } else if (electionPending) {
      newsItems.unshift({
        id: `news_elec_open_${state.year}_${school.id}`,
        year: state.year,
        city: school.city,
        type: 'regulation' as const,
        headline: `Ano eleitoral na ${school.shortName} (${state.year})`,
        detail: `O mandato presidencial (${prev.termStartYear}–${prev.termEndYear}) chegou ao fim. Decida entre concorrer à reeleição ou deixar o cargo.`,
      });
    }

    return {
      ...state,
      presidency: {
        ...prev,
        schoolId: school.id,
        approval,
        impeachmentPending,
        impeachmentReason: reasons.length > 0 ? reasons.join(', ') : undefined,
        electionPending,
        canChangeSchool: false,
      },
      news: newsItems.slice(0, 60),
    };
  }

  if (role === 'carnavalesco' && state.carnavalescoCareer) {
    const career = state.carnavalescoCareer;
    const perf = res ? evaluateCarnavalescoSeasonPerformance(res, results.length, div) : null;
    let deltaOvr = 0;
    let deltaRep = 0;
    let gainedTitle = 0;

    if (res && perf) {
      if (res.rank === 1) {
        deltaOvr += 2;
        deltaRep += 5;
        if (div.tier === 1) gainedTitle = 1;
      } else if (res.rank <= 3) {
        deltaOvr += 1;
        deltaRep += 3;
      } else if (perf.strongQuesitos) {
        deltaOvr += perf.quesitoAvgTenths >= 99.5 ? 1 : 0;
        deltaRep += 2;
      } else if (res.status === 'relegated') {
        deltaOvr -= perf.decentQuesitos ? 1 : 2;
        deltaRep -= perf.decentQuesitos ? 3 : 6;
      } else if (res.rank >= Math.ceil(results.length * 0.75)) {
        deltaOvr -= perf.decentQuesitos ? 0 : 1;
        deltaRep -= perf.decentQuesitos ? 1 : 4;
      }
    }

    const nextOverall = Math.max(62, Math.min(99, career.overall + deltaOvr));
    const nextRep = Math.max(25, Math.min(100, (career.reputation ?? career.overall) + deltaRep));
    const currentVisibility =
      career.marketVisibility ?? Math.max(35, Math.min(92, Math.round((career.reputation ?? career.overall) * 0.95)));
    const baseMarketSalary = calculateBaseSalary(nextOverall, 'carnavalesco');
    const updatedPros = { ...state.professionals };
    const existingPro = updatedPros[career.proId];
    const hasAffinity = Boolean(existingPro?.affinitySchoolIds?.includes(school.id));
    const missedObligation = career.enredoObligation?.status === 'missed';
    const contractYearsRemaining = Math.max(0, career.contractEndYear - state.year);

    let pendingRenewalOffer: CarnavalescoRenewalOffer | null = null;
    let renewalOutcomeNote: string | undefined;
    let nextContractEndYear = career.contractEndYear;
    let isDismissed = false;
    let dismissedType: 'poor_performance' | 'contextual' | null = null;
    let dismissedReason: string | undefined;
    let dismissedFromSchoolId: string | null = null;
    let isFreeAgent = false;
    let nextVisibility = currentVisibility;
    let visibilityTrend: MarketVisibilityTrend = career.visibilityTrend ?? 'estavel';

    const nextNews: MarketNewsItem[] = [...state.news];
    const addedChanges: SchoolChangeEvent[] = [];
    const addedHistory: CharacterCareerEntry[] = [];

    if (res && perf) {
      const verdict = evaluatePresidencyCarnavalescoVerdict({
        school,
        division: div,
        res,
        totalSchools: results.length,
        perf,
        currentVisibility,
        currentOverall: nextOverall,
        currentSalary: career.salary,
        contractYearsRemaining,
        hasAffinity,
        communityApproval: career.communityApproval ?? 70,
        missedEnredoObligation: missedObligation,
        isPlayer: true,
      });

      nextVisibility = verdict.nextVisibility;
      visibilityTrend = verdict.visibilityTrend;
      const contractAtEnd = contractYearsRemaining <= 0;

      if (verdict.outcome === 'renewal_offer') {
        if (!contractAtEnd) {
          // Regra contratual: a escola SÓ solicita renovação quando o contrato chegar ao fim!
          renewalOutcomeNote = `Diretoria satisfeita com o ${res.rank}º lugar (${perf.quesitoSummary}). Seu contrato segue vigente até ${career.contractEndYear} (${contractYearsRemaining} ${contractYearsRemaining === 1 ? 'temporada restante' : 'temporadas restantes'}) — a renovação só será solicitada ao término do vínculo.`;
          nextNews.unshift({
            id: `news_keep_contract_player_${state.year}_${school.id}`,
            year: state.year,
            city: school.city,
            type: 'signing',
            headline: `${school.shortName} prestigia ${career.name} e cumpre contrato até ${career.contractEndYear}`,
            detail: `Após ${res.rank}º lugar (${perf.quesitoSummary}), a diretoria manteve o vínculo vigente e só discutirá renovação no último ano de contrato.`,
          });
        } else {
          const currentSal = Math.max(career.salary, baseMarketSalary * 0.85);
          const raisePct =
            res.rank === 1
              ? 20
              : perf.basis === 'both'
                ? 14
                : perf.basis === 'overall_result'
                  ? 9
                  : 11;
          const maxSchoolCap = Math.max(currentSal * 1.12, div.baseBudget * 0.18);
          const proposedSalary = Math.min(
            Math.round(maxSchoolCap / 1000) * 1000,
            Math.max(
              baseMarketSalary,
              Math.round((currentSal * (1 + raisePct / 100)) / 1000) * 1000
            )
          );
          const actualDeltaPct = Math.round(
            ((proposedSalary - career.salary) / Math.max(1, career.salary)) * 100
          );
          const contractYears =
            res.rank === 1 || perf.quesitoAvgTenths >= 99.6
              ? 3
              : perf.basis === 'both'
                ? 2
                : 1 + (perf.strongQuesitos ? 1 : 0);

          const basisText =
            perf.basis === 'both'
              ? `pelo excelente ${res.rank}º lugar geral e pelas grandes notas nos seus quesitos (${perf.quesitoSummary})`
              : perf.basis === 'overall_result'
                ? `pelo forte resultado geral da escola (${res.rank}º de ${results.length} no ${div.shortName})`
                : `pelas ótimas notas dos quesitos sob sua responsabilidade (${perf.quesitoSummary}), mesmo com o ${res.rank}º lugar geral`;

          pendingRenewalOffer = {
            id: `ren_player_${state.year}_${school.id}`,
            year: state.year,
            schoolId: school.id,
            schoolName: school.shortName,
            divisionId: div.id,
            divisionName: div.shortName,
            proposedSalary,
            previousSalary: career.salary,
            salaryDeltaPct: actualDeltaPct,
            contractYears,
            basis: perf.basis ?? 'overall_result',
            overallRank: res.rank,
            totalSchools: results.length,
            quesitoAvgTenths: perf.quesitoAvgTenths,
            enredoAvgTenths: perf.enredoAvgTenths,
            alegoriasAvgTenths: perf.alegoriasAvgTenths,
            fantasiasAvgTenths: perf.fantasiasAvgTenths,
            quesitoSummary: perf.quesitoSummary,
            rationale: `Com o término do seu contrato em ${state.year}, a diretoria da ${school.shortName} solicitou renovação por ${contractYears} ${contractYears === 1 ? 'ano' : 'anos'} ${basisText}.`,
            status: 'pending',
          };
          renewalOutcomeNote = pendingRenewalOffer.rationale;
          nextNews.unshift({
            id: `news_ren_offer_player_${state.year}_${school.id}`,
            year: state.year,
            city: school.city,
            type: 'signing',
            headline: `Fim de contrato: ${school.shortName} solicita renovação com ${career.name}`,
            detail: pendingRenewalOffer.rationale,
          });
        }
      } else if (verdict.outcome === 'keep_under_watch') {
        if (contractAtEnd) {
          // Contrato chegou ao fim sob observação: diretoria oferece 1 ano curto sem aumento (ou jogador pode recusar e ouvir o mercado)
          const proposedSalary = Math.max(
            18000,
            Math.round((career.salary * (perf.decentQuesitos ? 1.0 : 0.94)) / 1000) * 1000
          );
          const actualDeltaPct = Math.round(
            ((proposedSalary - career.salary) / Math.max(1, career.salary)) * 100
          );
          pendingRenewalOffer = {
            id: `ren_player_watch_${state.year}_${school.id}`,
            year: state.year,
            schoolId: school.id,
            schoolName: school.shortName,
            divisionId: div.id,
            divisionName: div.shortName,
            proposedSalary,
            previousSalary: career.salary,
            salaryDeltaPct: actualDeltaPct,
            contractYears: 1,
            basis: 'overall_result',
            overallRank: res.rank,
            totalSchools: results.length,
            quesitoAvgTenths: perf.quesitoAvgTenths,
            enredoAvgTenths: perf.enredoAvgTenths,
            alegoriasAvgTenths: perf.alegoriasAvgTenths,
            fantasiasAvgTenths: perf.fantasiasAvgTenths,
            quesitoSummary: perf.quesitoSummary,
            rationale: `Seu contrato encerrou em ${state.year}. Apesar da cobrança após o ${res.rank}º lugar (${perf.quesitoSummary}), a presidência da ${school.shortName} propôs um voto de confiança de 1 ano para novo ciclo.`,
            status: 'pending',
          };
          renewalOutcomeNote = pendingRenewalOffer.rationale;
          nextNews.unshift({
            id: `news_watch_ren_player_${state.year}_${school.id}`,
            year: state.year,
            city: school.city,
            type: 'regulation',
            headline: `Fim de contrato: ${school.shortName} oferece renovação curta de 1 ano sob pressão a ${career.name}`,
            detail: pendingRenewalOffer.rationale,
          });
        } else {
          renewalOutcomeNote = `${verdict.reason} Vínculo atual segue válido até ${career.contractEndYear} (sem renovação antecipada).`;
          nextNews.unshift({
            id: `news_watch_player_${state.year}_${school.id}`,
            year: state.year,
            city: school.city,
            type: 'regulation',
            headline: `${school.shortName} mantém ${career.name} sob cobrança até o fim do contrato (${career.contractEndYear})`,
            detail: verdict.reason,
          });
        }
      } else {
        // Demissão (por desempenho ruim OU demissão contextual surpreendente mesmo após bom resultado!)
        isDismissed = true;
        isFreeAgent = true;
        dismissedType =
          verdict.outcome === 'dismissed_contextual' ? 'contextual' : 'poor_performance';
        dismissedReason = verdict.reason;
        dismissedFromSchoolId = school.id;
        nextContractEndYear = state.year;
        renewalOutcomeNote = verdict.reason;

        addedChanges.push({
          id: `chg_player_carn_dis_${state.year}_${school.id}_${Date.now()}`,
          year: state.year,
          city: school.city,
          divisionId: school.divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          type: 'staff',
          role: 'carnavalesco',
          reason: 'dismissal',
          previousName: career.name,
          summary:
            dismissedType === 'contextual'
              ? `Carnavalesco(a): demissão surpreendente de ${career.name} mesmo após ${res.rank}º lugar (${verdict.shortTag}).`
              : `Carnavalesco(a): ${career.name} desligado(a) após ${res.rank}º lugar (${perf.quesitoSummary}).`,
        });

        addedHistory.push({
          id: `ch_player_dis_${state.year}_${school.id}_${Date.now()}`,
          personName: career.name,
          isPlayer: true,
          year: state.year,
          city: school.city,
          schoolId: school.id,
          schoolName: school.shortName,
          divisionName: div.shortName,
          role: 'carnavalesco',
          eventType: 'season_result',
          rank: res.rank,
          summary: verdict.reason,
        });

        nextNews.unshift({
          id: `news_dis_player_${state.year}_${school.id}`,
          year: state.year,
          city: school.city,
          type: 'release',
          headline:
            dismissedType === 'contextual'
              ? `Reviravolta na ${school.shortName}: ${career.name} é demitido(a) mesmo após ${res.rank}º lugar!`
              : `${school.shortName} desliga ${career.name} após resultado abaixo do esperado (${res.rank}º)`,
          detail: verdict.reason,
        });
      }
    }

    if (existingPro) {
      updatedPros[career.proId] = {
        ...existingPro,
        overall: nextOverall,
        reputation: nextRep,
        marketVisibility: nextVisibility,
        visibilityTrend,
        lastDismissalType: dismissedType,
        schoolId: isDismissed ? null : existingPro.schoolId,
        contractYears: isDismissed ? 0 : existingPro.contractYears,
        lastResultLabel: res
          ? `${res.rank}º · ${div.shortName} (${state.year})`
          : existingPro.lastResultLabel,
        lastQuesitoNote: perf ? perf.quesitoSummary : existingPro.lastQuesitoNote,
        lastDecisionSummary: renewalOutcomeNote ?? existingPro.lastDecisionSummary,
        attributes: buildAttributesForRole(
          'carnavalesco',
          nextOverall,
          state.year * 31 + nextOverall
        ),
      };
    }

    const playerProAfter = updatedPros[career.proId];
    const recordedTitlesCount = playerProAfter?.careerSeasons
      ? playerProAfter.careerSeasons.filter((s) => s.status === 'champion').length
      : career.titles + gainedTitle;

    const updatedCareerDraft: CarnavalescoCareer = {
      ...career,
      overall: nextOverall,
      reputation: nextRep,
      marketVisibility: nextVisibility,
      visibilityTrend,
      titles: Math.max(career.titles, recordedTitlesCount),
      contractEndYear: nextContractEndYear,
      pendingRenewalOffer,
      renewalOutcomeNote,
      lastSeasonQuesitoAvg: perf?.quesitoAvgTenths,
      isDismissed,
      dismissedType,
      dismissedReason,
      dismissedFromSchoolId,
      isFreeAgent,
    };

    const marketScan = generateCarnavalescoExternalOffers(
      { ...state, professionals: updatedPros, carnavalescoCareer: updatedCareerDraft },
      updatedCareerDraft,
      school.id,
      perf
    );

    const finalCareer: CarnavalescoCareer = {
      ...updatedCareerDraft,
      externalOffers: marketScan.offers,
      marketVisibilityNote: marketScan.visibilityNote,
    };

    if (marketScan.offers.length > 0 && visibilityTrend === 'em_alta') {
      const topSuitor = marketScan.offers[0];
      nextNews.unshift({
        id: `news_buzz_player_${state.year}_${topSuitor.schoolId}`,
        year: state.year,
        city: topSuitor.city,
        type: 'signing',
        headline: `${career.name} em alta no mercado: ${topSuitor.schoolName} e mais ${Math.max(0, marketScan.offers.length - 1)} agremiação(ões) formalizam proposta`,
        detail: `Com visibilidade ${nextVisibility}/100 após a apuração de ${state.year}, o(a) carnavalesco(a) despertou interesse imediato na dança das cadeiras.`,
      });
    }

    return {
      ...state,
      carnavalescoCareer: finalCareer,
      professionals: updatedPros,
      changeLog:
        addedChanges.length > 0
          ? [...addedChanges, ...(state.changeLog ?? [])].slice(0, 500)
          : state.changeLog,
      characterHistory:
        addedHistory.length > 0
          ? [...addedHistory, ...(state.characterHistory ?? [])].slice(0, 120)
          : state.characterHistory,
      news: nextNews.slice(0, 60),
    };
  }

  return state;
}

const CARNAVALESCO_QUESITOS: QuesitoId[] = ['enredo', 'alegorias', 'fantasias'];

function formatTenthsAvg(tenths: number): string {
  return (tenths / 10).toFixed(2).replace('.', ',');
}

function getQuesitoAverageTenths(res: SchoolParadeResult, qId: QuesitoId): number {
  const q = res.quesitos?.[qId];
  if (!q || !q.scores || q.scores.length === 0) return 96;
  const valid = q.scores.filter((s) => !s.discarded);
  const pool = valid.length > 0 ? valid : q.scores;
  const sum = pool.reduce((acc, s) => acc + s.value, 0);
  return Number((sum / pool.length).toFixed(2));
}

export interface CarnavalescoSeasonEval {
  overallRank: number;
  totalSchools: number;
  enredoAvgTenths: number;
  alegoriasAvgTenths: number;
  fantasiasAvgTenths: number;
  quesitoAvgTenths: number;
  gabaritouCount: number;
  strongOverall: boolean;
  strongQuesitos: boolean;
  decentQuesitos: boolean;
  qualifiesForRenewal: boolean;
  basis: 'overall_result' | 'quesito_grades' | 'both' | null;
  quesitoSummary: string;
}

/**
 * Avalia o desempenho do carnavalesco (jogador ou IA) ao fim da apuração
 * com base no resultado geral da escola OU nas notas dos quesitos sob sua responsabilidade
 * (Enredo, Alegorias e Fantasias).
 */
export function evaluateCarnavalescoSeasonPerformance(
  res: SchoolParadeResult,
  totalSchools: number,
  division: Division
): CarnavalescoSeasonEval {
  const enredoAvgTenths = getQuesitoAverageTenths(res, 'enredo');
  const alegoriasAvgTenths = getQuesitoAverageTenths(res, 'alegorias');
  const fantasiasAvgTenths = getQuesitoAverageTenths(res, 'fantasias');
  const quesitoAvgTenths = Number(
    ((enredoAvgTenths + alegoriasAvgTenths + fantasiasAvgTenths) / CARNAVALESCO_QUESITOS.length).toFixed(2)
  );
  const gabaritouCount = [enredoAvgTenths, alegoriasAvgTenths, fantasiasAvgTenths].filter(
    (v) => v >= 99.8
  ).length;

  const safeTopCut = Math.max(3, Math.ceil(totalSchools * 0.52));
  const strongOverall =
    res.status === 'champion' ||
    res.status === 'promoted' ||
    (res.status !== 'relegated' && res.rank <= safeTopCut);

  // Nota de corte ajustada por divisão (Elite cobra mais próximo de 9,9+, grupos menores 9,85+)
  const strongThreshold = division.tier === 1 ? 99.0 : division.tier === 2 ? 98.7 : 98.4;
  const decentThreshold = division.tier === 1 ? 98.3 : division.tier === 2 ? 98.0 : 97.6;

  const strongQuesitos =
    quesitoAvgTenths >= strongThreshold ||
    (gabaritouCount >= 1 && quesitoAvgTenths >= strongThreshold - 0.35);
  const decentQuesitos = quesitoAvgTenths >= decentThreshold;

  // Pode receber proposta se foi bem no resultado geral OU se foi bem nos quesitos sob sua responsabilidade!
  const qualifiesForRenewal = strongOverall || strongQuesitos;
  const basis: CarnavalescoSeasonEval['basis'] =
    strongOverall && strongQuesitos
      ? 'both'
      : strongOverall
        ? 'overall_result'
        : strongQuesitos
          ? 'quesito_grades'
          : null;

  const fmt1 = (v: number) => (v / 10).toFixed(1).replace('.', ',');
  const quesitoSummary = `Enredo ${fmt1(enredoAvgTenths)} · Alegorias ${fmt1(alegoriasAvgTenths)} · Fantasias ${fmt1(fantasiasAvgTenths)}`;

  return {
    overallRank: res.rank,
    totalSchools,
    enredoAvgTenths,
    alegoriasAvgTenths,
    fantasiasAvgTenths,
    quesitoAvgTenths,
    gabaritouCount,
    strongOverall,
    strongQuesitos,
    decentQuesitos,
    qualifiesForRenewal,
    basis,
    quesitoSummary,
  };
}

export interface PresidencyCarnavalescoVerdict {
  outcome:
    | 'renewal_offer'
    | 'keep_under_watch'
    | 'dismissed_contextual'
    | 'dismissed_poor_performance';
  visibilityDelta: number;
  nextVisibility: number;
  visibilityTrend: MarketVisibilityTrend;
  shortTag: string;
  reason: string;
}

/**
 * Motor unificado de reação da presidência ao desempenho do carnavalesco (válido para JOGADOR e IA):
 * - Com bons resultados: pode propor renovação OU demitir de forma surpreendente conforme contexto interno
 *   (desgaste político, diretriz descumprida, corte de custos em déficit, exigência de título em gigante).
 * - Com resultados ruins: alto risco de desligamento + queda de visibilidade diante de escolas exigentes.
 */
export function evaluatePresidencyCarnavalescoVerdict(params: {
  school: School;
  division: Division;
  res: SchoolParadeResult;
  totalSchools: number;
  perf: CarnavalescoSeasonEval;
  currentVisibility: number;
  currentOverall: number;
  currentSalary: number;
  contractYearsRemaining: number;
  hasAffinity: boolean;
  communityApproval: number;
  missedEnredoObligation: boolean;
  isPlayer: boolean;
}): PresidencyCarnavalescoVerdict {
  const {
    school,
    division,
    res,
    totalSchools,
    perf,
    currentVisibility,
    currentSalary,
    contractYearsRemaining,
    hasAffinity,
    communityApproval,
    missedEnredoObligation,
  } = params;

  const isGiant = division.tier === 1 && school.prestige >= 86;
  const isDemanding = division.tier === 1 || school.prestige >= 78;
  const severeDeficit = school.budget < -school.annualRevenue * 0.12;
  const expensiveSalary =
    currentSalary > Math.max(division.baseBudget * 0.14, school.annualRevenue * 0.16);

  // 1) Calcula variação de visibilidade no mercado (0..100)
  let visDelta = 0;
  if (res.status === 'champion') {
    visDelta += division.tier === 1 ? 18 : 14;
  } else if (res.status === 'promoted' || res.rank <= 3) {
    visDelta += 10 + (perf.gabaritouCount >= 1 ? 3 : 0);
  } else if (perf.basis === 'both') {
    visDelta += 9;
  } else if (perf.basis === 'quesito_grades') {
    visDelta += perf.gabaritouCount >= 2 ? 8 : 6;
  } else if (perf.basis === 'overall_result') {
    visDelta += 4;
  } else if (res.status === 'relegated') {
    visDelta -= perf.strongQuesitos ? 10 : perf.decentQuesitos ? 14 : 18;
  } else if (res.rank >= Math.ceil(totalSchools * 0.75)) {
    visDelta -= perf.decentQuesitos ? 6 : 11;
  } else {
    visDelta -= perf.decentQuesitos ? 2 : 5;
  }

  if (missedEnredoObligation) visDelta -= 3;
  if (isGiant && (res.rank <= 3 || perf.strongQuesitos)) visDelta += 3;
  if (isGiant && !perf.qualifiesForRenewal) visDelta -= 4;

  let nextVisibility = Math.max(15, Math.min(100, Math.round(currentVisibility + visDelta)));
  let visibilityTrend: MarketVisibilityTrend =
    visDelta >= 5 || nextVisibility >= 78
      ? 'em_alta'
      : visDelta <= -5 || nextVisibility <= 44
        ? 'em_baixa'
        : 'estavel';

  // 2) CASO A — BONS RESULTADOS (pode renovar OU sofrer demissão contextual surpreendente!)
  if (perf.qualifiesForRenewal) {
    let contextualRisk = 0;
    const contextReasons: string[] = [];

    if (missedEnredoObligation) {
      contextualRisk += 0.28;
      contextReasons.push('descumprimento da diretriz de enredo exigida pela presidência');
    }
    if (communityApproval < 48) {
      contextualRisk += 0.22;
      contextReasons.push('desgaste na relação com a quadra e a cúpula da agremiação');
    }
    if (isGiant && res.rank >= 4) {
      contextualRisk += 0.16;
      contextReasons.push(
        `cobrança por título na ${school.shortName}, onde o ${res.rank}º lugar foi considerado insuficiente`
      );
    }
    if (severeDeficit && expensiveSalary) {
      contextualRisk += 0.21;
      contextReasons.push(
        'corte orçamentário imposto pelo déficit no caixa frente ao alto custo salarial'
      );
    }
    if (!hasAffinity && res.rank > 1 && res.status !== 'promoted') {
      contextualRisk += 0.08;
      contextReasons.push('mudança de rumo político da presidência visando novo projeto artístico');
    }

    if (hasAffinity) contextualRisk *= 0.55;
    if (res.rank === 1) contextualRisk *= 0.3;
    contextualRisk = Math.min(0.46, contextualRisk);

    if (contextReasons.length > 0 && Math.random() < contextualRisk) {
      const mainCause = contextReasons[0];
      return {
        outcome: 'dismissed_contextual',
        visibilityDelta: visDelta,
        nextVisibility,
        visibilityTrend,
        shortTag: mainCause,
        reason: `Demissão surpreendente: mesmo após o ${res.rank}º lugar (${perf.quesitoSummary}), a presidência da ${school.shortName} encerrou o vínculo alegando ${mainCause}. Seu cartaz segue vivo no mercado!`,
      };
    }

    return {
      outcome: 'renewal_offer',
      visibilityDelta: visDelta,
      nextVisibility,
      visibilityTrend,
      shortTag: 'renovação merecida',
      reason: `A diretoria da ${school.shortName} aprovou o trabalho (${res.rank}º lugar · ${perf.quesitoSummary}) e quer renovar o vínculo.`,
    };
  }

  // 3) CASO B — RESULTADOS RUINS (risco elevado de desligamento + perda de visibilidade!)
  let poorDismissChance = 0.28;
  if (res.status === 'relegated') {
    poorDismissChance = isDemanding ? 0.88 : 0.76;
  } else if (res.rank >= Math.ceil(totalSchools * 0.75)) {
    poorDismissChance = isDemanding ? 0.66 : 0.52;
  } else if (res.rank > Math.ceil(totalSchools * 0.55)) {
    poorDismissChance = isGiant ? 0.52 : 0.34;
  }

  if (!perf.decentQuesitos) poorDismissChance += 0.14;
  if (missedEnredoObligation) poorDismissChance += 0.15;
  if (communityApproval < 50) poorDismissChance += 0.12;
  if (contractYearsRemaining <= 0) poorDismissChance += 0.2;
  if (hasAffinity) poorDismissChance *= 0.65;
  poorDismissChance = Math.max(0.16, Math.min(0.95, poorDismissChance));

  if (Math.random() < poorDismissChance) {
    // Demissão por desempenho ruim derruba ainda mais a visibilidade diante de escolas exigentes
    visDelta -= 6;
    nextVisibility = Math.max(15, Math.min(100, Math.round(currentVisibility + visDelta)));
    visibilityTrend = 'em_baixa';

    const cause =
      res.status === 'relegated'
        ? `o rebaixamento no ${division.shortName}`
        : !perf.decentQuesitos
          ? `o ${res.rank}º lugar e as notas baixas em Enredo/Alegorias/Fantasias (${perf.quesitoSummary})`
          : `o ${res.rank}º lugar abaixo das metas da presidência (${perf.quesitoSummary})`;

    return {
      outcome: 'dismissed_poor_performance',
      visibilityDelta: visDelta,
      nextVisibility,
      visibilityTrend,
      shortTag: 'desempenho insuficiente',
      reason: `Desligamento oficial: a diretoria da ${school.shortName} demitiu o(a) carnavalesco(a) após ${cause}. A queda na visibilidade (${nextVisibility}/100) fechou portas em agremiações mais exigentes.`,
    };
  }

  return {
    outcome: 'keep_under_watch',
    visibilityDelta: visDelta,
    nextVisibility,
    visibilityTrend,
    shortTag: 'sob observação',
    reason: `Voto de confiança sob pressão: apesar do ${res.rank}º lugar (${perf.quesitoSummary}), a presidência da ${school.shortName} manteve o contrato vigente sem propor renovação antecipada.`,
  };
}

/**
 * Jogador responde à proposta de renovação pós-apuração no Modo Carnavalesco.
 */
export function respondToCarnavalescoRenewalOffer(
  state: GameState,
  accept: boolean
): { nextState: GameState; ok: boolean; message: string } {
  const career = state.carnavalescoCareer;
  const offer = career?.pendingRenewalOffer;
  if (!career || !offer || offer.status !== 'pending') {
    return { nextState: state, ok: false, message: 'Não há proposta de renovação pendente.' };
  }
  const school = state.schools[offer.schoolId];
  if (!school) {
    return { nextState: state, ok: false, message: 'Agremiação da proposta não encontrada.' };
  }

  const nextPros = { ...state.professionals };
  const playerPro = nextPros[career.proId];

  if (accept) {
    const nextEndYear = state.year + offer.contractYears;
    if (playerPro) {
      nextPros[career.proId] = {
        ...playerPro,
        schoolId: school.id,
        salary: offer.proposedSalary,
        contractYears: offer.contractYears,
        renewedInYear: state.year,
        lastDecisionSummary: `Renovou com a ${school.shortName} por ${offer.contractYears} ${offer.contractYears === 1 ? 'ano' : 'anos'} (${offer.quesitoSummary}).`,
      };
    }
    const changeEntry: SchoolChangeEvent = {
      id: `chg_player_carn_ren_${state.year}_${school.id}_${Date.now()}`,
      year: state.year,
      city: school.city,
      divisionId: school.divisionId,
      schoolId: school.id,
      schoolName: school.shortName,
      type: 'staff',
      role: 'carnavalesco',
      reason: 'renewal',
      previousName: career.name,
      newName: career.name,
      summary: `Carnavalesco(a): ${career.name} renovou contrato por ${offer.contractYears} ${offer.contractYears === 1 ? 'ano' : 'anos'} após ${offer.overallRank}º lugar (${offer.quesitoSummary}).`,
    };
    const newsItem: MarketNewsItem = {
      id: `news_player_ren_acc_${state.year}_${school.id}_${Date.now()}`,
      year: state.year,
      city: school.city,
      type: 'signing',
      headline: `${career.name} aceita renovação e segue no barracão da ${school.shortName}`,
      detail: `Novo vínculo de ${offer.contractYears} ${offer.contractYears === 1 ? 'ano' : 'anos'} (${offer.quesitoSummary}).`,
    };
    const msg = `Renovação assinada com a ${school.shortName} por ${offer.contractYears} ${offer.contractYears === 1 ? 'ano' : 'anos'}!`;
    return {
      ok: true,
      message: msg,
      nextState: syncPlayerCarnavalescoOwnership({
        ...state,
        professionals: nextPros,
        carnavalescoCareer: {
          ...career,
          salary: offer.proposedSalary,
          contractEndYear: nextEndYear,
          isDismissed: false,
          isFreeAgent: false,
          dismissedReason: undefined,
          dismissedType: null,
          communityApproval: Math.min(100, (career.communityApproval ?? 72) + 6),
          pendingRenewalOffer: { ...offer, status: 'accepted' },
          renewalOutcomeNote: `Contrato renovado com a ${school.shortName} até ${nextEndYear} (${offer.quesitoSummary}).`,
        },
        changeLog: [changeEntry, ...(state.changeLog ?? [])].slice(0, 500),
        news: [newsItem, ...state.news].slice(0, 60),
      }),
    };
  }

  // Recusou renovação para ouvir o mercado -> fica livre e amplia leque de ofertas
  if (playerPro) {
    nextPros[career.proId] = {
      ...playerPro,
      schoolId: null,
      contractYears: 0,
      lastDecisionSummary: `Recusou renovação da ${school.shortName} para avaliar propostas de outras agremiações.`,
    };
  }
  const changeEntry: SchoolChangeEvent = {
    id: `chg_player_carn_dec_${state.year}_${school.id}_${Date.now()}`,
    year: state.year,
    city: school.city,
    divisionId: school.divisionId,
    schoolId: school.id,
    schoolName: school.shortName,
    type: 'staff',
    role: 'carnavalesco',
    reason: 'release',
    previousName: career.name,
    summary: `Carnavalesco(a): ${career.name} recusou renovação e deixou a ${school.shortName} para ouvir o mercado.`,
  };
  const newsItem: MarketNewsItem = {
    id: `news_player_ren_dec_${state.year}_${school.id}_${Date.now()}`,
    year: state.year,
    city: school.city,
    type: 'release',
    headline: `${career.name} recusa renovação na ${school.shortName} e fica aberto(a) ao mercado`,
    detail: `Após ${offer.overallRank}º lugar (${offer.quesitoSummary}), carnavalesco(a) decidiu ouvir propostas de outras escolas.`,
  };

  const declinedCareerBase: CarnavalescoCareer = {
    ...career,
    contractEndYear: state.year,
    isFreeAgent: true,
    pendingRenewalOffer: { ...offer, status: 'declined' },
    renewalOutcomeNote: `Você recusou a proposta de renovação da ${school.shortName} e está livre no mercado — assine com uma das escolas interessadas abaixo antes da próxima temporada.`,
  };
  const refreshedScan = generateCarnavalescoExternalOffers(
    { ...state, professionals: nextPros, carnavalescoCareer: declinedCareerBase },
    declinedCareerBase,
    school.id
  );

  const msg = `Você recusou a renovação da ${school.shortName}. Escolha uma das propostas no painel!`;
  return {
    ok: true,
    message: msg,
    nextState: {
      ...state,
      professionals: nextPros,
      carnavalescoCareer: {
        ...declinedCareerBase,
        externalOffers: refreshedScan.offers,
        marketVisibilityNote: refreshedScan.visibilityNote,
      },
      changeLog: [changeEntry, ...(state.changeLog ?? [])].slice(0, 500),
      news: [newsItem, ...state.news].slice(0, 60),
    },
  };
}

/**
 * Pós-apuração para carnavalescos controlados pela IA:
 * aplica EXATAMENTE o mesmo motor vivo e competitivo do jogador (`evaluatePresidencyCarnavalescoVerdict`):
 * renovações, demissões contextuais surpreendentes mesmo após bons resultados, desligamentos por desempenho
 * e atualização de `marketVisibility` + `visibilityTrend`!
 */
export function processPostApuracaoAiCarnavalescoRenewals(state: GameState): GameState {
  const nextPros: Record<string, Professional> = { ...state.professionals };
  const addedChanges: SchoolChangeEvent[] = [];
  const addedNews: MarketNewsItem[] = [];
  const playerPresSchoolId =
    !state.directorMode && (state.playerRole ?? 'president') === 'president'
      ? state.playerSchoolId
      : null;

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const div = state.divisions[divId];
    const results = state.currentResults[divId] ?? [];
    if (!div || results.length === 0) continue;

    for (const res of results) {
      const school = state.schools[res.schoolId];
      if (!school) continue;
      if (school.id === playerPresSchoolId) continue;

      const carn = Object.values(nextPros).find(
        (p) => p.schoolId === school.id && p.role === 'carnavalesco'
      );
      if (!carn || carn.id === PLAYER_CARNAVALESCO_ID) continue;
      if (carn.renewedInYear === state.year) continue;

      const perf = evaluateCarnavalescoSeasonPerformance(res, results.length, div);
      const hasAffinity = carn.affinitySchoolIds.includes(school.id);
      const maxSalaryCap = Math.max(div.baseBudget * 0.17, school.annualRevenue * 0.19);
      const currentVis =
        carn.marketVisibility ?? Math.max(35, Math.min(92, Math.round((carn.reputation ?? carn.overall) * 0.94)));
      const simCommunityApproval = Math.max(
        35,
        Math.min(95, school.community * 0.6 + (hasAffinity ? 25 : 10) + (perf.strongOverall ? 10 : -8))
      );

      const verdict = evaluatePresidencyCarnavalescoVerdict({
        school,
        division: div,
        res,
        totalSchools: results.length,
        perf,
        currentVisibility: currentVis,
        currentOverall: carn.overall,
        currentSalary: carn.salary,
        contractYearsRemaining: Math.max(0, carn.contractYears - 1),
        hasAffinity,
        communityApproval: simCommunityApproval,
        missedEnredoObligation: false,
        isPlayer: false,
      });

      const repDelta =
        verdict.visibilityDelta >= 10
          ? 4
          : verdict.visibilityDelta >= 4
            ? 2
            : verdict.visibilityDelta <= -12
              ? -5
              : verdict.visibilityDelta <= -5
                ? -2
                : 0;
      const nextRep = Math.max(25, Math.min(100, (carn.reputation ?? carn.overall) + repDelta));

      const contractAtEnd = carn.contractYears <= 1;
      const schoolRelevance = computeCareerSchoolRelevance(school, div);

      if (verdict.outcome === 'renewal_offer') {
        // REGRA CONTRATUAL: a escola SÓ solicita renovação quando o contrato chegar ao fim!
        if (!contractAtEnd) {
          const remainingAfterSeason = Math.max(1, carn.contractYears - 1);
          const nextAffinity =
            perf.basis === 'both' && !hasAffinity && Math.random() < 0.25
              ? [...carn.affinitySchoolIds, school.id]
              : carn.affinitySchoolIds;
          const externalBuzz =
            verdict.nextVisibility >= 76 && schoolRelevance < 80
              ? Math.min(3, (carn.competingInterestCount ?? 0) + (perf.gabaritouCount >= 1 ? 2 : 1))
              : carn.competingInterestCount ?? 0;

          nextPros[carn.id] = {
            ...carn,
            reputation: nextRep,
            marketVisibility: verdict.nextVisibility,
            visibilityTrend: verdict.visibilityTrend,
            affinitySchoolIds: nextAffinity,
            competingInterestCount: externalBuzz,
            lastQuesitoNote: perf.quesitoSummary,
            lastResultLabel: `${res.rank}º · ${div.shortName} (${state.year})`,
            lastDecisionSummary: `Aprovado(a) após ${res.rank}º lugar (${perf.quesitoSummary}); segue cumprindo contrato vigente (${remainingAfterSeason} ${remainingAfterSeason === 1 ? 'temporada restante' : 'temporadas restantes'}) — renovação apenas ao término do vínculo.`,
          };
          continue;
        }

        const raisePct =
          res.rank === 1
            ? 0.16
            : perf.basis === 'both'
              ? 0.12
              : perf.basis === 'quesito_grades'
                ? 0.09
                : 0.07;
        const proposedSalary = Math.min(
          Math.round(maxSalaryCap / 1000) * 1000,
          Math.max(carn.salary, Math.round((carn.salary * (1 + raisePct)) / 1000) * 1000)
        );
        const termYears =
          res.rank === 1 || perf.quesitoAvgTenths >= 99.5
            ? 3
            : perf.basis === 'both'
              ? 2
              : 1 + (Math.random() < 0.55 ? 1 : 0);

        // Decisão inteligente e viva ao fim do contrato: carnavalesco em alta pesa a RELEVÂNCIA da escola!
        // Escolas gigantes/altamente relevantes seguram seus carnavalescos com facilidade;
        // escolas menos relevantes sofrem mais risco de o destaque recusar renovação para ouvir propostas maiores.
        const relevanceHoldFactor =
          schoolRelevance >= 84 ? 0.08 : schoolRelevance >= 72 ? 0.22 : schoolRelevance >= 58 ? 0.42 : 0.58;
        const wantsBiggerStage =
          verdict.nextVisibility >= 72 &&
          (perf.strongQuesitos || res.rank <= 3) &&
          schoolRelevance < 84 &&
          !hasAffinity &&
          Math.random() < relevanceHoldFactor;

        if (!wantsBiggerStage && proposedSalary <= maxSalaryCap * 1.05) {
          const basisLabel =
            perf.basis === 'both'
              ? `pelo ${res.rank}º lugar e brilho nos quesitos (${perf.quesitoSummary})`
              : perf.basis === 'overall_result'
                ? `pelo bom resultado geral (${res.rank}º lugar)`
                : `pelas ótimas notas em seus quesitos (${perf.quesitoSummary})`;

          const nextAffinity =
            perf.basis === 'both' && !hasAffinity && Math.random() < 0.35
              ? [...carn.affinitySchoolIds, school.id]
              : carn.affinitySchoolIds;

          nextPros[carn.id] = {
            ...carn,
            reputation: nextRep,
            marketVisibility: verdict.nextVisibility,
            visibilityTrend: verdict.visibilityTrend,
            lastDismissalType: null,
            salary: proposedSalary,
            contractYears: termYears,
            renewedInYear: state.year,
            affinitySchoolIds: nextAffinity,
            lastQuesitoNote: perf.quesitoSummary,
            lastResultLabel: `${res.rank}º · ${div.shortName} (${state.year})`,
            lastDecisionSummary: `Fim de contrato: renovou por ${termYears}a ${basisLabel}.`,
          };

          addedChanges.push({
            id: `chg_ai_carn_ren_${state.year}_${school.id}_${carn.id}`,
            year: state.year,
            city: school.city,
            divisionId: school.divisionId,
            schoolId: school.id,
            schoolName: school.shortName,
            type: 'staff',
            role: 'carnavalesco',
            reason: 'renewal',
            previousName: carn.name,
            newName: carn.name,
            summary: `Carnavalesco(a): ${carn.name} renovou ao término do contrato (${termYears}a) ${basisLabel}.`,
          });

          if (div.tier <= 2 && (res.rank <= 3 || perf.basis === 'quesito_grades')) {
            addedNews.push({
              id: `news_ai_carn_ren_${state.year}_${school.id}_${carn.id}`,
              year: state.year,
              city: school.city,
              type: 'signing',
              headline: `Fim de contrato: ${school.shortName} renova com ${carn.name}`,
              detail: `Ao término do vínculo, renovou por ${termYears} ${termYears === 1 ? 'ano' : 'anos'} ${basisLabel}.`,
            });
          }
        } else {
          nextPros[carn.id] = {
            ...carn,
            reputation: nextRep,
            marketVisibility: verdict.nextVisibility,
            visibilityTrend: verdict.visibilityTrend,
            schoolId: null,
            contractYears: 0,
            lastQuesitoNote: perf.quesitoSummary,
            lastResultLabel: `${res.rank}º · ${div.shortName} (${state.year})`,
            lastDecisionSummary: `Encerrou contrato com a ${school.shortName} em alta no mercado (${verdict.nextVisibility}/100) para ouvir propostas de escolas mais relevantes.`,
          };
          addedChanges.push({
            id: `chg_ai_carn_exp_${state.year}_${school.id}_${carn.id}`,
            year: state.year,
            city: school.city,
            divisionId: school.divisionId,
            schoolId: school.id,
            schoolName: school.shortName,
            type: 'staff',
            role: 'carnavalesco',
            reason: 'release',
            previousName: carn.name,
            summary: `Carnavalesco(a): fim de contrato — ${carn.name} recusou renovação na ${school.shortName} para ouvir escolas de maior relevância.`,
          });
          if (div.tier <= 2 || verdict.nextVisibility >= 76) {
            addedNews.push({
              id: `news_ai_carn_test_${state.year}_${school.id}_${carn.id}`,
              year: state.year,
              city: school.city,
              type: 'release',
              headline: `Fim de contrato: ${carn.name} deixa a ${school.shortName} valorizado(a) no mercado`,
              detail: `Com visibilidade ${verdict.nextVisibility}/100 após ${perf.quesitoSummary}, o(a) carnavalesco(a) recusou renovação visando escolas mais relevantes.`,
            });
          }
        }
      } else if (
        verdict.outcome === 'dismissed_contextual' ||
        verdict.outcome === 'dismissed_poor_performance'
      ) {
        const isContextual = verdict.outcome === 'dismissed_contextual';
        nextPros[carn.id] = {
          ...carn,
          reputation: nextRep,
          marketVisibility: verdict.nextVisibility,
          visibilityTrend: verdict.visibilityTrend,
          lastDismissalType: isContextual ? 'contextual' : 'poor_performance',
          schoolId: null,
          contractYears: 0,
          lastQuesitoNote: perf.quesitoSummary,
          lastResultLabel: `${res.rank}º · ${div.shortName} (${state.year})`,
          lastDecisionSummary: verdict.reason,
        };
        addedChanges.push({
          id: `chg_ai_carn_dis_${state.year}_${school.id}_${carn.id}`,
          year: state.year,
          city: school.city,
          divisionId: school.divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          type: 'staff',
          role: 'carnavalesco',
          reason: 'dismissal',
          previousName: carn.name,
          summary: isContextual
            ? `Carnavalesco(a): demissão surpreendente pós-apuração de ${carn.name} mesmo após ${res.rank}º lugar (${verdict.shortTag}).`
            : `Carnavalesco(a): ${carn.name} dispensado(a) pós-apuração após ${res.rank}º lugar (${perf.quesitoSummary}).`,
        });
        if (div.tier <= 2 || carn.overall >= 82 || isContextual) {
          addedNews.push({
            id: `news_ai_carn_dis_${state.year}_${school.id}_${carn.id}`,
            year: state.year,
            city: school.city,
            type: 'release',
            headline: isContextual
              ? `Surpresa pós-apuração: ${school.shortName} demite ${carn.name} mesmo após ${res.rank}º lugar`
              : `${school.shortName} desliga ${carn.name} após apuração de ${state.year}`,
            detail: verdict.reason,
          });
        }
      } else {
        // keep_under_watch
        if (contractAtEnd) {
          // Contrato chegou ao fim sob observação: diretoria pode oferecer 1 ano curto ou encerrar ciclo amigavelmente
          const shortExtendChance = hasAffinity ? 0.62 : perf.decentQuesitos ? 0.44 : 0.22;
          if (Math.random() < shortExtendChance && carn.salary <= maxSalaryCap) {
            nextPros[carn.id] = {
              ...carn,
              reputation: nextRep,
              marketVisibility: verdict.nextVisibility,
              visibilityTrend: verdict.visibilityTrend,
              contractYears: 1,
              renewedInYear: state.year,
              lastQuesitoNote: perf.quesitoSummary,
              lastResultLabel: `${res.rank}º · ${div.shortName} (${state.year})`,
              lastDecisionSummary: `Fim de contrato: renovação curta de 1 ano sob observação (${res.rank}º lugar · ${perf.quesitoSummary}).`,
            };
            addedChanges.push({
              id: `chg_ai_carn_short_${state.year}_${school.id}_${carn.id}`,
              year: state.year,
              city: school.city,
              divisionId: school.divisionId,
              schoolId: school.id,
              schoolName: school.shortName,
              type: 'staff',
              role: 'carnavalesco',
              reason: 'renewal',
              previousName: carn.name,
              newName: carn.name,
              summary: `Carnavalesco(a): ${carn.name} renovou por 1 ano sob observação ao fim do contrato (${res.rank}º lugar).`,
            });
          } else {
            nextPros[carn.id] = {
              ...carn,
              reputation: nextRep,
              marketVisibility: verdict.nextVisibility,
              visibilityTrend: verdict.visibilityTrend,
              schoolId: null,
              contractYears: 0,
              lastQuesitoNote: perf.quesitoSummary,
              lastResultLabel: `${res.rank}º · ${div.shortName} (${state.year})`,
              lastDecisionSummary: `Fim de contrato sem renovação após ${res.rank}º lugar (${perf.quesitoSummary}).`,
            };
            addedChanges.push({
              id: `chg_ai_carn_end_${state.year}_${school.id}_${carn.id}`,
              year: state.year,
              city: school.city,
              divisionId: school.divisionId,
              schoolId: school.id,
              schoolName: school.shortName,
              type: 'staff',
              role: 'carnavalesco',
              reason: 'release',
              previousName: carn.name,
              summary: `Carnavalesco(a): encerrado o contrato de ${carn.name} sem renovação (${res.rank}º lugar).`,
            });
          }
        } else {
          nextPros[carn.id] = {
            ...carn,
            reputation: nextRep,
            marketVisibility: verdict.nextVisibility,
            visibilityTrend: verdict.visibilityTrend,
            lastQuesitoNote: perf.quesitoSummary,
            lastResultLabel: `${res.rank}º · ${div.shortName} (${state.year})`,
            lastDecisionSummary: `${verdict.reason} Contrato segue vigente até o término do vínculo.`,
          };
        }
      }
    }
  }

  if (addedChanges.length === 0 && addedNews.length === 0) {
    return { ...state, professionals: nextPros };
  }

  return {
    ...state,
    professionals: nextPros,
    changeLog: [...addedChanges, ...(state.changeLog ?? [])].slice(0, 500),
    news: [...addedNews.slice(0, 10), ...state.news].slice(0, 60),
  };
}

/**
 * Executa a votação da **Eleição Presidencial Interna** da escola.
 * Se `runForReelection === false`, o presidente encerra o mandato dignamente e pode trocar de escola.
 */
export function resolveSchoolElection(
  state: GameState,
  runForReelection: boolean
): { nextState: GameState; event: PresidencyEvent | null } {
  const prev = state.presidency;
  if (!prev || !state.playerSchoolId) return { nextState: state, event: null };
  const school = state.schools[state.playerSchoolId];
  if (!school) return { nextState: state, event: null };
  const div = state.divisions[school.divisionId];
  const divCount = Math.max(
    4,
    Object.values(state.schools).filter((s) => s.divisionId === school.divisionId).length
  );

  // Clone mutável da escola para resolver permanência de eventual ex-presidente anterior no Conselho
  const workingSchool: School = structuredClone(school);
  if (!workingSchool.internalBoard) {
    workingSchool.internalBoard = buildInitialSchoolBoard(workingSchool, div, state.year);
  }
  const extraNews: MarketNewsItem[] = [];
  const existingAiSeat = workingSchool.internalBoard.deliberativeCouncil.formerPresidentSeat;
  if (existingAiSeat && !existingAiSeat.isPlayer) {
    const permRes = resolveAiFormerPresidentCouncilPermanence(workingSchool, div, state.year, divCount);
    if (permRes.news) extraNews.push(permRes.news);
  }

  // Saída voluntária sem concorrer: NÃO concede assento automático temporário no Conselho
  if (!runForReelection) {
    const event: PresidencyEvent = {
      year: state.year,
      type: 'term_ended',
      votesFor: 0,
      votesAgainst: 0,
      summary: `Você encerrou seu mandato (${prev.termStartYear}–${prev.termEndYear}) na ${school.shortName} sem disputar reeleição e está livre para assumir outra agremiação.`,
    };
    return {
      nextState: {
        ...state,
        schools: {
          ...state.schools,
          [school.id]: workingSchool,
        },
        presidency: {
          ...prev,
          electionPending: false,
          impeachmentPending: false,
          councilOppositionMode: false,
          councilElectionPending: false,
          canChangeSchool: true,
          lastEvent: event,
        },
        news: [
          {
            id: `news_term_end_${state.year}_${school.id}_${Date.now()}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: `Fim de mandato: presidente deixa a ${school.shortName}`,
            detail: `Após ciclo de ${prev.termStartYear} a ${prev.termEndYear}, a escola elegerá nova diretoria.`,
          },
          ...extraNews,
          ...state.news,
        ].slice(0, 60),
      },
      event,
    };
  }

  // Simula 100 votos do colégio eleitoral da quadra (sócios + velha guarda + conselho)
  // Considera desgaste reativo de eventual ex-presidente oposicionista que atuou durante o mandato
  const boardFx = computeSchoolBoardEffects(school);
  const totalVoters = 100;
  const baseShare = prev.approval / 100 - boardFx.reelectionOppositionDrag * 0.72;
  const swing = (Math.random() - 0.5) * 0.22;
  const votesFor = Math.max(5, Math.min(95, Math.round((baseShare + swing) * totalVoters)));
  const votesAgainst = totalVoters - votesFor;
  const won = votesFor > votesAgainst;

  const formerName = workingSchool.presidentName?.trim() || 'Você';
  const nextTermStart = state.year + 1;
  const nextTermEnd = state.year + TERM_LENGTH_YEARS;

  if (won) {
    workingSchool.presidentHistory = recordSchoolPresidentReelection(workingSchool, nextTermStart, true);
    workingSchool.presidentTermStartYear = nextTermStart;
    workingSchool.presidentTermEndYear = nextTermEnd;
    const event: PresidencyEvent = {
      year: state.year,
      type: 'election_won',
      votesFor,
      votesAgainst,
      summary: `Reeleito na ${school.shortName} por ${votesFor}×${votesAgainst}! Novo mandato garantido até ${nextTermEnd}.`,
    };
    const nextPresidency: PresidencyState = {
      ...prev,
      termStartYear: nextTermStart,
      termEndYear: nextTermEnd,
      reElections: prev.reElections + 1,
      approval: Math.min(92, Math.max(62, prev.approval + 8)),
      electionPending: false,
      impeachmentPending: false,
      impeachmentReason: undefined,
      councilOppositionMode: false,
      councilElectionPending: false,
      councilPresidentialElectionPending: false,
      canChangeSchool: false,
      lastEvent: event,
    };

    return {
      nextState: {
        ...state,
        schools: {
          ...state.schools,
          [school.id]: workingSchool,
        },
        presidency: nextPresidency,
        news: [
          {
            id: `news_schoolelec_${state.year}_${school.id}_${Date.now()}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: `Eleição na ${school.shortName}: presidente é reeleito (${votesFor}×${votesAgainst})`,
            detail: event.summary,
          },
          ...extraNews,
          ...state.news,
        ].slice(0, 60),
      },
      event,
    };
  }

  // DERROTA ELEITORAL DO JOGADOR:
  // 1) Novo presidente IA vence as urnas e assume o comando executivo da escola (próximo mandato).
  // 2) O antigo mandatário (jogador) NÃO deixa a escola imediatamente: ganha assento automático e temporário
  //    no Conselho Deliberativo (com direito a voz e voto), válido estritamente até a próxima eleição (nextTermEnd),
  //    podendo atuar como fiscal/oposição institucional ou sair para outra escola quando quiser!
  const newAiPresidentName = pickOpponentPresidentName(school.id, nextTermStart, formerName);
  workingSchool.presidentHistory = recordSchoolPresidentChange(
    workingSchool,
    newAiPresidentName,
    nextTermStart,
    'election_lost',
    false
  );
  workingSchool.presidentName = newAiPresidentName;
  workingSchool.presidentTermStartYear = nextTermStart;
  workingSchool.presidentTermEndYear = nextTermEnd;

  // Nova gestão eleita começa com base renovada antes do contrapeso do ex-presidente no Conselho
  const freshSupport = 68;
  workingSchool.internalBoard.deliberativeCouncil.governmentSupportPct = freshSupport;
  workingSchool.internalBoard.deliberativeCouncil.stance = deriveCouncilStance(freshSupport);
  workingSchool.internalBoard.lastReorgYear = nextTermStart;

  const installed = installFormerPresidentCouncilSeat(workingSchool, div, {
    formerPresidentName: formerName,
    isPlayer: true,
    previousTermStartYear: prev.termStartYear,
    previousTermEndYear: prev.termEndYear,
    electionLostYear: state.year,
    expiresAtElectionYear: nextTermEnd,
    voteSharePct: votesFor,
  });
  if (installed.news) extraNews.push(installed.news);

  const event: PresidencyEvent = {
    year: state.year,
    type: 'election_lost',
    votesFor,
    votesAgainst,
    summary: `Chapa de ${newAiPresidentName} vence na ${school.shortName} (${votesAgainst}×${votesFor}). Você ganhou assento automático temporário no Conselho Deliberativo (voz e voto) até a eleição de ${nextTermEnd} para atuar como fiscal, enviar sugestões e poder concorrer de volta à Presidência — ou assumir outra escola quando quiser.`,
  };

  const nextPresidency: PresidencyState = {
    ...prev,
    termStartYear: nextTermStart,
    termEndYear: nextTermEnd,
    electionPending: false,
    impeachmentPending: false,
    impeachmentReason: undefined,
    canChangeSchool: true,
    councilOppositionMode: true,
    councilSeatStatus: 'temporary_automatic',
    councilSeatExpiresYear: nextTermEnd,
    councilElectionPending: false,
    councilPresidentialElectionPending: false,
    formerPresidentName: formerName,
    lastEvent: event,
  };

  const nextCooldowns = recordElectionLossCooldown(state.electionCooldowns, {
    schoolId: school.id,
    schoolName: school.shortName,
    personName: formerName,
    isPlayer: true,
    lostYear: state.year,
    reason: 'reelection_lost',
  });

  const historyEntry: CharacterCareerEntry = {
    id: `ch_elec_lost_seat_${state.year}_${school.id}_${Date.now()}`,
    personName: formerName,
    isPlayer: true,
    year: state.year,
    role: 'president',
    schoolId: school.id,
    schoolName: school.shortName,
    divisionName: div?.shortName ?? school.divisionId,
    city: school.city,
    eventType: 'term_ended',
    summary: `Derrotado nas urnas por ${newAiPresidentName} (${votesAgainst}×${votesFor}), assumiu assento automático temporário no Conselho Deliberativo (voz e voto até ${nextTermEnd}).`,
  };

  return {
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [school.id]: workingSchool,
      },
      presidency: nextPresidency,
      electionCooldowns: nextCooldowns,
      characterHistory: [historyEntry, ...(state.characterHistory ?? [])].slice(0, 120),
      news: [
        {
          id: `news_schoolelec_${state.year}_${school.id}_${Date.now()}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: `Reviravolta na ${school.shortName}: ${newAiPresidentName} vence eleição (${votesAgainst}×${votesFor})`,
          detail: event.summary,
        },
        ...extraNews,
        ...state.news,
      ].slice(0, 60),
    },
    event,
  };
}

export type CouncilElectionDecision = 'run_president' | 'run_council' | 'leave';

/**
 * Calcula a probabilidade estimada (12..88%) de o jogador, atuando como conselheiro deliberativo,
 * vencer a votação presidencial contra o Presidente IA incumbente e retornar ao comando da escola.
 */
export function computePlayerPresidentialComebackOdds(
  state: GameState,
  school: School
): number {
  const board = school.internalBoard;
  const co = board?.deliberativeCouncil;
  const seat = co?.formerPresidentSeat;
  const divCount = Math.max(
    4,
    Object.values(state.schools).filter((s) => s.divisionId === school.divisionId).length
  );
  const supportPct = co?.governmentSupportPct ?? 60;
  const influence = seat?.oppositionInfluence ?? 54;
  const audits = seat?.auditsTriggered ?? 0;
  const acceptedSug = (seat?.suggestionsSent ?? []).filter((s) => s.accepted).length;

  // Base equilibrada: quanto menor o apoio ao Presidente IA e maior a articulação do conselheiro, maiores as chances!
  let odds = 42 + (influence - 52) * 0.45 + (58 - supportPct) * 0.55 + Math.min(8, audits * 3) + Math.min(6, acceptedSug * 2);

  // Desempenho recente do Presidente IA incumbente na avenida e no caixa
  if (school.lastSeasonMovement === 'relegated') odds += 18;
  else if (school.lastRank === 1) odds -= 18;
  else if (school.lastSeasonMovement === 'promoted') odds -= 12;
  else if (school.lastRank <= Math.max(2, Math.ceil(divCount * 0.3))) odds -= 7;
  else if (school.lastRank >= Math.max(3, Math.ceil(divCount * 0.72))) odds += 9;

  if (school.financialCrisis && !school.financialCrisis.settled) odds += 12;
  else if (school.budget < 0) odds += 6;
  if (seat?.impeachmentMotionYear === state.year) odds += 10;

  return Math.max(12, Math.min(88, Math.round(odds)));
}

/**
 * Resolve a eleição da escola quando o jogador ocupa assento de Conselheiro Deliberativo:
 * - `'run_president'`: Lança chapa presidencial contra o Presidente IA para voltar ao comando executivo!
 * - `'run_council'` (ou `true`): Concorre à vaga efetiva no Conselho Deliberativo por um novo ciclo.
 * - `'leave'` (ou `false`): Não se candidata, encerra o ciclo no Conselho e fica livre para outra escola.
 */
export function resolvePlayerCouncilElection(
  state: GameState,
  decisionInput: CouncilElectionDecision | boolean
): { nextState: GameState; event: PresidencyEvent | null } {
  const decision: CouncilElectionDecision =
    typeof decisionInput === 'boolean'
      ? decisionInput
        ? 'run_council'
        : 'leave'
      : decisionInput;

  const prev = state.presidency;
  if (!prev || !state.playerSchoolId || !prev.councilOppositionMode) {
    return { nextState: state, event: null };
  }
  const school = state.schools[state.playerSchoolId];
  if (!school) return { nextState: state, event: null };
  const div = state.divisions[school.divisionId];
  const divCount = Math.max(
    4,
    Object.values(state.schools).filter((s) => s.divisionId === school.divisionId).length
  );

  const workingSchool: School = structuredClone(school);
  if (!workingSchool.internalBoard) {
    workingSchool.internalBoard = buildInitialSchoolBoard(workingSchool, div, state.year);
  }
  const board = workingSchool.internalBoard;
  const co = board.deliberativeCouncil;
  const seat = co.formerPresidentSeat;
  const personName = seat?.personName || prev.formerPresidentName || 'Ex-Presidente';
  const sittingAiPresident = workingSchool.presidentName || 'Diretoria Atual';
  const nextTermStart = state.year + 1;
  const nextTermEnd = state.year + TERM_LENGTH_YEARS;

  // === OPÇÃO 1: CONCORRER DE VOLTA À PRESIDÊNCIA DA ESCOLA ===
  if (decision === 'run_president') {
    const oddsPct = computePlayerPresidentialComebackOdds(state, workingSchool);
    const totalVoters = 100;
    const swing = (Math.random() - 0.5) * 24;
    const votesFor = Math.max(8, Math.min(93, Math.round(oddsPct + swing)));
    const votesAgainst = totalVoters - votesFor;
    const won = votesFor > votesAgainst;

    if (won) {
      const prevAiTermStart = workingSchool.presidentTermStartYear ?? state.year - 2;
      const prevAiTermEnd = workingSchool.presidentTermEndYear ?? state.year;

      workingSchool.presidentHistory = recordSchoolPresidentChange(
        workingSchool,
        personName,
        nextTermStart,
        'election_lost',
        true
      );
      workingSchool.presidentName = personName;
      workingSchool.presidentTermStartYear = nextTermStart;
      workingSchool.presidentTermEndYear = nextTermEnd;

      // Nova base de apoio na volta ao poder e assento de oposição para o ex-presidente IA derrotado
      co.governmentSupportPct = 68;
      co.stance = deriveCouncilStance(68);
      board.lastReorgYear = nextTermStart;
      const installedDefeatedAi = installFormerPresidentCouncilSeat(workingSchool, div, {
        formerPresidentName: sittingAiPresident,
        isPlayer: false,
        previousTermStartYear: prevAiTermStart,
        previousTermEndYear: prevAiTermEnd,
        electionLostYear: state.year,
        expiresAtElectionYear: nextTermEnd,
        voteSharePct: votesAgainst,
      });

      const outcomeSummary = `Vitória histórica nas urnas da ${school.shortName}! Sua chapa derrotou ${sittingAiPresident} por ${votesFor}×${votesAgainst} e você retornou à Presidência para o mandato ${nextTermStart}–${nextTermEnd}!`;
      co.lastResolution = `${personName} venceu a eleição presidencial de ${state.year} (${votesFor}×${votesAgainst}) e reassumiu o comando executivo da escola.`;
      co.seatHistory = [
        {
          personName,
          isPlayer: true,
          electionYear: state.year,
          outcome: 'elected_to_council' as const,
          summary: outcomeSummary,
        },
        ...(co.seatHistory ?? []),
      ].slice(0, 8);
      board.chronicle = [`${state.year}: ${outcomeSummary}`, ...board.chronicle].slice(0, 10);
      board.governanceHealth = computeBoardGovernanceHealth(board);

      const event: PresidencyEvent = {
        year: state.year,
        type: 'president_returned',
        votesFor,
        votesAgainst,
        summary: outcomeSummary,
      };

      const historyEntry: CharacterCareerEntry = {
        id: `ch_pres_comeback_win_${state.year}_${school.id}_${Date.now()}`,
        personName,
        isPlayer: true,
        year: state.year,
        role: 'president',
        schoolId: school.id,
        schoolName: school.shortName,
        divisionName: div?.shortName ?? school.divisionId,
        city: school.city,
        eventType: 'reelected',
        summary: outcomeSummary,
      };

      // Remove eventual cooldown antigo desta escola já que o jogador voltou pelo voto democrático interno
      const cleanedCooldowns = (state.electionCooldowns ?? []).filter(
        (c) => !(c.isPlayer && c.schoolId === school.id)
      );

      return {
        nextState: {
          ...state,
          schools: {
            ...state.schools,
            [school.id]: workingSchool,
          },
          presidency: {
            ...prev,
            schoolId: school.id,
            termStartYear: nextTermStart,
            termEndYear: nextTermEnd,
            approval: 68,
            reElections: prev.reElections + 1,
            electionPending: false,
            impeachmentPending: false,
            impeachmentReason: undefined,
            canChangeSchool: false,
            councilOppositionMode: false,
            councilSeatStatus: undefined,
            councilSeatExpiresYear: undefined,
            councilElectionPending: false,
            councilPresidentialElectionPending: false,
            lastEvent: event,
          },
          electionCooldowns: cleanedCooldowns,
          characterHistory: [historyEntry, ...(state.characterHistory ?? [])].slice(0, 120),
          news: [
            {
              id: `news_pl_pres_comeback_win_${state.year}_${school.id}_${Date.now()}`,
              year: state.year,
              city: school.city,
              type: 'regulation' as const,
              headline: `Retorno triunfal na ${school.shortName}: ${personName} vence eleição presidencial (${votesFor}×${votesAgainst})!`,
              detail: outcomeSummary,
            },
            ...(installedDefeatedAi.news ? [installedDefeatedAi.news] : []),
            ...state.news,
          ].slice(0, 60),
        },
        event,
      };
    }

    // Derrota na tentativa de retorno à Presidência: Presidente IA se reelege e jogador encerra assento temporário
    workingSchool.presidentHistory = recordSchoolPresidentReelection(workingSchool, nextTermStart, false);
    workingSchool.presidentTermStartYear = nextTermStart;
    workingSchool.presidentTermEndYear = nextTermEnd;
    co.formerPresidentSeat = null;
    co.governmentSupportPct = Math.min(86, Math.max(60, co.governmentSupportPct + 10));
    co.stance = deriveCouncilStance(co.governmentSupportPct);

    const outcomeSummary = `Você disputou a eleição presidencial da ${school.shortName} contra ${sittingAiPresident}, mas foi superado nas urnas (${votesFor}×${votesAgainst}). ${sittingAiPresident} renovou mandato até ${nextTermEnd} e seu ciclo no Conselho foi encerrado.`;
    co.lastResolution = `${sittingAiPresident} venceu a disputa presidencial de ${state.year} (${votesAgainst}×${votesFor}) contra ${personName}.`;
    co.seatHistory = [
      {
        personName,
        isPlayer: true,
        electionYear: state.year,
        outcome: 'not_reelected' as const,
        summary: outcomeSummary,
      },
      ...(co.seatHistory ?? []),
    ].slice(0, 8);
    board.chronicle = [`${state.year}: ${outcomeSummary}`, ...board.chronicle].slice(0, 10);
    board.governanceHealth = computeBoardGovernanceHealth(board);

    const event: PresidencyEvent = {
      year: state.year,
      type: 'president_comeback_lost',
      votesFor,
      votesAgainst,
      summary: `${outcomeSummary} Escolha uma nova agremiação para prosseguir sua carreira.`,
    };
    const historyEntry: CharacterCareerEntry = {
      id: `ch_pres_comeback_loss_${state.year}_${school.id}_${Date.now()}`,
      personName,
      isPlayer: true,
      year: state.year,
      role: 'president',
      schoolId: school.id,
      schoolName: school.shortName,
      divisionName: div?.shortName ?? school.divisionId,
      city: school.city,
      eventType: 'term_ended',
      summary: outcomeSummary,
    };

    return {
      nextState: {
        ...state,
        schools: {
          ...state.schools,
          [school.id]: workingSchool,
        },
        presidency: {
          ...prev,
          councilOppositionMode: false,
          councilSeatStatus: 'expired',
          councilElectionPending: false,
          councilPresidentialElectionPending: false,
          canChangeSchool: true,
          lastEvent: event,
        },
        characterHistory: [historyEntry, ...(state.characterHistory ?? [])].slice(0, 120),
        news: [
          {
            id: `news_pl_pres_comeback_loss_${state.year}_${school.id}_${Date.now()}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: `Urnas na ${school.shortName}: ${sittingAiPresident} vence ${personName} (${votesAgainst}×${votesFor}) e se reelege`,
            detail: outcomeSummary,
          },
          ...state.news,
        ].slice(0, 60),
      },
      event,
    };
  }

  // === OPÇÃO 2: DEIXAR O CONSELHO / ENCERRAR CICLO ===
  if (decision === 'leave') {
    co.formerPresidentSeat = null;
    co.lastResolution = `${personName} não se candidatou na eleição de ${state.year} e encerrou seu ciclo no Conselho Deliberativo.`;
    const outcomeSummary = `Você decidiu não disputar a eleição da ${school.shortName} em ${state.year} e deixou o assento no Conselho Deliberativo.`;
    co.seatHistory = [
      {
        personName,
        isPlayer: true,
        electionYear: state.year,
        outcome: 'did_not_run' as const,
        summary: outcomeSummary,
      },
      ...(co.seatHistory ?? []),
    ].slice(0, 8);
    board.chronicle = [`${state.year}: ${outcomeSummary}`, ...board.chronicle].slice(0, 10);
    board.governanceHealth = computeBoardGovernanceHealth(board);

    const event: PresidencyEvent = {
      year: state.year,
      type: 'council_seat_forfeited',
      votesFor: 0,
      votesAgainst: 0,
      summary: `${outcomeSummary} Escolha uma nova agremiação para prosseguir sua carreira.`,
    };

    const historyEntry: CharacterCareerEntry = {
      id: `ch_council_forfeit_${state.year}_${school.id}_${Date.now()}`,
      personName,
      isPlayer: true,
      year: state.year,
      role: 'president',
      schoolId: school.id,
      schoolName: school.shortName,
      divisionName: div?.shortName ?? school.divisionId,
      city: school.city,
      eventType: 'term_ended',
      summary: outcomeSummary,
    };

    return {
      nextState: {
        ...state,
        schools: {
          ...state.schools,
          [school.id]: workingSchool,
        },
        presidency: {
          ...prev,
          councilOppositionMode: false,
          councilSeatStatus: 'expired',
          councilElectionPending: false,
          councilPresidentialElectionPending: false,
          canChangeSchool: true,
          lastEvent: event,
        },
        characterHistory: [historyEntry, ...(state.characterHistory ?? [])].slice(0, 120),
        news: [
          {
            id: `news_pl_council_forfeit_${state.year}_${school.id}_${Date.now()}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: `Fim de ciclo na ${school.shortName}: ${personName} deixa o Conselho Deliberativo`,
            detail: outcomeSummary,
          },
          ...state.news,
        ].slice(0, 60),
      },
      event,
    };
  }

  // === OPÇÃO 3: CONCORRER À VAGA EFETIVA NO CONSELHO DELIBERATIVO ===
  const oddsPct = seat
    ? computeFormerPresidentCouncilOdds(seat, workingSchool, divCount)
    : 50;
  const totalVoters = 100;
  const swing = (Math.random() - 0.5) * 24;
  const votesFor = Math.max(8, Math.min(94, Math.round(oddsPct + swing)));
  const votesAgainst = totalVoters - votesFor;
  const won = votesFor > votesAgainst;

  if (won) {
    const nextCouncilEnd = state.year + TERM_LENGTH_YEARS;
    const upgradedSeat = seat
      ? {
          ...seat,
          status: 'elected_councilor' as const,
          expiresAtElectionYear: nextCouncilEnd,
          councilElectionPending: false,
          actionsUsedThisYear: [],
          lastActionYear: undefined,
          oppositionInfluence: Math.min(95, seat.oppositionInfluence + 6),
          lastStatement: `Eleito(a) conselheiro(a) efetivo(a) em ${state.year} (${votesFor}×${votesAgainst}) para o ciclo até ${nextCouncilEnd}.`,
        }
      : null;
    co.formerPresidentSeat = upgradedSeat;
    co.electedFormerPresidents = [
      {
        personName,
        isPlayer: true,
        electedYear: state.year,
        termEndYear: nextCouncilEnd,
        influence: upgradedSeat?.oppositionInfluence ?? 70,
        lastNote: `Venceu as urnas do Conselho Deliberativo em ${state.year} (${votesFor}×${votesAgainst}).`,
      },
      ...(co.electedFormerPresidents ?? []).filter((e) => !e.isPlayer),
    ].slice(0, 3);
    const outcomeSummary = `Você foi eleito(a) ao Conselho Deliberativo da ${school.shortName} (${votesFor}×${votesAgainst}) e manteve sua cadeira com voz e voto até ${nextCouncilEnd}! Na próxima eleição poderá concorrer novamente à Presidência.`;
    co.lastResolution = `${personName} cumpriu a condição estatutária e conquistou mandato efetivo no Conselho (${state.year}–${nextCouncilEnd}).`;
    co.seatHistory = [
      {
        personName,
        isPlayer: true,
        electionYear: state.year,
        outcome: 'elected_to_council' as const,
        summary: outcomeSummary,
      },
      ...(co.seatHistory ?? []),
    ].slice(0, 8);
    board.chronicle = [`${state.year}: ${outcomeSummary}`, ...board.chronicle].slice(0, 10);
    board.governanceHealth = computeBoardGovernanceHealth(board);

    const event: PresidencyEvent = {
      year: state.year,
      type: 'council_seat_won',
      votesFor,
      votesAgainst,
      summary: outcomeSummary,
    };
    const historyEntry: CharacterCareerEntry = {
      id: `ch_council_won_${state.year}_${school.id}_${Date.now()}`,
      personName,
      isPlayer: true,
      year: state.year,
      role: 'president',
      schoolId: school.id,
      schoolName: school.shortName,
      divisionName: div?.shortName ?? school.divisionId,
      city: school.city,
      eventType: 'reelected',
      summary: outcomeSummary,
    };

    return {
      nextState: {
        ...state,
        schools: {
          ...state.schools,
          [school.id]: workingSchool,
        },
        presidency: {
          ...prev,
          councilOppositionMode: true,
          councilSeatStatus: 'elected_councilor',
          councilSeatExpiresYear: nextCouncilEnd,
          councilElectionPending: false,
          councilPresidentialElectionPending: false,
          canChangeSchool: true,
          lastEvent: event,
        },
        characterHistory: [historyEntry, ...(state.characterHistory ?? [])].slice(0, 120),
        news: [
          {
            id: `news_pl_council_won_${state.year}_${school.id}_${Date.now()}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: `Urnas na ${school.shortName}: ex-presidente ${personName} conquista vaga efetiva no Conselho!`,
            detail: outcomeSummary,
          },
          ...state.news,
        ].slice(0, 60),
      },
      event,
    };
  }

  // Não se elegeu ao Conselho -> perde o assento automaticamente!
  co.formerPresidentSeat = null;
  const outcomeSummary = `Você disputou a eleição do Conselho da ${school.shortName} (${votesFor}×${votesAgainst}), não alcançou votos suficientes e perdeu o assento automaticamente.`;
  co.lastResolution = `${personName} não foi eleito(a) ao Conselho em ${state.year} (${votesFor}×${votesAgainst}) e encerrou seu ciclo na cadeira.`;
  co.seatHistory = [
    {
      personName,
      isPlayer: true,
      electionYear: state.year,
      outcome: 'not_reelected' as const,
      summary: outcomeSummary,
    },
    ...(co.seatHistory ?? []),
  ].slice(0, 8);
  board.chronicle = [`${state.year}: ${outcomeSummary}`, ...board.chronicle].slice(0, 10);
  board.governanceHealth = computeBoardGovernanceHealth(board);

  const event: PresidencyEvent = {
    year: state.year,
    type: 'council_seat_lost',
    votesFor,
    votesAgainst,
    summary: `${outcomeSummary} Escolha uma nova agremiação para continuar sua trajetória.`,
  };
  const historyEntry: CharacterCareerEntry = {
    id: `ch_council_lost_${state.year}_${school.id}_${Date.now()}`,
    personName,
    isPlayer: true,
    year: state.year,
    role: 'president',
    schoolId: school.id,
    schoolName: school.shortName,
    divisionName: div?.shortName ?? school.divisionId,
    city: school.city,
    eventType: 'term_ended',
    summary: outcomeSummary,
  };

  return {
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [school.id]: workingSchool,
      },
      presidency: {
        ...prev,
        councilOppositionMode: false,
        councilSeatStatus: 'expired',
        councilElectionPending: false,
        councilPresidentialElectionPending: false,
        canChangeSchool: true,
        lastEvent: event,
      },
      characterHistory: [historyEntry, ...(state.characterHistory ?? [])].slice(0, 120),
      news: [
        {
          id: `news_pl_council_lost_${state.year}_${school.id}_${Date.now()}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: `${personName} não se elege ao Conselho e deixa a política interna da ${school.shortName}`,
          detail: outcomeSummary,
        },
        ...state.news,
      ].slice(0, 60),
    },
    event,
  };
}

/**
 * Executa a votação de **Impeachment** no Conselho Deliberativo da escola (30 conselheiros).
 * Maioria simples (ou 18+ votos pela cassação) afasta o presidente e libera troca de escola.
 * Nota: afastamento por impeachment ou renúncia NÃO concede assento automático temporário no Conselho.
 */
export function resolveImpeachmentVote(
  state: GameState,
  resignInstead = false
): { nextState: GameState; event: PresidencyEvent | null } {
  const prev = state.presidency;
  if (!prev || !state.playerSchoolId) return { nextState: state, event: null };
  const school = state.schools[state.playerSchoolId];
  if (!school) return { nextState: state, event: null };

  if (resignInstead) {
    const event: PresidencyEvent = {
      year: state.year,
      type: 'impeached',
      votesFor: 30,
      votesAgainst: 0,
      summary: `Você renunciou durante o processo de impeachment na ${school.shortName} (sem direito ao assento temporário no Conselho) e está liberado para escolher outra escola.`,
    };
    return {
      nextState: {
        ...state,
        presidency: {
          ...prev,
          impeachmentPending: false,
          electionPending: false,
          councilOppositionMode: false,
          councilElectionPending: false,
          canChangeSchool: true,
          lastEvent: event,
        },
        news: [
          {
            id: `news_resign_${state.year}_${school.id}_${Date.now()}`,
            year: state.year,
            city: school.city,
            type: 'regulation' as const,
            headline: `Presidente renuncia na ${school.shortName} em meio a processo de impeachment`,
            detail: 'Conselho Deliberativo convoca eleições extraordinárias.',
          },
          ...state.news,
        ].slice(0, 60),
      },
      event,
    };
  }

  const boardFx = computeSchoolBoardEffects(school);
  const totalBoard = 30;
  const oustProb = Math.max(
    0.15,
    Math.min(0.94, (62 - prev.approval) / 55 + boardFx.impeachmentRiskDelta * 0.55)
  );
  let votesToOust = 0;
  for (let i = 0; i < totalBoard; i++) {
    if (Math.random() < oustProb) votesToOust += 1;
  }
  const votesToKeep = totalBoard - votesToOust;
  const ousted = votesToOust >= 18; // quórum de 3/5 (18 de 30)

  const event: PresidencyEvent = ousted
    ? {
        year: state.year,
        type: 'impeached',
        votesFor: votesToOust,
        votesAgainst: votesToKeep,
        summary: `Impeachment aprovado (${votesToOust}×${votesToKeep}). Você foi afastado da ${school.shortName} (impeachment não concede assento automático no Conselho) e pode assumir outra escola.`,
      }
    : {
        year: state.year,
        type: 'impeachment_survived',
        votesFor: votesToOust,
        votesAgainst: votesToKeep,
        summary: `Impeachment arquivado (${votesToOust}×${votesToKeep}, necessários 18 votos). Você permanece no cargo na ${school.shortName}.`,
      };

  return {
    nextState: {
      ...state,
      presidency: {
        ...prev,
        impeachmentPending: false,
        impeachmentReason: undefined,
        councilOppositionMode: false,
        councilElectionPending: false,
        approval: ousted ? prev.approval : Math.max(42, prev.approval + 12),
        canChangeSchool: ousted,
        lastEvent: event,
      },
      news: [
        {
          id: `news_imp_res_${state.year}_${school.id}_${Date.now()}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: ousted
            ? `Impeachment na ${school.shortName}: presidente é cassado (${votesToOust}×${votesToKeep})`
            : `${school.shortName} arquiva impeachment (${votesToOust}×${votesToKeep})`,
          detail: event.summary,
        },
        ...state.news,
      ].slice(0, 60),
    },
    event,
  };
}

/**
 * Registra ou transfere o jogador como Carnavalesco oficial da escola escolhida.
 */
export function assignPlayerAsCarnavalesco(
  state: GameState,
  schoolId: string,
  carnavalescoName?: string,
  negotiatedOffer?: { salary?: number; contractYears?: number }
): GameState {
  const school = state.schools[schoolId];
  if (!school) return state;

  const existingCareer = state.carnavalescoCareer;
  // Bloqueio estrito: jogador carnavalesco com contrato ativo NÃO pode trocar de escola durante a temporada (antes do fim da apuração)!
  if (
    existingCareer &&
    state.playerRole === 'carnavalesco' &&
    state.playerSchoolId &&
    state.playerSchoolId !== schoolId
  ) {
    const leaveCheck = canCarnavalescoLeaveSchool(state, null, existingCareer);
    if (!leaveCheck.allowed) {
      return state;
    }
  }
  const previousPlayerSchoolId =
    state.playerRole === 'carnavalesco' &&
    state.playerSchoolId &&
    state.playerSchoolId !== schoolId &&
    !existingCareer?.isDismissed
      ? state.playerSchoolId
      : state.professionals[PLAYER_CARNAVALESCO_ID]?.schoolId &&
          state.professionals[PLAYER_CARNAVALESCO_ID]?.schoolId !== schoolId
        ? state.professionals[PLAYER_CARNAVALESCO_ID]?.schoolId
        : null;

  const name =
    carnavalescoName?.trim() ||
    existingCareer?.name ||
    'Carnavalesco(a) Titular';
  const baseOverall =
    existingCareer?.overall ?? Math.max(70, Math.min(92, school.prestige - 1));
  const salary = negotiatedOffer?.salary ?? calculateBaseSalary(baseOverall, 'carnavalesco');
  const contractYears = Math.max(1, Math.min(4, negotiatedOffer?.contractYears ?? 2));

  const nextPros: Record<string, Professional> = { ...state.professionals };
  const replacedCarnavalescos: Professional[] = [];

  for (const pro of Object.values(nextPros)) {
    if (pro.id !== PLAYER_CARNAVALESCO_ID && pro.schoolId === schoolId && pro.role === 'carnavalesco') {
      replacedCarnavalescos.push(pro);
      nextPros[pro.id] = {
        ...pro,
        schoolId: null,
        contractYears: 0,
        lastDecisionSummary: `Substituído(a) por ${name} no barracão da ${school.shortName}.`,
      };
    }
  }

  const initialVisibility =
    existingCareer?.marketVisibility ??
    Math.max(48, Math.min(90, Math.round((existingCareer?.reputation ?? baseOverall) * 0.96)));

  const existingPlayerPro = nextPros[PLAYER_CARNAVALESCO_ID];
  nextPros[PLAYER_CARNAVALESCO_ID] = {
    ...(existingPlayerPro ?? {}),
    id: PLAYER_CARNAVALESCO_ID,
    name,
    role: 'carnavalesco',
    cityOrigin: existingPlayerPro?.cityOrigin ?? school.city,
    overall: baseOverall,
    reputation: existingCareer?.reputation ?? existingPlayerPro?.reputation ?? baseOverall,
    marketVisibility: initialVisibility,
    visibilityTrend:
      existingCareer?.visibilityTrend ?? existingPlayerPro?.visibilityTrend ?? 'estavel',
    lastDismissalType: null,
    age: existingPlayerPro?.age ?? 36,
    salary,
    contractYears,
    schoolId,
    renewedInYear: state.year,
    affinitySchoolIds: Array.from(
      new Set([...(existingPlayerPro?.affinitySchoolIds ?? []), schoolId])
    ),
    careerSeasons: existingPlayerPro?.careerSeasons ?? [],
    bio:
      existingPlayerPro?.bio ??
      `Carnavalesco(a) controlado(a) pelo jogador. Responsável pela criação artística de enredo, alegorias e fantasias.`,
    attributes: buildAttributesForRole('carnavalesco', baseOverall, state.year * 17 + baseOverall),
  };

  const newChangeEvents: SchoolChangeEvent[] = [];
  const prevTargetCarn = replacedCarnavalescos[0];
  const nowTag = Date.now();

  if (previousPlayerSchoolId && state.schools[previousPlayerSchoolId]) {
    const oldSchool = state.schools[previousPlayerSchoolId];
    newChangeEvents.push({
      id: `chg_player_carn_out_${state.year}_${oldSchool.id}_${nowTag}`,
      year: state.year,
      city: oldSchool.city,
      divisionId: oldSchool.divisionId,
      schoolId: oldSchool.id,
      schoolName: oldSchool.shortName,
      type: 'staff',
      role: 'carnavalesco',
      reason: 'release',
      previousName: name,
      summary: `Carnavalesco(a): ${name} deixou a ${oldSchool.shortName} para assumir o barracão da ${school.shortName}.`,
    });
  }

  newChangeEvents.push({
    id: `chg_player_carn_in_${state.year}_${school.id}_${nowTag}`,
    year: state.year,
    city: school.city,
    divisionId: school.divisionId,
    schoolId: school.id,
    schoolName: school.shortName,
    type: 'staff',
    role: 'carnavalesco',
    reason: 'signing',
    previousName: prevTargetCarn?.name,
    newName: name,
    summary: prevTargetCarn
      ? `Carnavalesco(a): sai ${prevTargetCarn.name}, entra ${name} (você).`
      : `Carnavalesco(a): contratado(a) ${name} (você).`,
  });

  const divTier = state.divisions[school.divisionId]?.tier ?? 2;
  const contractStartYear = state.phase === 'offseason' ? state.year + 1 : state.year;
  const contractEndYear = contractStartYear + contractYears - 1;
  const career: CarnavalescoCareer = {
    name,
    overall: baseOverall,
    reputation: existingCareer?.reputation ?? baseOverall,
    marketVisibility: initialVisibility,
    visibilityTrend: existingCareer?.visibilityTrend ?? 'estavel',
    communityApproval: 72,
    titles: existingCareer?.titles ?? 0,
    contractEndYear,
    salary,
    proId: PLAYER_CARNAVALESCO_ID,
    barracaoPlan: {
      alegoriaScale: 'padrao',
      alasCount: divTier === 1 ? 24 : 18,
      recommendedSambaId: null,
    },
    enredoObligation: generateCarnavalescoEnredoObligation(contractStartYear, school, divTier),
    enredoObligationHistory: existingCareer?.enredoObligationHistory ?? [],
    curriculum: existingCareer?.curriculum ?? [],
    pendingRenewalOffer: null,
    renewalOutcomeNote: existingCareer
      ? `Novo ciclo iniciado na ${school.shortName} com contrato até ${contractEndYear}.`
      : undefined,
    lastSeasonQuesitoAvg: existingCareer?.lastSeasonQuesitoAvg,
    isDismissed: false,
    dismissedType: null,
    dismissedReason: undefined,
    dismissedFromSchoolId: null,
    isFreeAgent: false,
    externalOffers: [],
    marketVisibilityNote: existingCareer?.marketVisibilityNote,
  };

  const addedHistory: CharacterCareerEntry[] = existingCareer
    ? [
        {
          id: `ch_player_sign_${state.year}_${school.id}_${nowTag}`,
          personName: name,
          isPlayer: true,
          year: state.year,
          city: school.city,
          schoolId: school.id,
          schoolName: school.shortName,
          divisionName: state.divisions[school.divisionId]?.shortName ?? '',
          role: 'carnavalesco',
          eventType: 'hired_carnavalesco',
          summary: `Assumiu o barracão da ${school.shortName} (${contractYears} ${contractYears === 1 ? 'ano' : 'anos'}).`,
        },
      ]
    : [];

  return {
    ...state,
    playerSchoolId: schoolId,
    playerRole: 'carnavalesco',
    directorMode: false,
    presidency: null,
    carnavalescoCareer: career,
    selectedCity: school.city,
    selectedDivisionId: school.divisionId,
    professionals: nextPros,
    changeLog: [...newChangeEvents, ...(state.changeLog ?? [])].slice(0, 500),
    characterHistory:
      addedHistory.length > 0
        ? [...addedHistory, ...(state.characterHistory ?? [])].slice(0, 120)
        : state.characterHistory,
  };
}

/**
 * Atualiza o plano artístico do barracão no Modo Carnavalesco
 * (porte das alegorias + número de alas; quantidade de alegorias segue o regulamento da liga).
 */
export function updateCarnavalescoBarracaoPlan(
  state: GameState,
  patch: Partial<NonNullable<CarnavalescoCareer['barracaoPlan']>>
): GameState {
  if (!state.carnavalescoCareer || !state.playerSchoolId) return state;
  const school = state.schools[state.playerSchoolId];
  if (!school) return state;

  const current = state.carnavalescoCareer.barracaoPlan ?? {
    alegoriaScale: 'padrao' as const,
    alasCount: 22,
    recommendedSambaId: null,
  };
  const nextPlan = {
    alegoriaScale: patch.alegoriaScale ?? current.alegoriaScale,
    alasCount: Math.max(14, Math.min(34, patch.alasCount ?? current.alasCount)),
    recommendedSambaId:
      patch.recommendedSambaId !== undefined ? patch.recommendedSambaId : current.recommendedSambaId,
  };

  // Porte maior exige mais cuidado com o orçamento, mas eleva aprovação comunitária se houver caixa
  const div = state.divisions[school.divisionId];
  const regAlegorias = school.preparation.alegoriasPlanned ?? (div.tier === 1 ? 5 : 4);
  const scaleMult =
    nextPlan.alegoriaScale === 'monumental' ? 1.35 : nextPlan.alegoriaScale === 'compacta' ? 0.78 : 1;
  const estCost = (regAlegorias * 0.045 + nextPlan.alasCount * 0.008) * div.baseBudget * scaleMult;
  const withinBudget = school.budget >= estCost * 0.35;
  const approvalDelta = withinBudget ? 1 : -2;

  return {
    ...state,
    carnavalescoCareer: {
      ...state.carnavalescoCareer,
      communityApproval: Math.max(
        15,
        Math.min(100, (state.carnavalescoCareer.communityApproval ?? 70) + approvalDelta)
      ),
      barracaoPlan: nextPlan,
    },
    lastSavedAt: new Date().toISOString(),
  };
}

/**
 * Registra o resultado da temporada no currículo do Carnavalesco e atualiza sua reputação e aprovação comunitária.
 */
export function recordCarnavalescoSeasonCV(state: GameState): CarnavalescoCareer | null | undefined {
  const career = state.carnavalescoCareer;
  if (!career || state.playerRole !== 'carnavalesco' || !state.playerSchoolId) {
    return career;
  }
  const school = state.schools[state.playerSchoolId];
  if (!school) return career;
  const div = state.divisions[school.divisionId];
  const results = state.currentResults[school.divisionId] ?? [];
  const res = results.find((r) => r.schoolId === school.id);
  if (!res) return career;

  const existing = career.curriculum ?? [];
  const playerPro = state.professionals[career.proId || PLAYER_CARNAVALESCO_ID];
  // Se o carnavalesco já teve a temporada `state.year` registrada (inclusive em outra escola antes de mudar na entressafra), não sobrescreve nem duplica com o resultado da nova escola!
  if (
    existing.some((c) => c.year === state.year) ||
    (playerPro?.careerSeasons ?? []).some((s) => s.year === state.year)
  ) {
    return career;
  }

  let repDelta = 0;
  let commDelta = 0;
  if (res.status === 'champion') {
    repDelta = div.tier === 1 ? 6 : 4;
    commDelta = 14;
  } else if (res.status === 'promoted') {
    repDelta = 4;
    commDelta = 10;
  } else if (res.rank <= 3) {
    repDelta = 3;
    commDelta = 6;
  } else if (res.status === 'relegated') {
    repDelta = -5;
    commDelta = -15;
  } else if (res.rank >= Math.ceil(results.length * 0.75)) {
    repDelta = -2;
    commDelta = -6;
  } else {
    repDelta = 1;
    commDelta = 2;
  }

  const perf = evaluateCarnavalescoSeasonPerformance(res, results.length, div);
  const nextRep = Math.max(30, Math.min(100, (career.reputation ?? career.overall) + repDelta));
  const nextOvr = Math.max(65, Math.min(99, career.overall + (repDelta >= 4 ? 2 : repDelta >= 2 ? 1 : repDelta <= -4 ? -1 : 0)));
  const entry = {
    year: state.year,
    city: school.city,
    schoolId: school.id,
    schoolName: school.shortName,
    divisionId: div.id,
    divisionName: div.shortName,
    divisionTier: div.tier,
    enredoTitle: res.enredoTitle,
    rank: res.rank,
    totalSchools: results.length,
    finalScoreTenths: res.finalTotalTenths,
    status: res.status,
    communityDelta: commDelta,
    enredoAvgTenths: perf.enredoAvgTenths,
    alegoriasAvgTenths: perf.alegoriasAvgTenths,
    fantasiasAvgTenths: perf.fantasiasAvgTenths,
    quesitosAvgTenths: perf.quesitoAvgTenths,
    gabaritouCount: perf.gabaritouCount,
    isMainTitle: res.rank === 1 && div.tier === 1,
    isAccessTitle: res.rank === 1 && div.tier > 1,
  };

  const nextCurriculum = [entry, ...existing].slice(0, 60);
  const dedupedTitles = nextCurriculum.filter((c) => c.status === 'champion').length;

  return {
    ...career,
    overall: nextOvr,
    reputation: nextRep,
    communityApproval: Math.max(10, Math.min(100, (career.communityApproval ?? 70) + commDelta)),
    titles: Math.max(career.titles, dedupedTitles),
    curriculum: nextCurriculum,
  };
}

/**
 * Gera ofertas detalhadas e competitivas de outras escolas (RJ e SP)
 * calibradas pela visibilidade de mercado (`marketVisibility`), reputação e desempenho recente:
 * - Em alta: atrai propostas de agremiações maiores / elite / gigantes com salários agressivos.
 * - Em baixa: escolas exigentes (elite / alto prestígio) fecham as portas; apenas projetos
 *   menos exigentes ou de grupos inferiores buscam o carnavalesco para reconstrução.
 */
export function generateCarnavalescoExternalOffers(
  state: GameState,
  careerOverride?: CarnavalescoCareer | null,
  excludeSchoolId?: string | null,
  lastPerf?: CarnavalescoSeasonEval | null
): { offers: CarnavalescoExternalOffer[]; visibilityNote: string } {
  const career = careerOverride ?? state.carnavalescoCareer;
  if (!career) return { offers: [], visibilityNote: '' };

  const skipSchoolId = excludeSchoolId ?? state.playerSchoolId;
  const rep = career.reputation ?? career.overall;
  const visibility = career.marketVisibility ?? Math.max(40, Math.min(92, Math.round(rep * 0.95)));
  const trend = career.visibilityTrend ?? 'estavel';
  const playerPro = state.professionals[career.proId];
  const careerBonus = playerPro ? computeCarnavalescoCareerSummary(playerPro).careerPrestigeBonus : 0;
  const marketPower = Math.min(
    100,
    Math.round(visibility * 0.55 + rep * 0.25 + career.overall * 0.2 + careerBonus * 0.35)
  );

  // Teto de exigência das escolas que aceitam abrir negociação com o carnavalesco
  const demandingDoorsClosed = visibility < 54 || (trend === 'em_baixa' && visibility < 62);
  const eliteDoorsOpen = visibility >= 76 || (trend === 'em_alta' && visibility >= 70);
  const maxAllowedPrestige = demandingDoorsClosed
    ? Math.max(58, Math.min(76, Math.round(visibility + 18)))
    : eliteDoorsOpen
      ? 100
      : Math.min(89, Math.round(marketPower + 12));
  const minTargetPrestige = demandingDoorsClosed
    ? 20
    : Math.max(35, marketPower - 24);

  const allCandidates = Object.values(state.schools).filter((s) => {
    if (s.id === skipSchoolId) return false;
    if (s.id === career.dismissedFromSchoolId) return false;
    const div = state.divisions[s.divisionId];
    if (!div) return false;
    // Quando em baixa, gigantes da elite (tier 1 com prestígio >= 80) fecham as portas!
    if (demandingDoorsClosed && div.tier === 1 && s.prestige >= 78) return false;
    return s.prestige <= maxAllowedPrestige && s.prestige >= minTargetPrestige;
  });

  // Garante que nunca fique sem ofertas (evita soft-lock após demissão em crise)
  const fallbackPool =
    allCandidates.length >= 3
      ? allCandidates
      : Object.values(state.schools)
          .filter((s) => s.id !== skipSchoolId && s.id !== career.dismissedFromSchoolId)
          .sort((a, b) => a.prestige - b.prestige)
          .slice(0, 8);

  // Pontua interesse real de cada escola (escolas sem carnavalesco ou com carnavalesco em baixa procuram mais!)
  const scored = fallbackPool.map((s) => {
    const div = state.divisions[s.divisionId];
    const currentCarn = Object.values(state.professionals).find(
      (p) => p.schoolId === s.id && p.role === 'carnavalesco'
    );
    const hasVacancy = !currentCarn;
    const currentCarnWeak = currentCarn ? currentCarn.overall <= career.overall - 2 : true;
    const prestigeFit = 100 - Math.abs(s.prestige - marketPower) * 1.4;
    const ambitionBonus =
      eliteDoorsOpen && div.tier === 1
        ? 18
        : demandingDoorsClosed && div.tier >= 2
          ? 16
          : 0;
    const interestScore =
      prestigeFit +
      (hasVacancy ? 24 : currentCarnWeak ? 10 : -8) +
      ambitionBonus;
    return { school: s, div, hasVacancy, interestScore };
  });

  const maxPerCity = eliteDoorsOpen ? 3 : demandingDoorsClosed ? 2 : 3;
  const rjPicked = scored
    .filter((x) => x.school.city === 'RJ')
    .sort((a, b) => b.interestScore - a.interestScore)
    .slice(0, maxPerCity);
  const spPicked = scored
    .filter((x) => x.school.city === 'SP')
    .sort((a, b) => b.interestScore - a.interestScore)
    .slice(0, maxPerCity);

  const picked = [...rjPicked, ...spPicked].sort((a, b) => b.school.prestige - a.school.prestige);
  const baseSal = Math.max(career.salary, calculateBaseSalary(career.overall, 'carnavalesco'));

  const offers: CarnavalescoExternalOffer[] = picked.map(({ school: s, div, hasVacancy }) => {
    const schoolCap = Math.max(div.baseBudget * 0.16, s.annualRevenue * 0.18);
    const prestigeFactor = s.prestige / Math.max(55, marketPower);
    const rawSalary = demandingDoorsClosed
      ? Math.min(schoolCap, baseSal * (0.76 + Math.min(0.14, prestigeFactor * 0.08)))
      : eliteDoorsOpen
        ? Math.min(schoolCap * 1.15, baseSal * (1.06 + Math.min(0.26, (visibility - 65) * 0.008)))
        : Math.min(schoolCap, baseSal * (0.94 + Math.min(0.16, prestigeFactor * 0.06)));
    const offeredSalary = Math.max(
      18000,
      Math.round(Math.max(div.baseBudget * 0.035, rawSalary) / 1000) * 1000
    );
    const salaryDeltaPct = Math.round(((offeredSalary - career.salary) / Math.max(1, career.salary)) * 100);
    const contractYears =
      eliteDoorsOpen && div.tier === 1
        ? 2 + (visibility >= 86 ? 1 : 0)
        : demandingDoorsClosed
          ? 1
          : hasVacancy
            ? 2
            : 1;

    const tierTag: CarnavalescoExternalOffer['tierTag'] =
      div.tier === 1 && s.prestige >= 84
        ? 'gigante'
        : eliteDoorsOpen && s.prestige >= marketPower - 2
          ? 'ascensao'
          : demandingDoorsClosed || div.tier >= 3
            ? 'reconstrucao'
            : 'equilibrada';

    let pitch = '';
    if (tierTag === 'gigante') {
      pitch = lastPerf?.strongQuesitos
        ? `Impressionada pelas notas nos quesitos (${lastPerf.quesitoSummary}), a cúpula quer você na briga pelo título.`
        : `Em alta no mercado (visibilidade ${visibility}/100), você é a aposta da diretoria para liderar um projeto campeão.`;
    } else if (tierTag === 'ascensao') {
      pitch = hasVacancy
        ? `Barracão aberto e projeto ambicioso no ${div.shortName} com autonomia artística.`
        : `A diretoria gostou do seu momento recente e quer você no comando artístico da escola.`;
    } else if (tierTag === 'reconstrucao') {
      pitch = demandingDoorsClosed
        ? `Projeto menos exigente para você recuperar cartaz e voltar à vitrine das grandes escolas.`
        : `Escola busca um nome experiente para consolidar o barracão no ${div.shortName}.`;
    } else {
      pitch = hasVacancy
        ? `Vaga aberta no barracão do ${div.shortName} com proposta compatível ao seu perfil.`
        : `Diretoria sondou seu trabalho e vê bom encaixe para o próximo Carnaval.`;
    }

    return {
      id: `ext_off_${state.year}_${s.id}`,
      year: state.year,
      schoolId: s.id,
      schoolName: s.shortName,
      city: s.city,
      divisionId: s.divisionId,
      divisionName: div.shortName,
      divisionTier: div.tier,
      prestige: s.prestige,
      offeredSalary,
      salaryDeltaPct,
      contractYears,
      tierTag,
      pitch,
    };
  });

  const visibilityNote = demandingDoorsClosed
    ? `Visibilidade em baixa (${visibility}/100): agremiações mais exigentes (Elite / PREST ≥ ${maxAllowedPrestige + 1}) fecharam as portas neste ciclo. Reconstrua seu cartaz em projetos intermediários ou de acesso.`
    : eliteDoorsOpen
      ? `Em alta no mercado (${visibility}/100): seu desempenho abriu as portas das principais agremiações de RJ e SP, incluindo projetos de ponta.`
      : `Visibilidade estável (${visibility}/100): agremiações compatíveis ao seu nível (até PREST ${maxAllowedPrestige}) acompanham seu trabalho de perto.`;

  return { offers, visibilityNote };
}

/**
 * Compatibilidade: retorna as escolas com proposta ativa para o carnavalesco (baseadas na visibilidade atual).
 */
export function getCarnavalescoOffers(state: GameState): School[] {
  if (!state.carnavalescoCareer) return [];
  const stored = state.carnavalescoCareer.externalOffers;
  if (stored && stored.length > 0) {
    return stored
      .map((o) => state.schools[o.schoolId])
      .filter((s): s is School => Boolean(s));
  }
  const { offers } = generateCarnavalescoExternalOffers(state);
  return offers
    .map((o) => state.schools[o.schoolId])
    .filter((s): s is School => Boolean(s));
}

/**
 * Funções Presidente e Carnavalesco são estritamente separadas e só podem ser escolhidas
 * ao iniciar uma nova partida do zero. Transições entre cargos durante a partida são bloqueadas.
 */
export function runCarnavalescoForPresident(
  state: GameState,
  _targetSchoolId: string
): { nextState: GameState; elected: boolean; message: string } {
  return {
    nextState: state,
    elected: false,
    message:
      'As funções de Carnavalesco e Presidente são separadas e só podem ser escolhidas ao iniciar uma nova partida do zero.',
  };
}

export function getExPresidentCarnavalescoOffers(_state: GameState): School[] {
  return [];
}

export function acceptCarnavalescoInviteAsExPresident(
  state: GameState,
  _targetSchoolId: string
): { nextState: GameState; message: string } {
  return {
    nextState: state,
    message:
      'As funções de Presidente e Carnavalesco são separadas e só podem ser escolhidas ao iniciar uma nova partida do zero.',
  };
}


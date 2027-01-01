/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CityId,
  DivisionId,
  DivisionRegulation,
  GameState,
  League,
  LeagueCouncil,
  LeagueCouncilElectionResult,
  LeagueCouncilElectionVoter,
  LeagueId,
  LeaguePlenaryBallot,
  LeaguePlenaryVote,
  LeaguePresident,
  LeaguePresidentCandidate,
  LeaguePresidentElectionRecord,
  ManifestationProfileTag,
  MarketNewsItem,
  PendingRegulationProposal,
  RegulationManifestation,
  School,
  getQuesitoLabel,
} from '../types/carnaval';
import { getThreatenedBigSchools, toggleViradaDeMesa } from './season';
import {
  PlenarySpeechScenario,
  createPlenarySpeechSession,
  generateUniquePlenarySpeech,
} from './plenarySpeeches';
import {
  canPlayerActInDivision,
  canPlayerActInLeague,
  canSchoolNominateLeaguePresident,
  evaluateLeaguePresidentFinalSay,
  evaluateOutsiderLeagueAlliance,
  findAlliedRelegatedCoalition,
  isSchoolInDivision,
  isSchoolInLeague,
  recordPresidentDecisionStats,
  seedLeaguePresidentRelations,
  syncAllSchoolsAlegoriasByCarnavalesco,
} from './governance';
import {
  computeCompensatoryRelegationSpec,
  ensureDivisionFundsState,
  getLowerDivisionId,
} from './leagueFund';
import {
  createInitialProsecutorWatch,
  evaluateAndApplyProsecutorIntervention,
  evaluateLeagueProsecutorRisk,
  PROSECUTOR_DEFICIT_SURCHARGE_PCT,
  PROSECUTOR_FINE_PCT,
} from './publicProsecutor';
import {
  ensureEliteHoldingsState,
  evaluateHoldingPlenaryProtection,
  evaluateSchoolWeightForHolding,
  evaluateVoterUnderHoldingInfluence,
  recordHoldingPlenaryOutcome,
} from './holding';
import {
  evaluateAltaCupulaSurvivalPressure,
  getAltaCupulaProtectedSchoolIds,
} from './altaCupula';
import { evaluateHoldingMoralForSchool } from './appeals';
import { rankDivisionResults } from './scoring';

const LEAGUE_PRES_KNOWN: Record<string, string> = {
  LIESA: 'Gabriel David',
  'LIGA-RJ': 'Hugo Júnior',
  SUPERLIGA: 'Pedro Silva',
  'LIGA-SP': 'Renato Remondini (Institucional)',
  UESP: 'Alexandre Magno',
};

const LEAGUE_EXEC_FIRST = [
  'Gustavo', 'Rodrigo', 'Henrique', 'Danilo', 'Maurício', 'Patrícia', 'Cristina',
  'Rafael', 'Leonardo', 'Juliana', 'Fátima', 'Nelson', 'César', 'Adriana', 'Bruno',
];
const LEAGUE_EXEC_LAST = [
  'Bastos', 'Salgado', 'Pinheiro', 'Macedo', 'Lopes', 'Rezende', 'Tavares',
  'Farias', 'Siqueira', 'Fonseca', 'Guimarães', 'Figueiredo', 'Campos', 'Moura', 'Nunes',
];

const PRES_FIRST = [
  'Antônio', 'Almir', 'Solange', 'Cátia', 'Fábio', 'Renato', 'Marcos', 'Guilherme',
  'Angelina', 'Cláudio', 'Luiz', 'Fernando', 'André', 'Paulo', 'Ricardo', 'Márcia',
  'Eduardo', 'Helena', 'Sérgio', 'Vera', 'Roberto', 'Regina', 'José', 'Tereza',
  'Carlos', 'Lúcia', 'Jorge', 'Eliane', 'Alexandre', 'Beatriz', 'Marcelo', 'Sônia',
];

const PRES_LAST = [
  'Drummond', 'Calil', 'Nogueira', 'Pereira', 'Bichara', 'Cruz', 'Menezes', 'Ferreira',
  'Oliveira', 'Santos', 'Almeida', 'Carvalho', 'Ribeiro', 'Teixeira', 'Barbosa', 'Cavalcanti',
  'Monteiro', 'Gomes', 'Castro', 'Duarte', 'Pacheco', 'Azevedo', 'Rocha', 'Lima',
  'Moreira', 'Cardoso', 'Correia', 'Dias', 'Nascimento', 'Araújo', 'Fernandes', 'Andrade',
  'Vieira', 'Batista', 'Ramos', 'Lopes', 'Mendes', 'Freitas', 'Soares', 'Machado',
];

const KNOWN_PRESIDENTS: Record<string, string> = {
  // ===== RJ GRUPO ESPECIAL (LIESA 2026 — 12/12 REAIS) =====
  rj_imperatriz: 'Cátia Drumond',
  rj_viradouro: 'Hélio Nunes',
  rj_beija_flor: 'Almir Reis',
  rj_grande_rio: 'Milton Perácio',
  rj_mangueira: 'Guanayra Firmino',
  rj_portela: 'Junior Escafura',
  rj_salgueiro: 'André Vaz',
  rj_vila_isabel: 'Luiz Guimarães',
  rj_mocidade: 'Flávio Santos',
  rj_unidos_tijuca: 'Fernando Horta',
  rj_tuiuti: 'Renato Thor',
  rj_niteroi: 'Wallace Palhares',

  // ===== RJ SÉRIE OURO (LIGA-RJ 2026 — NOTÁVEIS REAIS) =====
  rj_upm: 'Cícero Costa',
  rj_imperio_serrano: 'Flávio França',
  rj_estacio: 'Edson Marinho',
  rj_porto_pedra: 'Fábio Montibelo',
  rj_uniao_ilha: 'Ney Filardi',
  rj_uniao_marica: 'Matheus Santos',
  rj_sao_clemente: 'Renato Almeida Gomes',
  rj_inocentes: 'Reginaldo Gomes',
  rj_tradicao: 'Raphaela Nascimento',

  // ===== SP GRUPO ESPECIAL (LIGA-SP 2026 — 14/14 REAIS) =====
  sp_mocidade_alegre: 'Solange Cruz Bichara',
  sp_dragoes_real: 'Renato Remondini (Tomate)',
  sp_gavioes: 'Alexandre Domênico (Alê)',
  sp_tatuape: 'Eduardo dos Santos',
  sp_vai_vai: 'Clarício Gonçalves',
  sp_rosas_ouro: 'Angelina Basílio',
  sp_imperio_cv: 'Alexandre Furtado',
  sp_aguia_ouro: 'Sidnei Carriuolo',
  sp_tom_maior: 'Carlos Alves (Mestre Carlão)',
  sp_barroca: 'Ewerton Sampaio (Cebolinha)',
  sp_camisa_verde: 'Erica Regina Ferro',
  sp_estrela_milenio: 'Gilberto Rodrigues (Giba)',
  sp_colorado: 'Antônio Carlos Borges (Ka)',
  sp_mocidade_mooca: 'Rafael Falanga',

  // ===== SP ACESSO 1 (LIGA-SP 2026 — NOTÁVEIS REAIS) =====
  sp_mancha_verde: 'Paulo Serdan',
  sp_tucuruvi: 'Hussein Abdo (Sr. Jamil)',
  sp_vila_maria: 'Adilson José de Sousa',
  sp_nene: 'Rinaldo Andrade (Mantega)',
  sp_independente: 'Alessandro Oliveira (Batata)',
  sp_x9_paulistana: 'Aílton Martinelli',
  sp_perola_negra: 'Sheila Mônaco',
  sp_peruche: 'Alessandro Zoio',
};

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getSchoolPresidentName(school: School): string {
  if (school.presidentName) return school.presidentName;
  if (KNOWN_PRESIDENTS[school.id]) return KNOWN_PRESIDENTS[school.id];
  const h = hashStr(school.id);
  return `${PRES_FIRST[h % PRES_FIRST.length]} ${PRES_LAST[(h >> 4) % PRES_LAST.length]}`;
}

export function generateSuccessorPresidentName(
  schoolId: string,
  year: number,
  currentName?: string,
  usedNames?: Set<string>
): string {
  for (let attempt = 0; attempt < 80; attempt++) {
    const h = hashStr(`newpres-${schoolId}-${year}-${attempt}`);
    const candidate = `${PRES_FIRST[h % PRES_FIRST.length]} ${PRES_LAST[(h >> 5) % PRES_LAST.length]}`;
    const norm = candidate.toLowerCase();
    if (candidate !== currentName && (!usedNames || !usedNames.has(norm))) {
      return candidate;
    }
  }
  const fallback = `${PRES_FIRST[hashStr(schoolId) % PRES_FIRST.length]} ${PRES_LAST[(hashStr(schoolId) >> 3) % PRES_LAST.length]} Filho`;
  return fallback;
}

export function generateIndependentLeagueExecName(seed: string, forbidden: Set<string>): string {
  for (let i = 0; i < 60; i++) {
    const h = hashStr(`lexec-${seed}-${i}`);
    const name = `${LEAGUE_EXEC_FIRST[h % LEAGUE_EXEC_FIRST.length]} ${LEAGUE_EXEC_LAST[(h >> 4) % LEAGUE_EXEC_LAST.length]}`;
    if (!forbidden.has(name.toLowerCase())) return name;
  }
  return `Conselheiro ${hashStr(seed) % 900 + 100}`;
}

export function computeInitialInfluence(school: School): number {
  const titleBonus = Math.min(18, school.historicalTitles * 1.1 + school.accessTitles * 0.6);
  const ageBonus = Math.min(8, Math.max(0, (2026 - school.foundedYear) / 14));
  const raw = school.prestige * 0.62 + school.community * 0.14 + titleBonus + ageBonus;
  return Math.max(25, Math.min(98, Math.round(raw)));
}

export function getSchoolInfluence(school: School): number {
  return school.politicalInfluence ?? computeInitialInfluence(school);
}

export function getSchoolsInLeague(state: GameState, leagueId: LeagueId): School[] {
  return Object.values(state.schools).filter(
    (s) => state.divisions[s.divisionId]?.leagueId === leagueId
  );
}

export function comparePoliticalStanding(a: School, b: School): number {
  const infDiff = getSchoolInfluence(b) - getSchoolInfluence(a);
  if (infDiff !== 0) return infDiff;
  if (b.historicalTitles !== a.historicalTitles) return b.historicalTitles - a.historicalTitles;
  if (b.prestige !== a.prestige) return b.prestige - a.prestige;
  return a.foundedYear - b.foundedYear;
}

/**
 * Janela oficial de retenção das atas de plenárias: 3 anos (temporadas [Y-2, Y-1, Y]).
 * A IA consulta ativamente este histórico recente para cobrar fidelidade, retaliar votos
 * contrários e articular blocos competitivos dentro da liga.
 */
export const PLENARY_MINUTES_RETENTION_YEARS = 3;

export function prunePlenaryHistory(
  history: LeaguePlenaryVote[] | undefined,
  currentYear: number
): LeaguePlenaryVote[] {
  const minYear = currentYear - (PLENARY_MINUTES_RETENTION_YEARS - 1);
  return (history ?? []).filter((v) => v.year >= minYear);
}

export interface PlenaryMinutesMemory {
  allianceCount: number;
  conflictCount: number;
  targetSupportedVoterProposal: boolean;
  targetBetrayedVoterProposal: boolean;
  recentViradasCount: number;
  outsiderCrushedCount: number;
  probDelta: number;
  reason: string | null;
}

/**
 * Memória Política das Atas (últimos 3 anos):
 * Faz a IA lembrar quem votou junto ou contra ela nas plenárias dos últimos 3 carnavais,
 * quem apoiou ou derrubou propostas de sua autoria, e quantas vezes escolas de fora foram
 * derrotadas em bloco pela Holding.
 */
export function evaluatePlenaryMinutesMemory(
  state: GameState,
  leagueId: LeagueId,
  voterSchoolId: string,
  targetSchoolId?: string | null
): PlenaryMinutesMemory {
  const council = state.councils?.[leagueId];
  const minutes = prunePlenaryHistory(council?.plenaryHistory, state.year);
  const holdingSet = new Set(
    (council?.eliteHolding?.members ?? []).map((m) => m.schoolId)
  );
  const voterInHolding = holdingSet.has(voterSchoolId);
  const targetName = targetSchoolId
    ? (state.schools[targetSchoolId]?.shortName ?? 'a proponente')
    : 'a proponente';

  let allianceCount = 0;
  let conflictCount = 0;
  let targetSupportedVoterProposal = false;
  let targetBetrayedVoterProposal = false;
  let recentViradasCount = 0;
  let outsiderCrushedCount = 0;

  for (const ata of minutes) {
    if (ata.type === 'virada_de_mesa' && ata.approved) {
      recentViradasCount += 1;
    }
    const ballots = ata.ballots ?? [];
    const voterBallot = ballots.find((b) => b.schoolId === voterSchoolId);

    // Escola fora da Holding que foi derrotada por bloco da Holding na ata recente
    if (!voterInHolding && voterBallot && voterBallot.vote !== 'abstain') {
      const voterWon =
        (voterBallot.vote === 'for' && ata.approved) ||
        (voterBallot.vote === 'against' && !ata.approved);
      const holdingOpposite = ballots.filter(
        (b) =>
          (b.isHoldingMember || holdingSet.has(b.schoolId)) &&
          b.vote !== 'abstain' &&
          b.vote !== voterBallot.vote
      ).length;
      if (!voterWon && holdingOpposite >= 2) {
        outsiderCrushedCount += 1;
      }
    }

    if (!targetSchoolId || targetSchoolId === voterSchoolId) continue;
    const targetBallot = ballots.find((b) => b.schoolId === targetSchoolId);

    if (
      voterBallot &&
      targetBallot &&
      voterBallot.vote !== 'abstain' &&
      targetBallot.vote !== 'abstain'
    ) {
      if (voterBallot.vote === targetBallot.vote) {
        allianceCount += 1;
      } else {
        conflictCount += 1;
      }
    }

    // Se a escola alvo votou a favor ou contra uma proposta do próprio eleitor nos últimos 3 anos
    if (ata.proposerSchoolId === voterSchoolId && targetBallot && targetBallot.vote !== 'abstain') {
      if (targetBallot.vote === 'for') targetSupportedVoterProposal = true;
      if (targetBallot.vote === 'against') targetBetrayedVoterProposal = true;
    }
  }

  let probDelta = 0;
  probDelta += Math.min(0.14, allianceCount * 0.045);
  probDelta -= Math.min(0.16, conflictCount * 0.05);
  if (targetSupportedVoterProposal) probDelta += 0.1;
  if (targetBetrayedVoterProposal) probDelta -= 0.14;
  if (!voterInHolding && targetSchoolId && holdingSet.has(targetSchoolId) && outsiderCrushedCount >= 2) {
    probDelta -= 0.08;
  }

  probDelta = Math.max(-0.24, Math.min(0.22, probDelta));

  let reason: string | null = null;
  if (targetBetrayedVoterProposal) {
    reason = `Cobrou nas urnas: ${targetName} votou contra proposta sua registrada nas atas dos últimos 3 anos.`;
  } else if (targetSupportedVoterProposal) {
    reason = `Retribuiu lealdade: ${targetName} apoiou proposta sua nas atas dos últimos 3 anos.`;
  } else if (conflictCount >= 2 && probDelta <= -0.07) {
    reason = `Memória das atas (3 anos): histórico de ${conflictCount} embates em plenária contra ${targetName}.`;
  } else if (allianceCount >= 2 && probDelta >= 0.07) {
    reason = `Memória das atas (3 anos): caminhou junto com ${targetName} em ${allianceCount} votações recentes.`;
  } else if (!voterInHolding && outsiderCrushedCount >= 2 && probDelta <= -0.07) {
    reason = `Ressentimento das atas recentes: acumula ${outsiderCrushedCount} derrotas frente ao bloco da Holding.`;
  }

  return {
    allianceCount,
    conflictCount,
    targetSupportedVoterProposal,
    targetBetrayedVoterProposal,
    recentViradasCount,
    outsiderCrushedCount,
    probDelta,
    reason,
  };
}

/**
 * Garante que todas as escolas tenham politicalInfluence + presidentName
 * e que todas as 5 ligas tenham seu Conselho populado (compatível com saves antigos).
 */
export function ensureCouncilsState(state: GameState): GameState {
  let schoolsChanged = false;
  const schools: Record<string, School> = {};
  const usedPresNames = new Set<string>();

  // Primeira passagem: reserva nomes conhecidos/reais para não haver colisão com nomes gerados
  for (const s of Object.values(state.schools)) {
    const known = KNOWN_PRESIDENTS[s.id];
    if (known) usedPresNames.add(known.toLowerCase());
  }

  for (const [id, s] of Object.entries(state.schools)) {
    let presName = s.presidentName ?? KNOWN_PRESIDENTS[s.id] ?? getSchoolPresidentName(s);
    const isKnown = KNOWN_PRESIDENTS[s.id] && presName === KNOWN_PRESIDENTS[s.id];

    // Garante 100% de unicidade nos nomes dos presidentes entre todas as escolas
    if (!isKnown && usedPresNames.has(presName.toLowerCase())) {
      presName = generateSuccessorPresidentName(s.id, state.year, presName, usedPresNames);
      schoolsChanged = true;
    }
    usedPresNames.add(presName.toLowerCase());

    if (
      s.politicalInfluence === undefined ||
      s.presidentName !== presName ||
      s.presidentTermEndYear === undefined
    ) {
      schoolsChanged = true;
      const offset = hashStr(`term-${s.id}`) % 3; // escalona eleições: ano atual, +1 ou +2
      const termEnd = s.presidentTermEndYear ?? state.year + offset;
      const termStart = s.presidentTermStartYear ?? termEnd - 2;
      schools[id] = {
        ...s,
        politicalInfluence: s.politicalInfluence ?? computeInitialInfluence(s),
        presidentName: presName,
        presidentTermStartYear: termStart,
        presidentTermEndYear: termEnd,
      };
    } else {
      schools[id] = s;
    }
  }

  const baseState = schoolsChanged ? { ...state, schools } : state;
  const leagueIds = Object.keys(baseState.leagues) as LeagueId[];
  const existingCouncils = baseState.councils ?? ({} as Record<LeagueId, LeagueCouncil>);
  let councilsChanged = !baseState.councils;
  const councils: Record<LeagueId, LeagueCouncil> = { ...existingCouncils };

  for (const leagueId of leagueIds) {
    const leagueSchools = getSchoolsInLeague(baseState, leagueId).sort(comparePoliticalStanding);
    const maxSeats = Math.min(5, Math.max(3, Math.floor(leagueSchools.length / 2)));
    const prev = councils[leagueId];

    // Garante presidente independente da liga (mandato de 5 anos; nunca acumula presidência de escola)
    const buildInitialPresident = (): LeaguePresident => {
      const knownRaw = LEAGUE_PRES_KNOWN[leagueId];
      const name =
        knownRaw && !usedPresNames.has(knownRaw.toLowerCase())
          ? knownRaw
          : generateIndependentLeagueExecName(leagueId, usedPresNames);
      usedPresNames.add(name.toLowerCase());
      const sponsorSchool = leagueSchools[0] ?? null;
      const start = baseState.year - (hashStr(`lpres-${leagueId}`) % 3);
      return {
        name,
        nominatedBySchoolId: sponsorSchool?.id ?? null,
        nominatedBySchoolName: sponsorSchool?.shortName ?? 'Plenária Independente',
        termStartYear: start,
        termEndYear: start + 4, // mandato de 5 anos
        relationsBySchool: seedLeaguePresidentRelations(baseState, leagueId, sponsorSchool?.id ?? null),
        sanctionCount: 0,
        vetoCount: 0,
      };
    };

    if (!prev) {
      councilsChanged = true;
      const initialMembers = leagueSchools.slice(0, maxSeats).map((s) => s.id);
      const initialNoms: Record<string, string> = {};
      const aiNomsPool = initialMembers.filter((id) => id !== baseState.playerSchoolId);
      for (const schId of aiNomsPool.slice(0, 2)) {
        const nomName = generateIndependentLeagueExecName(
          `init-nom-${leagueId}-${baseState.year}-${schId}`,
          usedPresNames
        );
        usedPresNames.add(nomName.toLowerCase());
        initialNoms[schId] = nomName;
      }
      councils[leagueId] = {
        leagueId,
        maxSeats,
        memberSchoolIds: initialMembers,
        lastElectionYear: baseState.year,
        president: buildInitialPresident(),
        presidentElectionHistory: [],
        nominatedCandidateBySchool: initialNoms,
        plenaryHistory: [],
        prosecutorWatch: createInitialProsecutorWatch(leagueId),
      };
    } else {
      const validIds = prev.memberSchoolIds.filter(
        (id) => baseState.schools[id] && baseState.divisions[baseState.schools[id].divisionId]?.leagueId === leagueId
      );
      const targetSeats = Math.min(prev.maxSeats, leagueSchools.length);
      const filled = [...validIds];
      for (const s of leagueSchools) {
        if (filled.length >= targetSeats) break;
        if (!filled.includes(s.id)) filled.push(s.id);
      }
      const prunedHistory = prunePlenaryHistory(prev.plenaryHistory, baseState.year);
      const historyChanged = prunedHistory.length !== prev.plenaryHistory.length;
      const membersChanged =
        filled.length !== prev.memberSchoolIds.length ||
        filled.some((id, i) => id !== prev.memberSchoolIds[i]);
      const needsPresident = !prev.president;
      const needsRelations = Boolean(prev.president && !prev.president.relationsBySchool);
      const prevNoms = prev.nominatedCandidateBySchool ?? {};
      const validNoms: Record<string, string> = {};
      for (const [k, v] of Object.entries(prevNoms)) {
        if (filled.includes(k)) validNoms[k] = v;
      }
      let nomsSeeded = Object.keys(validNoms).length !== Object.keys(prevNoms).length;
      if (Object.keys(validNoms).length === 0) {
        const aiPool = filled.filter((id) => id !== baseState.playerSchoolId);
        for (const schId of aiPool.slice(0, 2)) {
          const nomName = generateIndependentLeagueExecName(
            `seed-nom-${leagueId}-${baseState.year}-${schId}`,
            usedPresNames
          );
          usedPresNames.add(nomName.toLowerCase());
          validNoms[schId] = nomName;
          nomsSeeded = true;
        }
      }
      const needsProsecutorWatch = !prev.prosecutorWatch;
      if (
        membersChanged ||
        historyChanged ||
        needsPresident ||
        needsRelations ||
        nomsSeeded ||
        needsProsecutorWatch
      ) {
        councilsChanged = true;
        const resolvedPres = prev.president
          ? {
              ...prev.president,
              relationsBySchool: seedLeaguePresidentRelations(
                baseState,
                leagueId,
                prev.president.nominatedBySchoolId,
                prev.president.relationsBySchool
              ),
            }
          : buildInitialPresident();
        councils[leagueId] = {
          ...prev,
          memberSchoolIds: filled,
          president: resolvedPres,
          presidentElectionHistory: prev.presidentElectionHistory ?? [],
          nominatedCandidateBySchool: validNoms,
          plenaryHistory: prunedHistory,
          prosecutorWatch: prev.prosecutorWatch ?? createInitialProsecutorWatch(leagueId),
        };
      }
    }
  }

  const resolved = !schoolsChanged && !councilsChanged ? state : { ...baseState, councils };
  return ensureEliteHoldingsState(resolved);
}

/**
 * Retorna a escola (e presidente) MAIS CONSIDERADA da liga entre os conselheiros.
 * Somente este presidente tem o poder de decisão final nas votações de virada de mesa e plenárias.
 */
export function getTopConsideredCouncilSchool(
  state: GameState,
  leagueId: LeagueId
): School | null {
  const council = state.councils?.[leagueId];
  if (!council || council.memberSchoolIds.length === 0) {
    const all = getSchoolsInLeague(state, leagueId).sort(comparePoliticalStanding);
    return all[0] ?? null;
  }
  const members = council.memberSchoolIds
    .map((id) => state.schools[id])
    .filter((s): s is School => Boolean(s))
    .sort(comparePoliticalStanding);
  return members[0] ?? null;
}

export function isSchoolInCouncil(
  state: GameState,
  leagueId: LeagueId,
  schoolId: string | null
): boolean {
  if (!schoolId) return false;
  return Boolean(state.councils?.[leagueId]?.memberSchoolIds.includes(schoolId));
}

export function isPlayerDecisivePresident(
  state: GameState,
  leagueId: LeagueId
): boolean {
  if (state.directorMode) return true;
  if (state.playerRole === 'carnavalesco') return false;
  if (!state.playerSchoolId) return false;
  const top = getTopConsideredCouncilSchool(state, leagueId);
  return Boolean(top && top.id === state.playerSchoolId);
}

export interface CouncilCandidacyEstimate {
  divisionId: DivisionId;
  divisionName: string;
  voterCount: number;
  candidateMoral: number;
  groupAvgMoral: number;
  moralTier: { label: string; colorClass: string };
  likelyFor: number;
  undecided: number;
  likelyAgainst: number;
  approvalChancePct: number;
}

export function getMoralTier(moral: number): { label: string; colorClass: string } {
  if (moral >= 82) return { label: 'Altíssima', colorClass: 'text-emerald-400' };
  if (moral >= 68) return { label: 'Alta', colorClass: 'text-[#F2D675]' };
  if (moral >= 52) return { label: 'Moderada', colorClass: 'text-sky-400' };
  if (moral >= 38) return { label: 'Baixa', colorClass: 'text-amber-400' };
  return { label: 'Crítica', colorClass: 'text-red-400' };
}

function hashSchoolPair(a: string, b: string): number {
  const ordered = a < b ? `${a}|${b}` : `${b}|${a}`;
  let h = 2166136261;
  for (let i = 0; i < ordered.length; i++) {
    h ^= ordered.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getBilateralDiplomacy(
  schools: Record<string, School>,
  schoolAId: string,
  schoolBId: string
): number {
  if (schoolAId === schoolBId) return 100;
  const a = schools[schoolAId];
  const b = schools[schoolBId];
  if (!a || !b) return 50;
  if (a.diplomacy?.[schoolBId] !== undefined) return a.diplomacy[schoolBId];
  if (b.diplomacy?.[schoolAId] !== undefined) return b.diplomacy[schoolAId];
  const isRival = a.rivals.includes(b.id) || b.rivals.includes(a.id);
  if (isRival) return 22 + (hashSchoolPair(a.id, b.id) % 9);
  const sameNeighborhood =
    a.neighborhood.trim().toLowerCase() === b.neighborhood.trim().toLowerCase();
  const base = sameNeighborhood ? 62 : 48;
  const jitter = (hashSchoolPair(a.id, b.id) % 19) - 8;
  return Math.max(25, Math.min(78, base + jitter));
}

function computeCouncilFavorProbability(
  voter: School,
  candidate: School,
  candMoral: number,
  groupAvgMoral: number,
  relation: number,
  memberSchoolIds: string[]
): number {
  const isRival = voter.rivals.includes(candidate.id) || candidate.rivals.includes(voter.id);
  const voterIsMember = memberSchoolIds.includes(voter.id);

  // Moral da escola tem o maior peso (absoluta e relativa à média do grupo)
  let favorScore =
    0.48 +
    (candMoral - 56) * 0.014 +
    (candMoral - groupAvgMoral) * 0.012 +
    (relation - 50) * 0.0085;

  if (candidate.historicalTitles >= 3) favorScore += 0.06;
  else if (candidate.historicalTitles > 0) favorScore += 0.03;

  if (candidate.lastRank <= 3 && candidate.lastSeasonMovement !== 'promoted') {
    favorScore += 0.06;
  }

  if (isRival) favorScore -= 0.18;
  if (voterIsMember && getSchoolInfluence(voter) < candMoral) {
    // Conselheiro ameaçado de perder a cadeira tende a resistir
    favorScore -= 0.18;
  }

  return Math.max(0.04, Math.min(0.96, favorScore));
}

/**
 * Calcula a previsão de aprovação da candidatura de uma escola ao Conselho da Liga
 * junto às coirmãs do seu próprio grupo, com base na moral e na diplomacia.
 */
export function estimateCouncilCandidacy(
  rawState: GameState,
  candidateSchoolId: string
): CouncilCandidacyEstimate {
  const state = ensureCouncilsState(rawState);
  const candidate = state.schools[candidateSchoolId];
  const div = state.divisions[candidate.divisionId];
  const council = state.councils![div.leagueId];
  const groupSchools = Object.values(state.schools).filter(
    (s) => s.divisionId === candidate.divisionId
  );

  const candMoral = getSchoolInfluence(candidate);
  const groupAvgMoral = Math.round(
    groupSchools.reduce((acc, s) => acc + getSchoolInfluence(s), 0) /
      Math.max(1, groupSchools.length)
  );

  let likelyFor = 1; // voto próprio
  let undecided = 0;
  let likelyAgainst = 0;
  let probSum = 1;

  for (const voter of groupSchools) {
    if (voter.id === candidate.id) continue;
    const rel = getBilateralDiplomacy(state.schools, voter.id, candidate.id);
    const p = computeCouncilFavorProbability(
      voter,
      candidate,
      candMoral,
      groupAvgMoral,
      rel,
      council.memberSchoolIds
    );
    probSum += p;
    if (p >= 0.62) likelyFor += 1;
    else if (p <= 0.38) likelyAgainst += 1;
    else undecided += 1;
  }

  const avgSupport = probSum / Math.max(1, groupSchools.length);
  // Converte suporte médio esperado em chance aproximada de maioria simples
  const approvalChancePct = Math.round(
    Math.max(4, Math.min(97, (0.5 + (avgSupport - 0.5) * 2.15) * 100))
  );

  return {
    divisionId: div.id,
    divisionName: div.shortName,
    voterCount: groupSchools.length,
    candidateMoral: candMoral,
    groupAvgMoral,
    moralTier: getMoralTier(candMoral),
    likelyFor,
    undecided,
    likelyAgainst,
    approvalChancePct,
  };
}

/**
 * Executa a votação oficial entre todas as escolas do grupo da candidata para aprovar
 * ou rejeitar o ingresso da presidência no Conselho da Liga, ponderada pela moral da escola.
 */
export function runCouncilElection(
  rawState: GameState,
  candidateSchoolId: string
): { nextState: GameState; result: LeagueCouncilElectionResult } {
  const state = ensureCouncilsState(rawState);
  const candidate = state.schools[candidateSchoolId];
  const div = state.divisions[candidate.divisionId];
  const leagueId = div.leagueId;
  const league = state.leagues[leagueId];
  const council = state.councils![leagueId];

  if (!state.directorMode && (state.playerRole === 'carnavalesco' || state.playerSchoolId !== candidateSchoolId)) {
    const candMoral = getSchoolInfluence(candidate);
    return {
      nextState: state,
      result: {
        year: state.year,
        divisionId: div.id,
        divisionName: div.shortName,
        candidateSchoolId: candidate.id,
        candidateSchoolName: candidate.shortName,
        candidateMoral: candMoral,
        groupAvgMoral: candMoral,
        votesFor: 0,
        votesAgainst: 0,
        abstentions: 0,
        elected: false,
        voters: [],
      },
    };
  }

  // Votam todas as escolas do mesmo grupo (divisão) da candidata
  const groupSchools = Object.values(state.schools)
    .filter((s) => s.divisionId === candidate.divisionId)
    .sort(comparePoliticalStanding);

  const candMoral = getSchoolInfluence(candidate);
  const groupAvgMoral = Math.round(
    groupSchools.reduce((acc, s) => acc + getSchoolInfluence(s), 0) /
      Math.max(1, groupSchools.length)
  );

  const voters: LeagueCouncilElectionVoter[] = [];
  let votesFor = 0;
  let votesAgainst = 0;
  let abstentions = 0;

  for (const voter of groupSchools) {
    if (voter.id === candidate.id) {
      votesFor += 1;
      voters.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        vote: 'for',
        relation: 100,
        voterMoral: candMoral,
        reason: 'Voto próprio da agremiação candidata.',
      });
      continue;
    }

    const isRival = voter.rivals.includes(candidate.id) || candidate.rivals.includes(voter.id);
    const voterIsMember = council.memberSchoolIds.includes(voter.id);
    const relation = getBilateralDiplomacy(state.schools, voter.id, candidate.id);
    const voterMoral = getSchoolInfluence(voter);

    const favorProb = computeCouncilFavorProbability(
      voter,
      candidate,
      candMoral,
      groupAvgMoral,
      relation,
      council.memberSchoolIds
    );
    const abstainWindow = Math.abs(favorProb - 0.5) < 0.16 ? 0.12 : 0.06;

    const roll = Math.random();
    if (roll < favorProb) {
      votesFor += 1;
      voters.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        vote: 'for',
        relation,
        voterMoral,
        reason:
          relation >= 70
            ? `Aliança diplomática (${relation}/100) garantiu apoio à chapa.`
            : candMoral >= Math.max(70, groupAvgMoral + 5)
              ? `Alta moral da ${candidate.shortName} (${candMoral}/100) pesou a favor.`
              : candidate.historicalTitles >= 3
                ? 'Respeita o peso histórico e a tradição do pavilhão.'
                : 'Apoia a entrada e renovação de diálogo no Conselho.',
      });
    } else if (roll < Math.min(0.98, favorProb + abstainWindow)) {
      abstentions += 1;
      voters.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        vote: 'abstain',
        relation,
        voterMoral,
        reason: 'Manteve neutralidade na votação do grupo.',
      });
    } else {
      votesAgainst += 1;
      voters.push({
        schoolId: voter.id,
        schoolName: voter.shortName,
        vote: 'against',
        relation,
        voterMoral,
        reason: isRival
          ? `Rivalidade direta e relação baixa (${relation}/100) pesaram contra.`
          : candMoral < groupAvgMoral - 6 || candMoral < 48
            ? `Moral insuficiente no grupo (${candMoral}/100 vs média ${groupAvgMoral}).`
            : voterIsMember && voterMoral < candMoral
              ? 'Defendeu a manutenção da própria cadeira no Conselho.'
              : relation < 42
                ? `Distanciamento diplomático (${relation}/100) dificultou o apoio.`
                : 'Considera que a escola precisa ampliar sua moral e articulação.',
      });
    }
  }

  const elected = votesFor > votesAgainst;
  let memberSchoolIds = [...council.memberSchoolIds];
  let replacedSchoolName: string | undefined;

  if (elected && !memberSchoolIds.includes(candidate.id)) {
    if (memberSchoolIds.length >= council.maxSeats) {
      // Substitui o conselheiro de menor consideração política
      const sortedMembers = memberSchoolIds
        .map((id) => state.schools[id])
        .filter((s): s is School => Boolean(s))
        .sort(comparePoliticalStanding);
      const removed = sortedMembers[sortedMembers.length - 1];
      if (removed) {
        replacedSchoolName = removed.shortName;
        memberSchoolIds = memberSchoolIds.filter((id) => id !== removed.id);
      }
    }
    memberSchoolIds.push(candidate.id);
  }

  const result: LeagueCouncilElectionResult = {
    year: state.year,
    divisionId: div.id,
    divisionName: div.shortName,
    candidateSchoolId: candidate.id,
    candidateSchoolName: candidate.shortName,
    candidateMoral: candMoral,
    groupAvgMoral,
    votesFor,
    votesAgainst,
    abstentions,
    elected,
    replacedSchoolName,
    voters,
  };

  const moralDelta = elected ? 3 : votesAgainst >= votesFor + 3 ? -1 : 0;
  const updatedCandidate: School = {
    ...candidate,
    politicalInfluence: Math.max(15, Math.min(100, candMoral + moralDelta)),
  };

  const nextState: GameState = {
    ...state,
    schools: {
      ...state.schools,
      [candidate.id]: updatedCandidate,
    },
    councils: {
      ...state.councils!,
      [leagueId]: {
        ...council,
        memberSchoolIds,
        lastElectionYear: state.year,
        playerAppliedYear: state.year,
        lastElection: result,
      },
    },
    news: [
      {
        id: `news_elec_${state.year}_${leagueId}_${Date.now()}`,
        year: state.year,
        city: div.city,
        type: 'regulation' as const,
        headline: elected
          ? `${candidate.shortName} é aprovada pelo ${div.shortName} para o Conselho da ${league.acronym}!`
          : `Candidatura da ${candidate.shortName} ao Conselho é rejeitada pelo ${div.shortName}`,
        detail: elected
          ? `Aprovada por ${votesFor}×${votesAgainst} (${abstentions} abst.) com moral ${candMoral}/100${replacedSchoolName ? `, assumindo a vaga de ${replacedSchoolName}` : ''}.`
          : `Placar no grupo: ${votesFor} a favor, ${votesAgainst} contra e ${abstentions} abst. (moral ${candMoral}/100, média do grupo ${groupAvgMoral}).`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };

  return { nextState, result };
}

/**
 * Ação de articulação política (lobby / visita institucional) para aumentar a consideração na liga.
 */
export function performPoliticalLobby(
  rawState: GameState,
  schoolId: string,
  cost: number,
  gain: number,
  label: string
): GameState {
  const state = ensureCouncilsState(rawState);
  const school = state.schools[schoolId];
  if (!school) return state;
  if (!state.directorMode && (state.playerRole === 'carnavalesco' || state.playerSchoolId !== schoolId)) {
    return state;
  }
  const currentInf = getSchoolInfluence(school);

  return {
    ...state,
    schools: {
      ...state.schools,
      [schoolId]: {
        ...school,
        budget: school.budget - cost,
        politicalInfluence: Math.min(100, currentInf + gain),
      },
    },
    news: [
      {
        id: `news_lobby_${state.year}_${schoolId}_${Date.now()}`,
        year: state.year,
        city: school.city,
        type: 'regulation' as const,
        headline: `${school.shortName} reforça articulação na liga (${label})`,
        detail: `Consideração política do presidente subiu de ${currentInf} para ${Math.min(100, currentInf + gain)}.`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };
}

/**
 * Conduz a votação oficial em plenária de **Virada de Mesa** ao fim da apuração.
 * Todos os conselheiros votam, mas SOMENTE o presidente da escola MAIS CONSIDERADA
 * da liga tem o poder de decisão final (`approved = topPresidentVote === 'for'`).
 *
 * `playerVote`: opcional; se o jogador for conselheiro, registra seu voto.
 * Se o jogador for o #1 mais considerado (ou directorMode), seu voto DEFINE o resultado!
 */
export function holdViradaDeMesaPlenary(
  rawState: GameState,
  divisionId: DivisionId,
  playerVote?: 'for' | 'against',
  options?: { aiAuto?: boolean }
): { nextState: GameState; voteRecord: LeaguePlenaryVote | null } {
  const state = ensureDivisionFundsState(ensureCouncilsState(rawState));
  const div = state.divisions[divisionId];
  if (!div) return { nextState: state, voteRecord: null };
  // Jurisdição estrita: jogador só pode acionar/votar virada de mesa na SUA própria divisão
  if (!options?.aiAuto && !canPlayerActInDivision(state, divisionId)) {
    return { nextState: state, voteRecord: null };
  }
  const isDone = Boolean(state.apuracaoCompleted[divisionId]) || state.phase === 'offseason';
  if (!isDone) return { nextState: state, voteRecord: null };

  const bigThreatened = getThreatenedBigSchools(state, divisionId);
  const coalitionInfo = findAlliedRelegatedCoalition(state, divisionId);
  const threatenedMap = new Map<string, School>();
  for (const s of [...bigThreatened, ...coalitionInfo.savedTargets]) {
    threatenedMap.set(s.id, s);
  }
  const threatened = Array.from(threatenedMap.values());
  if (threatened.length === 0 && !div.regulation.viradaDeMesaActive) {
    return { nextState: state, voteRecord: null };
  }

  const leagueId = div.leagueId;
  const league = state.leagues[leagueId];
  const council = state.councils![leagueId];
  const topSchool = getTopConsideredCouncilSchool(state, leagueId);

  // Avalia mobilização da Holding Secreta da Elite (presidentes das escolas grandes + presidente da liga + patronos aliados)
  const holdingPlan = evaluateHoldingPlenaryProtection(state, divisionId, threatened);

  // Regra de moral junto à Holding: escolas FORA da Holding só conseguem virada de mesa
  // se tiverem alta moral/diplomacia com os presidentes da Holding (Conselheiros), que decidem seu destino!
  const nonHoldingThreatened = threatened.filter((t) => !holdingPlan.holdingMemberIds.has(t.id));
  const isNonHoldingViradaRequest =
    threatened.length > 0 &&
    holdingPlan.protectedSchoolIds.size === 0 &&
    nonHoldingThreatened.length > 0 &&
    holdingPlan.holdingMemberIds.size > 0;

  const nonHoldingMoralBySchool: Record<string, ReturnType<typeof evaluateHoldingMoralForSchool>> = {};
  for (const s of nonHoldingThreatened) {
    nonHoldingMoralBySchool[s.id] = evaluateHoldingMoralForSchool(state, divisionId, s.id);
  }
  const primaryNonHoldingMoral =
    nonHoldingThreatened.length > 0
      ? nonHoldingThreatened
          .map((s) => nonHoldingMoralBySchool[s.id])
          .sort((a, b) => b.holdingMoralScore - a.holdingMoralScore)[0]
      : null;

  // Avalia previamente o risco de intervenção do Ministério Público (limite estrito de 2 viradas toleradas, TAC, multa de 70% do caixa)
  const mpRisk = holdingPlan.prosecutorAssessment ?? evaluateLeagueProsecutorRisk(state, divisionId);
  // Avalia o peso institucional da escola principal que pede a virada frente à multa de 70% (e risco de caixa negativo +30%)
  const primaryWeight =
    holdingPlan.primaryTargetWeight ??
    (threatened.length > 0
      ? threatened
          .map((t) => evaluateSchoolWeightForHolding(state, divisionId, t.id))
          .sort((a, b) => b.weightScore - a.weightScore)[0]
      : undefined);
  const mpDeterrence =
    (mpRisk.exceedsToleranceLimit
      ? primaryWeight?.worthFacingMp
        ? 0.24
        : 0.56
      : 0) +
    (mpRisk.hasActiveTac ? 0.2 : 0) +
    Math.max(0, (mpRisk.riskScore - 34) * 0.0055);

  const threatenedIds = new Set(threatened.map((s) => s.id));
  const voters = Object.values(state.schools)
    .filter((s) => s.divisionId === divisionId)
    .sort(comparePoliticalStanding);
  if (voters.length === 0) return { nextState: state, voteRecord: null };

  const ballots: LeaguePlenaryBallot[] = [];
  const viradaSpeechSession = createPlenarySpeechSession(state.usedPlenarySpeechHashes);
  const viradaSpeechHashes: string[] = [];
  const alliedCoalitionNames: string[] = [];
  let holdingBlocVotes = 0;
  let holdingCouncilFor = 0;
  let holdingCouncilAgainst = 0;
  let votesFor = 0;
  let votesAgainst = 0;
  let topPresidentVote: 'for' | 'against' = 'against';
  const alreadyBloated = voters.length > div.regulation.targetSchoolCount;

  for (const member of voters) {
    const isTop = Boolean(topSchool && member.id === topSchool.id);
    const isCouncilor = council.memberSchoolIds.includes(member.id);
    const isHoldingMember = holdingPlan.holdingMemberIds.has(member.id);
    const isPlayerMember =
      !options?.aiAuto &&
      !state.directorMode &&
      state.playerSchoolId === member.id &&
      member.divisionId === divisionId &&
      state.playerRole !== 'carnavalesco';
    const isSelfThreatened = threatenedIds.has(member.id);
    const isRivalThreatened = threatened.some(
      (t) => member.rivals.includes(t.id) || t.rivals.includes(member.id)
    );
    const alliedTarget = threatened.find(
      (t) => t.id !== member.id && getBilateralDiplomacy(state.schools, member.id, t.id) >= 68
    );

    const holdingCue = evaluateVoterUnderHoldingInfluence({
      voter: member,
      plan: holdingPlan,
      isRivalThreatened,
      alreadyBloated,
    });

    // Holding pondera o peso da escola requerente frente à punição de 70% do MP (e caixa negativo +30% na caixinha)
    const backOffChance = mpRisk.exceedsToleranceLimit
      ? primaryWeight?.worthFacingMp
        ? 0.42
        : 0.88
      : 0.24;
    const holdingBacksOffForMp =
      holdingCue.overrideVote === 'for' &&
      !isSelfThreatened &&
      (mpRisk.exceedsToleranceLimit || holdingPlan.holdingMpDecision === 'recuar' || mpRisk.riskScore >= 72) &&
      Math.random() < backOffChance;

    let vote: 'for' | 'against';
    let reason: string;

    if (state.directorMode && isTop && playerVote) {
      vote = playerVote;
      reason = 'Decisão soberana registrada pelo Modo Diretor de Liga.';
    } else if (isPlayerMember && playerVote) {
      vote = playerVote;
      reason = 'Voto oficial registrado em plenária pelo seu presidente.';
      if (vote === 'for' && holdingPlan.mobilized && isHoldingMember) {
        holdingBlocVotes += 1;
      }
    } else if (isSelfThreatened) {
      vote = 'for';
      reason = holdingPlan.protectedSchoolIds.has(member.id)
        ? `Defendeu a própria permanência acionando o pacto da ${holdingPlan.codename}.`
        : 'Defendeu a própria permanência na divisão em plenária.';
      if (holdingPlan.mobilized && isHoldingMember) holdingBlocVotes += 1;
    } else if (holdingBacksOffForMp) {
      vote = 'against';
      reason = mpRisk.hasActiveTac
        ? `Recuou após avaliação da ${holdingPlan.codename}: quebra do TAC do ${mpRisk.prosecutorShort} gera anulação imediata e multa de ${PROSECUTOR_FINE_PCT}% do caixa.`
        : mpRisk.exceedsToleranceLimit
          ? primaryWeight?.wouldTurnFundNegative
            ? `Acatou alerta da ${holdingPlan.codename}: peso ${primaryWeight.tierLabel} (${primaryWeight.weightScore}/100) não compensa multa de ${PROSECUTOR_FINE_PCT}% do ${mpRisk.prosecutorShort} que negativaria a conta (+${PROSECUTOR_DEFICIT_SURCHARGE_PCT}% na caixinha).`
            : `Acatou alerta jurídico da ${holdingPlan.codename}: limite de 2 viradas toleradas pelo ${mpRisk.prosecutorShort} esgotado (multa de ${PROSECUTOR_FINE_PCT}% do caixa) — recusou a manobra.`
          : `Temeu intervenção e multa de ${PROSECUTOR_FINE_PCT}% do ${mpRisk.prosecutorShort} (${mpRisk.riskScore}% de risco) e recusou a manobra.`;
    } else if (isNonHoldingViradaRequest && isHoldingMember && primaryNonHoldingMoral) {
      // Presidentes da Holding (Conselheiros) avaliam a moral/diplomacia da escola de fora e decidem seu destino!
      const bestTarget = nonHoldingThreatened
        .map((t) => ({
          school: t,
          dip: getBilateralDiplomacy(state.schools, member.id, t.id),
          moral: nonHoldingMoralBySchool[t.id],
        }))
        .sort((a, b) => b.dip - a.dip)[0];
      const dipWithTarget = bestTarget?.dip ?? 50;
      const combMoral = bestTarget?.moral.holdingMoralScore ?? primaryNonHoldingMoral.holdingMoralScore;
      const targetName = bestTarget?.school.shortName ?? 'a postulante';

      let holdingAcceptProb = 0.08;
      if (isRivalThreatened) {
        holdingAcceptProb = 0.05;
      } else if (combMoral >= 74 && dipWithTarget >= 68) {
        holdingAcceptProb = 0.84;
      } else if (combMoral >= 64 && dipWithTarget >= 60) {
        holdingAcceptProb = 0.62;
      } else if (combMoral >= 55 && dipWithTarget >= 54) {
        holdingAcceptProb = 0.34;
      } else {
        holdingAcceptProb = 0.1;
      }
      holdingAcceptProb = Math.max(
        0.04,
        Math.min(0.92, holdingAcceptProb - mpDeterrence * 0.7 - (alreadyBloated ? 0.18 : 0))
      );

      vote = Math.random() < holdingAcceptProb ? 'for' : 'against';
      reason =
        vote === 'for'
          ? `Conselheiro da ${holdingPlan.codename}: concedeu clemência a ${targetName} pela alta moral (${combMoral}/100) e diplomacia (${dipWithTarget}/100) com a cúpula.`
          : isRivalThreatened
            ? `Conselheiro da ${holdingPlan.codename}: vetou a salvação da rival ${targetName}.`
            : `Conselheiro da ${holdingPlan.codename}: barrou a virada de mesa — ${targetName} não tem moral/diplomacia suficiente (${combMoral}/100 · dipl. ${dipWithTarget}/100) junto à Holding.`;
    } else if (holdingCue.overrideVote) {
      vote = holdingCue.overrideVote;
      reason =
        holdingCue.reason ??
        (vote === 'for'
          ? `Alinhado ao bloco de proteção da ${holdingPlan.codename}.`
          : `Resistiu à articulação de bastidores da ${holdingPlan.codename}.`);
      if (vote === 'for' && holdingCue.isBlocVote) {
        holdingBlocVotes += 1;
      }
    } else if (alliedTarget && !isRivalThreatened) {
      const relVal = getBilateralDiplomacy(state.schools, member.id, alliedTarget.id);
      const allyProb = Math.max(
        0.16,
        Math.min(
          0.95,
          (relVal >= 80 ? 0.92 : 0.8) + Math.max(0, holdingCue.probModifier * 0.4) - mpDeterrence * 0.85
        )
      );
      vote = Math.random() < allyProb ? 'for' : 'against';
      if (vote === 'for') {
        alliedCoalitionNames.push(member.shortName);
        reason = `Coirmã aliada (${relVal}/100): uniu-se em bloco para salvar ${alliedTarget.shortName} da queda.`;
      } else {
        reason =
          mpRisk.riskScore >= 52
            ? `Apesar da amizade com ${alliedTarget.shortName}, temeu intervenção e multa do ${mpRisk.prosecutorShort} (${mpRisk.riskScore}%).`
            : `Apesar da amizade com ${alliedTarget.shortName}, temeu o rebaixamento compensatório no ano seguinte.`;
      }
    } else if (isRivalThreatened) {
      vote = 'against';
      reason = 'Votou contra por rivalidade direta e defesa do mérito de pista.';
    } else {
      const maxTitles = Math.max(...threatened.map((t) => t.historicalTitles), 0);
      const maxPrestige = Math.max(...threatened.map((t) => t.prestige), 60);
      const maxInfluence = Math.max(...threatened.map((t) => getSchoolInfluence(t)), 55);
      const prestigeLift = Math.max(0, (maxPrestige - 74) * 0.008) + Math.max(0, (maxInfluence - 70) * 0.008);

      // Cálculo estratégico inteligente: risco da zona de corte ampliada no Carnaval seguinte!
      const divResults = state.currentResults[divisionId] ?? [];
      const memberRank = divResults.find((r) => r.schoolId === member.id)?.rank ?? member.lastRank;
      const targetCap = div.regulation.targetSchoolCount || voters.length;
      const lowerDivId = getLowerDivisionId(div);
      const incomingNext = lowerDivId
        ? (state.divisions[lowerDivId]?.regulation.promotionCount ?? 1)
        : 1;
      const nextSize = voters.length + incomingNext;
      const nextRel = Math.max(1, nextSize + incomingNext - targetCap);
      const nextCutoff = Math.max(3, nextSize - nextRel + 1);
      const fearsExpandedCut = memberRank >= Math.max(4, nextCutoff - 2);

      const primaryThreatened = threatened[0];
      const minutesMem = evaluatePlenaryMinutesMemory(
        state,
        leagueId,
        member.id,
        primaryThreatened?.id
      );

      const saveProb = Math.max(
        0.04,
        Math.min(
          0.88,
          0.24 +
            maxTitles * 0.018 +
            prestigeLift +
            (member.historicalTitles > 0 ? 0.06 : 0) +
            holdingCue.probModifier +
            minutesMem.probDelta -
            mpDeterrence -
            (alreadyBloated ? 0.24 : 0) -
            (fearsExpandedCut ? 0.22 : 0)
        )
      );
      vote = Math.random() < saveProb ? 'for' : 'against';
      reason =
        vote === 'for'
          ? minutesMem.probDelta >= 0.08 && minutesMem.reason
            ? minutesMem.reason
            : holdingCue.probModifier > 0.05 && holdingCue.reason
              ? holdingCue.reason
              : 'Argumentou que a queda de uma escola de grande prestígio prejudicaria o espetáculo e as cotas comerciais.'
          : minutesMem.probDelta <= -0.08 && minutesMem.reason
            ? minutesMem.reason
            : mpRisk.hasActiveTac
              ? `Votou contra para não violar o TAC do ${mpRisk.prosecutorShort} e evitar multa pesada na caixinha.`
              : mpRisk.riskScore >= 52
                ? `Votou contra diante do risco ${mpRisk.alertLevel} no ${mpRisk.prosecutorShort} (${mpRisk.riskScore}%) e ameaça de multa de ${PROSECUTOR_FINE_PCT}% do caixa.`
                : holdingCue.probModifier < -0.1 && holdingCue.reason
                  ? holdingCue.reason
                  : alreadyBloated
                    ? `Contra inchar ainda mais o grupo (${voters.length}/${targetCap}) e provocar queda de ${nextRel} escolas em ${state.year + 1}.`
                    : fearsExpandedCut
                      ? `Temeu ficar na zona de corte ampliada em ${state.year + 1} (cairão ${nextRel} escolas, do ${nextCutoff}º ao ${nextSize}º).`
                      : 'Defendeu o cumprimento rigoroso do regulamento e a credibilidade da liga.';
    }

    if (vote === 'for') votesFor += 1;
    else votesAgainst += 1;
    if (isHoldingMember) {
      if (vote === 'for') holdingCouncilFor += 1;
      else holdingCouncilAgainst += 1;
    }
    if (isTop) topPresidentVote = vote;

    let finalReason = reason;
    if (!isPlayerMember && !(state.directorMode && isTop && playerVote)) {
      const uniqueSpeech = generateUniquePlenarySpeech(
        {
          scenario: vote === 'for' ? 'virada_for' : 'virada_against',
          school: member,
          division: div,
          year: state.year,
          proposerName: threatened[0]?.shortName,
          vote,
          salt: `virada_${divisionId}_${member.id}_${vote}`,
        },
        viradaSpeechSession
      );
      viradaSpeechHashes.push(uniqueSpeech.hash);
      const tacticalTag = isSelfThreatened
        ? '[Defesa Própria]'
        : holdingBacksOffForMp
          ? `[Alerta ${mpRisk.prosecutorShort}]`
          : isHoldingMember && (holdingPlan.mobilized || isNonHoldingViradaRequest)
            ? `[${holdingPlan.codename}]`
            : alliedTarget && vote === 'for'
              ? `[Coirmã Aliada]`
              : isRivalThreatened
                ? '[Rivalidade]'
                : '';
      finalReason = tacticalTag ? `${tacticalTag} ${uniqueSpeech.text}` : uniqueSpeech.text;
    }

    ballots.push({
      schoolId: member.id,
      schoolName: member.shortName,
      presidentName: getSchoolPresidentName(member),
      vote,
      isTopPresident: isTop,
      isCouncilor: isHoldingMember || isCouncilor,
      isHoldingMember,
      reason: finalReason,
    });
  }

  // Se a virada foi pedida por escola FORA da Holding, os Conselheiros (presidentes da Holding) decidem seu destino!
  const holdingCouncilTotal = holdingCouncilFor + holdingCouncilAgainst;
  const holdingVetoedNonHolding =
    isNonHoldingViradaRequest &&
    holdingCouncilTotal > 0 &&
    holdingCouncilFor <= holdingCouncilAgainst;

  // PALAVRA FINAL DO PRESIDENTE DA LIGA (considera placar + relação + blindagem da Holding + risco no MP)
  const presFinal = evaluateLeaguePresidentFinalSay(state, leagueId, {
    votesFor: holdingVetoedNonHolding ? Math.min(votesFor, votesAgainst - 1) : votesFor,
    votesAgainst: holdingVetoedNonHolding ? Math.max(votesAgainst, votesFor + 1) : votesAgainst,
    beneficiarySchoolIds: [
      ...threatened.map((s) => s.id),
      ...coalitionInfo.coalitionSchools.slice(0, 3).map((s) => s.id),
    ],
    isViradaDeMesa: true,
    directorAutoApprove: Boolean(state.directorMode && playerVote === 'for'),
    holdingShieldBonus: holdingPlan.mobilized
      ? holdingPlan.presidentShieldBonus
      : isNonHoldingViradaRequest && !holdingVetoedNonHolding && primaryNonHoldingMoral?.hasSufficientMoral
        ? 8
        : 0,
    holdingCodename: holdingPlan.mobilized ? holdingPlan.codename : undefined,
    mpRiskScore: mpRisk.riskScore,
    mpHasActiveTac: mpRisk.hasActiveTac,
    mpOfficeShort: mpRisk.prosecutorShort,
  });

  const approvedByLeague =
    state.directorMode && playerVote
      ? playerVote === 'for'
      : holdingVetoedNonHolding
        ? false
        : presFinal.approved;
  const savedNames = threatened.map((s) => s.shortName).join(', ');
  const coalitionTxt =
    alliedCoalitionNames.length > 0
      ? ` Coalizão de coirmãs aliadas: ${alliedCoalitionNames.slice(0, 4).join(', ')}.`
      : '';
  const holdingTxt = holdingPlan.mobilized
    ? ` ${holdingPlan.codename} atuou com ${holdingBlocVotes} voto(s) em bloco.`
    : isNonHoldingViradaRequest && holdingCouncilTotal > 0
      ? ` Decisão dos Conselheiros da ${holdingPlan.codename}: ${holdingCouncilFor}×${holdingCouncilAgainst} (moral ${primaryNonHoldingMoral?.holdingMoralScore ?? 50}/100).`
      : '';

  let voteRecord: LeaguePlenaryVote = {
    id: `plenary_${state.year}_${divisionId}_${Date.now()}`,
    year: state.year,
    leagueId,
    divisionId,
    type: 'virada_de_mesa',
    title: `Virada de Mesa · ${div.shortName} (${state.year})`,
    summary: approvedByLeague
      ? `APROVADA (${votesFor}×${votesAgainst}) — ${savedNames} salva(s) do rebaixamento.${holdingTxt}${coalitionTxt} ${presFinal.note}`
      : holdingVetoedNonHolding
        ? `BARRADA PELA HOLDING (${holdingCouncilFor}×${holdingCouncilAgainst} entre os Conselheiros · plenária ${votesFor}×${votesAgainst}) — Sem moral suficiente junto à ${holdingPlan.codename}, ${savedNames} teve o rebaixamento mantido.`
        : `${presFinal.decision === 'vetoed' && votesFor > votesAgainst ? 'VETADA PELO PRESIDENTE' : 'REJEITADA'} (${votesFor}×${votesAgainst}) — Rebaixamento mantido.${holdingTxt}${coalitionTxt} ${presFinal.note}`,
    votesFor,
    votesAgainst,
    decidedBySchoolId: topSchool?.id ?? voters[0].id,
    decidedBySchoolName: league.acronym,
    decidedByPresidentName: presFinal.presidentName,
    topPresidentVote: approvedByLeague ? 'for' : 'against',
    presidentDecision: holdingVetoedNonHolding ? 'vetoed' : presFinal.decision,
    presidentName: presFinal.presidentName,
    presidentRelation: presFinal.relation,
    presidentNote: holdingVetoedNonHolding
      ? `Os Conselheiros da ${holdingPlan.codename} votaram ${holdingCouncilFor}×${holdingCouncilAgainst} e barraram a virada de mesa por falta de moral/diplomacia com o núcleo.`
      : presFinal.note,
    alliedCoalitionNames: alliedCoalitionNames.length > 0 ? alliedCoalitionNames : undefined,
    holdingMobilized: holdingPlan.mobilized || isNonHoldingViradaRequest,
    holdingCodename: holdingPlan.codename,
    holdingProtectedSchools: holdingPlan.mobilized ? holdingPlan.protectedSchoolNames : undefined,
    holdingBlocVotes: holdingPlan.mobilized ? holdingBlocVotes : holdingCouncilFor,
    holdingProtectionSummary: holdingPlan.mobilized
      ? holdingPlan.summary
      : isNonHoldingViradaRequest
        ? `Escolas fora da Holding dependem de alta moral e voto dos Conselheiros da ${holdingPlan.codename} (${holdingCouncilFor}×${holdingCouncilAgainst} · moral ${primaryNonHoldingMoral?.holdingMoralScore ?? 50}/100).`
        : undefined,
    mpRiskScore: mpRisk.riskScore,
    mpRiskLevel: mpRisk.alertLevel,
    approved: approvedByLeague,
    ballots,
  };

  let afterDecision = state;
  const currentlyActive = Boolean(state.divisions[divisionId].regulation.viradaDeMesaActive);
  if (approvedByLeague && !currentlyActive) {
    afterDecision = toggleViradaDeMesa(state, divisionId);
  } else if (!approvedByLeague && currentlyActive) {
    afterDecision = toggleViradaDeMesa(state, divisionId);
  }

  let nextState: GameState = {
    ...afterDecision,
    usedPlenarySpeechHashes: [
      ...viradaSpeechHashes,
      ...(afterDecision.usedPlenarySpeechHashes ?? []),
    ].slice(0, 600),
    councils: {
      ...afterDecision.councils!,
      [leagueId]: {
        ...afterDecision.councils![leagueId],
        plenaryHistory: prunePlenaryHistory(
          [voteRecord, ...afterDecision.councils![leagueId].plenaryHistory],
          state.year
        ),
      },
    },
    news: [
      {
        id: `news_plenary_${state.year}_${divisionId}_${Date.now()}`,
        year: state.year,
        city: div.city,
        type: 'regulation' as const,
        headline: approvedByLeague
          ? holdingPlan.mobilized
            ? `Bastidores da ${league.acronym}: ${holdingPlan.codename} e ${presFinal.presidentName} salvam ${savedNames}!`
            : `Plenária ${league.acronym}: ${presFinal.presidentName} sanciona virada de mesa (${savedNames})!`
          : `Plenária ${league.acronym}: ${presFinal.presidentName} barra virada de mesa`,
        detail: `${voteRecord.summary}`,
      },
      ...afterDecision.news,
    ].slice(0, 60),
  };

  nextState = recordPresidentDecisionStats(nextState, leagueId, presFinal.decision);
  nextState = recordHoldingPlenaryOutcome(
    nextState,
    leagueId,
    holdingPlan,
    approvedByLeague,
    votesFor,
    votesAgainst
  );

  // INTERVENÇÃO DO MINISTÉRIO PÚBLICO: avalia excesso de viradas de mesa logo após aprovação!
  if (approvedByLeague) {
    const mpOutcome = evaluateAndApplyProsecutorIntervention(nextState, divisionId, {
      sourceType: 'virada_plenary',
      savedSchoolNames: threatened.map((s) => s.shortName),
      riskBeforeVote: mpRisk,
    });
    nextState = ensureDivisionFundsState(mpOutcome.nextState);
    if (mpOutcome.intervened && mpOutcome.record) {
      const mpRec = mpOutcome.record;
      const deficitNotice =
        mpRec.fundBalanceAfter < 0
          ? ` Saldo da caixinha ficou NEGATIVO (contribuição +${PROSECUTOR_DEFICIT_SURCHARGE_PCT}%).`
          : '';
      voteRecord = {
        ...voteRecord,
        approved: !mpRec.annulledDecision,
        mpIntervention: mpRec,
        summary: mpRec.annulledDecision
          ? `ANULADA PELO ${mpRisk.prosecutorShort} — A liga aprovou (${votesFor}×${votesAgainst}), mas o Ministério Público interveio, anulou a virada de mesa, restabeleceu o rebaixamento e aplicou multa de ${mpRec.finePct}% do caixa!${deficitNotice}`
          : `APROVADA (${votesFor}×${votesAgainst}) COM MULTA DO ${mpRisk.prosecutorShort} (${mpRec.finePct}%) — ${savedNames} salva(s), porém a liga sofreu multa e TAC até ${state.year + 3}.${deficitNotice}`,
      };
      nextState = {
        ...nextState,
        councils: {
          ...nextState.councils!,
          [leagueId]: {
            ...nextState.councils![leagueId],
            plenaryHistory: nextState.councils![leagueId].plenaryHistory.map((v) =>
              v.id === voteRecord.id ? voteRecord : v
            ),
          },
        },
      };
    }
  }

  return { nextState, voteRecord };
}

const DISCARD_LABELS: Record<DivisionRegulation['discardRule'], string> = {
  lowest: 'menor nota',
  highest_and_lowest: 'maior e menor',
  none: 'sem descarte',
};

export interface EffectiveParadeLimits {
  minParadeMinutes: number;
  maxParadeMinutes: number;
  minAlegorias: number;
  maxAlegorias: number;
  maxAllowedAlegoriasByBudget: number;
}

/**
 * Calcula os limites efetivos de tempo de desfile e número de alegorias (3 a 8)
 * conforme o grupo (divisão) e o saldo atual do caixa (caixinha) da liga.
 */
export function getEffectiveParadeLimits(
  div: {
    city: CityId;
    tier: number;
    baseBudget: number;
    regulation: DivisionRegulation;
  },
  leagueFundBalance?: number,
  healthyTarget?: number
): EffectiveParadeLimits {
  const defaultMinMin =
    div.tier === 1 ? (div.city === 'RJ' ? 60 : 55) : div.tier === 2 ? 45 : div.tier === 3 ? 35 : 30;
  const defaultMaxMin =
    div.tier === 1 ? (div.city === 'RJ' ? 70 : 65) : div.tier === 2 ? 55 : div.tier === 3 ? 45 : 40;

  const baseTierMaxAleg =
    div.tier === 1 ? 6 : div.tier === 2 ? 5 : div.tier === 3 ? 4 : 3;

  // Caixa da liga libera até 8 alegorias nos grupos mais fortes ou com superávit robusto
  let budgetBonus = 0;
  if (typeof leagueFundBalance === 'number') {
    const ref = Math.max(1, healthyTarget ?? div.baseBudget * 1.4);
    const ratio = leagueFundBalance / ref;
    if (ratio >= 1.35) budgetBonus = 2;
    else if (ratio >= 0.95) budgetBonus = 1;
    else if (ratio < 0.35 && div.tier >= 2) budgetBonus = -1;
  }

  const maxAllowedAlegoriasByBudget = Math.max(
    3,
    Math.min(8, baseTierMaxAleg + budgetBonus)
  );
  const defaultMinAleg = Math.max(3, Math.min(maxAllowedAlegoriasByBudget, div.tier === 1 ? 5 : div.tier === 2 ? 4 : 3));
  const defaultMaxAleg = Math.max(defaultMinAleg, Math.min(8, div.tier === 1 ? 6 : div.tier === 2 ? 5 : 4));

  const minAleg = Math.max(3, Math.min(8, div.regulation.minAlegorias ?? defaultMinAleg));
  const maxAleg = Math.max(minAleg, Math.min(8, div.regulation.maxAlegorias ?? defaultMaxAleg));

  return {
    minParadeMinutes: div.regulation.minParadeMinutes ?? defaultMinMin,
    maxParadeMinutes: div.regulation.maxParadeMinutes ?? defaultMaxMin,
    minAlegorias: minAleg,
    maxAlegorias: maxAleg,
    maxAllowedAlegoriasByBudget,
  };
}

export function summarizeRegulationChanges(
  current: DivisionRegulation,
  proposed: DivisionRegulation,
  city: CityId
): string[] {
  const changes: string[] = [];
  if (current.targetSchoolCount !== proposed.targetSchoolCount) {
    changes.push(`Escolas: ${current.targetSchoolCount} → ${proposed.targetSchoolCount}`);
  }
  if (current.promotionCount !== proposed.promotionCount) {
    changes.push(`Acesso: ${current.promotionCount} → ${proposed.promotionCount}`);
  }
  if (!current.viradaDeMesaActive && current.relegationCount !== proposed.relegationCount) {
    changes.push(`Descenso: ${current.relegationCount} → ${proposed.relegationCount}`);
  }
  if (current.judgeCount !== proposed.judgeCount) {
    changes.push(`Jurados/quesito: ${current.judgeCount} → ${proposed.judgeCount}`);
  }
  if (current.discardRule !== proposed.discardRule) {
    changes.push(
      `Descarte: ${DISCARD_LABELS[current.discardRule]} → ${DISCARD_LABELS[proposed.discardRule]}`
    );
  }
  if (current.paradeNights !== proposed.paradeNights) {
    changes.push(`Noites: ${current.paradeNights} → ${proposed.paradeNights}`);
  }
  if (current.orderMethod !== proposed.orderMethod) {
    changes.push(
      `Ordem: ${proposed.orderMethod === 'draw' ? 'Sorteio' : 'Classificação anterior'}`
    );
  }
  if (
    proposed.minParadeMinutes !== undefined &&
    proposed.maxParadeMinutes !== undefined &&
    (current.minParadeMinutes !== proposed.minParadeMinutes ||
      current.maxParadeMinutes !== proposed.maxParadeMinutes)
  ) {
    const curLabel =
      current.minParadeMinutes && current.maxParadeMinutes
        ? `${current.minParadeMinutes}–${current.maxParadeMinutes} min`
        : 'padrão';
    changes.push(
      `Tempo de desfile: ${curLabel} → ${proposed.minParadeMinutes}–${proposed.maxParadeMinutes} min`
    );
  }
  if (
    proposed.minAlegorias !== undefined &&
    proposed.maxAlegorias !== undefined &&
    (current.minAlegorias !== proposed.minAlegorias ||
      current.maxAlegorias !== proposed.maxAlegorias)
  ) {
    const curLabel =
      current.minAlegorias && current.maxAlegorias
        ? `${current.minAlegorias}–${current.maxAlegorias} carros`
        : 'padrão';
    changes.push(
      `Alegorias: ${curLabel} → ${proposed.minAlegorias}–${proposed.maxAlegorias} carros`
    );
  }
  if (current.readingOrder.join(',') !== proposed.readingOrder.join(',')) {
    const last = proposed.readingOrder[proposed.readingOrder.length - 1];
    changes.push(`Leitura alterada (último: ${getQuesitoLabel(last, city)})`);
  }
  if (current.tiebreakerOrder.join(',') !== proposed.tiebreakerOrder.join(',')) {
    changes.push(`Desempate alterado (1º: ${getQuesitoLabel(proposed.tiebreakerOrder[0], city)})`);
  }
  return changes;
}

function getGroupStats(groupSchools: School[]) {
  const n = Math.max(1, groupSchools.length);
  const avgMoral = groupSchools.reduce((acc, s) => acc + getSchoolInfluence(s), 0) / n;
  const avgRevenue = groupSchools.reduce((acc, s) => acc + s.annualRevenue, 0) / n;
  const sortedByBudget = [...groupSchools].sort(
    (a, b) => a.annualRevenue + a.budget * 0.25 - (b.annualRevenue + b.budget * 0.25)
  );
  const lowBudgetIds = new Set(
    sortedByBudget.slice(0, Math.max(2, Math.ceil(n * 0.38))).map((s) => s.id)
  );
  const sortedByMoral = [...groupSchools].sort(
    (a, b) => getSchoolInfluence(a) - getSchoolInfluence(b)
  );
  const lowMoralIds = new Set(
    sortedByMoral.slice(0, Math.max(2, Math.ceil(n * 0.38))).map((s) => s.id)
  );
  return { avgMoral, avgRevenue, lowBudgetIds, lowMoralIds, n };
}

export function classifySchoolProfileInGroup(
  school: School,
  groupSchools: School[],
  state: GameState
): ManifestationProfileTag | undefined {
  const { lowBudgetIds, lowMoralIds, n } = getGroupStats(groupSchools);
  const ob = state.divisionFunds?.[school.divisionId]?.obligations[school.id];
  if (school.financialCrisis && !school.financialCrisis.settled) return 'Em crise';
  if (school.lastSeasonMovement === 'promoted') return 'Recém-promovida';
  if (school.lastRank >= Math.max(2, n - Math.max(2, Math.ceil(n * 0.28)))) {
    return 'Risco de queda';
  }
  if (ob?.tierLabel === 'Cota Básica' || lowBudgetIds.has(school.id) || school.budget < 0) {
    return 'Menor caixa';
  }
  if (lowMoralIds.has(school.id)) return 'Menor peso';
  return undefined;
}

export interface CaixinhaAccessRelegationBounds {
  balance: number;
  healthyTarget: number;
  fundRatio: number;
  status: 'superavit' | 'equilibrada' | 'apertada' | 'critica';
  statusLabel: string;
  minPromotion: number;
  maxPromotion: number;
  minRelegation: number;
  maxRelegation: number;
  recommendation: string;
}

/**
 * Calcula os limites regulamentares de Acesso (sobem) e Descenso (caem) que uma divisão
 * pode votar diretamente em plenária de acordo com o saldo atual da Caixinha da Liga.
 */
export function evaluateCaixinhaAccessRelegationBounds(
  state: GameState,
  divisionId: DivisionId
): CaixinhaAccessRelegationBounds {
  const div = state.divisions[divisionId];
  if (!div) {
    return {
      balance: 0,
      healthyTarget: 1,
      fundRatio: 1,
      status: 'equilibrada',
      statusLabel: 'Equilibrada',
      minPromotion: 0,
      maxPromotion: 2,
      minRelegation: 0,
      maxRelegation: 2,
      recommendation: 'Caixinha equilibrada para votação de acesso e descenso.',
    };
  }

  const fund = state.divisionFunds?.[divisionId];
  const balance = fund?.balance ?? div.baseBudget * 1.6;
  const healthyTarget = Math.max(1, fund?.healthyTarget ?? div.baseBudget * 1.6);
  const fundRatio = balance / healthyTarget;
  const isTopTier = div.tier === 1;
  const isBottomTier = div.tier === (div.city === 'RJ' ? 5 : 8);
  const groupCount = Math.max(
    4,
    Object.values(state.schools).filter((s) => s.divisionId === divisionId).length
  );
  // Regra oficial: acesso/descenso de 2+ escolas só existe em divisões com 13 ou mais participantes;
  // em divisões com 12 ou menos escolas, sobe e cai sempre apenas 1!
  const allowsMultiSlot = groupCount >= REGULATION_ACCESS_REL_MIN_SCHOOLS;
  const safetyCap = allowsMultiSlot ? Math.max(1, Math.min(4, Math.floor(groupCount / 3))) : 1;

  let status: CaixinhaAccessRelegationBounds['status'];
  let statusLabel: string;
  let maxSlots: number;
  let recommendation: string;

  if (fundRatio >= 1.15) {
    status = 'superavit';
    statusLabel = 'Superavitária';
    maxSlots = allowsMultiSlot ? Math.min(4, safetyCap) : 1;
    recommendation = allowsMultiSlot
      ? `Caixinha forte (${Math.round(fundRatio * 100)}% da meta) sustenta até ${maxSlots} vagas de acesso/descenso com alta rotatividade competitiva.`
      : `Caixinha forte (${Math.round(fundRatio * 100)}% da meta), mas como o grupo tem ${groupCount} escolas (≤ 12), acesso e descenso ficam fixos em 1 vaga.`;
  } else if (fundRatio >= 0.78) {
    status = 'equilibrada';
    statusLabel = 'Equilibrada';
    maxSlots = allowsMultiSlot ? Math.min(3, safetyCap) : 1;
    recommendation = allowsMultiSlot
      ? `Caixinha equilibrada (${Math.round(fundRatio * 100)}% da meta) comporta de 1 a ${maxSlots} vagas de acesso/descenso sem pressionar o rateio.`
      : `Caixinha equilibrada (${Math.round(fundRatio * 100)}% da meta); com ${groupCount} escolas (≤ 12), sobe e cai apenas 1 agremiação.`;
  } else if (fundRatio >= 0.42) {
    status = 'apertada';
    statusLabel = 'Apertada';
    maxSlots = allowsMultiSlot ? Math.min(2, safetyCap) : 1;
    recommendation = allowsMultiSlot
      ? `Caixinha apertada (${Math.round(fundRatio * 100)}% da meta) limita o regulamento a no máximo ${maxSlots} vagas para conter riscos financeiros.`
      : `Caixinha apertada (${Math.round(fundRatio * 100)}% da meta); acesso e descenso fixos em 1 vaga (≤ 12 escolas).`;
  } else {
    status = 'critica';
    statusLabel = 'Crítica';
    maxSlots = 1;
    recommendation = `Caixinha em nível crítico (${Math.round(fundRatio * 100)}% da meta): teto restrito a 1 vaga até a recuperação do fundo da liga.`;
  }

  return {
    balance,
    healthyTarget,
    fundRatio,
    status,
    statusLabel,
    minPromotion: isTopTier ? 0 : 1,
    maxPromotion: isTopTier ? 0 : maxSlots,
    minRelegation: isBottomTier ? 0 : 1,
    maxRelegation: isBottomTier ? 0 : maxSlots,
    recommendation,
  };
}

/** Quantidade mínima de escolas no grupo para liberar Acesso e Descenso de 2 ou mais escolas (≤ 12 = sempre 1 sobe / 1 cai) */
export const REGULATION_ACCESS_REL_MIN_SCHOOLS = 13;

/** Limites oficiais de tamanho das divisões: todas as divisões têm liberdade para propor de 8 até 18 escolas (ou reduzir de 18 até 8) */
export const GROUP_SIZE_MIN_SCHOOLS = 8;
export const GROUP_SIZE_MAX_SCHOOLS = 18;
export const GROUP_SIZE_FREE_THRESHOLD = 8;

export type GroupSizeAdjustmentMode = 'gradual' | 'free';

export interface DivisionRegulationEligibility {
  currentSchoolCount: number;
  targetSchoolCount: number;
  canEditAccessRelegation: boolean;
  canEditGroupSize: boolean;
  canEditGroupSizeGradually: boolean;
  canEditGroupSizeFreely: boolean;
  groupSizeMode: GroupSizeAdjustmentMode;
  minTargetSchools: number;
  maxTargetSchools: number;
  allowedSizeOptions: number[];
  /** Alias mantido por compatibilidade com componentes existentes */
  gradualSizeOptions: number[];
}

/**
 * Define quais regras de Acesso, Descenso e Quantidade de Participantes podem ser propostas em plenária:
 * - Acesso e Descenso de 2+ escolas: permitidos APENAS em divisões com 13 ou mais participantes;
 *   em divisões com 12 escolas ou menos, sobe e cai sempre apenas 1 agremiação.
 * - Tamanho da divisão (8 a 18 escolas): TODAS as divisões têm liberdade total para propor
 *   aumentar de 8 até 18 escolas ou reduzir de 18 até 8 escolas em plenária.
 */
export function getDivisionRegulationEligibility(
  state: GameState,
  divisionId: DivisionId
): DivisionRegulationEligibility {
  const div = state.divisions[divisionId];
  const currentSchoolCount = Object.values(state.schools).filter(
    (s) => s.divisionId === divisionId
  ).length;
  const targetSchoolCount =
    div?.regulation.targetSchoolCount ?? Math.max(GROUP_SIZE_MIN_SCHOOLS, currentSchoolCount);
  const canEditAccessRelegation = currentSchoolCount >= REGULATION_ACCESS_REL_MIN_SCHOOLS;
  const groupSizeMode: GroupSizeAdjustmentMode = 'free';
  const canEditGroupSize = true;
  const canEditGroupSizeGradually = false;
  const canEditGroupSizeFreely = true;

  const minTargetSchools = GROUP_SIZE_MIN_SCHOOLS;
  const maxTargetSchools = GROUP_SIZE_MAX_SCHOOLS;

  const opts = new Set<number>([targetSchoolCount]);
  for (let n = minTargetSchools; n <= maxTargetSchools; n++) {
    opts.add(n);
  }
  const allowedSizeOptions = Array.from(opts).sort((a, b) => a - b);

  return {
    currentSchoolCount,
    targetSchoolCount,
    canEditAccessRelegation,
    canEditGroupSize,
    canEditGroupSizeGradually,
    canEditGroupSizeFreely,
    groupSizeMode,
    minTargetSchools,
    maxTargetSchools,
    allowedSizeOptions,
    gradualSizeOptions: allowedSizeOptions,
  };
}

/**
 * Gera manifestações oficiais das escolas com menos condições financeiras, menor peso
 * político, recém-promovidas, em crise ou com risco de rebaixamento reagindo a uma
 * proposta de mudança no regulamento do grupo.
 */
export function buildRegulationManifestations(
  state: GameState,
  divisionId: DivisionId,
  proposed: DivisionRegulation,
  proposerSchoolId?: string | null
): RegulationManifestation[] {
  const div = state.divisions[divisionId];
  if (!div) return [];
  const current = div.regulation;
  const changes = summarizeRegulationChanges(current, proposed, div.city);
  if (changes.length === 0) return [];

  const groupSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  const vulnerable = groupSchools
    .filter((s) => s.id !== proposerSchoolId)
    .map((s) => ({
      school: s,
      tag: classifySchoolProfileInGroup(s, groupSchools, state),
    }))
    .filter((x): x is { school: School; tag: ManifestationProfileTag } => Boolean(x.tag));

  if (vulnerable.length === 0) return [];

  const moreSchools = proposed.targetSchoolCount > current.targetSchoolCount;
  const fewerSchools = proposed.targetSchoolCount < current.targetSchoolCount;
  const morePromotion = div.tier > 1 && proposed.promotionCount > current.promotionCount;
  const lessPromotion = div.tier > 1 && proposed.promotionCount < current.promotionCount;
  const moreRelegation = !current.viradaDeMesaActive && proposed.relegationCount > current.relegationCount;
  const lessRelegation = !current.viradaDeMesaActive && proposed.relegationCount < current.relegationCount;
  const losesDraw = current.orderMethod === 'draw' && proposed.orderMethod === 'previous_rank';
  const gainsDraw = current.orderMethod === 'previous_rank' && proposed.orderMethod === 'draw';
  const removesDiscard = current.discardRule !== 'none' && proposed.discardRule === 'none';
  const moreJudges = proposed.judgeCount > current.judgeCount;
  const fewerJudges = proposed.judgeCount < current.judgeCount;
  const fewerNights = proposed.paradeNights < current.paradeNights;
  const moreNights = proposed.paradeNights > current.paradeNights;
  const orderChanged =
    current.readingOrder.join(',') !== proposed.readingOrder.join(',') ||
    current.tiebreakerOrder.join(',') !== proposed.tiebreakerOrder.join(',');

  // Prioriza diversidade de perfis (máx. 4 manifestações concisas)
  const sorted = [...vulnerable].sort((a, b) => {
    const prio: Record<ManifestationProfileTag, number> = {
      'Em crise': 0,
      'Risco de queda': 1,
      'Recém-promovida': 2,
      'Menor caixa': 3,
      'Menor peso': 4,
    };
    const diff = prio[a.tag] - prio[b.tag];
    if (diff !== 0) return diff;
    return getSchoolInfluence(a.school) - getSchoolInfluence(b.school);
  });

  const picked = sorted.slice(0, Math.min(4, sorted.length));
  const proposerName = proposerSchoolId ? state.schools[proposerSchoolId]?.shortName : 'a plenária';
  const speechSession = createPlenarySpeechSession(state.usedPlenarySpeechHashes);

  return picked.map(({ school, tag }, idx) => {
    const pres = getSchoolPresidentName(school);
    let stance: RegulationManifestation['stance'] = 'concern';
    let scenario: PlenarySpeechScenario = 'regulation_general';

    if (fewerSchools) {
      stance = 'protest';
      scenario = 'regulation_expansion';
    } else if (moreSchools) {
      stance = 'support';
      scenario = 'regulation_expansion';
    } else if (moreRelegation && (idx % 2 === 0 || !morePromotion)) {
      stance = 'protest';
      scenario = 'regulation_relegation_up';
    } else if (morePromotion) {
      stance = 'support';
      scenario = 'regulation_promotion_up';
    } else if (lessPromotion) {
      stance = 'protest';
      scenario = 'regulation_promotion_down';
    } else if (losesDraw) {
      stance = 'protest';
      scenario = 'regulation_draw';
    } else if (removesDiscard) {
      stance = 'concern';
      scenario = 'regulation_discard';
    } else if (moreJudges || fewerJudges) {
      stance = 'concern';
      scenario = 'regulation_judges';
    } else if (fewerNights) {
      stance = 'concern';
      scenario = 'regulation_schedule';
    } else if (lessRelegation) {
      stance = 'support';
      scenario = 'regulation_relegation_down';
    } else if (gainsDraw) {
      stance = 'support';
      scenario = 'regulation_draw';
    } else if (moreNights) {
      stance = 'support';
      scenario = 'regulation_schedule';
    } else if (orderChanged) {
      stance = 'concern';
      scenario = 'regulation_draw';
    }

    const generated = generateUniquePlenarySpeech(
      {
        scenario,
        school,
        division: div,
        year: state.year,
        proposerName,
        targetSchoolCount: proposed.targetSchoolCount,
        relegationCount: proposed.relegationCount,
        promotionCount: proposed.promotionCount,
        judgeCount: proposed.judgeCount,
        paradeNights: proposed.paradeNights,
        vote: stance === 'support' ? 'for' : stance === 'protest' ? 'against' : 'abstain',
        salt: `manifest_${divisionId}_${idx}_${tag}`,
      },
      speechSession
    );

    return {
      schoolId: school.id,
      schoolName: school.shortName,
      presidentName: pres,
      profileTag: tag,
      stance,
      statement: generated.text,
    };
  });
}

export interface HoldRegulationPlenaryOptions {
  proposerSchoolId?: string | null;
  proposedByAI?: boolean;
  playerVote?: 'for' | 'against' | 'abstain';
  titleOverride?: string;
  aiAuto?: boolean;
}

/**
 * Verifica se o jogador já protocolou uma proposta de alteração no regulamento
 * para esta divisão na temporada atual (impedindo múltiplos envios às escolas).
 */
export function hasPlayerSubmittedRegulationProposalThisSeason(
  state: GameState,
  divisionId: DivisionId
): boolean {
  const div = state.divisions[divisionId];
  if (!div) return false;
  const council = state.councils?.[div.leagueId];
  if (!council) return false;
  return council.plenaryHistory.some(
    (v) =>
      v.year === state.year &&
      v.divisionId === divisionId &&
      v.type === 'regulation_proposal' &&
      !v.proposedByAI
  );
}

/**
 * Submete uma proposta de alteração de regulamento (apresentada por uma escola do Conselho,
 * jogador ou IA) à votação oficial em plenária entre TODAS as escolas do grupo.
 * Inclui manifestações das escolas com menor caixa, menor peso ou risco de rebaixamento.
 * Aprovação por maioria simples dos votos válidos (desempate pelo voto do presidente mais considerado).
 */
export function holdRegulationPlenary(
  rawState: GameState,
  divisionId: DivisionId,
  proposed: DivisionRegulation,
  options: HoldRegulationPlenaryOptions = {}
): { nextState: GameState; voteRecord: LeaguePlenaryVote | null } {
  const state = ensureCouncilsState(rawState);
  const div = state.divisions[divisionId];
  if (!div) return { nextState: state, voteRecord: null };

  // Jurisdição estrita: jogador só pode propor/votar regulamento na SUA própria divisão
  if (!options.aiAuto && !canPlayerActInDivision(state, divisionId)) {
    return { nextState: state, voteRecord: null };
  }

  // Bloqueio contra múltiplos envios: o jogador só pode submeter 1 proposta de regulamento por temporada na divisão
  if (
    !options.aiAuto &&
    !options.proposedByAI &&
    hasPlayerSubmittedRegulationProposalThisSeason(state, divisionId)
  ) {
    return { nextState: state, voteRecord: null };
  }

  // Artigo de Participantes (8 a 18 escolas, livre) + Regra das 13 escolas:
  // - Tamanho do grupo: qualquer escola pode propor livremente entre 8 e 18 participantes.
  // - Acesso e Descenso: 2 ou mais escolas APENAS em grupos com 13+ participantes; com ≤ 12 escolas sobe e cai sempre 1!
  const caixinhaBounds = evaluateCaixinhaAccessRelegationBounds(state, divisionId);
  const eligibility = getDivisionRegulationEligibility(state, divisionId);
  const isBottomTierDiv = div.tier === (div.city === 'RJ' ? 5 : 8);

  const rawProposedTarget = Number.isFinite(proposed.targetSchoolCount)
    ? Math.round(proposed.targetSchoolCount)
    : div.regulation.targetSchoolCount;

  const clampedTargetSchools =
    rawProposedTarget === div.regulation.targetSchoolCount
      ? div.regulation.targetSchoolCount
      : Math.max(
          eligibility.minTargetSchools,
          Math.min(eligibility.maxTargetSchools, rawProposedTarget)
        );

  const clampedPromotion = div.tier === 1
    ? 0
    : !eligibility.canEditAccessRelegation
      ? 1
      : state.directorMode
        ? Math.max(1, Math.min(4, proposed.promotionCount))
        : Math.max(caixinhaBounds.minPromotion, Math.min(caixinhaBounds.maxPromotion, proposed.promotionCount));

  const clampedRelegation = isBottomTierDiv
    ? 0
    : div.regulation.viradaDeMesaActive
      ? div.regulation.relegationCount
      : !eligibility.canEditAccessRelegation
        ? 1
        : state.directorMode
          ? Math.max(1, Math.min(4, proposed.relegationCount))
          : Math.max(caixinhaBounds.minRelegation, Math.min(caixinhaBounds.maxRelegation, proposed.relegationCount));

  const sanitizedProposed: DivisionRegulation = {
    ...proposed,
    targetSchoolCount: clampedTargetSchools,
    promotionCount: clampedPromotion,
    relegationCount: clampedRelegation,
  };

  const changes = summarizeRegulationChanges(div.regulation, sanitizedProposed, div.city);
  if (changes.length === 0) return { nextState: state, voteRecord: null };

  const leagueId = div.leagueId;
  const league = state.leagues[leagueId];
  const council = state.councils![leagueId];
  const topSchool = getTopConsideredCouncilSchool(state, leagueId);

  const groupSchools = Object.values(state.schools)
    .filter((s) => s.divisionId === divisionId)
    .sort(comparePoliticalStanding);
  if (groupSchools.length === 0) return { nextState: state, voteRecord: null };

  const validOptProposer =
    options.proposerSchoolId && isSchoolInDivision(state, options.proposerSchoolId, divisionId)
      ? options.proposerSchoolId
      : null;
  const validTopInDiv =
    topSchool && isSchoolInDivision(state, topSchool.id, divisionId) ? topSchool.id : null;
  const proposerSchoolId =
    validOptProposer ??
    (!state.directorMode && isSchoolInDivision(state, state.playerSchoolId, divisionId)
      ? state.playerSchoolId
      : validTopInDiv ?? groupSchools[0].id);
  const proposerSchool = proposerSchoolId ? state.schools[proposerSchoolId] : null;
  const proposerInf = proposerSchool ? getSchoolInfluence(proposerSchool) : 65;
  const proposedByAI = Boolean(options.proposedByAI);

  const manifestations = buildRegulationManifestations(
    state,
    divisionId,
    sanitizedProposed,
    proposerSchool?.id
  );
  const manBySchool = new Map(manifestations.map((m) => [m.schoolId, m]));

  const current = div.regulation;
  const moreSchools = sanitizedProposed.targetSchoolCount > current.targetSchoolCount;
  const fewerSchools = sanitizedProposed.targetSchoolCount < current.targetSchoolCount;
  const morePromotion = div.tier > 1 && sanitizedProposed.promotionCount > current.promotionCount;
  const lessPromotion = div.tier > 1 && sanitizedProposed.promotionCount < current.promotionCount;
  const moreRelegation =
    !isBottomTierDiv &&
    !current.viradaDeMesaActive &&
    sanitizedProposed.relegationCount > (current.baseRelegationCount ?? current.relegationCount);
  const lessRelegation =
    !isBottomTierDiv &&
    !current.viradaDeMesaActive &&
    sanitizedProposed.relegationCount < (current.baseRelegationCount ?? current.relegationCount);
  const losesDraw = current.orderMethod === 'draw' && sanitizedProposed.orderMethod === 'previous_rank';
  const gainsDraw = current.orderMethod === 'previous_rank' && sanitizedProposed.orderMethod === 'draw';
  const removesDiscard = current.discardRule !== 'none' && sanitizedProposed.discardRule === 'none';
  const moreJudges = sanitizedProposed.judgeCount > current.judgeCount;
  const fewerNights = sanitizedProposed.paradeNights < current.paradeNights;
  const curLimits = getEffectiveParadeLimits(
    div,
    state.divisionFunds?.[divisionId]?.balance,
    state.divisionFunds?.[divisionId]?.healthyTarget
  );
  const moreAlegorias =
    (sanitizedProposed.maxAlegorias ?? curLimits.maxAlegorias) > curLimits.maxAlegorias ||
    (sanitizedProposed.minAlegorias ?? curLimits.minAlegorias) > curLimits.minAlegorias;
  const fewerAlegorias =
    (sanitizedProposed.maxAlegorias ?? curLimits.maxAlegorias) < curLimits.maxAlegorias;
  const longerParade =
    (sanitizedProposed.maxParadeMinutes ?? curLimits.maxParadeMinutes) > curLimits.maxParadeMinutes;
  const shorterParade =
    (sanitizedProposed.maxParadeMinutes ?? curLimits.maxParadeMinutes) < curLimits.maxParadeMinutes;

  const tiebreakerChanged =
    current.tiebreakerOrder[0] !== sanitizedProposed.tiebreakerOrder[0] ||
    current.tiebreakerOrder.join(',') !== sanitizedProposed.tiebreakerOrder.join(',');
  const proposedTopTiebreaker = sanitizedProposed.tiebreakerOrder[0];

  const evaluateSchoolQuesitoStrength = (school: School, qId: import('../types/carnaval').QuesitoId): number => {
    const pros = Object.values(state.professionals).filter((p) => p.schoolId === school.id);
    const byRole = (role: import('../types/carnaval').StaffRole) =>
      pros.find((p) => p.role === role)?.overall ?? 66;
    switch (qId) {
      case 'bateria':
        return byRole('mestre_bateria') * 0.7 + school.community * 0.3;
      case 'samba_enredo':
        return byRole('interprete') * 0.65 + school.community * 0.35;
      case 'harmonia':
        return school.community * 0.6 + byRole('diretor_carnaval') * 0.4;
      case 'evolucao':
        return byRole('diretor_carnaval') * 0.65 + school.community * 0.35;
      case 'alegorias':
      case 'fantasias':
      case 'enredo':
        return byRole('carnavalesco') * 0.75 + (school.budget > div.baseBudget * 0.5 ? 20 : 12);
      case 'comissao_frente':
        return byRole('coreografo') * 0.8 + school.prestige * 0.2;
      case 'mestre_sala_porta_bandeira':
        return byRole('casal_mspb') * 0.8 + school.prestige * 0.2;
    }
  };

  // No modo Carnavalesco ou Conselheiro de Oposição, as escolas controladas pela IA votam automaticamente em todas as plenárias
  const canPlayerVote =
    !options.aiAuto &&
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode &&
    canPlayerActInDivision(state, divisionId);

  // Avalia se o Mod Alta Cúpula gerou compressão de rebaixamento e ativou o Bloco de Sobrevivência das escolas IA
  const survivalPressure = evaluateAltaCupulaSurvivalPressure(
    state,
    divisionId,
    eligibility.maxTargetSchools
  );
  const survivalProtectedSet = new Set(survivalPressure.protectedIds);

  const ballots: LeaguePlenaryBallot[] = [];
  const regSpeechSession = createPlenarySpeechSession(state.usedPlenarySpeechHashes);
  const regSpeechHashes: string[] = [];
  let votesFor = 0;
  let votesAgainst = 0;
  let abstentions = 0;
  let topPresidentVote: 'for' | 'against' = 'for';
  const groupCount = groupSchools.length;

  for (const voter of groupSchools) {
    const isTop = Boolean(topSchool && voter.id === topSchool.id);
    const isCouncilor = council.memberSchoolIds.includes(voter.id);
    const isProposer = Boolean(proposerSchool && voter.id === proposerSchool.id);
    const isPlayerVoter = canPlayerVoterCheck(canPlayerVote, state.playerSchoolId, voter.id);
    const profileTag = classifySchoolProfileInGroup(voter, groupSchools, state);
    const isVulnerable = Boolean(profileTag);
    const relation = proposerSchool
      ? getBilateralDiplomacy(state.schools, voter.id, proposerSchool.id)
      : 50;
    const isRivalOfProposer = Boolean(
      proposerSchool &&
        (voter.rivals.includes(proposerSchool.id) || proposerSchool.rivals.includes(voter.id))
    );

    // Contexto competitivo e rivalidades reais na tabela da divisão
    const voterRank = voter.lastRank > 0 ? voter.lastRank : Math.ceil(groupCount / 2);
    const isPromoContender =
      div.tier > 1 &&
      (voter.lastSeasonMovement === 'relegated' ||
        (voterRank >= 2 && voterRank <= Math.min(groupCount - 2, sanitizedProposed.promotionCount + 3)) ||
        voter.prestige >= 74);
    const isTopLeader = voterRank <= 2 && voter.lastSeasonMovement !== 'promoted';
    const isBottomThreatened =
      voterRank >= Math.max(3, groupCount - Math.max(2, sanitizedProposed.relegationCount + 1)) ||
      voter.lastSeasonMovement === 'promoted';
    const inCrisis = Boolean(voter.financialCrisis && !voter.financialCrisis.settled);
    const rivalsInDiv = groupSchools.filter(
      (s) => s.id !== voter.id && (voter.rivals.includes(s.id) || s.rivals.includes(voter.id))
    );
    const rivalInPromoBattle = rivalsInDiv.find(
      (r) => r.lastRank >= 2 && r.lastRank <= Math.max(3, sanitizedProposed.promotionCount + 1)
    );
    const rivalNearDropZone = rivalsInDiv.find(
      (r) => r.lastRank >= Math.max(3, groupCount - Math.max(2, sanitizedProposed.relegationCount + 1))
    );

    let vote: 'for' | 'against' | 'abstain';
    let reason: string;

    if (isProposer && (!isPlayerVoter || !options.playerVote)) {
      vote = 'for';
      reason = 'Autora da proposta submetida à plenária do grupo.';
    } else if (isPlayerVoter && options.playerVote) {
      vote = options.playerVote;
      reason = 'Voto oficial registrado pela sua presidência na plenária do grupo.';
    } else if (isPlayerVoter && !proposedByAI) {
      vote = 'for';
      reason = 'Proposta apresentada pela sua presidência ao grupo.';
    } else {
      const minutesMem = evaluatePlenaryMinutesMemory(
        state,
        leagueId,
        voter.id,
        proposerSchool?.id
      );
      let prob = 0.52;
      prob += (proposerInf - getSchoolInfluence(voter)) * 0.004;
      prob += (relation - 50) * 0.0065;
      prob += minutesMem.probDelta;
      if (isRivalOfProposer) prob -= 0.24;

      // Dinâmica estratégica de ajuste de participantes (gradual ±1 abaixo de 14; livre 8–18 a partir de 14)
      const sizeJump = Math.abs(sanitizedProposed.targetSchoolCount - current.targetSchoolCount);
      const isFreeJump = sizeJump >= 2;
      const isSurvivalUnprotected =
        survivalPressure.mobilized && !survivalProtectedSet.has(voter.id);
      const isSurvivalProtected =
        survivalPressure.mobilized && survivalProtectedSet.has(voter.id);

      if (moreSchools) {
        const jumpFactor = Math.min(2.15, 1 + (sizeJump - 1) * 0.35);
        if (isSurvivalUnprotected) {
          // BLOCO DE SOBREVIVÊNCIA (Mod Alta Cúpula):
          // Escolas desprotegidas fecham questão em bloco pela expansão do grupo para diluir o risco de degola!
          prob = Math.max(prob + 0.45, 0.88 + survivalPressure.pressureScore * 0.0008);
        } else if (isSurvivalProtected) {
          // Blindadas preferem grupo compacto, mas parte cede sob pressão extrema para evitar racha na liga
          prob += survivalPressure.pressureScore >= 72 ? 0.05 : -0.18;
        } else if (isBottomThreatened || isVulnerable) {
          prob += 0.24 * jumpFactor;
        } else if ((isTopLeader || isCouncilor) && (caixinhaBounds.status === 'apertada' || caixinhaBounds.status === 'critica')) {
          prob -= 0.18 * jumpFactor;
        } else if (caixinhaBounds.status === 'superavit') {
          prob += sanitizedProposed.targetSchoolCount >= 17 && isTopLeader ? 0.04 : 0.16;
        } else if (caixinhaBounds.status === 'critica') {
          prob -= 0.24 * jumpFactor;
        } else {
          prob += isFreeJump && isTopLeader ? -0.05 : 0.06;
        }
      }
      if (fewerSchools) {
        const jumpFactor = Math.min(2.35, 1 + (sizeJump - 1) * 0.4);
        const directlyCutByShrink = voterRank >= sanitizedProposed.targetSchoolCount;
        if (isSurvivalUnprotected) {
          // Com blindagens ativas, desprotegidas barram em bloco qualquer redução do grupo!
          prob = Math.min(prob - 0.5, 0.07);
        } else if (directlyCutByShrink || isBottomThreatened || isVulnerable || inCrisis) {
          prob -= 0.36 * jumpFactor;
        } else if (isTopLeader || isCouncilor) {
          prob += 0.15 * Math.min(1.6, jumpFactor);
        }
        if (rivalNearDropZone && !directlyCutByShrink && !isBottomThreatened && !isSurvivalUnprotected) {
          prob += 0.14;
        }
        if (!isSurvivalUnprotected && (caixinhaBounds.status === 'apertada' || caixinhaBounds.status === 'critica')) {
          prob += 0.21;
        } else if (caixinhaBounds.status === 'superavit') {
          prob -= 0.16;
        }
      }

      // Dinâmica intensa e estratégica de Acesso (sobem) conforme tabela, rivalidade e caixinha
      if (morePromotion) {
        if (voter.lastSeasonMovement === 'relegated') prob += 0.36;
        else if (isPromoContender) prob += 0.3;
        else if (isTopLeader && !isPromoContender) prob -= 0.14;
        else if (inCrisis || isBottomThreatened) prob -= 0.08;

        if (rivalInPromoBattle && !isPromoContender) prob -= 0.22;
        if (caixinhaBounds.status === 'superavit') prob += 0.12;
        else if (caixinhaBounds.status === 'apertada') prob -= 0.12;
        else if (caixinhaBounds.status === 'critica') prob -= 0.24;
      }
      if (lessPromotion) {
        if (voter.lastSeasonMovement === 'relegated') prob -= 0.4;
        else if (isPromoContender) prob -= 0.34;
        else if (isTopLeader) prob += 0.16;

        if (rivalInPromoBattle) prob += 0.22;
        if (caixinhaBounds.status === 'apertada' || caixinhaBounds.status === 'critica') prob += 0.18;
        else if (caixinhaBounds.status === 'superavit') prob -= 0.1;
      }

      // Dinâmica intensa e estratégica de Descenso (caem) conforme tabela, Holding, rivalidade e caixinha
      if (moreRelegation) {
        if (isSurvivalUnprotected) {
          prob = Math.min(prob - 0.5, 0.06);
        } else if (isBottomThreatened || isVulnerable || inCrisis) {
          prob -= 0.46;
        } else if (isCouncilor || isTopLeader) {
          prob += 0.16;
        } else {
          prob -= 0.12;
        }
        if (!isSurvivalUnprotected && rivalNearDropZone && !isBottomThreatened) prob += 0.22;
        if (caixinhaBounds.status === 'superavit') prob += 0.08;
        else if (caixinhaBounds.status === 'apertada' || caixinhaBounds.status === 'critica') prob -= 0.12;
      }
      if (lessRelegation) {
        if (isSurvivalUnprotected) {
          prob = Math.max(prob + 0.42, 0.9);
        } else if (isBottomThreatened || isVulnerable || inCrisis) {
          prob += 0.42;
        } else if (isCouncilor && rivalNearDropZone) {
          prob -= 0.22;
        } else if (isCouncilor) {
          prob -= 0.04;
        } else {
          prob += 0.1;
        }
        if (caixinhaBounds.status === 'apertada' || caixinhaBounds.status === 'critica') prob += 0.1;
      }

      if (losesDraw) {
        prob +=
          voter.lastSeasonMovement === 'promoted'
            ? -0.44
            : isVulnerable
              ? -0.34
              : voterRank <= 4
                ? 0.18
                : -0.06;
      }
      if (gainsDraw) {
        prob += voter.lastSeasonMovement === 'promoted' ? 0.34 : isVulnerable ? 0.28 : -0.06;
      }
      if (removesDiscard) {
        prob += isVulnerable ? -0.22 : -0.04;
      }
      if (moreJudges) {
        prob += profileTag === 'Menor caixa' || profileTag === 'Em crise' ? -0.2 : 0.02;
      }
      if (fewerNights) {
        prob += isVulnerable ? -0.18 : 0.04;
      }
      if (moreAlegorias) {
        prob +=
          profileTag === 'Menor caixa' || profileTag === 'Em crise'
            ? -0.34
            : isVulnerable
              ? -0.16
              : voter.budget > div.baseBudget * 0.6
                ? 0.14
                : -0.02;
      }
      if (fewerAlegorias) {
        prob += isVulnerable ? 0.28 : -0.06;
      }
      if (longerParade) {
        prob += isVulnerable ? -0.14 : 0.08;
      }
      if (shorterParade) {
        prob += profileTag === 'Menor caixa' || profileTag === 'Em crise' ? 0.16 : -0.06;
      }
      if (tiebreakerChanged && proposedTopTiebreaker) {
        const myStrengthInNewTop = evaluateSchoolQuesitoStrength(voter, proposedTopTiebreaker);
        const myStrengthInOldTop = evaluateSchoolQuesitoStrength(voter, current.tiebreakerOrder[0]);
        const diff = myStrengthInNewTop - myStrengthInOldTop;
        prob += Math.max(-0.28, Math.min(0.28, diff * 0.018));
      }

      const clamped = Math.max(0.05, Math.min(0.95, prob));
      const roll = Math.random();
      const abstainBand = Math.abs(clamped - 0.5) < 0.1 ? 0.08 : 0.03;

      if (roll < clamped) {
        vote = 'for';
      } else if (roll < Math.min(0.97, clamped + abstainBand)) {
        vote = 'abstain';
      } else {
        vote = 'against';
      }

      const man = manBySchool.get(voter.id);
      const sizeJumpReason = Math.abs(sanitizedProposed.targetSchoolCount - current.targetSchoolCount);
      const sizeModePhrase =
        sizeJumpReason >= 2 ? `livremente (${sizeJumpReason} vagas)` : 'gradualmente';
      if (vote === 'against') {
        if (fewerSchools && (voterRank >= sanitizedProposed.targetSchoolCount || isBottomThreatened || isVulnerable)) {
          reason =
            sizeJumpReason >= 2
              ? `Rejeitou cortar ${sizeJumpReason} vagas (para ${sanitizedProposed.targetSchoolCount} escolas) pelo risco direto de degola na tabela.`
              : `Rejeitou reduzir o grupo para ${sanitizedProposed.targetSchoolCount} escolas por aumentar o risco de corte.`;
        } else if (moreSchools && (caixinhaBounds.status === 'apertada' || caixinhaBounds.status === 'critica')) {
          reason = `Rejeitou ampliar o grupo com a caixinha ${caixinhaBounds.statusLabel.toLowerCase()} para não diluir cotas.`;
        } else if (moreRelegation && (isBottomThreatened || isVulnerable)) {
          reason = `Rejeitou ampliar o descenso (${voterRank}º lugar / ${profileTag ?? 'zona de alerta'}) para não expor a escola ao rebaixamento.`;
        } else if (lessPromotion && isPromoContender) {
          reason = `Votou contra fechar o acesso por brigar diretamente pelo topo do ${div.shortName} (${voterRank}º lugar).`;
        } else if (morePromotion && rivalInPromoBattle) {
          reason = `Articulou contra mais vagas de acesso para evitar facilitar a subida da rival ${rivalInPromoBattle.shortName}.`;
        } else if (lessRelegation && rivalNearDropZone) {
          reason = `Rejeitou aliviar o rebaixamento para manter a pressão sobre a rival ${rivalNearDropZone.shortName}.`;
        } else if (man && man.stance === 'protest') {
          reason = `Manifestou protesto (${man.profileTag}): teme risco de queda ou desequilíbrio financeiro.`;
        } else if (isRivalOfProposer) {
          reason = `Divergiu politicamente da pauta apresentada pela rival ${proposerSchool?.shortName}.`;
        } else if (minutesMem.probDelta <= -0.07 && minutesMem.reason) {
          reason = minutesMem.reason;
        } else if (losesDraw && isVulnerable) {
          reason = 'Defendeu a manutenção do sorteio para proteger o horário das escolas menores.';
        } else {
          reason = 'Preferiu manter o regulamento vigente para preservar o equilíbrio competitivo e a caixinha.';
        }
      } else if (vote === 'abstain') {
        reason = 'Optou pela abstenção aguardando melhor leitura do caixa da liga.';
      } else {
        if (moreSchools && isSurvivalUnprotected) {
          reason = `Bloco de Sobrevivência: com ${survivalPressure.shieldProtectedCount} escola(s) blindada(s), o risco real de queda das desprotegidas subiu para ${survivalPressure.compressedRelegationOddsPct}% (${survivalPressure.compressionFactor}x) — votou em bloco por expandir o ${div.shortName} para ${sanitizedProposed.targetSchoolCount} escolas.`;
        } else if (lessRelegation && isSurvivalUnprotected) {
          reason = `Bloco de Sobrevivência: votou em bloco por reduzir a zona de descenso diante das ${survivalPressure.shieldProtectedCount} escolas blindadas.`;
        } else if (moreSchools) {
          reason = `Apoiou ampliar ${sizeModePhrase} o ${div.shortName} para ${sanitizedProposed.targetSchoolCount} escolas sem interferir nos demais grupos.`;
        } else if (fewerSchools) {
          reason = `Apoiou enxugar ${sizeModePhrase} o ${div.shortName} para ${sanitizedProposed.targetSchoolCount} escolas para concentrar receitas na caixinha.`;
        } else if (morePromotion && isPromoContender) {
          reason = `Apoiou abrir ${sanitizedProposed.promotionCount} vagas de acesso mirando a subida (caixinha ${caixinhaBounds.statusLabel.toLowerCase()}).`;
        } else if (lessPromotion && rivalInPromoBattle) {
          reason = `Votou por restringir o acesso para travar a ascensão da rival ${rivalInPromoBattle.shortName}.`;
        } else if (moreRelegation && rivalNearDropZone && !isBottomThreatened) {
          reason = `Apoiou endurecer o descenso para pressionar a rival ${rivalNearDropZone.shortName} na parte de baixo da tabela.`;
        } else if (lessRelegation && (isBottomThreatened || isVulnerable)) {
          reason = `Apoiou reduzir o descenso (${profileTag ?? `${voterRank}º lugar`}) para dar segurança ao projeto da escola.`;
        } else if (isVulnerable && gainsDraw) {
          reason = `Apoiou o retorno do sorteio (${profileTag}) por dar mais equilíbrio na ordem dos desfiles.`;
        } else if (minutesMem.probDelta >= 0.07 && minutesMem.reason) {
          reason = minutesMem.reason;
        } else if (relation >= 70) {
          reason = `Alinhamento diplomático (${relation}/100) com ${proposerSchool?.shortName ?? 'a proponente'}.`;
        } else if (isCouncilor) {
          reason = `Considerou o ajuste adequado ao saldo ${caixinhaBounds.statusLabel.toLowerCase()} da caixinha e ao nível técnico da liga.`;
        } else {
          reason = 'Acompanhou a proposta visando maior competitividade no regulamento do grupo.';
        }
      }
    }

    if (vote === 'for') votesFor += 1;
    else if (vote === 'against') votesAgainst += 1;
    else abstentions += 1;

    if (isTop && vote !== 'abstain') {
      topPresidentVote = vote;
    }

    let finalReason = reason;
    if (!isPlayerVoter) {
      const isSurvivalVoter =
        survivalPressure.mobilized && !survivalProtectedSet.has(voter.id) && (moreSchools || lessRelegation);
      const scenario: PlenarySpeechScenario = isSurvivalVoter
        ? 'regulation_survival_bloc'
        : moreSchools || fewerSchools
          ? 'regulation_expansion'
          : moreRelegation
            ? 'regulation_relegation_up'
            : lessRelegation
              ? 'regulation_relegation_down'
              : morePromotion
                ? 'regulation_promotion_up'
                : lessPromotion
                  ? 'regulation_promotion_down'
                  : moreJudges || sanitizedProposed.judgeCount < current.judgeCount
                    ? 'regulation_judges'
                    : removesDiscard || sanitizedProposed.discardRule !== current.discardRule
                      ? 'regulation_discard'
                      : fewerNights || sanitizedProposed.paradeNights > current.paradeNights
                        ? 'regulation_schedule'
                        : losesDraw || gainsDraw || tiebreakerChanged
                          ? 'regulation_draw'
                          : 'regulation_general';

      const uniqueSpeech = generateUniquePlenarySpeech(
        {
          scenario,
          school: voter,
          division: div,
          year: state.year,
          proposerName: proposerSchool?.shortName,
          targetSchoolCount: sanitizedProposed.targetSchoolCount,
          relegationCount: sanitizedProposed.relegationCount,
          promotionCount: sanitizedProposed.promotionCount,
          judgeCount: sanitizedProposed.judgeCount,
          paradeNights: sanitizedProposed.paradeNights,
          shieldProtectedCount: survivalPressure.shieldProtectedCount,
          compressedOddsPct: survivalPressure.compressedRelegationOddsPct,
          vote,
          relation,
          salt: `reg_${divisionId}_${voter.id}_${vote}`,
        },
        regSpeechSession
      );
      regSpeechHashes.push(uniqueSpeech.hash);
      const prefixTag = isProposer
        ? '[Proponente]'
        : isSurvivalVoter
          ? '[Bloco de Sobrevivência]'
          : relation >= 72
            ? `[Aliada · ${relation}/100]`
            : isRivalOfProposer
              ? '[Rivalidade]'
              : '';
      finalReason = prefixTag ? `${prefixTag} ${uniqueSpeech.text}` : uniqueSpeech.text;
    }

    ballots.push({
      schoolId: voter.id,
      schoolName: voter.shortName,
      presidentName: getSchoolPresidentName(voter),
      vote,
      isTopPresident: isTop,
      isCouncilor,
      profileTag,
      reason: finalReason,
    });
  }

  // PALAVRA FINAL DO PRESIDENTE DA LIGA (sanção, voto de minerva ou veto)
  // Se o Bloco de Sobrevivência (Mod Alta Cúpula) obteve maioria absoluta na plenária,
  // a decisão soberana das escolas prevalece e impede veto monocrático!
  const survivalMajorityOverride =
    survivalPressure.mobilized &&
    (moreSchools || lessRelegation) &&
    votesFor > votesAgainst &&
    votesFor >= Math.floor(groupCount / 2) + 1;
  const presFinal = evaluateLeaguePresidentFinalSay(state, leagueId, {
    votesFor,
    votesAgainst,
    proposerSchoolId: proposerSchool?.id,
    directorAutoApprove: Boolean((state.directorMode && !proposedByAI) || survivalMajorityOverride),
  });
  const approved = survivalMajorityOverride ? true : presFinal.approved;

  const summaryChanges = changes.join(' · ');
  const proposerLabel = proposerSchool ? proposerSchool.shortName : league.acronym;

  const currentInDivCount = groupSchools.length;
  const lowerDivId = getLowerDivisionId(div);
  const lowerDiv = lowerDivId ? state.divisions[lowerDivId] : null;

  const newBaseRel = isBottomTierDiv
    ? 0
    : div.regulation.viradaDeMesaActive || div.regulation.expansionRelegationCancelled
      ? (div.regulation.baseRelegationCount ?? Math.max(1, sanitizedProposed.relegationCount))
      : Math.max(1, sanitizedProposed.relegationCount);

  const isSizeExpansion =
    !isBottomTierDiv &&
    !div.regulation.viradaDeMesaActive &&
    sanitizedProposed.targetSchoolCount > currentInDivCount &&
    sanitizedProposed.targetSchoolCount > div.regulation.targetSchoolCount;
  const isSizeReduction =
    !isBottomTierDiv &&
    !div.regulation.viradaDeMesaActive &&
    sanitizedProposed.targetSchoolCount < div.regulation.targetSchoolCount;
  const nextExpansionCancelled = isSizeExpansion
    ? true
    : isSizeReduction
      ? false
      : Boolean(div.regulation.expansionRelegationCancelled);

  const draftDiv = {
    ...div,
    regulation: {
      ...sanitizedProposed,
      baseRelegationCount: newBaseRel,
      expansionRelegationCancelled: nextExpansionCancelled,
    },
  };
  const compSpec = computeCompensatoryRelegationSpec(
    draftDiv,
    currentInDivCount,
    lowerDiv?.regulation.promotionCount
  );

  // INDEPENDÊNCIA TOTAL ENTRE GRUPOS: alterações aprovadas neste grupo aplicam-se EXCLUSIVAMENTE a esta divisão
  // e nunca sobrescrevem o regulamento ou a estrutura de outros grupos!
  const nextDivisions: Record<DivisionId, import('../types/carnaval').Division> = {
    ...state.divisions,
  };
  const nextCurrentResults = { ...state.currentResults };

  if (approved) {
    const updatedDiv: import('../types/carnaval').Division = {
      ...div,
      regulation: {
        ...sanitizedProposed,
        lastSizeReviewYear:
          sanitizedProposed.targetSchoolCount !== div.regulation.targetSchoolCount
            ? state.year
            : div.regulation.lastSizeReviewYear,
        viradaDeMesaActive: div.regulation.viradaDeMesaActive,
        expansionRelegationCancelled: nextExpansionCancelled,
        previousRelegationCount: isSizeExpansion
          ? (div.regulation.previousRelegationCount ?? compSpec.baseRel)
          : div.regulation.previousRelegationCount,
        baseRelegationCount: isBottomTierDiv ? 0 : compSpec.baseRel,
        compensatoryRelegationAdded:
          isBottomTierDiv || div.regulation.viradaDeMesaActive || nextExpansionCancelled
            ? 0
            : compSpec.added,
        compensatoryReason:
          isBottomTierDiv || div.regulation.viradaDeMesaActive || nextExpansionCancelled || compSpec.added <= 0
            ? undefined
            : isSizeReduction
              ? 'group_reduction'
              : div.regulation.compensatoryReason ?? 'excess_schools',
        relegationCount:
          isBottomTierDiv || div.regulation.viradaDeMesaActive || nextExpansionCancelled
            ? 0
            : compSpec.effectiveRel,
        relegationCutoffRank:
          isBottomTierDiv || nextExpansionCancelled ? undefined : compSpec.cutoffRank,
        preservedPenultimateRank:
          isBottomTierDiv || nextExpansionCancelled
            ? undefined
            : compSpec.preservedPenultimateRank,
      },
    };
    nextDivisions[divisionId] = updatedDiv;

    if (state.phase === 'offseason') {
      const existingRes = nextCurrentResults[divisionId];
      if (existingRes && existingRes.length > 0) {
        nextCurrentResults[divisionId] = rankDivisionResults(
          existingRes,
          updatedDiv.regulation,
          updatedDiv.city,
          updatedDiv.tier === 1,
          getAltaCupulaProtectedSchoolIds(state, divisionId)
        );
      }
    }
  }

  const syncSuffix = '';
  const voteRecord: LeaguePlenaryVote = {
    id: `plenary_reg_${state.year}_${divisionId}_${Date.now()}`,
    year: state.year,
    leagueId,
    divisionId,
    type: 'regulation_proposal',
    title: options.titleOverride ?? `Regulamento · ${div.shortName} (${state.year})`,
    summary: approved
      ? `Aprovada (${votesFor}×${votesAgainst}${abstentions > 0 ? `, ${abstentions} abst.` : ''}) — Proposta de ${proposerLabel}: ${summaryChanges}.${syncSuffix} ${presFinal.note}`
      : `${presFinal.decision === 'vetoed' && votesFor > votesAgainst ? 'Vetada pelo Presidente' : 'Rejeitada'} (${votesFor}×${votesAgainst}${abstentions > 0 ? `, ${abstentions} abst.` : ''}) — Proposta de ${proposerLabel}: ${summaryChanges}. ${presFinal.note}`,
    votesFor,
    votesAgainst,
    abstentions,
    proposerSchoolId: proposerSchool?.id,
    proposerSchoolName: proposerLabel,
    proposedByAI,
    manifestations,
    decidedBySchoolId: topSchool?.id ?? groupSchools[0].id,
    decidedBySchoolName: league.acronym,
    decidedByPresidentName: presFinal.presidentName,
    topPresidentVote: approved ? 'for' : topPresidentVote,
    presidentDecision: presFinal.decision,
    presidentName: presFinal.presidentName,
    presidentRelation: presFinal.relation,
    presidentNote: presFinal.note,
    approved,
    ballots,
  };

  const protestCount = manifestations.filter((m) => m.stance === 'protest').length;

  let nextState: GameState = {
    ...state,
    divisions: nextDivisions,
    currentResults: nextCurrentResults,
    usedPlenarySpeechHashes: [
      ...regSpeechHashes,
      ...(state.usedPlenarySpeechHashes ?? []),
    ].slice(0, 600),
    councils: {
      ...state.councils!,
      [leagueId]: {
        ...council,
        plenaryHistory: prunePlenaryHistory([voteRecord, ...council.plenaryHistory], state.year),
      },
    },
    news: [
      {
        id: `news_reg_vote_${state.year}_${divisionId}_${Date.now()}`,
        year: state.year,
        city: div.city,
        type: 'regulation' as const,
        headline: approved
          ? `${div.shortName} aprova proposta de ${proposerLabel} (${votesFor}×${votesAgainst})`
          : `Escolas do ${div.shortName} barram proposta de ${proposerLabel} (${votesFor}×${votesAgainst})`,
        detail: `${summaryChanges}${syncSuffix}${protestCount > 0 ? ` · ${protestCount} ${protestCount === 1 ? 'escola menor se manifestou contra' : 'escolas menores se manifestaram contra'}.` : '.'}`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  };

  nextState = recordPresidentDecisionStats(nextState, leagueId, presFinal.decision);
  if (approved) {
    nextState = syncAllSchoolsAlegoriasByCarnavalesco(nextState);
  }

  return { nextState, voteRecord };
}

function canPlayerVoterCheck(
  canPlayerVote: boolean,
  playerSchoolId: string | null,
  voterId: string
): boolean {
  return canPlayerVote && Boolean(playerSchoolId && playerSchoolId === voterId);
}

/**
 * Gera uma proposta realista e estratégica de mudança de regulamento apresentada
 * individualmente por uma escola da IA (priorizando Acesso e Descenso conforme o
 * saldo da Caixinha da Liga, rivalidades e posição na tabela), acompanhada de
 * manifestações prévias das escolas menores ou ameaçadas.
 */
export function generateAiRegulationProposalForDivision(
  rawState: GameState,
  divisionId: DivisionId,
  options?: { aiAuto?: boolean }
): { nextState: GameState; proposal: PendingRegulationProposal | null } {
  const state = ensureCouncilsState(rawState);
  const div = state.divisions[divisionId];
  if (!div) return { nextState: state, proposal: null };
  if (!options?.aiAuto && !canPlayerActInDivision(state, divisionId)) {
    return { nextState: state, proposal: null };
  }

  const existing = state.pendingRegulationProposals ?? [];
  const alreadyPending = existing.find(
    (p) => p.divisionId === divisionId && p.year === state.year && p.status === 'pending'
  );
  if (alreadyPending) return { nextState: state, proposal: alreadyPending };

  const council = state.councils?.[div.leagueId];
  const groupSchools = Object.values(state.schools).filter((s) => s.divisionId === divisionId);
  if (groupSchools.length < 3) return { nextState: state, proposal: null };

  const skipId =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode
      ? state.playerSchoolId
      : null;
  const aiSchools = groupSchools.filter((s) => s.id !== skipId);
  if (aiSchools.length === 0) return { nextState: state, proposal: null };

  const reg = div.regulation;
  const isTop = div.tier === 1;
  const isBottom = div.tier === (div.city === 'RJ' ? 5 : 8);
  const bounds = evaluateCaixinhaAccessRelegationBounds(state, divisionId);
  const eligibility = getDivisionRegulationEligibility(state, divisionId);
  const baseRel = reg.baseRelegationCount ?? reg.relegationCount;
  const groupCount = groupSchools.length;

  // 0-A. REAÇÃO AVANÇADA DA IA CONTRA BLINDAGENS DO MOD ALTA CÚPULA (BLOCO DE SOBREVIVÊNCIA):
  //      Quando o número de escolas protegidas sobe no Mod Alta Cúpula, as escolas desprotegidas
  //      calculam o salto do risco real de queda e protocolam em bloco a expansão do grupo na plenária!
  const survivalPressure = evaluateAltaCupulaSurvivalPressure(
    state,
    divisionId,
    eligibility.maxTargetSchools
  );
  const unprotectedAiSchools = aiSchools.filter((s) => !survivalPressure.protectedIds.includes(s.id));
  if (
    survivalPressure.mobilized &&
    unprotectedAiSchools.length > 0 &&
    (survivalPressure.desiredExpansionDelta > 0 || (survivalPressure.prefersRelegationCut && eligibility.canEditAccessRelegation))
  ) {
    // Escolhe a porta-voz mais influente e pressionada entre as escolas desprotegidas da IA
    const spokesperson = [...unprotectedAiSchools].sort(
      (a, b) =>
        (getSchoolInfluence(b) + (b.lastRank >= Math.ceil(groupCount * 0.5) ? 18 : 0)) -
        (getSchoolInfluence(a) + (a.lastRank >= Math.ceil(groupCount * 0.5) ? 18 : 0))
    )[0];
    const proposedReg: DivisionRegulation =
      survivalPressure.desiredExpansionDelta > 0
        ? {
            ...reg,
            targetSchoolCount: Math.min(eligibility.maxTargetSchools, survivalPressure.recommendedTarget),
          }
        : {
            ...reg,
            relegationCount: Math.max(1, (reg.baseRelegationCount ?? reg.relegationCount) - 1),
          };
    const survivalChanges = summarizeRegulationChanges(reg, proposedReg, div.city);
    if (survivalChanges.length > 0) {
      const manifestations = buildRegulationManifestations(
        state,
        divisionId,
        proposedReg,
        spokesperson.id
      );
      const isExp = proposedReg.targetSchoolCount > reg.targetSchoolCount;
      const title = isExp
        ? `Bloco de Sobrevivência: Expandir ${div.shortName} para ${proposedReg.targetSchoolCount} escolas`
        : `Bloco de Sobrevivência: Reduzir rebaixamento no ${div.shortName} para ${proposedReg.relegationCount} vaga(s)`;
      const rationale = isExp
        ? `Com ${survivalPressure.shieldProtectedCount} escola(s) blindada(s) no ${div.shortName}, as ${survivalPressure.unprotectedCount} agremiações desprotegidas viram seu risco real de rebaixamento saltar de ${survivalPressure.baseRelegationOddsPct}% para ${survivalPressure.compressedRelegationOddsPct}% (${survivalPressure.compressionFactor}x). Lideradas por ${spokesperson.shortName}, formaram um Bloco de Sobrevivência para ampliar o grupo de ${reg.targetSchoolCount} para ${proposedReg.targetSchoolCount} escolas e diluir a zona de degola.`
        : `Diante das ${survivalPressure.shieldProtectedCount} blindagens no teto de ${reg.targetSchoolCount} escolas, ${spokesperson.shortName} lidera o Bloco de Sobrevivência para aliviar a zona de rebaixamento em plenária.`;

      const proposal: PendingRegulationProposal = {
        id: `prop_surv_${state.year}_${divisionId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        year: state.year,
        leagueId: div.leagueId,
        divisionId,
        proposerSchoolId: spokesperson.id,
        proposerSchoolName: spokesperson.shortName,
        proposerPresidentName: getSchoolPresidentName(spokesperson),
        proposedByAI: true,
        title,
        rationale,
        changes: survivalChanges,
        proposedRegulation: proposedReg,
        manifestations,
        survivalBlocMeta: {
          protectedCount: survivalPressure.shieldProtectedCount,
          unprotectedCount: survivalPressure.unprotectedCount,
          compressionFactor: survivalPressure.compressionFactor,
          pressureScore: survivalPressure.pressureScore,
          targetSchoolCountDelta: Math.max(0, proposedReg.targetSchoolCount - reg.targetSchoolCount),
          baseRelegationOddsPct: survivalPressure.baseRelegationOddsPct,
          compressedRelegationOddsPct: survivalPressure.compressedRelegationOddsPct,
        },
        status: 'pending',
      };
      const league = state.leagues[div.leagueId];
      return {
        proposal,
        nextState: {
          ...state,
          pendingRegulationProposals: [proposal, ...existing.filter((p) => p.year >= state.year - 1)],
          news: [
            {
              id: `news_surv_prop_${state.year}_${divisionId}_${Date.now()}`,
              year: state.year,
              city: div.city,
              type: 'regulation' as const,
              headline: `BLOCO DE SOBREVIVÊNCIA NA ${league?.acronym ?? div.shortName}: ${spokesperson.shortName} pauta expansão do grupo!`,
              detail: rationale,
            },
            ...state.news,
          ].slice(0, 60),
          lastSavedAt: new Date().toISOString(),
        },
      };
    }
  }

  type CandidateIdea = {
    proposer: School;
    title: string;
    rationale: string;
    proposed: DivisionRegulation;
    weight: number;
  };
  const accessIdeas: CandidateIdea[] = [];
  const sizeIdeas: CandidateIdea[] = [];
  const technicalIdeas: CandidateIdea[] = [];

  // 0. LIBERDADE TOTAL DE TAMANHO DA DIVISÃO (8 a 18 escolas) para TODAS as divisões:
  //    A IA articula aumentos (8 -> até 18) e reduções (18 -> até 8) de forma viva e estratégica,
  //    considerando caixinha, risco de degola, concentração de receitas e o limiar estratégico de 13 escolas!
  if (reg.targetSchoolCount < eligibility.maxTargetSchools && bounds.status !== 'critica') {
    const expandProposer =
      aiSchools
        .filter(
          (s) =>
            s.lastRank >= Math.ceil(groupCount * 0.45) ||
            s.lastSeasonMovement === 'promoted' ||
            s.internalBoard?.vicePresidency.profile === 'articulador_liga'
        )
        .sort((a, b) => (b.lastRank || 0) - (a.lastRank || 0))[0] ?? aiSchools[0];
    const maxJump = eligibility.maxTargetSchools - reg.targetSchoolCount;
    // Estratégia inteligente: grupos com 10..12 escolas frequentemente articulam chegar a 13..14 para destravar 2+ acessos!
    const aimingFor13Plus = reg.targetSchoolCount >= 10 && reg.targetSchoolCount <= 12 && !isTop;
    const desiredJump = aimingFor13Plus
      ? Math.min(maxJump, 13 - reg.targetSchoolCount + (bounds.status === 'superavit' ? 1 : 0))
      : bounds.status === 'superavit'
        ? Math.min(maxJump, maxJump >= 3 ? 2 + (hashStr(`exp-${divisionId}-${state.year}`) % 2) : maxJump)
        : Math.min(maxJump, maxJump >= 2 ? 1 + (hashStr(`exp2-${divisionId}-${state.year}`) % 2) : 1);
    const nextTarget = Math.min(
      eligibility.maxTargetSchools,
      Math.max(eligibility.minTargetSchools, reg.targetSchoolCount + Math.max(1, desiredJump))
    );
    if (nextTarget > reg.targetSchoolCount) {
      sizeIdeas.push({
        proposer: expandProposer,
        title: `Ampliação do ${div.shortName} para ${nextTarget} escolas`,
        rationale: aimingFor13Plus
          ? `Com liberdade estatutária (8 a 18 escolas), ${expandProposer.shortName} propõe ampliar o ${div.shortName} para ${nextTarget} participantes, ultrapassando a marca de 13 escolas e oxigenando o acesso.`
          : `Amparada pela liberdade de formato (${GROUP_SIZE_MIN_SCHOOLS} a ${GROUP_SIZE_MAX_SCHOOLS} escolas), ${expandProposer.shortName} propõe expandir o ${div.shortName} de ${reg.targetSchoolCount} para ${nextTarget} agremiações.`,
        proposed: { ...reg, targetSchoolCount: nextTarget },
        weight: bounds.status === 'superavit' ? 2.5 : aimingFor13Plus ? 2.1 : 1.5,
      });
    }
  }

  if (reg.targetSchoolCount > eligibility.minTargetSchools) {
    const shrinkProposer =
      aiSchools
        .filter(
          (s) =>
            s.lastRank <= Math.max(4, Math.floor(groupCount * 0.4)) ||
            Boolean(council?.memberSchoolIds.includes(s.id)) ||
            s.internalBoard?.executiveBoard.profile === 'gestor_profissional'
        )
        .sort(comparePoliticalStanding)[0] ?? aiSchools[0];
    const maxCut = reg.targetSchoolCount - eligibility.minTargetSchools;
    // Escolas grandes em grupos de 13..15 podem propor reduzir para 12 (travando descenso em apenas 1 escola e concentrando receitas!)
    const aimingForCompact12 = reg.targetSchoolCount >= 13 && reg.targetSchoolCount <= 15 && isTop;
    const desiredCut = aimingForCompact12 && bounds.status !== 'superavit'
      ? Math.min(maxCut, reg.targetSchoolCount - 12)
      : bounds.status === 'critica' || reg.targetSchoolCount >= 16
        ? Math.min(maxCut, 2 + (hashStr(`cut-${divisionId}-${state.year}`) % 3))
        : Math.min(maxCut, 1 + (hashStr(`cut2-${divisionId}-${state.year}`) % 2));
    const nextTarget = Math.max(eligibility.minTargetSchools, reg.targetSchoolCount - Math.max(1, desiredCut));
    if (nextTarget < reg.targetSchoolCount) {
      sizeIdeas.push({
        proposer: shrinkProposer,
        title: `Enxugamento do ${div.shortName} para ${nextTarget} escolas`,
        rationale:
          bounds.status === 'apertada' || bounds.status === 'critica'
            ? `Diante da caixinha ${bounds.statusLabel.toLowerCase()}, ${shrinkProposer.shortName} articula reduzir o ${div.shortName} de ${reg.targetSchoolCount} para ${nextTarget} escolas (faixa livre de ${GROUP_SIZE_MIN_SCHOOLS} a ${GROUP_SIZE_MAX_SCHOOLS}) para concentrar o rateio.`
            : nextTarget <= 12 && reg.targetSchoolCount >= 13
              ? `${shrinkProposer.shortName} propõe enxugar o ${div.shortName} para ${nextTarget} escolas, concentrando prestígio e estabelecendo descenso único (regra de ≤ 12 participantes).`
              : `${shrinkProposer.shortName} articula reduzir o ${div.shortName} para ${nextTarget} participantes buscando maior competitividade e divisão mais enxuta das receitas.`,
        proposed: { ...reg, targetSchoolCount: nextTarget },
        weight: bounds.status === 'apertada' || bounds.status === 'critica' ? 2.7 : 1.65,
      });
    }
  }

  // 1. Propostas estratégicas de ACESSO e DESCENSO (2+ vagas): EXCLUSIVAS para divisões com 13 ou mais participantes!
  if (eligibility.canEditAccessRelegation) {
    // 1a. Propostas estratégicas de ACESSO (sobem) conforme a Caixinha, tabela e rivalidades
    if (!isTop && reg.promotionCount < bounds.maxPromotion) {
      const contenders = aiSchools
        .filter(
          (s) =>
            s.lastSeasonMovement === 'relegated' ||
            (s.lastRank >= 2 && s.lastRank <= Math.min(groupCount - 1, reg.promotionCount + 4)) ||
            s.prestige >= 70
        )
        .sort((a, b) => (a.lastRank || 99) - (b.lastRank || 99));
      const sponsor = contenders[0] ?? aiSchools[0];
      const nextProm = Math.min(bounds.maxPromotion, reg.promotionCount + 1);
      accessIdeas.push({
        proposer: sponsor,
        title: `Ampliação do acesso para ${nextProm} vagas (${div.shortName})`,
        rationale: `Aproveitando a caixinha ${bounds.statusLabel.toLowerCase()} (${Math.round(bounds.fundRatio * 100)}% da meta), ${sponsor.shortName} propõe abrir ${nextProm} vagas de acesso para premiar a briga acirrada no topo da tabela.`,
        proposed: { ...reg, promotionCount: nextProm },
        weight: bounds.status === 'superavit' ? 3.2 : 2.2,
      });
    }

    if (!isTop && reg.promotionCount > bounds.minPromotion) {
      const gatekeepers = aiSchools.filter((s) => {
        const hasRivalContender = groupSchools.some(
          (r) =>
            r.id !== s.id &&
            (s.rivals.includes(r.id) || r.rivals.includes(s.id)) &&
            r.lastRank >= 2 &&
            r.lastRank <= reg.promotionCount + 1
        );
        return hasRivalContender || s.lastRank === 1 || bounds.status === 'apertada' || bounds.status === 'critica';
      });
      const sponsor = gatekeepers[0] ?? aiSchools[0];
      const nextProm = Math.max(bounds.minPromotion, reg.promotionCount - 1);
      accessIdeas.push({
        proposer: sponsor,
        title: `Restrição do acesso para ${nextProm} vaga${nextProm > 1 ? 's' : ''} (${div.shortName})`,
        rationale:
          bounds.status === 'apertada' || bounds.status === 'critica'
            ? `Diante da caixinha ${bounds.statusLabel.toLowerCase()}, ${sponsor.shortName} propõe enxugar o acesso para ${nextProm} vaga(s) e valorizar o título da divisão.`
            : `${sponsor.shortName} defende um funil mais seletivo (${nextProm} vaga(s) de acesso) para elevar o rigor técnico e frear rivais diretas.`,
        proposed: { ...reg, promotionCount: nextProm },
        weight: bounds.status === 'apertada' || bounds.status === 'critica' ? 2.8 : 1.7,
      });
    }

    // 2. Propostas estratégicas de DESCENSO (caem) conforme a Caixinha, Holding e rivalidades
    if (!isBottom && !reg.viradaDeMesaActive && baseRel < bounds.maxRelegation && bounds.fundRatio >= 0.72) {
      const hawks = aiSchools
        .filter((s) => {
          const isSafe = s.lastRank <= Math.max(4, Math.floor(groupCount * 0.45));
          const isHolding = Boolean(council?.memberSchoolIds.includes(s.id));
          const hasRivalBottom = groupSchools.some(
            (r) =>
              r.id !== s.id &&
              (s.rivals.includes(r.id) || r.rivals.includes(s.id)) &&
              r.lastRank >= Math.max(3, groupCount - baseRel - 2)
          );
          return isHolding || isSafe || hasRivalBottom;
        })
        .sort(comparePoliticalStanding);
      if (hawks.length > 0) {
        const sponsor = hawks[0];
        const rivalBottom = groupSchools.find(
          (r) =>
            r.id !== sponsor.id &&
            (sponsor.rivals.includes(r.id) || r.rivals.includes(sponsor.id)) &&
            r.lastRank >= Math.max(3, groupCount - baseRel - 2)
        );
        const nextRel = Math.min(bounds.maxRelegation, baseRel + 1);
        accessIdeas.push({
          proposer: sponsor,
          title: `Ampliação do descenso para ${nextRel} vagas (${div.shortName})`,
          rationale: rivalBottom
            ? `${sponsor.shortName} aproveita a caixinha ${bounds.statusLabel.toLowerCase()} para pressionar a parte de baixo da tabela (mirando rivais como ${rivalBottom.shortName}) com ${nextRel} rebaixamentos.`
            : `Com a caixinha ${bounds.statusLabel.toLowerCase()}, ${sponsor.shortName} argumenta que subir o descenso para ${nextRel} vagas renova o nível técnico do ${div.shortName}.`,
          proposed: { ...reg, relegationCount: nextRel },
          weight: rivalBottom ? 2.8 : 2.0,
        });
      }
    }

    if (!isBottom && !reg.viradaDeMesaActive && baseRel > bounds.minRelegation) {
      const survivors = aiSchools
        .filter(
          (s) =>
            s.lastSeasonMovement === 'promoted' ||
            s.lastRank >= Math.max(3, groupCount - baseRel - 2) ||
            Boolean(s.financialCrisis && !s.financialCrisis.settled)
        )
        .sort((a, b) => (b.lastRank || 0) - (a.lastRank || 0));
      const sponsor = survivors[0] ?? aiSchools[aiSchools.length - 1];
      const nextRel = Math.max(bounds.minRelegation, baseRel - 1);
      accessIdeas.push({
        proposer: sponsor,
        title: `Redução do descenso para ${nextRel} vaga${nextRel > 1 ? 's' : ''} (${div.shortName})`,
        rationale: `${sponsor.shortName} articula na plenária a queda do rebaixamento para ${nextRel} vaga(s), buscando proteger investimentos de barracão e estabilizar o ${div.shortName}.`,
        proposed: { ...reg, relegationCount: nextRel },
        weight: survivors.length > 0 ? 2.6 : 1.6,
      });
    }

    // 3. Pacote combinado de Acesso + Descenso em divisões intermediárias com caixinha forte
    if (
      !isTop &&
      !isBottom &&
      !reg.viradaDeMesaActive &&
      bounds.status === 'superavit' &&
      reg.promotionCount < bounds.maxPromotion &&
      baseRel < bounds.maxRelegation
    ) {
      const ambitious = aiSchools
        .filter((s) => s.lastRank >= 2 && s.lastRank <= Math.max(5, Math.floor(groupCount * 0.5)))
        .sort((a, b) => (a.lastRank || 99) - (b.lastRank || 99))[0];
      if (ambitious) {
        const nextProm = Math.min(bounds.maxPromotion, reg.promotionCount + 1);
        const nextRel = Math.min(bounds.maxRelegation, baseRel + 1);
        accessIdeas.push({
          proposer: ambitious,
          title: `Reforma de Acesso (${nextProm}) e Descenso (${nextRel}) via Caixinha`,
          rationale: `Com superávit na caixinha da liga, ${ambitious.shortName} propõe turbinar o giro do ${div.shortName}: ${nextProm} sobem e ${nextRel} descem para acirrar toda a tabela.`,
          proposed: { ...reg, promotionCount: nextProm, relegationCount: nextRel },
          weight: 2.5,
        });
      }
    }
  }

  // 4. Propostas técnicas complementares (ordem de desfile, descarte, alegorias, tempo, desempate)
  const techProposer =
    aiSchools[hashStr(`ai-prop-${divisionId}-${state.year}-${existing.length}`) % aiSchools.length];

  if (reg.orderMethod === 'draw') {
    technicalIdeas.push({
      proposer: techProposer,
      title: 'Fim do sorteio: ordem por classificação anterior',
      rationale: `${techProposer.shortName} defende premiar as melhores colocadas do último Carnaval com os horários nobres de desfile.`,
      proposed: { ...reg, orderMethod: 'previous_rank' },
      weight: 1,
    });
  } else {
    technicalIdeas.push({
      proposer: techProposer,
      title: 'Retorno do sorteio oficial na ordem de desfile',
      rationale: `${techProposer.shortName} propõe restabelecer o sorteio para dar maior imprevisibilidade e equilíbrio às noites de desfile.`,
      proposed: { ...reg, orderMethod: 'draw' },
      weight: 1,
    });
  }
  if (reg.discardRule === 'lowest') {
    technicalIdeas.push({
      proposer: techProposer,
      title: 'Fim do descarte de notas (todas as cabines valem)',
      rationale: `${techProposer.shortName} pede rigor máximo no julgamento, validando todas as notas dos jurados sem descarte.`,
      proposed: { ...reg, discardRule: 'none' },
      weight: 0.9,
    });
  } else {
    technicalIdeas.push({
      proposer: techProposer,
      title: 'Retorno do descarte da menor nota por quesito',
      rationale: `${techProposer.shortName} sugere restabelecer o descarte da menor nota para evitar distorções isoladas de cabine.`,
      proposed: { ...reg, discardRule: 'lowest' },
      weight: 1,
    });
  }

  const divFund = state.divisionFunds?.[divisionId];
  const lim = getEffectiveParadeLimits(div, divFund?.balance, divFund?.healthyTarget);
  if (lim.maxAlegorias < lim.maxAllowedAlegoriasByBudget && lim.maxAlegorias < 8) {
    const nextMax = Math.min(8, lim.maxAlegorias + 1);
    technicalIdeas.push({
      proposer: techProposer,
      title: `Ampliação para até ${nextMax} alegorias no ${div.shortName}`,
      rationale: `Com o caixa atual da liga, ${techProposer.shortName} propõe liberar até ${nextMax} carros alegóricos para elevar a grandiosidade dos desfiles.`,
      proposed: { ...reg, minAlegorias: lim.minAlegorias, maxAlegorias: nextMax },
      weight: 1,
    });
  } else if (lim.maxAlegorias > 3) {
    const nextMax = Math.max(3, lim.maxAlegorias - 1);
    const nextMin = Math.min(lim.minAlegorias, nextMax);
    technicalIdeas.push({
      proposer: techProposer,
      title: `Redução do teto de alegorias para ${nextMax} carros`,
      rationale: `${techProposer.shortName} defende limitar em ${nextMax} alegorias para conter custos de barracão e equilibrar a disputa financeira.`,
      proposed: { ...reg, minAlegorias: nextMin, maxAlegorias: nextMax },
      weight: 0.9,
    });
  }

  // Proposta estratégica de alteração da ordem de desempate (1º critério)
  const proposerPros = Object.values(state.professionals).filter((p) => p.schoolId === techProposer.id);
  const roleOvr = (r: import('../types/carnaval').StaffRole) =>
    proposerPros.find((p) => p.role === r)?.overall ?? 66;
  const rawTieCandidates: Array<{ qId: import('../types/carnaval').QuesitoId; strength: number }> = [
    { qId: 'bateria', strength: roleOvr('mestre_bateria') * 0.72 + techProposer.community * 0.28 },
    { qId: 'harmonia', strength: techProposer.community * 0.65 + roleOvr('diretor_carnaval') * 0.35 },
    { qId: 'evolucao', strength: roleOvr('diretor_carnaval') * 0.65 + techProposer.community * 0.35 },
    { qId: 'samba_enredo', strength: roleOvr('interprete') * 0.68 + techProposer.community * 0.32 },
    { qId: 'enredo', strength: roleOvr('carnavalesco') * 0.78 + techProposer.prestige * 0.22 },
    { qId: 'comissao_frente', strength: roleOvr('coreografo') * 0.8 + techProposer.prestige * 0.2 },
    { qId: 'mestre_sala_porta_bandeira', strength: roleOvr('casal_mspb') * 0.8 + techProposer.prestige * 0.2 },
  ];
  const tieCandidates = rawTieCandidates.sort((a, b) => b.strength - a.strength);

  const favTieQ = tieCandidates.find((c) => c.qId !== reg.tiebreakerOrder[0]);
  if (favTieQ) {
    const newOrder = [favTieQ.qId, ...reg.tiebreakerOrder.filter((q) => q !== favTieQ.qId)];
    const qName = getQuesitoLabel(favTieQ.qId, div.city);
    technicalIdeas.push({
      proposer: techProposer,
      title: `Novo 1º critério de desempate: ${qName}`,
      rationale: `${techProposer.shortName} defende colocar ${qName} como primeiro critério de desempate na apuração final do ${div.shortName} para valorizar o rendimento técnico de pista.`,
      proposed: { ...reg, tiebreakerOrder: newOrder },
      weight: 1.1,
    });
  }

  // Grupos com 14+ escolas: combina pautas de Acesso & Descenso (~52%), ajuste livre de participantes (~28%) e pautas técnicas (~20%)
  // Grupos menores (< 14 escolas): alterações graduais de tamanho (~54%) e pautas técnicas (~46%)
  const poolRoll = Math.random();
  let chosenPool: CandidateIdea[];
  if (accessIdeas.length > 0 && sizeIdeas.length > 0) {
    const sizeShare =
      bounds.status === 'critica' || bounds.status === 'apertada' || bounds.status === 'superavit'
        ? 0.34
        : 0.26;
    if (poolRoll < 0.52) {
      chosenPool = accessIdeas;
    } else if (poolRoll < 0.52 + sizeShare || technicalIdeas.length === 0) {
      chosenPool = sizeIdeas;
    } else {
      chosenPool = technicalIdeas;
    }
  } else if (accessIdeas.length > 0 && (technicalIdeas.length === 0 || poolRoll < 0.7)) {
    chosenPool = accessIdeas;
  } else if (sizeIdeas.length > 0 && (technicalIdeas.length === 0 || poolRoll < 0.54)) {
    chosenPool = sizeIdeas;
  } else {
    chosenPool = technicalIdeas;
  }
  if (chosenPool.length === 0) return { nextState: state, proposal: null };

  const totalWeight = chosenPool.reduce((acc, item) => acc + item.weight, 0);
  let cursor = Math.random() * totalWeight;
  let picked = chosenPool[0];
  for (const item of chosenPool) {
    cursor -= item.weight;
    if (cursor <= 0) {
      picked = item;
      break;
    }
  }

  const proposer = picked.proposer;
  const changes = summarizeRegulationChanges(reg, picked.proposed, div.city);
  if (changes.length === 0) return { nextState: state, proposal: null };

  const manifestations = buildRegulationManifestations(
    state,
    divisionId,
    picked.proposed,
    proposer.id
  );

  const proposal: PendingRegulationProposal = {
    id: `prop_ai_${state.year}_${divisionId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    year: state.year,
    leagueId: div.leagueId,
    divisionId,
    proposerSchoolId: proposer.id,
    proposerSchoolName: proposer.shortName,
    proposerPresidentName: getSchoolPresidentName(proposer),
    proposedByAI: true,
    title: picked.title,
    rationale: picked.rationale,
    changes,
    proposedRegulation: picked.proposed,
    manifestations,
    status: 'pending',
  };

  const league = state.leagues[div.leagueId];
  const protestNames = manifestations
    .filter((m) => m.stance === 'protest')
    .map((m) => m.schoolName);

  return {
    proposal,
    nextState: {
      ...state,
      pendingRegulationProposals: [proposal, ...existing.filter((p) => p.year >= state.year - 1)],
      news: [
        {
          id: `news_ai_prop_${state.year}_${divisionId}_${Date.now()}`,
          year: state.year,
          city: div.city,
          type: 'regulation' as const,
          headline: `Plenária da ${league.acronym}: ${proposer.shortName} propõe "${picked.title}"`,
          detail:
            protestNames.length > 0
              ? `Pauta aberta à votação de todas as escolas do ${div.shortName}. ${protestNames.join(', ')} já se manifestaram contra.`
              : `Todas as ${groupSchools.length} agremiações do ${div.shortName} votarão a proposta em plenária.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Conclui a votação em plenária de uma proposta pendente de regulamento (da IA),
 * computando o voto do jogador (se presidente no grupo) e das demais escolas.
 */
export function votePendingRegulationProposal(
  rawState: GameState,
  proposalId: string,
  playerVote?: 'for' | 'against' | 'abstain'
): { nextState: GameState; voteRecord: LeaguePlenaryVote | null } {
  const existing = rawState.pendingRegulationProposals ?? [];
  const target = existing.find((p) => p.id === proposalId && p.status === 'pending');
  if (!target) return { nextState: rawState, voteRecord: null };
  if (!canPlayerActInDivision(rawState, target.divisionId)) {
    return { nextState: rawState, voteRecord: null };
  }

  const { nextState: votedState, voteRecord } = holdRegulationPlenary(
    rawState,
    target.divisionId,
    target.proposedRegulation,
    {
      proposerSchoolId: target.proposerSchoolId,
      proposedByAI: target.proposedByAI,
      playerVote,
      titleOverride: `${target.title} · ${rawState.divisions[target.divisionId]?.shortName ?? ''} (${rawState.year})`,
    }
  );

  return {
    voteRecord,
    nextState: {
      ...votedState,
      pendingRegulationProposals: (votedState.pendingRegulationProposals ?? []).map((p) =>
        p.id === proposalId ? { ...p, status: 'resolved' as const } : p
      ),
    },
  };
}

/**
 * Na plenária de Maio, escolas individuais da IA podem protocolar propostas de regulamento
 * (especialmente Acesso e Descenso guiados pela Caixinha da Liga):
 * - No grupo do jogador: fica pendente para o jogador votar junto às coirmãs.
 * - Em outras divisões controladas pela IA: até 2 divisões deliberam e votam autonomamente
 *   para manter todo o ecossistema do Carnaval vivo e competitivo.
 */
export function maybeGenerateSeasonalAiProposals(rawState: GameState): GameState {
  let state = ensureCouncilsState(rawState);
  const playerSchool = state.playerSchoolId ? state.schools[state.playerSchoolId] : null;
  const targetDivId = playerSchool?.divisionId ?? state.selectedDivisionId;
  const playerIsExecutive =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode;

  // No grupo do jogador: 100% determinístico quando há Bloco de Sobrevivência (Alta Cúpula), senão 75%
  if (targetDivId) {
    const targetSurvival = evaluateAltaCupulaSurvivalPressure(state, targetDivId);
    if (targetSurvival.mobilized || Math.random() < 0.75) {
      const gen = generateAiRegulationProposalForDivision(state, targetDivId, { aiAuto: true });
      state = gen.nextState;
      // Se o jogador NÃO é presidente executivo (ex.: Conselheiro de Oposição, Carnavalesco ou Modo Diretor),
      // a própria plenária da IA delibera e vota automaticamente a proposta!
      if (!playerIsExecutive && gen.proposal) {
        const voted = holdRegulationPlenary(state, targetDivId, gen.proposal.proposedRegulation, {
          proposerSchoolId: gen.proposal.proposerSchoolId,
          proposedByAI: true,
          aiAuto: true,
          titleOverride: `${gen.proposal.title} · ${state.divisions[targetDivId]?.shortName ?? ''} (${state.year})`,
        });
        state = {
          ...voted.nextState,
          pendingRegulationProposals: (voted.nextState.pendingRegulationProposals ?? []).map((p) =>
            p.id === gen.proposal!.id ? { ...p, status: 'resolved' as const } : p
          ),
        };
      }
    }
  }

  // Nas demais divisões: prioriza 100% divisões sob pressão do Mod Alta Cúpula + até 2 divisões regulares
  const otherDivIds = (Object.keys(state.divisions) as DivisionId[]).filter(
    (dId) => dId !== targetDivId
  );
  let resolvedRegular = 0;
  for (const dId of otherDivIds) {
    const survival = evaluateAltaCupulaSurvivalPressure(state, dId);
    const mustReact = survival.mobilized && (survival.desiredExpansionDelta > 0 || survival.prefersRelegationCut);
    if (!mustReact) {
      if (resolvedRegular >= 2) continue;
      if (Math.random() > 0.24) continue;
    }
    const gen = generateAiRegulationProposalForDivision(state, dId, { aiAuto: true });
    if (!gen.proposal) continue;
    state = gen.nextState;
    const voted = holdRegulationPlenary(state, dId, gen.proposal.proposedRegulation, {
      proposerSchoolId: gen.proposal.proposerSchoolId,
      proposedByAI: true,
      aiAuto: true,
      titleOverride: `${gen.proposal.title} · ${state.divisions[dId]?.shortName ?? ''} (${state.year})`,
    });
    state = {
      ...voted.nextState,
      pendingRegulationProposals: (voted.nextState.pendingRegulationProposals ?? []).map((p) =>
        p.id === gen.proposal!.id ? { ...p, status: 'resolved' as const } : p
      ),
    };
    if (!mustReact) {
      resolvedRegular += 1;
    }
  }

  return state;
}

/**
 * Dispara reação imediata das escolas IA quando o jogador aumenta o número de protegidas
 * no Mod Alta Cúpula (protocola proposta do Bloco de Sobrevivência na plenária da divisão afetada).
 */
export function triggerImmediateAltaCupulaAiReaction(
  rawState: GameState,
  divisionId: DivisionId
): { nextState: GameState; triggered: boolean; summary?: string } {
  const survival = evaluateAltaCupulaSurvivalPressure(rawState, divisionId);
  if (!survival.mobilized || (survival.desiredExpansionDelta <= 0 && !survival.prefersRelegationCut)) {
    return { nextState: rawState, triggered: false };
  }
  if (rawState.phase === 'apuracao') {
    return { nextState: rawState, triggered: false };
  }

  const state = ensureCouncilsState(rawState);
  const existing = (state.pendingRegulationProposals ?? []).find(
    (p) => p.divisionId === divisionId && p.year === state.year && p.status === 'pending'
  );
  if (existing?.survivalBlocMeta) {
    return { nextState: state, triggered: false };
  }

  const gen = generateAiRegulationProposalForDivision(state, divisionId, { aiAuto: true });
  if (!gen.proposal || !gen.proposal.survivalBlocMeta) {
    return { nextState: state, triggered: false };
  }

  // Se não for a divisão executiva do jogador, a IA já delibera e vota na plenária imediatamente
  const playerIsExecInDiv =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode &&
    Boolean(state.playerSchoolId && state.schools[state.playerSchoolId]?.divisionId === divisionId);

  if (!playerIsExecInDiv) {
    const voted = holdRegulationPlenary(gen.nextState, divisionId, gen.proposal.proposedRegulation, {
      proposerSchoolId: gen.proposal.proposerSchoolId,
      proposedByAI: true,
      aiAuto: true,
      titleOverride: `${gen.proposal.title} · ${state.divisions[divisionId]?.shortName ?? ''} (${state.year})`,
    });
    return {
      triggered: true,
      summary: voted.voteRecord?.summary ?? gen.proposal.rationale,
      nextState: {
        ...voted.nextState,
        pendingRegulationProposals: (voted.nextState.pendingRegulationProposals ?? []).map((p) =>
          p.id === gen.proposal!.id ? { ...p, status: 'resolved' as const } : p
        ),
      },
    };
  }

  return {
    triggered: true,
    summary: gen.proposal.rationale,
    nextState: gen.nextState,
  };
}

/**
 * Permite a uma escola indicar um representante (NÃO pode ser o presidente de escola!)
 * para concorrer à presidência independente da liga (mandato de 5 anos).
 *
 * Regra oficial:
 * - Escolas da Holding podem indicar representantes individualmente a qualquer momento.
 * - Escolas FORA da Holding só podem indicar 1 candidato conjunto de oposição DEPOIS de formarem
 *   uma aliança diplomática entre si na liga.
 */
export function nominateLeaguePresidentCandidate(
  rawState: GameState,
  leagueId: LeagueId,
  schoolId: string,
  candidateName: string
): { nextState: GameState; ok: boolean; message: string } {
  const state = ensureCouncilsState(rawState);
  const council = state.councils?.[leagueId];
  const school = state.schools[schoolId];
  if (!council || !school) {
    return { nextState: state, ok: false, message: 'Liga ou escola não encontrada.' };
  }
  if (!isSchoolInLeague(state, schoolId, leagueId)) {
    return {
      nextState: state,
      ok: false,
      message: `Jurisdição bloqueada: a ${school.shortName} não pertence à ${state.leagues[leagueId]?.acronym ?? leagueId}.`,
    };
  }
  if (!state.directorMode && (state.playerRole === 'carnavalesco' || state.playerSchoolId !== schoolId)) {
    return {
      nextState: state,
      ok: false,
      message: 'Apenas a presidência da sua própria escola pode indicar candidatos na sua liga.',
    };
  }

  const eligibility = canSchoolNominateLeaguePresident(state, leagueId, schoolId);
  if (!eligibility.allowed && !state.directorMode) {
    return {
      nextState: state,
      ok: false,
      message: eligibility.reason,
    };
  }

  const trimmed = candidateName.trim();
  if (trimmed.length < 3) {
    return { nextState: state, ok: false, message: 'Informe um nome válido para o representante.' };
  }
  // Valida que não é o presidente em exercício de nenhuma escola de samba
  const isSchoolPres = Object.values(state.schools).some(
    (s) => (s.presidentName ?? '').trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (isSchoolPres) {
    return {
      nextState: state,
      ok: false,
      message: 'O presidente da liga não pode comandar simultaneamente uma escola de samba. Indique outro representante!',
    };
  }

  // Se for indicação pela Aliança de Oposição fora da Holding, substitui eventual indicação anterior da mesma aliança (1 candidato unificado!)
  const nextNominated = { ...(council.nominatedCandidateBySchool ?? {}) };
  if (eligibility.role === 'outsider_alliance') {
    for (const allyId of eligibility.alliance.alliedSchoolIds) {
      delete nextNominated[allyId];
    }
  }
  nextNominated[schoolId] = trimmed;

  const isAlliancePick = eligibility.role === 'outsider_alliance';
  return {
    ok: true,
    message: isAlliancePick
      ? `${trimmed} foi registrado como candidato UNIFICADO da Aliança de Oposição (${eligibility.alliance.alliedSchoolIds.length} escolas fora da Holding) à presidência da ${state.leagues[leagueId].acronym}!`
      : `${trimmed} foi registrado como candidato da Holding (indicado pela ${school.shortName}) à presidência da ${state.leagues[leagueId].acronym}!`,
    nextState: {
      ...state,
      councils: {
        ...state.councils!,
        [leagueId]: {
          ...council,
          nominatedCandidateBySchool: nextNominated,
        },
      },
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Realiza a eleição presidencial da liga (mandato de 5 anos).
 * - Enquanto não houver Aliança das escolas fora da Holding, apenas escolas da Holding lançam candidatos individuais.
 * - Quando a Aliança fora da Holding está formada, o bloco aliado lança 1 candidato unificado de oposição
 *   para enfrentar o(s) candidato(s) da Holding em uma disputa intensa e competitiva!
 */
export function holdLeaguePresidentElection(
  rawState: GameState,
  leagueId: LeagueId,
  playerVoteCandidateSchoolId?: string,
  options?: { aiAuto?: boolean }
): { nextState: GameState; record: LeaguePresidentElectionRecord | null; message: string } {
  const state = ensureCouncilsState(rawState);
  const council = state.councils?.[leagueId];
  const league = state.leagues[leagueId];
  if (!council || !league) {
    return { nextState: state, record: null, message: 'Liga não encontrada.' };
  }

  // Jurisdição estrita: jogador só pode convocar/votar eleição na SUA própria liga
  if (!options?.aiAuto && !canPlayerActInLeague(state, leagueId)) {
    return {
      nextState: state,
      record: null,
      message: `Jurisdição bloqueada: apenas escolas pertencentes à ${league.acronym} podem votar ou convocar eleições nesta liga.`,
    };
  }

  const leagueSchools = getSchoolsInLeague(state, leagueId);
  if (leagueSchools.length === 0) {
    return { nextState: state, record: null, message: 'Sem escolas na liga.' };
  }

  const alliance = evaluateOutsiderLeagueAlliance(state, leagueId);
  const holdingSet = new Set<string>(alliance.holdingMemberIds);
  const alliedOutsiderSet = new Set<string>(alliance.alliedSchoolIds);

  const forbidden = new Set<string>(
    Object.values(state.schools).map((s) => (s.presidentName ?? '').toLowerCase())
  );

  const nominatedMap = council.nominatedCandidateBySchool ?? {};
  const candidates: LeaguePresidentCandidate[] = [];
  const addedSchools = new Set<string>();

  // 1) Candidatos indicados por escolas DA HOLDING (podem lançar individualmente)
  for (const [schId, candName] of Object.entries(nominatedMap)) {
    const sch = state.schools[schId];
    if (!sch || !isSchoolInLeague(state, schId, leagueId) || !holdingSet.has(schId)) continue;
    addedSchools.add(schId);
    forbidden.add(candName.toLowerCase());
    candidates.push({
      id: `lpc_${state.year}_${schId}`,
      name: candName,
      nominatedBySchoolId: schId,
      nominatedBySchoolName: `${sch.shortName} · Holding`,
      votes: 0,
    });
  }

  // Completa chapa da Holding (até 2 se houver Aliança de Oposição, ou até 3 se só a Holding disputar)
  const maxHoldingCandidates = alliance.isAllianceFormed ? 2 : 3;
  const holdingPool = alliance.holdingMemberIds
    .map((id) => state.schools[id])
    .filter((s): s is School => Boolean(s))
    .sort((a, b) => getSchoolInfluence(b) + b.prestige - (getSchoolInfluence(a) + a.prestige));

  for (const sch of holdingPool) {
    if (candidates.length >= maxHoldingCandidates) break;
    if (addedSchools.has(sch.id)) continue;
    addedSchools.add(sch.id);
    const execName = generateIndependentLeagueExecName(`${leagueId}-${state.year}-${sch.id}`, forbidden);
    forbidden.add(execName.toLowerCase());
    candidates.push({
      id: `lpc_${state.year}_${sch.id}`,
      name: execName,
      nominatedBySchoolId: sch.id,
      nominatedBySchoolName: `${sch.shortName} · Holding`,
      votes: 0,
    });
  }

  // 2) Candidato UNIFICADO da Aliança de Oposição (SOMENTE se a aliança fora da Holding estiver formada!)
  let oppositionCandidateSchoolId: string | null = null;
  if (alliance.isAllianceFormed) {
    const chosenSchoolId = alliance.nominatedBySchoolId ?? alliance.leaderSchoolId;
    const leaderSch = chosenSchoolId ? state.schools[chosenSchoolId] : null;
    if (leaderSch) {
      oppositionCandidateSchoolId = leaderSch.id;
      const oppName =
        alliance.nominatedCandidateName ??
        generateIndependentLeagueExecName(`${leagueId}-${state.year}-opp-${leaderSch.id}`, forbidden);
      forbidden.add(oppName.toLowerCase());
      candidates.push({
        id: `lpc_${state.year}_opp_${leaderSch.id}`,
        name: oppName,
        nominatedBySchoolId: leaderSch.id,
        nominatedBySchoolName: `Aliança de Oposição (${leaderSch.shortName} + ${Math.max(1, alliance.alliedSchoolIds.length - 1)})`,
        votes: 0,
      });
    }
  }

  // Fallback seguro caso liga ainda não tenha Holding povoada
  if (candidates.length === 0) {
    const first = leagueSchools[0];
    candidates.push({
      id: `lpc_${state.year}_${first.id}`,
      name: generateIndependentLeagueExecName(`${leagueId}-${state.year}`, forbidden),
      nominatedBySchoolId: first.id,
      nominatedBySchoolName: first.shortName,
      votes: 0,
    });
  }

  // Identifica o principal nome da Holding para evitar racha suicida quando enfrenta a Aliança de Oposição
  const holdingCandidates = candidates.filter((c) => holdingSet.has(c.nominatedBySchoolId));
  const primaryHoldingCand =
    [...holdingCandidates].sort((a, b) => {
      const sa = state.schools[a.nominatedBySchoolId];
      const sb = state.schools[b.nominatedBySchoolId];
      return (sb ? getSchoolInfluence(sb) + sb.prestige : 0) - (sa ? getSchoolInfluence(sa) + sa.prestige : 0);
    })[0] ?? candidates[0];
  const oppositionCand = oppositionCandidateSchoolId
    ? candidates.find((c) => c.nominatedBySchoolId === oppositionCandidateSchoolId) ?? null
    : null;

  const playerManagedId =
    !options?.aiAuto && !state.directorMode && canPlayerActInLeague(state, leagueId)
      ? state.playerSchoolId
      : null;

  for (const voter of leagueSchools) {
    let pick: LeaguePresidentCandidate;
    if (voter.id === playerManagedId && playerVoteCandidateSchoolId) {
      pick =
        candidates.find((c) => c.nominatedBySchoolId === playerVoteCandidateSchoolId) ?? candidates[0];
    } else if (voter.id === playerManagedId && oppositionCand && alliedOutsiderSet.has(voter.id)) {
      pick = oppositionCand;
    } else if (holdingSet.has(voter.id)) {
      // Membros da Holding votam coesos no bloco da Holding (concentram no nome mais forte se houver Aliança de Oposição!)
      if (oppositionCand && primaryHoldingCand && Math.random() < 0.78) {
        pick = primaryHoldingCand;
      } else {
        let best = holdingCandidates[0] ?? candidates[0];
        let bestScore = -999;
        for (const c of holdingCandidates.length > 0 ? holdingCandidates : candidates) {
          if (voter.id === c.nominatedBySchoolId) {
            best = c;
            break;
          }
          const rel = voter.diplomacy?.[c.nominatedBySchoolId] ?? 60;
          const candSch = state.schools[c.nominatedBySchoolId];
          const inf = candSch ? getSchoolInfluence(candSch) : 55;
          const score = rel * 0.6 + inf * 0.4 + (Math.random() * 16 - 8);
          if (score > bestScore) {
            bestScore = score;
            best = c;
          }
        }
        pick = best;
      }
    } else if (oppositionCand && alliedOutsiderSet.has(voter.id)) {
      // Integrantes da Aliança de Oposição votam em bloco (~90%) no candidato conjunto contra a Holding!
      pick = Math.random() < 0.9 ? oppositionCand : primaryHoldingCand;
    } else {
      // Escolas de fora ainda não alinhadas decidem competitivamente por diplomacia, força da aliança e influência
      let best = candidates[0];
      let bestScore = -999;
      for (const c of candidates) {
        const isOpp = oppositionCand && c.id === oppositionCand.id;
        const candSchool = state.schools[c.nominatedBySchoolId];
        const rel = isOpp
          ? Math.round(
              alliance.alliedSchoolIds.reduce(
                (acc, id) => acc + (voter.diplomacy?.[id] ?? 55),
                0
              ) / Math.max(1, alliance.alliedSchoolIds.length)
            )
          : voter.diplomacy?.[c.nominatedBySchoolId] ?? 55;
        const inf = candSchool ? getSchoolInfluence(candSchool) : 50;
        const patronBonus = candSchool?.patronId ? 8 : 0;
        const blocBonus = isOpp
          ? Math.round(alliance.allianceStrengthScore * 0.16) + 6
          : holdingSet.has(c.nominatedBySchoolId)
            ? 9
            : 0;
        const score = rel * 0.62 + inf * 0.34 + patronBonus + blocBonus + (Math.random() * 22 - 11);
        if (score > bestScore) {
          bestScore = score;
          best = c;
        }
      }
      pick = best;
    }
    pick.votes += 1;
  }

  candidates.sort((a, b) => b.votes - a.votes);
  const top = candidates[0];
  const winnerIsOpposition = Boolean(oppositionCand && top.id === oppositionCand.id);
  const winner: LeaguePresident = {
    name: top.name,
    nominatedBySchoolId: top.nominatedBySchoolId,
    nominatedBySchoolName: top.nominatedBySchoolName,
    termStartYear: state.year,
    termEndYear: state.year + 4, // 5 anos de mandato
    isHoldingAppointee: holdingSet.has(top.nominatedBySchoolId),
    relationsBySchool: seedLeaguePresidentRelations(state, leagueId, top.nominatedBySchoolId),
    sanctionCount: 0,
    vetoCount: 0,
  };

  // Se o candidato da Aliança de Oposição venceu, ajusta afinidades presidenciais com todo o bloco aliado!
  if (winnerIsOpposition) {
    const relMap = { ...(winner.relationsBySchool ?? {}) };
    for (const allyId of alliance.alliedSchoolIds) {
      relMap[allyId] = Math.max(relMap[allyId] ?? 65, 82);
    }
    winner.relationsBySchool = relMap;
  }

  const scoreboard = candidates.map((c) => `${c.name} (${c.nominatedBySchoolName}): ${c.votes}`).join(' · ');
  const summary = winnerIsOpposition
    ? `VIRADA ELEITORAL! ${winner.name}, candidato da Aliança de Oposição fora da Holding, venceu a presidência da ${league.acronym} (${winner.termStartYear}–${winner.termEndYear}). Placar: ${scoreboard}.`
    : `${winner.name} (${winner.nominatedBySchoolName}) eleito presidente da ${league.acronym} para o mandato ${winner.termStartYear}–${winner.termEndYear}. Placar: ${scoreboard}.`;

  const record: LeaguePresidentElectionRecord = {
    year: state.year,
    leagueId,
    winner,
    candidates,
    summary,
  };

  const nextCouncil: LeagueCouncil = {
    ...council,
    president: winner,
    nominatedCandidateBySchool: {},
    presidentElectionHistory: [record, ...(council.presidentElectionHistory ?? [])].slice(0, 5),
  };

  return {
    record,
    message: summary,
    nextState: {
      ...state,
      councils: { ...state.councils!, [leagueId]: nextCouncil },
      news: [
        {
          id: `news_lpres_${state.year}_${leagueId}_${Date.now()}`,
          year: state.year,
          city: league.city,
          type: 'regulation' as const,
          headline: winnerIsOpposition
            ? `Aliança fora da Holding vence! ${winner.name} assume a presidência da ${league.acronym}`
            : `${winner.name} é eleito presidente da ${league.acronym} (${winner.termStartYear}–${winner.termEndYear})`,
          detail: summary,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

/**
 * Dinâmica de IA: fortalece e ajusta relações diplomáticas bilateralmente entre escolas
 * na virada de temporada (criando blocos de aliança orgânicos).
 */
export function driftAiDiplomacy(schools: Record<string, School>): Record<string, School> {
  const next: Record<string, School> = { ...schools };
  const all = Object.values(schools);
  for (const s of all) {
    const dip = { ...(s.diplomacy ?? {}) };
    const peers = all.filter((p) => p.divisionId === s.divisionId && p.id !== s.id);
    for (const p of peers) {
      if (Math.random() > 0.42) continue;
      const cur = dip[p.id] ?? (s.rivals.includes(p.id) ? 35 : 55);
      const isRival = s.rivals.includes(p.id) || p.rivals.includes(s.id);
      const titleFriction = s.lastRank <= 2 && p.lastRank <= 2 ? -3 : 0;
      const coPromotedBond =
        s.lastSeasonMovement === 'promoted' && p.lastSeasonMovement === 'promoted' ? 4 : 0;
      const samePatronBond = s.patronId && s.patronId === p.patronId ? 5 : 0;
      const baseDrift = isRival
        ? Math.floor(Math.random() * 9) - 5
        : Math.floor(Math.random() * 11) - 4;
      dip[p.id] = Math.max(10, Math.min(100, cur + baseDrift + titleFriction + coPromotedBond + samePatronBond));
    }
    next[s.id] = { ...s, diplomacy: dip };
  }
  return next;
}

/**
 * Verifica se uma escola possui aliança com MAIS DA METADE (>50%) do seu grupo
 * (relação diplomática >= 68 com as coirmãs, incluindo a própria escola no bloco).
 */
export function getAlliedBlocInDivision(
  state: GameState,
  leaderSchoolId: string
): {
  divisionId: DivisionId;
  totalInDivision: number;
  alliedSchools: School[];
  requiredForMajority: number;
  hasMajority: boolean;
} {
  const leader = state.schools[leaderSchoolId];
  const divId = leader?.divisionId ?? state.selectedDivisionId;
  const divSchools = Object.values(state.schools).filter((s) => s.divisionId === divId);
  const allied = divSchools.filter((s) => {
    if (s.id === leaderSchoolId) return true;
    const rel = leader?.diplomacy?.[s.id] ?? s.diplomacy?.[leaderSchoolId] ?? 55;
    return rel >= 68;
  });
  const required = Math.floor(divSchools.length / 2) + 1;
  return {
    divisionId: divId,
    totalInDivision: divSchools.length,
    alliedSchools: allied,
    requiredForMajority: required,
    hasMajority: allied.length >= required && divSchools.length >= 4,
  };
}

/**
 * Funda uma NOVA LIGA na divisão quando uma aliança ultrapassa 50% das escolas do grupo.
 * A holding aliada assume o monopólio inicial (assentos do conselho + presidente indicado da holding)
 * e, ao fim do mandato de 5 anos, realiza eleições normais na nova liga.
 */
/**
 * Retorna a sigla limpa de exibição de uma liga (jamais exibe prefixos técnicos como "CUSTOM_").
 */
function stripCustomLeaguePrefix(raw: string): string {
  return raw
    .replace(/^custom[\s_-]+/i, '')
    .replace(/\bcustom[\s_-]*/gi, '')
    .replace(/^liga_/i, '')
    .replace(/_\d{4}(?:_\d+)?$/, '')
    .replace(/_/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function getLeagueDisplayAcronym(
  state: Pick<GameState, 'leagues'>,
  leagueId: LeagueId | undefined
): string {
  if (!leagueId) return 'LIGA';
  const league = state.leagues?.[leagueId];
  if (league?.acronym?.trim()) {
    const cleanedAcronym = stripCustomLeaguePrefix(league.acronym.trim());
    if (cleanedAcronym) return cleanedAcronym.toUpperCase();
  }
  // Fallback seguro para saves antigos com IDs legados (ex.: CUSTOM_NOVA_2028 -> NOVA)
  const cleaned = stripCustomLeaguePrefix(String(leagueId));
  return cleaned ? cleaned.toUpperCase() : 'LIGA';
}

/**
 * Retorna o nome oficial de exibição de uma liga (sem expor IDs técnicos ou "custom").
 */
export function getLeagueDisplayName(
  state: Pick<GameState, 'leagues'>,
  leagueId: LeagueId | undefined
): string {
  if (!leagueId) return 'Liga Independente';
  const league = state.leagues?.[leagueId];
  if (league?.name?.trim()) {
    const cleanedName = league.name
      .trim()
      .replace(/^custom[\s_-]+/i, '')
      .replace(/\bcustom\b[\s_-]*/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleanedName) return cleanedName;
  }
  return getLeagueDisplayAcronym(state, leagueId);
}

function buildCleanBreakawayLeagueId(
  existingLeagues: Record<LeagueId, League>,
  acronym: string,
  year: number
): LeagueId {
  const cleanCode = acronym.replace(/[^A-Z0-9]/gi, '').toUpperCase() || 'NOVA';
  let candidate: LeagueId = `LIGA_${cleanCode}_${year}`;
  let suffix = 2;
  while (existingLeagues[candidate]) {
    candidate = `LIGA_${cleanCode}_${year}_${suffix}`;
    suffix++;
  }
  return candidate;
}

/**
 * Funda uma NOVA LIGA independente na divisão quando uma aliança ultrapassa 50% das escolas do grupo.
 * Cria liga com nome/sigla limpos (sem "custom"), conselho/diretoria próprios, presidência independente
 * e caixa próprio (DivisionFundState independente com aporte fundador das aliadas).
 */
export function foundBreakawayLeague(
  rawState: GameState,
  leaderSchoolId: string,
  params: {
    name: string;
    acronym: string;
    holdingPresidentName: string;
    newRegulation?: Partial<DivisionRegulation>;
    aiAuto?: boolean;
  }
): { nextState: GameState; ok: boolean; message: string } {
  const state = ensureDivisionFundsState(ensureCouncilsState(rawState));
  const leader = state.schools[leaderSchoolId];
  if (!leader) return { nextState: state, ok: false, message: 'Escola não encontrada.' };
  if (
    !params.aiAuto &&
    !state.directorMode &&
    (state.playerRole === 'carnavalesco' ||
      state.presidency?.councilOppositionMode ||
      state.playerSchoolId !== leaderSchoolId)
  ) {
    return {
      nextState: state,
      ok: false,
      message:
        'Jurisdição bloqueada: apenas a presidência em exercício da sua própria escola pode fundar uma nova liga na divisão.',
    };
  }

  const bloc = getAlliedBlocInDivision(state, leaderSchoolId);
  if (!bloc.hasMajority && !state.directorMode) {
    return {
      nextState: state,
      ok: false,
      message: `É necessário formar aliança com mais da metade do grupo (${bloc.requiredForMajority}/${bloc.totalInDivision} escolas com relação >= 68). Atual: ${bloc.alliedSchools.length}.`,
    };
  }

  const name = params.name.trim();
  const acronym = params.acronym.trim().toUpperCase();
  const presName = params.holdingPresidentName.trim();
  if (name.length < 4 || acronym.length < 2 || presName.length < 3) {
    return {
      nextState: state,
      ok: false,
      message: 'Preencha nome da nova liga, sigla e nome do representante da holding.',
    };
  }

  const isSchoolPres = Object.values(state.schools).some(
    (s) => (s.presidentName ?? '').trim().toLowerCase() === presName.toLowerCase()
  );
  if (isSchoolPres) {
    return {
      nextState: state,
      ok: false,
      message: 'O presidente da nova liga não pode acumular a presidência de uma escola de samba.',
    };
  }

  const div = state.divisions[bloc.divisionId];
  const oldLeague = state.leagues[div.leagueId];
  const newLeagueId = buildCleanBreakawayLeagueId(state.leagues, acronym, state.year);
  const holdingIds = bloc.alliedSchools.map((s) => s.id);

  const newLeague: League = {
    id: newLeagueId,
    city: div.city,
    name,
    acronym,
    awardName: `Troféu ${acronym}`,
    venue: oldLeague?.venue ?? (div.city === 'RJ' ? 'Marquês de Sapucaí' : 'Sambódromo do Anhembi'),
    isBreakaway: true,
    foundedYear: state.year,
    holdingSchoolIds: holdingIds,
  };

  const maxSeats = Math.min(5, Math.max(3, holdingIds.length));
  const councilMembers = [...bloc.alliedSchools]
    .sort((a, b) => (a.id === leaderSchoolId ? -1 : b.id === leaderSchoolId ? 1 : comparePoliticalStanding(a, b)))
    .slice(0, maxSeats)
    .map((s) => s.id);

  // Bônus de influência política e aporte fundador das escolas aliadas para o caixa próprio da nova liga
  const nextSchools = { ...state.schools };
  const divSchools = Object.values(nextSchools).filter((s) => s.divisionId === div.id);
  let foundingTreasury = 0;
  for (const id of holdingIds) {
    const sc = nextSchools[id];
    if (!sc) continue;
    const seedContribution = Math.min(
      Math.round(div.baseBudget * 0.08),
      Math.max(0, Math.round(sc.budget * 0.035))
    );
    foundingTreasury += seedContribution;
    nextSchools[id] = {
      ...sc,
      budget: sc.budget - seedContribution,
      politicalInfluence: Math.min(100, getSchoolInfluence(sc) + 8),
    };
  }

  const updatedDiv = {
    ...div,
    leagueId: newLeagueId,
    regulation: {
      ...div.regulation,
      ...(params.newRegulation ?? {}),
    },
  };

  // Cria caixa próprio (DivisionFundState independente, sem dívidas ou multas da liga anterior)
  const prevFund = state.divisionFunds?.[div.id];
  const baseAnnualCost = prevFund?.annualCostPerSchool ?? Math.round(div.baseBudget * 0.16);
  const healthyTarget = Math.max(
    prevFund?.healthyTarget ?? Math.round(baseAnnualCost * Math.max(8, divSchools.length) * 1.1),
    Math.round(baseAnnualCost * Math.max(8, divSchools.length))
  );
  const initialBalance = Math.max(
    Math.round(healthyTarget * 0.55),
    foundingTreasury + Math.round(div.baseBudget * 0.25)
  );
  const nextDivisionFunds = {
    ...(state.divisionFunds ?? {}),
    [div.id]: {
      ...(prevFund ?? {
        divisionId: div.id,
        year: state.year,
        annualCostPerSchool: baseAnnualCost,
        collectedThisYear: 0,
        finesCollectedThisYear: 0,
        obligations: {},
        sizeVoteHistory: [],
      }),
      divisionId: div.id,
      year: state.year,
      balance: initialBalance,
      healthyTarget,
      collectedThisYear: foundingTreasury,
      finesCollectedThisYear: 0,
      deficitSurchargeActive: false,
      sizeVoteHistory: [],
    },
  };

  const draftWithNewLeague: GameState = {
    ...state,
    leagues: { ...state.leagues, [newLeagueId]: newLeague },
    divisions: { ...state.divisions, [div.id]: updatedDiv },
    schools: nextSchools,
    divisionFunds: nextDivisionFunds,
  };

  const relationsBySchool = seedLeaguePresidentRelations(draftWithNewLeague, newLeagueId, leader.id);
  for (const allyId of holdingIds) {
    relationsBySchool[allyId] = Math.max(relationsBySchool[allyId] ?? 72, 82);
  }

  const newCouncil: LeagueCouncil = {
    leagueId: newLeagueId,
    maxSeats,
    memberSchoolIds: councilMembers,
    lastElectionYear: state.year,
    president: {
      name: presName,
      nominatedBySchoolId: leader.id,
      nominatedBySchoolName: `${leader.shortName} (Holding)`,
      termStartYear: state.year,
      termEndYear: state.year + 4, // depois do mandato de 5 anos, eleições normais
      isHoldingAppointee: true,
      relationsBySchool,
      sanctionCount: 0,
      vetoCount: 0,
    },
    presidentElectionHistory: [],
    nominatedCandidateBySchool: {},
    plenaryHistory: [
      {
        id: `plen_break_${state.year}_${Date.now()}`,
        year: state.year,
        leagueId: newLeagueId,
        divisionId: div.id,
        type: 'breakaway_league',
        title: `Fundação da ${acronym} · Nova Liga do ${div.shortName}`,
        summary: `Bloco aliado (${holdingIds.length}/${bloc.totalInDivision} escolas) fundou a ${name} (${acronym}) com diretoria e caixa próprios, empossando ${presName} pela holding fundadora (mandato ${state.year}–${state.year + 4}).`,
        votesFor: holdingIds.length,
        votesAgainst: Math.max(0, bloc.totalInDivision - holdingIds.length),
        decidedBySchoolId: leader.id,
        decidedBySchoolName: leader.shortName,
        decidedByPresidentName: getSchoolPresidentName(leader),
        topPresidentVote: 'for',
        approved: true,
        ballots: [],
      },
    ],
  };

  const assembledState = ensureEliteHoldingsState({
    ...draftWithNewLeague,
    councils: { ...state.councils!, [newLeagueId]: newCouncil },
    news: [
      {
        id: `news_break_${state.year}_${newLeagueId}`,
        year: state.year,
        city: div.city,
        type: 'regulation' as const,
        headline: params.aiAuto
          ? `ALIANÇA IA FUNDA NOVA LIGA: ${acronym} assume o ${div.shortName}!`
          : `REVOLUÇÃO NO SAMBA: Aliança funda a ${acronym} no ${div.shortName}!`,
        detail: `${holdingIds.length} escolas lideradas por ${leader.shortName} romperam com a ${oldLeague?.acronym ?? 'antiga liga'} e criaram a ${name} (${acronym}) com caixa e diretoria próprios, sob presidência de ${presName}.`,
      },
      ...state.news,
    ].slice(0, 60),
    lastSavedAt: new Date().toISOString(),
  });

  return {
    ok: true,
    message: `Histórico! ${name} (${acronym}) fundada no ${div.shortName} com ${holdingIds.length} aliadas, caixa próprio e diretoria independente. ${presName} assume pela holding até ${state.year + 4}.`,
    nextState: assembledState,
  };
}

const AI_BREAKAWAY_LEAGUE_TEMPLATES: Array<{ city?: CityId; name: string; acronym: string }> = [
  { city: 'RJ', name: 'Liga Independente do Sambódromo', acronym: 'LISA' },
  { city: 'RJ', name: 'União das Escolas da Sapucaí', acronym: 'UNES' },
  { city: 'RJ', name: 'Liga Popular do Carnaval Carioca', acronym: 'LPCC' },
  { city: 'RJ', name: 'Associação Nova do Samba do Rio', acronym: 'ANSR' },
  { city: 'RJ', name: 'Frente Independente do Samba', acronym: 'FISA' },
  { city: 'SP', name: 'Liga Independente do Anhembi', acronym: 'LIAN' },
  { city: 'SP', name: 'União Paulista das Escolas de Samba', acronym: 'UPES' },
  { city: 'SP', name: 'Liga Nova do Carnaval Paulistano', acronym: 'LNCP' },
  { city: 'SP', name: 'Associação Independente do Samba SP', acronym: 'AISP' },
  { city: 'SP', name: 'Frente das Agremiações Paulistanas', acronym: 'FRAP' },
  { name: 'Liga Autônoma do Samba', acronym: 'LASA' },
  { name: 'União Independente do Carnaval', acronym: 'UICA' },
];

/**
 * Dinâmica autônoma da IA: quando escolas controladas pela IA formam uma aliança majoritária (>50%)
 * em uma divisão sob atrito político/institucional (baixa relação com a presidência atual, bloco fora
 * da Holding, pressão de sobrevivência ou crise financeira), a aliança rompe e funda sua própria liga
 * independente com caixa e diretoria próprios!
 */
export function evaluateAiAllianceBreakawayLeagues(
  rawState: GameState,
  options?: { forceCheck?: boolean }
): { nextState: GameState; foundedLeagueIds: LeagueId[] } {
  let state = ensureDivisionFundsState(ensureCouncilsState(rawState));
  const foundedLeagueIds: LeagueId[] = [];
  const playerExecSchoolId =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode
      ? state.playerSchoolId
      : null;

  const existingAcronyms = new Set(
    Object.values(state.leagues).map((l) => l.acronym.trim().toUpperCase())
  );
  const forbiddenNames = new Set<string>(
    Object.values(state.schools).map((s) => (s.presidentName ?? '').toLowerCase())
  );
  for (const c of Object.values(state.councils ?? {})) {
    if (c.president?.name) forbiddenNames.add(c.president.name.toLowerCase());
  }

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    // Limite de 1 nova liga fundada pela IA por temporada para manter realismo político
    if (foundedLeagueIds.length >= 1 && !options?.forceCheck) break;

    const div = state.divisions[divId];
    const curLeague = state.leagues[div.leagueId];
    if (!div || !curLeague) continue;

    // Evita fundações sucessivas na mesma divisão em intervalo menor que 4 anos
    if (curLeague.isBreakaway && state.year - (curLeague.foundedYear ?? 0) < 4) {
      continue;
    }

    const divSchools = Object.values(state.schools)
      .filter((s) => s.divisionId === divId)
      .sort(comparePoliticalStanding);
    if (divSchools.length < 4) continue;

    const council = state.councils?.[div.leagueId];
    const holdingSet = new Set(
      council?.eliteHolding?.members?.map((m) => m.schoolId) ??
        council?.memberSchoolIds ??
        []
    );
    const survival = evaluateAltaCupulaSurvivalPressure(state, divId);

    // Procura uma escola IA capaz de liderar uma aliança majoritária (>50%) na divisão
    let bestCandidate: { leader: School; bloc: ReturnType<typeof getAlliedBlocInDivision>; score: number } | null =
      null;

    for (const candidate of divSchools) {
      if (candidate.id === playerExecSchoolId) continue;
      const bloc = getAlliedBlocInDivision(state, candidate.id);
      if (!bloc.hasMajority) continue;

      const avgPresRel =
        bloc.alliedSchools.reduce(
          (acc, sc) => acc + (council?.president?.relationsBySchool?.[sc.id] ?? 58),
          0
        ) / Math.max(1, bloc.alliedSchools.length);
      const outsiderCount = bloc.alliedSchools.filter((s) => !holdingSet.has(s.id)).length;
      const outsiderShare = outsiderCount / Math.max(1, bloc.alliedSchools.length);
      const avgInf =
        bloc.alliedSchools.reduce((acc, sc) => acc + getSchoolInfluence(sc), 0) /
        Math.max(1, bloc.alliedSchools.length);

      let frictionScore = 0;
      if (avgPresRel < 52) frictionScore += 32;
      else if (avgPresRel < 60) frictionScore += 16;
      if (outsiderShare >= 0.55) frictionScore += 28;
      if (div.regulation.viradaDeMesaActive || div.regulation.viradaDeMesaSourceYear === state.year - 1) {
        frictionScore += 18;
      }
      if (survival.mobilized && survival.pressureScore >= 55) frictionScore += 26;
      if (bloc.alliedSchools.length >= bloc.requiredForMajority + 1) frictionScore += 16;
      if (avgInf >= 68) frictionScore += 14;
      if (state.divisionFunds?.[divId]?.deficitSurchargeActive) frictionScore += 22;

      if (!bestCandidate || frictionScore > bestCandidate.score) {
        bestCandidate = { leader: candidate, bloc, score: frictionScore };
      }
    }

    if (!bestCandidate) continue;
    // Em checagem normal precisa de catalisador real (>= 38) e passa por avaliação probabilística realista
    if (!options?.forceCheck && bestCandidate.score < 38) continue;
    const triggerChance = options?.forceCheck
      ? 1
      : Math.min(0.75, 0.18 + Math.max(0, bestCandidate.score - 34) * 0.011);
    if (Math.random() > triggerChance) continue;

    // Escolhe nome e sigla autênticos não repetidos
    const pool = AI_BREAKAWAY_LEAGUE_TEMPLATES.filter(
      (t) => (!t.city || t.city === div.city) && !existingAcronyms.has(t.acronym)
    );
    const chosenTpl = pool[0] ?? {
      name: `Liga Independente ${div.shortName} ${state.year}`,
      acronym: `LI${div.city}${String(state.year).slice(-2)}`,
    };
    existingAcronyms.add(chosenTpl.acronym);

    const execName = generateIndependentLeagueExecName(
      `ai-breakaway-${divId}-${state.year}-${bestCandidate.leader.id}`,
      forbiddenNames
    );
    forbiddenNames.add(execName.toLowerCase());

    const res = foundBreakawayLeague(state, bestCandidate.leader.id, {
      name: chosenTpl.name,
      acronym: chosenTpl.acronym,
      holdingPresidentName: execName,
      aiAuto: true,
    });

    if (res.ok) {
      state = res.nextState;
      foundedLeagueIds.push(state.divisions[divId].leagueId);
    }
  }

  return { nextState: state, foundedLeagueIds };
}

/**
 * Dinâmica automática da máquina (IA) na virada de temporada:
 * 1) Rotaciona / disputa cadeiras no Conselho da liga quando uma escola IA fora do conselho
 *    apresenta moral/influência política superior ao conselheiro mais fraco.
 * 2) Escolas IA do Conselho indicam autonomamente representantes independentes para
 *    concorrer às eleições presidenciais da liga (mandato de 5 anos).
 */
export function runAiCouncilRotationAndNominations(rawState: GameState): GameState {
  let state = ensureCouncilsState(rawState);
  const addedNews: MarketNewsItem[] = [];
  const nextCouncils: Record<LeagueId, LeagueCouncil> = { ...state.councils! };
  let changed = false;

  const forbidden = new Set<string>(
    Object.values(state.schools).map((s) => (s.presidentName ?? '').toLowerCase())
  );
  for (const c of Object.values(nextCouncils)) {
    if (c.president?.name) forbidden.add(c.president.name.toLowerCase());
    for (const nm of Object.values(c.nominatedCandidateBySchool ?? {})) {
      forbidden.add(nm.toLowerCase());
    }
  }

  for (const leagueId of Object.keys(state.leagues) as LeagueId[]) {
    const council = nextCouncils[leagueId];
    const league = state.leagues[leagueId];
    if (!council || !league) continue;

    const leagueSchools = getSchoolsInLeague(state, leagueId).sort(comparePoliticalStanding);
    if (leagueSchools.length <= council.memberSchoolIds.length) continue;

    // 1) Rotação / disputa de conselheiros pela IA
    const currentMembers = council.memberSchoolIds
      .map((id) => state.schools[id])
      .filter((s): s is School => Boolean(s));
    const challengers = leagueSchools.filter(
      (s) => !council.memberSchoolIds.includes(s.id) && s.id !== state.playerSchoolId
    );

    let updatedMemberIds = [...council.memberSchoolIds];
    let updatedLastElectionYear = council.lastElectionYear;

    if (currentMembers.length > 0 && challengers.length > 0) {
      const weakestMember = [...currentMembers].sort(
        (a, b) => getSchoolInfluence(a) - getSchoolInfluence(b)
      )[0];
      const topChallenger = challengers[0];
      const margin = getSchoolInfluence(topChallenger) - getSchoolInfluence(weakestMember);

      // Se a desafiante tem moral maior (ou disputa acirrada com sorteio), tenta assumir a cadeira
      if (margin >= 4 || (margin >= -2 && Math.random() < 0.22)) {
        const winChance = Math.max(0.28, Math.min(0.85, 0.5 + margin * 0.03));
        if (Math.random() < winChance) {
          updatedMemberIds = updatedMemberIds.map((id) =>
            id === weakestMember.id ? topChallenger.id : id
          );
          updatedLastElectionYear = state.year;
          changed = true;
          if (addedNews.length < 4) {
            addedNews.push({
              id: `news_council_rot_${state.year}_${leagueId}_${topChallenger.id}`,
              year: state.year,
              city: league.city,
              type: 'regulation',
              headline: `${topChallenger.shortName} entra no Conselho da ${league.acronym}`,
              detail: `Em renovação política da liga, ${topChallenger.shortName} conquistou a vaga antes ocupada por ${weakestMember.shortName}.`,
            });
          }
        }
      }
    }

    // 2) Indicações de representantes pelas escolas IA do Conselho para a presidência da liga
    const prevNoms = { ...(council.nominatedCandidateBySchool ?? {}) };
    const nextNoms: Record<string, string> = {};
    for (const [schId, candName] of Object.entries(prevNoms)) {
      if (updatedMemberIds.includes(schId)) {
        nextNoms[schId] = candName;
      }
    }

    const aiCouncilors = updatedMemberIds
      .filter((id) => id !== state.playerSchoolId)
      .map((id) => state.schools[id])
      .filter((s): s is School => Boolean(s))
      .sort(comparePoliticalStanding);

    const electionSoon =
      !council.president || council.president.termEndYear <= state.year + 1;

    for (const sc of aiCouncilors) {
      if (Object.keys(nextNoms).length >= 3) break;
      if (nextNoms[sc.id]) continue;
      if (electionSoon || Math.random() < 0.38) {
        const execName = generateIndependentLeagueExecName(
          `ai-nom-${leagueId}-${state.year}-${sc.id}`,
          forbidden
        );
        forbidden.add(execName.toLowerCase());
        nextNoms[sc.id] = execName;
        changed = true;
        if (electionSoon && addedNews.length < 5) {
          addedNews.push({
            id: `news_lpres_nom_${state.year}_${leagueId}_${sc.id}`,
            year: state.year,
            city: league.city,
            type: 'regulation',
            headline: `${sc.shortName} indica ${execName} à presidência da ${league.acronym}`,
            detail: `Representante independente lançado pelo conselho para a próxima eleição de 5 anos da liga.`,
          });
        }
      }
    }

    if (
      updatedMemberIds.join(',') !== council.memberSchoolIds.join(',') ||
      JSON.stringify(nextNoms) !== JSON.stringify(prevNoms)
    ) {
      nextCouncils[leagueId] = {
        ...council,
        memberSchoolIds: updatedMemberIds,
        lastElectionYear: updatedLastElectionYear,
        nominatedCandidateBySchool: nextNoms,
      };
    }
  }

  if (!changed) return state;
  state = {
    ...state,
    councils: nextCouncils,
    news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
  };
  return state;
}




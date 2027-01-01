/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_STAFF_ROLES,
  CouncilStance,
  CounselorSuggestionRecord,
  CounselorSuggestionType,
  Division,
  DivisionId,
  ElectedFormerPresidentCouncilor,
  ExecutiveDirectorProfile,
  FormerPresidentCouncilSeat,
  FormerPresidentOppositionActionType,
  FormerPresidentOppositionPosture,
  FormerPresidentSeatOutcome,
  GameState,
  GeneralSecretaryProfile,
  MarketNewsItem,
  Professional,
  STAFF_ROLE_LABELS,
  School,
  SchoolInternalBoard,
  SchoolParadeResult,
  VicePresidentProfile,
} from '../types/carnaval';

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

const EXEC_FIRST_NAMES = [
  'Eduardo', 'Cláudio', 'Fábio', 'Renata', 'Márcia', 'Alexandre', 'Sérgio', 'Patrícia',
  'Guilherme', 'Fernanda', 'Rogério', 'Simone', 'Henrique', 'Luciana', 'Gustavo', 'Adriana',
  'Maurício', 'Beatriz', 'Ricardo', 'Vanessa', 'Leonardo', 'Cristiane', 'André', 'Helena',
  'Marcos', 'Tatiana', 'Felipe', 'Mônica', 'César', 'Juliana', 'Roberto', 'Eliane',
];

const EXEC_LAST_NAMES = [
  'Albuquerque', 'Nogueira', 'Pacheco', 'Vasconcelos', 'Azevedo', 'Barreto', 'Cavalcanti',
  'Menezes', 'Ferreira', 'Monteiro', 'Bittencourt', 'Teixeira', 'Figueiredo', 'Campos',
  'Siqueira', 'Lacerda', 'Ribeiro', 'Mendonça', 'Moraes', 'Santana', 'Coutinho', 'Peixoto',
  'Duarte', 'Fonseca', 'Guimarães', 'Baptista', 'Machado', 'Rezende', 'Tavares', 'Corrêa',
];

function generateBoardPersonName(seed: string, exclude: string[] = []): string {
  const blocked = new Set(exclude.map((n) => n.toLowerCase()));
  for (let attempt = 0; attempt < 12; attempt++) {
    const h1 = hashSeed(`${seed}-fn-${attempt}`);
    const h2 = hashSeed(`${seed}-ln-${attempt}`);
    const full = `${EXEC_FIRST_NAMES[h1 % EXEC_FIRST_NAMES.length]} ${EXEC_LAST_NAMES[h2 % EXEC_LAST_NAMES.length]}`;
    if (!blocked.has(full.toLowerCase())) return full;
  }
  return `${EXEC_FIRST_NAMES[hashSeed(seed) % EXEC_FIRST_NAMES.length]} ${EXEC_LAST_NAMES[hashSeed(`${seed}-alt`) % EXEC_LAST_NAMES.length]}`;
}

export const VICE_PROFILE_LABELS: Record<VicePresidentProfile, { label: string; desc: string }> = {
  articulador_liga: {
    label: 'Articulador de Liga',
    desc: 'Amplia o peso político na plenária, fortalece diplomacia e protege interesses da bandeira.',
  },
  guardiao_tradicao: {
    label: 'Guardião da Tradição',
    desc: 'Estabiliza a relação com a velha guarda, a comunidade e o Conselho Deliberativo.',
  },
  captador_recursos: {
    label: 'Captador de Recursos',
    desc: 'Destrava patrocínios privados, sócio-torcedor e reforços financeiros no mercado.',
  },
  opositor_ambicioso: {
    label: 'Vice Ambicioso',
    desc: 'Forte em bastidores, mas pode articular oposição interna se o desfile decepcionar.',
  },
};

export const EXEC_PROFILE_LABELS: Record<ExecutiveDirectorProfile, { label: string; desc: string }> = {
  gestor_profissional: {
    label: 'Gestor Profissional',
    desc: 'Equilibra fluxo de caixa, disciplina orçamentária e entregas pontuais no barracão.',
  },
  estrategista_mercado: {
    label: 'Estrategista de Mercado',
    desc: 'Conduz negociações agressivas por segmentos renomados e valorização de marca.',
  },
  engenheiro_barracao: {
    label: 'Engenheiro de Barracão',
    desc: 'Acelera acabamento de alegorias e fantasias com controle fino de desperdícios.',
  },
  administrador_popular: {
    label: 'Administrador Popular',
    desc: 'Integra diretoria, quadra e alas de comunidade para elevar o canto e o engajamento.',
  },
};

export const SECRETARY_PROFILE_LABELS: Record<GeneralSecretaryProfile, { label: string; desc: string }> = {
  juridico_regulamentar: {
    label: 'Jurídico & Regulamentar',
    desc: 'Blindagem em recursos, cumprimento do regulamento e menor risco de punições.',
  },
  protocolo_impecavel: {
    label: 'Protocolo Impecável',
    desc: 'Livro Abre-Alas de excelência, prazos em dia e reputação elevada nas cabines.',
  },
  relacoes_institucionais: {
    label: 'Relações Institucionais',
    desc: 'Agilidade em subvenções, alvarás, caixinha da liga e diálogo com a presidência.',
  },
  gestao_social: {
    label: 'Gestão Social & Quadra',
    desc: 'Organização exemplar de sócio-torcedor, alas de comunidade e eventos de quadra.',
  },
};

export const COUNCIL_STANCE_LABELS: Record<CouncilStance, { label: string; colorClass: string }> = {
  aliado: { label: 'Base Aliada', colorClass: 'text-emerald-400' },
  vigilante: { label: 'Vigilante', colorClass: 'text-sky-300' },
  dividido: { label: 'Dividido', colorClass: 'text-amber-300' },
  oposicao: { label: 'Oposição Forte', colorClass: 'text-rose-400' },
};

export const OPPOSITION_POSTURE_LABELS: Record<
  FormerPresidentOppositionPosture,
  { label: string; desc: string; colorClass: string; tone: 'sky' | 'amber' | 'rose' }
> = {
  fiscalizacao_tecnica: {
    label: 'Fiscalização Técnica',
    desc: 'Acompanha contratos e prestação de contas com cobrança equilibrada diante de uma gestão estável.',
    colorClass: 'text-sky-300',
    tone: 'sky',
  },
  cobranca_ativa: {
    label: 'Cobrança Ativa',
    desc: 'Pressiona a base aliada, questiona decisões de barracão/caixa e exige metas competitivas.',
    colorClass: 'text-amber-300',
    tone: 'amber',
  },
  oposicao_ofensiva: {
    label: 'Oposição Ofensiva',
    desc: 'Mobiliza bancada contrária, abre auditorias fiscais e articula desgaste ou impeachment ante a crise.',
    colorClass: 'text-rose-400',
    tone: 'rose',
  },
};

export function deriveCouncilStance(supportPct: number): CouncilStance {
  if (supportPct >= 66) return 'aliado';
  if (supportPct >= 52) return 'vigilante';
  if (supportPct >= 40) return 'dividido';
  return 'oposicao';
}

export interface DefeatedPresidentSeatInput {
  formerPresidentName: string;
  isPlayer: boolean;
  previousTermStartYear: number;
  previousTermEndYear: number;
  electionLostYear: number;
  expiresAtElectionYear: number;
  voteSharePct?: number;
}

/**
 * Calcula a chance transparente (18..88%) de o ex-presidente conquistar uma cadeira efetiva
 * no Conselho Deliberativo ao disputar a eleição seguinte (condição de permanência).
 */
export function computeFormerPresidentCouncilOdds(
  seat: Pick<FormerPresidentCouncilSeat, 'oppositionInfluence' | 'auditsTriggered' | 'posture'>,
  school: School,
  divCount = 12
): number {
  const bottomThird = school.lastRank >= Math.max(3, Math.ceil(divCount * 0.7));
  const topThird = school.lastRank > 0 && school.lastRank <= Math.max(2, Math.ceil(divCount * 0.35));
  const hasCrisis = Boolean(school.financialCrisis && !school.financialCrisis.settled) || school.budget < 0;

  let odds = 22 + (seat.oppositionInfluence - 36) * 0.92;
  odds += Math.min(14, seat.auditsTriggered * 4.5);
  if (seat.posture === 'oposicao_ofensiva') odds += 7;
  else if (seat.posture === 'cobranca_ativa') odds += 3;
  else if (topThird && !hasCrisis) odds -= 5;

  if (bottomThird || hasCrisis) odds += 6;
  if (school.historicalTitles >= 3) odds += 2;

  return clamp(Math.round(odds), 18, 88);
}

/**
 * Concede o assento automático temporário (com direito a voz e voto) no Conselho Deliberativo
 * estritamente ao ex-presidente derrotado na eleição presidencial, válido até a próxima eleição.
 */
export function installFormerPresidentCouncilSeat(
  school: School,
  division: Division | undefined,
  input: DefeatedPresidentSeatInput
): { seat: FormerPresidentCouncilSeat; news: MarketNewsItem | null } {
  if (!school.internalBoard) {
    school.internalBoard = buildInitialSchoolBoard(school, division, input.electionLostYear);
  }
  const board = school.internalBoard;
  const co = board.deliberativeCouncil;

  const voteBase =
    typeof input.voteSharePct === 'number'
      ? 34 + input.voteSharePct * 0.85
      : 54 + (hashSeed(`opp-inf-${school.id}-${input.electionLostYear}`) % 18);
  const prestigeLift = Math.round((school.prestige - 62) * 0.24);
  const titlesLift = Math.min(10, Math.round(school.historicalTitles * 1.4));
  const oppositionInfluence = clamp(Math.round(voteBase + prestigeLift + titlesLift), 36, 84);
  const fiscalPressure = clamp(Math.round(5 + (oppositionInfluence - 38) * 0.17), 5, 14);
  const posture: FormerPresidentOppositionPosture =
    oppositionInfluence >= 68 ? 'cobranca_ativa' : 'fiscalizacao_tecnica';

  const seat: FormerPresidentCouncilSeat = {
    personName: input.formerPresidentName,
    isPlayer: input.isPlayer,
    previousTermStartYear: input.previousTermStartYear,
    previousTermEndYear: input.previousTermEndYear,
    electionLostYear: input.electionLostYear,
    expiresAtElectionYear: input.expiresAtElectionYear,
    status: 'temporary_automatic',
    hasVoice: true,
    hasVote: true,
    oppositionInfluence,
    fiscalPressure,
    posture,
    auditsTriggered: 0,
    lastStatement: `Assumiu o assento automático temporário no Conselho Deliberativo (voz e voto) até a eleição de ${input.expiresAtElectionYear}, prometendo fiscalização rigorosa das contas e do barracão.`,
  };
  seat.councilReelectionOddsPct = computeFormerPresidentCouncilOdds(seat, school);

  co.formerPresidentSeat = seat;
  // Oposição institucional já nasce moderando a lua de mel da nova diretoria e elevando o rigor fiscal
  const supportTrim = clamp(Math.round(4 + (oppositionInfluence - 45) * 0.16), 4, 12);
  co.governmentSupportPct = clamp(co.governmentSupportPct - supportTrim, 24, 88);
  co.fiscalRigor = clamp(co.fiscalRigor + Math.round(fiscalPressure * 0.55), 50, 98);
  co.stance = deriveCouncilStance(co.governmentSupportPct);
  co.lastResolution = `Ex-presidente ${seat.personName} tomou posse no assento automático temporário (voz e voto até ${seat.expiresAtElectionYear}), reforçando a ala fiscal e de oposição institucional.`;

  board.chronicle = [
    `${input.electionLostYear}: Derrotado(a) nas urnas, ${seat.personName} não deixou a escola e assumiu assento automático temporário no Conselho Deliberativo (voz e voto até a eleição de ${seat.expiresAtElectionYear}).`,
    ...board.chronicle,
  ].slice(0, 10);
  board.governanceHealth = computeBoardGovernanceHealth(board);

  const news: MarketNewsItem | null =
    input.isPlayer || (division?.tier ?? 3) <= 2
      ? {
          id: `news_fp_seat_${input.electionLostYear}_${school.id}`,
          year: input.electionLostYear,
          city: school.city,
          type: 'regulation',
          headline: `${seat.personName} assume oposição institucional no Conselho da ${school.shortName}`,
          detail: `Após perder a eleição presidencial, ${seat.personName} ganhou assento automático temporário com voz e voto até ${seat.expiresAtElectionYear} e promete fiscalizar cada passo da nova diretoria.`,
        }
      : null;

  return { seat, news };
}

/**
 * Resolve a condição de permanência na eleição seguinte para ex-presidentes controlados pela IA
 * (ou quando o jogador já deixou a escola): se não se candidatar ou não for eleito ao Conselho,
 * perde o assento automaticamente!
 */
export function resolveAiFormerPresidentCouncilPermanence(
  school: School,
  division: Division | undefined,
  electionYear: number,
  divCount = 12
): { outcome: FormerPresidentSeatOutcome | null; news: MarketNewsItem | null } {
  const board = school.internalBoard;
  if (!board) return { outcome: null, news: null };
  const co = board.deliberativeCouncil;

  // Também renova/encerra mandatos regulares vencidos de ex-presidentes já eleitos ao Conselho
  if (co.electedFormerPresidents && co.electedFormerPresidents.length > 0) {
    const stillActive: ElectedFormerPresidentCouncilor[] = [];
    for (const ec of co.electedFormerPresidents) {
      if (ec.isPlayer) {
        stillActive.push(ec);
        continue;
      }
      if (electionYear >= ec.termEndYear) {
        const stayProb = clamp(0.25 + (ec.influence - 45) * 0.01, 0.15, 0.65);
        if (Math.random() < stayProb) {
          stillActive.push({
            ...ec,
            electedYear: electionYear,
            termEndYear: electionYear + 3,
            influence: clamp(ec.influence - 3, 30, 82),
            lastNote: `Reeleito(a) conselheiro(a) efetivo(a) em ${electionYear} (${electionYear}–${electionYear + 3}).`,
          });
        } else {
          board.chronicle = [
            `${electionYear}: Ex-presidente ${ec.personName} encerrou seu mandato regular no Conselho Deliberativo.`,
            ...board.chronicle,
          ].slice(0, 10);
        }
      } else {
        stillActive.push(ec);
      }
    }
    co.electedFormerPresidents = stillActive.slice(0, 3);
  }

  const seat = co.formerPresidentSeat;
  if (!seat) return { outcome: null, news: null };

  // Se o assento é de um conselheiro efetivo do jogador que ainda não expirou ou aguarda voto UI, não resolve por IA
  if (seat.isPlayer && seat.councilElectionPending) {
    return { outcome: null, news: null };
  }

  const oddsPct = computeFormerPresidentCouncilOdds(seat, school, divCount);
  const runProb = clamp(
    0.34 +
      (seat.oppositionInfluence - 44) * 0.012 +
      Math.min(0.18, seat.auditsTriggered * 0.06) +
      (seat.posture === 'oposicao_ofensiva'
        ? 0.14
        : seat.posture === 'cobranca_ativa'
          ? 0.06
          : -0.08),
    0.18,
    0.9
  );
  const decidedToRun = Math.random() < runProb;

  let outcome: FormerPresidentSeatOutcome;
  let news: MarketNewsItem | null = null;

  if (!decidedToRun) {
    outcome = {
      personName: seat.personName,
      isPlayer: seat.isPlayer,
      electionYear,
      outcome: 'did_not_run',
      summary: `${seat.personName} não se candidatou ao Conselho na eleição de ${electionYear} e perdeu automaticamente o assento temporário.`,
    };
    co.formerPresidentSeat = null;
    co.lastResolution = `Assento temporário de ${seat.personName} expirou automaticamente em ${electionYear} por ausência de candidatura ao Conselho.`;
    board.chronicle = [`${electionYear}: ${outcome.summary}`, ...board.chronicle].slice(0, 10);
    if ((division?.tier ?? 3) <= 2) {
      news = {
        id: `news_fp_exit_norun_${electionYear}_${school.id}`,
        year: electionYear,
        city: school.city,
        type: 'regulation',
        headline: `${seat.personName} deixa o Conselho da ${school.shortName} ao fim do prazo`,
        detail: outcome.summary,
      };
    }
  } else {
    const won = Math.random() * 100 < oddsPct;
    if (won) {
      outcome = {
        personName: seat.personName,
        isPlayer: seat.isPlayer,
        electionYear,
        outcome: 'elected_to_council',
        summary: `Ex-presidente ${seat.personName} concorreu e foi eleito(a) para cadeira efetiva no Conselho Deliberativo em ${electionYear} (mandato até ${electionYear + 3}).`,
      };
      const newElected: ElectedFormerPresidentCouncilor = {
        personName: seat.personName,
        isPlayer: seat.isPlayer,
        electedYear: electionYear,
        termEndYear: electionYear + 3,
        influence: clamp(Math.round(seat.oppositionInfluence * 0.88), 35, 86),
        lastNote: `Venceu a eleição do Conselho em ${electionYear} após atuação como fiscal institucional.`,
      };
      co.electedFormerPresidents = [
        newElected,
        ...(co.electedFormerPresidents ?? []).filter(
          (e) => e.personName.toLowerCase() !== seat.personName.toLowerCase()
        ),
      ].slice(0, 3);
      co.formerPresidentSeat = null;
      co.lastResolution = `${seat.personName} cumpriu a condição estatutária e conquistou mandato efetivo no Conselho Deliberativo (${electionYear}–${electionYear + 3}).`;
      board.chronicle = [`${electionYear}: ${outcome.summary}`, ...board.chronicle].slice(0, 10);
      if ((division?.tier ?? 3) <= 2) {
        news = {
          id: `news_fp_elected_${electionYear}_${school.id}`,
          year: electionYear,
          city: school.city,
          type: 'regulation',
          headline: `Ex-presidente ${seat.personName} vence urnas e segue no Conselho da ${school.shortName}`,
          detail: outcome.summary,
        };
      }
    } else {
      outcome = {
        personName: seat.personName,
        isPlayer: seat.isPlayer,
        electionYear,
        outcome: 'not_reelected',
        summary: `${seat.personName} disputou vaga no Conselho em ${electionYear}, mas não se elegeu e perdeu automaticamente o assento temporário.`,
      };
      co.formerPresidentSeat = null;
      co.lastResolution = `Fim de ciclo: ${seat.personName} não obteve votos para o Conselho em ${electionYear} e perdeu o assento temporário.`;
      board.chronicle = [`${electionYear}: ${outcome.summary}`, ...board.chronicle].slice(0, 10);
      if ((division?.tier ?? 3) <= 2) {
        news = {
          id: `news_fp_exit_lost_${electionYear}_${school.id}`,
          year: electionYear,
          city: school.city,
          type: 'regulation',
          headline: `${seat.personName} não se elege ao Conselho e encerra ciclo na ${school.shortName}`,
          detail: outcome.summary,
        };
      }
    }
  }

  co.seatHistory = [outcome, ...(co.seatHistory ?? [])].slice(0, 8);
  board.governanceHealth = computeBoardGovernanceHealth(board);
  return { outcome, news };
}

export function computeBoardGovernanceHealth(board: Omit<SchoolInternalBoard, 'governanceHealth'>): number {
  const execAvg =
    (board.executiveBoard.managementSkill +
      board.executiveBoard.financialControl +
      board.executiveBoard.barracaoLogistics) /
    3;
  const secAvg =
    (board.generalSecretary.complianceRating +
      board.generalSecretary.bureaucracySpeed +
      board.generalSecretary.documentationIntegrity) /
    3;
  const vpScore =
    board.vicePresidency.competence * 0.45 +
    board.vicePresidency.loyalty * 0.3 +
    board.vicePresidency.politicalWeight * 0.25;
  const councilScore =
    board.deliberativeCouncil.governmentSupportPct * 0.62 +
    board.deliberativeCouncil.fiscalRigor * 0.38;

  return clamp(
    Math.round(execAvg * 0.31 + secAvg * 0.24 + vpScore * 0.23 + councilScore * 0.22),
    20,
    99
  );
}

/**
 * Gera a estrutura administrativa interna inicial (Vice-Presidência, Direção Executiva,
 * Conselho Deliberativo/Fiscal e Secretaria Geral) calibrada ao porte, prestígio e divisão da escola.
 */
export function buildInitialSchoolBoard(
  school: School,
  division: Division | undefined,
  year: number
): SchoolInternalBoard {
  const tier = division?.tier ?? 3;
  const baseQuality = clamp(
    Math.round(
      52 +
        (school.prestige - 50) * 0.56 +
        (tier === 1 ? 12 : tier === 2 ? 7 : tier === 3 ? 3 : 0) +
        Math.min(8, school.historicalTitles * 1.1)
    ),
    48,
    92
  );
  const jitter = (tag: string, spread = 10) => {
    const h = hashSeed(`board-${school.id}-${tag}`);
    return (h % (spread * 2 + 1)) - spread;
  };

  const vpProfiles: VicePresidentProfile[] = [
    'articulador_liga',
    'guardiao_tradicao',
    'captador_recursos',
    'opositor_ambicioso',
  ];
  const execProfiles: ExecutiveDirectorProfile[] = [
    'gestor_profissional',
    'estrategista_mercado',
    'engenheiro_barracao',
    'administrador_popular',
  ];
  const secProfiles: GeneralSecretaryProfile[] = [
    'juridico_regulamentar',
    'protocolo_impecavel',
    'relacoes_institucionais',
    'gestao_social',
  ];

  const existingNames = school.presidentName ? [school.presidentName] : [];
  const vpName = generateBoardPersonName(`vp-${school.id}`, existingNames);
  existingNames.push(vpName);
  const execName = generateBoardPersonName(`exec-${school.id}`, existingNames);
  existingNames.push(execName);
  const chairName = generateBoardPersonName(`chair-${school.id}`, existingNames);
  existingNames.push(chairName);
  const secName = generateBoardPersonName(`sec-${school.id}`, existingNames);

  const vpProfileIdx = hashSeed(`vpp-${school.id}`) % 10;
  const vpProfile: VicePresidentProfile =
    vpProfileIdx < 3
      ? 'articulador_liga'
      : vpProfileIdx < 6
        ? 'guardiao_tradicao'
        : vpProfileIdx < 8
          ? 'captador_recursos'
          : 'opositor_ambicioso';

  const execProfile = execProfiles[hashSeed(`execp-${school.id}`) % execProfiles.length];
  const secProfile = secProfiles[hashSeed(`secp-${school.id}`) % secProfiles.length];

  const seatsCount =
    tier === 1
      ? 45 + (hashSeed(`seats-${school.id}`) % 16) // 45..60
      : tier === 2
        ? 33 + (hashSeed(`seats-${school.id}`) % 12) // 33..44
        : 21 + (hashSeed(`seats-${school.id}`) % 12); // 21..32

  const supportPct = clamp(
    Math.round(
      58 +
        (school.lastRank <= 3 ? 10 : school.lastRank >= 10 ? -8 : 0) +
        (vpProfile === 'opositor_ambicioso' ? -6 : 4) +
        jitter('sup', 9)
    ),
    34,
    88
  );

  const rawBoard: Omit<SchoolInternalBoard, 'governanceHealth'> = {
    vicePresidency: {
      name: vpName,
      profile: vpProfile,
      competence: clamp(baseQuality + jitter('vp-c', 8), 46, 96),
      loyalty: clamp(
        vpProfile === 'opositor_ambicioso' ? 46 + jitter('vp-l', 10) : 74 + jitter('vp-l', 12),
        28,
        96
      ),
      politicalWeight: clamp(
        baseQuality + (vpProfile === 'articulador_liga' ? 7 : 0) + jitter('vp-p', 8),
        44,
        97
      ),
      termStartYear: school.presidentTermStartYear ?? year - 1,
      lastActionNote:
        vpProfile === 'articulador_liga'
          ? 'Atuação ativa nos bastidores da liga e interlocução com coirmãs.'
          : vpProfile === 'captador_recursos'
            ? 'Prospecção contínua de patrocinadores e parceiros comerciais.'
            : vpProfile === 'guardiao_tradicao'
              ? 'Ponte permanente entre presidência, velha guarda e quadra.'
              : 'Monitora de perto o desempenho da diretoria visando protagonismo futuro.',
    },
    executiveBoard: {
      directorName: execName,
      profile: execProfile,
      managementSkill: clamp(
        baseQuality + (execProfile === 'gestor_profissional' ? 6 : 0) + jitter('ex-m', 8),
        46,
        97
      ),
      financialControl: clamp(
        baseQuality + (execProfile === 'gestor_profissional' ? 5 : 0) + jitter('ex-f', 8),
        46,
        97
      ),
      barracaoLogistics: clamp(
        baseQuality + (execProfile === 'engenheiro_barracao' ? 7 : 0) + jitter('ex-b', 8),
        46,
        97
      ),
      termStartYear: school.presidentTermStartYear ?? year - 1,
      lastActionNote:
        execProfile === 'engenheiro_barracao'
          ? 'Cronograma rígido de entrega de alegorias e fantasias no barracão.'
          : execProfile === 'estrategista_mercado'
            ? 'Mapeamento constante de segmentos renomados e valorização do elenco.'
            : 'Gestão executiva do orçamento anual e contratos da temporada.',
    },
    deliberativeCouncil: {
      chairName,
      seatsCount,
      governmentSupportPct: supportPct,
      fiscalRigor: clamp(baseQuality + jitter('co-f', 9), 48, 96),
      stance: deriveCouncilStance(supportPct),
      lastResolution:
        supportPct >= 66
          ? `Aprovou o orçamento da temporada ${year} com ampla maioria (${supportPct}%).`
          : supportPct >= 52
            ? `Aprovou as contas com ressalvas e cobrou metas competitivas para ${year}.`
            : `Plenária acirrada cobrou transparência no barracão e resultados imediatos em ${year}.`,
    },
    generalSecretary: {
      secretaryName: secName,
      profile: secProfile,
      complianceRating: clamp(
        baseQuality + (secProfile === 'juridico_regulamentar' ? 6 : 0) + jitter('sc-c', 8),
        48,
        97
      ),
      bureaucracySpeed: clamp(
        baseQuality + (secProfile === 'relacoes_institucionais' ? 6 : 0) + jitter('sc-b', 8),
        48,
        97
      ),
      documentationIntegrity: clamp(
        baseQuality + (secProfile === 'protocolo_impecavel' ? 7 : 0) + jitter('sc-d', 8),
        48,
        97
      ),
      termStartYear: school.presidentTermStartYear ?? year - 1,
      lastActionNote:
        secProfile === 'protocolo_impecavel'
          ? 'Livro Abre-Alas e documentação oficial protocolados com antecedência.'
          : secProfile === 'juridico_regulamentar'
            ? 'Auditoria jurídica do regulamento e blindagem contra punições.'
            : 'Gestão administrativa, cadastros sociais e interface documental com a liga.',
    },
    chronicle: [
      `${year}: Estrutura administrativa instalada com Vice-Presidência (${vpName}), Direção Executiva (${execName}), Conselho (${seatsCount} cadeiras) e Secretaria Geral (${secName}).`,
    ],
  };

  return {
    ...rawBoard,
    governanceHealth: computeBoardGovernanceHealth(rawBoard),
  };
}

/**
 * Garante que todas as escolas do estado possuam estrutura administrativa interna ativa.
 */
export function ensureAllSchoolInternalBoards(
  schools: Record<string, School>,
  divisions: Record<DivisionId, Division>,
  year: number
): boolean {
  let changed = false;
  for (const sc of Object.values(schools)) {
    if (!sc.internalBoard) {
      sc.internalBoard = buildInitialSchoolBoard(sc, divisions[sc.divisionId], year);
      changed = true;
    }
  }
  return changed;
}

export interface SchoolBoardOperationalEffects {
  governanceHealth: number;
  healthLabel: 'Blindada' | 'Estável' | 'Em Alerta' | 'Turbulenta';
  /** Multiplicador de rendimento do barracão/fantasias (0.93..1.10) */
  barracaoEfficiencyMult: number;
  /** Multiplicador de arrecadação comercial / patrocínios / sócio (0.94..1.09) */
  revenueSponsorMult: number;
  /** Ajuste de influência política na liga e diplomacia (-5..+8) */
  politicalInfluenceBonus: number;
  /** Modulador de risco de impeachment presidencial (-0.22..+0.34) */
  impeachmentRiskDelta: number;
  /** Desgaste eleitoral imposto pela oposição institucional do ex-presidente (0..0.20) */
  reelectionOppositionDrag: number;
  /** Fator multiplicador de risco de penalidades/burocracia (0.76..1.14 — menor = mais protegido!) */
  penaltyRiskMult: number;
  /** Impacto fino nas cabines pela qualidade documental (Livro Abre-Alas) e estabilidade institucional (-0.35..+0.55) */
  judgingCredibilityBonus: number;
  /** Bônus na atratividade/negociação de mercado por segmentos (0..+6) */
  marketNegotiationBonus: number;
}

export function computeSchoolBoardEffects(school: School): SchoolBoardOperationalEffects {
  const b = school.internalBoard;
  if (!b) {
    return {
      governanceHealth: 68,
      healthLabel: 'Estável',
      barracaoEfficiencyMult: 1,
      revenueSponsorMult: 1,
      politicalInfluenceBonus: 0,
      impeachmentRiskDelta: 0,
      reelectionOppositionDrag: 0,
      penaltyRiskMult: 1,
      judgingCredibilityBonus: 0,
      marketNegotiationBonus: 0,
    };
  }

  const vp = b.vicePresidency;
  const ex = b.executiveBoard;
  const co = b.deliberativeCouncil;
  const se = b.generalSecretary;
  const fpSeat = co.formerPresidentSeat ?? null;
  const electedCount = co.electedFormerPresidents?.length ?? 0;

  const health = b.governanceHealth;
  const healthLabel: SchoolBoardOperationalEffects['healthLabel'] =
    health >= 80 ? 'Blindada' : health >= 65 ? 'Estável' : health >= 50 ? 'Em Alerta' : 'Turbulenta';

  // Barracão: Direção Executiva (logística + gestão) + apoio da Secretaria
  const barracaoBase =
    (ex.barracaoLogistics - 68) * 0.0024 +
    (ex.managementSkill - 68) * 0.0012 +
    (ex.profile === 'engenheiro_barracao' ? 0.025 : 0) +
    (co.stance === 'oposicao' ? -0.025 : co.stance === 'aliado' ? 0.012 : 0);
  const barracaoEfficiencyMult = Number(clamp(1 + barracaoBase, 0.93, 1.11).toFixed(3));

  // Receitas / Patrocínios: Vice Captador + Controle Financeiro da Direção Executiva + Rigor Fiscal
  const revBase =
    (ex.financialControl - 68) * 0.0018 +
    (vp.competence - 68) * 0.001 +
    (vp.profile === 'captador_recursos' ? 0.032 : 0) +
    (se.profile === 'gestao_social' ? 0.015 : 0) +
    (co.fiscalRigor >= 82 ? 0.012 : 0) +
    (fpSeat && fpSeat.posture === 'fiscalizacao_tecnica' ? 0.006 : 0);
  const revenueSponsorMult = Number(clamp(1 + revBase, 0.94, 1.10).toFixed(3));

  // Peso político na liga: Vice Articulador + Conselho coeso + Secretaria institucional
  const polRaw =
    (vp.politicalWeight - 68) * 0.14 +
    (vp.profile === 'articulador_liga' ? 2.4 : 0) +
    (se.profile === 'relacoes_institucionais' ? 1.4 : 0) +
    (co.stance === 'aliado' ? 1.6 : co.stance === 'oposicao' ? -2.8 : 0) -
    (fpSeat?.posture === 'oposicao_ofensiva' ? 2 : fpSeat?.posture === 'cobranca_ativa' ? 1 : 0);
  const politicalInfluenceBonus = Math.round(clamp(polRaw, -5, 8));

  // Risco de impeachment: Conselho opositor + Vice ambicioso + Fiscalização/Oposição do ex-presidente!
  let impDelta = (58 - co.governmentSupportPct) * 0.0052;
  if (vp.profile === 'opositor_ambicioso' && vp.loyalty < 55) impDelta += 0.11;
  if (vp.loyalty >= 82 && co.stance === 'aliado') impDelta -= 0.08;

  let reelectionOppositionDrag = 0;
  if (fpSeat) {
    const infFactor = clamp((fpSeat.oppositionInfluence - 35) / 55, 0.1, 1.1);
    if (fpSeat.posture === 'oposicao_ofensiva') {
      impDelta += 0.06 + infFactor * 0.09;
      reelectionOppositionDrag += 0.09 + infFactor * 0.08;
    } else if (fpSeat.posture === 'cobranca_ativa') {
      impDelta += 0.025 + infFactor * 0.04;
      reelectionOppositionDrag += 0.045 + infFactor * 0.045;
    } else {
      impDelta += 0.005 + infFactor * 0.015;
      reelectionOppositionDrag += 0.015 + infFactor * 0.02;
    }
    if (fpSeat.impeachmentMotionYear) {
      impDelta += 0.12;
      reelectionOppositionDrag += 0.04;
    }
  }
  if (electedCount > 0) {
    impDelta += Math.min(0.03, electedCount * 0.012);
    reelectionOppositionDrag += Math.min(0.04, electedCount * 0.015);
  }

  const impeachmentRiskDelta = Number(clamp(impDelta, -0.22, 0.36).toFixed(3));
  reelectionOppositionDrag = Number(clamp(reelectionOppositionDrag, 0, 0.22).toFixed(3));

  // Proteção contra penalidades / erros de pista / burocracia: Secretaria Geral!
  const secAvg = (se.complianceRating + se.documentationIntegrity + se.bureaucracySpeed) / 3;
  const penRaw =
    1 -
    (secAvg - 68) * 0.0065 -
    (se.profile === 'juridico_regulamentar' ? 0.07 : se.profile === 'protocolo_impecavel' ? 0.05 : 0);
  const penaltyRiskMult = Number(clamp(penRaw, 0.76, 1.14).toFixed(3));

  // Credibilidade nas cabines (Livro Abre-Alas impecável + paz política interna)
  const credRaw =
    (se.documentationIntegrity - 70) * 0.011 +
    (se.profile === 'protocolo_impecavel' ? 0.16 : 0) +
    (ex.profile === 'administrador_popular' ? 0.1 : 0) +
    (co.stance === 'oposicao' ? -0.18 : co.stance === 'aliado' ? 0.08 : 0);
  const judgingCredibilityBonus = Number(clamp(credRaw, -0.35, 0.55).toFixed(2));

  // Poder de barganha no mercado de segmentos (Diretor Executivo Estrategista + Saúde da gestão)
  const mktRaw =
    (ex.managementSkill - 68) * 0.1 +
    (ex.profile === 'estrategista_mercado' ? 2.5 : 0) +
    (health >= 80 ? 1.5 : health < 52 ? -1.5 : 0);
  const marketNegotiationBonus = Math.round(clamp(mktRaw, -2, 6));

  return {
    governanceHealth: health,
    healthLabel,
    barracaoEfficiencyMult,
    revenueSponsorMult,
    politicalInfluenceBonus,
    impeachmentRiskDelta,
    reelectionOppositionDrag,
    penaltyRiskMult,
    judgingCredibilityBonus,
    marketNegotiationBonus,
  };
}

/**
 * Dinâmica anual viva, inteligente e competitiva da estrutura interna de TODAS as escolas
 * (Vice-Presidência, Direção Executiva, Conselho Deliberativo/Fiscal e Secretaria Geral):
 * - Reage a títulos, acessos, rebaixamentos, crises financeiras e trocas de presidência.
 * - Escolas IA competitivas trocam diretores executivos/secretários de baixo rendimento,
 *   vices ambiciosos articulam oposição, conselhos fiscalizam gastos e cobram desempenho!
 */
export function evolveAllSchoolInternalBoards(params: {
  schools: Record<string, School>;
  divisions: Record<DivisionId, Division>;
  resultsByDiv: Partial<Record<DivisionId, SchoolParadeResult[]>>;
  newPresidentSchoolIds: Set<string>;
  defeatedPresidentBySchool?: Map<string, DefeatedPresidentSeatInput>;
  relegatedSet: Set<string>;
  playerSchoolId: string | null;
  playerRole?: 'president' | 'carnavalesco';
  playerInCouncilOpposition?: boolean;
  year: number;
  nextYear: number;
}): { news: MarketNewsItem[] } {
  const {
    schools,
    divisions,
    resultsByDiv,
    newPresidentSchoolIds,
    defeatedPresidentBySchool,
    relegatedSet,
    playerSchoolId,
    playerRole,
    playerInCouncilOpposition,
    year,
    nextYear,
  } = params;

  const news: MarketNewsItem[] = [];
  const isPlayerPresident = playerRole !== 'carnavalesco' && !playerInCouncilOpposition;

  const resultBySchool = new Map<string, SchoolParadeResult>();
  for (const list of Object.values(resultsByDiv)) {
    for (const r of list ?? []) {
      resultBySchool.set(r.schoolId, r);
    }
  }

  for (const sc of Object.values(schools)) {
    const div = divisions[sc.divisionId];
    if (!sc.internalBoard) {
      sc.internalBoard = buildInitialSchoolBoard(sc, div, year);
    }
    const board = sc.internalBoard;
    const res = resultBySchool.get(sc.id);
    const isRelegated = relegatedSet.has(sc.id);
    const isChampion = res?.status === 'champion' || sc.lastRank === 1;
    const isPromoted = sc.lastSeasonMovement === 'promoted';
    const hadCrisis = Boolean(sc.financialCrisis && !sc.financialCrisis.settled);
    const hadPenalties = (res?.totalPenaltyTenths ?? 0) < 0;
    const hasDeficit = sc.budget < 0;
    const divCount = Math.max(
      4,
      Object.values(schools).filter((x) => x.divisionId === sc.divisionId).length
    );
    const topThird = sc.lastRank <= Math.max(2, Math.ceil(divCount * 0.35));
    const bottomThird = sc.lastRank >= Math.max(3, Math.ceil(divCount * 0.7));
    const isHumanManagedBoard = isPlayerPresident && sc.id === playerSchoolId;

    const usedNames = [
      sc.presidentName ?? '',
      board.vicePresidency.name,
      board.executiveBoard.directorName,
      board.deliberativeCouncil.chairName,
      board.generalSecretary.secretaryName,
    ].filter(Boolean);

    // 1. Troca de presidência (impeachment ou oposição eleita) -> nova gestão reorganiza cargos de confiança!
    if (newPresidentSchoolIds.has(sc.id)) {
      const vpPromotedFromInside =
        board.vicePresidency.profile === 'opositor_ambicioso' &&
        board.vicePresidency.loyalty < 55 &&
        Math.random() < 0.45;
      const newVpName = generateBoardPersonName(`vp-${sc.id}-${nextYear}`, usedNames);
      usedNames.push(newVpName);
      const newExecName = generateBoardPersonName(`exec-${sc.id}-${nextYear}`, usedNames);
      usedNames.push(newExecName);
      const newSecName = generateBoardPersonName(`sec-${sc.id}-${nextYear}`, usedNames);

      const tierFloor = div?.tier === 1 ? 74 : div?.tier === 2 ? 66 : 58;
      const ambitionLift = sc.prestige >= 80 || isRelegated ? 6 : 2;
      const execProfiles: ExecutiveDirectorProfile[] = isRelegated
        ? ['estrategista_mercado', 'engenheiro_barracao']
        : ['gestor_profissional', 'estrategista_mercado', 'engenheiro_barracao', 'administrador_popular'];
      const chosenExecProfile =
        execProfiles[hashSeed(`new-ex-${sc.id}-${nextYear}`) % execProfiles.length];

      board.vicePresidency = {
        name: newVpName,
        profile: sc.prestige >= 78 ? 'articulador_liga' : 'captador_recursos',
        competence: clamp(tierFloor + ambitionLift + (hashSeed(`nvpc-${sc.id}-${nextYear}`) % 12), 54, 96),
        loyalty: clamp(78 + (hashSeed(`nvpl-${sc.id}-${nextYear}`) % 16), 70, 96),
        politicalWeight: clamp(tierFloor + 4 + (hashSeed(`nvpp-${sc.id}-${nextYear}`) % 14), 52, 96),
        termStartYear: nextYear,
        lastActionNote: vpPromotedFromInside
          ? `Assumiu a vice-presidência na recomposição política de ${nextYear}.`
          : `Empossado(a) com a nova gestão presidencial para blindar a escola na liga.`,
      };

      board.executiveBoard = {
        directorName: newExecName,
        profile: chosenExecProfile,
        managementSkill: clamp(tierFloor + ambitionLift + (hashSeed(`nexm-${sc.id}-${nextYear}`) % 13), 55, 96),
        financialControl: clamp(tierFloor + ambitionLift + (hashSeed(`nexf-${sc.id}-${nextYear}`) % 12), 55, 96),
        barracaoLogistics: clamp(tierFloor + ambitionLift + (hashSeed(`nexb-${sc.id}-${nextYear}`) % 13), 55, 96),
        termStartYear: nextYear,
        lastActionNote: `Contratado(a) pela nova diretoria para reestruturar barracão e orçamento em ${nextYear}.`,
      };

      board.generalSecretary = {
        ...board.generalSecretary,
        secretaryName: newSecName,
        complianceRating: clamp(tierFloor + (hashSeed(`nscc-${sc.id}-${nextYear}`) % 15), 55, 95),
        bureaucracySpeed: clamp(tierFloor + (hashSeed(`nscb-${sc.id}-${nextYear}`) % 15), 55, 95),
        documentationIntegrity: clamp(tierFloor + 2 + (hashSeed(`nscd-${sc.id}-${nextYear}`) % 14), 56, 96),
        termStartYear: nextYear,
        lastActionNote: `Nova Secretaria Geral instalada com revisão de estatuto e protocolos para ${nextYear}.`,
      };

      const freshSupport = clamp(66 + (hashSeed(`ncsup-${sc.id}-${nextYear}`) % 16), 60, 86);
      board.deliberativeCouncil.governmentSupportPct = freshSupport;
      board.deliberativeCouncil.stance = deriveCouncilStance(freshSupport);
      board.deliberativeCouncil.lastResolution = `Conselho deu voto de confiança (${freshSupport}%) à nova gestão e aprovou reforma administrativa em ${nextYear}.`;
      board.lastReorgYear = nextYear;
      board.chronicle = [
        `${nextYear}: Reforma completa na cúpula — ${newVpName} (Vice), ${newExecName} (Dir. Executivo) e ${newSecName} (Secretaria Geral) assumem com ${freshSupport}% de apoio no Conselho.`,
        ...board.chronicle,
      ].slice(0, 10);

      // Se a troca de comando foi por DERROTA ELEITORAL (nunca impeachment), o ex-presidente derrotado
      // ganha imediatamente o assento automático temporário (voz e voto) até a próxima eleição!
      const defeatedInfo = defeatedPresidentBySchool?.get(sc.id);
      if (defeatedInfo) {
        const installed = installFormerPresidentCouncilSeat(sc, div, defeatedInfo);
        if (installed.news) {
          news.push(installed.news);
        }
      } else {
        board.governanceHealth = computeBoardGovernanceHealth(board);
      }
      continue;
    }

    // 2. Evolução dinâmica do Conselho Deliberativo & Fiscal conforme o resultado na avenida e finanças
    let supportDelta = 0;
    if (isChampion) supportDelta += 14;
    else if (isPromoted) supportDelta += 11;
    else if (topThird) supportDelta += 5;
    else if (isRelegated) supportDelta -= 18;
    else if (bottomThird) supportDelta -= 8;

    if (hadCrisis) supportDelta -= 10;
    if (hadPenalties) supportDelta -= 4;
    if (sc.budget > sc.annualRevenue * 0.45) supportDelta += 3;
    if (board.vicePresidency.profile === 'guardiao_tradicao') supportDelta += 2;
    if (board.vicePresidency.profile === 'opositor_ambicioso' && !topThird) supportDelta -= 5;

    // 2b. Atuação viva, reativa e equilibrada do ex-presidente com assento temporário (fiscal/oposição institucional)
    const activeSeat = board.deliberativeCouncil.formerPresidentSeat;
    if (activeSeat) {
      const severeSlip = isRelegated || hadCrisis || (bottomThird && (hasDeficit || hadPenalties));
      const moderateSlip = !severeSlip && (bottomThird || hasDeficit || hadPenalties);
      const strongSuccess = (isChampion || isPromoted || topThird) && !hadCrisis && !hasDeficit;

      let nextPosture: FormerPresidentOppositionPosture;
      let infDelta = 0;
      let oppSupportDrag = 0;
      let rigorDelta = 0;

      if (severeSlip) {
        nextPosture = 'oposicao_ofensiva';
        infDelta = 9;
        oppSupportDrag = -8;
        rigorDelta = 5;
        activeSeat.auditsTriggered += 1;
        activeSeat.lastStatement = isRelegated
          ? `Abriu ofensiva no Conselho após o rebaixamento de ${year}, cobrando auditoria total e responsabilidade da diretoria.`
          : hadCrisis
            ? `Protocolou pedido de auditoria fiscal diante da crise financeira de ${year} e mobilizou a ala opositora.`
            : `Usou a tribuna para criticar a campanha de ${year} (${sc.lastRank}º lugar) e exigir revisão imediata dos gastos.`;
      } else if (moderateSlip) {
        nextPosture = 'cobranca_ativa';
        infDelta = 3;
        oppSupportDrag = -4;
        rigorDelta = 2;
        activeSeat.lastStatement = hasDeficit
          ? `Emitiu parecer com ressalvas sobre o caixa negativo em ${year} e exigiu contenção de custos para ${nextYear}.`
          : `Cobrou evolução técnica após o ${sc.lastRank}º lugar em ${year}, mantendo pressão constante sobre a base aliada.`;
      } else if (strongSuccess) {
        nextPosture = 'fiscalizacao_tecnica';
        infDelta = isChampion ? -6 : -3;
        oppSupportDrag = -1;
        rigorDelta = 1;
        activeSeat.lastStatement = isChampion
          ? `Reconheceu o mérito do título de ${year}, mas manteve fiscalização técnica sobre contratos e prestação de contas.`
          : `Atuou em fiscalização técnica moderada após boa campanha (${sc.lastRank}º lugar), preservando vigilância orçamentária.`;
      } else {
        nextPosture = 'cobranca_ativa';
        infDelta = 1;
        oppSupportDrag = -2;
        rigorDelta = 1;
        activeSeat.lastStatement = `Seguiu na tribuna do Conselho acompanhando metas de barracão e orçamento para ${nextYear}.`;
      }

      activeSeat.posture = nextPosture;
      activeSeat.oppositionInfluence = clamp(activeSeat.oppositionInfluence + infDelta, 24, 94);
      activeSeat.fiscalPressure = clamp(
        Math.round(
          (nextPosture === 'oposicao_ofensiva' ? 14 : nextPosture === 'cobranca_ativa' ? 9 : 5) +
            (activeSeat.oppositionInfluence - 50) * 0.14
        ),
        4,
        22
      );
      activeSeat.councilReelectionOddsPct = computeFormerPresidentCouncilOdds(activeSeat, sc, divCount);
      activeSeat.actionsUsedThisYear = [];
      activeSeat.lastActionYear = undefined;
      activeSeat.impeachmentMotionYear = undefined;

      supportDelta += oppSupportDrag;
      board.deliberativeCouncil.fiscalRigor = clamp(
        board.deliberativeCouncil.fiscalRigor + rigorDelta,
        50,
        98
      );

      if (severeSlip) {
        board.chronicle = [
          `${nextYear}: Oposição institucional — ex-presidente ${activeSeat.personName} abriu auditoria no Conselho (${OPPOSITION_POSTURE_LABELS[nextPosture].label}) após os tropeços de ${year}.`,
          ...board.chronicle,
        ].slice(0, 10);

        if ((div && div.tier <= 2) || sc.id === playerSchoolId) {
          news.push({
            id: `news_fp_audit_${nextYear}_${sc.id}`,
            year: nextYear,
            city: sc.city,
            type: 'regulation',
            headline: `Pressão interna na ${sc.shortName}: ex-presidente ${activeSeat.personName} abre ofensiva no Conselho`,
            detail: activeSeat.lastStatement,
          });
        }
      }
    }

    const nextSupport = clamp(board.deliberativeCouncil.governmentSupportPct + supportDelta, 20, 95);
    board.deliberativeCouncil.governmentSupportPct = nextSupport;
    board.deliberativeCouncil.stance = deriveCouncilStance(nextSupport);
    board.deliberativeCouncil.fiscalRigor = clamp(
      board.deliberativeCouncil.fiscalRigor + (hadCrisis ? 4 : isChampion ? 1 : 0),
      48,
      98
    );

    if (isChampion) {
      board.deliberativeCouncil.lastResolution = `Plenária aclamou o título de ${year} e ampliou a base aliada para ${nextSupport}% visando o bicampeonato.`;
    } else if (isRelegated) {
      board.deliberativeCouncil.lastResolution = activeSeat
        ? `Sob forte pressão do ex-presidente ${activeSeat.personName}, plenária pós-descenso cobrou plano emergencial (base caiu para ${nextSupport}%).`
        : `Sessão extraordinária pós-descenso cobrou plano de retorno imediato (base caiu para ${nextSupport}%).`;
    } else if (hadCrisis) {
      board.deliberativeCouncil.lastResolution = activeSeat
        ? `Conselho Fiscal, liderado na oposição por ${activeSeat.personName}, abriu auditoria rigorosa após pendências financeiras.`
        : `Conselho Fiscal abriu auditoria rigorosa após pendências financeiras e exigiu controle de gastos.`;
    } else if (topThird) {
      board.deliberativeCouncil.lastResolution = `Aprovou as contas de ${year} com elogios à gestão executiva e autorizou reforços estratégicos.`;
    } else {
      board.deliberativeCouncil.lastResolution = `Plenária cobrou evolução no barracão e maior competitividade no mercado para ${nextYear}.`;
    }

    // 3. Evolução da Vice-Presidência (lealdade, ganho de peso político ou racha interno)
    const vpLoyaltyDelta = isChampion
      ? 6
      : isPromoted
        ? 5
        : isRelegated
          ? -14
          : bottomThird
            ? -6
            : topThird
              ? 2
              : -1;
    board.vicePresidency.loyalty = clamp(board.vicePresidency.loyalty + vpLoyaltyDelta, 18, 99);
    board.vicePresidency.politicalWeight = clamp(
      board.vicePresidency.politicalWeight + (isChampion || isPromoted ? 2 : isRelegated ? -2 : 0),
      42,
      99
    );

    // 4. Escolas IA competitivas profissionalizam/substituem Direção Executiva ou Secretaria que entregaram mal!
    if (!isHumanManagedBoard) {
      const execAvg =
        (board.executiveBoard.managementSkill +
          board.executiveBoard.financialControl +
          board.executiveBoard.barracaoLogistics) /
        3;
      const shouldUpgradeExec =
        (isRelegated || hadCrisis || (sc.prestige >= 78 && bottomThird)) &&
        (execAvg < 82 || Math.random() < 0.45);

      if (shouldUpgradeExec) {
        const prevExec = board.executiveBoard.directorName;
        const freshExec = generateBoardPersonName(`exec-up-${sc.id}-${nextYear}`, usedNames);
        usedNames.push(freshExec);
        const targetSkill = clamp(
          Math.round(execAvg + (sc.prestige >= 80 ? 8 : 5) + (hashSeed(`exu-${sc.id}-${nextYear}`) % 6)),
          62,
          96
        );
        const chosenProf: ExecutiveDirectorProfile = isRelegated
          ? 'estrategista_mercado'
          : hadCrisis
            ? 'gestor_profissional'
            : 'engenheiro_barracao';
        board.executiveBoard = {
          directorName: freshExec,
          profile: chosenProf,
          managementSkill: clamp(targetSkill + 1, 56, 97),
          financialControl: clamp(targetSkill + (chosenProf === 'gestor_profissional' ? 4 : 0), 56, 97),
          barracaoLogistics: clamp(targetSkill + (chosenProf === 'engenheiro_barracao' ? 4 : 0), 56, 97),
          termStartYear: nextYear,
          lastActionNote: `Assumiu no lugar de ${prevExec} para profissionalizar barracão e mercado em ${nextYear}.`,
        };
        board.chronicle = [
          `${nextYear}: Direção Executiva reformulada — ${freshExec} (${EXEC_PROFILE_LABELS[chosenProf].label}) substitui ${prevExec}.`,
          ...board.chronicle,
        ].slice(0, 8);

        if (div && div.tier <= 2 && sc.prestige >= 76) {
          news.push({
            id: `news_board_exec_${nextYear}_${sc.id}`,
            year: nextYear,
            city: sc.city,
            type: 'regulation',
            headline: `${sc.shortName} profissionaliza Direção Executiva com ${freshExec}`,
            detail: `Após a temporada ${year}, o Conselho da ${sc.shortName} referendou a chegada do perfil ${EXEC_PROFILE_LABELS[chosenProf].label} para elevar o padrão do barracão e das negociações.`,
          });
        }
      } else if (topThird) {
        // Crescimento orgânico por experiência bem-sucedida
        board.executiveBoard.managementSkill = clamp(board.executiveBoard.managementSkill + 1, 48, 98);
        board.executiveBoard.barracaoLogistics = clamp(board.executiveBoard.barracaoLogistics + 1, 48, 98);
      }

      // Se houve penalidade de cronômetro/protocolo ou secretaria fraca, troca a Secretaria Geral!
      const secAvg =
        (board.generalSecretary.complianceRating +
          board.generalSecretary.documentationIntegrity +
          board.generalSecretary.bureaucracySpeed) /
        3;
      if ((hadPenalties || hadCrisis) && (secAvg < 80 || Math.random() < 0.35)) {
        const prevSec = board.generalSecretary.secretaryName;
        const freshSec = generateBoardPersonName(`sec-up-${sc.id}-${nextYear}`, usedNames);
        const chosenSecProf: GeneralSecretaryProfile = hadPenalties
          ? 'protocolo_impecavel'
          : 'juridico_regulamentar';
        board.generalSecretary = {
          secretaryName: freshSec,
          profile: chosenSecProf,
          complianceRating: clamp(Math.round(secAvg + 7), 60, 97),
          bureaucracySpeed: clamp(Math.round(secAvg + 5), 58, 96),
          documentationIntegrity: clamp(Math.round(secAvg + 8), 62, 97),
          termStartYear: nextYear,
          lastActionNote: `Substituiu ${prevSec} após revisão de protocolos e prazos em ${year}.`,
        };
        board.chronicle = [
          `${nextYear}: Secretaria Geral reforçada com ${freshSec} (${SECRETARY_PROFILE_LABELS[chosenSecProf].label}).`,
          ...board.chronicle,
        ].slice(0, 8);
      } else if (topThird && !hadPenalties) {
        board.generalSecretary.documentationIntegrity = clamp(
          board.generalSecretary.documentationIntegrity + 1,
          50,
          98
        );
      }

      // Vice ambicioso com lealdade baixíssima pode romper publicamente e ser substituído
      if (board.vicePresidency.loyalty < 32 && Math.random() < 0.45) {
        const oldVp = board.vicePresidency.name;
        const freshVp = generateBoardPersonName(`vp-rep-${sc.id}-${nextYear}`, usedNames);
        board.vicePresidency = {
          name: freshVp,
          profile: 'guardiao_tradicao',
          competence: clamp(board.vicePresidency.competence + 2, 56, 95),
          loyalty: 82,
          politicalWeight: clamp(board.vicePresidency.politicalWeight, 52, 95),
          termStartYear: nextYear,
          lastActionNote: `Assumiu a Vice-Presidência após rompimento político de ${oldVp}.`,
        };
        board.chronicle = [
          `${nextYear}: Racha na cúpula — vice ${oldVp} rompeu com a presidência e foi substituído(a) por ${freshVp}.`,
          ...board.chronicle,
        ].slice(0, 8);
      }
    }

    // Limpa trava de ações do jogador para a nova temporada
    board.actionsUsedYear = undefined;
    board.actionsUsedOrganIds = [];
    board.governanceHealth = computeBoardGovernanceHealth(board);
  }

  return { news };
}

export type PlayerBoardActionType =
  | 'upgrade_executive'
  | 'realign_vice'
  | 'convene_council'
  | 'upgrade_secretary';

export function getPlayerBoardActionCost(
  school: School,
  division: Division | undefined,
  action: PlayerBoardActionType
): number {
  const tierMult =
    division?.tier === 1
      ? 1.0
      : division?.tier === 2
        ? 0.45
        : division?.tier === 3
          ? 0.22
          : 0.12;
  switch (action) {
    case 'upgrade_executive':
      return Math.round(420_000 * tierMult);
    case 'upgrade_secretary':
      return Math.round(260_000 * tierMult);
    case 'realign_vice':
      return Math.round(220_000 * tierMult);
    case 'convene_council':
      return Math.round(140_000 * tierMult);
  }
}

/**
 * Permite ao Presidente (jogador) agir diretamente nos 4 órgãos da diretoria
 * (1 ação estratégica por órgão por temporada) com impacto imediato e vivo.
 */
export function performPlayerSchoolBoardAction(
  state: GameState,
  schoolId: string,
  action: PlayerBoardActionType,
  preferredProfile?: string
): { nextState: GameState; message: string; ok: boolean } {
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, message: 'Escola não encontrada.', ok: false };
  if (state.presidency?.councilOppositionMode && state.playerSchoolId === schoolId) {
    return {
      nextState: state,
      message: 'Como Conselheiro de Oposição, você atua com voz e voto no Conselho Deliberativo — reformas executivas cabem à presidência eleita.',
      ok: false,
    };
  }

  const div = state.divisions[school.divisionId];
  const board: SchoolInternalBoard = school.internalBoard
    ? structuredClone(school.internalBoard)
    : buildInitialSchoolBoard(school, div, state.year);

  const organKey: 'vice' | 'executive' | 'council' | 'secretary' =
    action === 'upgrade_executive'
      ? 'executive'
      : action === 'realign_vice'
        ? 'vice'
        : action === 'convene_council'
          ? 'council'
          : 'secretary';

  const usedThisYear =
    board.actionsUsedYear === state.year ? (board.actionsUsedOrganIds ?? []) : [];
  if (usedThisYear.includes(organKey)) {
    return {
      nextState: state,
      message: 'Você já executou uma reforma neste órgão nesta temporada.',
      ok: false,
    };
  }

  const cost = getPlayerBoardActionCost(school, div, action);
  if (school.budget < cost) {
    return {
      nextState: state,
      message: `Caixa insuficiente (necessário R$ ${cost.toLocaleString('pt-BR')}).`,
      ok: false,
    };
  }

  const usedNames = [
    school.presidentName ?? '',
    board.vicePresidency.name,
    board.executiveBoard.directorName,
    board.deliberativeCouncil.chairName,
    board.generalSecretary.secretaryName,
  ].filter(Boolean);

  let message = '';
  let nextBudget = school.budget - cost;
  let nextInfluence = school.politicalInfluence ?? 60;
  let nextPrestige = school.prestige;

  if (action === 'upgrade_executive') {
    const validProfiles: ExecutiveDirectorProfile[] = [
      'gestor_profissional',
      'estrategista_mercado',
      'engenheiro_barracao',
      'administrador_popular',
    ];
    const nextProf = (validProfiles.includes(preferredProfile as ExecutiveDirectorProfile)
      ? preferredProfile
      : validProfiles[(validProfiles.indexOf(board.executiveBoard.profile) + 1) % validProfiles.length]) as ExecutiveDirectorProfile;
    const newName = generateBoardPersonName(`pl-exec-${school.id}-${state.year}-${nextProf}`, usedNames);
    board.executiveBoard = {
      directorName: newName,
      profile: nextProf,
      managementSkill: clamp(board.executiveBoard.managementSkill + 6, 62, 98),
      financialControl: clamp(
        board.executiveBoard.financialControl + (nextProf === 'gestor_profissional' ? 8 : 5),
        62,
        98
      ),
      barracaoLogistics: clamp(
        board.executiveBoard.barracaoLogistics + (nextProf === 'engenheiro_barracao' ? 8 : 5),
        62,
        98
      ),
      termStartYear: state.year,
      lastActionNote: `Nomeado(a) pela presidência (${EXEC_PROFILE_LABELS[nextProf].label}) para elevar a eficiência da temporada ${state.year}.`,
    };
    message = `Direção Executiva reforçada: ${newName} (${EXEC_PROFILE_LABELS[nextProf].label}) assumiu o comando operacional!`;
    board.chronicle = [`${state.year}: ${message}`, ...board.chronicle].slice(0, 8);
  } else if (action === 'realign_vice') {
    const validProfiles: VicePresidentProfile[] = [
      'articulador_liga',
      'guardiao_tradicao',
      'captador_recursos',
    ];
    const nextProf = (validProfiles.includes(preferredProfile as VicePresidentProfile)
      ? preferredProfile
      : 'articulador_liga') as VicePresidentProfile;
    const newName = generateBoardPersonName(`pl-vp-${school.id}-${state.year}-${nextProf}`, usedNames);
    board.vicePresidency = {
      name: newName,
      profile: nextProf,
      competence: clamp(board.vicePresidency.competence + 5, 62, 98),
      loyalty: clamp(Math.max(82, board.vicePresidency.loyalty + 18), 75, 98),
      politicalWeight: clamp(
        board.vicePresidency.politicalWeight + (nextProf === 'articulador_liga' ? 8 : 5),
        60,
        98
      ),
      termStartYear: state.year,
      lastActionNote: `Empossado(a) com alinhamento total à presidência (${VICE_PROFILE_LABELS[nextProf].label}).`,
    };
    nextInfluence = clamp(nextInfluence + 3, 20, 99);
    message = `Vice-Presidência recomposta com ${newName} (${VICE_PROFILE_LABELS[nextProf].label}) — +3 influência política na liga!`;
    board.chronicle = [`${state.year}: ${message}`, ...board.chronicle].slice(0, 8);
  } else if (action === 'convene_council') {
    const gain = board.deliberativeCouncil.governmentSupportPct < 60 ? 12 : 8;
    const nextSup = clamp(board.deliberativeCouncil.governmentSupportPct + gain, 25, 96);
    board.deliberativeCouncil.governmentSupportPct = nextSup;
    board.deliberativeCouncil.stance = deriveCouncilStance(nextSup);
    board.deliberativeCouncil.fiscalRigor = clamp(board.deliberativeCouncil.fiscalRigor + 3, 50, 98);
    board.deliberativeCouncil.lastResolution = `Plenária extraordinária de ${state.year} referendou o projeto de Carnaval com ${nextSup}% de aprovação no Conselho.`;
    nextPrestige = clamp(nextPrestige + 1, 20, 99);
    message = `Conselho Deliberativo reunido: apoio à gestão subiu para ${nextSup}% (${COUNCIL_STANCE_LABELS[board.deliberativeCouncil.stance].label})!`;
    board.chronicle = [`${state.year}: ${message}`, ...board.chronicle].slice(0, 8);
  } else {
    const validProfiles: GeneralSecretaryProfile[] = [
      'juridico_regulamentar',
      'protocolo_impecavel',
      'relacoes_institucionais',
      'gestao_social',
    ];
    const nextProf = (validProfiles.includes(preferredProfile as GeneralSecretaryProfile)
      ? preferredProfile
      : 'protocolo_impecavel') as GeneralSecretaryProfile;
    const newName = generateBoardPersonName(`pl-sec-${school.id}-${state.year}-${nextProf}`, usedNames);
    board.generalSecretary = {
      secretaryName: newName,
      profile: nextProf,
      complianceRating: clamp(
        board.generalSecretary.complianceRating + (nextProf === 'juridico_regulamentar' ? 8 : 5),
        62,
        98
      ),
      bureaucracySpeed: clamp(board.generalSecretary.bureaucracySpeed + 6, 62, 98),
      documentationIntegrity: clamp(
        board.generalSecretary.documentationIntegrity + (nextProf === 'protocolo_impecavel' ? 8 : 5),
        64,
        98
      ),
      termStartYear: state.year,
      lastActionNote: `Modernizou protocolos, Livro Abre-Alas e documentação oficial (${SECRETARY_PROFILE_LABELS[nextProf].label}).`,
    };
    message = `Secretaria Geral modernizada sob comando de ${newName} (${SECRETARY_PROFILE_LABELS[nextProf].label})!`;
    board.chronicle = [`${state.year}: ${message}`, ...board.chronicle].slice(0, 8);
  }

  board.actionsUsedYear = state.year;
  board.actionsUsedOrganIds = [...usedThisYear, organKey];
  board.governanceHealth = computeBoardGovernanceHealth(board);

  const nextSchool: School = {
    ...school,
    budget: nextBudget,
    politicalInfluence: nextInfluence,
    prestige: nextPrestige,
    internalBoard: board,
  };

  return {
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [schoolId]: nextSchool,
      },
    },
    message,
    ok: true,
  };
}

export const MAX_OPPOSITION_ACTIONS_PER_SEASON = 2;

export interface OppositionActionAvailability {
  canAct: boolean;
  actionsRemaining: number;
  usedThisYear: FormerPresidentOppositionActionType[];
  canRejectAccounts: boolean;
  rejectAccountsReason?: string;
  canMotionImpeachment: boolean;
  motionImpeachmentReason?: string;
}

/**
 * Avalia reativamente quais ações de Voz e Voto estão liberadas para o jogador
 * enquanto ocupa o assento de ex-presidente no Conselho Deliberativo.
 */
export function getPlayerCouncilOppositionAvailability(
  state: GameState,
  schoolId: string
): OppositionActionAvailability {
  const school = state.schools[schoolId];
  const board = school?.internalBoard;
  const seat = board?.deliberativeCouncil.formerPresidentSeat ?? null;
  const isPlayerHolder =
    Boolean(seat?.isPlayer) &&
    state.playerSchoolId === schoolId &&
    Boolean(state.presidency?.councilOppositionMode) &&
    !state.presidency?.councilElectionPending;

  if (!school || !board || !seat || !isPlayerHolder) {
    return {
      canAct: false,
      actionsRemaining: 0,
      usedThisYear: [],
      canRejectAccounts: false,
      canMotionImpeachment: false,
    };
  }

  const usedThisYear =
    seat.lastActionYear === state.year ? (seat.actionsUsedThisYear ?? []) : [];
  const actionsRemaining = Math.max(0, MAX_OPPOSITION_ACTIONS_PER_SEASON - usedThisYear.length);
  const canAct = actionsRemaining > 0 && (state.phase === 'preparation' || state.phase === 'offseason');

  const divCount = Math.max(
    4,
    Object.values(state.schools).filter((s) => s.divisionId === school.divisionId).length
  );
  const hasCrisis = Boolean(school.financialCrisis && !school.financialCrisis.settled);
  const hasDeficit = school.budget < 0;
  const bottomHalf = school.lastRank > Math.ceil(divCount * 0.5);
  const bottomThird = school.lastRank >= Math.max(3, Math.ceil(divCount * 0.7));
  const isRelegated = school.lastSeasonMovement === 'relegated';
  const supportPct = board.deliberativeCouncil.governmentSupportPct;

  const canRejectAccounts = hasCrisis || hasDeficit || bottomHalf || supportPct <= 56;
  const rejectAccountsReason = canRejectAccounts
    ? undefined
    : 'Disponível de forma reativa quando houver déficit, crise financeira, apoio ≤ 56% ou queda na tabela.';

  const canMotionImpeachment =
    isRelegated ||
    hasCrisis ||
    (hasDeficit && bottomThird) ||
    supportPct <= 46;
  const motionImpeachmentReason = canMotionImpeachment
    ? undefined
    : 'Exige crise real (rebaixamento, crise financeira, déficit severo ou apoio do Conselho ≤ 46%).';

  return {
    canAct,
    actionsRemaining,
    usedThisYear,
    canRejectAccounts,
    rejectAccountsReason,
    canMotionImpeachment,
    motionImpeachmentReason,
  };
}

/**
 * Executa uma ação de Voz e Voto do jogador enquanto ex-presidente com assento
 * no Conselho Deliberativo (oposição institucional / fiscalização reativa).
 */
export function performPlayerCouncilOppositionAction(
  state: GameState,
  schoolId: string,
  action: FormerPresidentOppositionActionType
): { nextState: GameState; ok: boolean; message: string } {
  const school = state.schools[schoolId];
  if (!school) return { nextState: state, ok: false, message: 'Escola não encontrada.' };

  const div = state.divisions[school.divisionId];
  const board: SchoolInternalBoard = school.internalBoard
    ? structuredClone(school.internalBoard)
    : buildInitialSchoolBoard(school, div, state.year);
  const seat = board.deliberativeCouncil.formerPresidentSeat;
  const avail = getPlayerCouncilOppositionAvailability(state, schoolId);

  if (!seat || !seat.isPlayer || !state.presidency?.councilOppositionMode) {
    return {
      nextState: state,
      ok: false,
      message: 'Você não ocupa assento ativo de oposição no Conselho Deliberativo desta escola.',
    };
  }
  if (state.presidency.councilElectionPending) {
    return {
      nextState: state,
      ok: false,
      message: 'Decida sua candidatura na Eleição do Conselho antes de realizar novas ações.',
    };
  }
  if (!avail.canAct) {
    return {
      nextState: state,
      ok: false,
      message: `Você já utilizou suas ${MAX_OPPOSITION_ACTIONS_PER_SEASON} ações de voz e voto nesta temporada.`,
    };
  }
  if (avail.usedThisYear.includes(action)) {
    return {
      nextState: state,
      ok: false,
      message: 'Esta ação institucional já foi realizada nesta temporada.',
    };
  }
  if (action === 'fiscal_vote_reject_accounts' && !avail.canRejectAccounts) {
    return {
      nextState: state,
      ok: false,
      message: avail.rejectAccountsReason ?? 'Não há indícios financeiros ou esportivos para rejeição das contas.',
    };
  }
  if (action === 'motion_impeachment_pressure' && !avail.canMotionImpeachment) {
    return {
      nextState: state,
      ok: false,
      message: avail.motionImpeachmentReason ?? 'Sem gatilho de crise para protocolar moção de impeachment.',
    };
  }

  const co = board.deliberativeCouncil;
  const divCount = Math.max(
    4,
    Object.values(state.schools).filter((s) => s.divisionId === school.divisionId).length
  );
  const sittingPres = school.presidentName || 'Diretoria Atual';
  let message = '';
  let newsItem: MarketNewsItem | null = null;

  if (action === 'fiscal_vote_approve_caveats') {
    co.fiscalRigor = clamp(co.fiscalRigor + 4, 50, 98);
    co.governmentSupportPct = clamp(co.governmentSupportPct - 2, 20, 95);
    seat.oppositionInfluence = clamp(seat.oppositionInfluence + 4, 24, 95);
    seat.fiscalPressure = clamp(seat.fiscalPressure + 2, 4, 22);
    seat.lastStatement = `Votou as contas de ${state.year} com ressalvas técnicas, exigindo detalhamento de gastos de barracão de ${sittingPres}.`;
    co.lastResolution = `Conselho aprovou parecer orçamentário de ${state.year} com ressalvas fiscais protocoladas pelo ex-presidente ${seat.personName}.`;
    message = `Voto registrado com ressalvas: rigor fiscal subiu para ${co.fiscalRigor} e sua influência no Conselho foi a ${seat.oppositionInfluence}.`;
  } else if (action === 'fiscal_vote_reject_accounts') {
    co.fiscalRigor = clamp(co.fiscalRigor + 7, 50, 98);
    co.governmentSupportPct = clamp(co.governmentSupportPct - 6, 20, 95);
    seat.oppositionInfluence = clamp(seat.oppositionInfluence + 7, 24, 95);
    seat.fiscalPressure = clamp(seat.fiscalPressure + 4, 4, 22);
    seat.posture = co.governmentSupportPct <= 48 ? 'oposicao_ofensiva' : 'cobranca_ativa';
    seat.auditsTriggered += 1;
    seat.lastStatement = `Votou CONTRA a aprovação das contas de ${state.year} e abriu auditoria formal sobre o orçamento de ${sittingPres}.`;
    co.lastResolution = `Parecer contrário de ${seat.personName} abriu auditoria fiscal em ${state.year} — apoio da gestão recuou para ${co.governmentSupportPct}%.`;
    message = `Voto contrário registrado e auditoria fiscal aberta! Apoio de ${sittingPres} caiu para ${co.governmentSupportPct}% e rigor fiscal subiu para ${co.fiscalRigor}.`;
    newsItem = {
      id: `news_pl_fp_reject_${state.year}_${school.id}_${Date.now()}`,
      year: state.year,
      city: school.city,
      type: 'regulation',
      headline: `Auditoria na ${school.shortName}: ex-presidente ${seat.personName} vota contra contas da gestão`,
      detail: seat.lastStatement,
    };
  } else if (action === 'floor_speech_oversight') {
    const isStruggling = school.budget < 0 || Boolean(school.financialCrisis && !school.financialCrisis.settled) || school.lastRank > Math.ceil(divCount * 0.55);
    const supportHit = isStruggling ? 5 : 2;
    co.governmentSupportPct = clamp(co.governmentSupportPct - supportHit, 20, 95);
    co.fiscalRigor = clamp(co.fiscalRigor + 2, 50, 98);
    seat.oppositionInfluence = clamp(seat.oppositionInfluence + 6, 24, 95);
    if (isStruggling && seat.posture === 'fiscalizacao_tecnica') {
      seat.posture = 'cobranca_ativa';
    }
    seat.lastStatement = isStruggling
      ? `Usou a tribuna do Conselho em ${state.year} para cobrar transparência, equilíbrio de caixa e reação na avenida de ${sittingPres}.`
      : `Usou a voz no Conselho em ${state.year} para fiscalizar metas do barracão e lembrar o compromisso com a comunidade.`;
    co.lastResolution = `Pronunciamento de ${seat.personName} na tribuna repercutiu entre conselheiros (apoio à gestão em ${co.governmentSupportPct}%).`;
    message = `Pronunciamento na tribuna registrado! Influência opositora subiu para ${seat.oppositionInfluence} e apoio da gestão foi a ${co.governmentSupportPct}%.`;
    newsItem = {
      id: `news_pl_fp_speech_${state.year}_${school.id}_${Date.now()}`,
      year: state.year,
      city: school.city,
      type: 'regulation',
      headline: `Voz na plenária da ${school.shortName}: ${seat.personName} cobra diretoria de ${sittingPres}`,
      detail: seat.lastStatement,
    };
  } else if (action === 'motion_impeachment_pressure') {
    co.fiscalRigor = clamp(co.fiscalRigor + 6, 50, 98);
    co.governmentSupportPct = clamp(co.governmentSupportPct - 11, 18, 95);
    seat.oppositionInfluence = clamp(seat.oppositionInfluence + 8, 24, 95);
    seat.fiscalPressure = clamp(seat.fiscalPressure + 5, 4, 22);
    seat.posture = 'oposicao_ofensiva';
    seat.impeachmentMotionYear = state.year;
    seat.auditsTriggered += 1;
    seat.lastStatement = `Protocolou moção formal de auditoria e pressão por impeachment contra ${sittingPres} no Conselho em ${state.year}.`;
    co.lastResolution = `Alta tensão política: moção de impeachment protocolada por ${seat.personName} derrubou a base aliada para ${co.governmentSupportPct}%.`;
    message = `Moção de impeachment protocolada no Conselho! A pressão sobre ${sittingPres} disparou (apoio caiu para ${co.governmentSupportPct}%).`;
    newsItem = {
      id: `news_pl_fp_imp_${state.year}_${school.id}_${Date.now()}`,
      year: state.year,
      city: school.city,
      type: 'regulation',
      headline: `Crise na ${school.shortName}: ex-presidente ${seat.personName} protocola moção de impeachment!`,
      detail: `Diante do desgaste da gestão de ${sittingPres}, ${seat.personName} articulou a bancada opositora no Conselho Deliberativo.`,
    };
  } else {
    // build_council_base
    seat.oppositionInfluence = clamp(seat.oppositionInfluence + 9, 24, 95);
    seat.lastStatement = `Reuniu sócios, velha guarda e conselheiros em ${state.year} para consolidar base visando a eleição do Conselho de ${seat.expiresAtElectionYear}.`;
    message = `Articulação concluída! Sua influência política no Conselho subiu para ${seat.oppositionInfluence}/100.`;
  }

  co.stance = deriveCouncilStance(co.governmentSupportPct);
  seat.lastActionYear = state.year;
  seat.actionsUsedThisYear = [...avail.usedThisYear, action];
  seat.councilReelectionOddsPct = computeFormerPresidentCouncilOdds(seat, school, divCount);
  board.chronicle = [`${state.year}: [Oposição · ${seat.personName}] ${seat.lastStatement}`, ...board.chronicle].slice(0, 10);
  board.governanceHealth = computeBoardGovernanceHealth(board);

  return {
    nextState: {
      ...state,
      schools: {
        ...state.schools,
        [schoolId]: {
          ...school,
          internalBoard: board,
        },
      },
      news: newsItem ? [newsItem, ...state.news].slice(0, 60) : state.news,
      lastSavedAt: new Date().toISOString(),
    },
    ok: true,
    message,
  };
}

/* ============================================================================
 * 5. SUGESTÕES FORMAIS DO CONSELHEIRO AO PRESIDENTE IA
 *    O conselheiro nunca executa funções presidenciais diretamente; apenas
 *    envia recomendações formais que o Presidente IA avalia e decide acatar.
 * ========================================================================== */

export const MAX_COUNSELOR_SUGGESTIONS_PER_SEASON = 2;

export const COUNSELOR_SUGGESTION_META: Record<
  CounselorSuggestionType,
  { label: string; shortDesc: string; area: string }
> = {
  reinforce_segment: {
    label: 'Sugerir reforço de segmento',
    shortDesc: 'Recomenda ao Presidente IA contratar um nome mais forte para o segmento mais carente da escola.',
    area: 'Mercado & Segmentos',
  },
  boost_barracao: {
    label: 'Sugerir aceleração no barracão',
    shortDesc: 'Recomenda ao Presidente IA liberar verba extra para acelerar alegorias e fantasias.',
    area: 'Barracão',
  },
  financial_discipline: {
    label: 'Sugerir ajuste fiscal',
    shortDesc: 'Recomenda ao Presidente IA conter gastos, reforçar rigor fiscal e buscar equilíbrio de caixa.',
    area: 'Finanças',
  },
  league_posture: {
    label: 'Sugerir articulação na liga',
    shortDesc: 'Recomenda ao Presidente IA melhorar diplomacia com coirmãs e peso político no Conselho da liga.',
    area: 'Política & Liga',
  },
};

export interface CounselorSuggestionAvailability {
  canSuggest: boolean;
  remaining: number;
  usedTypesThisYear: CounselorSuggestionType[];
  recentSuggestions: CounselorSuggestionRecord[];
}

export function getCounselorSuggestionAvailability(
  state: GameState,
  schoolId: string
): CounselorSuggestionAvailability {
  const school = state.schools[schoolId];
  const co = school?.internalBoard?.deliberativeCouncil;
  const seat = co?.formerPresidentSeat ?? null;
  const isPlayerCounselor =
    Boolean(school) &&
    state.playerSchoolId === schoolId &&
    Boolean(state.presidency?.councilOppositionMode) &&
    !state.presidency?.councilElectionPending;

  if (!school || !isPlayerCounselor) {
    return {
      canSuggest: false,
      remaining: 0,
      usedTypesThisYear: [],
      recentSuggestions: seat?.suggestionsSent ?? [],
    };
  }

  const allSent = seat?.suggestionsSent ?? [];
  const thisYearSent = allSent.filter((s) => s.year === state.year);
  const remaining = Math.max(0, MAX_COUNSELOR_SUGGESTIONS_PER_SEASON - thisYearSent.length);
  const canSuggest = remaining > 0 && (state.phase === 'preparation' || state.phase === 'offseason');

  return {
    canSuggest,
    remaining,
    usedTypesThisYear: thisYearSent.map((s) => s.type),
    recentSuggestions: allSent.slice(0, 8),
  };
}

/**
 * Envia uma sugestão formal do jogador (Conselheiro Deliberativo) ao Presidente IA da escola.
 * O Presidente IA avalia sua força política, caixa e urgência — podendo acatar e executar a medida
 * por conta própria ou recusar mantendo sua autonomia executiva.
 */
export function sendCounselorSuggestionToAiPresident(
  state: GameState,
  schoolId: string,
  suggestionType: CounselorSuggestionType
): { nextState: GameState; ok: boolean; accepted: boolean; message: string } {
  const school = state.schools[schoolId];
  if (!school) {
    return { nextState: state, ok: false, accepted: false, message: 'Escola não encontrada.' };
  }
  const div = state.divisions[school.divisionId];
  const avail = getCounselorSuggestionAvailability(state, schoolId);

  if (!state.presidency?.councilOppositionMode || state.playerSchoolId !== schoolId) {
    return {
      nextState: state,
      ok: false,
      accepted: false,
      message: 'Apenas conselheiros em mandato podem enviar recomendações ao Presidente IA.',
    };
  }
  if (state.presidency.councilElectionPending) {
    return {
      nextState: state,
      ok: false,
      accepted: false,
      message: 'Resolva primeiro a eleição da escola antes de enviar novas recomendações.',
    };
  }
  if (!avail.canSuggest) {
    return {
      nextState: state,
      ok: false,
      accepted: false,
      message: `Você já enviou suas ${MAX_COUNSELOR_SUGGESTIONS_PER_SEASON} sugestões formais nesta temporada.`,
    };
  }
  if (avail.usedTypesThisYear.includes(suggestionType)) {
    return {
      nextState: state,
      ok: false,
      accepted: false,
      message: 'Você já protocolou uma recomendação nesta área nesta temporada.',
    };
  }

  const workingSchool: School = structuredClone(school);
  if (!workingSchool.internalBoard) {
    workingSchool.internalBoard = buildInitialSchoolBoard(workingSchool, div, state.year);
  }
  const board = workingSchool.internalBoard;
  const co = board.deliberativeCouncil;
  if (!co.formerPresidentSeat || !co.formerPresidentSeat.isPlayer) {
    const electedSeat = co.electedFormerPresidents?.find((c) => c.isPlayer);
    const expiresAt =
      electedSeat?.termEndYear ??
      state.presidency.councilSeatExpiresYear ??
      state.presidency.termEndYear ??
      state.year + 3;
    co.formerPresidentSeat = {
      personName: electedSeat?.personName || state.presidency.formerPresidentName || 'Você (Conselheiro)',
      isPlayer: true,
      previousTermStartYear: state.presidency.termStartYear ?? Math.max(2020, state.year - 3),
      previousTermEndYear: state.presidency.termEndYear ?? state.year - 1,
      electionLostYear: state.year - 1,
      expiresAtElectionYear: expiresAt,
      status: electedSeat ? 'elected_councilor' : 'temporary_automatic',
      hasVoice: true,
      hasVote: true,
      oppositionInfluence: electedSeat?.influence ?? clamp(state.presidency.approval ?? 62, 35, 92),
      fiscalPressure: 8,
      posture: 'fiscalizacao_tecnica',
      auditsTriggered: 0,
      lastStatement: 'Atuando como Conselheiro Deliberativo na fiscalização e proposição de medidas.',
      suggestionsSent: [],
    };
  }
  const seat: FormerPresidentCouncilSeat = co.formerPresidentSeat;

  const aiPresident = workingSchool.presidentName || 'Presidente da Escola';
  const hasCrisis = Boolean(workingSchool.financialCrisis && !workingSchool.financialCrisis.settled);
  const lowCash = workingSchool.budget < (div?.baseBudget ?? 100_000) * 0.25;

  // Probabilidade de o Presidente IA acatar a recomendação do conselheiro
  let acceptProb = 0.48 + (seat.oppositionInfluence - 50) * 0.006 + (65 - co.governmentSupportPct) * 0.005;
  if (suggestionType === 'financial_discipline' && (hasCrisis || workingSchool.budget < 0)) acceptProb += 0.22;
  if (suggestionType === 'boost_barracao' && workingSchool.preparation.alegoriasProgress < 75 && !lowCash) {
    acceptProb += 0.16;
  }
  if (suggestionType === 'boost_barracao' && lowCash) acceptProb -= 0.28;
  if (suggestionType === 'reinforce_segment' && lowCash) acceptProb -= 0.18;
  if (suggestionType === 'league_posture') acceptProb += 0.1;

  acceptProb = clamp(acceptProb, 0.18, 0.92);
  const roll = (hashSeed(`sug-${state.year}-${state.week}-${schoolId}-${suggestionType}-${seat.suggestionsSent?.length ?? 0}`) % 1000) / 1000;
  const accepted = roll < acceptProb;

  const nextSchools: Record<string, School> = { ...state.schools };
  const nextPros: Record<string, Professional> = { ...state.professionals };
  let nextCouncils = state.councils;
  let aiResponse = '';

  if (accepted) {
    if (suggestionType === 'reinforce_segment') {
      // Presidente IA identifica o cargo mais fraco e contrata agente livre melhor (se houver verba) ou reforça equipe técnica
      const currentByRole = new Map<string, Professional>();
      for (const p of Object.values(nextPros)) {
        if (p.schoolId === schoolId) currentByRole.set(p.role, p);
      }
      const rolesSorted = [...ALL_STAFF_ROLES]
        .filter((r) => !(r === 'carnavalesco' && (currentByRole.get(r)?.contractYears ?? 0) > 0 && state.week >= 3))
        .map((role) => ({ role, curr: currentByRole.get(role) ?? null }))
        .sort((a, b) => (a.curr?.overall ?? 0) - (b.curr?.overall ?? 0));

      let hiredMsg = '';
      for (const slot of rolesSorted) {
        const minOvr = (slot.curr?.overall ?? 50) + 2;
        const candidate = Object.values(nextPros)
          .filter(
            (p) =>
              !p.schoolId &&
              p.role === slot.role &&
              p.id !== 'pro_player_carnavalesco' &&
              p.overall >= minOvr &&
              p.salary <= Math.max(40_000, workingSchool.annualRevenue * 0.28)
          )
          .sort((a, b) => b.overall - a.overall)[0];
        if (candidate && workingSchool.budget >= candidate.salary * 0.4) {
          if (slot.curr) {
            nextPros[slot.curr.id] = {
              ...slot.curr,
              schoolId: null,
              contractYears: 0,
            };
          }
          nextPros[candidate.id] = {
            ...candidate,
            schoolId,
            contractYears: 2,
            renewedInYear: state.year,
          };
          workingSchool.budget -= Math.round(candidate.salary * 0.35);
          hiredMsg = `${aiPresident} acatou sua recomendação e contratou ${candidate.name} (${STAFF_ROLE_LABELS[slot.role]}, OVR ${candidate.overall}) para reforçar a equipe.`;
          break;
        }
      }
      if (hiredMsg) {
        aiResponse = hiredMsg;
      } else {
        workingSchool.community = clamp(workingSchool.community + 2, 10, 100);
        workingSchool.preparation = {
          ...workingSchool.preparation,
          ensaiosCount: Math.min(12, workingSchool.preparation.ensaiosCount + 1),
        };
        aiResponse = `${aiPresident} acatou a sugestão e promoveu ajuste técnico interno nos segmentos (sem alvo livre superior no orçamento), elevando entrosamento e ensaios.`;
      }
    } else if (suggestionType === 'boost_barracao') {
      const spend = Math.min(
        Math.max(12_000, Math.round((div?.baseBudget ?? 100_000) * 0.06)),
        Math.max(0, Math.round(workingSchool.budget * 0.22))
      );
      if (spend > 0) workingSchool.budget -= spend;
      const gain = spend > 0 ? 9 : 5;
      workingSchool.preparation = {
        ...workingSchool.preparation,
        alegoriasProgress: Math.min(100, workingSchool.preparation.alegoriasProgress + gain),
        fantasiasProgress: Math.min(100, workingSchool.preparation.fantasiasProgress + gain),
      };
      aiResponse = `${aiPresident} acolheu a recomendação e autorizou mutirão extra no barracão (+${gain}% em alegorias e fantasias).`;
    } else if (suggestionType === 'financial_discipline') {
      co.fiscalRigor = clamp(co.fiscalRigor + 5, 50, 98);
      const savedCash = Math.max(10_000, Math.round((div?.baseBudget ?? 100_000) * 0.05));
      workingSchool.budget += savedCash;
      board.executiveBoard.financialControl = clamp(board.executiveBoard.financialControl + 2, 48, 98);
      aiResponse = `${aiPresident} acatou o alerta fiscal, cortou despesas acessórias (+R$ ${savedCash.toLocaleString('pt-BR')} em caixa) e elevou o rigor fiscal para ${co.fiscalRigor}.`;
    } else {
      // league_posture
      const peers = Object.values(nextSchools)
        .filter((s) => s.id !== schoolId && s.divisionId === workingSchool.divisionId)
        .slice(0, 5);
      const nextDip = { ...(workingSchool.diplomacy ?? {}) };
      for (const peer of peers) {
        const cur = nextDip[peer.id] ?? 54;
        nextDip[peer.id] = clamp(cur + 5, 0, 100);
        nextSchools[peer.id] = {
          ...peer,
          diplomacy: {
            ...(peer.diplomacy ?? {}),
            [schoolId]: clamp((peer.diplomacy?.[schoolId] ?? 54) + 5, 0, 100),
          },
        };
      }
      workingSchool.diplomacy = nextDip;
      workingSchool.politicalInfluence = clamp((workingSchool.politicalInfluence ?? 55) + 3, 10, 99);
      if (div && nextCouncils?.[div.leagueId]?.president) {
        const council = nextCouncils[div.leagueId];
        const councilPres = council.president!;
        const curRel = councilPres.relationsBySchool?.[schoolId] ?? 55;
        nextCouncils = {
          ...nextCouncils,
          [div.leagueId]: {
            ...council,
            president: {
              ...councilPres,
              relationsBySchool: {
                ...(councilPres.relationsBySchool ?? {}),
                [schoolId]: clamp(curRel + 4, 0, 100),
              },
            },
          },
        };
      }
      aiResponse = `${aiPresident} acatou a orientação política e abriu rodada diplomática na liga (+5 relação com coirmãs, +3 influência política).`;
    }

    seat.oppositionInfluence = clamp(seat.oppositionInfluence + 3, 24, 96);
    co.governmentSupportPct = clamp(co.governmentSupportPct + 2, 20, 95);
  } else {
    aiResponse =
      suggestionType === 'boost_barracao' && lowCash
        ? `${aiPresident} recusou a aceleração do barracão alegando caixa apertado e prioridade ao cronograma próprio da diretoria.`
        : `${aiPresident} agradeceu o parecer do Conselho, mas manteve autonomia executiva e decidiu seguir o plano original da presidência.`;
    seat.oppositionInfluence = clamp(seat.oppositionInfluence + 1, 24, 96);
  }

  const record: CounselorSuggestionRecord = {
    id: `sug_${state.year}_${state.week}_${suggestionType}_${Date.now()}`,
    year: state.year,
    month: state.week,
    type: suggestionType,
    label: COUNSELOR_SUGGESTION_META[suggestionType].label,
    accepted,
    aiResponse,
  };

  seat.suggestionsUsedYear = state.year;
  seat.suggestionsSent = [record, ...(seat.suggestionsSent ?? [])].slice(0, 10);
  seat.lastStatement = `Protocolou sugestão formal (${COUNSELOR_SUGGESTION_META[suggestionType].label}): ${accepted ? 'acatada' : 'recusada'} por ${aiPresident}.`;
  co.stance = deriveCouncilStance(co.governmentSupportPct);
  board.chronicle = [
    `${state.year}: [Sugestão do Conselheiro ${seat.personName}] ${aiResponse}`,
    ...board.chronicle,
  ].slice(0, 10);
  board.governanceHealth = computeBoardGovernanceHealth(board);

  nextSchools[schoolId] = workingSchool;

  const newsItem: MarketNewsItem | null = accepted
    ? {
        id: `news_counselor_sug_${state.year}_${schoolId}_${Date.now()}`,
        year: state.year,
        city: workingSchool.city,
        type: 'regulation',
        headline: `${workingSchool.shortName}: ${aiPresident} acata recomendação do conselheiro ${seat.personName}`,
        detail: aiResponse,
      }
    : null;

  return {
    nextState: {
      ...state,
      schools: nextSchools,
      professionals: nextPros,
      councils: nextCouncils,
      news: newsItem ? [newsItem, ...state.news].slice(0, 60) : state.news,
      lastSavedAt: new Date().toISOString(),
    },
    ok: true,
    accepted,
    message: aiResponse,
  };
}



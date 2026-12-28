/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CouncilStance,
  Division,
  DivisionId,
  ExecutiveDirectorProfile,
  GameState,
  GeneralSecretaryProfile,
  MarketNewsItem,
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

export function deriveCouncilStance(supportPct: number): CouncilStance {
  if (supportPct >= 66) return 'aliado';
  if (supportPct >= 52) return 'vigilante';
  if (supportPct >= 40) return 'dividido';
  return 'oposicao';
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
  /** Modulador de risco de impeachment presidencial (-0.22..+0.24) */
  impeachmentRiskDelta: number;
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
      penaltyRiskMult: 1,
      judgingCredibilityBonus: 0,
      marketNegotiationBonus: 0,
    };
  }

  const vp = b.vicePresidency;
  const ex = b.executiveBoard;
  const co = b.deliberativeCouncil;
  const se = b.generalSecretary;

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
    (co.fiscalRigor >= 82 ? 0.012 : 0);
  const revenueSponsorMult = Number(clamp(1 + revBase, 0.94, 1.10).toFixed(3));

  // Peso político na liga: Vice Articulador + Conselho coeso + Secretaria institucional
  const polRaw =
    (vp.politicalWeight - 68) * 0.14 +
    (vp.profile === 'articulador_liga' ? 2.4 : 0) +
    (se.profile === 'relacoes_institucionais' ? 1.4 : 0) +
    (co.stance === 'aliado' ? 1.6 : co.stance === 'oposicao' ? -2.8 : 0);
  const politicalInfluenceBonus = Math.round(clamp(polRaw, -5, 8));

  // Risco de impeachment: Conselho opositor + Vice ambicioso/desleal elevam muito a pressão!
  let impDelta = (58 - co.governmentSupportPct) * 0.0052;
  if (vp.profile === 'opositor_ambicioso' && vp.loyalty < 55) impDelta += 0.11;
  if (vp.loyalty >= 82 && co.stance === 'aliado') impDelta -= 0.08;
  const impeachmentRiskDelta = Number(clamp(impDelta, -0.22, 0.26).toFixed(3));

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
  relegatedSet: Set<string>;
  playerSchoolId: string | null;
  playerRole?: 'president' | 'carnavalesco';
  year: number;
  nextYear: number;
}): { news: MarketNewsItem[] } {
  const {
    schools,
    divisions,
    resultsByDiv,
    newPresidentSchoolIds,
    relegatedSet,
    playerSchoolId,
    playerRole,
    year,
    nextYear,
  } = params;

  const news: MarketNewsItem[] = [];
  const isPlayerPresident = playerRole !== 'carnavalesco';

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
      ].slice(0, 8);
      board.governanceHealth = computeBoardGovernanceHealth(board);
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
      board.deliberativeCouncil.lastResolution = `Sessão extraordinária pós-descenso cobrou plano de retorno imediato (base caiu para ${nextSupport}%).`;
    } else if (hadCrisis) {
      board.deliberativeCouncil.lastResolution = `Conselho Fiscal abriu auditoria rigorosa após pendências financeiras e exigiu controle de gastos.`;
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

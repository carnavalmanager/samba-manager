import {
  CityId,
  GameState,
  MarketNewsItem,
  MspbAcademyGraduate,
  MspbAcademyMethodology,
  MspbAcademyState,
  MspbApprenticeCouple,
  MspbApprenticeRank,
  Professional,
  School,
  SchoolChangeEvent,
} from '../types/carnaval';

function estimateMspbSalary(tier: number, overall: number): number {
  const tierFactor =
    tier === 1 ? 1.0 : tier === 2 ? 0.55 : tier === 3 ? 0.32 : tier === 4 ? 0.2 : 0.14;
  const raw = (45_000 + Math.max(0, overall - 60) * 5_200) * tierFactor;
  return Math.max(12_000, Math.round(raw / 5000) * 5000);
}

function appendAcademyChange(state: GameState, ev: SchoolChangeEvent): GameState {
  return {
    ...state,
    changeLog: [ev, ...(state.changeLog ?? [])].slice(0, 260),
  };
}

function appendAcademyNews(state: GameState, item: MarketNewsItem): GameState {
  return {
    ...state,
    news: [item, ...(state.news ?? [])].slice(0, 120),
  };
}

export const MSPB_METHODOLOGY_META: Record<
  MspbAcademyMethodology,
  {
    label: string;
    shortLabel: string;
    description: string;
    focusSummary: string;
  }
> = {
  tradicao_cortejo: {
    label: 'Tradição & Cortejo Clássico',
    shortLabel: 'Tradição',
    description:
      'Preserva o bailado clássico do pavilhão, elegância do cumprimento e sincronia milimétrica diante da cabine.',
    focusSummary: '+Sincronia · +Bailado · +Vínculo Comunitário',
  },
  vigor_atletico: {
    label: 'Preparação Atlética & Giro Veloz',
    shortLabel: 'Atlético',
    description:
      'Treinamento intensivo de condicionamento físico, giros de alta rotação e sustentação do pavilhão sob vento e chuva.',
    focusSummary: '+Resistência · +Bailado · +Prontidão rápida',
  },
  teatro_expressao: {
    label: 'Expressão Cênica & Leitura de Enredo',
    shortLabel: 'Cênico',
    description:
      'Integra teatro corporal, narrativa de enredo e magnetismo cênico para conquistar jurados rigorosos.',
    focusSummary: '+Cortejo · +Sincronia · +Carisma de avenida',
  },
  escola_integral: {
    label: 'Formação Integral da Comunidade',
    shortLabel: 'Integral',
    description:
      'Formação equilibrada desde a escola mirim até o 2º casal, revelando joias completas e elevando o potencial dos jovens.',
    focusSummary: '+Todos atributos · +Lapidação de Potencial',
  },
};

export const MSPB_RANK_LABELS: Record<MspbApprenticeRank, string> = {
  segundo_casal: '2º Casal da Casa',
  terceiro_casal: '3º Casal',
  casal_mirim: 'Casal Mirim',
};

const CURATED_ACADEMY_IDENTITY: Record<
  string,
  { academyName: string; coordinatorName: string; initialLevel: number; initialReputation: number }
> = {
  rj_mangueira: {
    academyName: 'Projeto Pavilhão Verde e Rosa — Mangueira',
    coordinatorName: 'Dona Neuma & Baluartes do Morro',
    initialLevel: 5,
    initialReputation: 94,
  },
  rj_portela: {
    academyName: 'Academia do Pavilhão Águia Altaneira — Portela',
    coordinatorName: 'Vilma Nascimento (Linhagem Porta-Bandeira)',
    initialLevel: 5,
    initialReputation: 95,
  },
  rj_beija_flor: {
    academyName: 'Centro de Formação de Casais da Baixada — Beija-Flor',
    coordinatorName: 'Selminha Sorriso & Claudinho (Mentoria)',
    initialLevel: 5,
    initialReputation: 96,
  },
  rj_salgueiro: {
    academyName: 'Oficina de Bailado da Academia do Samba — Salgueiro',
    coordinatorName: 'Coordenação Cultural do Morro do Salgueiro',
    initialLevel: 4,
    initialReputation: 90,
  },
  rj_viradouro: {
    academyName: 'Núcleo de Excelência do Pavilhão — Viradouro',
    coordinatorName: 'Julinho & Rute (Oficina de Niterói)',
    initialLevel: 5,
    initialReputation: 93,
  },
  rj_imperatriz: {
    academyName: 'Escola Comunitária do Pavilhão de Ramos — Imperatriz',
    coordinatorName: 'Chiquinho & Maria Helena (Legado Ramos)',
    initialLevel: 4,
    initialReputation: 91,
  },
  rj_vila_isabel: {
    academyName: 'Academia do Pavilhão de Noel — Vila Isabel',
    coordinatorName: 'Mestres do Boulevard 28 de Setembro',
    initialLevel: 4,
    initialReputation: 88,
  },
  rj_grande_rio: {
    academyName: 'Projeto Dança & Pavilhão de Caxias — Grande Rio',
    coordinatorName: 'Núcleo Cultural de Duque de Caxias',
    initialLevel: 4,
    initialReputation: 87,
  },
  rj_mocidade: {
    academyName: 'Academia Estrela Guia de Padre Miguel — Mocidade',
    coordinatorName: 'Lucinha Nobre & Escola da Vila Vintém',
    initialLevel: 4,
    initialReputation: 88,
  },
  rj_unidos_tijuca: {
    academyName: 'Oficina do Pavilhão do Borel — Unidos da Tijuca',
    coordinatorName: 'Baluartes do Morro do Borel',
    initialLevel: 4,
    initialReputation: 86,
  },
  rj_tuiuti: {
    academyName: 'Escola de Pavilhão de São Cristóvão — Tuiuti',
    coordinatorName: 'Coordenação Cultural do Morro do Tuiuti',
    initialLevel: 3,
    initialReputation: 80,
  },
  rj_imperio_serrano: {
    academyName: 'Casa do Pavilhão da Serrinha — Império Serrano',
    coordinatorName: 'Guardiões da Coroa Imperial',
    initialLevel: 4,
    initialReputation: 89,
  },
  rj_estacio: {
    academyName: 'Berço do Pavilhão do São Carlos — Estácio de Sá',
    coordinatorName: 'Escola do Berço do Samba',
    initialLevel: 3,
    initialReputation: 83,
  },
  sp_mocidade_alegre: {
    academyName: 'Academia Morada do Samba — Mocidade Alegre',
    coordinatorName: 'Núcleo de Pavilhão do Limão',
    initialLevel: 5,
    initialReputation: 94,
  },
  sp_vai_vai: {
    academyName: 'Escola do Pavilhão do Bixiga — Vai-Vai',
    coordinatorName: 'Velha Guarda & Guardiões da Bela Vista',
    initialLevel: 4,
    initialReputation: 92,
  },
  sp_gavioes: {
    academyName: 'Núcleo Cultural de Casais da Fiel — Gaviões',
    coordinatorName: 'Departamento Cultural do Bom Retiro',
    initialLevel: 4,
    initialReputation: 88,
  },
  sp_rosas_ouro: {
    academyName: 'Academia Roseira do Pavilhão — Rosas de Ouro',
    coordinatorName: 'Projeto Social da Brasilândia',
    initialLevel: 4,
    initialReputation: 89,
  },
  sp_dragoes_real: {
    academyName: 'Centro de Dança e Pavilhão — Dragões da Real',
    coordinatorName: 'Escola de Casais da Vila Anastácio',
    initialLevel: 4,
    initialReputation: 87,
  },
  sp_tatuape: {
    academyName: 'Projeto Pavilhão da Zona Leste — Acadêmicos do Tatuapé',
    coordinatorName: 'Núcleo Comunitário do Tatuapé',
    initialLevel: 4,
    initialReputation: 88,
  },
  sp_mancha_verde: {
    academyName: 'Oficina de Casais da Barra Funda — Mancha Verde',
    coordinatorName: 'Coordenação de Pavilhão Alviverde',
    initialLevel: 4,
    initialReputation: 86,
  },
  sp_imp_casa_verde: {
    academyName: 'Academia Tigre Guerreiro — Império de Casa Verde',
    coordinatorName: 'Projeto Jovem da Casa Verde',
    initialLevel: 4,
    initialReputation: 87,
  },
  sp_camisa_verde: {
    academyName: 'Escola Tradicional do Trevo — Camisa Verde e Branco',
    coordinatorName: 'Mestres do Pavilhão da Barra Funda',
    initialLevel: 4,
    initialReputation: 88,
  },
  sp_nenes: {
    academyName: 'Academia Águia da Zona Leste — Nenê de Vila Matilde',
    coordinatorName: 'Guardiões da Vila Matilde',
    initialLevel: 3,
    initialReputation: 84,
  },
};

const MS_FIRST_NAMES = [
  'Cauã', 'Luan', 'Matheus', 'Gabriel', 'Lucas', 'Vinícius', 'Yuri', 'Breno',
  'Kaio', 'Igor', 'Thiago', 'Rafael', 'Danilo', 'Murilo', 'Ruan', 'Diego',
  'João Pedro', 'Arthur', 'Felipe', 'Gustavo', 'Eduardo', 'Henrique', 'Caio', 'André',
  'Nathan', 'Bruno', 'Leonardo', 'Rodrigo', 'Ítalo', 'Samuel', 'Davi', 'Enzo',
  'Erick', 'Marcelo', 'Vitor', 'Pedro', 'Wallace', 'Douglas', 'Wesley', 'Renan',
  'Jeferson', 'Anderson', 'Fabrício', 'Leandro', 'Talles', 'Nicolas', 'Raul', 'Otávio',
];

const PB_FIRST_NAMES = [
  'Dandara', 'Yasmin', 'Larissa', 'Beatriz', 'Camila', 'Júlia', 'Letícia', 'Rayssa',
  'Thais', 'Amanda', 'Isabela', 'Bianca', 'Mariana', 'Gabriela', 'Rafaela', 'Lívia',
  'Vitória', 'Fernanda', 'Carolina', 'Luana', 'Natália', 'Aline', 'Milena', 'Brenda',
  'Tainá', 'Mayara', 'Nayara', 'Giovanna', 'Sabrina', 'Débora', 'Priscila', 'Vanessa',
  'Kamilly', 'Lorrane', 'Emanuelle', 'Ana Clara', 'Ana Luiza', 'Maria Eduarda', 'Sofia', 'Helena',
  'Iara', 'Indira', 'Luiza', 'Clara', 'Cintia', 'Monique', 'Tamires', 'Jéssica',
];

const SURNAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha',
  'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Barros', 'Freitas', 'Barbosa', 'Pinto',
  'Moreira', 'Cardoso', 'Teixeira', 'Correia', 'Dias', 'Castro', 'Campos', 'Ferreira',
  'Nogueira', 'Batista', 'Moura', 'Machado', 'Duarte', 'Borges', 'Ramos', 'Lopes',
  'Farias', 'Siqueira', 'Tavares', 'Bezerra', 'Cavalcanti', 'Santana', 'Azevedo', 'Viana',
];

const COORDINATOR_FIRST = [
  'Mestre', 'Dona', 'Professora', 'Professor', 'Baluarte', 'Coord.',
];

const COORDINATOR_NAMES = [
  'Celso do Pavilhão', 'Marlene de Oxum', 'Valdir do Cortejo', 'Sônia Elegância',
  'Jorge da Quadra', 'Rita do Bailado', 'Edson da Bandeira', 'Lúcia do Giro',
  'Nélson da Comunidade', 'Tereza do Samba', 'Cláudio do Salão', 'Eliane do Pavilhão',
  'Sérgio da Cadência', 'Vera do Estandarte', 'Antônio da Harmonia', 'Márcia do Cortejo',
];

const COUPLE_TRAITS = [
  'Giro de Veludo',
  'Raiz da Quadra',
  'Cortejo Magnético',
  'Prodígio do Pavilhão',
  'Resistência de Ferro',
  'Olhar de Cabine',
  'Sincronia Milimétrica',
  'Bailado Clássico',
  'Garra Comunitária',
  'Expressão Teatral',
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function collectUsedCoupleNames(state: GameState, extraNames?: Set<string>): Set<string> {
  const used = new Set<string>(extraNames ?? []);
  for (const pro of Object.values(state.professionals)) {
    used.add(pro.name.toLowerCase());
  }
  for (const ac of Object.values(state.mspbAcademies ?? {})) {
    for (const app of ac.apprentices) {
      used.add(app.displayName.toLowerCase());
    }
  }
  return used;
}

function computeApprenticeOverall(a: {
  sincronia: number;
  bailado: number;
  cortejo: number;
  resistencia: number;
}): number {
  return clamp(
    a.sincronia * 0.32 + a.bailado * 0.30 + a.cortejo * 0.22 + a.resistencia * 0.16,
    50,
    97
  );
}

function generateApprenticeCouple(
  school: School,
  rank: MspbApprenticeRank,
  academyLevel: number,
  divisionTier: number,
  year: number,
  seedKey: string,
  usedNames: Set<string>
): MspbApprenticeCouple {
  const rand = seededRand(hashSeed(seedKey));

  let msName = '';
  let pbName = '';
  let displayName = '';
  for (let attempt = 0; attempt < 40; attempt++) {
    const msFirst = MS_FIRST_NAMES[Math.floor(rand() * MS_FIRST_NAMES.length)];
    const msLast = SURNAMES[Math.floor(rand() * SURNAMES.length)];
    const pbFirst = PB_FIRST_NAMES[Math.floor(rand() * PB_FIRST_NAMES.length)];
    const pbLast = SURNAMES[Math.floor(rand() * SURNAMES.length)];
    msName = `${msFirst} ${msLast}`;
    pbName = `${pbFirst} ${pbLast}`;
    displayName = `${msName} & ${pbName}`;
    if (!usedNames.has(displayName.toLowerCase())) {
      usedNames.add(displayName.toLowerCase());
      break;
    }
  }

  const tierPenalty = Math.max(0, (divisionTier - 1) * 3.1);
  const levelBonus = (academyLevel - 1) * 2.8;
  const communityBonus = Math.max(0, (school.community - 68) * 0.16);
  const rankBase =
    rank === 'segundo_casal' ? 70 : rank === 'terceiro_casal' ? 63 : 56;
  const age =
    rank === 'segundo_casal'
      ? 20 + Math.floor(rand() * 3) // 20..22
      : rank === 'terceiro_casal'
        ? 18 + Math.floor(rand() * 2) // 18..19
        : 16 + Math.floor(rand() * 2); // 16..17

  const baseSkill = clamp(
    rankBase + levelBonus + communityBonus - tierPenalty + (rand() * 8 - 3),
    52,
    89
  );
  const sincronia = clamp(baseSkill + (rand() * 8 - 4), 50, 93);
  const bailado = clamp(baseSkill + (rand() * 8 - 4), 50, 93);
  const cortejo = clamp(baseSkill + (rand() * 8 - 4), 50, 93);
  const resistencia = clamp(baseSkill + 2 + (rand() * 8 - 4), 52, 95);
  const overall = computeApprenticeOverall({ sincronia, bailado, cortejo, resistencia });

  // Prodígios podem surgir até em escolas de bairro (surpresa realista do samba!)
  const prodigyRoll = rand();
  const prodigyBoost = prodigyRoll > 0.91 ? 11 : prodigyRoll > 0.76 ? 5 : 0;
  const potential = clamp(
    Math.max(
      overall + 7,
      74 + academyLevel * 3.2 - tierPenalty * 0.45 + communityBonus * 0.4 + prodigyBoost + rand() * 7
    ),
    70,
    98
  );

  const readiness =
    rank === 'segundo_casal'
      ? clamp(64 + (overall - 66) * 1.4 + rand() * 14, 48, 96)
      : rank === 'terceiro_casal'
        ? clamp(36 + (overall - 60) * 1.1 + rand() * 12, 24, 72)
        : clamp(16 + (overall - 54) * 0.9 + rand() * 10, 10, 44);

  const communityBond = clamp(72 + (school.community - 70) * 0.45 + rand() * 18, 62, 99);
  const trait = COUPLE_TRAITS[Math.floor(rand() * COUPLE_TRAITS.length)];
  const neighborhood = school.neighborhood || (school.city === 'RJ' ? 'Subúrbio Carioca' : 'Bairro Paulista');
  const originNote =
    prodigyBoost >= 10
      ? `Joia rara revelada nas oficinas comunitárias de ${neighborhood}; chama atenção de olheiros de toda a cidade.`
      : rank === 'casal_mirim'
        ? `Crias da escola mirim da quadra de ${neighborhood}, aprendendo a defender o pavilhão desde cedo.`
        : `Formados nos ensaios de comunidade de ${neighborhood}, lapidados no chão da quadra da ${school.shortName}.`;

  const id = `app_${school.id}_${year}_${rank}_${hashSeed(`${seedKey}_${displayName}`).toString(36).slice(0, 6)}`;

  return {
    id,
    schoolId: school.id,
    city: school.city,
    mestreSalaName: msName,
    portaBandeiraName: pbName,
    displayName,
    age,
    rank,
    overall,
    potential,
    readiness,
    sincronia,
    bailado,
    cortejo,
    resistencia,
    communityBond,
    trait,
    originNote,
    joinedYear: year,
    seasonsInAcademy: rank === 'segundo_casal' ? 3 : rank === 'terceiro_casal' ? 2 : 1,
    developmentLog: [
      `${year}: Integrados como ${MSPB_RANK_LABELS[rank]} da academia (${overall} OVR · Potencial ${potential}).`,
    ],
  };
}

export function getAcademyAnnualUpkeep(level: number, divisionTier: number): number {
  const tierFactor = divisionTier === 1 ? 1.0 : divisionTier === 2 ? 0.55 : divisionTier === 3 ? 0.3 : 0.16;
  const baseByLevel = [0, 35_000, 70_000, 130_000, 220_000, 350_000][clamp(level, 1, 5)];
  return Math.round((baseByLevel * tierFactor) / 1000) * 1000;
}

export function getMspbAcademyUpgradeCost(academy: MspbAcademyState, divisionTier: number): number {
  if (academy.level >= 5) return 0;
  const tierFactor =
    divisionTier === 1
      ? 1.0
      : divisionTier === 2
        ? 0.52
        : divisionTier === 3
          ? 0.28
          : divisionTier === 4
            ? 0.16
            : 0.1;
  const baseNext = [0, 180_000, 340_000, 580_000, 920_000][clamp(academy.level, 1, 4)];
  return Math.round((baseNext * tierFactor) / 5000) * 5000;
}

export function getMspbIntensiveCampCost(academy: MspbAcademyState, divisionTier: number): number {
  const tierFactor =
    divisionTier === 1
      ? 1.0
      : divisionTier === 2
        ? 0.5
        : divisionTier === 3
          ? 0.28
          : 0.14;
  const base = 75_000 + academy.level * 25_000;
  return Math.round((base * tierFactor) / 5000) * 5000;
}

export function getPoachApprenticeFee(
  apprentice: MspbApprenticeCouple,
  fromAcademy: MspbAcademyState,
  fromTier: number
): number {
  const qualityFactor = Math.max(1, (apprentice.overall - 55) * 12_000 + (apprentice.potential - 70) * 18_000);
  const repMult = 0.75 + fromAcademy.reputation / 140;
  const tierMult = fromTier === 1 ? 1.25 : fromTier === 2 ? 0.9 : fromTier === 3 ? 0.65 : 0.45;
  return Math.max(25_000, Math.round((qualityFactor * repMult * tierMult) / 5000) * 5000);
}

function buildInitialAcademyForSchool(
  school: School,
  divisionTier: number,
  year: number,
  usedNames: Set<string>
): MspbAcademyState {
  const curated = CURATED_ACADEMY_IDENTITY[school.id];
  const rand = seededRand(hashSeed(`academy_init_${school.id}`));
  const methodologies: MspbAcademyMethodology[] = [
    'tradicao_cortejo',
    'vigor_atletico',
    'teatro_expressao',
    'escola_integral',
  ];

  const level = curated
    ? curated.initialLevel
    : clamp(
        divisionTier === 1
          ? school.prestige >= 85
            ? 4
            : 3
          : divisionTier === 2
            ? school.community >= 80
              ? 3
              : 2
            : divisionTier === 3
              ? 2
              : 1 + (school.community >= 82 ? 1 : 0),
        1,
        5
      );

  const reputation = curated
    ? curated.initialReputation
    : clamp(
        42 + level * 9 + (school.community - 65) * 0.45 + (school.historicalTitles > 0 ? 6 : 0),
        38,
        94
      );

  const academyName = curated
    ? curated.academyName
    : `Academia Comunitária do Pavilhão — ${school.shortName}`;

  const coordinatorName = curated
    ? curated.coordinatorName
    : `${COORDINATOR_FIRST[Math.floor(rand() * COORDINATOR_FIRST.length)]} ${
        COORDINATOR_NAMES[Math.floor(rand() * COORDINATOR_NAMES.length)]
      }`;

  const methodology =
    school.historicalTitles >= 3
      ? 'tradicao_cortejo'
      : methodologies[Math.floor(rand() * methodologies.length)];

  const apprentices: MspbApprenticeCouple[] = [
    generateApprenticeCouple(school, 'segundo_casal', level, divisionTier, year, `${school.id}_init_2`, usedNames),
    generateApprenticeCouple(school, 'terceiro_casal', level, divisionTier, year, `${school.id}_init_3`, usedNames),
    generateApprenticeCouple(school, 'casal_mirim', level, divisionTier, year, `${school.id}_init_m`, usedNames),
  ];

  const initialRevealed = Math.max(
    1,
    Math.round(level * 2 + (school.historicalTitles > 0 ? Math.min(12, school.historicalTitles) : 0))
  );

  return {
    schoolId: school.id,
    academyName,
    level,
    reputation,
    methodology,
    coordinatorName,
    annualUpkeep: getAcademyAnnualUpkeep(level, divisionTier),
    apprentices,
    graduates: [],
    talentsRevealedCount: initialRevealed,
    lastSeasonSummary: `Núcleo ativo em ${school.neighborhood || school.city} com 3 casais da comunidade em lapidação.`,
  };
}

/**
 * Garante de forma idempotente que TODAS as escolas (jogador, IA e escolas recém-criadas)
 * possuam sua Academia Comunitária de Casais MS/PB inicializada sem quebrar saves antigos.
 */
export function ensureMspbAcademiesState(state: GameState): GameState {
  const existing = state.mspbAcademies ?? {};
  let changed = !state.mspbAcademies;
  const nextAcademies: Record<string, MspbAcademyState> = { ...existing };
  const usedNames = collectUsedCoupleNames(state);

  for (const school of Object.values(state.schools)) {
    const tier = state.divisions[school.divisionId]?.tier ?? 3;
    const current = nextAcademies[school.id];
    if (!current || !Array.isArray(current.apprentices)) {
      nextAcademies[school.id] = buildInitialAcademyForSchool(school, tier, state.year, usedNames);
      changed = true;
    } else if (current.apprentices.length === 0) {
      // Auto-reparo caso um save antigo esteja vazio
      const repaired = { ...current };
      repaired.apprentices = [
        generateApprenticeCouple(school, 'segundo_casal', repaired.level, tier, state.year, `${school.id}_rep_2_${state.year}`, usedNames),
        generateApprenticeCouple(school, 'terceiro_casal', repaired.level, tier, state.year, `${school.id}_rep_3_${state.year}`, usedNames),
        generateApprenticeCouple(school, 'casal_mirim', repaired.level, tier, state.year, `${school.id}_rep_m_${state.year}`, usedNames),
      ];
      nextAcademies[school.id] = repaired;
      changed = true;
    }
  }

  if (!changed) return state;
  return {
    ...state,
    mspbAcademies: nextAcademies,
  };
}

function buildProfessionalFromApprentice(
  apprentice: MspbApprenticeCouple,
  originSchool: School,
  targetSchool: School | null,
  targetTier: number,
  year: number,
  homegrownDiscount: boolean
): Professional {
  const baseSalary = estimateMspbSalary(targetTier, apprentice.overall);
  const salary = homegrownDiscount
    ? Math.max(12_000, Math.round((baseSalary * 0.72) / 5000) * 5000)
    : baseSalary;
  const proId = `pro_mspb_acad_${originSchool.id}_${year}_${hashSeed(apprentice.id).toString(36).slice(0, 6)}`;

  const academyOriginNote = `Revelado na Academia Comunitária de ${originSchool.name} (${year})`;

  return {
    id: proId,
    name: apprentice.displayName,
    role: 'casal_mspb',
    cityOrigin: targetSchool?.city ?? apprentice.city,
    age: apprentice.age,
    overall: apprentice.overall,
    reputation: clamp(Math.round(apprentice.overall * 0.85 + 6), 54, 92),
    salary,
    contractYears: targetSchool ? 2 : 0,
    schoolId: targetSchool ? targetSchool.id : null,
    affinitySchoolIds: [originSchool.id],
    marketVisibility: clamp(apprentice.overall - 4, 48, 92),
    visibilityTrend: 'em_alta',
    originAcademySchoolId: originSchool.id,
    academyOriginNote,
    bio: `${academyOriginNote}. ${apprentice.originNote} Destaque técnico: ${apprentice.trait} (Sincronia ${apprentice.sincronia}, Bailado ${apprentice.bailado}, Cortejo ${apprentice.cortejo}).`,
    attributes: {
      sincronia: apprentice.sincronia,
      bailado: apprentice.bailado,
      cortejo: apprentice.cortejo,
      resistencia: apprentice.resistencia,
    },
  };
}

function reorderAndRefillAcademy(
  academy: MspbAcademyState,
  school: School,
  divisionTier: number,
  year: number,
  usedNames: Set<string>
): MspbAcademyState {
  const remaining = [...academy.apprentices].sort((a, b) => b.overall + b.readiness * 0.4 - (a.overall + a.readiness * 0.4));
  const ranksOrder: MspbApprenticeRank[] = ['segundo_casal', 'terceiro_casal', 'casal_mirim'];
  const updated: MspbApprenticeCouple[] = [];

  for (let i = 0; i < Math.min(3, remaining.length); i++) {
    updated.push({
      ...remaining[i],
      rank: ranksOrder[i],
    });
  }

  while (updated.length < 3) {
    const missingRank = ranksOrder[updated.length];
    updated.push(
      generateApprenticeCouple(
        school,
        missingRank,
        academy.level,
        divisionTier,
        year,
        `${school.id}_refill_${year}_${updated.length}_${Math.random().toString(36).slice(2, 6)}`,
        usedNames
      )
    );
  }

  return {
    ...academy,
    apprentices: updated,
  };
}

export function upgradeSchoolMspbAcademy(
  state: GameState,
  schoolId: string
): { state: GameState; ok: boolean; message: string } {
  const ensured = ensureMspbAcademiesState(state);
  const school = ensured.schools[schoolId];
  const academy = ensured.mspbAcademies?.[schoolId];
  if (!school || !academy) {
    return { state: ensured, ok: false, message: 'Academia comunitária não encontrada.' };
  }
  if (academy.level >= 5) {
    return { state: ensured, ok: false, message: 'A Academia MS/PB já atingiu o nível máximo (Nível 5).' };
  }
  const tier = ensured.divisions[school.divisionId]?.tier ?? 3;
  const cost = getMspbAcademyUpgradeCost(academy, tier);
  if (school.budget < cost) {
    return {
      state: ensured,
      ok: false,
      message: `Caixa insuficiente para ampliar a academia (custo: R$ ${cost.toLocaleString('pt-BR')}).`,
    };
  }

  const nextLevel = academy.level + 1;
  const updatedAcademy: MspbAcademyState = {
    ...academy,
    level: nextLevel,
    reputation: clamp(academy.reputation + 5, 35, 99),
    annualUpkeep: getAcademyAnnualUpkeep(nextLevel, tier),
    lastSeasonSummary: `Estrutura da academia ampliada para o Nível ${nextLevel} em ${ensured.year}, atraindo novos talentos da comunidade.`,
  };

  let nextState: GameState = {
    ...ensured,
    schools: {
      ...ensured.schools,
      [schoolId]: {
        ...school,
        budget: school.budget - cost,
        community: clamp(school.community + 2, 40, 100),
      },
    },
    mspbAcademies: {
      ...ensured.mspbAcademies,
      [schoolId]: updatedAcademy,
    },
  };

  nextState = appendAcademyNews(nextState, {
    id: `news_acad_upg_${schoolId}_${ensured.year}_${Date.now()}`,
    year: ensured.year,
    city: school.city,
    type: 'regulation',
    headline: `${school.shortName} amplia sua Academia de Casais MS/PB para o Nível ${nextLevel}`,
    detail: `Com investimento comunitário, a ${updatedAcademy.academyName} reforça a formação de novos mestres-salas e porta-bandeiras da casa.`,
  });

  return {
    state: nextState,
    ok: true,
    message: `Academia ampliada para o Nível ${nextLevel}! Comunidade fortalecida (+2).`,
  };
}

export function setSchoolMspbMethodology(
  state: GameState,
  schoolId: string,
  methodology: MspbAcademyMethodology
): { state: GameState; ok: boolean; message: string } {
  const ensured = ensureMspbAcademiesState(state);
  const academy = ensured.mspbAcademies?.[schoolId];
  if (!academy) return { state: ensured, ok: false, message: 'Academia não encontrada.' };

  return {
    state: {
      ...ensured,
      mspbAcademies: {
        ...ensured.mspbAcademies,
        [schoolId]: {
          ...academy,
          methodology,
        },
      },
    },
    ok: true,
    message: `Metodologia alterada para ${MSPB_METHODOLOGY_META[methodology].label}.`,
  };
}

export function runSchoolMspbIntensiveCamp(
  state: GameState,
  schoolId: string
): { state: GameState; ok: boolean; message: string } {
  const ensured = ensureMspbAcademiesState(state);
  const school = ensured.schools[schoolId];
  const academy = ensured.mspbAcademies?.[schoolId];
  if (!school || !academy) return { state: ensured, ok: false, message: 'Academia não encontrada.' };
  if (academy.intensiveCampDoneYear === ensured.year) {
    return {
      state: ensured,
      ok: false,
      message: `O ciclo intensivo comunitário já foi realizado em ${ensured.year}.`,
    };
  }
  const tier = ensured.divisions[school.divisionId]?.tier ?? 3;
  const cost = getMspbIntensiveCampCost(academy, tier);
  if (school.budget < cost) {
    return {
      state: ensured,
      ok: false,
      message: `Caixa insuficiente para o ciclo intensivo (R$ ${cost.toLocaleString('pt-BR')}).`,
    };
  }

  const boostByMethod = {
    tradicao_cortejo: { sinc: 3, bail: 2, cort: 2, res: 1 },
    vigor_atletico: { sinc: 1, bail: 2, cort: 1, res: 4 },
    teatro_expressao: { sinc: 2, bail: 2, cort: 3, res: 1 },
    escola_integral: { sinc: 2, bail: 2, cort: 2, res: 2 },
  }[academy.methodology];

  const boostedApprentices = academy.apprentices.map((app) => {
    const cap = app.potential;
    const sincronia = clamp(Math.min(cap + 2, app.sincronia + boostByMethod.sinc), 50, 98);
    const bailado = clamp(Math.min(cap + 2, app.bailado + boostByMethod.bail), 50, 98);
    const cortejo = clamp(Math.min(cap + 2, app.cortejo + boostByMethod.cort), 50, 98);
    const resistencia = clamp(Math.min(cap + 2, app.resistencia + boostByMethod.res), 50, 98);
    const nextOverall = Math.min(cap, computeApprenticeOverall({ sincronia, bailado, cortejo, resistencia }));
    const nextPotential =
      academy.methodology === 'escola_integral' && app.potential < 97
        ? clamp(app.potential + 1, 70, 98)
        : app.potential;
    const nextReadiness = clamp(app.readiness + 9 + academy.level, 10, 100);
    return {
      ...app,
      sincronia,
      bailado,
      cortejo,
      resistencia,
      overall: nextOverall,
      potential: nextPotential,
      readiness: nextReadiness,
      communityBond: clamp(app.communityBond + 3, 50, 100),
      developmentLog: [
        `${ensured.year}: Ciclo intensivo (${MSPB_METHODOLOGY_META[academy.methodology].shortLabel}) — evoluiu para ${nextOverall} OVR (Prontidão ${nextReadiness}%).`,
        ...app.developmentLog,
      ].slice(0, 6),
    };
  });

  const updatedAcademy: MspbAcademyState = {
    ...academy,
    intensiveCampDoneYear: ensured.year,
    reputation: clamp(academy.reputation + 2, 35, 99),
    apprentices: boostedApprentices,
    lastSeasonSummary: `Ciclo intensivo concluído em ${ensured.year}: todos os casais da base ganharam ritmo, técnica e prontidão.`,
  };

  return {
    state: {
      ...ensured,
      schools: {
        ...ensured.schools,
        [schoolId]: {
          ...school,
          budget: school.budget - cost,
        },
      },
      mspbAcademies: {
        ...ensured.mspbAcademies,
        [schoolId]: updatedAcademy,
      },
    },
    ok: true,
    message: `Ciclo intensivo realizado! Os 3 casais da comunidade evoluíram tecnicamente.`,
  };
}

/**
 * Promove um casal da academia (normalmente o 2º Casal da Casa) para 1º Casal Oficial da escola.
 */
export function promoteMspbApprenticeToFirstCouple(
  state: GameState,
  schoolId: string,
  apprenticeId: string,
  options?: { isAi?: boolean }
): { state: GameState; ok: boolean; message: string; newProfessionalId?: string } {
  const ensured = ensureMspbAcademiesState(state);
  const school = ensured.schools[schoolId];
  const academy = ensured.mspbAcademies?.[schoolId];
  if (!school || !academy) return { state: ensured, ok: false, message: 'Academia não encontrada.' };

  const app = academy.apprentices.find((a) => a.id === apprenticeId);
  if (!app) return { state: ensured, ok: false, message: 'Casal em formação não encontrado.' };

  const tier = ensured.divisions[school.divisionId]?.tier ?? 3;
  const professionals: Record<string, Professional> = { ...ensured.professionals };

  // Libera o 1º Casal anterior (se houver)
  const previousFirst = Object.values(professionals).find(
    (p) => p.schoolId === schoolId && p.role === 'casal_mspb'
  );
  if (previousFirst) {
    professionals[previousFirst.id] = {
      ...previousFirst,
      schoolId: null,
      contractYears: 0,
      lastDecisionSummary: `Deixou o 1º pavilhão com a promoção da prata da casa ${app.displayName}`,
    };
  }

  const promotedPro = buildProfessionalFromApprentice(app, school, school, tier, ensured.year, true);
  professionals[promotedPro.id] = promotedPro;

  const graduateEntry: MspbAcademyGraduate = {
    id: `grad_${promotedPro.id}`,
    professionalId: promotedPro.id,
    displayName: app.displayName,
    originSchoolId: school.id,
    originSchoolName: school.shortName,
    graduatedYear: ensured.year,
    graduationOverall: app.overall,
    destination: 'promoted_first_couple',
    destinationSchoolId: school.id,
    destinationSchoolName: school.shortName,
  };

  const usedNames = collectUsedCoupleNames({ ...ensured, professionals });
  const academyWithoutPromoted: MspbAcademyState = {
    ...academy,
    apprentices: academy.apprentices.filter((a) => a.id !== apprenticeId),
    graduates: [graduateEntry, ...academy.graduates].slice(0, 24),
    talentsRevealedCount: academy.talentsRevealedCount + 1,
    reputation: clamp(academy.reputation + 3, 35, 99),
    lastSeasonSummary: `${app.displayName} (OVR ${app.overall}) assumiu o 1º Pavilhão oficial da ${school.shortName}!`,
  };
  const refilledAcademy = reorderAndRefillAcademy(
    academyWithoutPromoted,
    school,
    tier,
    ensured.year,
    usedNames
  );

  let nextState: GameState = {
    ...ensured,
    professionals,
    schools: {
      ...ensured.schools,
      [schoolId]: {
        ...school,
        community: clamp(school.community + 3, 40, 100),
      },
    },
    mspbAcademies: {
      ...ensured.mspbAcademies,
      [schoolId]: refilledAcademy,
    },
  };

  const ev: SchoolChangeEvent = {
    id: `chg_acad_prom_${schoolId}_${ensured.year}_${promotedPro.id.slice(-5)}`,
    year: ensured.year,
    city: school.city,
    divisionId: school.divisionId,
    schoolId,
    schoolName: school.name,
    type: 'staff',
    role: 'casal_mspb',
    previousName: previousFirst?.name,
    newName: promotedPro.name,
    reason: 'signing',
    summary: `Prata da casa! ${promotedPro.name} (${promotedPro.overall} OVR) promovido da Academia Comunitária para defender o 1º Pavilhão da ${school.shortName}.`,
  };
  nextState = appendAcademyChange(nextState, ev);

  if (!options?.isAi || tier <= 2 || app.overall >= 82) {
    nextState = appendAcademyNews(nextState, {
      id: `news_acad_prom_${schoolId}_${ensured.year}_${promotedPro.id.slice(-5)}`,
      year: ensured.year,
      city: school.city,
      type: 'signing',
      headline: `Cria da casa! ${school.shortName} promove ${promotedPro.name} ao 1º Pavilhão`,
      detail: `Formados na ${academy.academyName}, ${promotedPro.name} (${promotedPro.overall} OVR) assumem o posto de 1º Casal de Mestre-Sala e Porta-Bandeira, celebrados pela comunidade.`,
    });
  }

  return {
    state: nextState,
    ok: true,
    message: `${promotedPro.name} promovido a 1º Casal Oficial! A comunidade vibra (+3).`,
    newProfessionalId: promotedPro.id,
  };
}

/**
 * Libera um casal da academia para o mercado oficial como agente livre (gerando prestígio formador).
 */
export function releaseMspbApprenticeToMarket(
  state: GameState,
  schoolId: string,
  apprenticeId: string
): { state: GameState; ok: boolean; message: string } {
  const ensured = ensureMspbAcademiesState(state);
  const school = ensured.schools[schoolId];
  const academy = ensured.mspbAcademies?.[schoolId];
  if (!school || !academy) return { state: ensured, ok: false, message: 'Academia não encontrada.' };
  const app = academy.apprentices.find((a) => a.id === apprenticeId);
  if (!app) return { state: ensured, ok: false, message: 'Casal não encontrado.' };

  const tier = ensured.divisions[school.divisionId]?.tier ?? 3;
  const freePro = buildProfessionalFromApprentice(app, school, null, tier, ensured.year, false);
  const professionals = { ...ensured.professionals, [freePro.id]: freePro };

  const grad: MspbAcademyGraduate = {
    id: `grad_fa_${freePro.id}`,
    professionalId: freePro.id,
    displayName: app.displayName,
    originSchoolId: school.id,
    originSchoolName: school.shortName,
    graduatedYear: ensured.year,
    graduationOverall: app.overall,
    destination: 'graduated_free_agent',
  };

  const usedNames = collectUsedCoupleNames({ ...ensured, professionals });
  const refilled = reorderAndRefillAcademy(
    {
      ...academy,
      apprentices: academy.apprentices.filter((a) => a.id !== apprenticeId),
      graduates: [grad, ...academy.graduates].slice(0, 24),
      talentsRevealedCount: academy.talentsRevealedCount + 1,
      reputation: clamp(academy.reputation + 1, 35, 99),
    },
    school,
    tier,
    ensured.year,
    usedNames
  );

  return {
    state: {
      ...ensured,
      professionals,
      mspbAcademies: {
        ...ensured.mspbAcademies,
        [schoolId]: refilled,
      },
    },
    ok: true,
    message: `${app.displayName} formado e liberado para o mercado oficial de segmentos.`,
  };
}

/**
 * Contrata (alicia/recruta) um 2º Casal destaque da academia comunitária de outra escola,
 * pagando taxa de formação/vitrine para a escola reveladora!
 */
export function poachRivalMspbApprentice(
  state: GameState,
  buyerSchoolId: string,
  fromSchoolId: string,
  apprenticeId: string,
  options?: { isAi?: boolean }
): { state: GameState; ok: boolean; message: string } {
  const ensured = ensureMspbAcademiesState(state);
  const buyer = ensured.schools[buyerSchoolId];
  const origin = ensured.schools[fromSchoolId];
  const originAcademy = ensured.mspbAcademies?.[fromSchoolId];
  if (!buyer || !origin || !originAcademy || buyerSchoolId === fromSchoolId) {
    return { state: ensured, ok: false, message: 'Transferência de academia inválida.' };
  }

  const app = originAcademy.apprentices.find((a) => a.id === apprenticeId);
  if (!app) return { state: ensured, ok: false, message: 'Casal não encontrado na academia de origem.' };
  if (app.rank === 'casal_mirim') {
    return {
      state: ensured,
      ok: false,
      message: 'Casais Mirins não podem ser contratados por rivais até evoluírem ao 3º ou 2º Casal.',
    };
  }

  const fromTier = ensured.divisions[origin.divisionId]?.tier ?? 3;
  const buyerTier = ensured.divisions[buyer.divisionId]?.tier ?? 3;
  const fee = getPoachApprenticeFee(app, originAcademy, fromTier);
  if (buyer.budget < fee) {
    return {
      state: ensured,
      ok: false,
      message: `Caixa insuficiente para pagar a taxa de formação de R$ ${fee.toLocaleString('pt-BR')}.`,
    };
  }

  const professionals = { ...ensured.professionals };
  const prevFirst = Object.values(professionals).find(
    (p) => p.schoolId === buyerSchoolId && p.role === 'casal_mspb'
  );
  if (prevFirst) {
    professionals[prevFirst.id] = {
      ...prevFirst,
      schoolId: null,
      contractYears: 0,
      lastDecisionSummary: `Substituído pela joia ${app.displayName}, revelada na ${origin.shortName}`,
    };
  }

  const newPro = buildProfessionalFromApprentice(app, origin, buyer, buyerTier, ensured.year, false);
  professionals[newPro.id] = newPro;

  const grad: MspbAcademyGraduate = {
    id: `grad_poach_${newPro.id}`,
    professionalId: newPro.id,
    displayName: app.displayName,
    originSchoolId: origin.id,
    originSchoolName: origin.shortName,
    graduatedYear: ensured.year,
    graduationOverall: app.overall,
    destination: 'poached_by_rival',
    destinationSchoolId: buyer.id,
    destinationSchoolName: buyer.shortName,
    transferFee: fee,
  };

  const usedNames = collectUsedCoupleNames({ ...ensured, professionals });
  const refilledOrigin = reorderAndRefillAcademy(
    {
      ...originAcademy,
      apprentices: originAcademy.apprentices.filter((a) => a.id !== apprenticeId),
      graduates: [grad, ...originAcademy.graduates].slice(0, 24),
      talentsRevealedCount: originAcademy.talentsRevealedCount + 1,
      reputation: clamp(originAcademy.reputation + 4, 35, 99),
      lastSeasonSummary: `Vitrine em alta! ${app.displayName} foi contratado pela ${buyer.shortName} (taxa de formação: R$ ${fee.toLocaleString('pt-BR')}).`,
    },
    origin,
    fromTier,
    ensured.year,
    usedNames
  );

  let nextState: GameState = {
    ...ensured,
    professionals,
    schools: {
      ...ensured.schools,
      [buyerSchoolId]: {
        ...buyer,
        budget: buyer.budget - fee,
      },
      [fromSchoolId]: {
        ...origin,
        budget: origin.budget + fee,
      },
    },
    mspbAcademies: {
      ...ensured.mspbAcademies,
      [fromSchoolId]: refilledOrigin,
    },
  };

  nextState = appendAcademyChange(nextState, {
    id: `chg_poach_acad_${buyerSchoolId}_${ensured.year}_${newPro.id.slice(-5)}`,
    year: ensured.year,
    city: buyer.city,
    divisionId: buyer.divisionId,
    schoolId: buyerSchoolId,
    schoolName: buyer.name,
    type: 'staff',
    role: 'casal_mspb',
    previousName: prevFirst?.name,
    newName: newPro.name,
    reason: 'signing',
    summary: `${buyer.shortName} recrutou ${newPro.name} (${newPro.overall} OVR) da Academia da ${origin.shortName} (taxa formativa de R$ ${fee.toLocaleString('pt-BR')}).`,
  });

  if (!options?.isAi || buyerTier <= 2 || fromSchoolId === ensured.playerSchoolId) {
    const headline =
      fromSchoolId === ensured.playerSchoolId
        ? `${buyer.shortName} leva joia da sua academia: ${newPro.name}!`
        : `Olheiro certeiro! ${buyer.shortName} contrata ${newPro.name} da base da ${origin.shortName}`;
    nextState = appendAcademyNews(nextState, {
      id: `news_poach_acad_${buyerSchoolId}_${ensured.year}_${newPro.id.slice(-5)}`,
      year: ensured.year,
      city: buyer.city,
      type: 'signing',
      headline,
      detail: `A ${buyer.name} pagou R$ ${fee.toLocaleString('pt-BR')} de compensação formativa à ${origin.name} para promover ${newPro.name} (${newPro.overall} OVR) diretamente ao seu 1º Pavilhão.`,
    });
  }

  return {
    state: nextState,
    ok: true,
    message: `${newPro.name} contratado da academia da ${origin.shortName} por R$ ${fee.toLocaleString('pt-BR')}!`,
  };
}

/**
 * Dinâmica pós-apuração das escolas da IA com suas Academias Comunitárias MS/PB:
 * 1) Escolas da IA com vaga aberta em `casal_mspb` (ou com 1º Casal pressionado/envelhecido)
 *    avaliam seu próprio 2º Casal da Casa e promovem a prata da casa quando competitiva!
 * 2) Escolas ambiciosas com nota fraca em MS/PB e caixa forte podem contratar destaques
 *    de academias comunitárias de escolas menores (gerando receita formativa real!).
 */
export function processPostApuracaoAiAcademyPromotions(state: GameState): GameState {
  let next = ensureMspbAcademiesState(state);
  const playerManagedSchoolId =
    next.playerRole === 'carnavalesco' || next.presidency?.councilOppositionMode
      ? null
      : next.playerSchoolId;

  const allSchoolIds = Object.keys(next.schools);
  let aiPoachesThisCycle = 0;

  for (const schoolId of allSchoolIds) {
    if (schoolId === playerManagedSchoolId) continue;
    const school = next.schools[schoolId];
    const academy = next.mspbAcademies?.[schoolId];
    if (!school || !academy) continue;

    const tier = next.divisions[school.divisionId]?.tier ?? 3;
    const currentFirst = Object.values(next.professionals).find(
      (p) => p.schoolId === schoolId && p.role === 'casal_mspb'
    );

    const bestApp = [...academy.apprentices]
      .filter((a) => a.rank === 'segundo_casal' || a.readiness >= 76)
      .sort((a, b) => b.overall - a.overall)[0];

    // 1. Promoção interna da Prata da Casa!
    if (bestApp) {
      const slotVacant = !currentFirst;
      const currentUnderperformed =
        currentFirst &&
        (currentFirst.lastVerdict === 'critico' ||
          currentFirst.lastVerdict === 'pressionado' ||
          currentFirst.age >= 40);
      const isBetterOrClose =
        !currentFirst ||
        bestApp.overall >= currentFirst.overall - 2 ||
        (currentUnderperformed && bestApp.overall >= currentFirst.overall - 5 && bestApp.potential >= currentFirst.overall + 3);

      const minReadiness = slotVacant ? 62 : 76;
      const minOverallForTier = tier === 1 ? 78 : tier === 2 ? 73 : tier === 3 ? 67 : 61;

      if (
        bestApp.readiness >= minReadiness &&
        bestApp.overall >= minOverallForTier &&
        (slotVacant || (currentUnderperformed && isBetterOrClose))
      ) {
        const res = promoteMspbApprenticeToFirstCouple(next, schoolId, bestApp.id, { isAi: true });
        if (res.ok) {
          next = res.state;
          continue;
        }
      }
    }

    // 2. Olheiro competitivo da IA: escolas de divisões superiores com MS/PB carente garimpam joias em academias menores
    if (
      aiPoachesThisCycle < 6 &&
      tier <= 2 &&
      school.budget >= 380_000 &&
      (!currentFirst || currentFirst.lastVerdict === 'critico' || currentFirst.overall < (tier === 1 ? 81 : 74))
    ) {
      const candidates: Array<{ fromId: string; app: MspbApprenticeCouple; fee: number }> = [];
      for (const [otherId, otherAc] of Object.entries(next.mspbAcademies ?? {})) {
        if (otherId === schoolId) continue;
        // Evita arrancar sem aviso o único 2º casal da escola do jogador em 100% dos casos — só se for prodígio altíssimo e raramente
        if (otherId === playerManagedSchoolId && Math.random() > 0.18) continue;
        const otherSchool = next.schools[otherId];
        if (!otherSchool || otherSchool.city !== school.city) continue;
        const otherTier = next.divisions[otherSchool.divisionId]?.tier ?? 3;
        if (otherTier <= tier) continue; // Escolas maiores garimpam em escolas de divisão inferior

        for (const app of otherAc.apprentices) {
          if (app.rank !== 'segundo_casal') continue;
          if (app.overall < (tier === 1 ? 78 : 73) || app.potential < 85 || app.readiness < 74) continue;
          const fee = getPoachApprenticeFee(app, otherAc, otherTier);
          if (fee <= school.budget * 0.28) {
            candidates.push({ fromId: otherId, app, fee });
          }
        }
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => b.app.overall + b.app.potential - (a.app.overall + a.app.potential));
        const pick = candidates[0];
        const poachRes = poachRivalMspbApprentice(next, schoolId, pick.fromId, pick.app.id, { isAi: true });
        if (poachRes.ok) {
          next = poachRes.state;
          aiPoachesThisCycle += 1;
        }
      }
    }
  }

  return next;
}

/**
 * Virada anual completa das 141+ Academias Comunitárias de MS/PB:
 * - IA investe em upgrades, adapta metodologia e faz ciclos intensivos;
 * - Todos os casais em formação treinam (com bônus do 1º Casal mentor + nível da academia + comunidade);
 * - Jovens envelhecem, sobem de categoria (Mirim → 3º → 2º Casal), formandos de 24+ anos entram no mercado oficial
 *   como agentes livres com registro de sua escola formadora, e novos Mirins ingressam na quadra!
 */
export function rolloverMspbAcademiesForNextSeason(state: GameState, nextYear: number): GameState {
  let next = ensureMspbAcademiesState(state);
  const playerManagedSchoolId =
    next.playerRole === 'carnavalesco' ? null : next.playerSchoolId;

  const schools = { ...next.schools };
  const professionals = { ...next.professionals };
  const academies: Record<string, MspbAcademyState> = { ...(next.mspbAcademies ?? {}) };
  const usedNames = collectUsedCoupleNames(next);
  const extraNews: MarketNewsItem[] = [];

  for (const school of Object.values(schools)) {
    let ac = academies[school.id];
    if (!ac) continue;
    const tier = next.divisions[school.divisionId]?.tier ?? 3;
    const isAi = school.id !== playerManagedSchoolId;

    // 1. Manutenção anual suave (nunca quebra caixa de escola pequena)
    const upkeep = getAcademyAnnualUpkeep(ac.level, tier);
    ac = { ...ac, annualUpkeep: upkeep };
    if (school.budget > upkeep * 2.2) {
      schools[school.id] = {
        ...schools[school.id],
        budget: schools[school.id].budget - upkeep,
      };
    }

    // 2. Decisões inteligentes da IA (upgrade, metodologia e ciclo intensivo)
    if (isAi) {
      const upgradeCost = getMspbAcademyUpgradeCost(ac, tier);
      const targetLevelByTier = tier === 1 ? 5 : tier === 2 ? 4 : tier === 3 ? 3 : 2;
      if (
        ac.level < targetLevelByTier &&
        upgradeCost > 0 &&
        schools[school.id].budget > upgradeCost * 2.8 &&
        Math.random() < 0.34
      ) {
        schools[school.id] = {
          ...schools[school.id],
          budget: schools[school.id].budget - upgradeCost,
          community: clamp(schools[school.id].community + 1, 40, 100),
        };
        ac = {
          ...ac,
          level: ac.level + 1,
          reputation: clamp(ac.reputation + 4, 35, 99),
          annualUpkeep: getAcademyAnnualUpkeep(ac.level + 1, tier),
        };
      }

      // IA adapta metodologia se o 2º casal tiver ponto fraco claro
      const second = ac.apprentices.find((a) => a.rank === 'segundo_casal');
      if (second) {
        const minStat = Math.min(second.sincronia, second.bailado, second.cortejo, second.resistencia);
        if (minStat === second.resistencia && second.resistencia < 75) {
          ac = { ...ac, methodology: 'vigor_atletico' };
        } else if (minStat === second.cortejo && second.cortejo < 75) {
          ac = { ...ac, methodology: 'teatro_expressao' };
        } else if (minStat === second.sincronia && second.sincronia < 75) {
          ac = { ...ac, methodology: 'tradicao_cortejo' };
        } else {
          ac = { ...ac, methodology: 'escola_integral' };
        }
      }

      // IA faz ciclo intensivo se tiver folga financeira
      const campCost = getMspbIntensiveCampCost(ac, tier);
      if (
        ac.intensiveCampDoneYear !== nextYear &&
        schools[school.id].budget > campCost * 3.5 &&
        Math.random() < 0.42
      ) {
        schools[school.id] = {
          ...schools[school.id],
          budget: schools[school.id].budget - campCost,
        };
        ac = { ...ac, intensiveCampDoneYear: nextYear };
      }
    }

    // 3. Mentoria do 1º Casal Oficial atual + crescimento anual dos aprendizes
    const mentor = Object.values(professionals).find(
      (p) => p.schoolId === school.id && p.role === 'casal_mspb'
    );
    const mentorBonus = mentor ? Math.max(0, (mentor.overall - 72) * 0.14) : 0;
    const communityBonus = Math.max(0, (schools[school.id].community - 70) * 0.08);
    const campDone = ac.intensiveCampDoneYear === nextYear || ac.intensiveCampDoneYear === nextYear - 1;
    const levelFactor = 1.2 + ac.level * 0.65 + mentorBonus + communityBonus + (campDone ? 1.4 : 0);

    const methodWeights = {
      tradicao_cortejo: { sinc: 1.35, bail: 1.2, cort: 1.0, res: 0.85, pot: 0 },
      vigor_atletico: { sinc: 0.9, bail: 1.1, cort: 0.85, res: 1.45, pot: 0 },
      teatro_expressao: { sinc: 1.15, bail: 1.05, cort: 1.4, res: 0.85, pot: 0 },
      escola_integral: { sinc: 1.1, bail: 1.1, cort: 1.1, res: 1.1, pot: 0.45 },
    }[ac.methodology];

    const surviving: MspbApprenticeCouple[] = [];
    const newGrads: MspbAcademyGraduate[] = [...ac.graduates];
    let revealedDelta = 0;
    let bestGrowthText = '';

    for (const app of ac.apprentices) {
      const nextAge = app.age + 1;
      const room = Math.max(0, app.potential - app.overall);
      const roomFactor = room <= 2 ? 0.3 : room <= 6 ? 0.65 : 1.0;

      const gainSinc = Math.max(0, Math.round(levelFactor * methodWeights.sinc * roomFactor * (0.7 + Math.random() * 0.6)));
      const gainBail = Math.max(0, Math.round(levelFactor * methodWeights.bail * roomFactor * (0.7 + Math.random() * 0.6)));
      const gainCort = Math.max(0, Math.round(levelFactor * methodWeights.cort * roomFactor * (0.7 + Math.random() * 0.6)));
      const gainRes = Math.max(0, Math.round(levelFactor * methodWeights.res * roomFactor * (0.7 + Math.random() * 0.6)));

      const cap = app.potential + 2;
      const sincronia = clamp(Math.min(cap, app.sincronia + gainSinc), 50, 98);
      const bailado = clamp(Math.min(cap, app.bailado + gainBail), 50, 98);
      const cortejo = clamp(Math.min(cap, app.cortejo + gainCort), 50, 98);
      const resistencia = clamp(Math.min(cap, app.resistencia + gainRes), 50, 98);
      const nextPotential =
        methodWeights.pot > 0 && Math.random() < methodWeights.pot && app.potential < 97
          ? app.potential + 1
          : app.potential;
      const nextOverall = Math.min(nextPotential, computeApprenticeOverall({ sincronia, bailado, cortejo, resistencia }));
      const overallDelta = nextOverall - app.overall;
      const nextReadiness = clamp(app.readiness + 12 + ac.level * 2 + (overallDelta > 0 ? 4 : 0), 15, 100);

      const evolved: MspbApprenticeCouple = {
        ...app,
        age: nextAge,
        sincronia,
        bailado,
        cortejo,
        resistencia,
        overall: nextOverall,
        potential: nextPotential,
        readiness: nextReadiness,
        seasonsInAcademy: app.seasonsInAcademy + 1,
        communityBond: clamp(app.communityBond + 2, 50, 100),
        developmentLog: [
          `${nextYear}: Evolução anual ${overallDelta >= 0 ? `+${overallDelta}` : overallDelta} OVR (agora ${nextOverall} · Prontidão ${nextReadiness}%)${mentor ? ` sob mentoria de ${mentor.name.split('&')[0].trim()}` : ''}.`,
          ...app.developmentLog,
        ].slice(0, 6),
      };

      if (overallDelta >= 3 && !bestGrowthText) {
        bestGrowthText = `${evolved.displayName} saltou para ${evolved.overall} OVR`;
      }

      // Formandos com 24+ anos que não subiram ao 1º casal graduam-se para o mercado oficial!
      if (nextAge >= 24) {
        const gradPro = buildProfessionalFromApprentice(evolved, school, null, tier, nextYear, false);
        professionals[gradPro.id] = gradPro;
        newGrads.unshift({
          id: `grad_auto_${gradPro.id}`,
          professionalId: gradPro.id,
          displayName: evolved.displayName,
          originSchoolId: school.id,
          originSchoolName: school.shortName,
          graduatedYear: nextYear,
          graduationOverall: evolved.overall,
          destination: 'graduated_free_agent',
        });
        revealedDelta += 1;
        if (evolved.overall >= 82 && extraNews.length < 4) {
          extraNews.push({
            id: `news_acad_grad_${gradPro.id}`,
            year: nextYear,
            city: school.city,
            type: 'release',
            headline: `Nova revelação no mercado: ${evolved.displayName} deixa base da ${school.shortName}`,
            detail: `Formados na ${ac.academyName}, ${evolved.displayName} (${evolved.overall} OVR) concluem o ciclo comunitário e chegam livres ao mercado de casais MS/PB.`,
          });
        }
      } else {
        surviving.push(evolved);
      }
    }

    const updatedAcademy = reorderAndRefillAcademy(
      {
        ...ac,
        apprentices: surviving,
        graduates: newGrads.slice(0, 24),
        talentsRevealedCount: ac.talentsRevealedCount + revealedDelta,
        reputation: clamp(
          ac.reputation + (revealedDelta > 0 ? 1 : 0) + (bestGrowthText ? 1 : 0),
          35,
          99
        ),
        lastSeasonSummary: bestGrowthText
          ? `Safra ${nextYear} em destaque: ${bestGrowthText} nos ensaios da comunidade.`
          : `Safra ${nextYear}: 3 casais da comunidade em preparação contínua na quadra.`,
      },
      school,
      tier,
      nextYear,
      usedNames
    );

    academies[school.id] = updatedAcademy;
  }

  let out: GameState = {
    ...next,
    schools,
    professionals,
    mspbAcademies: academies,
  };
  for (const n of extraNews) {
    out = appendAcademyNews(out, n);
  }
  return out;
}

export interface MspbAcademyRankRow {
  schoolId: string;
  schoolName: string;
  shortName: string;
  city: CityId;
  divisionName: string;
  tier: number;
  academyName: string;
  level: number;
  reputation: number;
  talentsRevealedCount: number;
  topApprenticeName: string;
  topApprenticeOverall: number;
  topApprenticePotential: number;
  academyScore: number;
}

export function computeMspbAcademyLeaderboard(
  state: GameState,
  cityFilter: 'ALL' | CityId = 'ALL'
): MspbAcademyRankRow[] {
  const ensured = ensureMspbAcademiesState(state);
  const rows: MspbAcademyRankRow[] = [];

  for (const [schoolId, ac] of Object.entries(ensured.mspbAcademies ?? {})) {
    const school = ensured.schools[schoolId];
    if (!school) continue;
    if (cityFilter !== 'ALL' && school.city !== cityFilter) continue;
    const div = ensured.divisions[school.divisionId];
    const topApp = [...ac.apprentices].sort((a, b) => b.overall + b.potential - (a.overall + a.potential))[0];
    const score = Math.round(
      ac.reputation * 0.45 +
        ac.level * 7.5 +
        (topApp ? topApp.overall * 0.25 + topApp.potential * 0.2 : 15) +
        Math.min(18, ac.talentsRevealedCount * 1.1)
    );
    rows.push({
      schoolId,
      schoolName: school.name,
      shortName: school.shortName,
      city: school.city,
      divisionName: div?.shortName ?? school.divisionId,
      tier: div?.tier ?? 3,
      academyName: ac.academyName,
      level: ac.level,
      reputation: ac.reputation,
      talentsRevealedCount: ac.talentsRevealedCount,
      topApprenticeName: topApp?.displayName ?? '—',
      topApprenticeOverall: topApp?.overall ?? 0,
      topApprenticePotential: topApp?.potential ?? 0,
      academyScore: score,
    });
  }

  return rows.sort((a, b) => b.academyScore - a.academyScore || b.reputation - a.reputation);
}

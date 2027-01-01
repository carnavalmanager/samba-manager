/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_STAFF_ROLES,
  CityId,
  Division,
  DivisionId,
  GameState,
  MarketNewsItem,
  Patron,
  Professional,
  STAFF_ROLE_LABELS,
  School,
  SchoolChangeEvent,
  StaffAttributes,
  StaffRole,
} from '../types/carnaval';
import { recordSchoolPresidentChange } from './presidentHistory';

/** Tempo mínimo de atuação no mundo do Carnaval para iniciar o ciclo natural de aposentadoria (60+ anos) */
export const CARNAVAL_RETIREMENT_TENURE_YEARS = 60;

/**
 * Ícones históricos de fidelidade absoluta ao seu pavilhão:
 * jamais cantam ou trabalham em outra agremiação até a aposentadoria.
 */
export const EXCLUSIVE_ICON_RULES: Record<
  string,
  {
    schoolId: string;
    careerStartYear: number;
    fixedSeasonsFromInitial?: number;
    displayName: string;
    exclusiveLabel: string;
  }
> = {
  pro_neguinho: {
    schoolId: 'rj_beija_flor',
    careerStartYear: 1976,
    fixedSeasonsFromInitial: 10,
    displayName: 'Neguinho da Beija-Flor',
    exclusiveLabel: 'Fidelidade absoluta à Beija-Flor (jamais canta em outra escola)',
  },
  pro_ernesto_teixeira: {
    schoolId: 'sp_gavioes',
    careerStartYear: 1984,
    displayName: 'Ernesto Teixeira',
    exclusiveLabel: 'Fidelidade absoluta à Gaviões da Fiel (jamais canta em outra escola)',
  },
};

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Calcula quantos anos a pessoa atua no mundo do Carnaval com base no ano inicial ou idade */
export function getCarnavalTenureYears(
  careerStartYear: number | undefined,
  age: number | undefined,
  currentYear: number,
  seedKey = ''
): number {
  if (typeof careerStartYear === 'number' && Number.isFinite(careerStartYear)) {
    return Math.max(0, currentYear - careerStartYear);
  }
  const safeAge = typeof age === 'number' && Number.isFinite(age) ? age : 40;
  const entryAge = 17 + (hashSeed(seedKey) % 6); // entra no carnaval entre 17 e 22 anos
  return Math.max(1, safeAge - entryAge);
}

/** Deriva um ano de início de atuação realista quando ausente (compatível com saves antigos) */
export function deriveCareerStartYear(
  existingStartYear: number | undefined,
  age: number,
  currentYear: number,
  seedKey: string
): number {
  if (typeof existingStartYear === 'number' && Number.isFinite(existingStartYear)) {
    return existingStartYear;
  }
  const entryAge = 17 + (hashSeed(seedKey) % 6);
  const tenure = Math.max(1, age - entryAge);
  return currentYear - tenure;
}

/** Verifica se o profissional possui fidelidade exclusiva a OUTRA escola */
export function isExclusiveToOtherSchool(
  pro: Pick<Professional, 'id' | 'exclusiveSchoolId'>,
  targetSchoolId: string | null | undefined
): boolean {
  const lockedSchoolId = pro.exclusiveSchoolId ?? EXCLUSIVE_ICON_RULES[pro.id]?.schoolId;
  if (!lockedSchoolId) return false;
  if (!targetSchoolId) return true;
  return lockedSchoolId !== targetSchoolId;
}

/** Verifica se o profissional é um ídolo exclusivo atualmente em sua escola de origem */
export function isExclusiveAtHomeSchool(
  pro: Pick<Professional, 'id' | 'schoolId' | 'exclusiveSchoolId'>
): boolean {
  const lockedSchoolId = pro.exclusiveSchoolId ?? EXCLUSIVE_ICON_RULES[pro.id]?.schoolId;
  return Boolean(lockedSchoolId && pro.schoolId === lockedSchoolId);
}

/** Retorna quantos Carnavais ainda faltam para um profissional com aposentadoria fixa (ex.: Neguinho) */
export function getRemainingFixedSeasons(
  pro: Pick<Professional, 'fixedRetirementYear'>,
  currentYear: number
): number | null {
  if (typeof pro.fixedRetirementYear !== 'number') return null;
  return Math.max(0, pro.fixedRetirementYear - currentYear);
}

/**
 * Avalia se um profissional controlado pela IA deve se aposentar na virada para `nextYear`.
 * - Nunca aposenta o personagem do jogador (`isPlayerAvatar`).
 * - Se tiver `fixedRetirementYear` (ex.: Neguinho da Beija-Flor por 10 temporadas), respeita rigorosamente a data.
 * - Caso contrário, aposenta ao atingir 60+ anos de atuação no mundo do Carnaval (com progressão 60..63 anos).
 */
export function shouldProfessionalRetireByTenure(
  pro: Professional,
  nextYear: number,
  isPlayerAvatar: boolean
): { retire: boolean; tenureYears: number; reason: string } {
  const careerStart = deriveCareerStartYear(pro.careerStartYear, pro.age, nextYear - 1, pro.id);
  const nextTenure = Math.max(1, nextYear - careerStart);
  const nextAge = pro.age + 1;

  if (isPlayerAvatar) {
    return { retire: false, tenureYears: nextTenure, reason: '' };
  }

  if (typeof pro.fixedRetirementYear === 'number') {
    if (nextYear >= pro.fixedRetirementYear) {
      return {
        retire: true,
        tenureYears: nextTenure,
        reason: `encerrou seu ciclo lendário de despedida após ${nextTenure} anos dedicados ao Carnaval`,
      };
    }
    return { retire: false, tenureYears: nextTenure, reason: '' };
  }

  // Regra central: 60+ anos de atuação no mundo do Carnaval
  if (nextTenure >= CARNAVAL_RETIREMENT_TENURE_YEARS) {
    const h = hashSeed(`retire-${pro.id}-${nextYear}`) % 100;
    const chance =
      nextTenure >= 64
        ? 100
        : nextTenure === 63
          ? 90
          : nextTenure === 62
            ? 78
            : nextTenure === 61
              ? 66
              : 55;
    if (h < chance) {
      return {
        retire: true,
        tenureYears: nextTenure,
        reason: `completou ${nextTenure} anos de atuação no mundo do Carnaval e anunciou aposentadoria`,
      };
    }
  }

  // Agente livre muito veterano sem escola há muito tempo também pode se despedir ao se aproximar dos 60 anos de estrada
  if (!pro.schoolId && nextTenure >= 58 && nextAge >= 78) {
    const h = hashSeed(`retire-fa-${pro.id}-${nextYear}`) % 100;
    if (h < 50) {
      return {
        retire: true,
        tenureYears: nextTenure,
        reason: `encerrou sua trajetória após ${nextTenure} anos no mundo do samba`,
      };
    }
  }

  return { retire: false, tenureYears: nextTenure, reason: '' };
}

/**
 * Garante a fidelidade absoluta de Neguinho da Beija-Flor (titular da Beija-Flor por 10 anos)
 * e Ernesto Teixeira (exclusivo da Gaviões da Fiel), funcionando tanto em novos jogos quanto em saves existentes.
 */
export function ensureNeguinhoAndErnestoLoyalty(state: GameState): GameState {
  const nextPros: Record<string, Professional> = { ...state.professionals };
  let changed = false;

  // 1. Neguinho da Beija-Flor
  const neguinho = nextPros.pro_neguinho;
  if (neguinho && state.schools.rj_beija_flor) {
    const targetFixedYear = neguinho.fixedRetirementYear ?? state.year + 10;
    const isStillActive = state.year < targetFixedYear;
    if (isStillActive) {
      const needsFix =
        neguinho.schoolId !== 'rj_beija_flor' ||
        neguinho.exclusiveSchoolId !== 'rj_beija_flor' ||
        neguinho.fixedRetirementYear !== targetFixedYear ||
        neguinho.careerStartYear !== 1976 ||
        neguinho.name.includes('(Lenda)');

      if (needsFix) {
        // Libera eventual outro intérprete que ocupava o microfone da Beija-Flor em saves antigos
        for (const [pid, other] of Object.entries(nextPros)) {
          if (pid !== 'pro_neguinho' && other.schoolId === 'rj_beija_flor' && other.role === 'interprete') {
            nextPros[pid] = {
              ...other,
              schoolId: null,
              contractYears: 0,
            };
          }
        }
        const remaining = Math.max(1, targetFixedYear - state.year);
        nextPros.pro_neguinho = {
          ...neguinho,
          name: 'Neguinho da Beija-Flor',
          schoolId: 'rj_beija_flor',
          exclusiveSchoolId: 'rj_beija_flor',
          fixedRetirementYear: targetFixedYear,
          careerStartYear: 1976,
          contractYears: Math.max(neguinho.contractYears || 1, remaining),
          affinitySchoolIds: Array.from(new Set(['rj_beija_flor', ...(neguinho.affinitySchoolIds ?? [])])),
          bio: `A voz mais emblemática da Sapucaí. Fidelidade absoluta a Nilópolis — cantará exclusivamente na Beija-Flor até se aposentar em ${targetFixedYear}.`,
        };
        changed = true;
      }
    }
  }

  // 2. Ernesto Teixeira
  const ernesto = nextPros.pro_ernesto_teixeira;
  if (ernesto && state.schools.sp_gavioes) {
    const needsFix =
      ernesto.exclusiveSchoolId !== 'sp_gavioes' ||
      ernesto.careerStartYear !== 1984 ||
      (ernesto.schoolId !== null && ernesto.schoolId !== 'sp_gavioes') ||
      ernesto.schoolId === null;

    if (needsFix) {
      // Se algum outro intérprete assumiu a Gaviões em save antigo enquanto Ernesto ainda estava ativo, devolve Ernesto
      for (const [pid, other] of Object.entries(nextPros)) {
        if (pid !== 'pro_ernesto_teixeira' && other.schoolId === 'sp_gavioes' && other.role === 'interprete') {
          nextPros[pid] = {
            ...other,
            schoolId: null,
            contractYears: 0,
          };
        }
      }
      nextPros.pro_ernesto_teixeira = {
        ...ernesto,
        schoolId: 'sp_gavioes',
        exclusiveSchoolId: 'sp_gavioes',
        careerStartYear: 1984,
        contractYears: Math.max(ernesto.contractYears || 3, 3),
        affinitySchoolIds: Array.from(new Set(['sp_gavioes', ...(ernesto.affinitySchoolIds ?? [])])),
        bio: 'A voz eterna da Gaviões da Fiel desde 1984. Fidelidade absoluta ao pavilhão alvinegro — jamais canta em outra escola até sua aposentadoria.',
      };
      changed = true;
    }
  }

  if (!changed) return state;
  return {
    ...state,
    professionals: nextPros,
  };
}

/**
 * Inicializa metadados de tempo de atuação (careerStartYear / age) em profissionais,
 * presidentes das escolas e patronos para jogos novos e saves já existentes.
 */
export function ensureGenerationalMetadata(state: GameState): GameState {
  let nextState = ensureNeguinhoAndErnestoLoyalty(state);
  let prosChanged = false;
  let schoolsChanged = false;
  let patronsChanged = false;

  const nextPros: Record<string, Professional> = { ...nextState.professionals };
  for (const [pid, pro] of Object.entries(nextPros)) {
    if (pro.careerStartYear === undefined) {
      nextPros[pid] = {
        ...pro,
        careerStartYear: deriveCareerStartYear(undefined, pro.age, nextState.year, pid),
      };
      prosChanged = true;
    }
  }

  const nextSchools: Record<string, School> = { ...nextState.schools };
  for (const [sid, sc] of Object.entries(nextSchools)) {
    if (sc.presidentCareerStartYear === undefined || sc.presidentAge === undefined) {
      const h = hashSeed(`pres-meta-${sid}-${sc.presidentName ?? ''}`);
      // Presidentes iniciais têm distribuição realista entre 38 e 74 anos (20 a 56 anos de carnaval)
      const age = sc.presidentAge ?? 40 + (h % 34);
      const careerStart =
        sc.presidentCareerStartYear ??
        deriveCareerStartYear(undefined, age, nextState.year, `pres-${sid}`);
      nextSchools[sid] = {
        ...sc,
        presidentAge: age,
        presidentCareerStartYear: careerStart,
      };
      schoolsChanged = true;
    }
  }

  const nextPatrons: Record<string, Patron> | undefined = nextState.patrons
    ? { ...nextState.patrons }
    : undefined;
  if (nextPatrons) {
    for (const [patId, pat] of Object.entries(nextPatrons)) {
      if (pat.careerStartYear === undefined || pat.age === undefined) {
        const h = hashSeed(`pat-meta-${patId}`);
        // Patronos veteranos distribuídos entre 46 e 76 anos (28 a 57 anos de atuação no carnaval)
        const age = pat.age ?? 46 + (h % 30);
        const careerStart =
          pat.careerStartYear ??
          deriveCareerStartYear(undefined, age, nextState.year, `pat-${patId}`);
        nextPatrons[patId] = {
          ...pat,
          age,
          careerStartYear: careerStart,
        };
        patronsChanged = true;
      }
    }
  }

  if (!prosChanged && !schoolsChanged && !patronsChanged) return nextState;
  nextState = {
    ...nextState,
    ...(prosChanged ? { professionals: nextPros } : {}),
    ...(schoolsChanged ? { schools: nextSchools } : {}),
    ...(patronsChanged && nextPatrons ? { patrons: nextPatrons } : {}),
  };
  return nextState;
}

// =============================================================================
// GERADOR DE NOVAS GERAÇÕES (SEGMENTOS, PRESIDENTES E PATRONOS)
// =============================================================================

const NEXTGEN_FIRST_MALE = [
  'Cauã', 'Breno', 'Matheus', 'Yan', 'Luan', 'Kaio', 'Igor', 'Vinícius',
  'Enzo', 'Murilo', 'Davi', 'Heitor', 'Ruan', 'Yuri', 'Thiago', 'Lucas',
  'Danilo', 'Fábio', 'Renan', 'Wallace', 'Júnior', 'Diego', 'Erick', 'Samuel',
  'Pedro', 'Rafael', 'Gabriel', 'Arthur', 'Bernardo', 'Henrique', 'Caio', 'Leandro',
];

const NEXTGEN_FIRST_FEMALE = [
  'Raíssa', 'Tainá', 'Larissa', 'Beatriz', 'Camila', 'Letícia', 'Vitória', 'Yasmin',
  'Bianca', 'Juliana', 'Amanda', 'Isabela', 'Natália', 'Lívia', 'Marina', 'Aline',
  'Bruna', 'Débora', 'Sabrina', 'Pâmela', 'Fernanda', 'Giovanna', 'Luana', 'Clara',
  'Helena', 'Mayara', 'Thayná', 'Mirella', 'Estela', 'Kamilly', 'Rafaela', 'Suelen',
];

const NEXTGEN_LAST = [
  'Menezes', 'Alcântara', 'Nogueira', 'Batista', 'Ribeiro', 'Teixeira', 'Santana',
  'Moreira', 'Gomes', 'Ferreira', 'Monteiro', 'Barros', 'Azevedo', 'Machado',
  'Cavalcanti', 'Pacheco', 'Cardoso', 'Duarte', 'Bastos', 'Rezende', 'Oliveira',
  'Moura', 'Fonseca', 'Freitas', 'Vieira', 'Queiroz', 'Lacerda', 'Andrade',
  'Tavares', 'Peixoto', 'Brito', 'Correa', 'Sampaio', 'Aragão', 'Soares', 'Guedes',
];

const NEXTGEN_ORIGINS_RJ = [
  'Madureira', 'Oswaldo Cruz', 'Nilópolis', 'Vila Isabel', 'Estácio', 'Tijuca',
  'Ramos', 'Niterói', 'Duque de Caxias', 'Bangu', 'Mangueira', 'São Cristóvão',
  'Ilha do Governador', 'Padre Miguel', 'São Gonçalo', 'Jacarepaguá',
];

const NEXTGEN_ORIGINS_SP = [
  'Casa Verde', 'Bixiga', 'Limão', 'Barra Funda', 'Tatuapé', 'Tucuruvi',
  'Penha', 'Jabaquara', 'Freguesia do Ó', 'Vila Matilde', 'Mooca', 'Peruche',
  'Lapa', 'Bom Retiro', 'Itaquera', 'Santana',
];

function clampAttr(v: number): number {
  return Math.max(40, Math.min(99, Math.round(v)));
}

function buildNextGenAttributes(role: StaffRole, overall: number, seed: number): StaffAttributes {
  const spread = (offset: number) => clampAttr(overall + (((seed >> offset) % 7) - 3));
  switch (role) {
    case 'carnavalesco':
      return { criatividade: spread(1), luxo: spread(3), leituraEnredo: spread(5) };
    case 'interprete':
      return { potenciaVocal: spread(1), afinacao: spread(3), empolgacao: spread(5) };
    case 'mestre_bateria':
      return { sustentacao: spread(1), bossas: spread(3), afinacaoNaipes: spread(5) };
    case 'casal_mspb':
      return { bailado: spread(1), sincronia: spread(3), cortejo: spread(5) };
    case 'coreografo':
      return { impactoVisual: spread(1), teatralidade: spread(3), usoTripe: spread(5) };
    case 'diretor_carnaval':
      return { organizacao: spread(1), gestaoTempo: spread(3), comandoComunidade: spread(5) };
  }
}

function computeNextGenBaseSalary(overall: number, role: StaffRole): number {
  const roleFactor: Record<StaffRole, number> = {
    carnavalesco: 1.28,
    interprete: 1.0,
    mestre_bateria: 0.96,
    casal_mspb: 1.04,
    coreografo: 0.94,
    diretor_carnaval: 1.06,
  };
  const exp = Math.pow(Math.max(0, overall - 40) / 58, 2.25);
  const raw = (18_000 + exp * 420_000) * roleFactor[role];
  return Math.max(18_000, Math.round(raw / 2_000) * 2_000);
}

/**
 * Gera um profissional da nova geração para repor aposentados de 60+ anos de carnaval,
 * garantindo renovação contínua em todos os 6 segmentos (RJ e SP).
 */
export function spawnNextGenerationProfessional(params: {
  role: StaffRole;
  city: CityId;
  nextYear: number;
  sequence: number;
  targetOverall?: number;
  retiredMentorName?: string;
}): Professional {
  const { role, city, nextYear, sequence, targetOverall, retiredMentorName } = params;
  const id = `newgen_${nextYear}_${city.toLowerCase()}_${role}_${sequence}`;
  const h = hashSeed(id);
  const age = 22 + (h % 11); // 22 a 32 anos — nova geração!
  const careerStartYear = nextYear - Math.max(2, age - 18);
  const originList = city === 'RJ' ? NEXTGEN_ORIGINS_RJ : NEXTGEN_ORIGINS_SP;
  const originNeighborhood = originList[h % originList.length];

  // Overall acompanha o patamar do ciclo com chance real de surgir prodígios de nova geração
  const rawOvr =
    targetOverall !== undefined
      ? Math.max(54, Math.min(92, targetOverall - 6 + (h % 11)))
      : 64 + (h % 24);
  const isProdigy = h % 11 === 0;
  const overall = Math.min(94, isProdigy ? Math.max(rawOvr, 84 + (h % 8)) : rawOvr);

  let name: string;
  if (role === 'casal_mspb') {
    const f1 = NEXTGEN_FIRST_MALE[h % NEXTGEN_FIRST_MALE.length];
    const l1 = NEXTGEN_LAST[(h >> 2) % NEXTGEN_LAST.length];
    const f2 = NEXTGEN_FIRST_FEMALE[(h >> 3) % NEXTGEN_FIRST_FEMALE.length];
    const l2 = NEXTGEN_LAST[(h >> 5) % NEXTGEN_LAST.length];
    name = `${f1} ${l1} & ${f2} ${l2}`;
  } else if (role === 'mestre_bateria') {
    const f = NEXTGEN_FIRST_MALE[h % NEXTGEN_FIRST_MALE.length];
    const l = NEXTGEN_LAST[(h >> 3) % NEXTGEN_LAST.length];
    name = `Mestre ${f} ${l}`;
  } else {
    const isFemale = (h >> 1) % 2 === 1;
    const f = isFemale
      ? NEXTGEN_FIRST_FEMALE[h % NEXTGEN_FIRST_FEMALE.length]
      : NEXTGEN_FIRST_MALE[h % NEXTGEN_FIRST_MALE.length];
    const l = NEXTGEN_LAST[(h >> 4) % NEXTGEN_LAST.length];
    name = `${f} ${l}`;
  }

  const bioParts = [
    `Revelação da Nova Geração ${nextYear} formada em ${originNeighborhood} (${city}).`,
    isProdigy
      ? `Considerado(a) um dos maiores prodígios recentes no segmento de ${STAFF_ROLE_LABELS[role]}.`
      : `Chega ao circuito principal para renovar o segmento de ${STAFF_ROLE_LABELS[role]}.`,
  ];
  if (retiredMentorName) {
    bioParts.push(`Emerge no ciclo seguinte à aposentadoria de ${retiredMentorName}.`);
  }

  return {
    id,
    name,
    role,
    cityOrigin: city,
    overall,
    reputation: Math.max(40, Math.min(92, overall - 2 + (isProdigy ? 5 : 0))),
    age,
    careerStartYear,
    salary: computeNextGenBaseSalary(overall, role),
    contractYears: 0,
    schoolId: null,
    affinitySchoolIds: [],
    bio: bioParts.join(' '),
    attributes: buildNextGenAttributes(role, overall, h),
  };
}

const NEXTGEN_PRES_FIRST = [
  'Alexandre', 'Patrícia', 'Rodrigo', 'Cláudia', 'Marcelo', 'Renata', 'Fernando',
  'Mônica', 'Ricardo', 'Simone', 'André', 'Beatriz', 'Gustavo', 'Luciana',
  'Eduardo', 'Cristina', 'Fábio', 'Vanessa', 'Márcio', 'Sílvia', 'Sérgio', 'Denise',
];

const NEXTGEN_PRES_LAST = [
  'Albuquerque', 'Nogueira', 'Cavalcante', 'Ferraz', 'Menezes', 'Barreto', 'Lopes',
  'Vasconcelos', 'Monteiro', 'Bandeira', 'Medeiros', 'Tavares', 'Gouveia', 'Siqueira',
  'Pimentel', 'Figueiredo', 'Guimarães', 'Azevedo', 'Rocha', 'Campos', 'Borges', 'Coutinho',
];

/**
 * Processa aposentadorias de presidentes IA com 60+ anos de atuação no mundo do Carnaval,
 * elegendo automaticamente sucessores de nova geração (nunca aposenta o jogador).
 */
export function processPresidentGenerationalRetirements(params: {
  schools: Record<string, School>;
  divisions: Record<DivisionId, Division>;
  nextYear: number;
  playerSchoolId: string | null;
  playerInCouncilOpposition: boolean;
  playerRole?: GameState['playerRole'];
}): {
  retiredSchoolIds: Set<string>;
  news: MarketNewsItem[];
  changeEvents: SchoolChangeEvent[];
} {
  const {
    schools,
    divisions,
    nextYear,
    playerSchoolId,
    playerInCouncilOpposition,
    playerRole,
  } = params;
  const retiredSchoolIds = new Set<string>();
  const news: MarketNewsItem[] = [];
  const changeEvents: SchoolChangeEvent[] = [];

  for (const s of Object.values(schools)) {
    // Nunca aposenta o jogador caso seja presidente ativo desta escola
    const isPlayerActivePresident =
      s.id === playerSchoolId && playerRole === 'president' && !playerInCouncilOpposition;
    if (isPlayerActivePresident) continue;

    const curAge = (s.presidentAge ?? 52) + 1;
    const careerStart = deriveCareerStartYear(
      s.presidentCareerStartYear,
      curAge - 1,
      nextYear - 1,
      `pres-${s.id}`
    );
    const tenureYears = Math.max(1, nextYear - careerStart);
    s.presidentAge = curAge;
    s.presidentCareerStartYear = careerStart;

    if (tenureYears < CARNAVAL_RETIREMENT_TENURE_YEARS) continue;

    const h = hashSeed(`pres-retire-${s.id}-${nextYear}`) % 100;
    const chance = tenureYears >= 64 ? 100 : tenureYears === 63 ? 88 : tenureYears === 62 ? 75 : tenureYears === 61 ? 64 : 52;
    if (h >= chance) continue;

    const oldPres = s.presidentName ?? 'Presidente Veterano';
    const nh = hashSeed(`nextgen-pres-${s.id}-${nextYear}`);
    let nextPres = `${NEXTGEN_PRES_FIRST[nh % NEXTGEN_PRES_FIRST.length]} ${NEXTGEN_PRES_LAST[(nh >> 3) % NEXTGEN_PRES_LAST.length]}`;
    if (nextPres === oldPres) {
      nextPres = `${NEXTGEN_PRES_FIRST[(nh + 5) % NEXTGEN_PRES_FIRST.length]} ${NEXTGEN_PRES_LAST[(nh + 7) % NEXTGEN_PRES_LAST.length]}`;
    }

    const newAge = 34 + (nh % 15); // nova geração de dirigentes (34..48 anos)
    const newCareerStart = nextYear - (10 + (nh % 14));

    s.presidentHistory = recordSchoolPresidentChange(s, nextPres, nextYear, 'election_lost', false);
    s.presidentName = nextPres;
    s.presidentAge = newAge;
    s.presidentCareerStartYear = newCareerStart;
    s.presidentTermStartYear = nextYear;
    s.presidentTermEndYear = nextYear + 2;
    retiredSchoolIds.add(s.id);

    const div = divisions[s.divisionId];
    changeEvents.push({
      id: `chg_pres_ret_${nextYear}_${s.id}`,
      year: nextYear,
      city: s.city,
      divisionId: s.divisionId,
      schoolId: s.id,
      schoolName: s.shortName,
      type: 'president',
      reason: 'election',
      previousName: oldPres,
      newName: nextPres,
      summary: `Aposentadoria histórica: após ${tenureYears} anos no mundo do Carnaval, ${oldPres} passa o bastão para a nova geração — ${nextPres} (${newAge} anos) assume a presidência (${nextYear}–${nextYear + 2}).`,
    });

    if (div.tier <= 2 || s.id === playerSchoolId) {
      news.push({
        id: `news_pres_ret_${nextYear}_${s.id}`,
        year: nextYear,
        city: s.city,
        type: 'regulation',
        headline: `Fim de era na ${s.shortName}: ${oldPres} se aposenta após ${tenureYears} anos no Carnaval`,
        detail: `O dirigente encerra sua longa trajetória no samba e abre espaço para a nova geração: ${nextPres} (${newAge} anos) assume o comando até ${nextYear + 2}.`,
      });
    }
  }

  return { retiredSchoolIds, news, changeEvents };
}

const NEXTGEN_PATRON_FIRST = [
  'Bento', 'Caetano', 'Otávio', 'Heitor', 'Vicente', 'Lorenzo', 'Artur', 'Murilo',
  'Sérgio', 'César', 'Maurício', 'Álvaro', 'Rômulo', 'Renato', 'Armando', 'Henrique',
];

const NEXTGEN_PATRON_LAST = [
  'Fontoura', 'Castanheira', 'Bittencourt', 'Macedo', 'Lins', 'Paiva', 'Vasconcelos',
  'Nogueira', 'Bezerra', 'Cavalcanti', 'Pimentel', 'Braga', 'Queiroz', 'Sampaio',
];

const NEXTGEN_PATRON_EPITHETS_RJ = [
  'da Baixada', 'de Madureira', 'da Tijuca', 'de Ramos', 'de Niterói', 'de Bangu', 'do Méier', 'da Zona Norte',
];

const NEXTGEN_PATRON_EPITHETS_SP = [
  'do Bixiga', 'da Casa Verde', 'da Zona Leste', 'da Barra Funda', 'do Tatuapé', 'da Mooca', 'da Lapa', 'do Anhembi',
];

/**
 * Aposenta patronos IA com 60+ anos de atuação no Carnaval e introduz automaticamente
 * patronos de nova geração (mantendo a renovação geracional contínua em RJ e SP).
 */
export function processPatronGenerationalRetirements(params: {
  patrons: Record<string, Patron>;
  schools: Record<string, School>;
  divisions: Record<DivisionId, Division>;
  nextYear: number;
}): {
  patrons: Record<string, Patron>;
  schools: Record<string, School>;
  news: MarketNewsItem[];
  retiredCount: number;
} {
  const nextPatrons: Record<string, Patron> = { ...params.patrons };
  const nextSchools: Record<string, School> = { ...params.schools };
  const news: MarketNewsItem[] = [];
  let retiredCount = 0;

  for (const [patId, pat] of Object.entries(params.patrons)) {
    const nextAge = (pat.age ?? 58) + 1;
    const careerStart = deriveCareerStartYear(
      pat.careerStartYear,
      nextAge - 1,
      params.nextYear - 1,
      `pat-${patId}`
    );
    const tenureYears = Math.max(1, params.nextYear - careerStart);
    const updatedPat: Patron = {
      ...pat,
      age: nextAge,
      careerStartYear: careerStart,
    };

    const h = hashSeed(`pat-retire-${patId}-${params.nextYear}`) % 100;
    const retireChance =
      tenureYears < CARNAVAL_RETIREMENT_TENURE_YEARS
        ? 0
        : tenureYears >= 64
          ? 100
          : tenureYears === 63
            ? 88
            : tenureYears === 62
              ? 76
              : tenureYears === 61
                ? 64
                : 54;

    if (retireChance > 0 && h < retireChance) {
      retiredCount += 1;
      const oldSchool = updatedPat.activeSchoolId ? nextSchools[updatedPat.activeSchoolId] : null;
      if (oldSchool && oldSchool.patronId === patId) {
        nextSchools[oldSchool.id] = { ...oldSchool, patronId: null };
      }
      delete nextPatrons[patId];

      // Gera imediatamente um patrono de nova geração para a mesma cidade
      const sh = hashSeed(`newgen-pat-${patId}-${params.nextYear}`);
      const newId = `pat_gen_${pat.city.toLowerCase()}_${params.nextYear}_${retiredCount}`;
      const f = NEXTGEN_PATRON_FIRST[sh % NEXTGEN_PATRON_FIRST.length];
      const l = NEXTGEN_PATRON_LAST[(sh >> 3) % NEXTGEN_PATRON_LAST.length];
      const epithets = pat.city === 'RJ' ? NEXTGEN_PATRON_EPITHETS_RJ : NEXTGEN_PATRON_EPITHETS_SP;
      const epithet = epithets[(sh >> 5) % epithets.length];
      const newAge = 35 + (sh % 14);
      const newCareerStart = params.nextYear - (12 + (sh % 12));
      const newFortune = 105_000_000 + ((sh % 90) * 1_000_000);
      const newRisk = 25 + (sh % 58);
      const newInfluence = 13 + (sh % 13);

      const successor: Patron = {
        id: newId,
        name: `${f} ${l}`,
        nickname: `${f} ${epithet}`,
        city: pat.city,
        fortune: newFortune,
        riskAppetite: newRisk,
        influencePower: newInfluence,
        activeSchoolId: null,
        age: newAge,
        careerStartYear: newCareerStart,
        bio: `Nova geração de patronos de ${pat.city === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'} (${params.nextYear}). Chega ao circuito após a aposentadoria de ${pat.nickname}, buscando protagonismo na elite e no acesso.`,
      };
      nextPatrons[newId] = successor;

      news.push({
        id: `news_pat_ret_${params.nextYear}_${patId}`,
        year: params.nextYear,
        city: pat.city,
        type: 'regulation',
        headline: `Patrono ${pat.nickname} se aposenta após ${tenureYears} anos no Carnaval; surge ${successor.nickname}`,
        detail: oldSchool
          ? `${pat.name} encerrou seu ciclo à frente da ${oldSchool.shortName}, que fica livre no mercado de patronos. Na nova geração, ${successor.name} (${successor.nickname}) entra em cena.`
          : `${pat.name} anunciou retirada definitiva dos bastidores do samba. Em seu lugar surge o novo patrono ${successor.name} (${successor.nickname}).`,
      });
    } else {
      nextPatrons[patId] = updatedPat;
    }
  }

  return {
    patrons: nextPatrons,
    schools: nextSchools,
    news,
    retiredCount,
  };
}

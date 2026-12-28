/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_QUESITOS,
  ALL_STAFF_ROLES,
  CityId,
  Division,
  DivisionId,
  GameState,
  JudgeArchetype,
  MathHomeostasisDivisionMetrics,
  MathHomeostasisState,
  Patron,
  Professional,
  QuesitoId,
  School,
  SchoolParadeResult,
  StaffRole,
} from '../types/carnaval';
import {
  collectGlobalUsedSubjectKeys,
  normalizeEnredoTitleKey,
  pickUniqueCpuEnredo,
} from '../data/enredos';
import { getEconomyState } from './economy';
import { HOLDING_MAX_SLOTS, getDivisionHoldingMemberIds } from './holding';
import { syncAllDivisionsCompensatoryRelegation } from './leagueFund';
import { getSchoolPayroll, getStaffMarketHeat } from './market';
import { buildInitialSchoolBoard } from './schoolBoard';
import { applyDiscardRule, compareParadeResults, rankDivisionResults } from './scoring';

export type HomeostasisPhaseContext = 'init' | 'hydrate' | 'monthly' | 'post_apuracao' | 'seasonal';

export interface HomeostasisRunReport {
  nextState: GameState;
  correctionsApplied: number;
  talentsGenerated: number;
}

const TALENT_FIRST_NAMES = [
  'Rafael', 'Lucas', 'Thiago', 'Gabriel', 'Bruno', 'Diego', 'Leonardo', 'Rodrigo',
  'Matheus', 'Vinícius', 'Marcelo', 'Gustavo', 'Eduardo', 'Caio', 'André', 'Leandro',
  'Camila', 'Juliana', 'Larissa', 'Beatriz', 'Mariana', 'Renata', 'Aline', 'Patrícia',
  'Fernanda', 'Carolina', 'Thaís', 'Dandara', 'Nayara', 'Tainá', 'Priscila', 'Suelen',
];

const TALENT_LAST_NAMES = [
  'Silva', 'Oliveira', 'Santana', 'Menezes', 'Barbosa', 'Nogueira', 'Ferreira', 'Costa',
  'Ribeiro', 'Almeida', 'Carvalho', 'Teixeira', 'Nascimento', 'Monteiro', 'Moreira', 'Gomes',
  'Cardoso', 'Duarte', 'Pacheco', 'Azevedo', 'Rocha', 'Lima', 'Moura', 'Cavalcanti',
];

const TALENT_PARTNER_NAMES = [
  'Bia', 'Léo', 'Júlia', 'Dudu', 'Luana', 'Rafa', 'Clara', 'Vitor', 'Mayara', 'Igor', 'Lívia', 'Caio',
];

const ROLE_SPECIALTIES: Record<StaffRole, string[]> = {
  carnavalesco: [
    'Enredos autorais e leitura clara de pista',
    'Escultura monumental e acabamento cromático',
    'Narrativa afro-brasileira e teatralidade',
    'Fantasias luxuosas de alto impacto visual',
  ],
  interprete: [
    'Sustentação de samba e comunicação com arquibancada',
    'Potência vocal e entrosamento com o carro de som',
    'Versatilidade melódica e cadência no refrão',
  ],
  mestre_bateria: [
    'Bossas cirúrgicas e retomada limpa de andamento',
    'Afinação pesada de surdos e equilíbrio de naipes',
    'Cadência tradicional e precisão no recuo',
  ],
  casal_mspb: [
    'Giro firme, cortesia clássica e proteção do pavilhão',
    'Bailado contemporâneo com excelente sincronia',
    'Domínio de vento e apresentação limpa nas cabines',
  ],
  coreografo: [
    'Acoplamento teatral com tripé cenográfico',
    'Expressão corporal e leitura imediata do enredo',
    'Trocas rápidas de figurino e impacto na abertura',
  ],
  diretor_carnaval: [
    'Gestão rigorosa de cronômetro e evolução compacta',
    'Mobilização de comunidade e canto uniforme',
    'Logística de concentração e dispersão sem buracos',
  ],
};

// ============================================================================
// 1. Primitivas Matemáticas & Estatísticas
// ============================================================================

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function safeFinite(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function hashDeterministic(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Média aritmética e desvio-padrão populacional (μ, σ). */
export function computeMeanAndStd(values: number[]): { mean: number; std: number } {
  if (values.length === 0) return { mean: 0, std: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / values.length;
  return { mean, std: Math.sqrt(Math.max(0, variance)) };
}

/** Coeficiente de Gini ∈ [0, 1] (0 = igualdade absoluta, 1 = concentração absoluta). */
export function computeGiniCoefficient(rawValues: number[]): number {
  if (rawValues.length <= 1) return 0;
  const minVal = Math.min(...rawValues);
  const shifted = minVal < 0 ? rawValues.map((v) => v - minVal + 1) : rawValues.map((v) => Math.max(0, v));
  const sorted = [...shifted].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) return 0;
  const n = sorted.length;
  let weighted = 0;
  for (let i = 0; i < n; i++) {
    weighted += (2 * (i + 1) - n - 1) * sorted[i];
  }
  return clamp(weighted / (n * sum), 0, 1);
}

/** Índice Herfindahl-Hirschman (HHI ∈ [0, 1]) e Entropia de Shannon normalizada (H ∈ [0, 1]). */
export function computeConcentrationMetrics(counts: number[]): { hhi: number; entropy: number } {
  const positive = counts.filter((c) => c > 0);
  const total = positive.reduce((a, b) => a + b, 0);
  if (total <= 0 || positive.length === 0) return { hhi: 0, entropy: 1 };
  let hhi = 0;
  let entropy = 0;
  for (const c of positive) {
    const p = c / total;
    hhi += p * p;
    if (p > 0) entropy -= p * Math.log2(p);
  }
  const maxEntropy = positive.length > 1 ? Math.log2(positive.length) : 1;
  return {
    hhi: Number(clamp(hhi, 0, 1).toFixed(4)),
    entropy: Number(clamp(positive.length <= 1 ? 0 : entropy / maxEntropy, 0, 1).toFixed(4)),
  };
}

/** Curva logística S(m) de maturação esperada do barracão ao longo dos 12 meses (Mar=1..Fev=12). */
export function computeLogisticPrepTarget(monthIndex: number, tier: number): number {
  const m = clamp(monthIndex, 1, 12);
  if (m < 6) return 0;
  // Barracão abre em Agosto (6) e atinge maturidade em Jan/Fev (11-12)
  const k = tier === 1 ? 0.78 : tier === 2 ? 0.72 : 0.65;
  const m0 = tier === 1 ? 8.4 : tier === 2 ? 8.7 : 9.1;
  const raw = 100 / (1 + Math.exp(-k * (m - m0)));
  // Normaliza para ~18% no mês 6 e ~94% no mês 12
  const scaled = ((raw - 10) / 86) * 95;
  return Math.round(clamp(scaled, 12, 98));
}

function truncatedNormal(mean: number, std: number, min: number, max: number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return clamp(Math.round(mean + z * std), min, max);
}

function computeBaselineSalaryForOverall(overall: number, role: StaffRole, priceIndex: number): number {
  const roleWeight: Record<StaffRole, number> = {
    carnavalesco: 1.32,
    interprete: 1.0,
    mestre_bateria: 1.04,
    casal_mspb: 1.12,
    coreografo: 0.96,
    diretor_carnaval: 1.06,
  };
  const expCurve = 12_000 * Math.pow(1.068, Math.max(0, overall - 50));
  const raw = expCurve * roleWeight[role] * clamp(priceIndex, 0.78, 2.35);
  return Math.max(8_000, Math.round(raw / 1_000) * 1_000);
}

function createInitialHomeostasisState(year: number, month: number): MathHomeostasisState {
  return {
    version: 1,
    lastRunYear: year,
    lastRunMonth: month,
    cyclesExecuted: 0,
    totalAutoCorrections: 0,
    pidEconomicIntegral: 0,
    pidLastEconomicError: 0,
    pidMarketHeatIntegral: 0,
    generatedTalentsCount: 0,
    divisionMetrics: {},
  };
}

function buildGeneratedAttributes(role: StaffRole, overall: number, h: number): Professional['attributes'] {
  const jitter = (shift: number) => clamp(overall + (((h >> shift) % 7) - 3), 45, 99);
  switch (role) {
    case 'carnavalesco':
      return {
        criatividade: jitter(1),
        luxo: jitter(3),
        leituraEnredo: jitter(5),
        custoBeneficio: jitter(7),
      };
    case 'interprete':
      return { potenciaVocal: jitter(1), empolgacao: jitter(3), afinacao: jitter(5) };
    case 'mestre_bateria':
      return { sustentacao: jitter(1), bossas: jitter(3), afinacaoNaipes: jitter(5) };
    case 'casal_mspb':
      return { sincronia: jitter(1), bailado: jitter(3), cortejo: jitter(5), resistencia: jitter(7) };
    case 'coreografo':
      return { impactoVisual: jitter(1), teatralidade: jitter(3), usoTripe: jitter(5) };
    case 'diretor_carnaval':
      return { organizacao: jitter(1), gestaoTempo: jitter(3), comandoComunidade: jitter(5) };
  }
}

function buildGeneratedTalent(
  city: CityId,
  role: StaffRole,
  year: number,
  serial: number,
  priceIndex: number,
  targetOverall?: number
): Professional {
  const h = hashDeterministic(`talent_${city}_${role}_${year}_${serial}`);
  const first = TALENT_FIRST_NAMES[h % TALENT_FIRST_NAMES.length];
  const last = TALENT_LAST_NAMES[(h >> 5) % TALENT_LAST_NAMES.length];
  const name =
    role === 'casal_mspb'
      ? `${first} & ${TALENT_PARTNER_NAMES[(h >> 9) % TALENT_PARTNER_NAMES.length]} ${last}`
      : `${first} ${last}`;
  const overall = targetOverall ?? truncatedNormal(73, 7.5, 58, 87);
  const reputation = clamp(Math.round(overall * 0.92 + ((h % 9) - 4)), 46, 90);
  const specs = ROLE_SPECIALTIES[role];
  const bio = `${specs[h % specs.length]} (revelação de ${city} · safra ${year}).`;
  const age = 23 + (h % 14);

  return {
    id: `pro_gen_${city.toLowerCase()}_${role}_${year}_${serial}`,
    name,
    role,
    cityOrigin: city,
    overall,
    age,
    reputation,
    salary: computeBaselineSalaryForOverall(overall, role, priceIndex),
    schoolId: null,
    contractYears: 0,
    affinitySchoolIds: [],
    bio,
    attributes: buildGeneratedAttributes(role, overall, h),
  };
}

// ============================================================================
// 2. Passo 1 — Sanitização Numérica, Invariantes Estruturais & Liquidez do Elenco
// ============================================================================

function repairStructuralInvariants(
  state: GameState,
  context: HomeostasisPhaseContext
): {
  schools: Record<string, School>;
  divisions: Record<DivisionId, Division>;
  professionals: Record<string, Professional>;
  patrons: Record<string, Patron> | undefined;
  corrections: number;
  talentsGenerated: number;
  nextTalentSerial: number;
} {
  let corrections = 0;
  let talentsGenerated = 0;
  let nextTalentSerial = state.mathHomeostasis?.generatedTalentsCount ?? 0;

  const econ = getEconomyState(state);
  const priceIndex = safeFinite(econ.priceIndex, 1.0);
  const playerManagedId = !state.directorMode ? state.playerSchoolId : null;

  const divisions: Record<DivisionId, Division> = { ...state.divisions };
  const schools: Record<string, School> = { ...state.schools };
  const professionals: Record<string, Professional> = { ...state.professionals };
  const patrons: Record<string, Patron> | undefined = state.patrons ? { ...state.patrons } : undefined;

  const validDivisionIds = new Set(Object.keys(divisions) as DivisionId[]);
  const fallbackDivByCity: Record<CityId, DivisionId> = {
    RJ: validDivisionIds.has('RJ_ESPECIAL') ? 'RJ_ESPECIAL' : (Object.keys(divisions)[0] as DivisionId),
    SP: validDivisionIds.has('SP_ESPECIAL') ? 'SP_ESPECIAL' : (Object.keys(divisions)[0] as DivisionId),
  };

  // 2a. Sanitização numérica de todas as escolas
  for (const [schoolId, rawSchool] of Object.entries(schools)) {
    let changed = false;
    const sc: School = { ...rawSchool };

    if (!validDivisionIds.has(sc.divisionId)) {
      sc.divisionId = fallbackDivByCity[sc.city] ?? (Object.keys(divisions)[0] as DivisionId);
      changed = true;
    }
    const div = divisions[sc.divisionId];
    const baseBudget = Math.max(40_000, safeFinite(div?.baseBudget, 500_000));

    const nextPrestige = Math.round(clamp(safeFinite(sc.prestige, 65), 30, 99));
    if (nextPrestige !== sc.prestige) {
      sc.prestige = nextPrestige;
      changed = true;
    }

    const nextCommunity = Math.round(clamp(safeFinite(sc.community, 70), 35, 99));
    if (nextCommunity !== sc.community) {
      sc.community = nextCommunity;
      changed = true;
    }

    const nextInf = Math.round(
      clamp(safeFinite(sc.politicalInfluence, Math.round(sc.prestige * 0.72)), 15, 100)
    );
    if (sc.politicalInfluence !== nextInf) {
      sc.politicalInfluence = nextInf;
      changed = true;
    }

    const nextRevenue = Math.round(
      clamp(safeFinite(sc.annualRevenue, baseBudget), baseBudget * 0.45, baseBudget * 3.8)
    );
    if (nextRevenue !== sc.annualRevenue) {
      sc.annualRevenue = nextRevenue;
      changed = true;
    }

    // Limites anti-explosão de caixa: estritos na IA, apenas guarda de finitude/teto extremo no jogador
    const rawBudget = safeFinite(sc.budget, Math.round(baseBudget * 0.5));
    const maxBudgetCap = schoolId === playerManagedId ? baseBudget * 35 : baseBudget * 16;
    const minBudgetFloor = schoolId === playerManagedId ? -baseBudget * 8 : -baseBudget * 1.45;
    let clampedBudget = Math.round(clamp(rawBudget, minBudgetFloor, maxBudgetCap));
    // Reestruturação emergencial realista para IA insolvente em ciclo longo (evita escola CPU zumbi)
    if (schoolId !== playerManagedId && clampedBudget < -baseBudget * 0.85 && context === 'seasonal') {
      clampedBudget = Math.round(-baseBudget * 0.25);
    }
    if (clampedBudget !== sc.budget) {
      sc.budget = clampedBudget;
      changed = true;
    }

    // Preparação
    const p = sc.preparation;
    const nextAleg = Math.round(clamp(safeFinite(p?.alegoriasProgress, 0), 0, 100));
    const nextFant = Math.round(clamp(safeFinite(p?.fantasiasProgress, 0), 0, 100));
    const nextEns = Math.round(clamp(safeFinite(p?.ensaiosCount, 0), 0, 12));
    const nextInv = Math.max(0, Math.round(safeFinite(p?.investimentoBarracao, 0)));
    const nextPatRec = Math.max(0, Math.round(safeFinite(p?.patrocinioRecebido, 0)));
    if (
      nextAleg !== p.alegoriasProgress ||
      nextFant !== p.fantasiasProgress ||
      nextEns !== p.ensaiosCount ||
      nextInv !== p.investimentoBarracao ||
      nextPatRec !== p.patrocinioRecebido
    ) {
      sc.preparation = {
        ...p,
        alegoriasProgress: nextAleg,
        fantasiasProgress: nextFant,
        ensaiosCount: nextEns,
        investimentoBarracao: nextInv,
        patrocinioRecebido: nextPatRec,
      };
      changed = true;
    }

    // Limpeza de patrocínios vencidos & empréstimos quitados
    if (sc.sponsors && sc.sponsors.length > 0) {
      const validSponsors = sc.sponsors
        .filter((sp) => sp && sp.endYear >= state.year && safeFinite(sp.annualValue, 0) > 0)
        .slice(0, 3);
      if (validSponsors.length !== sc.sponsors.length) {
        sc.sponsors = validSponsors;
        changed = true;
      }
    }
    if (sc.loans && sc.loans.length > 0) {
      const validLoans = sc.loans.filter(
        (l) => l && safeFinite(l.remainingBalance, 0) > 0 && safeFinite(l.yearsRemaining, 0) > 0
      );
      if (validLoans.length !== sc.loans.length) {
        sc.loans = validLoans;
        changed = true;
      }
    }

    // Sanitização do grafo de diplomacia bilateral
    if (sc.diplomacy) {
      let diplChanged = false;
      const cleanDipl: Record<string, number> = {};
      for (const [peerId, val] of Object.entries(sc.diplomacy)) {
        if (peerId === schoolId || !schools[peerId]) {
          diplChanged = true;
          continue;
        }
        const cv = Math.round(clamp(safeFinite(val, 50), 5, 100));
        cleanDipl[peerId] = cv;
        if (cv !== val) diplChanged = true;
      }
      if (diplChanged) {
        sc.diplomacy = cleanDipl;
        changed = true;
      }
    }

    // Garante estrutura interna administrativa (Vice-Presidência, Direção Executiva, Conselho e Secretaria) em saves antigos
    if (!sc.internalBoard && div) {
      sc.internalBoard = buildInitialSchoolBoard(sc, div, state.year);
      changed = true;
    }

    if (changed) {
      schools[schoolId] = sc;
      corrections++;
    }
  }

  // 2b. Consistência bidirecional estrita Patrono ↔ Escola
  if (patrons) {
    const claimedSchools = new Set<string>();
    for (const [pid, rawPatron] of Object.entries(patrons)) {
      let pChanged = false;
      const p: Patron = { ...rawPatron };
      const nextFortune = Math.max(0, Math.round(safeFinite(p.fortune, 120_000_000)));
      if (nextFortune !== p.fortune) {
        p.fortune = nextFortune;
        pChanged = true;
      }
      const nextPow = Math.round(clamp(safeFinite(p.influencePower, 18), 10, 32));
      if (nextPow !== p.influencePower) {
        p.influencePower = nextPow;
        pChanged = true;
      }
      if (p.activeSchoolId) {
        const sc = schools[p.activeSchoolId];
        if (!sc || claimedSchools.has(sc.id) || p.fortune <= 0) {
          p.activeSchoolId = null;
          pChanged = true;
        } else {
          claimedSchools.add(sc.id);
          if (sc.patronId !== pid) {
            schools[sc.id] = { ...sc, patronId: pid };
            corrections++;
          }
        }
      }
      if (pChanged) {
        patrons[pid] = p;
        corrections++;
      }
    }
    for (const [sid, sc] of Object.entries(schools)) {
      if (sc.patronId) {
        const p = patrons[sc.patronId];
        if (!p || p.activeSchoolId !== sid) {
          schools[sid] = { ...sc, patronId: null };
          corrections++;
        }
      }
    }
  }

  // 2c. Profissionais: sanitização, unicidade estrita de cargo por escola e liquidez do mercado
  const slotHolder = new Map<string, Professional>(); // `${schoolId}:${role}` -> best pro
  const playerCarnProId =
    state.playerRole === 'carnavalesco'
      ? state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco'
      : null;

  for (const [proId, rawPro] of Object.entries(professionals)) {
    let changed = false;
    const pro: Professional = { ...rawPro };

    const nextOvr = Math.round(clamp(safeFinite(pro.overall, 70), 45, 99));
    if (nextOvr !== pro.overall) {
      pro.overall = nextOvr;
      changed = true;
    }
    const nextRep = Math.round(clamp(safeFinite(pro.reputation, pro.overall), 35, 99));
    if (pro.reputation !== nextRep) {
      pro.reputation = nextRep;
      changed = true;
    }
    const baseSal = computeBaselineSalaryForOverall(pro.overall, pro.role, priceIndex);
    const curSal = safeFinite(pro.salary, baseSal);
    const boundedSal = Math.round(clamp(curSal, baseSal * 0.42, baseSal * 3.1) / 500) * 500;
    if (boundedSal !== pro.salary) {
      pro.salary = Math.max(5_000, boundedSal);
      changed = true;
    }

    if (pro.schoolId && !schools[pro.schoolId]) {
      pro.schoolId = null;
      pro.contractYears = 0;
      changed = true;
    }

    if (pro.schoolId) {
      const nextYears = Math.max(1, Math.min(5, Math.round(safeFinite(pro.contractYears, 1))));
      if (nextYears !== pro.contractYears) {
        pro.contractYears = nextYears;
        changed = true;
      }

      const slotKey = `${pro.schoolId}:${pro.role}`;
      const existing = slotHolder.get(slotKey);
      if (!existing) {
        slotHolder.set(slotKey, pro);
      } else {
        // Deduplicação cirúrgica: preserva o carnavalesco do jogador ou o de maior OVR
        const keepNew =
          pro.id === playerCarnProId ||
          (existing.id !== playerCarnProId && pro.overall > existing.overall);
        if (keepNew) {
          professionals[existing.id] = { ...existing, schoolId: null, contractYears: 0 };
          slotHolder.set(slotKey, pro);
          corrections++;
        } else {
          pro.schoolId = null;
          pro.contractYears = 0;
          changed = true;
        }
      }
    }

    if (changed) {
      professionals[proId] = pro;
      corrections++;
    }
  }

  // Garante elenco completo (6 segmentos) para todas as escolas CPU (evita desfile sem segmento)
  for (const sc of Object.values(schools)) {
    if (sc.id === playerManagedId && state.playerRole !== 'carnavalesco') continue;
    const div = divisions[sc.divisionId];
    for (const role of ALL_STAFF_ROLES) {
      const slotKey = `${sc.id}:${role}`;
      if (slotHolder.has(slotKey)) continue;
      // No modo Carnavalesco, não sobrescreve cargo de carnavalesco da escola do jogador
      if (sc.id === state.playerSchoolId && state.playerRole === 'carnavalesco' && role === 'carnavalesco') {
        continue;
      }

      const targetOvr =
        div?.tier === 1
          ? clamp(Math.round(74 + (sc.prestige - 65) * 0.35), 68, 92)
          : div?.tier === 2
            ? clamp(Math.round(66 + (sc.prestige - 55) * 0.3), 60, 84)
            : clamp(Math.round(58 + (sc.prestige - 45) * 0.25), 54, 76);

      const candidates = Object.values(professionals)
        .filter(
          (p) =>
            p.cityOrigin === sc.city &&
            p.role === role &&
            !p.schoolId &&
            p.id !== playerCarnProId &&
            p.id !== 'pro_player_carnavalesco'
        )
        .sort((a, b) => Math.abs(a.overall - targetOvr) - Math.abs(b.overall - targetOvr));

      let picked = candidates[0];
      if (!picked) {
        nextTalentSerial++;
        picked = buildGeneratedTalent(sc.city, role, state.year, nextTalentSerial, priceIndex, targetOvr);
        professionals[picked.id] = picked;
        talentsGenerated++;
      }

      const signed: Professional = {
        ...picked,
        schoolId: sc.id,
        contractYears: 2,
      };
      professionals[signed.id] = signed;
      slotHolder.set(slotKey, signed);
      corrections++;
    }
  }

  // Liquidez de mercado geracional (garante >= 4 agentes livres por cargo/cidade após preenchimento de elencos)
  const minFreePerRole = 4;
  for (const city of ['RJ', 'SP'] as CityId[]) {
    for (const role of ALL_STAFF_ROLES) {
      const freeCount = Object.values(professionals).filter(
        (p) => p.cityOrigin === city && p.role === role && !p.schoolId
      ).length;
      if (freeCount < minFreePerRole) {
        const toSpawn = minFreePerRole - freeCount;
        for (let i = 0; i < toSpawn; i++) {
          nextTalentSerial++;
          const talent = buildGeneratedTalent(city, role, state.year, nextTalentSerial, priceIndex);
          professionals[talent.id] = talent;
          talentsGenerated++;
          corrections++;
        }
      }
    }
  }

  // 2c-bis. Unicidade global estrita de enredos entre TODAS as escolas e histórico completo
  const seenEnredoKeys = new Set<string>(
    (state.retiredEnredoTitles ?? []).map((t) => normalizeEnredoTitleKey(t)).filter(Boolean)
  );
  for (const sc of Object.values(schools)) {
    for (const h of sc.enredoHistory ?? []) {
      if (h.title) {
        const hk = normalizeEnredoTitleKey(h.title);
        if (hk) seenEnredoKeys.add(hk);
      }
    }
  }
  const subjectCtx = collectGlobalUsedSubjectKeys(schools, state.retiredSubjectKeys);
  // Prioriza o enredo da escola do jogador caso exista colisão
  if (playerManagedId && schools[playerManagedId]?.preparation.enredo?.title) {
    seenEnredoKeys.add(normalizeEnredoTitleKey(schools[playerManagedId].preparation.enredo!.title));
  }
  const schoolListForEnredo = Object.values(schools);
  for (let idx = 0; idx < schoolListForEnredo.length; idx++) {
    const sc = schoolListForEnredo[idx];
    if (sc.id === playerManagedId) continue;
    const curTitle = sc.preparation.enredo?.title;
    if (!curTitle) continue;
    const key = normalizeEnredoTitleKey(curTitle);
    if (!key || seenEnredoKeys.has(key)) {
      const div = divisions[sc.divisionId];
      const replacement = pickUniqueCpuEnredo(
        sc,
        state.year,
        idx + 503,
        seenEnredoKeys,
        div?.tier ?? 3,
        {
          activeSubjectKeys: subjectCtx.activeThisSeason,
          retiredSubjectKeys: subjectCtx.recentRetired,
        }
      );
      schools[sc.id] = {
        ...sc,
        preparation: {
          ...sc.preparation,
          enredo: replacement,
        },
      };
      corrections++;
    } else {
      seenEnredoKeys.add(key);
    }
  }

  // 2d. Divisões: integridade bijetiva da ordem de desfiles e limites de regulamento
  for (const divId of Object.keys(divisions) as DivisionId[]) {
    const rawDiv = divisions[divId];
    const members = Object.values(schools).filter((s) => s.divisionId === divId);
    const memberIds = new Set(members.map((s) => s.id));

    const seen = new Set<string>();
    const cleanOrder: string[] = [];
    for (const sid of rawDiv.paradeOrder ?? []) {
      if (memberIds.has(sid) && !seen.has(sid)) {
        seen.add(sid);
        cleanOrder.push(sid);
      }
    }
    for (const s of members) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        cleanOrder.push(s.id);
      }
    }

    const orderChanged =
      cleanOrder.length !== (rawDiv.paradeOrder?.length ?? 0) ||
      cleanOrder.some((id, idx) => rawDiv.paradeOrder[idx] !== id);

    const reg = rawDiv.regulation;
    const nextJudges = Math.round(clamp(safeFinite(reg.judgeCount, 4), 3, 5));
    const rawNights = Math.round(clamp(safeFinite(reg.paradeNights, 2), 1, 3));
    const nextNights: 1 | 2 | 3 = rawNights === 1 ? 1 : rawNights === 3 ? 3 : 2;
    const minLegacyTarget = Math.min(8, Math.max(4, members.length || 8));
    const nextTarget = Math.round(
      clamp(safeFinite(reg.targetSchoolCount, members.length || 12), minLegacyTarget, 18)
    );
    const isTop = rawDiv.tier === 1;
    const nextPromo =
      isTop
        ? 0
        : members.length > 0 && members.length <= 12
          ? 1
          : Math.max(1, Math.min(4, Math.round(safeFinite(reg.promotionCount, 1))));
    const nextBaseRel =
      members.length > 0 && members.length <= 12 && reg.baseRelegationCount && reg.baseRelegationCount > 1
        ? 1
        : reg.baseRelegationCount;
    const regChanged =
      nextJudges !== reg.judgeCount ||
      nextNights !== reg.paradeNights ||
      nextTarget !== reg.targetSchoolCount ||
      nextPromo !== reg.promotionCount ||
      nextBaseRel !== reg.baseRelegationCount;

    if (orderChanged || regChanged) {
      divisions[divId] = {
        ...rawDiv,
        paradeOrder: cleanOrder,
        regulation: {
          ...reg,
          judgeCount: nextJudges,
          paradeNights: nextNights,
          targetSchoolCount: nextTarget,
          promotionCount: nextPromo,
          ...(nextBaseRel !== undefined ? { baseRelegationCount: nextBaseRel } : {}),
        },
      };
      corrections++;
    }
  }

  return {
    schools,
    divisions,
    professionals,
    patrons,
    corrections,
    talentsGenerated,
    nextTalentSerial,
  };
}

// ============================================================================
// 3. Passo 2 — Controlador PID Macroeconômico & Estabilizador do Mercado de Segmentos
// ============================================================================

function runPidEconomicHomeostasis(
  state: GameState,
  prevHomeo: MathHomeostasisState,
  context: HomeostasisPhaseContext
): {
  economy: GameState['economy'];
  staffMarketHeat: GameState['staffMarketHeat'];
  nextIntegral: number;
  nextLastError: number;
  nextHeatIntegral: number;
  corrections: number;
} {
  let corrections = 0;
  const econ = { ...getEconomyState(state) };
  const heat = { ...getStaffMarketHeat(state) };

  // Calcula razão real folha / receita em toda a pirâmide
  let ratioSum = 0;
  let ratioCount = 0;
  for (const sc of Object.values(state.schools)) {
    const rev = Math.max(40_000, safeFinite(sc.annualRevenue, 400_000));
    const payroll = getSchoolPayroll(sc.id, state.professionals);
    ratioSum += payroll / rev;
    ratioCount++;
  }
  const avgPayrollRatio = ratioCount > 0 ? ratioSum / ratioCount : 0.28;

  // Índice composto de custo real (macro * aquecimento de segmentos)
  const combinedCostIndex = econ.priceIndex * heat.inflationIndex;
  // Alvo sustentável de longo prazo: índice composto ~1.18 e folha ~29% da receita
  const costError = 1.18 - combinedCostIndex;
  const payrollError = 0.29 - avgPayrollRatio;
  const compositeError = costError * 0.55 + payrollError * 1.45;

  const integral = clamp(prevHomeo.pidEconomicIntegral * 0.85 + compositeError, -1.6, 1.6);
  const derivative = compositeError - prevHomeo.pidLastEconomicError;
  const pidSignal = 0.22 * compositeError + 0.06 * integral + 0.12 * derivative;

  // Só intervém suavemente se sair da banda natural saudável (preserva os ciclos dramáticos!)
  if (context === 'monthly' || context === 'seasonal') {
    if (combinedCostIndex > 1.85 || avgPayrollRatio > 0.42) {
      // Espiral inflacionária excessiva: freio amortecido no momentum e no heat de mercado
      const damp = clamp(Math.abs(pidSignal), 0.02, 0.14);
      econ.cycleMomentum = Number(clamp(econ.cycleMomentum - damp * 1.4, -1.6, 1.6).toFixed(3));
      econ.annualRatePct = Number(clamp(econ.annualRatePct - damp * 4.5, -4.5, 20.5).toFixed(2));
      heat.inflationIndex = Number(clamp(heat.inflationIndex * (1 - damp * 0.45), 0.92, 1.75).toFixed(3));
      corrections++;
    } else if (combinedCostIndex < 0.82 && avgPayrollRatio < 0.18) {
      // Deflação/estagnação excessiva: estímulo moderado de retomada
      const lift = clamp(Math.abs(pidSignal), 0.02, 0.1);
      econ.cycleMomentum = Number(clamp(econ.cycleMomentum + lift * 1.1, -1.6, 1.6).toFixed(3));
      econ.annualRatePct = Number(clamp(econ.annualRatePct + lift * 3.0, -4.5, 20.5).toFixed(2));
      heat.inflationIndex = Number(clamp(heat.inflationIndex * (1 + lift * 0.25), 0.92, 1.75).toFixed(3));
      corrections++;
    }
  }

  // Garante finitude dos multiplicadores econômicos
  const safeIdx = Number(clamp(safeFinite(econ.priceIndex, 1.0), 0.76, 2.45).toFixed(4));
  const safeRate = Number(clamp(safeFinite(econ.annualRatePct, 4.5), -4.5, 20.5).toFixed(2));
  const safeSponsorMult = Number(clamp(safeFinite(econ.sponsorMultiplier, 1.0), 0.65, 1.38).toFixed(3));
  const safePatronMult = Number(clamp(safeFinite(econ.patronMultiplier, 1.0), 0.7, 1.32).toFixed(3));
  if (
    safeIdx !== econ.priceIndex ||
    safeRate !== econ.annualRatePct ||
    safeSponsorMult !== econ.sponsorMultiplier ||
    safePatronMult !== econ.patronMultiplier
  ) {
    econ.priceIndex = safeIdx;
    econ.annualRatePct = safeRate;
    econ.sponsorMultiplier = safeSponsorMult;
    econ.patronMultiplier = safePatronMult;
    corrections++;
  }

  const nextHeatIntegral = clamp(
    prevHomeo.pidMarketHeatIntegral * 0.8 + (1.12 - heat.inflationIndex),
    -1.2,
    1.2
  );

  return {
    economy: econ,
    staffMarketHeat: heat,
    nextIntegral: Number(integral.toFixed(4)),
    nextLastError: Number(compositeError.toFixed(4)),
    nextHeatIntegral: Number(nextHeatIntegral.toFixed(4)),
    corrections,
  };
}

// ============================================================================
// 4. Passo 3 — Homeostase Competitiva (HHI, Gini, Entropia, Curva Logística CPU)
// ============================================================================

function runCompetitiveHomeostasis(
  state: GameState,
  context: HomeostasisPhaseContext
): {
  schools: Record<string, School>;
  divisionMetrics: Partial<Record<DivisionId, MathHomeostasisDivisionMetrics>>;
  corrections: number;
} {
  let corrections = 0;
  const schools: Record<string, School> = { ...state.schools };
  const divisionMetrics: Partial<Record<DivisionId, MathHomeostasisDivisionMetrics>> = {};
  const playerManagedId = !state.directorMode ? state.playerSchoolId : null;
  const monthIndex = clamp(Math.round(state.week || 1), 1, 12);

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const div = state.divisions[divId];
    const divSchools = Object.values(schools).filter((s) => s.divisionId === divId);
    if (divSchools.length === 0) continue;

    // 4a. Mede HHI e Entropia de títulos nos últimos 6 anos
    const recentHist = state.history
      .filter((h) => h.divisionId === divId)
      .slice(0, 6);
    const titleCounts = new Map<string, number>();
    for (const h of recentHist) {
      titleCounts.set(h.championId, (titleCounts.get(h.championId) ?? 0) + 1);
    }
    const { hhi, entropy } = computeConcentrationMetrics(Array.from(titleCounts.values()));
    let hegemonSchoolId: string | null = null;
    let hegemonTitlesLast5 = 0;
    for (const [sid, cnt] of titleCounts.entries()) {
      if (cnt > hegemonTitlesLast5) {
        hegemonTitlesLast5 = cnt;
        hegemonSchoolId = sid;
      }
    }

    const budgetGini = Number(
      computeGiniCoefficient(divSchools.map((s) => s.budget + s.annualRevenue)).toFixed(4)
    );
    const { mean: prestigeMean, std: prestigeStd } = computeMeanAndStd(
      divSchools.map((s) => s.prestige)
    );
    const avgPayrollRatio = Number(
      (
        divSchools.reduce(
          (acc, s) => acc + getSchoolPayroll(s.id, state.professionals) / Math.max(40_000, s.annualRevenue),
          0
        ) / divSchools.length
      ).toFixed(3)
    );

    divisionMetrics[divId] = {
      divisionId: divId,
      titleHHI: hhi,
      titleEntropy: entropy,
      budgetGini,
      prestigeMean: Number(prestigeMean.toFixed(2)),
      prestigeStd: Number(prestigeStd.toFixed(2)),
      avgPayrollRatio,
      hegemonSchoolId,
      hegemonTitlesLast5,
    };

    const holdingMembers = getDivisionHoldingMemberIds(state, divId);

    // 4b. Na virada de temporada: freia hegemonia absoluta (>= 3 títulos em 5 anos) para manter disputa viva
    //     (mantém intacta a imunidade e topo da Holding Secreta, aquecendo a rivalidade interna entre as 9!)
    if (context === 'seasonal' && hegemonSchoolId && hegemonTitlesLast5 >= 3) {
      const heg = schools[hegemonSchoolId];
      if (heg && heg.id !== playerManagedId && heg.prestige > 93) {
        // Ressaca natural de bicampeã/tricampeã (pequena reversão à média sem destruir a escola)
        schools[heg.id] = {
          ...heg,
          prestige: Math.max(91, heg.prestige - 2),
        };
        corrections++;
      }
      // Rivais diretas (no mesmo núcleo ou topo do grupo) respondem com ambição extra
      const challengers = divSchools
        .filter((s) => s.id !== hegemonSchoolId && s.id !== playerManagedId)
        .filter((s) => (holdingMembers.size > 0 && holdingMembers.has(hegemonSchoolId!) ? holdingMembers.has(s.id) : true))
        .sort((a, b) => b.prestige - a.prestige)
        .slice(0, 3);
      for (const ch of challengers) {
        if (ch.prestige < 95) {
          schools[ch.id] = {
            ...schools[ch.id],
            prestige: Math.min(96, schools[ch.id].prestige + 1),
            community: Math.min(97, schools[ch.id].community + 1),
          };
          corrections++;
        }
      }
    }

    // 4c. Na virada de temporada: regularização laplaciana suave da diplomacia (evita grafo congelado em 100 ou 5)
    if (context === 'seasonal') {
      for (const sc of divSchools) {
        if (!sc.diplomacy) continue;
        let touched = false;
        const regDipl: Record<string, number> = { ...sc.diplomacy };
        for (const [peerId, val] of Object.entries(regDipl)) {
          if (val >= 94) {
            regDipl[peerId] = val - 2;
            touched = true;
          } else if (val <= 12 && !sc.rivals.includes(peerId)) {
            regDipl[peerId] = val + 2;
            touched = true;
          }
        }
        if (touched) {
          schools[sc.id] = { ...schools[sc.id], diplomacy: regDipl };
          corrections++;
        }
      }
    }

    // 4d. No pulso mensal (Agosto a Fevereiro): curva logística de preparo adaptativo das escolas CPU
    //     Corrige escolas CPU que ficaram artificialmente atrasadas no barracão/ensaios,
    //     ponderando pressão pós-virada, adaptação de recém-promovida e caixa disponível.
    if (context === 'monthly' && state.phase === 'preparation' && monthIndex >= 6) {
      const targetProg = computeLogisticPrepTarget(monthIndex, div.tier);
      const hasPostViradaPressure =
        (div.regulation.compensatoryRelegationAdded ?? 0) > 0 ||
        div.regulation.compensatoryReason === 'virada_de_mesa';

      for (const sc of divSchools) {
        if (sc.id === playerManagedId) continue;
        const prep = sc.preparation;
        const isHolding = holdingMembers.has(sc.id);
        const isAdapting = Boolean(sc.promotionAdaptation && !sc.promotionAdaptation.settled);
        const hasCrisis = Boolean(sc.financialCrisis && !sc.financialCrisis.settled);

        const urgencyBonus =
          (isHolding ? 5 : 0) +
          (hasPostViradaPressure && !isHolding ? 6 : 0) +
          (isAdapting ? 4 : 0) -
          (hasCrisis ? 10 : 0);

        const schoolTarget = clamp(targetProg + urgencyBonus, 14, 98);
        const alegGap = schoolTarget - prep.alegoriasProgress;
        const fantGap = schoolTarget - prep.fantasiasProgress;
        const targetEnsaios = monthIndex >= 8 ? Math.min(10, Math.round((monthIndex - 7) * 1.65)) : 0;
        const ensGap = targetEnsaios - prep.ensaiosCount;

        if (alegGap > 14 || fantGap > 14 || ensGap >= 2) {
          const alegBoost = alegGap > 14 ? Math.min(14, Math.round(alegGap * 0.42)) : 0;
          const fantBoost = fantGap > 14 ? Math.min(14, Math.round(fantGap * 0.42)) : 0;
          const ensBoost = ensGap >= 2 ? Math.min(2, Math.ceil(ensGap * 0.5)) : 0;

          // Cobra custo proporcional realista se a escola CPU tiver caixa saudável
          const estimatedSpend = Math.round(
            ((alegBoost + fantBoost) * 0.0022 + ensBoost * 0.008) * div.baseBudget
          );
          const actualSpend =
            sc.budget > estimatedSpend * 1.4 ? estimatedSpend : Math.round(estimatedSpend * 0.35);

          schools[sc.id] = {
            ...sc,
            budget: sc.budget - Math.max(0, actualSpend),
            preparation: {
              ...prep,
              alegoriasProgress: clamp(prep.alegoriasProgress + alegBoost, 0, 100),
              fantasiasProgress: clamp(prep.fantasiasProgress + fantBoost, 0, 100),
              ensaiosCount: clamp(prep.ensaiosCount + ensBoost, 0, 12),
              investimentoBarracao: prep.investimentoBarracao + Math.max(0, actualSpend),
            },
          };
          corrections++;
        }
      }
    }
  }

  return { schools, divisionMetrics, corrections };
}

// ============================================================================
// 5. Passo 4 — Coerência Política da Holding Secreta (9 Vagas) & Pirâmide de Ligas
// ============================================================================

function reconcileHoldingAndCouncils(state: GameState): {
  councils: GameState['councils'];
  corrections: number;
} {
  if (!state.councils) return { councils: state.councils, corrections: 0 };
  let corrections = 0;
  const councils = { ...state.councils };

  for (const [leagueId, rawCouncil] of Object.entries(councils)) {
    if (!rawCouncil) continue;
    let council = rawCouncil;
    const leagueSchoolIds = new Set(
      Object.values(state.schools)
        .filter((s) => state.divisions[s.divisionId]?.leagueId === leagueId)
        .map((s) => s.id)
    );

    if (council.eliteHolding) {
      const h = council.eliteHolding;
      const expectedMax =
        leagueSchoolIds.size >= 10
          ? HOLDING_MAX_SLOTS
          : Math.max(3, Math.min(HOLDING_MAX_SLOTS, Math.floor(leagueSchoolIds.size * 0.65)));

      // Remove membros que não pertencem mais à liga ou duplicados
      const seenMembers = new Set<string>();
      const validMembers = h.members.filter((m) => {
        if (!leagueSchoolIds.has(m.schoolId) || seenMembers.has(m.schoolId)) return false;
        seenMembers.add(m.schoolId);
        return true;
      }).slice(0, expectedMax);

      // Valida patronos comandantes
      const validPatronIds = h.commandingPatronIds.filter((pid) => {
        const p = state.patrons?.[pid];
        return Boolean(p && p.fortune > 0);
      });

      // Recalcula alinhamento e coesão com média ponderada exata
      const presRels = validMembers.map(
        (m) => council.president?.relationsBySchool?.[m.schoolId] ?? 65
      );
      const avgPresRel =
        presRels.length > 0
          ? Math.round(presRels.reduce((a, b) => a + b, 0) / presRels.length)
          : h.presidentAlignmentScore;
      const avgStanding =
        validMembers.length > 0
          ? Math.round(validMembers.reduce((a, m) => a + safeFinite(m.standing, 72), 0) / validMembers.length)
          : h.cohesion;
      const recomputedCohesion = clamp(Math.round(avgStanding * 0.72 + avgPresRel * 0.28), 35, 99);

      const changed =
        h.maxMembers !== expectedMax ||
        validMembers.length !== h.members.length ||
        validPatronIds.length !== h.commandingPatronIds.length ||
        Math.abs(h.cohesion - recomputedCohesion) >= 6 ||
        Math.abs(h.presidentAlignmentScore - avgPresRel) >= 6;

      if (changed) {
        council = {
          ...council,
          eliteHolding: {
            ...h,
            maxMembers: expectedMax,
            members: validMembers,
            commandingPatronIds: validPatronIds.length > 0 ? validPatronIds : h.commandingPatronIds,
            cohesion: recomputedCohesion,
            presidentAlignmentScore: clamp(avgPresRel, 25, 99),
            presidentAligned: avgPresRel >= 56,
          },
        };
        councils[leagueId] = council;
        corrections++;
      }
    }
  }

  return { councils, corrections };
}

// ============================================================================
// 6. Passo 5 — Calibração Estatística & Aritmética Exata da Apuração
// ============================================================================

/**
 * Audita 100% da aritmética de envelopes (descarte, validSum, finalTotalTenths),
 * corrige aglomerações artificiais de empate no topo (Z-score / dispersão saudável)
 * e preserva matematicamente a hierarquia Holding Secreta (incaíveis) > Não-Holding.
 */
export function calibrateDivisionResultsMathematically(
  results: SchoolParadeResult[],
  division: Division,
  schools: Record<string, School>,
  holdingMemberIds: Set<string>
): SchoolParadeResult[] {
  if (results.length === 0) return results;
  const reg = division.regulation;
  const working: SchoolParadeResult[] = results.map((r) => ({
    ...r,
    quesitos: { ...r.quesitos },
    incidents: [...r.incidents],
  }));

  const recalcRow = (row: SchoolParadeResult) => {
    let totalValid = 0;
    let totalDiscarded = 0;
    for (const qId of ALL_QUESITOS) {
      const q = row.quesitos[qId];
      if (!q) continue;
      const cleanRaw = q.scores.map((s) => ({
        judgeIndex: s.judgeIndex,
        value: Math.round(clamp(safeFinite(s.value, 98), 80, 100)),
        justification: s.justification,
        judgeArchetype: s.judgeArchetype,
      }));
      const recomputed = applyDiscardRule(cleanRaw, reg.discardRule);
      row.quesitos[qId] = {
        quesitoId: qId,
        scores: recomputed.scores,
        validSum: recomputed.validSum,
        discardedSum: recomputed.discardedSum,
      };
      totalValid += recomputed.validSum;
      totalDiscarded += recomputed.discardedSum;
    }
    const penSum = row.incidents.reduce((acc, inc) => acc + Math.round(safeFinite(inc.penaltyTenths, 0)), 0);
    row.totalValidTenths = totalValid;
    row.totalDiscardedTenths = totalDiscarded;
    row.totalPenaltyTenths = penSum;
    row.finalTotalTenths = totalValid + penSum;
  };

  // 6a. Garante consistência aritmética absoluta em todas as escolas
  for (const row of working) {
    recalcRow(row);
  }

  // 6b. Evita congestionamento irreal de escolas gabaritando nota máxima (ex.: 270,0) ou 3+ empatadas no 1º lugar
  const archetypeTrimOrder: Record<JudgeArchetype, number> = {
    tecnico_rigoroso: 0,
    sensivel_arquibancada: 1,
    tradicionalista: 2,
    alinhado_bastidores: 3,
  };

  const validJudgesPerQ =
    reg.discardRule === 'highest_and_lowest'
      ? Math.max(1, reg.judgeCount - 2)
      : reg.discardRule === 'lowest'
        ? Math.max(1, reg.judgeCount - 1)
        : reg.judgeCount;
  const maxPossibleTenths = ALL_QUESITOS.length * validJudgesPerQ * 100;

  const rankedPre = rankDivisionResults(working, reg, division.city, division.tier === 1, holdingMemberIds);
  const topScore = rankedPre[0]?.finalTotalTenths ?? 0;
  const tiedAtTop = rankedPre.filter((r) => r.finalTotalTenths === topScore);
  const isPerfectCongestion = topScore >= maxPossibleTenths && tiedAtTop.length >= 2;

  if (isPerfectCongestion || tiedAtTop.length >= 3) {
    // Mantém no máximo 1 escola no gabarito perfeito (270,0) ou até 2 disputando no décimo abaixo do teto,
    // ajustando -0,1 cirúrgico nas excedentes de menor mérito (respeitando proteção contra rebaixamento da Holding).
    const relSlots = Math.max(1, reg.relegationCount || 1);
    const nonHoldingAsc = rankedPre
      .filter((r) => !holdingMemberIds.has(r.schoolId))
      .map((r) => r.finalTotalTenths)
      .sort((a, b) => a - b);
    const dangerCeiling = nonHoldingAsc[Math.min(nonHoldingAsc.length - 1, relSlots - 1)] ?? 0;

    const orderedTied = [...tiedAtTop].sort((a, b) => {
      const sa = schools[a.schoolId];
      const sb = schools[b.schoolId];
      const meritA =
        (sa?.preparation.alegoriasProgress ?? 70) +
        (sa?.preparation.fantasiasProgress ?? 70) +
        (sa?.prestige ?? 70) * 1.2 +
        (sa?.historicalTitles ?? 0) * 3.5 +
        (sa?.community ?? 70) * 0.35 +
        (holdingMemberIds.has(a.schoolId) ? 14 : 0) +
        (a.judgingWeight?.overallIndex ?? 50) * 0.6;
      const meritB =
        (sb?.preparation.alegoriasProgress ?? 70) +
        (sb?.preparation.fantasiasProgress ?? 70) +
        (sb?.prestige ?? 70) * 1.2 +
        (sb?.historicalTitles ?? 0) * 3.5 +
        (sb?.community ?? 70) * 0.35 +
        (holdingMemberIds.has(b.schoolId) ? 14 : 0) +
        (b.judgingWeight?.overallIndex ?? 50) * 0.6;
      return meritB - meritA;
    });

    for (let i = 1; i < orderedTied.length; i++) {
      const target = working.find((w) => w.schoolId === orderedTied[i].schoolId);
      if (!target) continue;
      // Garante margem de segurança da Holding contra a zona de rebaixamento
      if (holdingMemberIds.has(target.schoolId) && target.finalTotalTenths - 1 <= dangerCeiling) {
        continue;
      }

      // Em congestionamento de nota máxima (270,0), reduz 1 ou 2 envelopes válidos da escola excedente
      // (com descarte 'lowest', baixar 1 de 4 notas 10,0 só afeta o descarte; para tirar 0,1 do total real precisa 2 notas 9,9 no quesito ou 1 em quesito que já tenha descarte < 10,0!)
      const beforeTotal = target.finalTotalTenths;
      let attempts = 0;
      while (target.finalTotalTenths >= beforeTotal && attempts < 2) {
        attempts++;
        let pick: { qId: QuesitoId; idx: number; key: number } | null = null;
        for (const qId of ALL_QUESITOS) {
          const q = target.quesitos[qId];
          if (!q) continue;
          const alreadyHasSubTen = q.scores.some((x) => x.value < 100);
          for (let j = 0; j < q.scores.length; j++) {
            const s = q.scores[j];
            if (s.discarded || s.value <= 96) continue;
            const archKey = s.judgeArchetype ? archetypeTrimOrder[s.judgeArchetype] : 1;
            // Prioriza quesito que já tem uma nota descartada < 10,0 (assim apenas 1 ajuste já reduz o total em -0,1!)
            const subTenBonus = alreadyHasSubTen ? 0 : 25;
            const key = subTenBonus + archKey * 10 + (100 - s.value);
            if (!pick || key < pick.key) {
              pick = { qId, idx: j, key };
            }
          }
        }
        if (!pick) break;
        const q = target.quesitos[pick.qId];
        const nextRaw = q.scores.map((s, idx) =>
          idx === pick!.idx
            ? {
                judgeIndex: s.judgeIndex,
                value: Math.max(90, s.value - 1),
                justification:
                  s.justification ??
                  'Detalhe fino de execução observado pela cabine técnica sob critério rigoroso.',
                judgeArchetype: s.judgeArchetype,
              }
            : {
                judgeIndex: s.judgeIndex,
                value: s.value,
                justification: s.justification,
                judgeArchetype: s.judgeArchetype,
              }
        );
        const recomputed = applyDiscardRule(nextRaw, reg.discardRule);
        target.quesitos[pick.qId] = {
          quesitoId: pick.qId,
          scores: recomputed.scores,
          validSum: recomputed.validSum,
          discardedSum: recomputed.discardedSum,
        };
        recalcRow(target);
      }
    }
  }

  // 6c. Eliminação cirúrgica de EMPATES ABSOLUTOS em qualquer posição da tabela:
  // Garante que nenhuma dupla de escolas chegue ao final da apuração com boletim 100% idêntico
  // (válidas, descartadas, 10,0 e penalidades iguais). Prioriza ajuste fino de -0,1 em uma nota
  // descartada/último quesito de desempate da escola de menor mérito, criando desempate autêntico nos envelopes!
  const toScoreComparable = (r: SchoolParadeResult) => {
    const quesitoValidSums: Partial<Record<QuesitoId, number>> = {};
    const quesitoDiscardedSums: Partial<Record<QuesitoId, number>> = {};
    let validTenCount = 0;
    let totalTenCount = 0;
    const sortedAllScores: number[] = [];
    for (const qId of ALL_QUESITOS) {
      const q = r.quesitos[qId];
      quesitoValidSums[qId] = q?.validSum ?? 0;
      quesitoDiscardedSums[qId] = q?.discardedSum ?? 0;
      if (q) {
        for (const sc of q.scores) {
          sortedAllScores.push(sc.value);
          if (sc.value >= 100) {
            totalTenCount += 1;
            if (!sc.discarded) validTenCount += 1;
          }
        }
      }
    }
    sortedAllScores.sort((x, y) => y - x);
    return {
      finalTotalTenths: r.finalTotalTenths,
      totalDiscardedTenths: r.totalDiscardedTenths,
      totalPenaltyTenths: r.totalPenaltyTenths,
      validTenCount,
      totalTenCount,
      sortedAllScores,
      quesitoValidSums,
      quesitoDiscardedSums,
    };
  };

  const computeMerit = (r: SchoolParadeResult): number => {
    const sc = schools[r.schoolId];
    return (
      (sc?.preparation.alegoriasProgress ?? 70) * 1.1 +
      (sc?.preparation.fantasiasProgress ?? 70) * 1.1 +
      (sc?.preparation.ensaiosCount ?? 5) * 4 +
      (sc?.prestige ?? 70) * 1.25 +
      (sc?.historicalTitles ?? 0) * 3.5 +
      (sc?.community ?? 70) * 0.4 +
      (r.judgingWeight?.overallIndex ?? 50) * 0.6
    );
  };

  const reverseTiebreakerOrder = [...reg.tiebreakerOrder].reverse();
  let guard = 0;
  while (guard < working.length * 4) {
    guard++;
    const currentRanked = rankDivisionResults(
      working,
      reg,
      division.city,
      division.tier === 1,
      holdingMemberIds
    );
    let resolvedAny = false;

    for (let i = 1; i < currentRanked.length; i++) {
      const prev = currentRanked[i - 1];
      const curr = currentRanked[i];
      if (prev.finalTotalTenths !== curr.finalTotalTenths) continue;

      const rawCmp = compareParadeResults(
        toScoreComparable(prev),
        toScoreComparable(curr),
        reg.tiebreakerOrder,
        division.city,
        { resolveAbsoluteTie: false }
      );
      if (rawCmp.diff !== 0) continue;

      // Empate absoluto detectado nos envelopes! Escolhe a escola de menor mérito para receber -0,1 cirúrgico
      // (respeitando precedência de membros da Holding quando aplicável)
      const prevHolding = holdingMemberIds.has(prev.schoolId);
      const currHolding = holdingMemberIds.has(curr.schoolId);
      const prevMerit = computeMerit(prev);
      const currMerit = computeMerit(curr);
      const loserId =
        prevHolding !== currHolding
          ? prevHolding
            ? curr.schoolId
            : prev.schoolId
          : prevMerit < currMerit
            ? prev.schoolId
            : curr.schoolId;
      const target = working.find((w) => w.schoolId === loserId);
      if (!target) continue;

      // Prioriza 1º baixar uma nota descartada inferior (mantendo emoção no total geral e respeitando Holding),
      // depois qualquer nota > 81 em quesitos no fim da ordem de desempate.
      let bestPick: { qId: QuesitoId; idx: number; key: number } | null = null;
      for (let qPos = 0; qPos < reverseTiebreakerOrder.length; qPos++) {
        const qId = reverseTiebreakerOrder[qPos];
        const q = target.quesitos[qId];
        if (!q || q.scores.length === 0) continue;
        const minVal = Math.min(...q.scores.map((x) => x.value));
        const isAllSame = q.scores.every((x) => x.value === q.scores[0].value);
        for (let j = 0; j < q.scores.length; j++) {
          const s = q.scores[j];
          if (s.value <= 81) continue;
          const archKey = s.judgeArchetype ? archetypeTrimOrder[s.judgeArchetype] : 1;
          const isLowestDiscarded = s.discarded && s.value === minVal;
          // Se todas são iguais (ex: 4x 10,0) ou já é a menor descartada, baixar 1 décimo muda o descarte sem mexer no total!
          const discardFriendlyBonus =
            isLowestDiscarded || (isAllSame && reg.discardRule !== 'none') ? 0 : 100;
          const key = discardFriendlyBonus + qPos * 12 + archKey * 3 + (100 - s.value);
          if (!bestPick || key < bestPick.key) {
            bestPick = { qId, idx: j, key };
          }
        }
      }

      if (bestPick) {
        const q = target.quesitos[bestPick.qId];
        const nextRaw = q.scores.map((s, idx) =>
          idx === bestPick!.idx
            ? {
                judgeIndex: s.judgeIndex,
                value: Math.max(90, s.value - 1),
                justification:
                  s.justification ??
                  'Detalhe fino de execução observado pela cabine técnica no critério de avaliação.',
                judgeArchetype: s.judgeArchetype,
              }
            : {
                judgeIndex: s.judgeIndex,
                value: s.value,
                justification: s.justification,
                judgeArchetype: s.judgeArchetype,
              }
        );
        const recomputed = applyDiscardRule(nextRaw, reg.discardRule);
        target.quesitos[bestPick.qId] = {
          quesitoId: bestPick.qId,
          scores: recomputed.scores,
          validSum: recomputed.validSum,
          discardedSum: recomputed.discardedSum,
        };
        recalcRow(target);
        resolvedAny = true;
        break;
      }
    }

    if (!resolvedAny) break;
  }

  return rankDivisionResults(working, reg, division.city, division.tier === 1, holdingMemberIds);
}

// ============================================================================
// 7. Orquestrador Principal do Super Sistema Matemático de Autocorreção
// ============================================================================

/**
 * Executa o ciclo completo de autocorreção matemática, homeostase econômica (PID),
 * equilíbrio competitivo (HHI/Gini/Logística) e integridade estrutural do motor.
 */
export function runMathematicalHomeostasis(
  state: GameState,
  context: HomeostasisPhaseContext
): HomeostasisRunReport {
  const month = clamp(Math.round(state.week || 1), 1, 12);
  const prevHomeo = state.mathHomeostasis ?? createInitialHomeostasisState(state.year, month);

  // Passo 1: Invariantes numéricos, unicidade de segmentos, patronos, liquidez de talentos e ordem de desfile
  const step1 = repairStructuralInvariants(state, context);
  let working: GameState = {
    ...state,
    schools: step1.schools,
    divisions: step1.divisions,
    professionals: step1.professionals,
    patrons: step1.patrons,
  };

  // Passo 2: Controlador PID Macroeconômico e de Aquecimento do Mercado de Segmentos
  const step2 = runPidEconomicHomeostasis(working, prevHomeo, context);
  working = {
    ...working,
    economy: step2.economy,
    staffMarketHeat: step2.staffMarketHeat,
  };

  // Passo 3: Homeostase Competitiva (HHI, Gini, Entropia, Ressaca de Hegemonia & Pacing Logístico CPU)
  const step3 = runCompetitiveHomeostasis(working, context);
  working = {
    ...working,
    schools: step3.schools,
  };

  // Passo 4: Coerência da Holding Secreta (9 vagas) e da Pirâmide de Rebaixamento Pós-Virada
  const step4 = reconcileHoldingAndCouncils(working);
  working = {
    ...working,
    councils: step4.councils,
  };
  working = syncAllDivisionsCompensatoryRelegation(working, { emitNews: false });

  const totalStepCorrections =
    step1.corrections + step2.corrections + step3.corrections + step4.corrections;

  const nextHomeo: MathHomeostasisState = {
    version: 1,
    lastRunYear: working.year,
    lastRunMonth: month,
    cyclesExecuted: prevHomeo.cyclesExecuted + 1,
    totalAutoCorrections: prevHomeo.totalAutoCorrections + totalStepCorrections,
    pidEconomicIntegral: step2.nextIntegral,
    pidLastEconomicError: step2.nextLastError,
    pidMarketHeatIntegral: step2.nextHeatIntegral,
    generatedTalentsCount: step1.nextTalentSerial,
    divisionMetrics: step3.divisionMetrics,
  };

  return {
    nextState: {
      ...working,
      mathHomeostasis: nextHomeo,
    },
    correctionsApplied: totalStepCorrections,
    talentsGenerated: step1.talentsGenerated,
  };
}

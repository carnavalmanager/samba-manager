/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CharacterCareerEntry,
  Division,
  GameState,
  MarketNewsItem,
  QuadraProfile,
  School,
  SchoolSizeTier,
} from '../types/carnaval';
import {
  collectGlobalUsedEnredoKeys,
  collectGlobalUsedSubjectKeys,
  generateSambaCandidates,
  getDivisionEnredoCategoryCounts,
  normalizeEnredoTitleKey,
  pickUniqueCpuEnredo,
} from '../data/enredos';
import { getEconomyState } from './economy';
import {
  computeMonthlySocioRevenue,
  getAvailableSponsorOffers,
  getDynamicBankOffer,
  getSchoolInfrastructure,
  REAL_BRAZILIAN_BANKS,
  takeBankLoan,
  upgradeSchoolInfrastructure,
} from './finance';
import { paySchoolCaixinha } from './leagueFund';

/**
 * Flags binárias (32-bit bitmask) usadas pelo Motor Binário com IA
 * para avaliar e executar decisões autônomas de todas as agremiações
 * em tempo O(1) via operações bit-a-bit.
 */
export const AI_FLAG = {
  HAS_PATRON: 1 << 0,
  HAS_SPONSORS: 1 << 1,
  FULL_SPONSORS: 1 << 2,
  IN_DEBT: 1 << 3,
  FINANCIAL_CRISIS: 1 << 4,
  LOW_BUDGET: 1 << 5,
  RICH_BUDGET: 1 << 6,
  LARGE_QUADRA: 1 << 7,
  SOCIO_ACTIVE: 1 << 8,
  TOP_TIER: 1 << 9,
  HIGH_COMMUNITY: 1 << 10,
  HIGH_PRESTIGE: 1 << 11,
  PARADE_READY: 1 << 12,
  NEEDS_SPONSOR: 1 << 13,
  NEEDS_LOAN: 1 << 14,
  CAN_UPGRADE_QUADRA: 1 << 15,
  CAN_UPGRADE_SOCIO: 1 << 16,
  LEAGUE_HEAVYWEIGHT: 1 << 17,
} as const;

const FLAG_LABELS: Array<{ bit: number; label: string }> = [
  { bit: AI_FLAG.LEAGUE_HEAVYWEIGHT, label: 'Peso Pesado na Liga' },
  { bit: AI_FLAG.HAS_PATRON, label: 'Apadrinhada por Patrono' },
  { bit: AI_FLAG.FULL_SPONSORS, label: 'Cotas de Patrocínio Lotadas' },
  { bit: AI_FLAG.HAS_SPONSORS, label: 'Patrocínio Ativo' },
  { bit: AI_FLAG.LARGE_QUADRA, label: 'Quadra de Grande Porte' },
  { bit: AI_FLAG.SOCIO_ACTIVE, label: 'Sócio-Torcedor Ativo' },
  { bit: AI_FLAG.RICH_BUDGET, label: 'Caixa Superavitário' },
  { bit: AI_FLAG.IN_DEBT, label: 'Empréstimo Bancário Ativo' },
  { bit: AI_FLAG.LOW_BUDGET, label: 'Caixa Apertado' },
  { bit: AI_FLAG.FINANCIAL_CRISIS, label: 'Crise Financeira' },
  { bit: AI_FLAG.NEEDS_SPONSOR, label: 'IA: Buscando Patrocinador' },
  { bit: AI_FLAG.NEEDS_LOAN, label: 'IA: Avaliando Crédito' },
  { bit: AI_FLAG.CAN_UPGRADE_QUADRA, label: 'IA: Planejando Reforma' },
];

const CUSTOM_QUADRA_NAMES: Record<string, string> = {
  rj_mangueira: 'Palácio do Samba (Mangueira)',
  rj_portela: 'Portelão — Quadra de Madureira',
  rj_salgueiro: 'Quadra do Salgueiro (Silva Teles)',
  rj_beija_flor: 'Quadra da Beija-Flor (Nilópolis)',
  rj_viradouro: 'Quadra do Viradouro (Barreto)',
  rj_imperatriz: 'Quadra da Imperatriz (Ramos)',
  rj_vila_isabel: 'Quadra da Vila Isabel (Boulevard 28)',
  rj_grande_rio: 'Quadra da Grande Rio (Duque de Caxias)',
  rj_mocidade: 'Quadra da Mocidade (Av. Brasil)',
  rj_unidos_tijuca: 'Quadra da Tijuca (Santo Cristo)',
  rj_tuiuti: 'Quadra do Tuiuti (São Cristóvão)',
  rj_uniao_marica: 'Quadra da União de Maricá',
  rj_imperio_serrano: 'Quadra do Império Serrano (Madureira)',
  sp_mocidade_alegre: 'Arena Morada do Samba (Limão)',
  sp_vai_vai: 'Quadra do Vai-Vai (Bela Vista)',
  sp_gavioes: 'Quadra dos Gaviões da Fiel (Bom Retiro)',
  sp_dragoes_real: 'Caverna do Dragão (Vila Anastácio)',
  sp_tatuape: 'Quadra do Tatuapé (Melo Peixoto)',
  sp_mancha_verde: 'Quadra da Mancha Verde (Barra Funda)',
  sp_rosas_ouro: 'Roseira — Quadra da Freguesia do Ó',
  sp_imperio_cv: 'Quadra do Tigre (Casa Verde)',
  sp_aguia_ouro: 'Quadra da Águia de Ouro (Pompeia)',
};

function roundHundred(n: number): number {
  return Math.round(n / 100) * 100;
}

function roundThousand(n: number): number {
  return Math.round(n / 1000) * 1000;
}

/**
 * Codifica o estado de uma escola em um inteiro binário sem sinal de 32 bits.
 */
export function encodeSchoolBitmask(school: School, div: Division | undefined, year: number): number {
  const infra = getSchoolInfrastructure(school);
  const activeSponsors = (school.sponsors ?? []).filter((s) => s.endYear >= year);
  const activeLoans = (school.loans ?? []).filter((l) => l.remainingBalance > 0 && l.yearsRemaining > 0);
  const tier = div?.tier ?? 3;
  const rev = Math.max(100_000, school.annualRevenue);

  let mask = 0;
  if (school.patronId) mask |= AI_FLAG.HAS_PATRON;
  if (activeSponsors.length > 0) mask |= AI_FLAG.HAS_SPONSORS;
  if (activeSponsors.length >= 3) mask |= AI_FLAG.FULL_SPONSORS;
  if (activeLoans.length > 0) mask |= AI_FLAG.IN_DEBT;
  if (school.financialCrisis && !school.financialCrisis.settled) mask |= AI_FLAG.FINANCIAL_CRISIS;
  if (school.budget < rev * 0.25) mask |= AI_FLAG.LOW_BUDGET;
  if (school.budget > rev * 1.15) mask |= AI_FLAG.RICH_BUDGET;
  if (infra.quadraLevel >= 4 || (tier === 1 && infra.quadraLevel >= 3)) mask |= AI_FLAG.LARGE_QUADRA;
  if (infra.socioTorcedorLevel >= 1) mask |= AI_FLAG.SOCIO_ACTIVE;
  if (tier === 1) mask |= AI_FLAG.TOP_TIER;
  if (school.community >= 80) mask |= AI_FLAG.HIGH_COMMUNITY;
  if (school.prestige >= 80) mask |= AI_FLAG.HIGH_PRESTIGE;
  if (
    school.preparation.alegoriasProgress >= 75 &&
    school.preparation.fantasiasProgress >= 75 &&
    school.preparation.ensaiosCount >= 4
  ) {
    mask |= AI_FLAG.PARADE_READY;
  }
  if (activeSponsors.length < 3 && (school.budget < rev * 0.9 || tier <= 2)) {
    mask |= AI_FLAG.NEEDS_SPONSOR;
  }
  if (school.budget < 0 && activeLoans.length < 2) {
    mask |= AI_FLAG.NEEDS_LOAN;
  }
  if (infra.quadraLevel < 5 && school.budget > rev * 0.72) {
    mask |= AI_FLAG.CAN_UPGRADE_QUADRA;
  }
  if (infra.socioTorcedorLevel < 5 && school.budget > rev * 0.55) {
    mask |= AI_FLAG.CAN_UPGRADE_SOCIO;
  }
  if (
    (school.historicalTitles >= 3 || (tier === 1 && school.prestige >= 82)) &&
    (infra.quadraLevel >= 3 || Boolean(school.patronId) || activeSponsors.length >= 2)
  ) {
    mask |= AI_FLAG.LEAGUE_HEAVYWEIGHT;
  }

  return mask >>> 0;
}

export function decodeBitmaskLabels(mask: number): string[] {
  const out: string[] = [];
  for (const item of FLAG_LABELS) {
    if ((mask & item.bit) !== 0) {
      out.push(item.label);
    }
  }
  return out;
}

export function formatBitmaskBinary(mask: number): string {
  return '0b' + (mask >>> 0).toString(2).padStart(18, '0');
}

/**
 * Calcula o perfil completo da Quadra de qualquer escola (jogador ou IA),
 * definindo capacidade, arrecadação total, porte (Grande..Pequena),
 * impacto no peso político na liga e bônus no desenvolvimento do desfile.
 */
export function computeQuadraProfile(
  school: School,
  div: Division | undefined,
  year: number
): QuadraProfile {
  const infra = getSchoolInfrastructure(school);
  const tier = div?.tier ?? 3;
  const activeSponsors = (school.sponsors ?? []).filter((s) => s.endYear >= year);

  // Capacidade da quadra (pessoas): escala por divisão + nível da quadra + comunidade
  const baseByTier =
    tier === 1 ? 3200 : tier === 2 ? 1900 : tier === 3 ? 1100 : tier === 4 ? 700 : 450;
  const levelMult = 0.72 + infra.quadraLevel * 0.38; // 1.10x .. 2.62x
  const communityMult = 0.78 + (school.community / 100) * 0.52;
  const capacity = Math.max(
    350,
    Math.min(14000, roundHundred(baseByTier * levelMult * communityMult))
  );

  // Sócio-torcedor
  const socioMembers =
    infra.socioTorcedorLevel <= 0
      ? 0
      : Math.max(
          80,
          Math.round(
            infra.socioMembers > 0
              ? infra.socioMembers
              : capacity * (0.14 + infra.socioTorcedorLevel * 0.14)
          )
        );
  const socioMonthlyRevenue = div ? computeMonthlySocioRevenue(school, div) : 0;
  const socioAnnualRevenue = socioMonthlyRevenue * 12;
  const socioMonthlyFee =
    socioMembers > 0 ? Math.max(15, Math.round(socioMonthlyRevenue / socioMembers)) : 0;

  // Bilheteria de ensaios, feijoadas e eliminatórias (baseada em lotação × eventos/ano)
  const eventsPerYear = 18 + infra.quadraLevel * 4 + Math.min(12, school.preparation.ensaiosCount);
  const avgOccupancy = Math.min(0.95, 0.36 + (school.community / 100) * 0.44 + (school.prestige / 100) * 0.14);
  const ticketPrice = tier === 1 ? 52 : tier === 2 ? 34 : tier === 3 ? 22 : 14;
  const ticketAnnualRevenue = roundThousand(capacity * avgOccupancy * ticketPrice * eventsPerYear * 0.42);

  // Bar, mesas e camarotes da quadra
  const barCamaroteAnnualRevenue = roundThousand(ticketAnnualRevenue * (0.48 + infra.quadraLevel * 0.08));

  // Patrocínios exibidos na quadra
  const sponsorAnnualRevenue = activeSponsors.reduce((acc, s) => acc + s.annualValue, 0);

  // Subvenção pública anual
  const subsidyAnnualRevenue = school.lastSubsidy?.totalAmount ?? 0;

  const totalAnnualQuadraRevenue =
    socioAnnualRevenue +
    ticketAnnualRevenue +
    barCamaroteAnnualRevenue +
    sponsorAnnualRevenue +
    subsidyAnnualRevenue;

  // Score de porte da escola (0..100) influenciado diretamente pela quadra, sócios, marcas, patrono e comunidade
  const capScore = Math.min(28, (capacity / 9000) * 28);
  const socioScore = Math.min(18, infra.socioTorcedorLevel * 3.2 + Math.min(2, socioMembers / 4000));
  const sponsorScore = Math.min(18, activeSponsors.length * 5.2 + (sponsorAnnualRevenue > 2_000_000 ? 2.4 : 0));
  const prestigeCommScore = Math.min(22, ((school.prestige + school.community) / 200) * 22);
  const titlesScore = Math.min(8, school.historicalTitles * 0.9 + school.accessTitles * 0.35);
  const patronScore = school.patronId ? 6 : 0;
  const crisisPenalty = school.financialCrisis && !school.financialCrisis.settled ? -8 : 0;

  const sizeScore = Math.max(
    12,
    Math.min(100, Math.round(capScore + socioScore + sponsorScore + prestigeCommScore + titlesScore + patronScore + crisisPenalty))
  );

  let sizeTier: SchoolSizeTier;
  if (sizeScore >= 84) sizeTier = 'Gigante';
  else if (sizeScore >= 70) sizeTier = 'Grande';
  else if (sizeScore >= 56) sizeTier = 'Média-Grande';
  else if (sizeScore >= 42) sizeTier = 'Média';
  else if (sizeScore >= 28) sizeTier = 'Emergente';
  else sizeTier = 'Pequena';

  // Peso político na liga (-8 a +18) e bônus no desenvolvimento do desfile (-6% a +22%)
  const leagueWeightBonus = Math.round(((sizeScore - 42) / 58) * 18);
  const paradeDevBonusPct = Math.round(((sizeScore - 38) / 62) * 22);

  const mask = encodeSchoolBitmask(school, div, year);

  return {
    schoolId: school.id,
    quadraName: CUSTOM_QUADRA_NAMES[school.id] ?? `Quadra da ${school.shortName} (${school.neighborhood})`,
    capacity,
    quadraLevel: infra.quadraLevel,
    barracaoLevel: infra.barracaoLevel,
    socioLevel: infra.socioTorcedorLevel,
    socioMembers,
    socioMonthlyFee,
    socioMonthlyRevenue,
    socioAnnualRevenue,
    ticketAnnualRevenue,
    barCamaroteAnnualRevenue,
    sponsorAnnualRevenue,
    subsidyAnnualRevenue,
    totalAnnualQuadraRevenue,
    sizeScore,
    sizeTier,
    leagueWeightBonus,
    paradeDevBonusPct,
    aiBitmask: mask,
    aiActiveFlags: decodeBitmaskLabels(mask),
  };
}

/**
 * Executa um pulso mensal do Motor Binário com IA para TODAS as escolas geridas pela CPU:
 * - Usa Uint32Array para empacotar bitmasks de todas as escolas
 * - Busca patrocínios de grandes marcas reais
 * - Faz empréstimos bancários quando está no vermelho
 * - Reforma quadra / barracão / expande sócio-torcedor quando há superávit
 * - Atualiza o peso político da escola na liga conforme o porte da quadra
 * - Aplica bônus de arrecadação da quadra (bilheteria/bar mensal)
 */
export function runMonthlyBinaryAiTick(state: GameState, monthIndex: number): GameState {
  const playerManagedId =
    !state.directorMode &&
    !state.presidency?.councilOppositionMode &&
    state.playerSchoolId
      ? state.playerSchoolId
      : null;
  const schoolIds = Object.keys(state.schools);
  const bitmasks = new Uint32Array(schoolIds.length);

  let nextState = state;

  for (let i = 0; i < schoolIds.length; i++) {
    const id = schoolIds[i];
    const s = nextState.schools[id];
    const div = nextState.divisions[s.divisionId];
    bitmasks[i] = encodeSchoolBitmask(s, div, nextState.year);
  }

  const econ = getEconomyState(nextState);
  const isInflationCrisis = econ.regime === 'crise';
  const isHighInflation = econ.regime === 'alta' || isInflationCrisis;
  const isFavorableEconomy = econ.regime === 'deflacao' || econ.regime === 'estavel';

  // 1. Arrecadação mensal da quadra (bilheteria de ensaios + bar/camarotes) para TODAS as escolas (inclusive jogador!)
  const updatedSchools: Record<string, School> = { ...nextState.schools };
  const addedAiNews: MarketNewsItem[] = [];
  const newlyRetiredKeys: string[] = [];
  const usedGlobalEnredoKeys = collectGlobalUsedEnredoKeys(
    updatedSchools,
    nextState.retiredEnredoTitles
  );
  const subjectCtx = collectGlobalUsedSubjectKeys(
    updatedSchools,
    nextState.retiredSubjectKeys
  );

  // Indexa OVR de intérprete e mestre de bateria por escola para disputas realistas de samba da IA
  const staffBySchool = new Map<string, { interprete: number; bateria: number; carnavalesco: number }>();
  for (const pro of Object.values(nextState.professionals)) {
    if (!pro.schoolId) continue;
    const entry = staffBySchool.get(pro.schoolId) ?? { interprete: 65, bateria: 65, carnavalesco: 65 };
    if (pro.role === 'interprete') entry.interprete = pro.overall;
    if (pro.role === 'mestre_bateria') entry.bateria = pro.overall;
    if (pro.role === 'carnavalesco') entry.carnavalesco = pro.overall;
    staffBySchool.set(pro.schoolId, entry);
  }

  for (let i = 0; i < schoolIds.length; i++) {
    const id = schoolIds[i];
    const s = updatedSchools[id];
    const div = nextState.divisions[s.divisionId];
    const profile = computeQuadraProfile(s, div, nextState.year);

    // Meses de ensaio (Jul..Fev) rendem mais bilheteria/bar que Mar..Jun
    // Em crise inflacionária, consumo popular cai levemente na bilheteria
    const demandFactor = isInflationCrisis ? 0.84 : isHighInflation ? 0.93 : isFavorableEconomy ? 1.07 : 1.0;
    const seasonFactor = monthIndex >= 5 ? 1.15 : 0.6;
    const monthlyQuadraNet = roundThousand(
      ((profile.ticketAnnualRevenue + profile.barCamaroteAnnualRevenue) / 12) *
        seasonFactor *
        0.28 *
        demandFactor *
        (1 + (econ.priceIndex - 1) * 0.4)
    );

    // Ajusta sutilmente influência política na direção do porte da quadra
    const targetInf = Math.max(
      18,
      Math.min(99, Math.round(s.prestige * 0.6 + s.community * 0.25 + profile.leagueWeightBonus + (s.patronId ? 8 : 0)))
    );
    const curInf = s.politicalInfluence ?? 55;
    const nudgedInf =
      monthIndex === 3 || monthIndex === 6 || monthIndex === 9
        ? Math.max(15, Math.min(100, curInf + Math.sign(targetInf - curInf)))
        : curInf;

    let prep = s.preparation;
    let nextBudget = s.budget + monthlyQuadraNet;

    // 1a. Meses 3..4 (Maio/Junho): Escolas IA recém-eleitas ou de elite podem lançar revisão/apresentação de enredo inédito
    if (
      (monthIndex === 3 || monthIndex === 4) &&
      id !== playerManagedId &&
      s.presidentTermStartYear === nextState.year &&
      Math.random() < 0.22
    ) {
      if (prep.enredo?.title) {
        newlyRetiredKeys.push(prep.enredo.title);
      }
      const divInfo = getDivisionEnredoCategoryCounts(updatedSchools, s.divisionId, s.id);
      const freshEnredo = pickUniqueCpuEnredo(
        s,
        nextState.year,
        i + monthIndex * 31,
        usedGlobalEnredoKeys,
        div.tier,
        {
          activeSubjectKeys: subjectCtx.activeThisSeason,
          retiredSubjectKeys: subjectCtx.recentRetired,
          divisionCategoryCounts: divInfo.counts,
          divisionSize: divInfo.divisionSize,
        }
      );
      const freshSambas = generateSambaCandidates(
        s.id,
        nextState.year,
        s.community,
        div.tier,
        monthIndex * 17,
        freshEnredo
      );
      prep = {
        ...prep,
        enredo: freshEnredo,
        sambaCandidates: freshSambas,
        samba: freshSambas[0] ?? prep.samba,
      };
      if (div.tier <= 2 && addedAiNews.length < 3) {
        addedAiNews.push({
          id: `news_enr_pres_${nextState.year}_m${monthIndex}_${s.id}`,
          year: nextState.year,
          city: s.city,
          type: 'regulation',
          headline: `Nova gestão da ${s.shortName} lança enredo oficial para ${nextState.year}`,
          detail: `"${freshEnredo.title}" — diretoria de ${s.presidentName ?? 'situação'} aposta em projeto ${freshEnredo.category} na avenida.`,
        });
      }
    }

    // 1b. Meses 6..8 (Agosto–Outubro): Disputa viva de Samba-Enredo nas quadras IA!
    if (
      monthIndex >= 6 &&
      monthIndex <= 8 &&
      id !== playerManagedId &&
      prep.enredo &&
      prep.sambaCandidates.length > 0 &&
      (monthIndex === 7 ? Math.random() < 0.45 : Math.random() < 0.28)
    ) {
      const st = staffBySchool.get(s.id) ?? { interprete: 65, bateria: 65, carnavalesco: 65 };
      const isUrgent =
        s.lastSeasonMovement === 'promoted' ||
        s.lastRank <= 4 ||
        (div.regulation.compensatoryRelegationAdded ?? 0) > 0;
      const activeEnredo = prep.enredo;
      const scored = [...prep.sambaCandidates].sort((a, b) => {
        const scoreOne = (c: typeof a) => {
          const vocalFit = c.melodia * (0.9 + st.interprete / 220);
          const quadraFit = c.empolgacaoQuadra * (0.9 + (st.bateria + s.community) / 360);
          const textFit =
            c.letra *
            (activeEnredo.category === 'historico' || activeEnredo.category === 'homenagem' ? 1.15 : 1.0);
          const affordable = nextBudget - c.custoApoio > s.annualRevenue * (isUrgent ? 0.08 : 0.18);
          return vocalFit + quadraFit + textFit + (affordable ? 12 : -35);
        };
        return scoreOne(b) - scoreOne(a);
      });
      const winner = scored[0];
      if (winner && (!prep.samba || winner.id !== prep.samba.id)) {
        const diffCost = Math.max(0, winner.custoApoio - (prep.samba?.custoApoio ?? 0));
        if (nextBudget - diffCost > s.annualRevenue * 0.05) {
          nextBudget -= diffCost;
          prep = { ...prep, samba: winner };
          if (div.tier <= 2 && addedAiNews.length < 3) {
            addedAiNews.push({
              id: `news_samba_ai_${nextState.year}_m${monthIndex}_${s.id}`,
              year: nextState.year,
              city: s.city,
              type: 'regulation',
              headline: `Final de samba na ${s.shortName}: parceria de ${winner.composers} vence na quadra`,
              detail: `Com melodia ${winner.melodia} e empolgação ${winner.empolgacaoQuadra}, obra defenderá "${activeEnredo.title}".`,
            });
          }
        }
      }
    }

    // 1c. Desenvolvimento intenso e competitivo de desfile nas escolas CPU (mês 5..11)
    if (monthIndex >= 5 && monthIndex <= 11 && id !== playerManagedId) {
      const hasRichCash = nextBudget > s.annualRevenue * (isInflationCrisis ? 0.72 : 0.42);
      const hasSponsorObjectives = (s.sponsors ?? []).some(
        (sp) => sp.endYear >= nextState.year && (sp.objectives?.length ?? 0) > 0
      );
      const isCrisisSchool = Boolean(s.financialCrisis && !s.financialCrisis.settled);
      const isExpandedCutZone = (div.regulation.compensatoryRelegationAdded ?? 0) > 0;
      const isTitleContender = s.lastRank <= 4 || s.prestige >= 76;
      const isSurvivalUrgent =
        isExpandedCutZone &&
        (s.lastSeasonMovement === 'promoted' ||
          s.lastRank >= Math.max(4, (div.regulation.relegationCutoffRank ?? div.regulation.targetSchoolCount) - 2));

      const topTiebreakers = div.regulation.tiebreakerOrder.slice(0, 2);
      const visualTiebreaker =
        topTiebreakers.includes('alegorias') ||
        topTiebreakers.includes('fantasias') ||
        topTiebreakers.includes('enredo');
      const floorTiebreaker =
        topTiebreakers.includes('harmonia') ||
        topTiebreakers.includes('evolucao') ||
        topTiebreakers.includes('bateria') ||
        topTiebreakers.includes('samba_enredo');

      let bonusStep = profile.paradeDevBonusPct > 2 ? Math.max(1, Math.round(profile.paradeDevBonusPct / 8)) : 0;
      if (
        hasRichCash &&
        !isCrisisSchool &&
        (div.tier <= 3 || hasSponsorObjectives || isTitleContender || isSurvivalUrgent || s.lastSeasonMovement === 'promoted')
      ) {
        // Escola competitiva/rica ou ameaçada pela zona de corte injeta caixa agressivo no barracão
        const investCost = roundThousand(Math.min(nextBudget * 0.095, s.annualRevenue * 0.068 * econ.priceIndex));
        if (investCost > 0 && nextBudget - investCost > s.annualRevenue * 0.12) {
          nextBudget -= investCost;
          bonusStep += (isFavorableEconomy ? 5 : isInflationCrisis ? 2 : 4) + (visualTiebreaker ? 2 : 0);
        }
      } else if (isInflationCrisis && nextBudget < s.annualRevenue * 0.16) {
        bonusStep = Math.max(0, bonusStep - 1);
      }

      const ensaioChance =
        (isSurvivalUrgent || isTitleContender ? 0.8 : hasRichCash || s.community >= 74 ? 0.6 : 0.34) +
        (floorTiebreaker ? 0.12 : 0);
      let ensaioBoost = 0;
      if (monthIndex >= 7 && prep.ensaiosCount < 12 && Math.random() < Math.min(0.95, ensaioChance)) {
        ensaioBoost =
          monthIndex >= 10 &&
          prep.ensaiosCount < 9 &&
          (isTitleContender || isSurvivalUrgent || floorTiebreaker)
            ? 2
            : 1;
      }

      if (bonusStep > 0 || ensaioBoost > 0) {
        prep = {
          ...prep,
          alegoriasProgress: Math.min(100, prep.alegoriasProgress + bonusStep),
          fantasiasProgress: Math.min(100, prep.fantasiasProgress + bonusStep + (isSurvivalUrgent || visualTiebreaker ? 1 : 0)),
          ensaiosCount: Math.min(12, prep.ensaiosCount + ensaioBoost),
        };
      }
    }

    updatedSchools[id] = {
      ...s,
      budget: nextBudget,
      politicalInfluence: nudgedInf,
      preparation: prep,
    };
  }
  const mergedRetired =
    newlyRetiredKeys.length > 0
      ? Array.from(
          new Set([
            ...newlyRetiredKeys.map((t) => normalizeEnredoTitleKey(t)).filter(Boolean),
            ...(nextState.retiredEnredoTitles ?? []),
          ])
        ).slice(0, 15_000)
      : nextState.retiredEnredoTitles;
  nextState = {
    ...nextState,
    schools: updatedSchools,
    retiredEnredoTitles: mergedRetired,
    news: addedAiNews.length > 0 ? [...addedAiNews, ...nextState.news].slice(0, 60) : nextState.news,
  };

  // 2. Decisões autônomas intensas das escolas CPU guiadas pelos bitmasks e pelo cenário inflacionário
  // (Patrocínios chegam exclusivamente via propostas do mercado em processMonthlySponsorProposals!)
  let upgradeActions = 0;
  let loanActions = 0;

  const sortedBanks = [...REAL_BRAZILIAN_BANKS].sort((a, b) => a.interestRatePct - b.interestRatePct);

  for (let i = 0; i < schoolIds.length; i++) {
    const id = schoolIds[i];
    if (id === playerManagedId) continue;
    const mask = bitmasks[i];
    const s = nextState.schools[id];
    const div = nextState.divisions[s.divisionId];
    if (!s || !div) continue;

    // Reforma de barracão, quadra ou expansão de sócio-torcedor (consciente da inflação, caixinha reajustada, adaptação de acesso e sobrevivência pós-virada!)
    const divFund = nextState.divisionFunds?.[div.id];
    const pendingOb = divFund?.obligations?.[id];
    const unpaidCaixinha =
      pendingOb && pendingOb.status !== 'paid'
        ? Math.max(0, pendingOb.amountDue - pendingOb.amountPaid)
        : 0;
    const upcomingHikeBuffer =
      divFund && divFund.nextAdjustmentYear && divFund.nextAdjustmentYear - nextState.year <= 1
        ? Math.round((divFund.annualCostPerSchool ?? 0) * 0.35)
        : 0;
    const freeBudgetAfterCaixinha = s.budget - unpaidCaixinha - upcomingHikeBuffer;

    const canSpendOnInfra =
      freeBudgetAfterCaixinha > s.annualRevenue * 0.18 &&
      (!isInflationCrisis || freeBudgetAfterCaixinha > s.annualRevenue * 0.95);
    const isAdaptingNewcomer = Boolean(s.promotionAdaptation && !s.promotionAdaptation.settled);
    const isClimbingSmall =
      s.lastSeasonMovement === 'promoted' ||
      isAdaptingNewcomer ||
      (s.prestige < 72 && (s.infrastructure?.socioTorcedorLevel ?? 0) < 2);
    const baseUpgradeChance = isFavorableEconomy ? 0.24 : isHighInflation ? 0.08 : 0.16;
    const upgradeChance = isClimbingSmall ? baseUpgradeChance + 0.1 : baseUpgradeChance;
    if (
      canSpendOnInfra &&
      upgradeActions < 16 &&
      (mask & (AI_FLAG.CAN_UPGRADE_QUADRA | AI_FLAG.CAN_UPGRADE_SOCIO | AI_FLAG.RICH_BUDGET)) !== 0 &&
      Math.random() < upgradeChance
    ) {
      const infra = getSchoolInfrastructure(s);
      let kind: 'barracao' | 'quadra' | 'socio' = 'quadra';
      if (infra.socioTorcedorLevel < 5 && (mask & AI_FLAG.CAN_UPGRADE_SOCIO) !== 0 && infra.socioTorcedorLevel <= infra.quadraLevel) {
        kind = 'socio';
      } else if (infra.barracaoLevel < 5 && freeBudgetAfterCaixinha > s.annualRevenue * 0.72 && infra.barracaoLevel < infra.quadraLevel) {
        kind = 'barracao';
      } else if (infra.quadraLevel < 5 && (mask & AI_FLAG.CAN_UPGRADE_QUADRA) !== 0) {
        kind = 'quadra';
      } else if (infra.barracaoLevel < 5) {
        kind = 'barracao';
      }
      const res = upgradeSchoolInfrastructure(nextState, id, kind);
      if (res.ok) {
        nextState = res.nextState;
        upgradeActions++;
      }
    }

    // Empréstimo bancário real (dinâmico com juros da inflação):
    // IA contrata crédito para sair do vermelho, quitar caixinha sob risco de crise ou acelerar barracão na reta final!
    const activeLoanCount = (s.loans ?? []).filter((l) => l.remainingBalance > 0).length;
    const needsCashForCaixinha =
      (monthIndex === 5 || monthIndex === 6) &&
      unpaidCaixinha > 0 &&
      s.budget < unpaidCaixinha + s.annualRevenue * 0.05;
    const needsCashForBarracaoPush =
      monthIndex >= 8 &&
      monthIndex <= 11 &&
      s.budget < s.annualRevenue * 0.18 &&
      (s.lastRank <= 4 || s.lastSeasonMovement === 'promoted' || div.tier <= 2) &&
      !isInflationCrisis;
    const wantsLoan =
      (mask & AI_FLAG.NEEDS_LOAN) !== 0 || needsCashForCaixinha || needsCashForBarracaoPush;

    if (loanActions < 14 && activeLoanCount < 2 && wantsLoan) {
      const dynamicBanks = REAL_BRAZILIAN_BANKS.map((b) => getDynamicBankOffer(b, econ, s)).sort(
        (a, b) => a.effectiveInterestRatePct - b.effectiveInterestRatePct
      );
      const bestBank = dynamicBanks[Math.floor(Math.random() * Math.min(2, dynamicBanks.length))];
      const rateAcceptable =
        (mask & AI_FLAG.NEEDS_LOAN) !== 0 ||
        needsCashForCaixinha ||
        bestBank.effectiveInterestRatePct <= 21.5;
      const attemptChance =
        (mask & AI_FLAG.NEEDS_LOAN) !== 0
          ? 0.56
          : needsCashForCaixinha
            ? 0.64
            : 0.28;

      if (bestBank && rateAcceptable && Math.random() < attemptChance) {
        const needed = Math.max(
          roundThousand(s.annualRevenue * 0.22),
          Math.max(0, -s.budget) + unpaidCaixinha + roundThousand(s.annualRevenue * 0.16)
        );
        const res = takeBankLoan(
          nextState,
          id,
          bestBank.bankName,
          needed,
          Math.min(3, bestBank.effectiveMaxTermYears),
          { isAi: true }
        );
        if (res.ok) {
          nextState = res.nextState;
          loanActions++;
        }
      }
    }

    // Regularização proativa da caixinha atrasada: se a escola CPU entrou em crise mas recuperou caixa,
    // quita a pendência antes do Carnaval para reduzir pela metade o atraso no barracão!
    const refreshedSchool = nextState.schools[id];
    const fundOb = nextState.divisionFunds?.[div.id]?.obligations?.[id];
    if (
      monthIndex >= 7 &&
      refreshedSchool?.financialCrisis &&
      !refreshedSchool.financialCrisis.settled &&
      fundOb &&
      fundOb.status === 'defaulted' &&
      refreshedSchool.budget >= fundOb.amountDue + fundOb.fineAmount + refreshedSchool.annualRevenue * 0.08 &&
      Math.random() < 0.82
    ) {
      const paid = paySchoolCaixinha(nextState, id);
      if (paid.ok) {
        nextState = paid.nextState;
      }
    }
  }

  return nextState;
}

/**
 * Dinâmica de IA na virada de temporada:
 * - Carnavalescos renomados geridos pela IA podem se eleger presidentes de escola
 * - Ex-presidentes de escolas geridas pela IA podem ser convidados para atuar como carnavalescos
 * Registra tudo em `aiCharacterHistory` e no feed de notícias.
 */
export function runAiCareerCrossovers(state: GameState): GameState {
  // Funções de Carnavalesco e Presidente são estritamente separadas no jogo.
  return state;
}

/**
 * Garante que todas as escolas CPU já comecem a temporada de 2027 com dinâmica
 * inicial de patrocinadores reais (sem deixar o mundo vazio no primeiro dia).
 */
export function seedInitialAiQuadraDynamics(state: GameState): GameState {
  let nextState = state;
  const playerId = !state.directorMode ? state.playerSchoolId : null;
  for (const s of Object.values(state.schools)) {
    if (s.id === playerId) continue;
    if ((s.sponsors?.length ?? 0) > 0) continue;
    const div = state.divisions[s.divisionId];
    if (!div) continue;
    const chance = div.tier === 1 ? 0.68 : div.tier === 2 ? 0.42 : div.tier === 3 ? 0.24 : 0.14;
    if (Math.random() > chance) continue;
    const offers = getAvailableSponsorOffers(s, div, state.year);
    if (offers.length === 0) continue;
    const pick = offers[Math.floor(Math.random() * Math.min(4, offers.length))];
    const deal = {
      id: `spon_init_${state.year}_${s.id}_${pick.brandName.replace(/\s+/g, '_').toLowerCase()}`,
      brandName: pick.brandName,
      sector: pick.sector,
      annualValue: pick.annualValue,
      startYear: state.year,
      endYear: state.year + pick.termYears - 1,
    };
    nextState = {
      ...nextState,
      schools: {
        ...nextState.schools,
        [s.id]: {
          ...nextState.schools[s.id],
          sponsors: [deal],
        },
      },
    };
  }
  return nextState;
}

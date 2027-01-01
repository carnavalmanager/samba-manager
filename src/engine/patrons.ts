/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_QUESITOS,
  CityId,
  DivisionId,
  GameState,
  MarketNewsItem,
  Patron,
  PatronIncident,
  PatronInvite,
  School,
  SchoolParadeResult,
  getQuesitoLabel,
} from '../types/carnaval';
import { formatCurrency } from './scoring';

/**
 * Personagens fictícios inspirados no folclore e na dramaturgia do Carnaval
 * (geridos exclusivamente pela IA — sem atribuição difamatória a pessoas reais).
 * Fortunas variam entre R$ 100 milhões e R$ 200 milhões.
 */
const INITIAL_PATRON_SEEDS: Array<Omit<Patron, 'activeSchoolId'>> = [
  {
    id: 'pat_rj_1',
    name: 'Comendador Turíbio Castelo',
    nickname: 'Seu Turíbio da Baixada',
    city: 'RJ',
    fortune: 192_000_000,
    riskAppetite: 52,
    influencePower: 24,
    bio: 'Patrono tradicional da Zona Norte e Baixada, conhecido por investimentos pesados em alegorias e cautela extrema nos bastidores.',
  },
  {
    id: 'pat_rj_2',
    name: 'Valdomiro Drummond',
    nickname: 'Valdo do Engenho',
    city: 'RJ',
    fortune: 174_000_000,
    riskAppetite: 68,
    influencePower: 22,
    bio: 'Figura influente nas rodas de samba suburbanas, arrojado nas negociações e temido em plenárias acirradas.',
  },
  {
    id: 'pat_rj_3',
    name: 'Aristides Bastos Neto',
    nickname: 'Capitão Aristides',
    city: 'RJ',
    fortune: 158_000_000,
    riskAppetite: 38,
    influencePower: 20,
    bio: 'Estrategista discreto que prefere investir em quadra cheia e só arrisca manobras quando o risco jurídico é baixo.',
  },
  {
    id: 'pat_rj_4',
    name: 'Eurico "Cobra" Vasconcellos',
    nickname: 'Eurico de Madureira',
    city: 'RJ',
    fortune: 145_000_000,
    riskAppetite: 79,
    influencePower: 19,
    bio: 'Arrojado e impulsivo, despeja fortunas no barracão mas atrai atenção constante do Ministério Público.',
  },
  {
    id: 'pat_rj_5',
    name: 'Nicanor Guimarães',
    nickname: 'Doutor Nicanor',
    city: 'RJ',
    fortune: 132_000_000,
    riskAppetite: 30,
    influencePower: 17,
    bio: 'Mecenas de perfil conservador que prioriza escolas com forte enraizamento comunitário.',
  },
  {
    id: 'pat_rj_6',
    name: 'Oswaldo "Barão" Pacheco',
    nickname: 'Barão de Ramos',
    city: 'RJ',
    fortune: 118_000_000,
    riskAppetite: 61,
    influencePower: 15,
    bio: 'Aposta em agremiações em ascensão para ganhar protagonismo rápido na Sapucaí.',
  },
  {
    id: 'pat_rj_7',
    name: 'Sebastião "Tião Ouro" Mendonça',
    nickname: 'Tião Ouro',
    city: 'RJ',
    fortune: 106_000_000,
    riskAppetite: 44,
    influencePower: 14,
    bio: 'Forte presença na Série Ouro e no acesso carioca, busca levar uma afilhada à elite.',
  },
  {
    id: 'pat_sp_1',
    name: 'Giacomo "Mino" Ferrazzi',
    nickname: 'Seu Mino do Bixiga',
    city: 'SP',
    fortune: 185_000_000,
    riskAppetite: 42,
    influencePower: 23,
    bio: 'Magnata das bancas paulistanas, patrono discreto que financia barracões de ponta no Anhembi.',
  },
  {
    id: 'pat_sp_2',
    name: 'Adalberto "Beto" Matarazzo Filho',
    nickname: 'Beto da Zona Leste',
    city: 'SP',
    fortune: 162_000_000,
    riskAppetite: 64,
    influencePower: 20,
    bio: 'Movimenta grandes recursos nas quadras da Zona Leste e exerce forte peso nos bastidores da liga.',
  },
  {
    id: 'pat_sp_3',
    name: 'Raimundo "Velho" Peixoto',
    nickname: 'Peixoto da Barra Funda',
    city: 'SP',
    fortune: 141_000_000,
    riskAppetite: 35,
    influencePower: 18,
    bio: 'Conservador e metódico, calcula cada passo antes de qualquer movimento suspeito.',
  },
  {
    id: 'pat_sp_4',
    name: 'Clodoaldo "Dadá" Santana',
    nickname: 'Dadá da Casa Verde',
    city: 'SP',
    fortune: 124_000_000,
    riskAppetite: 74,
    influencePower: 16,
    bio: 'Ambicioso e polêmico, banca elencos estrelados e aceita correr riscos elevados pelo título.',
  },
  {
    id: 'pat_sp_5',
    name: 'Juvenal "Juca" Alencar',
    nickname: 'Juca do Anhembi',
    city: 'SP',
    fortune: 109_000_000,
    riskAppetite: 48,
    influencePower: 14,
    bio: 'Apoia escolas de comunidade aguerrida no Especial e no Acesso 1 paulistano.',
  },
];

const EXTRA_FIRST = ['Hermenegildo', 'Almir', 'Belmiro', 'Cândido', 'Edivaldo', 'Geraldo', 'Lourival', 'Moacir'];
const EXTRA_LAST = ['Carvalho', 'Teixeira', 'Ribeiro', 'Nogueira', 'Machado', 'Figueiredo', 'Azevedo', 'Furtado'];

function roundTenThousand(val: number): number {
  return Math.max(50_000, Math.round(val / 10_000) * 10_000);
}

/**
 * Calcula o valor anual de patrocínio do contraventor proporcional à influência
 * na comunidade da escola, divisão e fortuna do patrono.
 */
export function computePatronAnnualOffer(
  patron: Patron,
  school: School,
  divisionTier: number,
  patronMultiplier = 1
): number {
  const tierBase =
    divisionTier === 1
      ? 2_800_000
      : divisionTier === 2
        ? 950_000
        : divisionTier === 3
          ? 320_000
          : 120_000;
  const communityFactor = 0.55 + (school.community / 100) * 0.95; // 0.55x a 1.50x
  const fortuneFactor = 0.85 + ((patron.fortune - 100_000_000) / 100_000_000) * 0.45; // 0.85x a 1.30x
  return roundTenThousand(tierBase * communityFactor * fortuneFactor * Math.max(0.65, patronMultiplier));
}

export function getPatronRiskLabel(riskAppetite: number): 'Baixo' | 'Moderado' | 'Alto' {
  if (riskAppetite <= 40) return 'Baixo';
  if (riskAppetite <= 65) return 'Moderado';
  return 'Alto';
}

export function getSchoolPatron(state: Pick<GameState, 'patrons'>, school: School): Patron | null {
  if (!school.patronId || !state.patrons) return null;
  const p = state.patrons[school.patronId];
  if (!p || p.activeSchoolId !== school.id) return null;
  return p;
}

/**
 * Garante invariante estrita 1:1 entre patronos e escolas:
 * - Nenhum patrono pode apadrinhar mais de 1 escola simultaneamente.
 * - Nenhuma escola pode apontar para patrono inexistente ou já vinculado a outra escola.
 * - Convites pendentes para escolas fora da 1ª/2ª divisão ou de patronos já ocupados são descartados.
 */
export function enforcePatronInvariants(state: GameState): GameState {
  if (!state.patrons) return state;

  const patrons: Record<string, Patron> = {};
  for (const [id, p] of Object.entries(state.patrons)) {
    patrons[id] = { ...p };
  }
  const schools: Record<string, School> = { ...state.schools };
  let mutated = false;

  // Passo 1: Mapeia escolas que alegam possuir cada patrono e resolve duplicatas
  const schoolsClaimingPatron = new Map<string, School[]>();
  for (const sc of Object.values(schools)) {
    if (!sc.patronId) continue;
    const patron = patrons[sc.patronId];
    if (!patron) {
      schools[sc.id] = { ...sc, patronId: null };
      mutated = true;
      continue;
    }
    const list = schoolsClaimingPatron.get(sc.patronId) ?? [];
    list.push(sc);
    schoolsClaimingPatron.set(sc.patronId, list);
  }

  // Passo 2: Para cada patrono, escolhe no máximo 1 escola legítima
  const claimedSchools = new Set<string>();
  for (const patron of Object.values(patrons)) {
    const candidates = schoolsClaimingPatron.get(patron.id) ?? [];
    let winner: School | null = null;

    if (patron.activeSchoolId && schools[patron.activeSchoolId]) {
      const active = schools[patron.activeSchoolId];
      if (!claimedSchools.has(active.id) && (!active.patronId || active.patronId === patron.id)) {
        winner = active;
      }
    }

    if (!winner && candidates.length > 0) {
      // Ordena priorizando 1ª/2ª divisão e maior prestígio
      const sorted = [...candidates]
        .filter((s) => !claimedSchools.has(s.id))
        .sort((a, b) => {
          const ta = state.divisions[a.divisionId]?.tier ?? 9;
          const tb = state.divisions[b.divisionId]?.tier ?? 9;
          if (ta !== tb) return ta - tb;
          return b.prestige - a.prestige;
        });
      winner = sorted[0] ?? null;
    }

    // Limpa todas as escolas perdedoras que ainda apontavam para este patrono
    for (const sc of candidates) {
      if (!winner || sc.id !== winner.id) {
        schools[sc.id] = { ...schools[sc.id], patronId: null };
        mutated = true;
      }
    }

    if (winner) {
      claimedSchools.add(winner.id);
      if (schools[winner.id].patronId !== patron.id) {
        schools[winner.id] = { ...schools[winner.id], patronId: patron.id };
        mutated = true;
      }
      if (patron.activeSchoolId !== winner.id) {
        patrons[patron.id] = { ...patron, activeSchoolId: winner.id };
        mutated = true;
      }
    } else if (patron.activeSchoolId !== null) {
      patrons[patron.id] = {
        ...patron,
        activeSchoolId: null,
        annualPayout: undefined,
        relegatedGraceSeasonYear: undefined,
      };
      mutated = true;
    }
  }

  // Passo 3: Varredura final garantindo que nenhuma escola aponte para patrono cuja activeSchoolId seja diferente
  for (const sc of Object.values(schools)) {
    if (!sc.patronId) continue;
    const p = patrons[sc.patronId];
    if (!p || p.activeSchoolId !== sc.id) {
      schools[sc.id] = { ...sc, patronId: null };
      mutated = true;
    }
  }

  // Passo 4: Limpa convites pendentes inválidos (patrono ocupado, escola já apadrinhada ou divisão > 2)
  const prevInvites = state.patronInvites ?? [];
  const nextInvites = prevInvites.map((inv) => {
    if (inv.status !== 'pending') return inv;
    const p = patrons[inv.patronId];
    const sc = schools[inv.schoolId];
    const div = sc ? state.divisions[sc.divisionId] : undefined;
    if (!p || !sc || !div || div.tier > 2 || p.activeSchoolId !== null || Boolean(sc.patronId)) {
      mutated = true;
      return { ...inv, status: 'declined' as const };
    }
    return inv;
  });

  if (!mutated) return state;
  return {
    ...state,
    patrons,
    schools,
    patronInvites: nextInvites,
  };
}

/**
 * Garante que o registro de contraventores (100% IA) esteja inicializado.
 * Compatível com saves antigos.
 */
export function ensurePatronsState(state: GameState): GameState {
  if (state.patrons && Object.keys(state.patrons).length >= INITIAL_PATRON_SEEDS.length) {
    return enforcePatronInvariants(state);
  }

  const patrons: Record<string, Patron> = { ...(state.patrons ?? {}) };
  for (const seed of INITIAL_PATRON_SEEDS) {
    if (!patrons[seed.id]) {
      patrons[seed.id] = { ...seed, activeSchoolId: null };
    }
  }

  // Gera 2 patronos extras procedurais por cidade (total 16)
  for (const city of ['RJ', 'SP'] as CityId[]) {
    for (let i = 1; i <= 2; i++) {
      const id = `pat_gen_${city.toLowerCase()}_${i}`;
      if (patrons[id]) continue;
      const idx = (city === 'RJ' ? 0 : 4) + i;
      const fortune = Math.round((105_000_000 + ((idx * 17) % 85) * 1_000_000) / 1_000_000) * 1_000_000;
      const riskAppetite = 28 + ((idx * 19) % 52);
      patrons[id] = {
        id,
        name: `${EXTRA_FIRST[idx % EXTRA_FIRST.length]} ${EXTRA_LAST[(idx * 3) % EXTRA_LAST.length]}`,
        nickname: `Coronel ${EXTRA_FIRST[idx % EXTRA_FIRST.length]}`,
        city,
        fortune,
        riskAppetite,
        influencePower: 12 + (idx % 10),
        activeSchoolId: null,
        bio: `Patrono regional gerado pela IA com patrimônio de ${formatCurrency(fortune)}.`,
      };
    }
  }

  // Apadrinhamento inicial de algumas escolas IA de topo (nunca força a escola do jogador!)
  const nextSchools: Record<string, School> = { ...state.schools };
  const playerManagedId = !state.directorMode ? state.playerSchoolId : null;

  for (const patron of Object.values(patrons)) {
    if (patron.activeSchoolId) continue;
    if (Math.random() > 0.42) continue;
    const candidates = Object.values(nextSchools).filter(
      (s) =>
        s.city === patron.city &&
        s.id !== playerManagedId &&
        !s.patronId &&
        state.divisions[s.divisionId].tier <= 2 &&
        s.prestige >= 74
    );
    if (candidates.length === 0) continue;
    candidates.sort((a, b) => b.prestige + b.community - (a.prestige + a.community));
    const pick = candidates[Math.floor(Math.random() * Math.min(6, candidates.length))];
    if (!pick) continue;
    const div = state.divisions[pick.divisionId];
    const payout = computePatronAnnualOffer(patron, pick, div.tier);
    patron.activeSchoolId = pick.id;
    patron.sponsoredSinceYear = state.year;
    patron.annualPayout = payout;
    nextSchools[pick.id] = {
      ...pick,
      patronId: patron.id,
    };
  }

  return enforcePatronInvariants({
    ...state,
    patrons,
    patronInvites: state.patronInvites ?? [],
    patronIncidents: state.patronIncidents ?? [],
    schools: nextSchools,
  });
}

/**
 * Evento de convite de contraventores nos meses de Abril (mês 2) e Maio (mês 3),
 * após as apurações. Convites são enviados de acordo com a reputação/prestígio da escola.
 */
export function processAprilMayPatronInvites(
  rawState: GameState,
  monthIndex: number
): { nextState: GameState; notes: string[] } {
  const state = ensurePatronsState(rawState);
  if (monthIndex !== 2 && monthIndex !== 3 && monthIndex !== 4) {
    return { nextState: state, notes: [] };
  }

  const patrons: Record<string, Patron> = { ...state.patrons! };
  const schools: Record<string, School> = { ...state.schools };
  const invites: PatronInvite[] = [...(state.patronInvites ?? [])];
  const addedNews: MarketNewsItem[] = [];
  const notes: string[] = [];

  const playerManagedId =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode
      ? state.playerSchoolId
      : null;
  const patronMult = state.economy?.patronMultiplier ?? 1;

  // 1. Convite para a escola do jogador (somente 1ª ou 2ª divisão, sem patrono nem convite pendente)
  if (playerManagedId) {
    const ps = schools[playerManagedId];
    const div = ps ? state.divisions[ps.divisionId] : undefined;
    const hasPendingThisYear = invites.some(
      (inv) => inv.schoolId === playerManagedId && inv.year === state.year && inv.status === 'pending'
    );
    const alreadyInvitedSameMonth = invites.some(
      (inv) => inv.schoolId === playerManagedId && inv.year === state.year && inv.month === monthIndex
    );

    if (ps && div && div.tier <= 2 && !ps.patronId && !hasPendingThisYear && !alreadyInvitedSameMonth) {
      const freePatrons = Object.values(patrons).filter(
        (p) =>
          p.city === ps.city &&
          !p.activeSchoolId &&
          (!p.investigatedUntilYear || p.investigatedUntilYear < state.year)
      );

      // Chance baseada na reputação (prestige) e comunidade da escola
      const repChance =
        ps.prestige >= 85
          ? 0.78
          : ps.prestige >= 70
            ? 0.58
            : ps.prestige >= 55
              ? 0.4
              : 0.24;

      if (freePatrons.length > 0 && Math.random() < repChance) {
        freePatrons.sort((a, b) => b.fortune - a.fortune);
        const topPool = ps.prestige >= 80 ? freePatrons.slice(0, 3) : freePatrons;
        const chosen = topPool[Math.floor(Math.random() * topPool.length)];
        const annualOffer = computePatronAnnualOffer(chosen, ps, div.tier, patronMult);

        invites.unshift({
          id: `pinv_${state.year}_m${monthIndex}_${chosen.id}_${ps.id}`,
          year: state.year,
          month: monthIndex,
          patronId: chosen.id,
          patronName: chosen.name,
          patronNickname: chosen.nickname,
          patronFortune: chosen.fortune,
          schoolId: ps.id,
          annualOffer,
          leagueInfluenceBonus: chosen.influencePower,
          riskLabel: getPatronRiskLabel(chosen.riskAppetite),
          message: `"Acompanhei o prestígio da ${ps.shortName} e a força da comunidade (${ps.community}/100). Posso apadrinhar a escola com ${formatCurrency(annualOffer)} por temporada e abrir portas nos bastidores da liga."`,
          status: 'pending',
        });

        notes.push(
          `Convite de patrono recebido: ${chosen.nickname} oferece ${formatCurrency(annualOffer)}/ano para apadrinhar a ${ps.shortName}`
        );
      }
    }
  }

  // 1b. Troca de escola por patronos insatisfeitos (rebaixamento ou crise aguda em escola IA)
  if (monthIndex === 3 || monthIndex === 4) {
    for (const patron of Object.values(patrons)) {
      if (!patron.activeSchoolId || patron.activeSchoolId === playerManagedId) continue;
      if (patron.investigatedUntilYear && patron.investigatedUntilYear >= state.year) continue;
      const curSchool = schools[patron.activeSchoolId];
      if (!curSchool) continue;
      const curDiv = state.divisions[curSchool.divisionId];
      const unhappy =
        curSchool.lastSeasonMovement === 'relegated' ||
        (curSchool.financialCrisis && !curSchool.financialCrisis.settled) ||
        (curDiv && curDiv.tier >= 3 && patron.fortune >= 150_000_000);
      if (!unhappy || Math.random() > 0.24) continue;

      const betterTargets = Object.values(schools).filter(
        (s) =>
          s.city === patron.city &&
          s.id !== curSchool.id &&
          s.id !== playerManagedId &&
          !s.patronId &&
          (state.divisions[s.divisionId]?.tier ?? 9) <= 2 &&
          (state.divisions[s.divisionId]?.tier ?? 9) <= (curDiv?.tier ?? 2) &&
          s.prestige >= curSchool.prestige + 4
      );
      if (betterTargets.length === 0) continue;
      betterTargets.sort((a, b) => b.prestige + b.community - (a.prestige + a.community));
      const nextTarget = betterTargets[0];
      const nextDiv = state.divisions[nextTarget.divisionId];
      if (!nextDiv || nextDiv.tier > 2) continue;
      const payout = computePatronAnnualOffer(patron, nextTarget, nextDiv.tier, patronMult);

      schools[curSchool.id] = { ...curSchool, patronId: null };
      schools[nextTarget.id] = {
        ...nextTarget,
        patronId: patron.id,
        budget: nextTarget.budget + payout,
      };
      patrons[patron.id] = {
        ...patron,
        activeSchoolId: nextTarget.id,
        sponsoredSinceYear: state.year,
        annualPayout: payout,
        relegatedGraceSeasonYear: undefined,
      };

      if (nextDiv.tier <= 2 || (curDiv && curDiv.tier <= 2)) {
        addedNews.push({
          id: `news_pat_switch_${state.year}_${monthIndex}_${patron.id}`,
          year: state.year,
          city: patron.city,
          type: 'regulation',
          headline: `Reviravolta nos bastidores: ${patron.nickname} deixa ${curSchool.shortName} e apadrinha ${nextTarget.shortName}`,
          detail: `Após turbulência na antiga agremiação, patrono transfere aporte (${formatCurrency(payout)}/ano) e força política para a ${nextTarget.shortName}.`,
        });
      }
    }
  }

  // 2. IA: contraventores livres disputam EXCLUSIVAMENTE escolas da 1ª e 2ª divisões
  for (const patron of Object.values(patrons)) {
    if (patron.activeSchoolId) continue;
    if (patron.investigatedUntilYear && patron.investigatedUntilYear >= state.year) continue;
    if (Math.random() > 0.58) continue;

    const alreadyOfferedPlayer = invites.some(
      (i) => i.patronId === patron.id && i.year === state.year && i.status === 'pending'
    );
    if (alreadyOfferedPlayer) continue;

    const candidates = Object.values(schools).filter(
      (s) =>
        s.city === patron.city &&
        s.id !== playerManagedId &&
        !s.patronId &&
        (state.divisions[s.divisionId]?.tier ?? 9) <= 2 &&
        s.prestige >= 52
    );
    if (candidates.length === 0) continue;

    candidates.sort(
      (a, b) =>
        b.prestige * 1.25 +
        b.community +
        (b.lastSeasonMovement === 'promoted' ? 12 : 0) -
        (a.prestige * 1.25 + a.community + (a.lastSeasonMovement === 'promoted' ? 12 : 0))
    );
    const target = candidates[Math.floor(Math.random() * Math.min(6, candidates.length))];
    if (!target || schools[target.id]?.patronId) continue;

    // Escola IA decide aceitar ou recusar (avalia caixa, ambição de acesso/título e risco do patrono)
    const div = state.divisions[target.divisionId];
    if (!div || div.tier > 2) continue;
    const cashTight = target.budget < div.baseBudget * 0.55;
    const promotedHype = target.lastSeasonMovement === 'promoted';
    const acceptChance = cashTight ? 0.82 : promotedHype ? 0.68 : 0.54;
    if (Math.random() > acceptChance) continue;

    const payout = computePatronAnnualOffer(patron, target, div.tier, patronMult);
    patrons[patron.id] = {
      ...patron,
      activeSchoolId: target.id,
      sponsoredSinceYear: state.year,
      annualPayout: payout,
      relegatedGraceSeasonYear: undefined,
    };
    schools[target.id] = {
      ...schools[target.id],
      patronId: patron.id,
      budget: schools[target.id].budget + payout,
    };

    if (div.tier <= 2) {
      addedNews.push({
        id: `news_pat_ai_${state.year}_${monthIndex}_${patron.id}_${target.id}`,
        year: state.year,
        city: patron.city,
        type: 'regulation',
        headline: `${target.shortName} fecha apadrinhamento com ${patron.nickname}`,
        detail: `Patrono (fortuna de ${formatCurrency(patron.fortune)}) injeta ${formatCurrency(payout)} no caixa e amplia o peso da escola nos bastidores.`,
      });
    }
  }

  return {
    nextState: enforcePatronInvariants({
      ...state,
      patrons,
      patronInvites: invites.slice(0, 20),
      schools,
      news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
    }),
    notes,
  };
}

/**
 * Aportes extras de patronos no barracão/ensaios das escolas IA (meses 6..11),
 * intensificando a briga por título e contra rebaixamento na reta final.
 */
export function processMonthlyPatronBarracaoSupport(
  rawState: GameState,
  monthIndex: number
): GameState {
  if (monthIndex < 6 || monthIndex > 11 || !rawState.patrons) return rawState;
  const playerManagedId =
    !rawState.directorMode &&
    rawState.playerRole !== 'carnavalesco' &&
    !rawState.presidency?.councilOppositionMode
      ? rawState.playerSchoolId
      : null;
  const schools: Record<string, School> = { ...rawState.schools };
  const addedNews: MarketNewsItem[] = [];
  let changed = false;

  for (const patron of Object.values(rawState.patrons)) {
    if (!patron.activeSchoolId || patron.activeSchoolId === playerManagedId) continue;
    if (patron.investigatedUntilYear && patron.investigatedUntilYear >= rawState.year) continue;
    const sc = schools[patron.activeSchoolId];
    if (!sc) continue;
    const div = rawState.divisions[sc.divisionId];
    if (!div) continue;

    const behindSchedule =
      sc.preparation.alegoriasProgress < Math.min(92, (monthIndex - 4) * 14) ||
      sc.preparation.fantasiasProgress < Math.min(92, (monthIndex - 4) * 14);
    const titlePush = div.tier <= 2 && sc.lastRank <= 5;
    const triggerChance = behindSchedule ? 0.52 : titlePush ? 0.34 : 0.16;
    if (Math.random() > triggerChance) continue;

    const basePayout = patron.annualPayout ?? Math.round(patron.fortune * 0.006);
    const extraCash = Math.max(
      25_000,
      Math.round((basePayout * (behindSchedule ? 0.14 : 0.08)) / 5_000) * 5_000
    );
    const alegBoost = behindSchedule ? 6 : 3;
    const fantBoost = behindSchedule ? 6 : 3;
    const ensaioBoost = monthIndex >= 8 && sc.preparation.ensaiosCount < 12 ? 1 : 0;

    schools[sc.id] = {
      ...sc,
      budget: sc.budget + extraCash,
      preparation: {
        ...sc.preparation,
        alegoriasProgress: Math.min(100, sc.preparation.alegoriasProgress + alegBoost),
        fantasiasProgress: Math.min(100, sc.preparation.fantasiasProgress + fantBoost),
        ensaiosCount: Math.min(12, sc.preparation.ensaiosCount + ensaioBoost),
        investimentoBarracao: sc.preparation.investimentoBarracao + extraCash,
      },
    };
    changed = true;

    if (div.tier === 1 && addedNews.length < 2 && behindSchedule) {
      addedNews.push({
        id: `news_pat_boost_${rawState.year}_m${monthIndex}_${sc.id}`,
        year: rawState.year,
        city: sc.city,
        type: 'regulation',
        headline: `${patron.nickname} libera reforço de caixa no barracão da ${sc.shortName}`,
        detail: `Aporte extraordinário de ${formatCurrency(extraCash)} acelera alegorias (+${alegBoost}%) e fantasias (+${fantBoost}%) na reta final.`,
      });
    }
  }

  if (!changed) return rawState;
  return {
    ...rawState,
    schools,
    news: addedNews.length > 0 ? [...addedNews, ...rawState.news].slice(0, 60) : rawState.news,
  };
}

/**
 * Permite ao jogador aceitar ou recusar o convite de um contraventor.
 */
export function respondToPatronInvite(
  rawState: GameState,
  inviteId: string,
  accept: boolean
): { nextState: GameState; ok: boolean; message: string } {
  const state = ensurePatronsState(rawState);
  const invites = state.patronInvites ?? [];
  const target = invites.find((i) => i.id === inviteId);
  if (!target || target.status !== 'pending') {
    return { nextState: state, ok: false, message: 'Convite não encontrado ou já respondido.' };
  }

  if (state.presidency?.councilOppositionMode && state.playerSchoolId === target.schoolId) {
    return {
      nextState: state,
      ok: false,
      message: 'Como Conselheiro, você não pode negociar apadrinhamentos — essa decisão cabe ao presidente eleito.',
    };
  }

  const school = state.schools[target.schoolId];
  const patron = state.patrons?.[target.patronId];
  if (!school || !patron) {
    return { nextState: state, ok: false, message: 'Escola ou patrono inválido.' };
  }

  const nextInvites = invites.map((i) => {
    if (i.id === inviteId) {
      return { ...i, status: accept ? ('accepted' as const) : ('declined' as const) };
    }
    if (accept && i.status === 'pending' && (i.patronId === patron.id || i.schoolId === school.id)) {
      return { ...i, status: 'declined' as const };
    }
    return i;
  });

  if (!accept) {
    return {
      ok: true,
      message: `Você recusou a proposta de ${patron.nickname}. A ${school.shortName} mantém gestão independente.`,
      nextState: {
        ...state,
        patronInvites: nextInvites,
        lastSavedAt: new Date().toISOString(),
      },
    };
  }

  const schoolDiv = state.divisions[school.divisionId];
  if (!schoolDiv || schoolDiv.tier > 2) {
    return {
      nextState: { ...state, patronInvites: nextInvites },
      ok: false,
      message: 'Patronos só firmam novos apadrinhamentos com escolas da 1ª ou 2ª divisão.',
    };
  }

  if (school.patronId && school.patronId !== patron.id) {
    return {
      nextState: { ...state, patronInvites: nextInvites },
      ok: false,
      message: `${school.shortName} já possui um patrono ativo.`,
    };
  }

  if (patron.activeSchoolId && patron.activeSchoolId !== school.id) {
    return {
      nextState: { ...state, patronInvites: nextInvites },
      ok: false,
      message: `${patron.nickname} já assumiu outra agremiação.`,
    };
  }

  const nextPatron: Patron = {
    ...patron,
    activeSchoolId: school.id,
    sponsoredSinceYear: state.year,
    annualPayout: target.annualOffer,
    relegatedGraceSeasonYear: undefined,
    fortune: Math.max(80_000_000, patron.fortune - target.annualOffer),
  };

  const nextSchool: School = {
    ...school,
    patronId: patron.id,
    budget: school.budget + target.annualOffer,
    politicalInfluence: Math.min(100, (school.politicalInfluence ?? 55) + Math.round(patron.influencePower * 0.45)),
  };

  return {
    ok: true,
    message: `Apadrinhamento aceito! ${patron.nickname} depositou ${formatCurrency(target.annualOffer)} na ${school.shortName}.`,
    nextState: enforcePatronInvariants({
      ...state,
      patrons: { ...state.patrons!, [patron.id]: nextPatron },
      patronInvites: nextInvites,
      schools: { ...state.schools, [school.id]: nextSchool },
      news: [
        {
          id: `news_pat_acc_${state.year}_${school.id}`,
          year: state.year,
          city: school.city,
          type: 'regulation' as const,
          headline: `${school.shortName} aceita apadrinhamento de ${patron.nickname}`,
          detail: `Aporte imediato de ${formatCurrency(target.annualOffer)} (baseado na comunidade ${school.community}/100) e ganho de influência na liga.`,
        },
        ...state.news,
      ].slice(0, 60),
      lastSavedAt: new Date().toISOString(),
    }),
  };
}

/**
 * Permite ao jogador encerrar voluntariamente o vínculo com o contraventor.
 */
export function breakPatronTies(
  rawState: GameState,
  schoolId: string
): { nextState: GameState; ok: boolean; message: string } {
  const state = ensurePatronsState(rawState);
  if (state.presidency?.councilOppositionMode && state.playerSchoolId === schoolId) {
    return {
      nextState: state,
      ok: false,
      message: 'Como Conselheiro, você não pode encerrar contratos de patrocínio/patrono da escola.',
    };
  }
  const school = state.schools[schoolId];
  if (!school || !school.patronId) {
    return { nextState: state, ok: false, message: 'A escola não possui patrono ativo.' };
  }
  const patron = state.patrons?.[school.patronId];
  const nextPatrons = { ...state.patrons! };
  if (patron) {
    nextPatrons[patron.id] = {
      ...patron,
      activeSchoolId: null,
      annualPayout: undefined,
      relegatedGraceSeasonYear: undefined,
    };
  }
  return {
    ok: true,
    message: `Vínculo encerrado com ${patron?.nickname ?? 'o patrono'}. A escola volta a operar de forma independente.`,
    nextState: enforcePatronInvariants({
      ...state,
      patrons: nextPatrons,
      schools: {
        ...state.schools,
        [schoolId]: { ...school, patronId: null },
      },
      lastSavedAt: new Date().toISOString(),
    }),
  };
}

/**
 * Repasse anual automático dos contraventores na virada de temporada (proporcional à comunidade).
 */
export function rolloverPatronsForNextSeason(
  prevPatrons: Record<string, Patron> | undefined,
  schools: Record<string, School>,
  divisions: GameState['divisions'],
  nextYear: number,
  patronMultiplier = 1
): { patrons: Record<string, Patron>; schools: Record<string, School>; news: MarketNewsItem[] } {
  const patrons: Record<string, Patron> = { ...(prevPatrons ?? {}) };
  const nextSchools: Record<string, School> = { ...schools };
  const news: MarketNewsItem[] = [];
  const claimedSchools = new Set<string>();

  for (const patron of Object.values(patrons)) {
    // Recompõe fortuna entre 100M e 200M
    const growth = Math.round((Math.random() * 8_000_000 + 2_000_000) / 1_000_000) * 1_000_000;
    let fortune = Math.min(200_000_000, Math.max(100_000_000, patron.fortune + growth));

    if (!patron.activeSchoolId) {
      patrons[patron.id] = {
        ...patron,
        fortune,
        relegatedGraceSeasonYear: undefined,
      };
      continue;
    }

    const school = nextSchools[patron.activeSchoolId];
    if (!school || school.patronId !== patron.id || claimedSchools.has(school.id)) {
      patrons[patron.id] = {
        ...patron,
        fortune,
        activeSchoolId: null,
        annualPayout: undefined,
        relegatedGraceSeasonYear: undefined,
      };
      continue;
    }

    const div = divisions[school.divisionId];
    if (!div) {
      patrons[patron.id] = {
        ...patron,
        fortune,
        activeSchoolId: null,
        annualPayout: undefined,
        relegatedGraceSeasonYear: undefined,
      };
      nextSchools[school.id] = { ...school, patronId: null };
      continue;
    }

    // Regra de divisão: patronos só se mantêm livremente na 1ª e 2ª divisões.
    // Se a escola cair para a 3ª divisão ou inferior, o patrono permanece por 1 temporada de carência;
    // se não conseguir voltar à 2ª divisão no ano seguinte, o vínculo é rompido automaticamente!
    if (div.tier >= 3) {
      if (!patron.relegatedGraceSeasonYear) {
        // Inicia 1 temporada de carência para tentar devolver a escola à 2ª divisão
        const rescuePayout = computePatronAnnualOffer(patron, school, div.tier, patronMultiplier);
        fortune = Math.max(100_000_000, fortune - rescuePayout);
        patrons[patron.id] = {
          ...patron,
          fortune,
          annualPayout: rescuePayout,
          relegatedGraceSeasonYear: nextYear,
        };
        nextSchools[school.id] = {
          ...school,
          budget: school.budget + rescuePayout,
        };
        claimedSchools.add(school.id);
        news.push({
          id: `news_pat_grace_${nextYear}_${patron.id}`,
          year: nextYear,
          city: school.city,
          type: 'regulation',
          headline: `${patron.nickname} dá voto de confiança de 1 temporada à ${school.shortName}`,
          detail: `Mesmo na ${div.name}, o patrono decidiu permanecer por 1 temporada (aporte de ${formatCurrency(rescuePayout)}) para recolocar a escola na 2ª divisão — se não subir em ${nextYear}, romperá o vínculo.`,
        });
        continue;
      }

      // Já cumpriu a temporada de carência e não subiu de volta à 2ª divisão -> rompe automaticamente
      patrons[patron.id] = {
        ...patron,
        fortune,
        activeSchoolId: null,
        annualPayout: undefined,
        relegatedGraceSeasonYear: undefined,
      };
      nextSchools[school.id] = { ...school, patronId: null };
      news.push({
        id: `news_pat_grace_end_${nextYear}_${patron.id}`,
        year: nextYear,
        city: school.city,
        type: 'regulation',
        headline: `${patron.nickname} rompe apadrinhamento com a ${school.shortName}`,
        detail: `Sem o retorno imediato à 2ª divisão após a temporada de carência, o patrono encerrou os aportes e voltou a observar escolas da elite e da 2ª divisão.`,
      });
      continue;
    }

    // Na 1ª ou 2ª divisão: limpa eventual carência anterior e repassa aporte anual normalmente
    const payout = computePatronAnnualOffer(patron, school, div.tier, patronMultiplier);
    fortune = Math.max(100_000_000, fortune - payout);
    patrons[patron.id] = {
      ...patron,
      fortune,
      annualPayout: payout,
      relegatedGraceSeasonYear: undefined,
    };
    nextSchools[school.id] = {
      ...school,
      budget: school.budget + payout,
    };
    claimedSchools.add(school.id);
  }

  // Varredura final para zerar qualquer escola com patronId órfão ou duplicado
  for (const sc of Object.values(nextSchools)) {
    if (!sc.patronId) continue;
    const p = patrons[sc.patronId];
    if (!p || p.activeSchoolId !== sc.id) {
      nextSchools[sc.id] = { ...sc, patronId: null };
    }
  }

  return { patrons, schools: nextSchools, news };
}

/**
 * Dinâmica exclusiva de IA na apuração:
 * Somente contraventores podem tentar influenciar notas (possível compra de jurados).
 * Antes de agir, a IA do contraventor avalia risco x recompensa.
 * Se tentar e for descoberto pelo Ministério Público, gera escândalo, multa,
 * perda de pontos na apuração e afastamento do patrono.
 */
export function applyPatronParadeInterference(
  state: GameState,
  divisionId: DivisionId,
  results: SchoolParadeResult[]
): {
  results: SchoolParadeResult[];
  patrons: Record<string, Patron>;
  schools: Record<string, School>;
  incidents: PatronIncident[];
  news: MarketNewsItem[];
} {
  if (!state.patrons) {
    return { results, patrons: {}, schools: state.schools, incidents: [], news: [] };
  }

  const div = state.divisions[divisionId];
  const patrons: Record<string, Patron> = { ...state.patrons };
  const schools: Record<string, School> = { ...state.schools };
  const incidents: PatronIncident[] = [];
  const news: MarketNewsItem[] = [];

  const updatedResults = results.map((res) => {
    const school = schools[res.schoolId];
    if (!school || !school.patronId) return res;
    const patron = patrons[school.patronId];
    if (!patron || patron.activeSchoolId !== school.id) return res;
    if (patron.investigatedUntilYear && patron.investigatedUntilYear >= state.year) return res;

    // Avaliação de risco pela IA do contraventor
    const totalSchools = results.length;
    const nearTitle = res.rank <= 3;
    const nearRelegation = res.rank >= Math.max(1, totalSchools - div.regulation.relegationCount - 1);
    const stakes = nearTitle ? 1.35 : nearRelegation ? 1.45 : 0.45;
    const scrutinyRisk = div.tier === 1 ? 0.36 : div.tier === 2 ? 0.24 : 0.16;

    // Score de decisão (riskAppetite alto + alto interesse no resultado vs vigilância do MP)
    const attemptProb = Math.min(
      0.55,
      Math.max(0, ((patron.riskAppetite / 100) * 0.42 * stakes) - scrutinyRisk * 0.35)
    );

    if (Math.random() >= attemptProb) {
      if ((nearTitle || nearRelegation) && Math.random() < 0.25) {
        incidents.push({
          id: `patinc_abort_${state.year}_${school.id}`,
          year: state.year,
          divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          patronId: patron.id,
          patronName: patron.nickname,
          type: 'aborted_high_risk',
          deltaTenths: 0,
          summary: `${patron.nickname} avaliou risco elevado de investigação do Ministério Público e recuou de qualquer manobra pela ${school.shortName}.`,
        });
      }
      return res;
    }

    // Decide tentar influenciar 1 jurado em um quesito que não gabaritou
    const targetQuesito =
      ALL_QUESITOS.find((q) => res.quesitos[q].scores.some((sc) => !sc.discarded && sc.value < 100)) ??
      ALL_QUESITOS[0];

    // Risco de descoberta pelo Ministério Público
    const mpDetectionChance = Math.min(
      0.58,
      scrutinyRisk * (0.75 + (patron.riskAppetite / 100) * 0.55)
    );

    if (Math.random() < mpDetectionChance) {
      // DESCOBERTO PELO MINISTÉRIO PÚBLICO!
      const penalty = -5; // -0.5 pt
      const fine = Math.round(div.baseBudget * 0.12 / 1000) * 1000;
      patrons[patron.id] = {
        ...patron,
        activeSchoolId: null,
        annualPayout: undefined,
        investigatedUntilYear: state.year + 2,
      };
      schools[school.id] = {
        ...school,
        patronId: null,
        budget: school.budget - fine,
        prestige: Math.max(20, school.prestige - 6),
        politicalInfluence: Math.max(10, (school.politicalInfluence ?? 55) - 14),
      };

      const incSummary = `Operação do Ministério Público flagrou tentativa de aliciamento de jurado em ${getQuesitoLabel(targetQuesito, div.city)} por ${patron.nickname}. ${school.shortName} perdeu 0,5 pt, foi multada em ${formatCurrency(fine)} e o patrono foi afastado.`;
      incidents.push({
        id: `patinc_mp_${state.year}_${school.id}`,
        year: state.year,
        divisionId,
        schoolId: school.id,
        schoolName: school.shortName,
        patronId: patron.id,
        patronName: patron.nickname,
        type: 'mp_scandal',
        quesitoId: targetQuesito,
        deltaTenths: penalty,
        fineAmount: fine,
        summary: incSummary,
      });
      news.push({
        id: `news_mp_${state.year}_${school.id}`,
        year: state.year,
        city: div.city,
        type: 'regulation',
        headline: `ESCÂNDALO: MP barra manobra de ${patron.nickname} e pune ${school.shortName}`,
        detail: incSummary,
      });

      return {
        ...res,
        incidents: [
          ...res.incidents,
          {
            id: `inc_mp_${school.id}`,
            schoolId: school.id,
            type: 'penalty' as const,
            title: 'Investigação do Ministério Público',
            description: `Tentativa de influência em ${getQuesitoLabel(targetQuesito, div.city)} descoberta pelo MP (-0,5 pt e multa de ${formatCurrency(fine)}).`,
            penaltyTenths: penalty,
            affectedQuesito: targetQuesito,
          },
        ],
        totalPenaltyTenths: res.totalPenaltyTenths + penalty,
        finalTotalTenths: res.finalTotalTenths + penalty,
      };
    }

    // Manobra bem-sucedida (não descoberta): +0.1 ou +0.2 em uma nota válida do quesito
    const qRes = res.quesitos[targetQuesito];
    const targetIdx = qRes.scores.findIndex((s) => !s.discarded && s.value < 100);
    if (targetIdx === -1) return res;

    const currentVal = qRes.scores[targetIdx].value;
    const boost = Math.min(100 - currentVal, Math.random() < 0.45 ? 2 : 1);
    const nextScores = qRes.scores.map((s, idx) =>
      idx === targetIdx ? { ...s, value: s.value + boost } : s
    );

    const nextQuesitos = {
      ...res.quesitos,
      [targetQuesito]: {
        ...qRes,
        scores: nextScores,
        validSum: qRes.validSum + boost,
      },
    };

    const summary = `Bastidores: ${patron.nickname} influenciou discretamente a cabine de ${getQuesitoLabel(targetQuesito, div.city)} (+0,${boost} pt para ${school.shortName}) sem detecção do MP.`;
    incidents.push({
      id: `patinc_ok_${state.year}_${school.id}`,
      year: state.year,
      divisionId,
      schoolId: school.id,
      schoolName: school.shortName,
      patronId: patron.id,
      patronName: patron.nickname,
      type: 'boost_applied',
      quesitoId: targetQuesito,
      deltaTenths: boost,
      summary,
    });

    return {
      ...res,
      quesitos: nextQuesitos,
      totalValidTenths: res.totalValidTenths + boost,
      finalTotalTenths: res.finalTotalTenths + boost,
    };
  });

  return { results: updatedResults, patrons, schools, incidents, news };
}

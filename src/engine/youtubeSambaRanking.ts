/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Division,
  DivisionId,
  DivisionYoutubeSambaRanking,
  ENREDO_CATEGORY_LABELS,
  EnredoCategory,
  GameState,
  MarketNewsItem,
  Professional,
  School,
  SeasonYoutubeSambaSnapshot,
  YoutubeSambaRankEntry,
  YoutubeSambaTrendTag,
} from '../types/carnaval';
import { computeQuadraProfile } from './aiBinaryEngine';
import { computeSchoolBoardEffects } from './schoolBoard';
import { formatCurrency } from './scoring';

export const YOUTUBE_RANKING_MONTH = 11; // Janeiro (mês 11 no calendário de preparação)

const ALL_ENREDO_CATEGORIES: EnredoCategory[] = [
  'afro',
  'historico',
  'homenagem',
  'folclorico',
  'critico',
  'patrocinado',
];

export const YOUTUBE_TREND_META: Record<
  YoutubeSambaTrendTag,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  viral_nacional: {
    label: 'Viral Nacional',
    shortLabel: 'Viral',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  hit_arquibancada: {
    label: 'Hit da Arquibancada',
    shortLabel: 'Hit Popular',
    badgeClass: 'border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#F2D675]',
  },
  favorito_critica: {
    label: 'Aclamação da Crítica',
    shortLabel: 'Crítica',
    badgeClass: 'border-sky-400/40 bg-sky-400/15 text-sky-300',
  },
  zebra_digital: {
    label: 'Zebra Digital',
    shortLabel: 'Zebra Viral',
    badgeClass: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-300',
  },
  crescimento_organico: {
    label: 'Em Alta nos Ensaios',
    shortLabel: 'Em Alta',
    badgeClass: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
  },
  discreto: {
    label: 'Repercussão Discreta',
    shortLabel: 'Discreto',
    badgeClass: 'border-white/15 bg-white/[0.04] text-[#98A0B3]',
  },
};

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

/** Número pseudoaleatório suave em [0, 1) com variação realista por escola/ano + toque orgânico */
function seededUnit(seed: string): number {
  return (hashSeed(seed) % 10_000) / 10_000;
}

/** Formatação compacta brasileira de visualizações no YouTube */
export function formatYoutubeViews(views: number): string {
  if (views >= 1_000_000) {
    return `${(views / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (views >= 100_000) {
    return `${Math.round(views / 1_000)} mil`;
  }
  if (views >= 10_000) {
    return `${(views / 1_000).toFixed(1).replace('.', ',')} mil`;
  }
  return views.toLocaleString('pt-BR');
}

/** Escala realista de audiência base do YouTube por divisão (RJ e SP) */
function getDivisionBaseViews(division: Division): { minViews: number; maxViews: number; medianViews: number } {
  if (division.id === 'RJ_ESPECIAL') {
    return { minViews: 390_000, medianViews: 1_550_000, maxViews: 5_200_000 };
  }
  if (division.id === 'SP_ESPECIAL') {
    return { minViews: 210_000, medianViews: 940_000, maxViews: 3_300_000 };
  }
  if (division.id === 'RJ_OURO') {
    return { minViews: 85_000, medianViews: 340_000, maxViews: 1_150_000 };
  }
  if (division.id === 'SP_ACESSO_1') {
    return { minViews: 60_000, medianViews: 235_000, maxViews: 780_000 };
  }
  if (division.id === 'RJ_PRATA' || division.id === 'SP_ACESSO_2') {
    return { minViews: 24_000, medianViews: 92_000, maxViews: 310_000 };
  }
  if (division.id === 'RJ_BRONZE' || division.id === 'SP_BAIRROS_ESP') {
    return { minViews: 11_000, medianViews: 46_000, maxViews: 155_000 };
  }
  return { minViews: 4_800, medianViews: 22_000, maxViews: 82_000 };
}

/** Define a tendência cultural dominante do YouTube carnavalesco naquela temporada */
export function pickViralThemeOfYear(year: number): EnredoCategory {
  const nonSponsored = ALL_ENREDO_CATEGORIES.filter((c) => c !== 'patrocinado');
  const idx = hashSeed(`yt-theme-${year}`) % nonSponsored.length;
  return nonSponsored[idx] ?? 'afro';
}

function getPreviousYearRankMap(state: GameState): Map<string, number> {
  const map = new Map<string, number>();
  const lastSnap = (state.youtubeSambaHistory ?? []).find((h) => h.year === state.year - 1)
    ?? state.youtubeSambaHistory?.[0];
  if (!lastSnap) return map;
  for (const divRank of Object.values(lastSnap.rankingsByDivision)) {
    if (!divRank) continue;
    for (const entry of divRank.entries) {
      map.set(entry.schoolId, entry.rank);
    }
  }
  return map;
}

function buildAnalystVerdict(params: {
  school: School;
  rank: number;
  total: number;
  trendTag: YoutubeSambaTrendTag;
  interpreteName: string;
  interpreteOvr: number;
  sambaQuality: number;
  enredoCategory: EnredoCategory;
  viralThemeOfYear: EnredoCategory;
  ensaiosCount: number;
  isReigningChamp: boolean;
}): string {
  const {
    school,
    rank,
    total,
    trendTag,
    interpreteName,
    interpreteOvr,
    sambaQuality,
    enredoCategory,
    viralThemeOfYear,
    ensaiosCount,
    isReigningChamp,
  } = params;

  if (trendTag === 'viral_nacional') {
    if (enredoCategory === viralThemeOfYear) {
      return `Fenômeno de Janeiro: refrão chiclete aliado à onda ${ENREDO_CATEGORY_LABELS[enredoCategory].toLowerCase()} e à voz marcante de ${interpreteName} explodiu em cortes e ensaios no YouTube.`;
    }
    return `Obra mais comentada do pré-Carnaval: ${interpreteName} incendiou as gravações oficiais e os vídeos da quadra da ${school.shortName} lideram os compartilhamentos.`;
  }

  if (trendTag === 'zebra_digital') {
    return `Surpresa de Janeiro! Mesmo fora do eixo das maiores torcidas, a obra da ${school.shortName} viralizou organicamente pela força melódica e ganhou o coração dos sambistas.`;
  }

  if (trendTag === 'hit_arquibancada') {
    if (ensaiosCount >= 6) {
      return `Clipes dos ensaios de rua bombaram no YouTube: a comunidade da ${school.shortName} já canta o hino a plenos pulmões e pressiona as favoritas.`;
    }
    if (isReigningChamp) {
      return `Defendendo o título com moral alta, a ${school.shortName} manteve enorme engajamento digital e coloca o samba novamente na ponta da língua do público.`;
    }
    return `Peso de camisa e refrão forte: torcida organizada e sócios empurraram o samba da ${school.shortName} para o topo das paradas digitais.`;
  }

  if (trendTag === 'favorito_critica') {
    return `Obra tecnicamente elogiadíssima por comentaristas e músicos (qualidade ${Math.round(sambaQuality)}): excelente retenção no vídeo oficial, com ${interpreteName} (${interpreteOvr}) brilhando na interpretação.`;
  }

  if (trendTag === 'crescimento_organico') {
    return `Crescimento constante desde o lançamento do álbum oficial: os últimos ensaios técnicos aceleraram o ritmo de reproduções e curtidas da ${school.shortName}.`;
  }

  if (rank >= Math.max(4, total - 1)) {
    return `Obra ainda não engrenou nas plataformas digitais em Janeiro; a diretoria aposta nos ensaios técnicos finais para tentar virar o jogo na avenida.`;
  }
  return `Desempenho estável no YouTube, sustentado principalmente pela base fiel da quadra de ${school.neighborhood}.`;
}

/**
 * Gera e publica o Ranking Oficial de Janeiro dos Sambas-Enredo Mais Ouvidos no YouTube
 * para TODAS as divisões (RJ & SP), com algoritmo vivo, realista e competitivo.
 * Idempotente para o mesmo `state.year`.
 */
export function publishJanuaryYoutubeSambaRankings(state: GameState): {
  nextState: GameState;
  publishedNow: boolean;
  addedNews: MarketNewsItem[];
} {
  // Evita republicar duas vezes no mesmo ano
  const existingAny = Object.values(state.youtubeSambaRankings ?? {})[0];
  if (existingAny && existingAny.year === state.year) {
    return { nextState: state, publishedNow: false, addedNews: [] };
  }

  const year = state.year;
  const viralThemeOfYear = pickViralThemeOfYear(year);
  const prevRankMap = getPreviousYearRankMap(state);
  const digitalGrowthFactor = 1 + Math.min(0.32, Math.max(0, year - 2027) * 0.025);

  // Indexa intérprete e mestre de bateria por escola em O(1)
  const interpBySchool = new Map<string, Professional>();
  const mestreBySchool = new Map<string, Professional>();
  for (const pro of Object.values(state.professionals)) {
    if (!pro.schoolId) continue;
    if (pro.role === 'interprete') interpBySchool.set(pro.schoolId, pro);
    else if (pro.role === 'mestre_bateria') mestreBySchool.set(pro.schoolId, pro);
  }

  const rankingsByDivision: Partial<Record<DivisionId, DivisionYoutubeSambaRanking>> = {};
  const allEntries: YoutubeSambaRankEntry[] = [];
  const nextSchools: Record<string, School> = { ...state.schools };
  const addedNews: MarketNewsItem[] = [];

  for (const division of Object.values(state.divisions)) {
    const divSchools = Object.values(state.schools).filter((s) => s.divisionId === division.id);
    if (divSchools.length === 0) continue;

    const scale = getDivisionBaseViews(division);
    const tierRefPrestige =
      division.tier === 1 ? 82 : division.tier === 2 ? 68 : division.tier === 3 ? 58 : 48;

    const scored = divSchools.map((school) => {
      const prep = school.preparation;
      const samba = prep.samba;
      const enredo = prep.enredo;
      const interp = interpBySchool.get(school.id);
      const mestre = mestreBySchool.get(school.id);
      const quadra = computeQuadraProfile(school, division, year);
      const boardFx = computeSchoolBoardEffects(school);

      const melodia = samba?.melodia ?? clamp(58 + (school.prestige - 50) * 0.35, 52, 82);
      const letra = samba?.letra ?? clamp(58 + (school.prestige - 50) * 0.32, 52, 82);
      const empolgacaoQuadra = samba?.empolgacaoQuadra ?? clamp(60 + (school.community - 50) * 0.35, 54, 84);
      const sambaQuality = melodia * 0.36 + letra * 0.24 + empolgacaoQuadra * 0.40;

      const interpOvr = interp?.overall ?? Math.max(54, school.prestige - 10);
      const interpRep = interp?.reputation ?? interpOvr;
      const interpEmpolg = interp?.attributes?.empolgacao ?? interpOvr;
      const interpPower = interpOvr * 0.45 + interpRep * 0.30 + interpEmpolg * 0.25;
      const mestreBoost = ((mestre?.overall ?? 62) - 60) * 0.14;

      const enredoCat: EnredoCategory = enredo?.category ?? 'folclorico';
      const enredoComm = enredo?.potencialComunidade ?? 74;
      const enredoPot = enredo?.potencialEnredo ?? 74;
      const themeWaveBonus =
        enredoCat === viralThemeOfYear
          ? 6.2
          : enredoCat === 'patrocinado'
            ? -3.5
            : enredoCat === 'afro' || enredoCat === 'homenagem'
              ? 1.8
              : 0;

      // Peso de torcida, comunidade, títulos, sócio-torcedor e quadra
      const fanbasePower =
        school.community * 0.44 +
        school.prestige * 0.34 +
        Math.min(14, school.historicalTitles * 1.4 + school.accessTitles * 0.5) +
        quadra.socioLevel * 2.4 +
        Math.min(8, (quadra.socioMembers / 1600) * 8) +
        (quadra.quadraLevel - 2) * 1.8;

      // Engajamento real de pré-Carnaval: ensaios (geram vídeos virais!) + diretoria administrativa
      const ensaioBuzz = Math.min(12, prep.ensaiosCount) * 0.85;
      const boardProfile = school.internalBoard?.executiveBoard.profile;
      const secProfile = school.internalBoard?.generalSecretary.profile;
      const vpProfile = school.internalBoard?.vicePresidency.profile;
      const boardDigitalBonus =
        (boardProfile === 'administrador_popular' || boardProfile === 'estrategista_mercado' ? 2.4 : 0) +
        (secProfile === 'gestao_social' ? 1.8 : 0) +
        (vpProfile === 'captador_recursos' ? 1.2 : 0) +
        (boardFx.governanceHealth - 65) * 0.06;

      // Narrativa de temporada (campeã defendendo título ou recém-promovida empolgando)
      const isReigningChamp = school.lastRank === 1 && school.lastSeasonMovement === 'stayed';
      const storyBuzz =
        isReigningChamp
          ? 3.8
          : school.lastSeasonMovement === 'promoted'
            ? 2.6
            : school.lastSeasonMovement === 'relegated' && school.prestige >= 74
              ? 2.0
              : 0;

      // Centelha viral orgânica (permite zebras digitais reais e disputa imprevisível ano a ano!)
      const u1 = Math.random();
      const u2 = seededUnit(`yt-spark-${year}-${school.id}`);
      const organicVariance = (u1 - 0.5) * 11.5 + (u2 - 0.5) * 5.0;
      const viralBreakout =
        sambaQuality >= 81 && u1 > 0.82
          ? 7.5 + (u1 - 0.82) * 38 // explosão viral de refrão chiclete!
          : sambaQuality >= 76 && school.prestige < tierRefPrestige && u1 > 0.86
            ? 9.0 // zebra digital!
            : 0;
      const crisisDrag = school.financialCrisis && !school.financialCrisis.settled ? -4.2 : 0;

      const rawPower =
        sambaQuality * 0.35 +
        interpPower * 0.21 +
        fanbasePower * 0.24 +
        (enredoComm * 0.6 + enredoPot * 0.4) * 0.11 +
        mestreBoost +
        themeWaveBonus +
        ensaioBuzz +
        boardDigitalBonus +
        storyBuzz +
        organicVariance +
        viralBreakout +
        crisisDrag;

      const hypeScore = clamp(Math.round(rawPower), 22, 99);

      return {
        school,
        enredoTitle: enredo?.title ?? `Enredo Oficial ${year}`,
        enredoCategory: enredoCat,
        composers: samba?.composers ?? `Ala de Compositores da ${school.shortName}`,
        interpreteName: interp?.name ?? 'Carro de Som Oficial',
        interpreteOverall: interpOvr,
        mestreBateriaName: mestre?.name ?? 'Direção de Bateria',
        sambaQuality,
        fanbasePower,
        hypeScore,
        rawPower,
        viralBreakout,
        isReigningChamp,
        ensaiosCount: prep.ensaiosCount,
      };
    });

    // Ordena do mais ouvido ao menos ouvido (sem empates exatos de visualizações)
    scored.sort((a, b) => {
      if (b.rawPower !== a.rawPower) return b.rawPower - a.rawPower;
      return b.school.community - a.school.community;
    });

    const totalSchools = scored.length;
    const minPower = scored[totalSchools - 1]?.rawPower ?? 50;
    const maxPower = scored[0]?.rawPower ?? 90;
    const span = Math.max(8, maxPower - minPower);

    let prevViews = Number.MAX_SAFE_INTEGER;
    const entries: YoutubeSambaRankEntry[] = scored.map((item, idx) => {
      const rank = idx + 1;
      const norm = clamp((item.rawPower - minPower) / span, 0, 1);
      // Curva exponencial realista de YouTube (os top 3 concentram fatia bem maior de plays!)
      const powerLaw = Math.pow(norm, 1.85);
      const rawViews =
        (scale.minViews + powerLaw * (scale.maxViews - scale.minViews) * (0.76 + (item.hypeScore / 100) * 0.32)) *
        digitalGrowthFactor;
      const jitter = 0.96 + seededUnit(`yt-v-${year}-${item.school.id}`) * 0.08;
      let views = Math.max(scale.minViews, Math.round((rawViews * jitter) / 100) * 100);
      if (views >= prevViews) {
        views = Math.max(1_000, prevViews - Math.max(100, Math.round(prevViews * 0.015)));
      }
      prevViews = views;

      // Métricas de engajamento coerentes com a qualidade do samba e paixão da comunidade
      const likeRate = clamp(
        0.045 + (item.sambaQuality / 100) * 0.042 + (item.school.community / 100) * 0.022 + (item.viralBreakout > 0 ? 0.014 : 0),
        0.04,
        0.135
      );
      const likes = Math.max(120, Math.round(views * likeRate));
      const comments = Math.max(
        18,
        Math.round(likes * (0.065 + seededUnit(`yt-c-${year}-${item.school.id}`) * 0.055))
      );
      const replayRatePct = clamp(
        Math.round(48 + (item.sambaQuality - 55) * 0.92 + (item.viralBreakout > 0 ? 8 : 0) + (rank <= 3 ? 5 : 0)),
        42,
        98
      );

      // Classificação editorial (Tendência do YouTube)
      const isUnderdog = item.school.prestige < tierRefPrestige - 4;
      let trendTag: YoutubeSambaTrendTag;
      if (rank === 1 && (item.hypeScore >= 82 || item.viralBreakout > 0)) {
        trendTag = isUnderdog ? 'zebra_digital' : 'viral_nacional';
      } else if (rank <= 3 && isUnderdog) {
        trendTag = 'zebra_digital';
      } else if (rank <= 3 && item.sambaQuality >= 84 && item.sambaQuality > item.fanbasePower) {
        trendTag = 'favorito_critica';
      } else if (rank <= 3) {
        trendTag = 'hit_arquibancada';
      } else if (item.sambaQuality >= 82 && rank <= Math.ceil(totalSchools * 0.55)) {
        trendTag = 'favorito_critica';
      } else if (rank <= Math.ceil(totalSchools * 0.6)) {
        trendTag = 'crescimento_organico';
      } else {
        trendTag = 'discreto';
      }

      // Impacto competitivo real na avenida (Fevereiro) — "Samba na Boca do Povo"
      let paradeSambaBoost = 0;
      if (rank === 1) {
        paradeSambaBoost = item.viralBreakout > 0 ? 1.35 : 1.15;
      } else if (rank === 2) {
        paradeSambaBoost = 0.85;
      } else if (rank === 3) {
        paradeSambaBoost = 0.55;
      } else if (rank <= Math.ceil(totalSchools * 0.42)) {
        paradeSambaBoost = 0.25;
      } else if (division.tier <= 2 && rank >= totalSchools - 1) {
        paradeSambaBoost = -0.45;
      } else if (rank === totalSchools) {
        paradeSambaBoost = -0.25;
      }
      paradeSambaBoost = Number(paradeSambaBoost.toFixed(2));

      // Bônus realista de streaming / monetização + empolgação de quadra para o Top 3
      const tierRevBase =
        division.tier === 1
          ? 180_000
          : division.tier === 2
            ? 75_000
            : division.tier === 3
              ? 30_000
              : 14_000;
      const streamingRevenueBonus =
        rank === 1
          ? Math.round(tierRevBase * 1.0)
          : rank === 2
            ? Math.round(tierRevBase * 0.6)
            : rank === 3
              ? Math.round(tierRevBase * 0.35)
              : 0;

      if (streamingRevenueBonus > 0 || rank === 1) {
        const sc = nextSchools[item.school.id];
        if (sc) {
          nextSchools[item.school.id] = {
            ...sc,
            budget: sc.budget + streamingRevenueBonus,
            community: rank === 1 ? Math.min(99, sc.community + 1) : sc.community,
          };
        }
      }

      const analystVerdict = buildAnalystVerdict({
        school: item.school,
        rank,
        total: totalSchools,
        trendTag,
        interpreteName: item.interpreteName,
        interpreteOvr: item.interpreteOverall,
        sambaQuality: item.sambaQuality,
        enredoCategory: item.enredoCategory,
        viralThemeOfYear,
        ensaiosCount: item.ensaiosCount,
        isReigningChamp: item.isReigningChamp,
      });

      const entry: YoutubeSambaRankEntry = {
        rank,
        schoolId: item.school.id,
        schoolName: item.school.name,
        schoolShortName: item.school.shortName,
        divisionId: division.id,
        divisionShortName: division.shortName,
        city: division.city,
        enredoTitle: item.enredoTitle,
        enredoCategory: item.enredoCategory,
        composers: item.composers,
        interpreteName: item.interpreteName,
        interpreteOverall: item.interpreteOverall,
        mestreBateriaName: item.mestreBateriaName,
        views,
        likes,
        comments,
        replayRatePct,
        hypeScore: item.hypeScore,
        trendTag,
        analystVerdict,
        paradeSambaBoost,
        streamingRevenueBonus,
        previousYearRank: prevRankMap.get(item.school.id) ?? null,
      };
      allEntries.push(entry);
      return entry;
    });

    const leader = entries[0];
    const totalDivisionViews = entries.reduce((acc, e) => acc + e.views, 0);
    const headline = `${leader.schoolShortName} lidera o YouTube no ${division.shortName} com ${formatYoutubeViews(leader.views)} visualizações!`;

    rankingsByDivision[division.id] = {
      year,
      divisionId: division.id,
      city: division.city,
      publishedMonth: YOUTUBE_RANKING_MONTH,
      totalDivisionViews,
      leaderSchoolId: leader.schoolId,
      viralThemeOfYear,
      headline,
      entries,
    };

    // Notícias de capa de Janeiro para as elites (RJ e SP) e destaques do jogador
    if (division.id === 'RJ_ESPECIAL' || division.id === 'SP_ESPECIAL') {
      const runnerUp = entries[1];
      addedNews.push({
        id: `news_yt_${year}_${division.id}`,
        year,
        city: division.city,
        type: 'regulation',
        headline: `YouTube Janeiro (${division.shortName}): ${leader.schoolShortName} dispara em 1º com ${formatYoutubeViews(leader.views)} plays!`,
        detail: `Puxado por ${leader.interpreteName}, o hino "${leader.enredoTitle}" lidera o pré-Carnaval${runnerUp ? ` à frente da ${runnerUp.schoolShortName} (${formatYoutubeViews(runnerUp.views)})` : ''} e rende ${formatCurrency(leader.streamingRevenueBonus)} em engajamento digital.`,
      });
    } else if (leader.trendTag === 'zebra_digital' && division.tier <= 3) {
      addedNews.push({
        id: `news_yt_zebra_${year}_${division.id}`,
        year,
        city: division.city,
        type: 'regulation',
        headline: `Zebra no YouTube (${division.shortName}): ${leader.schoolShortName} assume o topo dos sambas mais ouvidos!`,
        detail: `Com ${formatYoutubeViews(leader.views)} visualizações em Janeiro, a obra "${leader.enredoTitle}" virou febre nas redes sociais.`,
      });
    }
  }

  // Destaque especial para a escola do jogador se estiver fora da manchete de líder da elite
  if (state.playerSchoolId && !state.directorMode) {
    const playerEntry = allEntries.find((e) => e.schoolId === state.playerSchoolId);
    if (playerEntry && !(playerEntry.rank === 1 && (playerEntry.divisionId === 'RJ_ESPECIAL' || playerEntry.divisionId === 'SP_ESPECIAL'))) {
      const bonusTxt =
        playerEntry.streamingRevenueBonus > 0
          ? ` (+${formatCurrency(playerEntry.streamingRevenueBonus)} de engajamento)`
          : '';
      addedNews.push({
        id: `news_yt_player_${year}_${playerEntry.schoolId}`,
        year,
        city: playerEntry.city,
        type: 'regulation',
        headline: `Ranking YouTube de Janeiro: ${playerEntry.schoolShortName} aparece em ${playerEntry.rank}º no ${playerEntry.divisionShortName} (${formatYoutubeViews(playerEntry.views)} plays)`,
        detail: `${playerEntry.analystVerdict}${bonusTxt}`,
      });
    }
  }

  const youtubeNationalTop10 = [...allEntries]
    .sort((a, b) => b.views - a.views)
    .slice(0, 10)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  return {
    nextState: {
      ...state,
      schools: nextSchools,
      youtubeSambaRankings: rankingsByDivision,
      youtubeNationalTop10,
      news: addedNews.length > 0 ? [...addedNews, ...state.news].slice(0, 60) : state.news,
    },
    publishedNow: true,
    addedNews,
  };
}

/**
 * Arquiva o Ranking YouTube da temporada encerrada no histórico anual (até 12 Carnavais)
 * e limpa o ranking vigente para aguardar o próximo Janeiro.
 */
export function archiveYoutubeRankingsForNextSeason(state: GameState): {
  nextHistory: SeasonYoutubeSambaSnapshot[];
} {
  const prevHistory = state.youtubeSambaHistory ?? [];
  const current = state.youtubeSambaRankings;
  if (!current || Object.keys(current).length === 0) {
    return { nextHistory: prevHistory };
  }

  const firstDiv = Object.values(current)[0];
  if (!firstDiv) return { nextHistory: prevHistory };

  const alreadyArchived = prevHistory.some((h) => h.year === firstDiv.year);
  if (alreadyArchived) {
    return { nextHistory: prevHistory };
  }

  const snapshot: SeasonYoutubeSambaSnapshot = {
    year: firstDiv.year,
    viralThemeOfYear: firstDiv.viralThemeOfYear,
    rankingsByDivision: current,
    nationalTop10: state.youtubeNationalTop10 ?? [],
  };

  return {
    nextHistory: [snapshot, ...prevHistory].slice(0, 12),
  };
}

/**
 * Consulta rápida da posição e impacto do samba de uma escola no Ranking YouTube do ano atual.
 */
export function getSchoolYoutubeRankingEntry(
  state: GameState | undefined,
  schoolId: string
): YoutubeSambaRankEntry | null {
  if (!state?.youtubeSambaRankings) return null;
  const school = state.schools[schoolId];
  if (!school) return null;
  const divRank = state.youtubeSambaRankings[school.divisionId];
  if (!divRank || divRank.year !== state.year) return null;
  return divRank.entries.find((e) => e.schoolId === schoolId) ?? null;
}

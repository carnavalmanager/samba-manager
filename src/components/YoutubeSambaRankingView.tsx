/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Flame,
  Heart,
  MessageCircle,
  Mic2,
  Minus,
  Music,
  PlayCircle,
  Repeat,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  CityId,
  DivisionId,
  DivisionYoutubeSambaRanking,
  ENREDO_CATEGORY_LABELS,
  GameState,
  YoutubeSambaRankEntry,
} from '../types/carnaval';
import { getDivisionOrderForCity } from '../data/leagues';
import { getCurrentMonthInfo, getMonthIndex } from '../engine/calendar';
import { formatCurrency } from '../engine/scoring';
import {
  YOUTUBE_RANKING_MONTH,
  YOUTUBE_TREND_META,
  formatYoutubeViews,
} from '../engine/youtubeSambaRanking';
import { SchoolCrest } from './SchoolCrest';

interface YoutubeSambaRankingViewProps {
  state: GameState;
  onInspectSchool?: (schoolId: string) => void;
}

type ViewScope = 'RJ' | 'SP' | 'NATIONAL';

interface SeasonChartBundle {
  year: number;
  isCurrentSeason: boolean;
  rankingsByDivision: Partial<Record<DivisionId, DivisionYoutubeSambaRanking>>;
  nationalTop10: YoutubeSambaRankEntry[];
}

function formatBoost(boost: number): string {
  if (boost > 0) return `+${boost.toFixed(2).replace('.', ',')} pts`;
  if (boost < 0) return `${boost.toFixed(2).replace('.', ',')} pts`;
  return 'Neutro';
}

function RankDeltaBadge({ rank, prevRank }: { rank: number; prevRank?: number | null }) {
  if (prevRank === null || prevRank === undefined) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#7B849B]">
        Novo
      </span>
    );
  }
  const diff = prevRank - rank;
  if (diff > 0) {
    return (
      <span
        title={`Subiu ${diff} posição(ões) em relação ao ano anterior (era ${prevRank}º)`}
        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold tabular-nums text-emerald-400"
      >
        <ArrowUpRight className="h-3 w-3" />
        +{diff}
      </span>
    );
  }
  if (diff < 0) {
    return (
      <span
        title={`Caiu ${Math.abs(diff)} posição(ões) em relação ao ano anterior (era ${prevRank}º)`}
        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold tabular-nums text-rose-400"
      >
        <ArrowDownRight className="h-3 w-3" />
        {diff}
      </span>
    );
  }
  return (
    <span
      title={`Manteve a ${rank}ª colocação do ano anterior`}
      className="inline-flex items-center gap-0.5 font-mono text-[10px] tabular-nums text-[#7B849B]"
    >
      <Minus className="h-2.5 w-2.5" />
    </span>
  );
}

export function YoutubeSambaRankingView({
  state,
  onInspectSchool,
}: YoutubeSambaRankingViewProps) {
  const playerSchool = state.playerSchoolId ? state.schools[state.playerSchoolId] : null;
  const defaultCity: CityId = playerSchool?.city ?? state.selectedCity ?? 'RJ';
  const defaultDivision: DivisionId =
    playerSchool?.divisionId ?? state.selectedDivisionId ?? 'RJ_ESPECIAL';

  const currentRankingsCount = Object.keys(state.youtubeSambaRankings ?? {}).length;
  const hasCurrentPublished =
    currentRankingsCount > 0 &&
    Object.values(state.youtubeSambaRankings ?? {})[0]?.year === state.year;

  const availableSeasons = useMemo<SeasonChartBundle[]>(() => {
    const list: SeasonChartBundle[] = [];
    if (hasCurrentPublished && state.youtubeSambaRankings) {
      list.push({
        year: state.year,
        isCurrentSeason: true,
        rankingsByDivision: state.youtubeSambaRankings,
        nationalTop10: state.youtubeNationalTop10 ?? [],
      });
    }
    for (const snap of state.youtubeSambaHistory ?? []) {
      if (list.some((item) => item.year === snap.year)) continue;
      list.push({
        year: snap.year,
        isCurrentSeason: false,
        rankingsByDivision: snap.rankingsByDivision,
        nationalTop10: snap.nationalTop10,
      });
    }
    return list.sort((a, b) => b.year - a.year);
  }, [hasCurrentPublished, state.year, state.youtubeNationalTop10, state.youtubeSambaHistory, state.youtubeSambaRankings]);

  const [selectedYear, setSelectedYear] = useState<number>(() =>
    availableSeasons[0]?.year ?? state.year
  );
  const [scope, setScope] = useState<ViewScope>(defaultCity);
  const [selectedDivisionId, setSelectedDivisionId] = useState<DivisionId>(defaultDivision);

  const activeBundle = useMemo<SeasonChartBundle | null>(() => {
    if (availableSeasons.length === 0) return null;
    return availableSeasons.find((s) => s.year === selectedYear) ?? availableSeasons[0];
  }, [availableSeasons, selectedYear]);

  const monthIdx = getMonthIndex(state);
  const currentMonth = getCurrentMonthInfo(state);

  const cityDivisions = useMemo(() => {
    const city: CityId = scope === 'SP' ? 'SP' : 'RJ';
    return getDivisionOrderForCity(city)
      .map((divId) => state.divisions[divId])
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
  }, [scope, state.divisions]);

  const effectiveDivisionId: DivisionId = useMemo(() => {
    if (scope === 'NATIONAL') return selectedDivisionId;
    const belongsToScope = cityDivisions.some((d) => d.id === selectedDivisionId);
    if (belongsToScope) return selectedDivisionId;
    if (playerSchool && playerSchool.city === scope) return playerSchool.divisionId;
    return cityDivisions[0]?.id ?? 'RJ_ESPECIAL';
  }, [cityDivisions, playerSchool, scope, selectedDivisionId]);

  const activeDivisionRanking: DivisionYoutubeSambaRanking | null =
    activeBundle && scope !== 'NATIONAL'
      ? activeBundle.rankingsByDivision[effectiveDivisionId] ?? null
      : null;

  const displayedEntries: YoutubeSambaRankEntry[] =
    scope === 'NATIONAL'
      ? activeBundle?.nationalTop10 ?? []
      : activeDivisionRanking?.entries ?? [];

  const maxViews = Math.max(1, displayedEntries[0]?.views ?? 1);
  const podiumEntries = displayedEntries.slice(0, 3);
  const playerEntryInView = playerSchool
    ? displayedEntries.find((e) => e.schoolId === playerSchool.id) ?? null
    : null;

  const handleSelectScope = (nextScope: ViewScope) => {
    setScope(nextScope);
    if (nextScope === 'RJ' || nextScope === 'SP') {
      const targetDivs = getDivisionOrderForCity(nextScope);
      if (playerSchool && playerSchool.city === nextScope) {
        setSelectedDivisionId(playerSchool.divisionId);
      } else if (!targetDivs.includes(selectedDivisionId)) {
        setSelectedDivisionId(targetDivs[0]);
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho Editorial do Ranking YouTube */}
      <section className="overflow-hidden rounded-xl border border-[#222836] bg-[#10131B]">
        <div className="flex h-[3px] w-full bg-gradient-to-r from-rose-500 via-[#D4AF37] to-rose-500" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/35 bg-rose-500/12 px-2.5 py-1 text-[11px] font-semibold text-rose-300">
                  <PlayCircle className="h-3.5 w-3.5" />
                  Parada Oficial de Janeiro
                </span>
                {activeBundle && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#F2D675]">
                    Carnaval {activeBundle.year}
                  </span>
                )}
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[#F7F5F0] sm:text-2xl">
                Ranking YouTube de Sambas-Enredo
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-[#98A0B3]">
                Todo mês de Janeiro, os clipes oficiais e ensaios de quadra revelam os sambas-enredo
                mais ouvidos em todas as divisões do Rio de Janeiro e de São Paulo. Os líderes ganham
                receita digital e chegam com o hino na boca do povo em Fevereiro.
              </p>
            </div>

            {/* Seletor de Temporada */}
            {availableSeasons.length > 0 && (
              <div className="flex items-center gap-2 self-start lg:self-auto">
                <label
                  htmlFor="yt-season-select"
                  className="text-[11px] font-medium text-[#7B849B] whitespace-nowrap"
                >
                  Edição:
                </label>
                <select
                  id="yt-season-select"
                  value={activeBundle?.year ?? state.year}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 font-mono text-xs font-semibold text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none cursor-pointer"
                >
                  {availableSeasons.map((bundle) => (
                    <option key={bundle.year} value={bundle.year}>
                      Janeiro / {bundle.year} {bundle.isCurrentSeason ? '(Atual)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Filtros de Escopo (RJ / SP / Top 10 Geral Brasil) */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
            <div className="inline-flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'RJ' as const, label: 'Rio de Janeiro (5 divisões)' },
                  { id: 'SP' as const, label: 'São Paulo (8 divisões)' },
                  { id: 'NATIONAL' as const, label: 'Top 10 Geral Brasil' },
                ] as const
              ).map((tab) => {
                const active = scope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectScope(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D4AF37]/60 bg-[#D4AF37]/14 text-[#F2D675]'
                        : 'border-[#222836] bg-[#0B0E14] text-[#98A0B3] hover:border-[#343C52] hover:text-[#F1EFEA]'
                    }`}
                  >
                    {tab.id === 'NATIONAL' && <Flame className="h-3.5 w-3.5 text-rose-400" />}
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {!hasCurrentPublished && state.phase === 'preparation' && (
              <div className="inline-flex items-center gap-1.5 text-[11px] text-[#98A0B3]">
                <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>
                  Mês atual: <strong className="text-[#F1EFEA]">{currentMonth.fullName}</strong> ·
                  Ranking {state.year} sai em <strong className="text-[#F2D675]">Janeiro</strong>
                </span>
              </div>
            )}
          </div>

          {/* Seletor de Divisão dentro de RJ ou SP */}
          {scope !== 'NATIONAL' && (
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {cityDivisions.map((div) => {
                const active = effectiveDivisionId === div.id;
                const isPlayerDiv = playerSchool?.divisionId === div.id;
                return (
                  <button
                    key={div.id}
                    type="button"
                    onClick={() => setSelectedDivisionId(div.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37] font-semibold text-[#090B10]'
                        : 'border-[#222836] bg-[#0D1017] text-[#B0B7C8] hover:border-[#394259] hover:text-white'
                    }`}
                  >
                    <span>{div.shortName}</span>
                    {isPlayerDiv && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          active ? 'bg-[#090B10]' : 'bg-[#D4AF37]'
                        }`}
                        title="Sua divisão"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Aviso quando o ano atual ainda não chegou em Janeiro, mas há edições anteriores arquivadas */}
      {!hasCurrentPublished && activeBundle && (
        <div className="flex flex-col gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/[0.06] px-4 py-3 text-xs text-[#E6E3DC] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-[#F2D675]" />
            <span>
              A edição de <strong>Janeiro/{state.year}</strong> ainda será publicada (faltam{' '}
              <strong className="font-mono tabular-nums">
                {Math.max(1, YOUTUBE_RANKING_MONTH - monthIdx)}
              </strong>{' '}
              mês(es)). Exibindo o arquivo oficial de <strong>Janeiro/{activeBundle.year}</strong>.
            </span>
          </div>
        </div>
      )}

      {/* Estado de pré-lançamento (1º ano antes de Janeiro) */}
      {!activeBundle ? (
        <section className="rounded-xl border border-[#222836] bg-[#10131B] p-6 sm:p-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400">
              <PlayCircle className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-[#F7F5F0]">
              Ranking Oficial de Janeiro/{state.year} em Preparação
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#98A0B3]">
              Os números consolidados do YouTube são divulgados todo mês de{' '}
              <strong className="text-[#F2D675]">Janeiro</strong> para todas as 13 divisões do Rio
              de Janeiro e de São Paulo — logo após a consagração dos sambas-enredo e o início dos
              ensaios de quadra e de rua.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
              <div className="rounded-lg border border-[#222836] bg-[#0B0E14] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2D675]">
                  <Music className="h-3.5 w-3.5" />
                  Força da Obra & Voz
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#98A0B3]">
                  Melodia, letra, empolgação da quadra e o peso do Intérprete oficial definem a
                  retenção e o índice de replay.
                </p>
              </div>
              <div className="rounded-lg border border-[#222836] bg-[#0B0E14] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                  <Flame className="h-3.5 w-3.5" />
                  Ensaios & Onda Viral
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#98A0B3]">
                  Ensaios geram cortes virais, enquanto zebras melódicas e o tema quente do ano
                  podem explodir organicamente.
                </p>
              </div>
              <div className="rounded-lg border border-[#222836] bg-[#0B0E14] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Impacto na Avenida
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#98A0B3]">
                  O Top 3 ganha receita extra de streaming e embalo real em Samba-Enredo e Harmonia
                  no desfile de Fevereiro.
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Faixa de Resumo da Divisão ou Panorama Nacional */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#7B849B]">
                {scope === 'NATIONAL' ? 'Audiência do Top 10 Brasil' : 'Total de Plays na Divisão'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#F7F5F0]">
                {formatYoutubeViews(
                  scope === 'NATIONAL'
                    ? displayedEntries.reduce((acc, e) => acc + e.views, 0)
                    : activeDivisionRanking?.totalDivisionViews ?? 0
                )}
              </div>
              <div className="mt-1 text-[11px] text-[#98A0B3]">
                {scope === 'NATIONAL'
                  ? 'Somatório das 10 obras mais tocadas em RJ + SP'
                  : `${displayedEntries.length} escolas avaliadas em Janeiro/${activeBundle.year}`}
              </div>
            </div>

            <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#7B849B]">
                <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
                Onda Temática do YouTube ({activeBundle.year})
              </div>
              <div className="mt-1 text-lg font-bold text-[#F2D675]">
                {ENREDO_CATEGORY_LABELS[
                  activeDivisionRanking?.viralThemeOfYear ??
                    Object.values(activeBundle.rankingsByDivision)[0]?.viralThemeOfYear ??
                    'afro'
                ]}
              </div>
              <div className="mt-1 text-[11px] text-[#98A0B3]">
                Enredos com essa pegada têm forte apelo de compartilhamento na temporada
              </div>
            </div>

            <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#7B849B]">
                {playerEntryInView ? 'Sua Escola neste Ranking' : 'Líder do Pré-Carnaval'}
              </div>
              {playerEntryInView ? (
                <>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-bold tabular-nums text-[#F2D675]">
                      {playerEntryInView.rank}º
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#F7F5F0]">
                      {formatYoutubeViews(playerEntryInView.views)} plays
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#98A0B3]">
                    Avenida:{' '}
                    <strong
                      className={
                        playerEntryInView.paradeSambaBoost > 0
                          ? 'text-emerald-300'
                          : playerEntryInView.paradeSambaBoost < 0
                            ? 'text-rose-300'
                            : 'text-[#C6CBD6]'
                      }
                    >
                      {formatBoost(playerEntryInView.paradeSambaBoost)}
                    </strong>
                    {playerEntryInView.streamingRevenueBonus > 0 && (
                      <>
                        {' '}
                        · Receita:{' '}
                        <strong className="text-[#F2D675]">
                          +{formatCurrency(playerEntryInView.streamingRevenueBonus)}
                        </strong>
                      </>
                    )}
                  </div>
                </>
              ) : displayedEntries[0] ? (
                <>
                  <div className="mt-1 truncate text-base font-bold text-[#F7F5F0]">
                    {displayedEntries[0].schoolShortName}
                  </div>
                  <div className="mt-1 text-[11px] text-[#98A0B3]">
                    <strong className="font-mono tabular-nums text-[#F2D675]">
                      {formatYoutubeViews(displayedEntries[0].views)}
                    </strong>{' '}
                    plays · {displayedEntries[0].interpreteName}
                  </div>
                </>
              ) : null}
            </div>
          </section>

          {/* Pódio dos 3 Sambas Mais Ouvidos */}
          {podiumEntries.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                  <Trophy className="h-4 w-4 text-[#D4AF37]" />
                  {scope === 'NATIONAL'
                    ? 'Pódio Nacional do YouTube (RJ + SP)'
                    : `Pódio do YouTube · ${state.divisions[effectiveDivisionId]?.name ?? ''}`}
                </h2>
                {activeDivisionRanking && scope !== 'NATIONAL' && (
                  <span className="hidden text-xs text-[#98A0B3] md:inline">
                    {activeDivisionRanking.headline}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
                {podiumEntries.map((entry, index) => {
                  const school = state.schools[entry.schoolId];
                  const trend = YOUTUBE_TREND_META[entry.trendTag];
                  const isPlayer = entry.schoolId === state.playerSchoolId;
                  const rankStyles =
                    index === 0
                      ? 'border-[#D4AF37]/55 bg-gradient-to-b from-[#D4AF37]/[0.10] to-[#10131B]'
                      : index === 1
                        ? 'border-slate-400/35 bg-gradient-to-b from-slate-300/[0.06] to-[#10131B]'
                        : 'border-amber-700/40 bg-gradient-to-b from-amber-700/[0.08] to-[#10131B]';
                  const rankBadge =
                    index === 0
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : index === 1
                        ? 'bg-slate-300 text-[#090B10]'
                        : 'bg-amber-600 text-[#090B10]';

                  return (
                    <article
                      key={`${entry.schoolId}-${entry.rank}`}
                      className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${rankStyles} ${
                        isPlayer ? 'ring-1 ring-[#D4AF37]/60' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold tabular-nums ${rankBadge}`}
                            >
                              {entry.rank}º
                            </span>
                            {school && (
                              <div className="shrink-0">
                                <SchoolCrest school={school} size={32} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onInspectSchool?.(entry.schoolId)}
                                className="block truncate text-left text-sm font-bold text-[#F7F5F0] hover:text-[#F2D675] cursor-pointer"
                              >
                                {entry.schoolShortName}
                              </button>
                              <div className="flex items-center gap-1.5 text-[10px] text-[#98A0B3]">
                                <span>
                                  {entry.city} · {entry.divisionShortName}
                                </span>
                                {scope !== 'NATIONAL' && (
                                  <RankDeltaBadge
                                    rank={entry.rank}
                                    prevRank={entry.previousYearRank}
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${trend.badgeClass}`}
                          >
                            {trend.shortLabel}
                          </span>
                        </div>

                        <div className="mt-3 rounded-lg border border-white/[0.06] bg-[#0B0E14]/80 p-3">
                          <div className="line-clamp-2 text-xs font-semibold text-[#F7F5F0]">
                            &ldquo;{entry.enredoTitle}&rdquo;
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#98A0B3]">
                            <span className="inline-flex items-center gap-1">
                              <Mic2 className="h-3 w-3 text-[#D4AF37]" />
                              {entry.interpreteName}
                              <span className="font-mono text-[10px] text-[#7B849B]">
                                ({entry.interpreteOverall})
                              </span>
                            </span>
                            <span className="text-[#4B5568]">•</span>
                            <span className="truncate">{entry.composers}</span>
                          </div>
                        </div>

                        {/* Métricas YouTube */}
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          <div className="rounded-lg bg-[#0B0E14] px-2.5 py-2">
                            <div className="text-[10px] text-[#7B849B]">Visualizações</div>
                            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#F7F5F0]">
                              {formatYoutubeViews(entry.views)}
                            </div>
                          </div>
                          <div className="rounded-lg bg-[#0B0E14] px-2.5 py-2">
                            <div className="text-[10px] text-[#7B849B]">Curtidas</div>
                            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-rose-300">
                              {formatYoutubeViews(entry.likes)}
                            </div>
                          </div>
                          <div className="rounded-lg bg-[#0B0E14] px-2.5 py-2">
                            <div className="text-[10px] text-[#7B849B]">Replay</div>
                            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-300">
                              {entry.replayRatePct}%
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 text-[11px] leading-relaxed text-[#B8C0D2]">
                          {entry.analystVerdict}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
                        <span className="font-semibold text-emerald-300">
                          Avenida: {formatBoost(entry.paradeSambaBoost)}
                        </span>
                        {entry.streamingRevenueBonus > 0 && (
                          <span className="font-mono font-semibold tabular-nums text-[#F2D675]">
                            +{formatCurrency(entry.streamingRevenueBonus)}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Tabela Completa da Divisão ou Top 10 Geral */}
          <section className="overflow-hidden rounded-xl border border-[#222836] bg-[#10131B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="text-sm font-semibold text-[#F7F5F0]">
                  {scope === 'NATIONAL'
                    ? `Classificação Top 10 Geral — Brasil (${activeBundle.year})`
                    : `Classificação Completa — ${state.divisions[effectiveDivisionId]?.name ?? ''}`}
                </h2>
                <p className="text-[11px] text-[#7B849B]">
                  Clique em qualquer escola para abrir o dossiê completo da agremiação.
                </p>
              </div>
              <div className="text-[11px] text-[#98A0B3]">
                Bônus em Samba-Enredo e Harmonia válido para o desfile de Fevereiro
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] bg-[#0B0E14]/70 text-[10px] font-semibold uppercase tracking-wider text-[#7B849B]">
                    <th className="py-2.5 pl-4 pr-2 sm:pl-5">#</th>
                    <th className="px-3 py-2.5">Escola & Samba-Enredo</th>
                    <th className="px-3 py-2.5">Intérprete</th>
                    <th className="px-3 py-2.5">Plays no YouTube</th>
                    <th className="px-3 py-2.5">Engajamento</th>
                    <th className="px-3 py-2.5">Tendência</th>
                    <th className="py-2.5 pl-3 pr-4 text-right sm:pr-5">Impacto Fev</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {displayedEntries.map((entry) => {
                    const school = state.schools[entry.schoolId];
                    const trend = YOUTUBE_TREND_META[entry.trendTag];
                    const isPlayer = entry.schoolId === state.playerSchoolId;
                    const barPct = Math.max(6, Math.round((entry.views / maxViews) * 100));

                    return (
                      <tr
                        key={`${entry.schoolId}-${entry.rank}`}
                        onClick={() => onInspectSchool?.(entry.schoolId)}
                        className={`transition-colors hover:bg-white/[0.03] cursor-pointer ${
                          isPlayer ? 'bg-[#D4AF37]/[0.08]' : ''
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 align-middle sm:pl-5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-mono text-sm font-bold tabular-nums ${
                                entry.rank === 1
                                  ? 'text-[#F2D675]'
                                  : entry.rank <= 3
                                    ? 'text-[#E6E3DC]'
                                    : 'text-[#8C95AA]'
                              }`}
                            >
                              {entry.rank}º
                            </span>
                            {scope !== 'NATIONAL' && (
                              <RankDeltaBadge rank={entry.rank} prevRank={entry.previousYearRank} />
                            )}
                          </div>
                        </td>

                        <td className="max-w-[280px] px-3 py-3 align-middle">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {school && (
                              <div className="shrink-0">
                                <SchoolCrest school={school} size={28} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`truncate font-semibold ${
                                    isPlayer ? 'text-[#F2D675]' : 'text-[#F7F5F0]'
                                  }`}
                                >
                                  {entry.schoolShortName}
                                </span>
                                {isPlayer && (
                                  <span className="rounded bg-[#D4AF37]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F2D675]">
                                    Você
                                  </span>
                                )}
                                {scope === 'NATIONAL' && (
                                  <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-medium text-[#98A0B3]">
                                    {entry.city} · {entry.divisionShortName}
                                  </span>
                                )}
                              </div>
                              <div
                                title={entry.enredoTitle}
                                className="truncate text-[11px] text-[#98A0B3]"
                              >
                                &ldquo;{entry.enredoTitle}&rdquo;
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3 align-middle">
                          <div className="font-medium text-[#E6E3DC]">{entry.interpreteName}</div>
                          <div className="text-[10px] text-[#7B849B]">
                            OVR {entry.interpreteOverall} · {ENREDO_CATEGORY_LABELS[entry.enredoCategory]}
                          </div>
                        </td>

                        <td className="min-w-[165px] px-3 py-3 align-middle">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-sm font-bold tabular-nums text-[#F7F5F0]">
                              {formatYoutubeViews(entry.views)}
                            </span>
                            <span className="font-mono text-[10px] tabular-nums text-[#7B849B]">
                              Hype {entry.hypeScore}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1A1F2E]">
                            <div
                              className={`h-full rounded-full ${
                                entry.rank === 1
                                  ? 'bg-[#D4AF37]'
                                  : entry.rank <= 3
                                    ? 'bg-rose-400'
                                    : 'bg-slate-400/70'
                              }`}
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </td>

                        <td className="px-3 py-3 align-middle">
                          <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums text-[#C6CBD6]">
                            <span className="inline-flex items-center gap-1" title="Curtidas">
                              <Heart className="h-3 w-3 text-rose-400" />
                              {formatYoutubeViews(entry.likes)}
                            </span>
                            <span className="inline-flex items-center gap-1" title="Comentários">
                              <MessageCircle className="h-3 w-3 text-sky-400" />
                              {entry.comments.toLocaleString('pt-BR')}
                            </span>
                          </div>
                          <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-emerald-300/90">
                            <Repeat className="h-2.5 w-2.5" />
                            Replay {entry.replayRatePct}%
                          </div>
                        </td>

                        <td className="px-3 py-3 align-middle">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${trend.badgeClass}`}
                          >
                            {trend.label}
                          </span>
                        </td>

                        <td className="py-3 pl-3 pr-4 text-right align-middle sm:pr-5">
                          <div
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              entry.paradeSambaBoost > 0
                                ? 'text-emerald-300'
                                : entry.paradeSambaBoost < 0
                                  ? 'text-rose-300'
                                  : 'text-[#8C95AA]'
                            }`}
                          >
                            {formatBoost(entry.paradeSambaBoost)}
                          </div>
                          {entry.streamingRevenueBonus > 0 && (
                            <div className="font-mono text-[10px] tabular-nums text-[#F2D675]">
                              +{formatCurrency(entry.streamingRevenueBonus)}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

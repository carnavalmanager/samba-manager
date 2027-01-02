/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { Award, ChevronDown, ChevronUp, Crown, History, Palette, Search, Trophy } from 'lucide-react';
import { CityId, GameState, SeasonDivisionHistory, getQuesitoLabel } from '../types/carnaval';
import {
  computeCarnavalescoCareerSummary,
  formatQuesitoAvg,
} from '../engine/carnavalescoHistory';
import { PLAYER_CARNAVALESCO_ID } from '../engine/career';
import { formatTenths } from '../engine/scoring';
import { SchoolCrest } from './SchoolCrest';

interface TrophyRoomViewProps {
  state: GameState;
  onInspectCarnavalesco?: (proId: string) => void;
}

type TrophyTab = 'by_year' | 'by_city' | 'top_rj' | 'top_sp' | 'carnavalescos';
type CarnavalescoSortBy =
  | 'main_titles'
  | 'total_titles'
  | 'avg_quesitos'
  | 'gabaritos'
  | 'seasons'
  | 'overall';

export function TrophyRoomView({ state, onInspectCarnavalesco }: TrophyRoomViewProps) {
  const [tab, setTab] = useState<TrophyTab>('by_year');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedCity, setSelectedCity] = useState<CityId>('RJ');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [carnQuery, setCarnQuery] = useState('');
  const [carnCityFilter, setCarnCityFilter] = useState<'all' | CityId>('all');
  const [carnSortBy, setCarnSortBy] = useState<CarnavalescoSortBy>('main_titles');

  const availableYears = useMemo(() => {
    const yrs = Array.from(new Set(state.history.map((h) => h.year)));
    return yrs.sort((a, b) => b - a);
  }, [state.history]);

  const byYearHistory = useMemo(() => {
    return state.history
      .filter((h) => (selectedYear === 'all' ? true : h.year === selectedYear))
      .sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        const ta = state.divisions[a.divisionId]?.tier ?? 9;
        const tb = state.divisions[b.divisionId]?.tier ?? 9;
        return ta - tb;
      });
  }, [state.history, state.divisions, selectedYear]);

  const byCityHistory = useMemo(() => {
    return state.history
      .filter((h) => h.city === selectedCity)
      .sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        const ta = state.divisions[a.divisionId]?.tier ?? 9;
        const tb = state.divisions[b.divisionId]?.tier ?? 9;
        return ta - tb;
      });
  }, [state.history, state.divisions, selectedCity]);

  const buildRanking = (city: CityId) =>
    Object.values(state.schools)
      .filter((s) => s.city === city && (s.historicalTitles > 0 || s.accessTitles > 0))
      .sort((a, b) => {
        if (b.historicalTitles !== a.historicalTitles) return b.historicalTitles - a.historicalTitles;
        if (b.accessTitles !== a.accessTitles) return b.accessTitles - a.accessTitles;
        return b.prestige - a.prestige;
      });

  const rankingRJ = useMemo(() => buildRanking('RJ'), [state.schools]);
  const rankingSP = useMemo(() => buildRanking('SP'), [state.schools]);

  const playerProId =
    state.playerRole === 'carnavalesco'
      ? (state.carnavalescoCareer?.proId ?? PLAYER_CARNAVALESCO_ID)
      : null;

  const carnavalescoRanking = useMemo(() => {
    const q = carnQuery.trim().toLowerCase();
    return Object.values(state.professionals)
      .filter((p) => p.role === 'carnavalesco')
      .filter((p) => (carnCityFilter === 'all' ? true : p.cityOrigin === carnCityFilter))
      .map((pro) => ({
        pro,
        summary: computeCarnavalescoCareerSummary(pro),
        currentSchool: pro.schoolId ? state.schools[pro.schoolId] ?? null : null,
        isPlayer: Boolean(playerProId && pro.id === playerProId),
      }))
      .filter(({ pro, currentSchool }) => {
        if (!q) return true;
        return (
          pro.name.toLowerCase().includes(q) ||
          (currentSchool?.name.toLowerCase().includes(q) ?? false) ||
          (currentSchool?.shortName.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (carnSortBy === 'main_titles') {
          if (b.summary.mainTitles !== a.summary.mainTitles) {
            return b.summary.mainTitles - a.summary.mainTitles;
          }
          if (b.summary.accessTitles !== a.summary.accessTitles) {
            return b.summary.accessTitles - a.summary.accessTitles;
          }
          if ((b.summary.avgQuesitosTenths ?? 0) !== (a.summary.avgQuesitosTenths ?? 0)) {
            return (b.summary.avgQuesitosTenths ?? 0) - (a.summary.avgQuesitosTenths ?? 0);
          }
          return b.pro.overall - a.pro.overall;
        }
        if (carnSortBy === 'total_titles') {
          if (b.summary.totalTitles !== a.summary.totalTitles) {
            return b.summary.totalTitles - a.summary.totalTitles;
          }
          if (b.summary.mainTitles !== a.summary.mainTitles) {
            return b.summary.mainTitles - a.summary.mainTitles;
          }
          return b.summary.top3Count - a.summary.top3Count;
        }
        if (carnSortBy === 'avg_quesitos') {
          const avA = a.summary.avgQuesitosTenths ?? -1;
          const avB = b.summary.avgQuesitosTenths ?? -1;
          if (avB !== avA) return avB - avA;
          return b.summary.totalSeasons - a.summary.totalSeasons;
        }
        if (carnSortBy === 'gabaritos') {
          if (b.summary.gabaritosTotal !== a.summary.gabaritosTotal) {
            return b.summary.gabaritosTotal - a.summary.gabaritosTotal;
          }
          return (b.summary.avgQuesitosTenths ?? 0) - (a.summary.avgQuesitosTenths ?? 0);
        }
        if (carnSortBy === 'seasons') {
          if (b.summary.totalSeasons !== a.summary.totalSeasons) {
            return b.summary.totalSeasons - a.summary.totalSeasons;
          }
          return b.summary.totalTitles - a.summary.totalTitles;
        }
        if (b.pro.overall !== a.pro.overall) return b.pro.overall - a.pro.overall;
        return b.summary.mainTitles - a.summary.mainTitles;
      });
  }, [state.professionals, state.schools, carnQuery, carnCityFilter, carnSortBy, playerProId]);

  const renderHistoryCard = (h: SeasonDivisionHistory) => {
    const key = `${h.year}_${h.divisionId}`;
    const expanded = expandedKey === key;
    const champSchool = state.schools[h.championId];
    return (
      <div key={key} className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C]">
        <button
          type="button"
          onClick={() => setExpandedKey(expanded ? null : key)}
          className="flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-white/[0.02] md:flex-row md:items-center md:justify-between cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            {champSchool && <SchoolCrest school={champSchool} size={40} />}
            <div className="min-w-0">
              <div className="text-xs text-[#D4AF37]">
                {h.year} · {h.city} · {h.leagueAcronym} · {h.divisionName}
              </div>
              <div className="mt-0.5 truncate text-base font-semibold text-[#F7F5F0]">
                Campeã: {h.championName}{' '}
                <span className="font-mono text-sm text-[#F2D675]">
                  ({formatTenths(h.championScore)})
                </span>
              </div>
              <div className="truncate text-xs text-[#98A0B3]">
                Enredo: &ldquo;{h.championEnredo}&rdquo; · Vice: {h.runnerUpName} (
                {formatTenths(h.runnerUpScore)})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#98A0B3] shrink-0">
            {h.promotedIds.length > 0 && (
              <span className="text-emerald-400">
                ↑ {h.promotedIds.length} promovida{h.promotedIds.length > 1 ? 's' : ''}
              </span>
            )}
            {h.relegatedIds.length > 0 ? (
              <span className="text-red-400">
                ↓ {h.relegatedIds.length} rebaixada{h.relegatedIds.length > 1 ? 's' : ''}
              </span>
            ) : (
              <span>Sem descenso</span>
            )}
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </button>

        {expanded && (
          <div className="grid grid-cols-1 gap-6 border-t border-[#252B3B] bg-[#0D1017] p-5 lg:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-[#C6CBD6]">Classificação Final ({h.year})</h3>
              <table className="mt-2.5 w-full text-xs">
                <tbody className="divide-y divide-white/6">
                  {h.standings.map((st) => (
                    <tr key={st.schoolId}>
                      <td className="w-9 py-1.5 font-mono tabular-nums text-[#98A0B3]">{st.rank}º</td>
                      <td className="py-1.5 font-medium text-[#F1EFEA]">
                        {st.schoolName}
                        {st.status === 'champion' && (
                          <span className="ml-2 text-[11px] text-[#F2D675]">Campeã</span>
                        )}
                        {st.status === 'promoted' && (
                          <span className="ml-2 text-[11px] text-emerald-400">Sobe</span>
                        )}
                        {st.status === 'relegated' && (
                          <span className="ml-2 text-[11px] text-red-400">Cai</span>
                        )}
                      </td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-[#C6CBD6]">
                        {formatTenths(st.finalTotalTenths)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                <Award className="h-3.5 w-3.5" />
                {h.awardLabel} — Melhores por Quesito
              </h3>
              <div className="mt-2.5 divide-y divide-white/6 text-xs">
                {h.awards.map((aw) => (
                  <div key={aw.quesitoId} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="shrink-0 text-[#98A0B3]">{getQuesitoLabel(aw.quesitoId, h.city)}</span>
                    <span className="min-w-0 text-right font-medium text-[#F1EFEA]">
                      {aw.schoolName}{' '}
                      <span className="font-mono text-[#F2D675]">({formatTenths(aw.validSum)})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderRankingTable = (schools: typeof rankingRJ, titleLabel: string) => (
    <div className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252B3B] bg-[#151924] px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
          <Crown className="h-4 w-4 text-[#D4AF37]" />
          {titleLabel}
        </div>
        <span className="text-xs text-[#98A0B3]">{schools.length} campeãs registradas</span>
      </div>
      <div className="overflow-x-auto touch-scroll-x">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead>
            <tr className="border-b border-[#252B3B] bg-[#11141C] text-xs text-[#98A0B3]">
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Agremiação</th>
              <th className="px-3 py-3 font-medium">Divisão Atual</th>
              <th className="px-4 py-3 text-right font-medium text-[#F2D675]">
                Grupo Especial
              </th>
              <th className="px-4 py-3 text-right font-medium">Acesso</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {schools.map((s, idx) => (
              <tr key={s.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[#98A0B3]">
                  {idx + 1}º
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <SchoolCrest school={s} size={28} />
                    <div>
                      <div className="font-medium text-[#F1EFEA]">{s.name}</div>
                      <div className="text-[11px] text-[#7B849B]">
                        {s.neighborhood} · Fund. {s.foundedYear}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-xs text-[#98A0B3]">
                  {state.divisions[s.divisionId]?.shortName}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-base font-bold tabular-nums text-[#F2D675]">
                  {s.historicalTitles}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-[#C6CBD6]">
                  {s.accessTitles}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F7F5F0]">
            Histórico e Sala de Troféus
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#98A0B3]">
            Retrospecto oficial do Carnaval 2027 em diante, maiores campeãs e histórico completo de carnavalescos.
          </p>
        </div>

        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#222836] bg-[#10131B] p-1 no-scrollbar touch-scroll-x self-start">
          {[
            { id: 'by_year' as const, label: 'Por Ano' },
            { id: 'by_city' as const, label: 'Por Cidade' },
            { id: 'top_rj' as const, label: 'Campeãs RJ' },
            { id: 'top_sp' as const, label: 'Campeãs SP' },
            { id: 'carnavalescos' as const, label: 'Carnavalescos' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                  : 'text-[#98A0B3] hover:text-[#F1EFEA]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'by_year' && (
        <div className="space-y-4">
          {availableYears.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#98A0B3]">Ano simulado:</span>
              <select
                value={selectedYear}
                onChange={(e) =>
                  setSelectedYear(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="all">Todos ({availableYears.length})</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    Carnaval {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {byYearHistory.length > 0 ? (
            <div className="space-y-3">{byYearHistory.map(renderHistoryCard)}</div>
          ) : (
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-8 text-center">
              <Trophy className="mx-auto h-9 w-9 text-[#D4AF37]/70" />
              <h2 className="mt-2.5 text-sm font-semibold text-[#F1EFEA]">
                Nenhum Carnaval simulado encerrado a partir de {state.year}
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#98A0B3]">
                O retrospecto oficial de desfiles e apurações começa a partir do Carnaval 2027. Encerre a temporada atual para registrar os resultados aqui.
              </p>
            </div>
          )}
        </div>
      )}

      {tab === 'by_city' && (
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-[#252B3B] bg-[#11141C] p-1">
            {(['RJ', 'SP'] as CityId[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCity(c)}
                className={`rounded-md px-4 py-1.5 text-xs font-medium cursor-pointer ${
                  selectedCity === c
                    ? 'bg-[#D4AF37] text-[#090B10]'
                    : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                }`}
              >
                {c === 'RJ' ? 'Rio de Janeiro (Sapucaí / Intendente)' : 'São Paulo (Anhembi / Bairros)'}
              </button>
            ))}
          </div>

          {byCityHistory.length > 0 ? (
            <div className="space-y-3">{byCityHistory.map(renderHistoryCard)}</div>
          ) : (
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-8 text-center text-xs text-[#98A0B3]">
              Ainda não há temporadas encerradas em{' '}
              {selectedCity === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'} (retrospecto oficial iniciado em 2027).
            </div>
          )}
        </div>
      )}

      {tab === 'top_rj' &&
        renderRankingTable(rankingRJ, 'Maiores Campeãs do Rio de Janeiro (Grupo Especial)')}

      {tab === 'top_sp' &&
        renderRankingTable(rankingSP, 'Maiores Campeãs de São Paulo (Grupo Especial)')}

      {tab === 'carnavalescos' && (
        <div className="space-y-4">
          {/* Filtros do Ranking de Carnavalescos */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7B849B]" />
              <input
                type="text"
                value={carnQuery}
                onChange={(e) => setCarnQuery(e.target.value)}
                placeholder="Buscar carnavalesco ou escola atual..."
                className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] py-2 pl-9 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[#252B3B] bg-[#0B0E14] p-0.5">
                {[
                  { id: 'all' as const, label: 'RJ + SP' },
                  { id: 'RJ' as const, label: 'RJ' },
                  { id: 'SP' as const, label: 'SP' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCarnCityFilter(c.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      carnCityFilter === c.id
                        ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                        : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <select
                value={carnSortBy}
                onChange={(e) => setCarnSortBy(e.target.value as CarnavalescoSortBy)}
                className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="main_titles">Ordenar: Títulos Especial</option>
                <option value="total_titles">Ordenar: Títulos Totais</option>
                <option value="avg_quesitos">Ordenar: Média nos Quesitos</option>
                <option value="gabaritos">Ordenar: Gabaritos</option>
                <option value="seasons">Ordenar: Mais Desfiles</option>
                <option value="overall">Ordenar: Overall (OVR)</option>
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252B3B] bg-[#151924] px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <Palette className="h-4 w-4 text-[#D4AF37]" />
                Histórico Geral de Carnavalescos (Jogador e Autônomos)
              </div>
              <span className="text-xs text-[#98A0B3]">
                {carnavalescoRanking.length} profissionais · clique em qualquer linha para abrir notas e títulos
              </span>
            </div>

            <div className="overflow-x-auto touch-scroll-x">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#252B3B] bg-[#11141C] text-[11px] text-[#98A0B3]">
                    <th className="px-4 py-3 font-medium">#</th>
                    <th className="px-4 py-3 font-medium">Carnavalesco(a)</th>
                    <th className="px-3 py-3 font-medium">Escola Atual</th>
                    <th className="px-3 py-3 text-right font-medium text-[#F2D675]">Especial</th>
                    <th className="px-3 py-3 text-right font-medium">Acesso</th>
                    <th className="px-3 py-3 text-right font-medium">Desfiles</th>
                    <th className="px-3 py-3 text-right font-medium">Pódios</th>
                    <th className="px-3 py-3 text-right font-medium">Média Quesitos</th>
                    <th className="px-3 py-3 text-right font-medium">Gabaritos</th>
                    <th className="px-4 py-3 text-right font-medium">Dossiê</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {carnavalescoRanking.map(({ pro, summary, currentSchool, isPlayer }, idx) => (
                    <tr
                      key={pro.id}
                      onClick={() => onInspectCarnavalesco?.(pro.id)}
                      className={`transition-colors hover:bg-white/[0.03] ${
                        onInspectCarnavalesco ? 'cursor-pointer' : ''
                      } ${isPlayer ? 'bg-[#D4AF37]/[0.06]' : ''}`}
                    >
                      <td className="px-4 py-2.5 font-mono tabular-nums text-[#98A0B3]">
                        {idx + 1}º
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#F1EFEA]">{pro.name}</span>
                          {isPlayer && (
                            <span className="text-[10px] font-semibold text-[#F2D675]">· Você</span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#7B849B] font-mono tabular-nums">
                          {pro.cityOrigin} · OVR {pro.overall} · {pro.age} anos
                          {summary.schoolsWorked.length > 0 && (
                            <span className="font-sans">
                              {' '}· {summary.schoolsWorked.length}{' '}
                              {summary.schoolsWorked.length === 1 ? 'escola' : 'escolas'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[#C6CBD6]">
                        {currentSchool ? (
                          <div className="flex items-center gap-2">
                            <SchoolCrest school={currentSchool} size={20} />
                            <span className="truncate max-w-[150px]">{currentSchool.shortName}</span>
                          </div>
                        ) : (
                          <span className="text-[#7B849B]">Agente livre</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm font-bold tabular-nums text-[#F2D675]">
                        {summary.mainTitles}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-400">
                        {summary.accessTitles}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#C6CBD6]">
                        {summary.totalSeasons}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#C6CBD6]">
                        {summary.top3Count}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        <div className="font-semibold text-[#F1EFEA]">
                          {formatQuesitoAvg(summary.avgQuesitosTenths)}
                        </div>
                        {summary.totalSeasons > 0 && (
                          <div className="text-[10px] text-[#7B849B]">
                            E {formatQuesitoAvg(summary.avgEnredoTenths)} · A{' '}
                            {formatQuesitoAvg(summary.avgAlegoriasTenths)} · F{' '}
                            {formatQuesitoAvg(summary.avgFantasiasTenths)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-400">
                        {summary.gabaritosTotal}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {onInspectCarnavalesco && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectCarnavalesco(pro.id);
                            }}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1 text-[11px] font-medium text-[#D4AF37] transition-colors hover:border-[#D4AF37] hover:text-[#F2D675] cursor-pointer"
                          >
                            <History className="h-3 w-3" />
                            Histórico
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

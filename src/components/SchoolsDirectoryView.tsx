/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  Building2,
  Crown,
  HeartHandshake,
  History,
  ScrollText,
  Search,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ALL_STAFF_ROLES,
  CityId,
  DivisionId,
  ENREDO_CATEGORY_LABELS,
  GameState,
  Professional,
  STAFF_ROLE_LABELS,
  School,
  SchoolChangeEvent,
  StaffRole,
} from '../types/carnaval';
import { getDivisionOrderForCity } from '../data/leagues';
import { computeQuadraProfile } from '../engine/aiBinaryEngine';
import {
  getSchoolInfluence,
  getSchoolPresidentName,
  getTopConsideredCouncilSchool,
  isSchoolInCouncil,
} from '../engine/council';
import { getSchoolAlliances } from '../engine/governance';
import { getSchoolPatron } from '../engine/patrons';
import {
  COUNCIL_STANCE_LABELS,
  buildInitialSchoolBoard,
} from '../engine/schoolBoard';
import { getCurrentPresidentFullSpan } from '../engine/presidentHistory';
import { SchoolBoardPanel } from './SchoolBoardPanel';
import { SchoolQuadraPanel } from './SchoolQuadraPanel';
import { buildSchoolAlmanac } from '../data/schoolAlmanac';
import { getSchoolPayroll } from '../engine/market';
import { formatCurrency } from '../engine/scoring';
import { SchoolAlmanacView } from './SchoolAlmanacView';
import { SchoolCrest } from './SchoolCrest';

interface SchoolsDirectoryViewProps {
  state: GameState;
  initialSchoolId?: string | null;
  onInspectCarnavalesco?: (proId: string) => void;
}

type ChangeFilter = 'all' | 'president' | 'carnavalesco' | 'other_staff' | 'division';

export function SchoolsDirectoryView({
  state,
  initialSchoolId,
  onInspectCarnavalesco,
}: SchoolsDirectoryViewProps) {
  const defaultSchool =
    (initialSchoolId && state.schools[initialSchoolId]) ||
    (state.playerSchoolId && state.schools[state.playerSchoolId]) ||
    Object.values(state.schools)[0];

  const [subTab, setSubTab] = useState<'directory' | 'changes'>('directory');
  const [city, setCity] = useState<CityId>(defaultSchool?.city ?? state.selectedCity);
  const [divisionId, setDivisionId] = useState<DivisionId>(
    defaultSchool?.divisionId ?? state.selectedDivisionId
  );
  const [query, setQuery] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(defaultSchool?.id ?? '');
  const [almanacSchoolId, setAlmanacSchoolId] = useState<string | null>(null);

  // Filtros da aba de movimentações
  const [changeFilter, setChangeFilter] = useState<ChangeFilter>('all');
  const [changeCity, setChangeCity] = useState<'all' | CityId>('all');
  const [changeYear, setChangeYear] = useState<number | 'all'>('all');
  const [changeQuery, setChangeQuery] = useState('');

  const divOrder = getDivisionOrderForCity(city);
  const changeLog = state.changeLog ?? [];

  // Mapa rápido de elenco por escola (priorizando sempre o carnavalesco do jogador quando contratado)
  const staffBySchool = useMemo(() => {
    const map = new Map<string, Partial<Record<StaffRole, Professional>>>();
    const activePlayerCarnSchoolId =
      state.playerRole === 'carnavalesco' &&
      state.playerSchoolId &&
      state.carnavalescoCareer &&
      !state.carnavalescoCareer.isDismissed &&
      !state.carnavalescoCareer.isFreeAgent
        ? state.playerSchoolId
        : null;
    const playerProId = state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco';

    for (const pro of Object.values(state.professionals)) {
      if (!pro.schoolId) continue;
      const entry = map.get(pro.schoolId) ?? {};
      if (
        pro.role === 'carnavalesco' &&
        activePlayerCarnSchoolId &&
        pro.schoolId === activePlayerCarnSchoolId &&
        entry.carnavalesco?.id === playerProId
      ) {
        continue;
      }
      entry[pro.role] = pro;
      map.set(pro.schoolId, entry);
    }

    if (activePlayerCarnSchoolId && state.carnavalescoCareer) {
      const entry = map.get(activePlayerCarnSchoolId) ?? {};
      const playerPro = state.professionals[playerProId];
      if (playerPro) {
        entry.carnavalesco = { ...playerPro, schoolId: activePlayerCarnSchoolId };
        map.set(activePlayerCarnSchoolId, entry);
      }
    }

    return map;
  }, [state.professionals, state.playerRole, state.playerSchoolId, state.carnavalescoCareer]);

  // Escolas com mudança de presidente ou segmento na temporada atual
  const currentYearChangedPres = useMemo(() => {
    const set = new Set<string>();
    for (const ev of changeLog) {
      if (
        ev.year === state.year &&
        ev.type === 'president' &&
        (ev.reason === 'election' || ev.reason === 'impeachment')
      ) {
        set.add(ev.schoolId);
      }
    }
    return set;
  }, [changeLog, state.year]);

  const currentYearChangedRole = useMemo(() => {
    const set = new Set<string>();
    for (const ev of changeLog) {
      if (
        ev.year === state.year &&
        ev.type === 'staff' &&
        ev.role &&
        (ev.reason === 'signing' || (ev.reason === 'dismissal' && Boolean(ev.newName)))
      ) {
        set.add(`${ev.schoolId}:${ev.role}`);
      }
    }
    return set;
  }, [changeLog, state.year]);

  const currentYearRenewedRole = useMemo(() => {
    const set = new Set<string>();
    for (const ev of changeLog) {
      if (ev.year === state.year && ev.type === 'staff' && ev.role && ev.reason === 'renewal') {
        set.add(`${ev.schoolId}:${ev.role}`);
      }
    }
    return set;
  }, [changeLog, state.year]);

  const handleCityChange = (nextCity: CityId) => {
    setCity(nextCity);
    const nextDiv: DivisionId = nextCity === 'RJ' ? 'RJ_ESPECIAL' : 'SP_ESPECIAL';
    setDivisionId(nextDiv);
    setQuery('');
    const firstInDiv = Object.values(state.schools)
      .filter((s) => s.divisionId === nextDiv)
      .sort((a, b) => b.prestige - a.prestige)[0];
    if (firstInDiv) setSelectedSchoolId(firstInDiv.id);
  };

  const schoolsInView = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(state.schools)
      .filter((s) => {
        if (q) {
          if (s.city !== city) return false;
          const staff = staffBySchool.get(s.id);
          const carnName = staff?.carnavalesco?.name.toLowerCase() ?? '';
          const presName = getSchoolPresidentName(s).toLowerCase();
          const enrTitle = s.preparation.enredo?.title.toLowerCase() ?? '';
          return (
            s.name.toLowerCase().includes(q) ||
            s.shortName.toLowerCase().includes(q) ||
            s.neighborhood.toLowerCase().includes(q) ||
            presName.includes(q) ||
            carnName.includes(q) ||
            enrTitle.includes(q)
          );
        }
        return s.divisionId === divisionId;
      })
      .sort((a, b) => {
        const div = state.divisions[a.divisionId];
        if (!q && div) {
          const ia = div.paradeOrder.indexOf(a.id);
          const ib = div.paradeOrder.indexOf(b.id);
          if (ia !== -1 && ib !== -1) return ia - ib;
        }
        return b.prestige - a.prestige;
      });
  }, [state.schools, state.divisions, city, divisionId, query, staffBySchool]);

  const selectedSchool: School | null =
    (selectedSchoolId && state.schools[selectedSchoolId]) || schoolsInView[0] || null;

  const selectedStaff = selectedSchool ? staffBySchool.get(selectedSchool.id) ?? {} : {};
  const selectedDiv = selectedSchool ? state.divisions[selectedSchool.divisionId] : null;
  const selectedLeague = selectedDiv ? state.leagues[selectedDiv.leagueId] : null;
  const selectedPayroll = selectedSchool
    ? getSchoolPayroll(selectedSchool.id, state.professionals)
    : 0;

  const selectedChanges = useMemo(() => {
    if (!selectedSchool) return [];
    return changeLog.filter((ev) => ev.schoolId === selectedSchool.id).slice(0, 20);
  }, [changeLog, selectedSchool]);

  const selectedAlmanac = useMemo(
    () => (selectedSchool ? buildSchoolAlmanac(selectedSchool, state) : null),
    [selectedSchool, state]
  );

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(changeLog.map((e) => e.year))).sort((a, b) => b - a);
    return years;
  }, [changeLog]);

  const filteredChanges = useMemo(() => {
    const q = changeQuery.trim().toLowerCase();
    return changeLog
      .filter((ev) => {
        if (changeCity !== 'all' && ev.city !== changeCity) return false;
        if (changeYear !== 'all' && ev.year !== changeYear) return false;
        if (changeFilter === 'president' && ev.type !== 'president') return false;
        if (changeFilter === 'carnavalesco' && !(ev.type === 'staff' && ev.role === 'carnavalesco'))
          return false;
        if (
          changeFilter === 'other_staff' &&
          !(ev.type === 'staff' && ev.role && ev.role !== 'carnavalesco')
        )
          return false;
        if (changeFilter === 'division' && ev.type !== 'division') return false;
        if (q) {
          return (
            ev.schoolName.toLowerCase().includes(q) ||
            ev.summary.toLowerCase().includes(q) ||
            (ev.previousName?.toLowerCase().includes(q) ?? false) ||
            (ev.newName?.toLowerCase().includes(q) ?? false)
          );
        }
        return true;
      })
      .slice(0, 120);
  }, [changeLog, changeCity, changeYear, changeFilter, changeQuery]);

  const openSchoolDossier = (schoolId: string) => {
    const sc = state.schools[schoolId];
    if (!sc) return;
    setCity(sc.city);
    setDivisionId(sc.divisionId);
    setSelectedSchoolId(sc.id);
    setQuery('');
    setSubTab('directory');
  };

  const getAvgOverall = (schoolId: string) => {
    const st = staffBySchool.get(schoolId) ?? {};
    const vals = ALL_STAFF_ROLES.map((r) => st[r]?.overall ?? 0).filter((v) => v > 0);
    if (vals.length === 0) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  };

  const renderEventKind = (ev: SchoolChangeEvent) => {
    if (ev.type === 'president') {
      if (ev.reason === 'impeachment') {
        return <span className="font-semibold text-red-400">Impeachment</span>;
      }
      if (ev.reason === 'reelection') {
        return <span className="font-medium text-[#C6CBD6]">Reeleição</span>;
      }
      return <span className="font-semibold text-[#F2D675]">Nova Presidência</span>;
    }
    if (ev.type === 'staff') {
      const roleLabel = ev.role ? STAFF_ROLE_LABELS[ev.role] : 'Segmento';
      if (ev.reason === 'renewal') {
        return <span className="font-semibold text-emerald-400">Renovação · {roleLabel}</span>;
      }
      if (ev.reason === 'dismissal') {
        return (
          <span className="font-semibold text-red-400">
            {ev.newName ? 'Troca' : 'Dispensa'} · {roleLabel}
          </span>
        );
      }
      if (ev.role === 'carnavalesco') {
        return <span className="font-semibold text-amber-300">Carnavalesco</span>;
      }
      return <span className="text-sky-400">{roleLabel}</span>;
    }
    if (ev.type === 'division') {
      return ev.reason === 'promoted' ? (
        <span className="font-semibold text-emerald-400">Acesso</span>
      ) : (
        <span className="font-semibold text-red-400">Descenso</span>
      );
    }
    return <span className="text-[#98A0B3]">Enredo</span>;
  };

  const activeDivision = state.divisions[divisionId];
  const activeLeague = state.leagues[activeDivision.leagueId];

  const [quadraModalSchoolId, setQuadraModalSchoolId] = useState<string | null>(null);
  const [boardModalSchoolId, setBoardModalSchoolId] = useState<string | null>(null);
  const almanacSchool = almanacSchoolId ? state.schools[almanacSchoolId] : null;
  if (almanacSchool) {
    return (
      <SchoolAlmanacView
        state={state}
        school={almanacSchool}
        onBack={() => setAlmanacSchoolId(null)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F7F5F0]">
            Guia de Agremiações
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#98A0B3]">
            Enredos, elencos de segmentos, presidentes e movimentações das {Object.keys(state.schools).length} escolas de RJ e SP.
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-[#98A0B3]">
          Temporada {state.year} · {changeLog.length}{' '}
          {changeLog.length === 1 ? 'movimentação' : 'movimentações'}
        </div>
      </div>

      {/* Sub-abas */}
      <div className="flex max-w-full items-center gap-1 overflow-x-auto border-b border-[#222836] no-scrollbar touch-scroll-x">
        <button
          type="button"
          onClick={() => setSubTab('directory')}
          className={`inline-flex min-h-[42px] items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'directory'
              ? 'border-[#D4AF37] text-[#F2D675]'
              : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Escolas e Enredos
        </button>
        <button
          type="button"
          onClick={() => setSubTab('changes')}
          className={`inline-flex min-h-[42px] items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'changes'
              ? 'border-[#D4AF37] text-[#F2D675]'
              : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
          }`}
        >
          <ArrowRightLeft className="h-3.5 w-3.5" />
          <span>Movimentações e Gestões</span>
          {changeLog.length > 0 && (
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#F2D675]">
              {changeLog.length}
            </span>
          )}
        </button>
      </div>

      {/* SUB-ABA 1: DIRETÓRIO DE ESCOLAS + DOSSIÊ */}
      {subTab === 'directory' && (
        <div className="space-y-4">
          {/* Barra de Filtros */}
          <div className="rounded-xl border border-[#222836] bg-[#10131B]">
            <div className="flex flex-col gap-3 p-3.5 md:flex-row md:items-center md:justify-between">
              <div className="flex w-full rounded-lg bg-[#0B0E14] p-1 sm:inline-flex sm:w-auto self-start">
                {(['RJ', 'SP'] as CityId[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleCityChange(c)}
                    className={`flex-1 sm:flex-none min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      city === c
                        ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                        : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    {c === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-80">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7489]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar escola, enredo, presidente ou carnavalesco..."
                  className="w-full min-h-[38px] rounded-lg border border-[#222836] bg-[#0B0E14] py-1.5 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#6B7489] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex max-w-full items-center gap-1 overflow-x-auto border-t border-white/[0.06] px-3.5 py-2.5 no-scrollbar touch-scroll-x">
              {divOrder.map((dId) => {
                const div = state.divisions[dId];
                const count = Object.values(state.schools).filter((s) => s.divisionId === dId).length;
                const active = divisionId === dId && !query.trim();
                return (
                  <button
                    key={dId}
                    type="button"
                    onClick={() => {
                      setDivisionId(dId);
                      setQuery('');
                      const first = Object.values(state.schools).find((s) => s.divisionId === dId);
                      if (first) setSelectedSchoolId(first.id);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#D4AF37]/16 text-[#F2D675]'
                        : 'text-[#98A0B3] hover:bg-white/[0.04] hover:text-[#F1EFEA]'
                    }`}
                  >
                    {div.shortName} <span className="font-mono text-[11px] opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#98A0B3]">
            <div>
              {query.trim() ? (
                <span>
                  Resultados em <strong className="text-[#F1EFEA]">{city}</strong> para "{query}" (
                  {schoolsInView.length})
                </span>
              ) : (
                <>
                  <span className="font-semibold text-[#F1EFEA]">{activeDivision.name}</span>
                  <span className="mx-2 text-[#475066]">·</span>
                  <span>
                    {activeLeague.acronym} · {activeLeague.venue}
                  </span>
                </>
              )}
            </div>
            <span>Clique em qualquer escola para abrir o dossiê completo</span>
          </div>

          {/* Grade: Lista (2 cols) + Dossiê (1 col) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C] xl:col-span-2">
              <div className="max-h-[440px] xl:max-h-[680px] overflow-auto touch-scroll-x">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-[#151924] text-[#98A0B3]">
                    <tr className="border-b border-[#252B3B]">
                      <th className="px-4 py-3 font-medium">Agremiação</th>
                      <th className="px-3 py-3 font-medium">Enredo {state.year}</th>
                      <th className="px-3 py-3 font-medium">Presidente</th>
                      <th className="px-3 py-3 font-medium">Carnavalesco(a)</th>
                      <th className="px-4 py-3 text-right font-medium">Elenco</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {schoolsInView.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-12 text-center text-[#98A0B3]">
                          Nenhuma escola encontrada para os filtros atuais.
                        </td>
                      </tr>
                    ) : (
                      schoolsInView.map((s) => {
                        const st = staffBySchool.get(s.id) ?? {};
                        const carn = st.carnavalesco;
                        const isSelected = selectedSchool?.id === s.id;
                        const isMine = s.id === state.playerSchoolId && !state.directorMode;
                        const avgOvr = getAvgOverall(s.id);
                        const newPres = currentYearChangedPres.has(s.id);
                        const newCarn = currentYearChangedRole.has(`${s.id}:carnavalesco`);
                        const termEnd = s.presidentTermEndYear;
                        const isElectionYear = termEnd !== undefined && termEnd <= state.year;

                        return (
                          <tr
                            key={s.id}
                            onClick={() => setSelectedSchoolId(s.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-[#D4AF37]/12' : 'hover:bg-white/[0.025]'
                            }`}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <SchoolCrest school={s} size={28} />
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-[#F1EFEA]">
                                    {s.shortName}
                                    {isMine && (
                                      <span className="ml-1.5 text-[11px] font-medium text-[#D4AF37]">
                                        · Sua
                                      </span>
                                    )}
                                  </div>
                                  <div className="truncate text-[11px] text-[#7B849B]">
                                    {query.trim()
                                      ? state.divisions[s.divisionId].shortName
                                      : s.neighborhood}
                                    {s.historicalTitles > 0 ? ` · ${s.historicalTitles} tít.` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="max-w-[230px] px-3 py-3">
                              {s.preparation.enredo ? (
                                <>
                                  <div
                                    className="truncate font-medium text-[#F1EFEA]"
                                    title={s.preparation.enredo.title}
                                  >
                                    {s.preparation.enredo.title}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#7B849B]">
                                    {ENREDO_CATEGORY_LABELS[s.preparation.enredo.category]}
                                  </div>
                                </>
                              ) : (
                                <span className="italic text-[#7B849B]">A definir</span>
                              )}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div className="font-medium text-[#C6CBD6]">
                                {getSchoolPresidentName(s)}
                              </div>
                              <div className="text-[11px] text-[#7B849B]">
                                {newPres ? (
                                  <span className="text-[#F2D675]">Nova gestão</span>
                                ) : isElectionYear ? (
                                  <span className="text-amber-300">Eleição em {state.year}</span>
                                ) : termEnd ? (
                                  `Mandato até ${termEnd}`
                                ) : (
                                  `Consid. ${getSchoolInfluence(s)}`
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              {carn ? (
                                <>
                                  <div className="font-medium text-[#C6CBD6]">{carn.name}</div>
                                  <div className="font-mono text-[11px] tabular-nums text-[#7B849B]">
                                    OVR {carn.overall}
                                    {newCarn && (
                                      <span className="ml-1 font-sans text-emerald-400">
                                        · Novo
                                      </span>
                                    )}
                                  </div>
                                </>
                              ) : (
                                <span className="text-red-400">Vago</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                              <div className="font-semibold text-[#F2D675]">{avgOvr}</div>
                              <div className="text-[10px] text-[#7B849B]">PREST {s.prestige}</div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Painel Dossiê da Agremiação */}
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
              {!selectedSchool || !selectedDiv || !selectedLeague ? (
                <div className="flex min-h-[300px] items-center justify-center text-xs text-[#98A0B3]">
                  Selecione uma escola para inspecionar os detalhes.
                </div>
              ) : (
                <div className="max-h-[640px] space-y-5 overflow-y-auto pr-1">
                  {/* Cabeçalho */}
                  <div>
                    <div className="flex items-start gap-3.5">
                      <SchoolCrest school={selectedSchool} size={52} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-[#D4AF37]">
                          {selectedLeague.acronym} · {selectedDiv.shortName}
                        </div>
                        <h2 className="font-display mt-0.5 text-lg font-semibold leading-tight text-[#F7F5F0]">
                          {selectedSchool.name}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#98A0B3]">
                          {selectedSchool.neighborhood} · Fund. {selectedSchool.foundedYear}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex h-1 w-full overflow-hidden rounded-full">
                      <div className="flex-1" style={{ backgroundColor: selectedSchool.colors.primary }} />
                      <div className="flex-1" style={{ backgroundColor: selectedSchool.colors.secondary }} />
                      <div className="flex-1" style={{ backgroundColor: selectedSchool.colors.tertiary }} />
                    </div>
                  </div>

                  {/* Métricas rápidas */}
                  <div className="grid grid-cols-2 gap-2.5 border-y border-white/8 py-3 text-center font-mono text-xs tabular-nums sm:grid-cols-4 sm:gap-2">
                    <div>
                      <div className="text-[10px] font-sans text-[#98A0B3]">Prestígio</div>
                      <div className="mt-0.5 font-semibold text-[#F1EFEA]">
                        {selectedSchool.prestige}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-sans text-[#98A0B3]">Comunid.</div>
                      <div className="mt-0.5 font-semibold text-[#F1EFEA]">
                        {selectedSchool.community}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-sans text-[#98A0B3]">Consid.</div>
                      <div className="mt-0.5 font-semibold text-[#F2D675]">
                        {getSchoolInfluence(selectedSchool)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-sans text-[#98A0B3]">Títulos</div>
                      <div className="mt-0.5 inline-flex items-center justify-center gap-0.5 font-semibold text-[#D4AF37]">
                        <Trophy className="h-3 w-3" />
                        {selectedSchool.historicalTitles}
                      </div>
                    </div>
                  </div>

                  {/* Atalho + Prévia do Almanaque Histórico */}
                  {selectedAlmanac && (
                    <div className="space-y-2.5 rounded-lg border border-[#D4AF37]/30 bg-[#0B0E14] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-semibold text-[#F2D675]">
                          <BookOpen className="h-3.5 w-3.5" />
                          Almanaque ({selectedSchool.foundedYear}–{state.year})
                        </span>
                        <span className="font-mono text-[10px] tabular-nums text-[#98A0B3]">
                          {selectedAlmanac.summary.totalParades} desfiles
                        </span>
                      </div>
                      <div className="space-y-1 text-[11px] text-[#98A0B3]">
                        <div>
                          Bateria:{' '}
                          <span className="text-[#F1EFEA]">{selectedAlmanac.bateriaName}</span>
                          {selectedAlmanac.summary.accessTitles > 0 && (
                            <>
                              {' '}
                              ·{' '}
                              <span className="text-emerald-400">
                                {selectedAlmanac.summary.accessTitles} tít. acesso
                              </span>
                            </>
                          )}
                          {selectedAlmanac.summary.runnerUps > 0 && (
                            <>
                              {' '}
                              ·{' '}
                              <span className="text-sky-300">
                                {selectedAlmanac.summary.runnerUps} vices
                              </span>
                            </>
                          )}
                        </div>
                        {selectedAlmanac.presidents.length > 1 && (
                          <div className="truncate">
                            Ex-pres.:{' '}
                            <span className="text-[#C6CBD6]">
                              {selectedAlmanac.presidents
                                .filter((p) => !p.isCurrent)
                                .slice(0, 2)
                                .map((p) => p.name)
                                .join(', ')}
                            </span>
                          </div>
                        )}
                        {selectedAlmanac.carnavalescos.length > 1 && (
                          <div className="truncate">
                            Ex-carn.:{' '}
                            <span className="text-[#C6CBD6]">
                              {selectedAlmanac.carnavalescos
                                .filter((c) => !c.isCurrent)
                                .slice(0, 2)
                                .map((c) => c.name)
                                .join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setAlmanacSchoolId(selectedSchool.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/12 px-3 py-2 text-xs font-semibold text-[#F2D675] transition-colors hover:bg-[#D4AF37]/20 cursor-pointer"
                      >
                        Abrir Retrospecto (2027+) e História
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Dinâmica Especializada: Quadra, Patrono, Patrocinadores e Empréstimos */}
                  {(() => {
                    const qProf = computeQuadraProfile(selectedSchool, selectedDiv, state.year);
                    const pat = getSchoolPatron(state, selectedSchool);
                    const sponsors = (selectedSchool.sponsors ?? []).filter(
                      (sp) => sp.endYear >= state.year
                    );
                    const loans = (selectedSchool.loans ?? []).filter(
                      (l) => l.remainingBalance > 0 && l.yearsRemaining > 0
                    );
                    return (
                      <div className="space-y-2 rounded-lg border border-[#252B3B] bg-[#0B0E14] p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold text-[#F1EFEA]">
                            <Building2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                            Quadra &amp; Dinâmica Especializada
                          </span>
                          <span className="rounded bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F2D675]">
                            {qProf.sizeTier} ({qProf.sizeScore})
                          </span>
                        </div>
                        <div className="space-y-1 text-[11px] text-[#98A0B3]">
                          <div className="flex justify-between gap-2">
                            <span>Capacidade / Nível</span>
                            <span className="font-mono text-[#F1EFEA]">
                              {qProf.capacity.toLocaleString('pt-BR')} pess. (Nv.{qProf.quadraLevel})
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>Sócio-Torcedor</span>
                            <span className="font-mono text-emerald-400">
                              {qProf.socioMembers.toLocaleString('pt-BR')} sócios
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>Arrecadação anual</span>
                            <span className="font-mono text-[#F2D675]">
                              {formatCurrency(qProf.totalAnnualQuadraRevenue)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>Contraventor</span>
                            <span className={pat ? 'text-amber-300 font-medium' : 'text-[#7B849B]'}>
                              {pat ? pat.nickname : 'Independente'}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>Patrocinadores</span>
                            <span className="text-sky-300 truncate max-w-[160px] text-right">
                              {sponsors.length > 0
                                ? sponsors.map((sp) => sp.brandName).join(', ')
                                : 'Nenhum'}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>Empréstimos</span>
                            <span className={loans.length > 0 ? 'text-red-300 font-mono' : 'text-emerald-400/80'}>
                              {loans.length > 0
                                ? `${loans.length} (${formatCurrency(
                                    loans.reduce((a, l) => a + l.remainingBalance, 0)
                                  )})`
                                : 'Sem dívidas'}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setQuadraModalSchoolId(selectedSchool.id)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#252B3B] bg-[#151A26] px-3 py-1.5 text-[11px] font-medium text-[#E6E3DC] hover:border-[#D4AF37]/50 hover:text-[#F2D675] cursor-pointer"
                        >
                          Abrir Aba Completa da Quadra
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })()}

                  {/* Modal Completo da Quadra de Outra Escola */}
                  {quadraModalSchoolId && state.schools[quadraModalSchoolId] && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4">
                      <div className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#252B3B] bg-[#090B10] p-4 sm:p-5 shadow-2xl">
                        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#252B3B] pb-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <SchoolCrest school={state.schools[quadraModalSchoolId]} size={34} />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-[#F7F5F0]">
                                {state.schools[quadraModalSchoolId].name}
                              </div>
                              <div className="text-[11px] text-[#98A0B3]">
                                Dossiê completo de Quadra, Contraventor, Patrocinadores e Empréstimos
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setQuadraModalSchoolId(null)}
                            className="shrink-0 min-h-[38px] rounded-lg border border-[#252B3B] bg-[#151A26] px-3 py-1.5 text-xs font-medium text-[#C6CBD6] hover:text-white cursor-pointer"
                          >
                            Fechar
                          </button>
                        </div>
                        <SchoolQuadraPanel state={state} schoolId={quadraModalSchoolId} readOnly />
                      </div>
                    </div>
                  )}

                  {/* Presidência e Estrutura Administrativa Interna */}
                  {(() => {
                    const board =
                      selectedSchool.internalBoard ??
                      buildInitialSchoolBoard(selectedSchool, selectedDiv, state.year);
                    const stanceMeta = COUNCIL_STANCE_LABELS[board.deliberativeCouncil.stance];
                    return (
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-semibold text-[#F1EFEA]">
                            <Crown className="h-3.5 w-3.5 text-[#D4AF37]" />
                            Presidência e Diretoria Interna
                          </div>
                          <span className="font-mono text-[10px] text-[#F2D675]">
                            Gov. {board.governanceHealth}/100
                          </span>
                        </div>
                        <div className="rounded-lg bg-[#0B0E14] p-3 space-y-1.5">
                          <div className="flex justify-between gap-2">
                            <span className="text-[#98A0B3]">Presidente</span>
                            <span className="font-medium text-[#F1EFEA] text-right">
                              {getSchoolPresidentName(selectedSchool)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#98A0B3]">Vice-Presidência</span>
                            <span className="text-[#E6E3DC] text-right truncate max-w-[170px]">
                              {board.vicePresidency.name}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#98A0B3]">Direção Executiva</span>
                            <span className="text-emerald-300 text-right truncate max-w-[170px]">
                              {board.executiveBoard.directorName}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#98A0B3]">Conselho Interno</span>
                            <span className={`text-right font-medium ${stanceMeta.colorClass}`}>
                              {stanceMeta.label} ({board.deliberativeCouncil.governmentSupportPct}%)
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#98A0B3]">Secretaria Geral</span>
                            <span className="text-sky-300 text-right truncate max-w-[170px]">
                              {board.generalSecretary.secretaryName}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2 border-t border-white/6 pt-1.5">
                            <span className="text-[#98A0B3]">Gestão / Mandato</span>
                            {(() => {
                              const presSpan = getCurrentPresidentFullSpan(selectedSchool, state.year);
                              return (
                                <span className="font-mono tabular-nums text-[#C6CBD6] text-right">
                                  {presSpan.firstStartYear}–{presSpan.termEndYear}
                                  {presSpan.termsCount > 1 ? (
                                    <span className="ml-1 text-[#F2D675]">({presSpan.termsCount}º mand.)</span>
                                  ) : null}
                                </span>
                              );
                            })()}
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#98A0B3]">Conselho ({selectedLeague.acronym})</span>
                            <span className="text-[#C6CBD6]">
                              {getTopConsideredCouncilSchool(state, selectedDiv.leagueId)?.id ===
                              selectedSchool.id ? (
                                <span className="font-semibold text-[#F2D675]">Decisor (#1)</span>
                              ) : isSchoolInCouncil(state, selectedDiv.leagueId, selectedSchool.id) ? (
                                <span className="text-emerald-400">Conselheiro</span>
                              ) : (
                                'Filiada'
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2 border-t border-white/6 pt-1.5">
                            <span className="text-[#98A0B3]">Receita / Folha</span>
                            <span className="font-mono tabular-nums text-[#C6CBD6]">
                              {formatCurrency(selectedSchool.annualRevenue)} /{' '}
                              {formatCurrency(selectedPayroll)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBoardModalSchoolId(selectedSchool.id)}
                            className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#252B3B] bg-[#151A26] px-3 py-1.5 text-[11px] font-medium text-[#E6E3DC] hover:border-[#D4AF37]/50 hover:text-[#F2D675] cursor-pointer"
                          >
                            Ver Diretoria, Conselho e Secretaria
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Modal Completo da Diretoria Interna */}
                  {boardModalSchoolId && state.schools[boardModalSchoolId] && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4">
                      <div className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#252B3B] bg-[#090B10] p-4 sm:p-5 shadow-2xl">
                        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#252B3B] pb-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <SchoolCrest school={state.schools[boardModalSchoolId]} size={34} />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-[#F7F5F0]">
                                {state.schools[boardModalSchoolId].name}
                              </div>
                              <div className="text-[11px] text-[#98A0B3]">
                                Estrutura Administrativa: Vice-Presidência, Direção Executiva, Conselho e Secretaria
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBoardModalSchoolId(null)}
                            className="shrink-0 min-h-[38px] rounded-lg border border-[#252B3B] bg-[#151A26] px-3 py-1.5 text-xs font-medium text-[#C6CBD6] hover:text-white cursor-pointer"
                          >
                            Fechar
                          </button>
                        </div>
                        <SchoolBoardPanel state={state} schoolId={boardModalSchoolId} readOnly />
                      </div>
                    </div>
                  )}

                  {/* Alianças Diplomáticas Formadas */}
                  {(() => {
                    const alliances = getSchoolAlliances(state, selectedSchool.id);
                    return (
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold text-[#F1EFEA]">
                            <HeartHandshake className="h-3.5 w-3.5 text-emerald-400" />
                            Alianças Diplomáticas ({alliances.length})
                          </span>
                          <span className="text-[10px] text-[#7B849B]">Relação ≥ 72</span>
                        </div>
                        <div className="rounded-lg bg-[#0B0E14] p-3">
                          {alliances.length === 0 ? (
                            <p className="text-[11px] text-[#7B849B]">
                              Nenhuma aliança formal selada no momento.
                            </p>
                          ) : (
                            <div className="divide-y divide-white/[0.06]">
                              {alliances.slice(0, 8).map((ally) => {
                                const allySchool = state.schools[ally.schoolId];
                                if (!allySchool) return null;
                                return (
                                  <button
                                    key={ally.schoolId}
                                    type="button"
                                    onClick={() => openSchoolDossier(ally.schoolId)}
                                    className="flex w-full items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0 text-left hover:text-[#F2D675] cursor-pointer"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <SchoolCrest school={allySchool} size={20} />
                                      <div className="min-w-0">
                                        <div className="truncate font-medium text-[#F1EFEA]">
                                          {ally.shortName}
                                          {ally.isHoldingMember && (
                                            <span className="ml-1 text-[10px] text-[#D4AF37]">
                                              · Holding
                                            </span>
                                          )}
                                        </div>
                                        <div className="truncate text-[10px] text-[#7B849B]">
                                          {ally.divisionName}
                                          {ally.sameDivision ? ' · Mesmo grupo' : ''}
                                        </div>
                                      </div>
                                    </div>
                                    <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-400 shrink-0">
                                      {ally.relation}/100
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Enredo e Barracão */}
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#F1EFEA]">
                      <ScrollText className="h-3.5 w-3.5 text-[#D4AF37]" />
                      Projeto Carnaval {state.year}
                    </div>
                    <div className="rounded-lg bg-[#0B0E14] p-3 space-y-2">
                      {selectedSchool.preparation.enredo ? (
                        <>
                          <div className="text-[11px] text-[#D4AF37]">
                            {ENREDO_CATEGORY_LABELS[selectedSchool.preparation.enredo.category]}
                          </div>
                          <div className="text-sm font-semibold text-[#F7F5F0]">
                            {selectedSchool.preparation.enredo.title}
                          </div>
                          <p className="text-[11px] leading-relaxed text-[#98A0B3]">
                            {selectedSchool.preparation.enredo.synopsis}
                          </p>
                          <div className="flex items-center justify-between border-t border-white/6 pt-2 font-mono text-[11px] tabular-nums text-[#C6CBD6]">
                            <span>ENR {selectedSchool.preparation.enredo.potencialEnredo}</span>
                            <span>VIS {selectedSchool.preparation.enredo.potencialVisual}</span>
                            <span>CHÃO {selectedSchool.preparation.enredo.potencialComunidade}</span>
                          </div>
                        </>
                      ) : (
                        <div className="italic text-[#7B849B]">
                          Enredo ainda não anunciado pela diretoria.
                        </div>
                      )}

                      {selectedSchool.preparation.samba && (
                        <div className="border-t border-white/6 pt-2">
                          <div className="text-[11px] text-[#98A0B3]">
                            Samba: {selectedSchool.preparation.samba.composers}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#7B849B]">
                            Melodia {selectedSchool.preparation.samba.melodia} · Letra{' '}
                            {selectedSchool.preparation.samba.letra} · Quadra{' '}
                            {selectedSchool.preparation.samba.empolgacaoQuadra}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2 border-t border-white/6 pt-2 font-mono text-[10px] tabular-nums">
                        <div>
                          <span className="font-sans text-[#7B849B]">Alegorias</span>
                          <div className="text-[#F1EFEA]">
                            {selectedSchool.preparation.alegoriasProgress}%
                          </div>
                        </div>
                        <div>
                          <span className="font-sans text-[#7B849B]">Fantasias</span>
                          <div className="text-[#F1EFEA]">
                            {selectedSchool.preparation.fantasiasProgress}%
                          </div>
                        </div>
                        <div>
                          <span className="font-sans text-[#7B849B]">Ensaios</span>
                          <div className="text-[#F1EFEA]">
                            {selectedSchool.preparation.ensaiosCount}/12
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Elenco de Segmentos */}
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#F1EFEA]">
                      <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
                      Elenco de Segmentos
                    </div>
                    <div className="divide-y divide-white/6 rounded-lg bg-[#0B0E14] px-3 py-1">
                      {ALL_STAFF_ROLES.map((role) => {
                        const pro = selectedStaff[role];
                        const isNew = currentYearChangedRole.has(`${selectedSchool.id}:${role}`);
                        const isRenewed = currentYearRenewedRole.has(`${selectedSchool.id}:${role}`);
                        const note = pro?.lastQuesitoNote;
                        const isGabarito = note?.startsWith('Gabaritou');
                        return (
                          <div key={role} className="flex items-center justify-between gap-2 py-2">
                            <div className="min-w-0">
                              <div className="text-[10px] text-[#7B849B]">
                                {STAFF_ROLE_LABELS[role]}
                              </div>
                              <div className="truncate font-medium text-[#F1EFEA]">
                                {pro ? pro.name : <span className="text-red-400">Cargo vago</span>}
                                {isNew && (
                                  <span className="ml-1.5 text-[10px] text-amber-300">
                                    · Novo
                                  </span>
                                )}
                                {!isNew && isRenewed && (
                                  <span className="ml-1.5 text-[10px] text-emerald-400">
                                    · Renovado
                                  </span>
                                )}
                              </div>
                              {note && (
                                <div
                                  className={`truncate text-[10px] ${
                                    isGabarito ? 'text-emerald-400/90' : 'text-[#8C95AA]'
                                  }`}
                                >
                                  {note}
                                </div>
                              )}
                            </div>
                            {pro && (
                              <div className="flex items-center gap-2 shrink-0">
                                {role === 'carnavalesco' && onInspectCarnavalesco && (
                                  <button
                                    type="button"
                                    onClick={() => onInspectCarnavalesco(pro.id)}
                                    className="inline-flex items-center gap-1 rounded border border-[#252B3B] bg-[#11141C] px-2 py-1 text-[10px] font-medium text-[#D4AF37] transition-colors hover:border-[#D4AF37] hover:text-[#F2D675] cursor-pointer"
                                  >
                                    <History className="h-3 w-3" />
                                    Histórico
                                  </button>
                                )}
                                <div className="text-right font-mono tabular-nums">
                                  <span className="font-semibold text-[#F2D675]">{pro.overall}</span>
                                  <span className="ml-1.5 text-[10px] text-[#7B849B]">
                                    {pro.contractYears}a
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Histórico de Enredos */}
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#F1EFEA]">
                      <History className="h-3.5 w-3.5 text-[#D4AF37]" />
                      Enredos Anteriores ({selectedSchool.enredoHistory?.length ?? 0})
                    </div>
                    {!selectedSchool.enredoHistory || selectedSchool.enredoHistory.length === 0 ? (
                      <p className="rounded-lg bg-[#0B0E14] p-3 text-[11px] text-[#7B849B]">
                        Os enredos desfilados ficam registrados aqui ao encerrar cada Carnaval.
                      </p>
                    ) : (
                      <div className="space-y-2 rounded-lg bg-[#0B0E14] p-3">
                        {selectedSchool.enredoHistory.slice(0, 8).map((h) => (
                          <div
                            key={`${h.year}-${h.enredoId}`}
                            className="border-b border-white/6 pb-2 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[#D4AF37]">
                              <span>
                                {h.year} · {h.divisionName}
                              </span>
                              {h.rank !== undefined && (
                                <span className={h.rank === 1 ? 'font-bold text-emerald-400' : 'text-[#C6CBD6]'}>
                                  {h.rank}º lugar
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-xs font-medium text-[#F1EFEA]">
                              {h.title}
                            </div>
                            <div className="text-[10px] text-[#7B849B]">
                              {ENREDO_CATEGORY_LABELS[h.category]}
                              {h.carnavalescoName ? ` · Carnav.: ${h.carnavalescoName}` : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Histórico de Mudanças da Escola */}
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#F1EFEA]">
                      <ArrowRightLeft className="h-3.5 w-3.5 text-[#D4AF37]" />
                      Mudanças de Gestão e Elenco ({selectedChanges.length})
                    </div>
                    {selectedChanges.length === 0 ? (
                      <p className="rounded-lg bg-[#0B0E14] p-3 text-[11px] text-[#7B849B]">
                        Nenhuma troca registrada para {selectedSchool.shortName} até o momento.
                      </p>
                    ) : (
                      <div className="space-y-2 rounded-lg bg-[#0B0E14] p-3">
                        {selectedChanges.map((ev, idx) => (
                          <div
                            key={`${ev.id}_${idx}`}
                            className="border-b border-white/6 pb-2 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              {renderEventKind(ev)}
                              <span className="font-mono tabular-nums text-[#7B849B]">
                                {ev.year}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] leading-snug text-[#C6CBD6]">
                              {ev.summary}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-ABA 2: FEED GLOBAL DE MOVIMENTAÇÕES */}
      {subTab === 'changes' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all' as const, label: 'Todas' },
                  { id: 'president' as const, label: 'Presidentes' },
                  { id: 'carnavalesco' as const, label: 'Carnavalescos' },
                  { id: 'other_staff' as const, label: 'Outros Segmentos' },
                  { id: 'division' as const, label: 'Acesso / Descenso' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setChangeFilter(f.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      changeFilter === f.id
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'bg-[#0B0E14] text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={changeCity}
                  onChange={(e) => setChangeCity(e.target.value as 'all' | CityId)}
                  aria-label="Filtrar cidade"
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="all">RJ e SP</option>
                  <option value="RJ">Rio de Janeiro</option>
                  <option value="SP">São Paulo</option>
                </select>

                <select
                  value={changeYear}
                  onChange={(e) =>
                    setChangeYear(e.target.value === 'all' ? 'all' : Number(e.target.value))
                  }
                  aria-label="Filtrar temporada"
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="all">Todas temporadas</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      Carnaval {y}
                    </option>
                  ))}
                </select>

                <div className="relative w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737B8F]" />
                  <input
                    type="text"
                    value={changeQuery}
                    onChange={(e) => setChangeQuery(e.target.value)}
                    placeholder="Buscar escola ou nome..."
                    className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] py-1.5 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#737B8F] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {filteredChanges.length === 0 ? (
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-12 text-center">
              <p className="text-sm font-medium text-[#F1EFEA]">
                {changeLog.length === 0
                  ? 'Nenhuma movimentação registrada ainda nesta temporada'
                  : 'Nenhuma movimentação encontrada para os filtros selecionados'}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[#98A0B3]">
                {changeLog.length === 0
                  ? 'Eleições de presidentes, impeachments, trocas de carnavalescos, contratações de segmentos e acessos/descensos de todas as 101 escolas aparecem aqui automaticamente conforme o mercado se movimenta e as temporadas avançam.'
                  : 'Tente limpar a busca ou selecionar outro filtro de categoria.'}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C]">
              <div className="divide-y divide-white/6">
                {filteredChanges.map((ev, idx) => {
                  const sc = state.schools[ev.schoolId];
                  const div = state.divisions[ev.divisionId];
                  return (
                    <div
                      key={`${ev.id}_${idx}`}
                      className="flex flex-col gap-2 px-5 py-3.5 hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        {sc && <SchoolCrest school={sc} size={28} />}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className="font-mono tabular-nums text-[#D4AF37]">{ev.year}</span>
                            <span className="text-[#475066]">·</span>
                            <button
                              type="button"
                              onClick={() => openSchoolDossier(ev.schoolId)}
                              className="font-semibold text-[#F1EFEA] hover:text-[#F2D675] hover:underline cursor-pointer"
                            >
                              {ev.schoolName}
                            </button>
                            <span className="text-[#475066]">·</span>
                            <span className="text-[#98A0B3]">
                              {ev.city} · {div?.shortName ?? ev.divisionId}
                            </span>
                            <span className="text-[#475066]">·</span>
                            {renderEventKind(ev)}
                          </div>
                          <p className="mt-0.5 text-xs text-[#C6CBD6]">{ev.summary}</p>
                        </div>
                      </div>

                      {ev.previousName && ev.newName && ev.previousName !== ev.newName && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#98A0B3] whitespace-nowrap shrink-0">
                          <span className="line-through opacity-70">{ev.previousName}</span>
                          <ArrowRight className="h-3 w-3 text-[#D4AF37]" />
                          <span className="font-medium text-[#F1EFEA]">{ev.newName}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

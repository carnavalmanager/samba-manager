/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Crown,
  GraduationCap,
  History,
  MapPin,
  Palette,
  Search,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { GameState, School } from '../types/carnaval';
import {
  type AlmanacParadeRow,
  buildSchoolAlmanac,
  formatWikiDivisionLabel,
} from '../data/schoolAlmanac';
import { buildSchoolEncyclopedia } from '../data/schoolEncyclopedia';
import { MSPB_METHODOLOGY_META, MSPB_RANK_LABELS } from '../engine/mspbAcademy';
import { formatTenths } from '../engine/scoring';
import { SchoolCrest } from './SchoolCrest';

interface SchoolAlmanacViewProps {
  state: GameState;
  school: School;
  onBack: () => void;
}

type AlmanacTab = 'encyclopedia' | 'segments' | 'overview' | 'retrospect' | 'presidents' | 'carnavalescos';
type RetrospectFilter = 'all' | 'titles' | 'podium' | 'moves' | 'simulated';

export function SchoolAlmanacView({ state, school, onBack }: SchoolAlmanacViewProps) {
  const [tab, setTab] = useState<AlmanacTab>('encyclopedia');
  const [retroFilter, setRetroFilter] = useState<RetrospectFilter>('all');
  const [decadeFilter, setDecadeFilter] = useState<string>('all');
  const [retroQuery, setRetroQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [expandedChronicles, setExpandedChronicles] = useState<Record<string, boolean>>({});

  const toggleChronicle = (id: string, defaultOpen: boolean) => {
    setExpandedChronicles((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? defaultOpen),
    }));
  };

  const almanac = useMemo(() => buildSchoolAlmanac(school, state), [school, state]);
  const encyclopedia = useMemo(
    () => buildSchoolEncyclopedia(school, state, almanac),
    [school, state, almanac]
  );
  const div = state.divisions[school.divisionId];
  const league = state.leagues[div.leagueId];

  const decades = useMemo(() => {
    const set = new Set<number>();
    for (const r of almanac.retrospect) {
      set.add(Math.floor(r.year / 10) * 10);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [almanac.retrospect]);

  const filteredRetrospect = useMemo(() => {
    const q = retroQuery.trim().toLowerCase();
    const list = almanac.retrospect.filter((r) => {
      if (decadeFilter !== 'all') {
        const d = Number(decadeFilter);
        if (r.year < d || r.year > d + 9) return false;
      }
      if (retroFilter === 'titles' && r.rank !== 1) return false;
      if (
        retroFilter === 'podium' &&
        !(r.rank !== null && (r.rank <= 5 || r.status === 'champion' || r.status === 'runner_up'))
      ) {
        return false;
      }
      if (
        retroFilter === 'moves' &&
        !(
          r.status === 'promoted' ||
          r.status === 'relegated' ||
          (r.status === 'champion' && r.tier > 1)
        )
      ) {
        return false;
      }
      if (retroFilter === 'simulated' && r.source !== 'simulated') return false;
      if (q) {
        return (
          String(r.year).includes(q) ||
          r.enredo.toLowerCase().includes(q) ||
          (r.sambaComposers?.toLowerCase().includes(q) ?? false) ||
          r.divisionLabel.toLowerCase().includes(q) ||
          (r.shortDivisionLabel?.toLowerCase().includes(q) ?? false) ||
          (r.carnavalesco?.toLowerCase().includes(q) ?? false) ||
          (r.note?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
    return [...list].sort((a, b) => (sortAsc ? a.year - b.year : b.year - a.year));
  }, [almanac.retrospect, decadeFilter, retroFilter, retroQuery, sortAsc]);

  const mainTitles = almanac.titles.filter((t) => t.isMainTier);
  const accessTitles = almanac.titles.filter((t) => !t.isMainTier);

  const renderStatusText = (row: AlmanacParadeRow) => {
    if (row.note?.includes('Temporada em andamento')) {
      return <span className="text-[#D4AF37]">Em disputa</span>;
    }
    if (row.status === 'cancelled') {
      return <span className="text-[#7B849B]">Cancelado</span>;
    }
    if (row.status === 'pioneer') {
      return <span className="text-[#7B849B]">Pioneiro</span>;
    }
    if (row.status === 'champion') {
      return (
        <span className="font-bold text-[#F2D675]">
          {row.tier === 1 ? 'Campeã' : 'Campeã · Acesso'}
        </span>
      );
    }
    if (row.status === 'promoted') {
      return <span className="font-semibold text-emerald-400">Promovida</span>;
    }
    if (row.status === 'relegated') {
      return <span className="font-semibold text-red-400">Rebaixada</span>;
    }
    if (row.status === 'runner_up') {
      return <span className="italic text-sky-300">Vice-campeã</span>;
    }
    if (row.status === 'top5') {
      return <span className="text-[#C6CBD6]">Campeãs</span>;
    }
    return <span className="text-[#8E96AA]">Mantida</span>;
  };

  const renderWikiPlacement = (row: AlmanacParadeRow) => {
    if (row.note?.includes('Temporada em andamento') && row.rank === null) {
      return <span className="text-[#D4AF37]">Em disputa</span>;
    }
    if (row.rank === null) {
      return <span className="text-[#667085]">—</span>;
    }
    if (row.rank === 1) {
      return <span className="font-bold text-[#F2D675]">Campeã</span>;
    }
    if (row.rank === 2) {
      return <span className="italic text-sky-300">Vice-campeã</span>;
    }
    return (
      <span className={row.status === 'relegated' ? 'font-medium text-red-400' : 'text-[#E7E9F0]'}>
        {row.rank}º lugar
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Voltar + Cabeçalho do Almanaque */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] overflow-hidden">
        <div className="flex h-1.5 w-full">
          <div className="flex-1" style={{ backgroundColor: school.colors.primary }} />
          <div className="flex-1" style={{ backgroundColor: school.colors.secondary }} />
          <div className="flex-1" style={{ backgroundColor: school.colors.tertiary }} />
        </div>
        <div className="p-5 sm:p-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#98A0B3] transition-colors hover:text-[#F2D675] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Guia de Agremiações
          </button>

          <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <SchoolCrest school={school} size={72} />
              <div className="min-w-0">
                <div className="text-xs text-[#D4AF37]">
                  Enciclopédia &amp; Almanaque Histórico · {league.acronym} · {div.shortName} ·{' '}
                  {school.city === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'}
                </div>
                <h1 className="font-display mt-1 text-2xl font-semibold leading-tight text-[#F7F5F0] sm:text-3xl">
                  {school.name}
                </h1>
                <p className="mt-1 text-xs text-[#98A0B3]">
                  {almanac.motto} · {school.neighborhood} · Fundada em{' '}
                  <span className="font-mono text-[#F1EFEA]">{school.foundedYear}</span> (
                  {almanac.summary.totalYears} anos de história)
                </p>
                <p className="mt-1 text-xs text-[#7B849B]">
                  Bateria: <span className="text-[#C6CBD6]">{almanac.bateriaName}</span> ·
                  Fundação: <span className="text-[#C6CBD6]">{almanac.founders}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-white/8 pt-4 font-mono tabular-nums sm:grid-cols-6 lg:border-t-0 lg:pt-0 lg:text-right">
              <div>
                <div className="font-sans text-[10px] text-[#98A0B3]">Tít. Especial</div>
                <div className="mt-0.5 text-lg font-semibold text-[#F2D675]">
                  {almanac.summary.mainTitles}
                </div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-[#98A0B3]">Tít. Acesso</div>
                <div className="mt-0.5 text-lg font-semibold text-emerald-400">
                  {almanac.summary.accessTitles}
                </div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-[#98A0B3]">Vices</div>
                <div className="mt-0.5 text-lg font-semibold text-sky-300">
                  {almanac.summary.runnerUps}
                </div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-[#98A0B3]">Desfiles</div>
                <div className="mt-0.5 text-lg font-semibold text-[#F1EFEA]">
                  {almanac.summary.totalParades}
                </div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-[#98A0B3]">Anos Elite</div>
                <div className="mt-0.5 text-lg font-semibold text-[#F1EFEA]">
                  {almanac.summary.eliteYears}
                </div>
              </div>
              <div>
                <div className="font-sans text-[10px] text-[#98A0B3]">Melhor</div>
                <div className="mt-0.5 text-lg font-semibold text-[#D4AF37]">
                  {almanac.summary.bestRank ? `${almanac.summary.bestRank}º` : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-abas da Enciclopédia & Almanaque */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#252B3B] no-scrollbar touch-scroll-x">
        {[
          { id: 'encyclopedia' as const, label: 'Enciclopédia & História', icon: BookOpen },
          { id: 'segments' as const, label: 'Segmentos & Academia MS/PB', icon: Users },
          { id: 'overview' as const, label: 'Títulos e Marcos', icon: Trophy },
          {
            id: 'retrospect' as const,
            label: `Retrospecto (${school.foundedYear}–${state.year})`,
            icon: History,
          },
          {
            id: 'presidents' as const,
            label: `Presidentes (${almanac.presidents.length})`,
            icon: Crown,
          },
          {
            id: 'carnavalescos' as const,
            label: `Carnavalescos (${almanac.carnavalescos.length})`,
            icon: Palette,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-[#D4AF37] text-[#F2D675]'
                  : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ABA ENCICLOPÉDIA & HISTÓRIA POR ESCRITO */}
      {tab === 'encyclopedia' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Capítulos Profundos da Enciclopédia (Origem, Quadra, Momento Atual) */}
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#F7F5F0]">
                  <BookOpen className="h-4 w-4 text-[#D4AF37]" />
                  Enciclopédia Histórica — Origem, Quadra &amp; Trajetória
                </h2>
                <span className="font-mono text-xs text-[#98A0B3]">
                  Fundada em {school.foundedYear} · {school.neighborhood}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-[#0B0E14] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF37]">
                    <Crown className="h-3.5 w-3.5" />
                    Fundadores &amp; Origem
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#E6E3DC]">
                    {encyclopedia.foundersDetail}
                  </p>
                </div>
                <div className="rounded-lg bg-[#0B0E14] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF37]">
                    <MapPin className="h-3.5 w-3.5" />
                    Contexto da Fundação
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#C6CBD6]">
                    {encyclopedia.foundationContext}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {encyclopedia.chapters.map((chapter) => (
                  <div
                    key={chapter.id}
                    className="rounded-xl border border-white/[0.06] bg-[#0B0E14] p-4 space-y-2.5"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-[#F2D675]">{chapter.title}</h3>
                      <p className="text-[11px] text-[#7B849B]">{chapter.subtitle}</p>
                    </div>
                    <div className="space-y-2.5 text-xs sm:text-[13px] leading-relaxed text-[#D8DDE8]">
                      {chapter.paragraphs.map((para, idx) => (
                        <p key={`${chapter.id}_p_${idx}`}>{para}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#98A0B3]">
                    Identidade Cultural &amp; Comunidade
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#C6CBD6]">
                    {encyclopedia.culturalIdentity}
                  </p>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#98A0B3]">
                    Bateria &amp; Pavilhão
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#C6CBD6]">
                    {encyclopedia.bateriaAndPavilhao}
                  </p>
                </div>
              </div>
            </section>

            {/* Histórias Profundas dos Desfiles (Da Preparação à Avenida e Apuração) */}
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#F7F5F0]">
                    <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                    Crônicas Completas dos Desfiles (Da Preparação à Avenida)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#98A0B3]">
                    Relato detalhado de cada carnaval: enredo, samba, barracão, ensaios, segmentos, passagem na pista e apuração.
                  </p>
                </div>
                <span className="text-xs text-[#98A0B3]">
                  {encyclopedia.paradeChronicles.length} crônica
                  {encyclopedia.paradeChronicles.length === 1 ? '' : 's'}
                </span>
              </div>

              {encyclopedia.paradeChronicles.length === 0 ? (
                <div className="rounded-lg bg-[#0B0E14] p-4 text-xs text-[#98A0B3]">
                  As crônicas escritas dos desfiles da {school.shortName} serão gravadas automaticamente ao final de cada apuração a partir de {state.year}.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {encyclopedia.paradeChronicles.map((ch, idx) => {
                    const defaultOpen = idx < 2;
                    const isOpen = expandedChronicles[ch.id] ?? defaultOpen;
                    return (
                      <article
                        key={ch.id}
                        className="rounded-xl border border-white/[0.07] bg-[#0B0E14] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleChronicle(ch.id, defaultOpen)}
                          className="w-full p-4 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-2 text-xs">
                              <span className="font-mono font-bold text-[#F2D675]">{ch.year}</span>
                              <span className="text-[#475066]" aria-hidden="true">·</span>
                              <span className="font-medium text-[#C6CBD6]">{ch.divisionLabel}</span>
                              {ch.carnavalesco && (
                                <>
                                  <span className="text-[#475066]" aria-hidden="true">·</span>
                                  <span className="text-[#98A0B3]">Carnavalesco: {ch.carnavalesco}</span>
                                </>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                  ch.statusTag === 'champion'
                                    ? 'bg-[#D4AF37]/15 text-[#F2D675]'
                                    : ch.statusTag === 'promoted'
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : ch.statusTag === 'relegated'
                                        ? 'bg-rose-500/15 text-rose-400'
                                        : ch.statusTag === 'in_progress'
                                          ? 'bg-amber-500/15 text-amber-300'
                                          : ch.source === 'simulated'
                                            ? 'bg-sky-500/15 text-sky-300'
                                            : 'bg-white/[0.06] text-[#C6CBD6]'
                                }`}
                              >
                                {ch.statusTag === 'champion'
                                  ? 'Campeã'
                                  : ch.statusTag === 'promoted'
                                    ? 'Acesso'
                                    : ch.statusTag === 'relegated'
                                      ? 'Rebaixada'
                                      : ch.statusTag === 'in_progress'
                                        ? 'Em Preparação'
                                        : ch.source === 'historical'
                                          ? 'Arquivo Histórico'
                                          : ch.scoreLabel ?? 'Desfile'}
                              </span>
                              {isOpen ? (
                                <ChevronUp className="h-4 w-4 text-[#7B849B]" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-[#7B849B]" />
                              )}
                            </div>
                          </div>
                          <h3 className="mt-1.5 text-sm font-semibold text-[#F7F5F0]">{ch.headline}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#C6CBD6]">{ch.narrative}</p>
                        </button>

                        {isOpen && (
                          <div className="border-t border-white/[0.06] bg-[#0D1018] p-4 space-y-3.5">
                            {ch.technicalHighlights.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {ch.technicalHighlights.map((tag, tIdx) => (
                                  <span
                                    key={`${ch.id}_tag_${tIdx}`}
                                    className="rounded-md border border-[#252B3B] bg-[#131824] px-2 py-0.5 text-[11px] text-[#D8DDE8]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="space-y-3 text-xs leading-relaxed">
                              <div className="rounded-lg border-l-2 border-[#D4AF37]/70 bg-[#111521] p-3">
                                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#F2D675]">
                                  1. Pré-Carnaval, Enredo, Samba &amp; Barracão
                                </div>
                                <p className="mt-1 text-[#D8DDE8]">{ch.preparationStory}</p>
                              </div>

                              <div className="rounded-lg border-l-2 border-sky-400/70 bg-[#111521] p-3">
                                <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-300">
                                  {ch.statusTag === 'in_progress'
                                    ? '2. Andamento do Barracão & Ensaios na Quadra'
                                    : '2. A Noite na Avenida & Execução do Desfile'}
                                </div>
                                <p className="mt-1 text-[#D8DDE8]">{ch.paradeNightStory}</p>
                              </div>

                              <div className="rounded-lg border-l-2 border-emerald-400/70 bg-[#111521] p-3">
                                <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                                  {ch.statusTag === 'in_progress'
                                    ? '3. Elenco de Segmentos & Expectativa para a Pista'
                                    : '3. Veredito da Apuração, Quesitos & Legado'}
                                </div>
                                <p className="mt-1 text-[#D8DDE8]">{ch.apuracaoAndLegacyStory}</p>
                              </div>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Coluna Lateral da Enciclopédia */}
          <div className="space-y-5">
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <Award className="h-4 w-4 text-[#D4AF37]" />
                Baluartes &amp; Ícones da Escola
              </h3>
              <div className="flex flex-wrap gap-2">
                {encyclopedia.historicalIcons.map((icon) => (
                  <span
                    key={icon}
                    className="rounded-md border border-[#262D3F] bg-[#0B0E14] px-2.5 py-1 text-xs text-[#E6E3DC]"
                  >
                    {icon}
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <GraduationCap className="h-4 w-4 text-[#D4AF37]" />
                Academia Comunitária MS/PB
              </h3>
              <p className="text-xs leading-relaxed text-[#C6CBD6]">
                {encyclopedia.academyNarrative}
              </p>
              {encyclopedia.academy && (
                <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs">
                  <span className="text-[#98A0B3]">Nível da Academia</span>
                  <span className="font-mono font-semibold text-[#F2D675]">
                    Nv. {encyclopedia.academy.level}/5 · Rep. {encyclopedia.academy.reputation}
                  </span>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-2.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <Users className="h-4 w-4 text-[#D4AF37]" />
                Resumo dos Segmentos ({state.year})
              </h3>
              <p className="text-xs leading-relaxed text-[#98A0B3]">
                {encyclopedia.segmentsNarrative}
              </p>
              <button
                type="button"
                onClick={() => setTab('segments')}
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F2D675] hover:underline cursor-pointer"
              >
                Ver todos os segmentos e casais da base →
              </button>
            </section>
          </div>
        </div>
      )}

      {/* ABA SEGMENTOS ATUAIS & ACADEMIA COMUNITÁRIA MS/PB */}
      {tab === 'segments' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#F7F5F0]">
                <Users className="h-4 w-4 text-[#D4AF37]" />
                Segmentos Oficiais da Agremiação ({state.year})
              </h2>
              <p className="mt-1 text-xs text-[#98A0B3]">{encyclopedia.segmentsNarrative}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {encyclopedia.currentSegments.map((seg) => (
                <div
                  key={seg.role}
                  className="rounded-lg border border-white/[0.06] bg-[#0B0E14] p-4 space-y-1.5"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#D4AF37]">
                    {seg.roleLabel}
                  </div>
                  <div className="text-sm font-semibold text-[#F7F5F0]">
                    {seg.professional ? seg.professional.name : 'Cargo em aberto'}
                  </div>
                  <p className="text-xs text-[#98A0B3]">{seg.summaryNote}</p>
                </div>
              ))}
            </div>
          </section>

          {encyclopedia.academy && (
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#F7F5F0]">
                    <GraduationCap className="h-4 w-4 text-[#D4AF37]" />
                    {encyclopedia.academy.academyName}
                  </h2>
                  <p className="mt-1 text-xs text-[#98A0B3]">
                    Coordenação: <span className="text-[#E6E3DC]">{encyclopedia.academy.coordinatorName}</span> ·
                    Metodologia:{' '}
                    <span className="text-[#F2D675]">
                      {MSPB_METHODOLOGY_META[encyclopedia.academy.methodology].label}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                  <div>
                    <span className="text-[#7B849B]">Nível </span>
                    <span className="font-semibold text-[#F2D675]">{encyclopedia.academy.level}/5</span>
                  </div>
                  <div>
                    <span className="text-[#7B849B]">Prestígio </span>
                    <span className="font-semibold text-emerald-400">{encyclopedia.academy.reputation}</span>
                  </div>
                  <div>
                    <span className="text-[#7B849B]">Revelados </span>
                    <span className="font-semibold text-[#F1EFEA]">{encyclopedia.academy.talentsRevealedCount}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {encyclopedia.academy.apprentices.map((app) => (
                  <div
                    key={app.id}
                    className="rounded-lg border border-white/[0.06] bg-[#0B0E14] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#D4AF37]">
                        {MSPB_RANK_LABELS[app.rank]}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#F7F5F0]">
                        OVR {app.overall} <span className="text-[#7B849B]">/ Pot {app.potential}</span>
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[#F7F5F0]">{app.displayName}</div>
                    <div className="text-[11px] text-[#98A0B3]">
                      {app.age} anos · Traço: <span className="text-[#E6E3DC]">{app.trait}</span> · Prontidão{' '}
                      <span className="font-mono text-emerald-400">{app.readiness}%</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#7B849B]">{app.originNote}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ABA 1: VISÃO GERAL E TÍTULOS */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Galeria de Títulos */}
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#F7F5F0]">
                  <Trophy className="h-4 w-4 text-[#D4AF37]" />
                  Galeria de Títulos Oficiais
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#98A0B3]">
                  {almanac.summary.mainTitles} principal · {almanac.summary.accessTitles} acesso
                </span>
              </div>

              {almanac.titles.length === 0 ? (
                <p className="rounded-lg bg-[#0B0E14] p-4 text-xs text-[#98A0B3]">
                  A {school.shortName} ainda busca seu primeiro título oficial registrado.
                  {almanac.summary.bestRank && (
                    <>
                      {' '}
                      Melhor campanha:{' '}
                      <strong className="text-[#F1EFEA]">{almanac.summary.bestRank}º lugar</strong>{' '}
                      ({almanac.summary.bestRankYears.join(', ')}).
                    </>
                  )}
                </p>
              ) : (
                <>
                  {mainTitles.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-[#F2D675]">
                        Grupo Especial / 1º Grupo ({almanac.summary.mainTitles})
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1.5 rounded-lg bg-[#0B0E14] px-4 py-3 font-mono text-xs tabular-nums text-[#F7F5F0]">
                        {mainTitles
                          .slice()
                          .sort((a, b) => a.year - b.year)
                          .map((t) => (
                            <span
                              key={`main-${t.year}`}
                              title={`${t.year} — ${t.enredo}${t.carnavalesco ? ` (${t.carnavalesco})` : ''}`}
                              className={
                                t.source === 'simulated'
                                  ? 'font-bold text-emerald-400'
                                  : 'font-semibold text-[#F2D675]'
                              }
                            >
                              {t.year}
                              {t.source === 'simulated' ? '*' : ''}
                            </span>
                          ))}
                      </div>
                      {school.id === 'rj_mangueira' && (
                        <p className="text-[11px] text-[#7B849B]">
                          Nota histórica: em 1984 a Mangueira venceu o desfile de segunda-feira e o
                          Supercampeonato inaugural da Sapucaí (totalizando 20 títulos oficiais).
                        </p>
                      )}
                    </div>
                  )}

                  {accessTitles.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-emerald-400">
                        Grupos de Acesso ({almanac.summary.accessTitles})
                      </div>
                      <div className="divide-y divide-white/6 rounded-lg bg-[#0B0E14] px-4">
                        {accessTitles.map((t) => (
                          <div
                            key={`acc-${t.year}`}
                            className="flex flex-col gap-0.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <span className="font-mono font-semibold tabular-nums text-emerald-400">
                                {t.year}
                              </span>
                              <span className="mx-2 text-[#475066]">·</span>
                              <span className="text-[#C6CBD6]">{t.divisionLabel}</span>
                              <span className="mx-2 text-[#475066]">·</span>
                              <span className="font-medium text-[#F1EFEA]">{t.enredo}</span>
                            </div>
                            {t.carnavalesco && (
                              <span className="shrink-0 text-[11px] text-[#7B849B]">
                                {t.carnavalesco}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Desfiles Inesquecíveis */}
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#F7F5F0]">
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  Desfiles Marcantes
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('retrospect')}
                  className="text-xs font-medium text-[#D4AF37] hover:underline cursor-pointer"
                >
                  Ver todos os {almanac.retrospect.length} anos →
                </button>
              </div>
              {almanac.landmarks.length === 0 ? (
                <p className="rounded-lg bg-[#0B0E14] p-4 text-xs text-[#98A0B3]">
                  Os principais marcos, títulos e vices aparecem em destaque aqui conforme a
                  história da agremiação avança. Consulte a aba Retrospecto para a linha do tempo
                  completa desde {school.foundedYear}.
                </p>
              ) : (
                <div className="divide-y divide-white/6 rounded-lg bg-[#0B0E14] px-4">
                  {almanac.landmarks.slice(0, 10).map((row) => (
                    <div
                      key={`lm-${row.year}`}
                      className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs">
                          <span className="font-mono font-semibold tabular-nums text-[#F2D675]">
                            {row.year}
                          </span>
                          <span className="text-[#475066]">·</span>
                          <span className="text-[#98A0B3]">{row.divisionLabel}</span>
                          {row.rank !== null && (
                            <>
                              <span className="text-[#475066]">·</span>
                              <span
                                className={
                                  row.rank === 1
                                    ? 'font-semibold text-[#F2D675]'
                                    : row.rank === 2
                                      ? 'font-medium text-sky-300'
                                      : 'text-[#C6CBD6]'
                                }
                              >
                                {row.rank}º lugar
                              </span>
                            </>
                          )}
                          {row.source === 'simulated' && (
                            <span className="text-[11px] text-emerald-400">· Simulado</span>
                          )}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-[#F7F5F0]">
                          {row.enredo}
                        </div>
                        {(row.carnavalesco || row.note) && (
                          <div className="mt-0.5 text-[11px] text-[#98A0B3]">
                            {row.carnavalesco && <span>Carnavalesco: {row.carnavalesco}</span>}
                            {row.carnavalesco && row.note && (
                              <span className="mx-1.5 text-[#475066]">·</span>
                            )}
                            {row.note && <span>{row.note}</span>}
                          </div>
                        )}
                      </div>
                      {row.scoreTenths !== undefined && (
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#F2D675]">
                          {formatTenths(row.scoreTenths)} pts
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Coluna lateral: Números e Destaques */}
          <div className="space-y-6">
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-3 text-xs">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <BookOpen className="h-4 w-4 text-[#D4AF37]" />
                Raio-X Histórico
              </h2>
              <div className="divide-y divide-white/6 rounded-lg bg-[#0B0E14] px-3.5 py-1">
                <div className="flex justify-between py-2">
                  <span className="text-[#98A0B3]">Fundação</span>
                  <span className="font-mono tabular-nums text-[#F1EFEA]">{school.foundedYear}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#98A0B3]">Bateria</span>
                  <span className="text-right font-medium text-[#F1EFEA]">
                    {almanac.bateriaName}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#98A0B3]">Top 5 na Elite</span>
                  <span className="font-mono tabular-nums text-[#F1EFEA]">
                    {almanac.summary.top5Count}×
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#98A0B3]">Acessos conquistados</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {almanac.summary.promotions}×
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#98A0B3]">Rebaixamentos</span>
                  <span className="font-mono tabular-nums text-red-400">
                    {almanac.summary.relegations}×
                  </span>
                </div>
                <div className="flex justify-between gap-2 py-2">
                  <span className="text-[#98A0B3]">Melhor posição</span>
                  <span className="text-right font-mono tabular-nums text-[#F2D675]">
                    {almanac.summary.bestRank
                      ? `${almanac.summary.bestRank}º (${almanac.summary.bestRankYears.slice(0, 3).join(', ')}${almanac.summary.bestRankYears.length > 3 ? '...' : ''})`
                      : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 py-2">
                  <span className="text-[#98A0B3]">Pior posição</span>
                  <span className="font-mono tabular-nums text-[#C6CBD6]">
                    {almanac.summary.worstRank
                      ? `${almanac.summary.worstRank}º (${almanac.summary.worstRankYear})`
                      : '—'}
                  </span>
                </div>
              </div>
              {!almanac.hasCuratedProfile && (
                <p className="text-[11px] leading-relaxed text-[#7B849B]">
                  Arquivo histórico reconstruído com base na fundação ({school.foundedYear}) e nos
                  títulos oficiais cadastrados. Temporadas jogadas no simulador são gravadas com
                  pontuação exata.
                </p>
              )}
            </section>

            {/* Ídolos e Baluartes (prévia) */}
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                  <Award className="h-4 w-4 text-[#D4AF37]" />
                  Ídolos e Baluartes
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('carnavalescos')}
                  className="text-[11px] text-[#D4AF37] hover:underline cursor-pointer"
                >
                  Ver todos →
                </button>
              </div>
              <div className="divide-y divide-white/6 rounded-lg bg-[#0B0E14] px-3.5 py-1">
                {almanac.icons.slice(0, 5).map((ic, idx) => (
                  <div key={`${ic.name}-${idx}`} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-[#F1EFEA]">{ic.name}</span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#7B849B]">
                        {ic.era}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#D4AF37]">{ic.role}</div>
                    {ic.note && <div className="mt-0.5 text-[11px] text-[#98A0B3]">{ic.note}</div>}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ABA 2: RETROSPECTO COMPLETO ANO A ANO (GRADE ENCICLOPÉDICA ESTILO WIKIPÉDIA) */}
      {tab === 'retrospect' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Todos (${almanac.retrospect.length})` },
                  { id: 'titles', label: `Títulos (${almanac.titles.length})` },
                  { id: 'podium', label: 'Vices e Top 5' },
                  { id: 'moves', label: 'Acessos e Quedas' },
                  { id: 'simulated', label: 'Simulados no Jogo' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRetroFilter(f.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    retroFilter === f.id
                      ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#F2D675]'
                      : 'border-[#252B3B] bg-[#0B0E14] text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={decadeFilter}
                onChange={(e) => setDecadeFilter(e.target.value)}
                aria-label="Filtrar por década"
                className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="all">Todas as décadas</option>
                {decades.map((d) => (
                  <option key={d} value={String(d)}>
                    Anos {d}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSortAsc((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#C6CBD6] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                {sortAsc ? 'Cronológica (antigo → recente)' : 'Recente → antigo'}
              </button>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737B8F]" />
                <input
                  type="text"
                  value={retroQuery}
                  onChange={(e) => setRetroQuery(e.target.value)}
                  placeholder="Ano, enredo, compositor, carnavalesco..."
                  className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] py-1.5 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#737B8F] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#2A3142] bg-[#11141C]">
            <div className="max-h-[680px] overflow-auto">
              <table className="w-full border-collapse text-center text-xs">
                <thead className="sticky top-0 z-10 bg-[#181D2B] text-[#D8DCE6]">
                  <tr>
                    <th className="min-w-[66px] border border-[#2A3142] px-3 py-2.5 font-semibold whitespace-nowrap">
                      Ano
                    </th>
                    <th className="min-w-[104px] border border-[#2A3142] px-3 py-2.5 font-semibold whitespace-nowrap">
                      Colocação
                    </th>
                    <th className="min-w-[104px] border border-[#2A3142] px-3 py-2.5 font-semibold whitespace-nowrap">
                      Divisão
                    </th>
                    <th className="min-w-[290px] border border-[#2A3142] px-4 py-2.5 font-semibold">
                      Enredo
                    </th>
                    <th className="min-w-[165px] border border-[#2A3142] px-3 py-2.5 font-semibold whitespace-nowrap">
                      Carnavalesco
                    </th>
                    <th className="min-w-[78px] border border-[#2A3142] px-2.5 py-2.5 font-semibold whitespace-nowrap">
                      Nota
                    </th>
                    <th className="min-w-[108px] border border-[#2A3142] px-3 py-2.5 font-semibold whitespace-nowrap">
                      Situação
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRetrospect.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="border border-white/[0.08] px-4 py-12 text-center">
                        <p className="text-xs text-[#98A0B3]">
                          Nenhum Carnaval encontrado para os filtros selecionados.
                        </p>
                        {(retroFilter !== 'all' || decadeFilter !== 'all' || retroQuery.trim() !== '') && (
                          <button
                            type="button"
                            onClick={() => {
                              setRetroFilter('all');
                              setDecadeFilter('all');
                              setRetroQuery('');
                            }}
                            className="mt-3 rounded-md border border-[#252B3B] bg-[#0B0E14] px-3 py-1.5 text-xs font-medium text-[#F2D675] hover:border-[#D4AF37] cursor-pointer"
                          >
                            Limpar filtros
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredRetrospect.map((row) => {
                      const isChampion = row.rank === 1;
                      const isRunnerUp = row.rank === 2;
                      const isRelegated = row.status === 'relegated';
                      const isCancelled = row.status === 'cancelled';
                      const divShort =
                        row.shortDivisionLabel ?? formatWikiDivisionLabel(row.divisionLabel);
                      const cleanedNote =
                        row.note && row.note !== 'Temporada em andamento'
                          ? row.note.replace(/\s*·\s*Temporada em andamento$/i, '').trim()
                          : '';

                      const rowBgClass = isChampion
                        ? 'bg-[#D4AF37]/[0.11] hover:bg-[#D4AF37]/[0.15]'
                        : isRunnerUp
                          ? 'bg-[#38BDF8]/[0.06] hover:bg-[#38BDF8]/[0.10]'
                          : isRelegated
                            ? 'bg-red-500/[0.06] hover:bg-red-500/[0.10]'
                            : 'odd:bg-[#11141C] even:bg-[#151A26] hover:bg-white/[0.04]';

                      const rowEmphasisClass = isChampion
                        ? 'font-semibold'
                        : isRunnerUp
                          ? 'italic'
                          : '';

                      if (isCancelled) {
                        return (
                          <tr key={`ret-${row.year}`} className="bg-[#141824] text-[#98A0B3]">
                            <td className="border border-white/[0.08] px-3 py-3 font-mono font-bold tabular-nums text-[#E7E9F0] whitespace-nowrap">
                              {row.year}
                            </td>
                            <td
                              colSpan={6}
                              className="border border-white/[0.08] px-4 py-3 text-center italic text-[#98A0B3]"
                            >
                              {row.note || row.enredo || 'Não houve desfile oficial.'}
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr
                          key={`ret-${row.year}`}
                          className={`${rowBgClass} ${rowEmphasisClass} transition-colors`}
                        >
                          <td className="border border-white/[0.08] px-3 py-3 align-middle font-mono font-bold tabular-nums text-[#F3F4F8] whitespace-nowrap">
                            {row.year}
                          </td>

                          <td className="border border-white/[0.08] px-3 py-3 align-middle whitespace-nowrap">
                            {renderWikiPlacement(row)}
                          </td>

                          <td
                            className={`border border-white/[0.08] px-3 py-3 align-middle whitespace-nowrap ${
                              isChampion
                                ? 'font-bold text-[#F7F5F0]'
                                : isRunnerUp
                                  ? 'italic text-[#D8E6F5]'
                                  : 'text-[#C6CBD6]'
                            }`}
                            title={row.divisionLabel}
                          >
                            {divShort}
                          </td>

                          <td className="border border-white/[0.08] px-4 py-3 align-middle leading-snug">
                            <div
                              className={`text-[13px] leading-snug ${
                                isChampion
                                  ? 'font-bold text-[#F5D97E]'
                                  : isRunnerUp
                                    ? 'italic text-[#93C5FD]'
                                    : row.enredo === 'Enredo a definir'
                                      ? 'italic text-[#7B849B]'
                                      : 'font-medium text-[#9CC7FF]'
                              }`}
                            >
                              {row.enredo}
                            </div>

                            {row.sambaComposers && (
                              <div
                                className={`mt-1 text-[11px] leading-snug ${
                                  isChampion
                                    ? 'font-semibold text-[#E8E2CF]'
                                    : isRunnerUp
                                      ? 'italic text-[#B5C4D8]'
                                      : 'text-[#A6AEBF]'
                                }`}
                              >
                                <span
                                  className={
                                    isChampion ? 'font-bold text-[#F3E9CA]' : 'text-[#8C95A9]'
                                  }
                                >
                                  Compositores:
                                </span>{' '}
                                {row.sambaComposers}
                              </div>
                            )}

                            {cleanedNote && (
                              <div className="mt-1 text-[10px] italic text-[#7B849B]">
                                {cleanedNote}
                              </div>
                            )}
                          </td>

                          <td
                            className={`border border-white/[0.08] px-3 py-3 align-middle leading-snug ${
                              isChampion
                                ? 'font-bold text-[#F5D97E]'
                                : isRunnerUp
                                  ? 'italic text-[#B7D5FA]'
                                  : 'text-[#CBD1DE]'
                            }`}
                          >
                            {row.carnavalesco ?? '—'}
                          </td>

                          <td className="border border-white/[0.08] px-2.5 py-3 align-middle font-mono tabular-nums whitespace-nowrap">
                            {row.scoreTenths !== undefined ? (
                              <div className="flex flex-col items-center leading-tight">
                                <span
                                  className={
                                    isChampion
                                      ? 'font-bold text-[#F2D675]'
                                      : isRunnerUp
                                        ? 'italic text-sky-300'
                                        : 'text-[#D8DCE6]'
                                  }
                                >
                                  {formatTenths(row.scoreTenths)}
                                </span>
                                {row.penaltyTenths && row.penaltyTenths < 0 ? (
                                  <span className="mt-0.5 text-[10px] font-normal text-red-400">
                                    {formatTenths(row.penaltyTenths)}
                                  </span>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-[#566078]">—</span>
                            )}
                          </td>

                          <td className="border border-white/[0.08] px-3 py-3 align-middle whitespace-nowrap text-[11px]">
                            {renderStatusText(row)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A3142] bg-[#141824] px-4 py-2.5 text-[11px] text-[#8E96AA]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  <strong className="font-semibold text-[#F2D675]">Negrito</strong>: Campeã
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <em className="italic text-sky-300">Itálico</em>: Vice-campeã
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-red-400">Realce vermelho</span>: Rebaixada
              </div>
              <div className="font-mono tabular-nums text-[#98A0B3]">
                {filteredRetrospect.length} de {almanac.retrospect.length}{' '}
                {almanac.retrospect.length === 1 ? 'carnaval' : 'carnavais'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: PRESIDENTES ANTIGOS */}
      {tab === 'presidents' && (
        <section className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C]">
          <div className="border-b border-[#252B3B] bg-[#151924] px-5 py-3.5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F7F5F0]">
              Galeria de Presidentes · {school.shortName} ({school.foundedYear}–{state.year})
            </h2>
            <span className="text-xs text-[#7B849B]">
              {almanac.presidents.length} gestões catalogadas
            </span>
          </div>
          <div className="divide-y divide-white/6">
            {almanac.presidents.map((p, idx) => (
              <div
                key={`${p.name}-${p.startYear}-${idx}`}
                className={`flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                  p.isCurrent ? 'bg-[#D4AF37]/[0.06]' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="text-sm font-semibold text-[#F7F5F0]">{p.name}</span>
                    {p.isCurrent && (
                      <span className="text-xs font-semibold text-[#F2D675]">· Presidente Atual</span>
                    )}
                    {!p.isCurrent && p.source === 'simulated' && (
                      <span className="text-xs text-emerald-400">· Gestão no jogo</span>
                    )}
                  </div>
                  {p.note && <p className="mt-0.5 text-xs text-[#98A0B3]">{p.note}</p>}
                </div>
                <div className="flex items-center gap-4 shrink-0 font-mono text-xs tabular-nums">
                  {p.titles && p.titles > 0 ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#F2D675]">
                      <Trophy className="h-3.5 w-3.5" />
                      {p.titles} {p.titles === 1 ? 'título' : 'títulos'}
                    </span>
                  ) : null}
                  <span className="text-[#C6CBD6]">{p.period}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ABA 4: CARNAVALESCOS ANTIGOS E BALUARTES */}
      {tab === 'carnavalescos' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C] lg:col-span-2">
            <div className="border-b border-[#252B3B] bg-[#151924] px-5 py-3.5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F7F5F0]">
                Carnavalescos Históricos e Atuais
              </h2>
              <span className="text-xs text-[#7B849B]">
                {almanac.carnavalescos.length} registros
              </span>
            </div>
            <div className="divide-y divide-white/6">
              {almanac.carnavalescos.map((c, idx) => (
                <div
                  key={`${c.name}-${c.startYear}-${idx}`}
                  className={`flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    c.isCurrent ? 'bg-[#D4AF37]/[0.06]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="text-sm font-semibold text-[#F7F5F0]">{c.name}</span>
                      {c.isCurrent && (
                        <span className="text-xs font-semibold text-[#F2D675]">· Atual</span>
                      )}
                    </div>
                    {c.note && <p className="mt-0.5 text-xs text-[#98A0B3]">{c.note}</p>}
                  </div>
                  <div className="flex items-center gap-4 shrink-0 font-mono text-xs tabular-nums">
                    {c.titles && c.titles > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#F2D675]">
                        <Trophy className="h-3.5 w-3.5" />
                        {c.titles} {c.titles === 1 ? 'título' : 'títulos'}
                      </span>
                    ) : null}
                    <span className="text-[#C6CBD6]">{c.period}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C] self-start">
            <div className="border-b border-[#252B3B] bg-[#151924] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#F7F5F0]">
                Ídolos, Intérpretes e Baluartes
              </h2>
            </div>
            <div className="divide-y divide-white/6">
              {almanac.icons.map((ic, idx) => (
                <div key={`${ic.name}-${idx}`} className="px-5 py-3.5 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#F7F5F0]">{ic.name}</span>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#7B849B]">
                      {ic.era}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#D4AF37]">{ic.role}</div>
                  {ic.note && <p className="mt-1 text-[11px] text-[#98A0B3]">{ic.note}</p>}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

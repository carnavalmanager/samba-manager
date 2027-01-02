/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, Building2, ChevronDown, ChevronUp, Crown, History, MapPin, Palette, Sparkles, Trophy, X } from 'lucide-react';
import {
  CarnavalescoQuesitoGrade,
  CarnavalescoSeasonRecord,
  GameState,
  Professional,
} from '../types/carnaval';
import {
  computeCarnavalescoCareerSummary,
  formatQuesitoAvg,
} from '../engine/carnavalescoHistory';
import {
  buildCarnavalescoFullBiography,
  buildCarnavalescoSeasonChronicle,
  buildCarnavalescoSeasonChronicleDetailed,
} from '../engine/carnavalescoDossier';
import { formatTenths } from '../engine/scoring';
import { PLAYER_CARNAVALESCO_ID } from '../engine/career';
import { SchoolCrest } from './SchoolCrest';

interface CarnavalescoHistoryContentProps {
  state: GameState;
  professional: Professional;
  compactHeader?: boolean;
}

function getStatusDisplay(rec: CarnavalescoSeasonRecord): {
  label: string;
  colorClass: string;
} {
  if (rec.isMainTitle) {
    return { label: 'Campeão (Especial)', colorClass: 'text-[#F2D675] font-semibold' };
  }
  if (rec.isAccessTitle || rec.status === 'champion') {
    return { label: 'Campeão (Acesso)', colorClass: 'text-emerald-400 font-semibold' };
  }
  if (rec.status === 'promoted') {
    return { label: 'Acesso', colorClass: 'text-emerald-400' };
  }
  if (rec.status === 'relegated') {
    return { label: 'Rebaixada', colorClass: 'text-red-400' };
  }
  if (rec.rank === 2) {
    return { label: 'Vice-campeão', colorClass: 'text-sky-300' };
  }
  if (rec.rank === 3) {
    return { label: '3º lugar', colorClass: 'text-[#E6E3DC]' };
  }
  return { label: 'Permanência', colorClass: 'text-[#98A0B3]' };
}

function formatIndividualScores(grade: CarnavalescoQuesitoGrade): string {
  if (!grade.scores || grade.scores.length === 0) return '';
  return grade.scores.map((s) => (s / 10).toFixed(1).replace('.', ',')).join(' · ');
}

export function CarnavalescoHistoryContent({
  state,
  professional,
  compactHeader = false,
}: CarnavalescoHistoryContentProps) {
  const [innerTab, setInnerTab] = useState<'biography' | 'overview' | 'seasons'>('biography');
  const [seasonFilter, setSeasonFilter] = useState<'all' | 'simulated' | 'titles'>('all');
  const [schoolFilter, setSchoolFilter] = useState<string>('all');
  const [expandedSeasonChrons, setExpandedSeasonChrons] = useState<Record<string, boolean>>({});

  const toggleSeasonChron = (key: string, defaultOpen: boolean) => {
    setExpandedSeasonChrons((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? defaultOpen),
    }));
  };

  const isPlayerPro =
    state.playerRole === 'carnavalesco' &&
    professional.id === (state.carnavalescoCareer?.proId ?? PLAYER_CARNAVALESCO_ID);

  const summary = useMemo(() => computeCarnavalescoCareerSummary(professional), [professional]);
  const fullBiography = useMemo(
    () => buildCarnavalescoFullBiography(professional, state),
    [professional, state]
  );
  const writtenProfile = fullBiography.profile;
  const allSeasons = useMemo(
    () => [...(professional.careerSeasons ?? [])].sort((a, b) => b.year - a.year),
    [professional.careerSeasons]
  );

  const filteredSeasons = useMemo(() => {
    return allSeasons.filter((rec) => {
      if (seasonFilter === 'simulated' && rec.source !== 'simulated') return false;
      if (seasonFilter === 'titles' && !(rec.isMainTitle || rec.isAccessTitle || rec.status === 'champion')) {
        return false;
      }
      if (schoolFilter !== 'all' && rec.schoolId !== schoolFilter) return false;
      return true;
    });
  }, [allSeasons, seasonFilter, schoolFilter]);

  const currentSchool = professional.schoolId ? state.schools[professional.schoolId] : null;
  const currentDiv = currentSchool ? state.divisions[currentSchool.divisionId] : null;

  const visibilityValue = isPlayerPro
    ? state.carnavalescoCareer?.marketVisibility ?? professional.marketVisibility ?? professional.overall
    : professional.marketVisibility ?? professional.reputation ?? professional.overall;

  const visibilityTrend = isPlayerPro
    ? state.carnavalescoCareer?.visibilityTrend ?? professional.visibilityTrend ?? 'estavel'
    : professional.visibilityTrend ?? 'estavel';

  const trendLabel =
    visibilityTrend === 'em_alta'
      ? 'Em alta no mercado'
      : visibilityTrend === 'em_baixa'
        ? 'Em baixa no mercado'
        : 'Estável no mercado';

  const trendColor =
    visibilityTrend === 'em_alta'
      ? 'text-emerald-400'
      : visibilityTrend === 'em_baixa'
        ? 'text-rose-400'
        : 'text-[#98A0B3]';

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Dossiê */}
      {!compactHeader && (
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#D4AF37]">
                <span>{isPlayerPro ? 'Carnavalesco(a) · Jogador' : 'Carnavalesco(a) · Autônomo'}</span>
                <span aria-hidden="true">·</span>
                <span>Origem {professional.cityOrigin}</span>
                <span aria-hidden="true">·</span>
                <span>{professional.age} anos</span>
                {professional.isHistorical && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Referência Histórica</span>
                  </>
                )}
              </div>
              <h3 className="font-display mt-1 text-xl sm:text-2xl font-semibold text-[#F7F5F0]">
                {professional.name}
              </h3>
              <p className="mt-1 text-xs text-[#98A0B3] leading-relaxed">{professional.bio}</p>
            </div>

            <div className="flex items-center gap-4 border-t border-white/[0.06] pt-3 sm:border-t-0 sm:pt-0 sm:text-right shrink-0">
              <div>
                <div className="text-[11px] text-[#7B849B]">Escola Atual</div>
                <div className="mt-0.5 text-xs font-semibold text-[#F1EFEA]">
                  {currentSchool ? `${currentSchool.shortName} (${currentDiv?.shortName ?? ''})` : 'Livre no mercado'}
                </div>
                <div className={`mt-0.5 text-[11px] ${trendColor}`}>
                  Visibilidade <span className="font-mono tabular-nums">{visibilityValue}/100</span> · {trendLabel}
                </div>
              </div>
              <div className="border-l border-white/10 pl-4 text-right">
                <div className="text-[11px] text-[#7B849B]">OVR</div>
                <div className="font-mono text-2xl font-bold tabular-nums text-[#F2D675]">
                  {professional.overall}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Faixa de KPIs Consolidados */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-3.5">
          <div className="text-[11px] text-[#98A0B3]">Títulos Especial</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#F2D675]">
            {summary.mainTitles}
          </div>
        </div>
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-3.5">
          <div className="text-[11px] text-[#98A0B3]">Títulos Acesso</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-400">
            {summary.accessTitles}
          </div>
        </div>
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-3.5">
          <div className="text-[11px] text-[#98A0B3]">Desfiles</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#F7F5F0]">
            {summary.totalSeasons}
          </div>
          {summary.simulatedSeasons > 0 && (
            <div className="text-[10px] text-[#7B849B]">
              {summary.simulatedSeasons} simulado{summary.simulatedSeasons === 1 ? '' : 's'} (2027+)
            </div>
          )}
        </div>
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-3.5">
          <div className="text-[11px] text-[#98A0B3]">Pódios (Top 3)</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-sky-300">
            {summary.top3Count}
          </div>
          {summary.runnerUps > 0 && (
            <div className="text-[10px] text-[#7B849B]">
              {summary.runnerUps} vice{summary.runnerUps === 1 ? '' : 's'}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-3.5">
          <div className="text-[11px] text-[#98A0B3]">Média Quesitos</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#F7F5F0]">
            {formatQuesitoAvg(summary.avgQuesitosTenths)}
          </div>
          <div className="text-[10px] text-[#7B849B]">Enr · Ale · Fan</div>
        </div>
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-3.5">
          <div className="text-[11px] text-[#98A0B3]">Gabaritos (10,0)</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
            {summary.gabaritosTotal}
          </div>
          {summary.awardsTotal > 0 && (
            <div className="text-[10px] text-[#D4AF37]">
              {summary.awardsTotal} prêmio{summary.awardsTotal === 1 ? '' : 's'} de quesito
            </div>
          )}
        </div>
      </div>

      {/* Sub-abas do Dossiê */}
      <div className="flex max-w-full items-center gap-1 overflow-x-auto border-b border-[#222836] no-scrollbar touch-scroll-x">
        <button
          type="button"
          onClick={() => setInnerTab('biography')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            innerTab === 'biography'
              ? 'border-[#D4AF37] text-[#F2D675]'
              : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Biografia &amp; Origem
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('overview')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            innerTab === 'overview'
              ? 'border-[#D4AF37] text-[#F2D675]'
              : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" />
          Títulos, Notas e Escolas
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('seasons')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            innerTab === 'seasons'
              ? 'border-[#D4AF37] text-[#F2D675]'
              : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Todos os Carnavais ({summary.totalSeasons})
        </button>
      </div>

      {innerTab === 'biography' ? (
        <div className="space-y-4">
          {/* Biografia Profunda em 4 Capítulos */}
          <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[#F7F5F0]">
                  <BookOpen className="h-4 w-4 text-[#D4AF37]" />
                  Dossiê Biográfico Completo — Carreira em Detalhes
                </h4>
                <p className="mt-0.5 text-[11px] text-[#98A0B3]">
                  Origens, linguagem estética, processo de barracão, passagens por escolas e momento atual
                </p>
              </div>
              <span className="rounded-md border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-medium text-[#F2D675]">
                {writtenProfile.generationLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-[#0B0E14] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF37]">
                  <MapPin className="h-3.5 w-3.5" />
                  Onde Surgiu
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#E6E3DC]">
                  {writtenProfile.originPlace}
                </p>
              </div>
              <div className="rounded-lg bg-[#0B0E14] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF37]">
                  <Palette className="h-3.5 w-3.5" />
                  Estilo Artístico &amp; Assinatura
                </div>
                <p className="mt-1.5 text-xs font-medium text-[#F7F5F0]">
                  {writtenProfile.artisticStyle}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#98A0B3]">
                  {writtenProfile.aestheticSignature}
                </p>
              </div>
            </div>

            {/* 4 Capítulos Escritos da Carreira */}
            <div className="space-y-3">
              {fullBiography.chapters.map((chapter) => (
                <div
                  key={chapter.id}
                  className="rounded-xl border border-white/[0.06] bg-[#0B0E14] p-4 space-y-2"
                >
                  <div>
                    <h5 className="text-xs sm:text-sm font-semibold text-[#F2D675]">{chapter.title}</h5>
                    <p className="text-[11px] text-[#7B849B]">{chapter.subtitle}</p>
                  </div>
                  <div className="space-y-2 text-xs leading-relaxed text-[#D8DDE8]">
                    {chapter.paragraphs.map((para, pIdx) => (
                      <p key={`${chapter.id}_p_${pIdx}`}>{para}</p>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3 text-[11px]">
              <span className="font-semibold text-[#98A0B3]">Escolas &amp; Mentores Formativos:</span>
              {writtenProfile.mentors.map((mentor) => (
                <span
                  key={mentor}
                  className="rounded-md border border-[#2A3142] bg-[#151A26] px-2 py-0.5 text-[#E6E3DC]"
                >
                  {mentor}
                </span>
              ))}
            </div>
          </div>

          {/* Crônicas Detalhadas de Cada Carnaval da Carreira */}
          <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[#F7F5F0]">
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  Crônicas Detalhadas de Cada Carnaval ({allSeasons.length})
                </h4>
                <p className="mt-0.5 text-[11px] text-[#98A0B3]">
                  Clique em qualquer temporada para abrir a análise completa de enredo, barracão, notas e impacto na carreira.
                </p>
              </div>
            </div>

            {allSeasons.length === 0 ? (
              <div className="rounded-lg bg-[#0B0E14] p-4 text-xs text-[#98A0B3]">
                Pronto para escrever seu primeiro capítulo na avenida na temporada {state.year}. Assim que a apuração encerrar, a crônica detalhada de cada desfile entrará automaticamente neste dossiê.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {allSeasons.map((rec, idx) => {
                  const st = getStatusDisplay(rec);
                  const chronKey = `chron_${rec.year}_${rec.schoolId}_${rec.divisionId}`;
                  const defaultOpen = idx < 2;
                  const isOpen = expandedSeasonChrons[chronKey] ?? defaultOpen;
                  const prevRec = allSeasons[idx + 1];
                  const detailed = buildCarnavalescoSeasonChronicleDetailed(professional, rec, prevRec);
                  return (
                    <article
                      key={chronKey}
                      className="rounded-xl border border-white/[0.06] bg-[#0B0E14] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSeasonChron(chronKey, defaultOpen)}
                        className="w-full p-3.5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs">
                            <span className="font-mono font-bold text-[#F2D675]">{rec.year}</span>
                            <span className="font-semibold text-[#F7F5F0]">{rec.schoolName}</span>
                            <span className="text-[#7B849B]">· {rec.divisionName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[11px] ${st.colorClass}`}>{st.label}</span>
                            {isOpen ? (
                              <ChevronUp className="h-3.5 w-3.5 text-[#7B849B]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[#7B849B]" />
                            )}
                          </div>
                        </div>
                        <div className="mt-1 text-xs font-medium text-[#E6E3DC]">
                          “{rec.enredoTitle}”
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#98A0B3]">
                          {buildCarnavalescoSeasonChronicle(professional, rec)}
                        </p>
                      </button>

                      {isOpen && (
                        <div className="border-t border-white/[0.06] bg-[#0D1018] p-3.5 space-y-3">
                          <div className="flex flex-wrap gap-2">
                            {detailed.gradeBadges.map((gb) => (
                              <span
                                key={`${chronKey}_${gb.label}`}
                                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                                  gb.gabaritou
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                    : 'border-[#252B3B] bg-[#131824] text-[#D8DDE8]'
                                }`}
                              >
                                {gb.label}: {gb.avg}
                                {gb.gabaritou ? ' · 10,0' : ''}
                                {gb.wonAward ? ' ★' : ''}
                              </span>
                            ))}
                          </div>

                          <div className="space-y-2.5 text-xs leading-relaxed">
                            <div className="rounded-lg border-l-2 border-[#D4AF37]/70 bg-[#111521] p-2.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#F2D675]">
                                1. Concepção do Enredo &amp; Bastidores do Barracão
                              </div>
                              <p className="mt-1 text-[#D8DDE8]">{detailed.conceptionAndBarracao}</p>
                            </div>
                            <div className="rounded-lg border-l-2 border-sky-400/70 bg-[#111521] p-2.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                                2. Raio-X nas Cabines (Enredo · Alegorias · Fantasias)
                              </div>
                              <p className="mt-1 text-[#D8DDE8]">{detailed.artisticGradesStory}</p>
                            </div>
                            <div className="rounded-lg border-l-2 border-emerald-400/70 bg-[#111521] p-2.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                                3. Veredito da Apuração &amp; Impacto na Carreira
                              </div>
                              <p className="mt-1 text-[#D8DDE8]">{detailed.verdictAndCareerImpact}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : summary.totalSeasons === 0 ? (
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-6 text-center">
          <p className="text-sm font-medium text-[#F1EFEA]">
            Estreia na temporada {state.year}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#98A0B3]">
            Assim que a apuração de {state.year} for encerrada, todas as notas de Enredo, Alegorias
            e Fantasias, a colocação na avenida e eventuais títulos serão registrados automaticamente aqui.
          </p>
        </div>
      ) : innerTab === 'overview' ? (
        <div className="space-y-5">
          {/* Desempenho Médio nos 3 Quesitos sob Responsabilidade */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F7F5F0]">
                  Média Histórica por Quesito
                </h4>
                <span className="text-[11px] text-[#7B849B]">
                  Responsabilidade artística
                </span>
              </div>
              {[
                { label: 'Enredo', avg: summary.avgEnredoTenths },
                { label: 'Alegorias e Adereços', avg: summary.avgAlegoriasTenths },
                { label: 'Fantasias', avg: summary.avgFantasiasTenths },
              ].map((item) => {
                const pct =
                  item.avg !== null ? Math.max(8, Math.min(100, ((item.avg - 95) / 5) * 100)) : 0;
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#C6CBD6]">{item.label}</span>
                      <span className="font-mono font-semibold tabular-nums text-[#F2D675]">
                        {formatQuesitoAvg(item.avg)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1C2130]">
                      <div
                        className="h-full bg-[#D4AF37]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-[#98A0B3]">
                <span>
                  Melhor resultado:{' '}
                  <strong className="text-[#F1EFEA]">
                    {summary.bestResult
                      ? `${summary.bestResult.rank}º · ${summary.bestResult.schoolName} (${summary.bestResult.divisionName}, ${summary.bestResult.year})`
                      : '—'}
                  </strong>
                </span>
                <span>
                  Acessos: <strong className="font-mono text-emerald-400">{summary.promotions}</strong> · Quedas:{' '}
                  <strong className="font-mono text-rose-400">{summary.relegations}</strong>
                </span>
              </div>
            </div>

            {/* Galeria de Títulos */}
            <div className="rounded-xl border border-[#222836] bg-[#10131B] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[#F7F5F0]">
                  <Crown className="h-4 w-4 text-[#D4AF37]" />
                  Galeria de Títulos ({summary.totalTitles})
                </h4>
                <span className="font-mono text-[11px] tabular-nums text-[#98A0B3]">
                  {summary.mainTitles} Esp · {summary.accessTitles} Ac
                </span>
              </div>

              {summary.titleEntries.length === 0 ? (
                <div className="mt-4 rounded-lg bg-[#0B0E14] p-4 text-xs text-[#7B849B]">
                  Ainda não conquistou títulos oficiais na carreira.
                </div>
              ) : (
                <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                  {summary.titleEntries.map((t) => {
                    const sch = state.schools[t.schoolId];
                    return (
                      <div
                        key={`title_${t.year}_${t.schoolId}`}
                        className="flex items-start justify-between gap-3 rounded-lg bg-[#0B0E14] px-3 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          {sch && <SchoolCrest school={sch} size={26} />}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-1.5 text-[11px]">
                              <span className="font-mono font-bold text-[#F2D675]">{t.year}</span>
                              <span aria-hidden="true" className="text-[#475066]">·</span>
                              <span className="font-semibold text-[#F7F5F0]">{t.schoolName}</span>
                              <span aria-hidden="true" className="text-[#475066]">·</span>
                              <span className={t.isMainTitle ? 'text-[#D4AF37]' : 'text-emerald-400'}>
                                {t.divisionName}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[#98A0B3]" title={t.enredoTitle}>
                              “{t.enredoTitle}”
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <div className="text-xs font-semibold text-[#F2D675]">
                            {formatTenths(t.finalScoreTenths)}
                          </div>
                          <div className="text-[10px] text-[#7B849B]">
                            Méd {formatQuesitoAvg(t.quesitosAvgTenths)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Desempenho Agrupado por Escola */}
          <div className="overflow-hidden rounded-xl border border-[#222836] bg-[#10131B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222836] px-4 py-3 sm:px-5">
              <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[#F7F5F0]">
                <Building2 className="h-4 w-4 text-[#D4AF37]" />
                Passagens por Escolas ({summary.schoolsWorked.length})
              </h4>
              <span className="text-xs text-[#98A0B3]">
                Consolidado de carnavais, títulos e notas por agremiação
              </span>
            </div>
            <div className="overflow-x-auto touch-scroll-x">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="border-b border-[#222836] bg-[#0B0E14] text-[#98A0B3]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Agremiação</th>
                    <th className="px-3 py-2.5 font-medium">Período</th>
                    <th className="px-3 py-2.5 text-right font-medium">Carnavais</th>
                    <th className="px-3 py-2.5 text-right font-medium">Títulos</th>
                    <th className="px-3 py-2.5 text-right font-medium">Melhor Coloc.</th>
                    <th className="px-3 py-2.5 text-right font-medium">Média Quesitos</th>
                    <th className="px-4 py-2.5 text-right font-medium">Gabaritos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {summary.schoolsWorked.map((stint) => {
                    const sch = state.schools[stint.schoolId];
                    const totalStintTitles = stint.mainTitles + stint.accessTitles;
                    return (
                      <tr key={stint.schoolId} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            {sch && <SchoolCrest school={sch} size={24} />}
                            <div>
                              <div className="font-medium text-[#F1EFEA]">{stint.schoolName}</div>
                              <div className="text-[10px] text-[#7B849B]">{stint.city}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#C6CBD6]">
                          {stint.yearsLabel}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#F1EFEA]">
                          {stint.seasonsCount}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {totalStintTitles > 0 ? (
                            <span className="font-semibold text-[#F2D675]">
                              {totalStintTitles}
                              {stint.mainTitles > 0 && stint.accessTitles > 0
                                ? ` (${stint.mainTitles}E/${stint.accessTitles}A)`
                                : stint.mainTitles > 0
                                  ? ' Esp.'
                                  : ' Ac.'}
                            </span>
                          ) : (
                            <span className="text-[#6B7489]">0</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#C6CBD6]">
                          {stint.bestRank}º{' '}
                          <span className="font-sans text-[10px] text-[#7B849B]">
                            ({stint.bestRankDivision})
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#F2D675]">
                          {formatQuesitoAvg(stint.avgQuesitosTenths)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-400">
                          {stint.gabaritosTotal}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* ABA: HISTÓRICO COMPLETO DE CARNAVAIS & NOTAS */
        <div className="space-y-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#222836] bg-[#10131B] p-1 no-scrollbar self-start">
              {[
                { id: 'all' as const, label: `Todos (${allSeasons.length})` },
                { id: 'simulated' as const, label: `Simulados 2027+ (${summary.simulatedSeasons})` },
                { id: 'titles' as const, label: `Títulos (${summary.totalTitles})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSeasonFilter(f.id)}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    seasonFilter === f.id
                      ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                      : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {summary.schoolsWorked.length > 1 && (
              <select
                value={schoolFilter}
                onChange={(e) => setSchoolFilter(e.target.value)}
                aria-label="Filtrar carnavais por escola"
                className="min-h-[36px] rounded-lg border border-[#222836] bg-[#10131B] px-3 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="all">Todas as escolas ({summary.schoolsWorked.length})</option>
                {summary.schoolsWorked.map((sw) => (
                  <option key={sw.schoolId} value={sw.schoolId}>
                    {sw.schoolName} ({sw.seasonsCount})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-[#222836] bg-[#10131B]">
            <div className="overflow-x-auto touch-scroll-x">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#222836] bg-[#0B0E14] text-[#98A0B3]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Ano</th>
                    <th className="px-3 py-2.5 font-medium">Agremiação & Grupo</th>
                    <th className="px-3 py-2.5 font-medium">Enredo</th>
                    <th className="px-3 py-2.5 font-medium">Resultado</th>
                    <th className="px-3 py-2.5 text-right font-medium">Nota Final</th>
                    <th className="px-3 py-2.5 text-right font-medium">Enredo</th>
                    <th className="px-3 py-2.5 text-right font-medium">Alegorias</th>
                    <th className="px-3 py-2.5 text-right font-medium">Fantasias</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Média</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredSeasons.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-[#98A0B3]">
                        Nenhum carnaval encontrado com os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    filteredSeasons.map((rec) => {
                      const sch = state.schools[rec.schoolId];
                      const st = getStatusDisplay(rec);
                      return (
                        <tr
                          key={`${rec.year}_${rec.schoolId}_${rec.divisionId}`}
                          className={
                            rec.isMainTitle
                              ? 'bg-[#D4AF37]/[0.06]'
                              : 'hover:bg-white/[0.02]'
                          }
                        >
                          <td className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-[#F2D675]">{rec.year}</div>
                            <div className="text-[10px] font-sans text-[#7B849B]">
                              {rec.source === 'simulated' ? 'Simulado' : 'Histórico'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              {sch && <SchoolCrest school={sch} size={22} />}
                              <div className="min-w-0">
                                <div className="font-semibold text-[#F1EFEA] whitespace-nowrap">
                                  {rec.schoolName}
                                </div>
                                <div className="text-[10px] text-[#7B849B] whitespace-nowrap">
                                  {rec.city} · {rec.divisionName}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="max-w-[220px] px-3 py-2.5">
                            <div className="truncate font-medium text-[#E6E3DC]" title={rec.enredoTitle}>
                              {rec.enredoTitle}
                            </div>
                            {rec.note && (
                              <div className="mt-0.5 truncate text-[10px] text-[#98A0B3]" title={rec.note}>
                                {rec.note}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                              {rec.rank}º/{rec.totalSchools}
                            </div>
                            <div className={`text-[10px] ${st.colorClass}`}>{st.label}</div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-[#F1EFEA]">
                              {formatTenths(rec.finalScoreTenths)}
                            </div>
                            {rec.totalPenaltyTenths < 0 && (
                              <div className="text-[10px] text-rose-400">
                                {formatTenths(rec.totalPenaltyTenths)} pen.
                              </div>
                            )}
                          </td>
                          {[rec.enredoGrade, rec.alegoriasGrade, rec.fantasiasGrade].map((g) => (
                            <td
                              key={g.quesitoId}
                              className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap"
                              title={`Notas: ${formatIndividualScores(g)} (${formatTenths(g.validSumTenths)}/${formatTenths(g.maxPossibleTenths)})`}
                            >
                              <div
                                className={`font-semibold ${
                                  g.gabaritou
                                    ? 'text-emerald-400'
                                    : g.avgTenths >= 99.3
                                      ? 'text-[#F2D675]'
                                      : g.avgTenths < 98.2
                                        ? 'text-rose-400'
                                        : 'text-[#C6CBD6]'
                                }`}
                              >
                                {formatQuesitoAvg(g.avgTenths)}
                                {g.wonAward && (
                                  <Award className="ml-1 inline h-3 w-3 text-[#D4AF37]" />
                                )}
                              </div>
                              <div className="text-[10px] text-[#7B849B]">
                                {rec.source === 'simulated'
                                  ? formatIndividualScores(g)
                                  : `${formatTenths(g.validSumTenths)}/${formatTenths(g.maxPossibleTenths)}`}
                              </div>
                            </td>
                          ))}
                          <td className="px-3.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="font-bold text-[#F2D675]">
                              {formatQuesitoAvg(rec.quesitosAvgTenths)}
                            </div>
                            {rec.gabaritouCount > 0 && (
                              <div className="text-[10px] font-sans text-emerald-400">
                                {rec.gabaritouCount}/3 gab.
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface CarnavalescoHistoryModalProps {
  state: GameState;
  professional: Professional;
  onClose: () => void;
}

export function CarnavalescoHistoryModal({
  state,
  professional,
  onClose,
}: CarnavalescoHistoryModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      data-school-quick-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Histórico completo de ${professional.name}`}
    >
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#252B3B] bg-[#090B10] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#252B3B] bg-[#10131B] px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#D4AF37]">
              Dossiê Histórico do Carnavalesco
            </div>
            <h2 className="truncate font-display text-base sm:text-lg font-semibold text-[#F7F5F0]">
              {professional.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar histórico do carnavalesco"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#252B3B] bg-[#0B0E14] text-[#98A0B3] transition-colors hover:border-[#D4AF37] hover:text-[#F1EFEA] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <CarnavalescoHistoryContent state={state} professional={professional} />
        </div>
      </div>
    </div>
  );
}

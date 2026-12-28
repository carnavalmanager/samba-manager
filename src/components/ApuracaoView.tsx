/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Crown,
  FastForward,
  Megaphone,
  Pause,
  Play,
  Scale,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  CityId,
  DivisionId,
  GameState,
  JudgeArchetype,
  PressDissatisfactionTone,
  QUESITO_SHORT_LABELS,
  QuesitoId,
  SchoolJudgingWeightSummary,
  getQuesitoLabel,
} from '../types/carnaval';
import { getDivisionOrderForCity } from '../data/leagues';
import { PRESS_TONE_LABELS } from '../engine/appeals';
import {
  getSchoolPresidentName,
  getTopConsideredCouncilSchool,
  isPlayerDecisivePresident,
  isSchoolInCouncil,
} from '../engine/council';
import { computeLiveStandings, formatTenths } from '../engine/scoring';
import {
  CARNAVAL_SCHEDULE,
  formatMonthFull,
  getCurrentMonthInfo,
  getMonthIndex,
} from '../engine/calendar';
import { getThreatenedBigSchools } from '../engine/season';
import { evaluateHoldingPlenaryProtection } from '../engine/holding';
import {
  JUDGE_ARCHETYPE_LABELS,
  computeDivisionJudgingWeights,
} from '../engine/judgingWeight';
import {
  PROSECUTOR_ALERT_LABELS,
  evaluateLeagueProsecutorRisk,
  getLeagueProsecutorWatch,
} from '../engine/publicProsecutor';
import { SchoolCrest } from './SchoolCrest';

const SAPUCAI_IMG = './src/assets/images/sapucai_night_hero_1796478482253.jpg';
const ANHEMBI_IMG = './src/assets/images/anhembi_night_hero_1796478482395.jpg';

interface ApuracaoViewProps {
  state: GameState;
  onAdvanceMonth?: () => void;
  onFastForwardToParade?: () => void;
  onStartApuracao: () => void;
  onMarkDivisionCompleted: (divisionId: DivisionId) => void;
  onFinalizeSeason: () => void;
  onGoToRegulation: () => void;
  onGoToCouncil: () => void;
  onGoToAppeals?: () => void;
  onIssuePressStatement?: (
    divisionId: DivisionId,
    tone: PressDissatisfactionTone,
    customQuote?: string
  ) => void;
  onAdvanceSeason: () => void;
  onHoldViradaPlenary: (divisionId: DivisionId, playerVote?: 'for' | 'against') => void;
  onChangeDivision: (city: CityId, divisionId: DivisionId) => void;
}

interface NarrationEntry {
  key: string;
  quesitoLabel: string;
  judgeNumber: number;
  judgeArchetype?: JudgeArchetype;
  schoolName: string;
  schoolId: string;
  valueTenths: number;
  justification?: string;
}

export function ApuracaoView({
  state,
  onAdvanceMonth,
  onFastForwardToParade,
  onStartApuracao,
  onMarkDivisionCompleted,
  onFinalizeSeason,
  onGoToRegulation,
  onGoToCouncil,
  onGoToAppeals,
  onIssuePressStatement,
  onAdvanceSeason,
  onHoldViradaPlenary,
  onChangeDivision,
}: ApuracaoViewProps) {
  const city = state.selectedCity;
  const divisionId = state.selectedDivisionId;
  const division = state.divisions[divisionId];
  const league = state.leagues[division.leagueId];
  const reg = division.regulation;
  const results = state.currentResults[divisionId];

  const divOrder = getDivisionOrderForCity(city);

  const numSchools = results?.length ?? 0;
  const numJudges = reg.judgeCount;
  const totalEnvelopes = numSchools * numJudges * reg.readingOrder.length;

  // Guarda o progresso de leitura por divisão na sessão atual
  const [revealedByDiv, setRevealedByDiv] = useState<Partial<Record<DivisionId, number>>>({});
  const [autoPlay, setAutoPlay] = useState(false);
  const [inspectedQuesito, setInspectedQuesito] = useState<QuesitoId | null>(null);
  const [showWeightPanel, setShowWeightPanel] = useState(false);
  const prevRanksRef = useRef<Record<string, number>>({});
  const [rankDeltas, setRankDeltas] = useState<Record<string, number>>({});

  const isAlreadyFinished = Boolean(state.apuracaoCompleted[divisionId]) || state.phase === 'offseason';
  const revealedCount = isAlreadyFinished
    ? totalEnvelopes
    : (revealedByDiv[divisionId] ?? 0);

  const setRevealedCount = (next: number) => {
    const clamped = Math.max(0, Math.min(totalEnvelopes, next));
    setRevealedByDiv((prev) => ({ ...prev, [divisionId]: clamped }));
    if (clamped >= totalEnvelopes && totalEnvelopes > 0 && !state.apuracaoCompleted[divisionId]) {
      setAutoPlay(false);
      onMarkDivisionCompleted(divisionId);
    }
  };

  // Reseta deltas e autoPlay ao trocar de divisão
  useEffect(() => {
    setAutoPlay(false);
    setInspectedQuesito(null);
    prevRanksRef.current = {};
    setRankDeltas({});
  }, [divisionId, state.year]);

  // Timer da leitura automática
  useEffect(() => {
    if (!autoPlay || !results || revealedCount >= totalEnvelopes) return;
    const timer = window.setInterval(() => {
      setRevealedByDiv((prev) => {
        const cur = prev[divisionId] ?? 0;
        const next = Math.min(totalEnvelopes, cur + 1);
        if (next >= totalEnvelopes) {
          setAutoPlay(false);
          onMarkDivisionCompleted(divisionId);
        }
        return { ...prev, [divisionId]: next };
      });
    }, 520);
    return () => window.clearInterval(timer);
  }, [autoPlay, divisionId, results, revealedCount, totalEnvelopes, onMarkDivisionCompleted]);

  // Calcula classificação ao vivo
  const liveStandings = useMemo(() => {
    if (!results || results.length === 0) return [];
    // Penalidades são anunciadas antes do primeiro envelope, igual à apuração oficial
    const includePenalties = revealedCount > 0 || isAlreadyFinished;
    return computeLiveStandings(results, reg, city, revealedCount, includePenalties);
  }, [results, reg, city, revealedCount, isAlreadyFinished]);

  // Atualiza variação de posições (subida/queda) a cada avanço
  useEffect(() => {
    if (liveStandings.length === 0 || revealedCount === 0) return;
    const prev = prevRanksRef.current;
    const nextDeltas: Record<string, number> = {};
    const nextMap: Record<string, number> = {};
    for (const row of liveStandings) {
      nextMap[row.schoolId] = row.rank;
      if (prev[row.schoolId] !== undefined && prev[row.schoolId] !== row.rank) {
        nextDeltas[row.schoolId] = prev[row.schoolId] - row.rank; // positivo = subiu
      }
    }
    prevRanksRef.current = nextMap;
    if (Object.keys(nextDeltas).length > 0) {
      setRankDeltas(nextDeltas);
    }
  }, [liveStandings, revealedCount]);

  // Descobre quesito / jurado atual sendo lido
  const perQuesito = numSchools * numJudges;
  const activeQIdx =
    revealedCount === 0
      ? 0
      : Math.min(reg.readingOrder.length - 1, Math.floor((revealedCount - 1) / Math.max(1, perQuesito)));
  const activeQuesitoId = inspectedQuesito ?? reg.readingOrder[activeQIdx];

  // Gera últimas narrações (até 12 envelopes mais recentes)
  const narrationFeed = useMemo<NarrationEntry[]>(() => {
    if (!results || results.length === 0 || revealedCount === 0) return [];
    const byParade = [...results].sort((a, b) => a.paradeSlot - b.paradeSlot);
    const items: NarrationEntry[] = [];
    const start = Math.max(0, revealedCount - 12);
    for (let env = revealedCount - 1; env >= start; env--) {
      const qIdx = Math.floor(env / perQuesito);
      const rem = env % perQuesito;
      const jIdx = Math.floor(rem / numSchools);
      const sIdx = rem % numSchools;
      const qId = reg.readingOrder[qIdx];
      const res = byParade[sIdx];
      if (!qId || !res) continue;
      const js = res.quesitos[qId]?.scores[jIdx];
      if (!js) continue;
      items.push({
        key: `${env}_${res.schoolId}_${qId}_${jIdx}`,
        quesitoLabel: getQuesitoLabel(qId, city),
        judgeNumber: jIdx + 1,
        judgeArchetype: js.judgeArchetype,
        schoolName: state.schools[res.schoolId]?.shortName ?? res.schoolId,
        schoolId: res.schoolId,
        valueTenths: js.value,
        justification: js.justification,
      });
    }
    return items;
  }, [results, revealedCount, perQuesito, numSchools, reg.readingOrder, city, state.schools]);

  const judgingWeightMap = useMemo<Record<string, SchoolJudgingWeightSummary>>(() => {
    if (results && results.length > 0 && results.every((r) => Boolean(r.judgingWeight))) {
      const fromResults: Record<string, SchoolJudgingWeightSummary> = {};
      for (const r of results) {
        if (r.judgingWeight) fromResults[r.schoolId] = r.judgingWeight;
      }
      return fromResults;
    }
    return computeDivisionJudgingWeights(division, state.schools, state);
  }, [results, division, state]);

  const activeCabinArchetypes = useMemo<(JudgeArchetype | undefined)[]>(() => {
    const sampleScores = results?.[0]?.quesitos[activeQuesitoId]?.scores;
    if (!sampleScores) return Array.from({ length: numJudges }, () => undefined);
    return Array.from({ length: numJudges }, (_, jIdx) => sampleScores[jIdx]?.judgeArchetype);
  }, [results, activeQuesitoId, numJudges]);

  const sortedJudgingWeights = useMemo(() => {
    return Object.entries(judgingWeightMap)
      .map(([schoolId, weight]) => ({
        schoolId,
        school: state.schools[schoolId],
        weight,
      }))
      .filter((item) => Boolean(item.school))
      .sort((a, b) => b.weight.overallIndex - a.weight.overallIndex);
  }, [judgingWeightMap, state.schools]);

  const allIncidents = useMemo(() => {
    if (!results) return [];
    return results.flatMap((r) =>
      r.incidents.map((inc) => ({
        ...inc,
        schoolName: state.schools[r.schoolId]?.shortName ?? r.schoolId,
      }))
    );
  }, [results, state.schools]);

  const handleReadNextJudge = () => {
    if (numSchools === 0) return;
    const next = (Math.floor(revealedCount / numSchools) + 1) * numSchools;
    setInspectedQuesito(null);
    setRevealedCount(next);
  };

  const handleReadNextQuesito = () => {
    if (perQuesito === 0) return;
    const next = (Math.floor(revealedCount / perQuesito) + 1) * perQuesito;
    setInspectedQuesito(null);
    setRevealedCount(next);
  };

  const progressPct = totalEnvelopes > 0 ? Math.round((revealedCount / totalEnvelopes) * 100) : 0;
  const finishedCurrentDiv = totalEnvelopes > 0 && revealedCount >= totalEnvelopes;
  const heroImg = city === 'RJ' ? SAPUCAI_IMG : ANHEMBI_IMG;

  const isTopTier = division.tier === 1;
  const isBottomTier = division.tier === (city === 'RJ' ? 5 : 8);
  const promCount = isTopTier ? 0 : Math.min(reg.promotionCount, numSchools);
  const relCount = reg.viradaDeMesaActive
    ? 0
    : Math.min(reg.relegationCount, Math.max(0, numSchools - 1));
  const savedByViradaCount = reg.viradaDeMesaActive
    ? Math.min(reg.previousRelegationCount ?? 1, Math.max(0, numSchools - 1))
    : 0;
  const threatenedBigSchools = useMemo(
    () => (finishedCurrentDiv && !isBottomTier ? getThreatenedBigSchools(state, divisionId) : []),
    [finishedCurrentDiv, isBottomTier, state, divisionId]
  );
  const holdingProtectionPlan = useMemo(
    () =>
      threatenedBigSchools.length > 0
        ? evaluateHoldingPlenaryProtection(state, divisionId, threatenedBigSchools)
        : null,
    [state, divisionId, threatenedBigSchools]
  );

  const topCouncilSchool = getTopConsideredCouncilSchool(state, division.leagueId);
  const playerInThisDiv =
    state.directorMode ||
    (state.playerRole !== 'carnavalesco' &&
      Boolean(state.playerSchoolId && state.schools[state.playerSchoolId]?.divisionId === divisionId));
  const playerIsDecider = playerInThisDiv && isPlayerDecisivePresident(state, division.leagueId);
  const playerIsCouncilor =
    playerInThisDiv &&
    !state.directorMode &&
    isSchoolInCouncil(state, division.leagueId, state.playerSchoolId);
  const latestPlenaryForDiv = state.councils?.[division.leagueId]?.plenaryHistory.find(
    (v) => v.year === state.year && v.divisionId === divisionId && v.type === 'virada_de_mesa'
  );

  const latestCall = narrationFeed[0];

  return (
    <div className="space-y-5">
      {/* Banner do Sambódromo */}
      <section className="relative overflow-hidden rounded-xl border border-[#222836]">
        <div className="absolute inset-0 bg-[#0B0E14]">
          <img
            src={heroImg}
            alt={league.venue}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090B10] via-[#090B10]/85 to-[#090B10]/55" />
        </div>

        <div className="relative flex flex-col gap-4 p-4 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium text-[#D4AF37]">
              {league.acronym} · {league.venue} · Carnaval {state.year}
            </p>
            <h1 className="font-display mt-1 text-xl font-semibold text-[#F7F5F0] sm:text-3xl">
              Apuração Oficial — {division.name}
            </h1>
            <p className="mt-1 text-xs text-[#C6CBD6]">
              {reg.judgeCount} jurados/quesito · Descarte:{' '}
              {reg.discardRule === 'lowest'
                ? 'menor nota'
                : reg.discardRule === 'highest_and_lowest'
                  ? 'maior e menor'
                  : 'nenhum'}{' '}
              · 1º desempate: {getQuesitoLabel(reg.tiebreakerOrder[0], city)}
            </p>
          </div>

          {/* Seletor rápido de cidade */}
          <div className="inline-flex rounded-lg border border-white/10 bg-[#090B10]/85 p-1 self-start">
            <button
              type="button"
              onClick={() => onChangeDivision('RJ', 'RJ_ESPECIAL')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                city === 'RJ'
                  ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                  : 'text-[#C6CBD6] hover:text-white'
              }`}
            >
              Rio de Janeiro
            </button>
            <button
              type="button"
              onClick={() => onChangeDivision('SP', 'SP_ESPECIAL')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                city === 'SP'
                  ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                  : 'text-[#C6CBD6] hover:text-white'
              }`}
            >
              São Paulo
            </button>
          </div>
        </div>
      </section>

      {/* Seletor de Divisões */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#222836] pb-2 no-scrollbar">
        {divOrder.map((dId) => {
          const done = Boolean(state.apuracaoCompleted[dId]);
          return (
            <button
              key={dId}
              type="button"
              onClick={() => onChangeDivision(city, dId)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                divisionId === dId
                  ? 'bg-[#D4AF37]/16 text-[#F2D675]'
                  : 'text-[#98A0B3] hover:bg-white/[0.04] hover:text-[#F1EFEA]'
              }`}
            >
              {state.divisions[dId].shortName}
              {done && <span className="ml-1 text-emerald-400">✓</span>}
            </button>
          );
        })}
      </div>

      {/* Caso ainda esteja na fase de preparação */}
      {!results ? (
        (() => {
          const mIdx = getMonthIndex(state);
          const curMonth = getCurrentMonthInfo(state);
          const nextMonth = mIdx < 12 ? CARNAVAL_SCHEDULE[mIdx] : null;
          const isParadeMonth = mIdx >= 12 || state.directorMode;
          return (
            <div className="rounded-xl border border-[#222836] bg-[#10131B] p-12 text-center">
              <Trophy className="mx-auto h-10 w-10 text-[#D4AF37]" />
              <div className="mt-3 font-mono text-xs text-[#D4AF37]">
                {formatMonthFull(state.year, mIdx)} · {curMonth.stageLabel} ({mIdx}/12)
              </div>
              <h2 className="font-display mt-2 text-xl font-semibold text-[#F7F5F0]">
                {isParadeMonth
                  ? `Tudo pronto para os desfiles de ${state.year}!`
                  : 'Envelopes ainda não lacrados'}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#98A0B3]">
                {isParadeMonth
                  ? 'Os carros estão na concentração. Dispare os desfiles oficiais para abrir os envelopes das 12 divisões de RJ e SP.'
                  : `Os desfiles oficiais acontecem em Fevereiro de ${state.year}. Siga o cronograma mês a mês (segmentos, enredo, samba, barracão e ensaios) ou avance diretamente para Fevereiro.`}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {!isParadeMonth && onAdvanceMonth && nextMonth && (
                  <button
                    type="button"
                    onClick={onAdvanceMonth}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                  >
                    Avançar para {nextMonth.fullName} →
                  </button>
                )}
                {!isParadeMonth && onFastForwardToParade && (
                  <button
                    type="button"
                    onClick={onFastForwardToParade}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#252B3B] bg-[#171B26] px-4 py-2.5 text-sm font-medium text-[#F1EFEA] hover:border-[#D4AF37] cursor-pointer"
                  >
                    Ir para Fevereiro/{state.year}
                  </button>
                )}
                {isParadeMonth && (
                  <button
                    type="button"
                    onClick={onStartApuracao}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Realizar Desfiles e Iniciar Apuração {state.year}
                  </button>
                )}
              </div>
            </div>
          );
        })()
      ) : (
        <>
          {/* Painel do Locutor + Controles de Leitura */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="flex flex-col justify-between rounded-xl border border-[#252B3B] bg-[#11141C] p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#98A0B3]">
                <span className="font-semibold text-[#D4AF37]">
                  Microfone Oficial · {city === 'RJ' ? 'Praça da Apoteose' : 'Arena Anhembi'}
                </span>
                <span className="font-mono tabular-nums">
                  Envelopes abertos: {revealedCount}/{totalEnvelopes} ({progressPct}%)
                </span>
              </div>

              <div className="my-4 min-h-[76px]">
                {revealedCount === 0 ? (
                  <div>
                    <p className="font-display text-xl text-[#F7F5F0]">
                      "Atenção, {city === 'RJ' ? 'Sapucaí' : 'Anhembi'}! Vamos iniciar a leitura
                      das notas do {division.shortName}!"
                    </p>
                    <p className="mt-1 text-xs text-[#98A0B3]">
                      Primeiro quesito: {getQuesitoLabel(reg.readingOrder[0], city)}. Último quesito
                      (desempate máximo): {getQuesitoLabel(reg.readingOrder[reg.readingOrder.length - 1], city)}.
                    </p>
                  </div>
                ) : finishedCurrentDiv ? (
                  <div>
                    <p className="text-xs font-semibold text-[#D4AF37]">APURAÇÃO ENCERRADA</p>
                    <p className="font-display mt-1 text-2xl font-semibold text-[#F7F5F0]">
                      {state.schools[liveStandings[0]?.schoolId]?.name} é a campeã com{' '}
                      <span className="font-mono text-[#F2D675]">
                        {formatTenths(liveStandings[0]?.finalTotalTenths ?? 0)}
                      </span>{' '}
                      pontos!
                    </p>
                    {liveStandings[0]?.tiebreakerUsed && (
                      <p className="mt-1 text-xs text-amber-300">
                        Título definido no desempate: {liveStandings[0].tiebreakerUsed}.
                      </p>
                    )}
                  </div>
                ) : latestCall ? (
                  <div>
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="text-xs text-[#98A0B3]">
                        {latestCall.quesitoLabel} · Jurado {latestCall.judgeNumber}
                      </span>
                      <span className="text-base font-semibold text-[#F1EFEA]">
                        {latestCall.schoolName}
                      </span>
                      <span
                        className={`font-mono text-2xl font-bold tabular-nums ${
                          latestCall.valueTenths === 100
                            ? 'text-[#F2D675]'
                            : latestCall.valueTenths >= 99
                              ? 'text-[#F1EFEA]'
                              : 'text-red-400'
                        }`}
                      >
                        {latestCall.valueTenths === 100
                          ? 'NOTA... DEZ! (10,0)'
                          : formatTenths(latestCall.valueTenths)}
                      </span>
                    </div>
                    {latestCall.justification ? (
                      <p className="mt-1.5 text-xs text-[#C6CBD6]">
                        Justificativa: {latestCall.justification}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-emerald-400">
                        Nota máxima! A quadra explode em comemoração.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Barra de progresso */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2130]">
                <div
                  className="h-full bg-[#D4AF37] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Botões de Controle */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {!finishedCurrentDiv ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedQuesito(null);
                        setRevealedCount(revealedCount + 1);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                      Ler Próxima Nota
                    </button>
                    <button
                      type="button"
                      onClick={handleReadNextJudge}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#171B26] px-3 py-2 text-xs font-medium text-[#F1EFEA] hover:border-[#D4AF37] cursor-pointer"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Ler Jurado
                    </button>
                    <button
                      type="button"
                      onClick={handleReadNextQuesito}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#171B26] px-3 py-2 text-xs font-medium text-[#F1EFEA] hover:border-[#D4AF37] cursor-pointer"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      Ler Quesito Completo
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoPlay((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                        autoPlay
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F2D675]'
                          : 'border-[#252B3B] bg-[#171B26] text-[#C6CBD6] hover:text-white'
                      }`}
                    >
                      {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {autoPlay ? 'Pausar' : 'Auto-Leitura'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlay(false);
                        setRevealedCount(totalEnvelopes);
                      }}
                      className="ml-auto rounded-lg border border-[#252B3B] px-3 py-2 text-xs font-medium text-[#98A0B3] hover:border-[#D4AF37] hover:text-[#F2D675] cursor-pointer"
                    >
                      Simular Apuração Rápida
                    </button>
                  </>
                ) : (
                  <div className="flex w-full flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[#98A0B3]">
                      Clique em qualquer sigla de quesito na tabela abaixo para inspecionar as notas
                      individuais e justificativas.
                    </span>
                    {state.phase === 'apuracao' ? (
                      <button
                        type="button"
                        onClick={onFinalizeSeason}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                      >
                        Encerrar Temporada e Gravar Troféus
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={onGoToRegulation}
                          className="rounded-lg border border-[#D4AF37]/60 bg-[#171B26] px-3.5 py-2 text-xs font-medium text-[#F2D675] hover:bg-[#1E2433] cursor-pointer"
                        >
                          Abrir Conselho Arbitral
                        </button>
                        <button
                          type="button"
                          onClick={onAdvanceSeason}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                        >
                          Iniciar Carnaval {state.year + 1}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Histórico Recente da Narração */}
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
              <h2 className="text-xs font-semibold text-[#C6CBD6]">Últimos Envelopes Abertos</h2>
              <div className="mt-3 max-h-[172px] space-y-2 overflow-y-auto pr-1 text-xs">
                {narrationFeed.length === 0 ? (
                  <p className="text-[#7B849B]">Aguardando abertura do 1º envelope...</p>
                ) : (
                  narrationFeed.map((entry) => (
                    <div
                      key={entry.key}
                      className="flex items-start justify-between gap-2 border-b border-white/6 pb-2 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#F1EFEA]">
                          {entry.schoolName}{' '}
                          <span className="font-normal text-[#7B849B]">
                            · {entry.quesitoLabel} J{entry.judgeNumber}
                          </span>
                        </div>
                        {entry.justification ? (
                          <div className="mt-0.5 text-[11px] leading-snug text-[#98A0B3]">
                            {entry.justification}
                          </div>
                        ) : entry.judgeArchetype ? (
                          <div className="mt-0.5 text-[11px] leading-snug text-[#7B849B]">
                            {JUDGE_ARCHETYPE_LABELS[entry.judgeArchetype]} · Nota máxima
                          </div>
                        ) : null}
                      </div>
                      <span
                        className={`shrink-0 font-mono font-semibold tabular-nums ${
                          entry.valueTenths === 100
                            ? 'text-[#F2D675]'
                            : entry.valueTenths <= 97
                              ? 'text-red-400'
                              : 'text-[#F1EFEA]'
                        }`}
                      >
                        {formatTenths(entry.valueTenths)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Alerta de Intervenção Oficial do Ministério Público nesta divisão/ano */}
          {finishedCurrentDiv && (() => {
            const mpWatch = getLeagueProsecutorWatch(state, division.leagueId);
            const latestMpInt = mpWatch.interventions.find(
              (rec) => rec.divisionId === divisionId && rec.year === state.year
            );
            if (!latestMpInt) return null;
            return (
              <section className="rounded-xl border border-red-500/45 bg-red-500/[0.09] p-4 text-xs text-red-100">
                <div className="flex items-start gap-3">
                  <Scale className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <div className="space-y-1">
                    <div className="font-semibold text-red-200">{latestMpInt.headline}</div>
                    <p className="text-red-100/90 leading-relaxed">{latestMpInt.summary}</p>
                  </div>
                </div>
              </section>
            );
          })()}

          {/* Plenária de Emergência: Virada de Mesa (decidida pelo presidente mais considerado da liga) */}
          {finishedCurrentDiv && !isBottomTier && (threatenedBigSchools.length > 0 || reg.viradaDeMesaActive) && (() => {
            const mpRisk = evaluateLeagueProsecutorRisk(state, divisionId);
            const mpTone =
              mpRisk.alertLevel === 'critico'
                ? 'text-red-400'
                : mpRisk.alertLevel === 'alto'
                  ? 'text-amber-300'
                  : mpRisk.alertLevel === 'moderado'
                    ? 'text-yellow-300'
                    : 'text-emerald-400';
            return (
            <section className="space-y-3 rounded-xl border border-amber-500/45 bg-amber-500/[0.08] p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#F7F5F0]">
                      {reg.viradaDeMesaActive
                        ? `Virada de Mesa Aprovada · ${league.acronym} (${state.year})`
                        : `Plenária de Emergência · Risco de Rebaixamento de Escola Grande`}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#D8DDE8]">
                      {reg.viradaDeMesaActive ? (
                        (() => {
                          const targetCap = reg.targetSchoolCount || numSchools;
                          const cityOrder = getDivisionOrderForCity(city);
                          const lowerIdx = cityOrder.indexOf(divisionId) + 1;
                          const lowerDiv =
                            lowerIdx > 0 && lowerIdx < cityOrder.length
                              ? state.divisions[cityOrder[lowerIdx]]
                              : null;
                          const incomingNext =
                            lowerDiv?.regulation.promotionCount ?? reg.baseRelegationCount ?? 1;
                          const nextCount = numSchools + incomingNext;
                          const nextRel = Math.max(
                            reg.baseRelegationCount ?? 1,
                            nextCount + incomingNext - targetCap
                          );
                          const nextCut = Math.max(3, nextCount - nextRel + 1);
                          return (
                            <>
                              O rebaixamento do {division.shortName} foi cancelado para salvar{' '}
                              <span className="font-semibold text-amber-300">
                                {threatenedBigSchools.map((s) => s.shortName).join(', ')}
                              </span>
                              . No Carnaval {state.year + 1}, com{' '}
                              <span className="font-mono font-semibold text-amber-200">
                                {nextCount}/{targetCap}
                              </span>{' '}
                              escolas, o descenso será reajustado automaticamente para{' '}
                              <span className="font-semibold text-red-300">
                                {nextRel} {nextRel === 1 ? 'rebaixada' : 'rebaixadas'} ({nextCut}º ao{' '}
                                {nextCount}º)
                              </span>{' '}
                              para retornar ao limite oficial de {targetCap}.
                            </>
                          );
                        })()
                      ) : (
                        <>
                          {threatenedBigSchools
                            .map((s) => (
                              <span key={s.id} className="font-semibold text-amber-300">
                                {s.shortName}
                                {s.historicalTitles > 0
                                  ? ` (${s.historicalTitles} ${s.historicalTitles === 1 ? 'título' : 'títulos'})`
                                  : ` (PREST ${s.prestige})`}
                              </span>
                            ))
                            .reduce<ReactNode[]>(
                              (acc, el, i) => (i === 0 ? [el] : [...acc, ', ', el]),
                              []
                            )}{' '}
                          terminou na zona de descenso.{' '}
                          {playerIsDecider ? (
                            <span className="text-[#F2D675]">
                              Você é o presidente mais considerado da {league.acronym} e dá a
                              decisão final.
                            </span>
                          ) : topCouncilSchool ? (
                            <>
                              Somente{' '}
                              <span className="font-semibold text-[#F2D675]">
                                {getSchoolPresidentName(topCouncilSchool)} ({topCouncilSchool.shortName})
                              </span>
                              , presidente mais considerado da {league.acronym}, pode decidir a
                              votação.
                            </>
                          ) : null}
                        </>
                      )}
                    </p>
                    <p className="mt-1.5 text-[11px] text-[#C6CBD6]">
                      Risco {mpRisk.prosecutorShort}:{' '}
                      <span className={`font-semibold ${mpTone}`}>
                        {PROSECUTOR_ALERT_LABELS[mpRisk.alertLevel]} ({mpRisk.riskScore}%)
                      </span>{' '}
                      · Tolerância{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {mpRisk.viradasInWindow}/{mpRisk.maxToleratedViradas}
                      </span>
                      {mpRisk.exceedsToleranceLimit
                        ? ` · Intervenção e multa de ${mpRisk.expectedFinePctMin}% obrigatórias`
                        : ` · Multa se exceder: ${mpRisk.expectedFinePctMin}% do caixa (+30% na caixinha se negativar)`}
                      {mpRisk.hasActiveTac ? ' · TAC vigente' : ''}
                    </p>
                    {holdingProtectionPlan?.holdingMpRationale && (
                      <p
                        className={`mt-1 text-[11px] ${
                          holdingProtectionPlan.holdingMpDecision === 'recuar'
                            ? 'text-red-300'
                            : holdingProtectionPlan.holdingMpDecision === 'cautela'
                              ? 'text-amber-300'
                              : 'text-emerald-300/90'
                        }`}
                      >
                        {holdingProtectionPlan.holdingMpRationale}
                      </p>
                    )}
                    {holdingProtectionPlan?.mobilized && (
                      <p className="mt-1 text-[11px] text-[#F2D675]">
                        <span className="font-semibold">
                          Bastidores · {holdingProtectionPlan.codename}:
                        </span>{' '}
                        {holdingProtectionPlan.summary} Chance estimada de escapar:{' '}
                        <span className="font-mono font-semibold tabular-nums">
                          {holdingProtectionPlan.estimatedEscapeChancePct}%
                        </span>
                        .
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {state.directorMode ? (
                    reg.viradaDeMesaActive ? (
                      <button
                        type="button"
                        onClick={() => onHoldViradaPlenary(divisionId, 'against')}
                        className="rounded-lg border border-amber-400/50 bg-[#11141C] px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-[#1B2030] cursor-pointer"
                      >
                        Decidir: Revogar Virada
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onHoldViradaPlenary(divisionId, 'for')}
                          className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-amber-300 cursor-pointer"
                        >
                          Decidir: Aprovar Virada
                        </button>
                        <button
                          type="button"
                          onClick={() => onHoldViradaPlenary(divisionId, 'against')}
                          className="rounded-lg border border-amber-400/50 bg-[#11141C] px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-[#1B2030] cursor-pointer"
                        >
                          Vetar
                        </button>
                      </>
                    )
                  ) : playerInThisDiv ? (
                    <button
                      type="button"
                      onClick={onGoToCouncil}
                      className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-amber-300 cursor-pointer"
                    >
                      Decidir na Aba Recursos
                    </button>
                  ) : (
                    <>
                      <span className="rounded-lg border border-amber-400/30 bg-[#11141C]/80 px-3 py-1.5 text-[11px] text-amber-200/80">
                        Somente {division.shortName} vota
                      </span>
                      <button
                        type="button"
                        onClick={onGoToCouncil}
                        className="rounded-lg border border-white/15 bg-[#11141C] px-3 py-2 text-xs text-[#C6CBD6] hover:text-white cursor-pointer"
                      >
                        Ir ao Conselho
                      </button>
                    </>
                  )}
                </div>
              </div>

              {latestPlenaryForDiv && (
                <div className="border-t border-amber-500/25 pt-2.5 text-xs text-[#D8DDE8]">
                  <span className="font-semibold text-[#F7F5F0]">
                    Veredito da Plenária ({latestPlenaryForDiv.votesFor}×
                    {latestPlenaryForDiv.votesAgainst}):
                  </span>{' '}
                  {latestPlenaryForDiv.summary}
                </div>
              )}
            </section>
            );
          })()}

          {/* Atalho pós-apuração: Recursos na Liga e Plenária com todas as escolas do grupo */}
          {finishedCurrentDiv && onGoToAppeals && (() => {
            const divAppeals = (state.appeals ?? []).filter(
              (a) => a.year === state.year && a.divisionId === divisionId
            );
            const pendingCount = divAppeals.filter((a) => a.status === 'pending').length;
            const resolvedCount = divAppeals.length - pendingCount;
            return (
              <section className="flex flex-col gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#11141C] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <Scale className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#F7F5F0]">
                      Recursos Pós-Apuração · {league.acronym} ({division.shortName})
                    </h2>
                    <p className="mt-0.5 text-xs text-[#98A0B3]">
                      {pendingCount > 0
                        ? `${pendingCount} ${pendingCount === 1 ? 'recurso aguardando' : 'recursos aguardando'} votação da plenária com todas as escolas do grupo${resolvedCount > 0 ? ` · ${resolvedCount} já julgado(s)` : ''}.`
                        : resolvedCount > 0
                          ? `${resolvedCount} ${resolvedCount === 1 ? 'recurso julgado' : 'recursos julgados'} neste ano · Qualquer escola pode protocolar novo pedido.`
                          : 'Qualquer escola prejudicada pode protocolar recurso (anulação de penalidade, erro técnico na pista, impugnação de rival ou virada de mesa) para votação do grupo. Notas da apuração não são impugnáveis em plenária.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onGoToAppeals}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/12 px-4 py-2 text-xs font-semibold text-[#F2D675] transition-colors hover:bg-[#D4AF37]/20 cursor-pointer whitespace-nowrap"
                >
                  <Scale className="h-3.5 w-3.5" />
                  {pendingCount > 0
                    ? `Recursos e Plenária (${pendingCount})`
                    : 'Abrir Recursos e Plenária'}
                </button>
              </section>
            );
          })()}

          {/* Manifestações na Imprensa (Insatisfação com notas da apuração — sem alteração do resultado) */}
          {finishedCurrentDiv && (() => {
            const divPress = (state.pressStatements ?? []).filter(
              (p) => p.divisionId === divisionId && p.year === state.year
            );
            const canPlayerSpeak =
              Boolean(onIssuePressStatement) &&
              !state.directorMode &&
              state.playerRole !== 'carnavalesco' &&
              Boolean(state.playerSchoolId && state.schools[state.playerSchoolId]?.divisionId === divisionId);
            const playerSpoke = Boolean(
              state.playerSchoolId &&
                divPress.some((p) => p.schoolId === state.playerSchoolId)
            );
            if (!canPlayerSpeak && divPress.length === 0) return null;
            return (
              <section className="space-y-3 rounded-xl border border-[#252B3B] bg-[#11141C] px-5 py-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-2.5">
                    <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <div>
                      <h2 className="text-sm font-semibold text-[#F7F5F0]">
                        Repercussão na Imprensa · Notas da Apuração ({divPress.length})
                      </h2>
                      <p className="mt-0.5 text-xs text-[#98A0B3]">
                        Presidentes insatisfeitos com notas duvidosas só podem se manifestar pela
                        imprensa e precisam acatar o resultado final oficial.
                      </p>
                    </div>
                  </div>
                  {canPlayerSpeak && onIssuePressStatement && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {playerSpoke ? (
                        <span className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-1.5 text-[11px] text-[#98A0B3]">
                          Pronunciamento enviado à imprensa
                        </span>
                      ) : (
                        (['rigor_cabines', 'criterio_desempate', 'desabafo_comunidade'] as PressDissatisfactionTone[]).map(
                          (tone) => (
                            <button
                              key={tone}
                              type="button"
                              onClick={() => onIssuePressStatement(divisionId, tone)}
                              className="rounded-lg border border-[#252B3B] bg-[#171B26] px-2.5 py-1.5 text-[11px] font-medium text-[#E6E3DC] hover:border-[#D4AF37] hover:text-[#F2D675] cursor-pointer whitespace-nowrap"
                            >
                              {PRESS_TONE_LABELS[tone]}
                            </button>
                          )
                        )
                      )}
                    </div>
                  )}
                </div>

                {divPress.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {divPress.slice(0, 4).map((st) => (
                      <div
                        key={st.id}
                        className="rounded-lg border border-white/[0.06] bg-[#0B0E14] px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#F7F5F0] truncate">
                            {st.schoolName} ({st.rank}º)
                          </span>
                          <span className="text-[10px] font-medium text-[#D4AF37] shrink-0">
                            {PRESS_TONE_LABELS[st.tone]}
                          </span>
                        </div>
                        <p className="mt-1 italic text-[11px] text-[#C6CBD6]">"{st.quote}"</p>
                        <div className="mt-1 text-[10px] text-[#7B849B]">
                          Pres. {st.presidentName} · Resultado final acatado
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })()}

          {/* Alerta de Readequação Automática / Zona de Corte Ampliada (Pós-Virada de Mesa) */}
          {!isBottomTier &&
            !reg.viradaDeMesaActive &&
            !reg.expansionRelegationCancelled &&
            (reg.compensatoryRelegationAdded ?? 0) > 0 &&
            relCount > 0 && (() => {
              const cutoffRank = reg.relegationCutoffRank ?? Math.max(3, numSchools - relCount + 1);
              const isFromVirada = reg.compensatoryReason === 'virada_de_mesa';
              return (
                <section className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/[0.08] px-4 py-3 text-xs text-red-100">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <div>
                    <span className="font-semibold text-red-300">
                      {isFromVirada
                        ? `Readequação Pós-Virada de Mesa (${numSchools}/${reg.targetSchoolCount} escolas):`
                        : `Zona de Corte Ampliada (${numSchools}/${reg.targetSchoolCount} escolas):`}
                    </span>{' '}
                    cairão automaticamente{' '}
                    <strong className="font-semibold text-white">
                      {relCount} agremiações ({cutoffRank}º ao {numSchools}º lugar)
                    </strong>{' '}
                    nesta apuração para readequar o {division.shortName} ao limite oficial de{' '}
                    <strong className="font-semibold text-white">{reg.targetSchoolCount}</strong> escolas.
                  </div>
                </section>
              );
            })()}

          {/* PLACAR OFICIAL */}
          <section className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252B3B] bg-[#151924] px-4 py-3 text-xs">
              <div className="font-semibold text-[#F1EFEA]">
                Placar Oficial · Quesito em destaque:{' '}
                <span className="text-[#F2D675]">{getQuesitoLabel(activeQuesitoId, city)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#98A0B3]">
                {!isBottomTier && !reg.viradaDeMesaActive && relCount > 0 && (
                  <span className="text-red-300">
                    Zona de queda:{' '}
                    <span className="font-mono font-semibold">
                      {numSchools - relCount + 1}º{relCount > 1 ? `–${numSchools}º` : ''} ({relCount})
                    </span>
                  </span>
                )}
                <span>
                  <span className="font-mono font-semibold text-[#F2D675]">10,0</span> nota máxima
                </span>
                <span>
                  <span className="font-mono line-through text-[#667085]">9,8</span> descartada
                </span>
                <span>
                  <span className="font-mono text-red-400">9,7</span> perda de décimos
                </span>
              </div>
            </div>

            <div className="border-b border-white/[0.06] bg-[#0F131B] px-3 py-1.5 text-[10px] text-[#8C95AA] lg:hidden">
              Arraste o placar para o lado para visualizar todos os quesitos e o total →
            </div>

            <div className="overflow-x-auto touch-scroll-x">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#252B3B] bg-[#0F131B] text-[11px] text-[#98A0B3]">
                    <th className="sticky left-0 z-10 w-11 min-w-[44px] max-w-[44px] bg-[#0F131B] px-2 py-2.5 font-medium sm:w-12 sm:min-w-[48px] sm:max-w-[48px] sm:px-3">Pos</th>
                    <th className="sticky left-11 z-10 min-w-[122px] max-w-[140px] border-r border-[#252B3B]/80 bg-[#0F131B] px-2 py-2.5 font-medium sm:left-12 sm:min-w-[180px] sm:max-w-[220px] sm:px-3">
                      Agremiação
                    </th>
                    {Array.from({ length: numJudges }).map((_, j) => {
                      const cabinArchetype = activeCabinArchetypes[j];
                      return (
                        <th
                          key={j}
                          title={
                            cabinArchetype
                              ? `Jurado ${j + 1} · ${JUDGE_ARCHETYPE_LABELS[cabinArchetype]}`
                              : `Jurado ${j + 1}`
                          }
                          className="bg-[#1A1F2D] px-2 py-2.5 text-center font-mono font-semibold text-[#F2D675]"
                        >
                          J{j + 1}
                        </th>
                      );
                    })}
                    {reg.readingOrder.map((qId) => {
                      const isActive = qId === activeQuesitoId;
                      return (
                        <th key={qId} className="px-1.5 py-2 text-center font-medium">
                          <button
                            type="button"
                            onClick={() => setInspectedQuesito(qId)}
                            title={`Inspecionar ${getQuesitoLabel(qId, city)}`}
                            className={`rounded px-1.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#D4AF37] font-bold text-[#090B10]'
                                : 'text-[#98A0B3] hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {QUESITO_SHORT_LABELS[qId]}
                          </button>
                        </th>
                      );
                    })}
                    <th className="px-2 py-2.5 text-right font-mono font-medium text-red-300">
                      PEN
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono font-semibold text-[#F7F5F0]">
                      TOTAL
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {liveStandings.map((row, idx) => {
                    const school = state.schools[row.schoolId];
                    if (!school) return null;
                    const isPlayer = state.playerSchoolId === row.schoolId;
                    const isChampionZone = finishedCurrentDiv && row.rank === 1;
                    const isPromoZone = !isTopTier && idx < promCount && !isChampionZone;
                    const isSavedByVirada =
                      reg.viradaDeMesaActive &&
                      savedByViradaCount > 0 &&
                      idx >= numSchools - savedByViradaCount &&
                      revealedCount > 0;
                    const isRelZone =
                      !reg.viradaDeMesaActive &&
                      relCount > 0 &&
                      idx >= numSchools - relCount &&
                      revealedCount > 0;
                    const delta = rankDeltas[row.schoolId];
                    const activeQData = row.revealedQuesitos[activeQuesitoId];

                    const rowBg = isChampionZone
                      ? 'bg-[#D4AF37]/14'
                      : isSavedByVirada
                        ? 'bg-amber-500/[0.08]'
                        : isRelZone
                          ? 'bg-red-500/[0.08]'
                          : isPromoZone
                            ? 'bg-emerald-500/[0.07]'
                            : isPlayer
                              ? 'bg-sky-500/[0.08]'
                              : 'hover:bg-white/[0.02]';

                    const stickyBg = isChampionZone
                      ? 'bg-[#211E14]'
                      : isSavedByVirada
                        ? 'bg-[#201A10]'
                        : isRelZone
                          ? 'bg-[#1D1216]'
                          : isPromoZone
                            ? 'bg-[#101C18]'
                            : isPlayer
                              ? 'bg-[#101824]'
                              : 'bg-[#11141C]';

                    const isCutLineTop = isRelZone && idx === numSchools - relCount;

                    return (
                      <tr
                        key={row.schoolId}
                        className={`transition-colors ${rowBg} ${isCutLineTop ? 'border-t-2 border-t-red-500/70' : ''}`}
                      >
                        <td
                          className={`sticky left-0 z-10 w-11 min-w-[44px] max-w-[44px] px-2 py-2.5 font-mono tabular-nums whitespace-nowrap sm:w-12 sm:min-w-[48px] sm:max-w-[48px] sm:px-3 ${stickyBg}`}
                        >
                          <span
                            className={`font-semibold ${
                              isChampionZone
                                ? 'text-[#F2D675]'
                                : isRelZone
                                  ? 'text-red-400'
                                  : isPromoZone
                                    ? 'text-emerald-400'
                                    : 'text-[#C6CBD6]'
                            }`}
                          >
                            {row.rank}º
                          </span>
                          {delta !== undefined && delta !== 0 && (
                            <span
                              className={`ml-0.5 hidden text-[10px] sm:inline sm:ml-1 ${
                                delta > 0 ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
                            </span>
                          )}
                        </td>

                        <td className={`sticky left-11 z-10 min-w-[122px] max-w-[140px] border-r border-[#252B3B]/80 px-2 py-2 sm:left-12 sm:min-w-[180px] sm:max-w-[220px] sm:px-3 ${stickyBg}`}>
                          <div className="flex items-center gap-2 sm:gap-2.5">
                            <div className="hidden shrink-0 sm:block">
                              <SchoolCrest school={school} size={24} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[#F1EFEA]">
                                {school.shortName}
                                {isPlayer && (
                                  <span className="ml-1 text-[10px] text-sky-400">· Você</span>
                                )}
                              </div>
                              {(isChampionZone || isPromoZone || isRelZone || isSavedByVirada || row.tiebreakerUsed) && (
                                <div className="truncate text-[10px]">
                                  {isChampionZone && (
                                    <span className="font-semibold text-[#F2D675]">Campeã</span>
                                  )}
                                  {isPromoZone && (
                                    <span className="text-emerald-400">Zona de acesso</span>
                                  )}
                                  {isSavedByVirada && (
                                    <span className="text-amber-300">Salva (virada de mesa)</span>
                                  )}
                                  {isRelZone && (
                                    <span className="text-red-400">Rebaixamento</span>
                                  )}
                                  {row.tiebreakerUsed && (
                                    <span className="text-[#98A0B3]" title={row.tiebreakerUsed}>
                                      {isChampionZone || isPromoZone || isRelZone || isSavedByVirada ? ' · ' : ''}
                                      {row.tiebreakerUsed}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Notas individuais do quesito em foco */}
                        {Array.from({ length: numJudges }).map((_, jIdx) => {
                          const js = activeQData?.scores.find((s) => s.judgeIndex === jIdx);
                          if (!js) {
                            return (
                              <td
                                key={jIdx}
                                className="bg-[#161B27]/60 px-2 py-2.5 text-center font-mono text-[#475066]"
                              >
                                —
                              </td>
                            );
                          }
                          const archetypeLabel = js.judgeArchetype
                            ? JUDGE_ARCHETYPE_LABELS[js.judgeArchetype]
                            : null;
                          const cellTooltip = js.discarded
                            ? `Descartada (${js.discardReason === 'highest' ? 'maior' : 'menor'})${js.justification ? ` · ${js.justification}` : archetypeLabel ? ` · ${archetypeLabel}` : ''}`
                            : js.justification
                              ? js.justification
                              : archetypeLabel
                                ? `Nota máxima (10,0) · ${archetypeLabel}`
                                : 'Nota máxima (10,0)';
                          return (
                            <td
                              key={jIdx}
                              title={cellTooltip}
                              className={`bg-[#161B27]/60 px-2 py-2.5 text-center font-mono tabular-nums ${
                                js.discarded
                                  ? 'text-[#667085] line-through'
                                  : js.value === 100
                                    ? 'font-bold text-[#F2D675]'
                                    : js.value <= 97
                                      ? 'font-medium text-red-400'
                                      : 'text-[#F1EFEA]'
                              }`}
                            >
                              {formatTenths(js.value)}
                            </td>
                          );
                        })}

                        {/* Totais válidos por quesito */}
                        {reg.readingOrder.map((qId) => {
                          const qData = row.revealedQuesitos[qId];
                          const maxPossible =
                            (reg.discardRule === 'lowest'
                              ? numJudges - 1
                              : reg.discardRule === 'highest_and_lowest'
                                ? Math.max(1, numJudges - 2)
                                : numJudges) * 100;
                          const isComplete = qData && qData.scores.length === numJudges;
                          const isPerfect = isComplete && qData.validSum === maxPossible;
                          return (
                            <td
                              key={qId}
                              className={`px-1.5 py-2.5 text-center font-mono tabular-nums ${
                                !qData
                                  ? 'text-[#394154]'
                                  : isPerfect
                                    ? 'font-semibold text-[#F2D675]'
                                    : 'text-[#C6CBD6]'
                              }`}
                            >
                              {qData ? formatTenths(qData.validSum) : '·'}
                            </td>
                          );
                        })}

                        {/* Penalidades */}
                        <td
                          className={`px-2 py-2.5 text-right font-mono tabular-nums ${
                            row.totalPenaltyTenths < 0 ? 'font-semibold text-red-400' : 'text-[#596278]'
                          }`}
                        >
                          {row.totalPenaltyTenths < 0 ? formatTenths(row.totalPenaltyTenths) : '0,0'}
                        </td>

                        {/* Total Geral */}
                        <td className="px-3 py-2.5 text-right font-mono text-sm font-bold tabular-nums text-[#F7F5F0]">
                          {formatTenths(row.finalTotalTenths)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Peso Institucional nas Cabines · Leitura dos Jurados */}
          {sortedJudgingWeights.length > 0 && (() => {
            const playerWeight =
              state.playerSchoolId && judgingWeightMap[state.playerSchoolId]
                ? judgingWeightMap[state.playerSchoolId]
                : null;
            const impactLabels: Record<SchoolJudgingWeightSummary['impactTier'], { label: string; cls: string }> = {
              dominante: { label: 'Dominante', cls: 'text-[#F2D675]' },
              forte: { label: 'Forte', cls: 'text-emerald-400' },
              equilibrado: { label: 'Equilibrado', cls: 'text-[#C6CBD6]' },
              desafiador: { label: 'Desafiador', cls: 'text-amber-300' },
            };
            const holdingLabels: Record<SchoolJudgingWeightSummary['holdingStatus'], string> = {
              core: 'Holding (Núcleo)',
              member: 'Holding (Membro)',
              probation: 'Holding (Obs.)',
              ousted_consideration: 'Ex-Holding · Consideração',
              none: 'Apenas filiada à liga',
            };
            const patronLabels: Record<SchoolJudgingWeightSummary['patronStatus'], { text: string; cls: string }> = {
              active: { text: 'Patrono ativo', cls: 'text-[#F2D675]' },
              investigated: { text: 'Patrono sob MP', cls: 'text-red-400' },
              none: { text: 'Sem patrono', cls: 'text-[#667085]' },
            };
            return (
              <section className="overflow-hidden rounded-xl border border-[#252B3B] bg-[#11141C]">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div className="flex items-start gap-3">
                    <Crown className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <div>
                      <h2 className="text-sm font-semibold text-[#F1EFEA]">
                        Peso Institucional nas Cabines · Leitura dos Jurados ({division.shortName})
                      </h2>
                      <p className="mt-0.5 text-xs text-[#98A0B3]">
                        {playerWeight
                          ? `Sua escola entra com índice ${playerWeight.overallIndex}/100 (${playerWeight.sizeTier} · impacto ${impactLabels[playerWeight.impactTier].label.toLowerCase()}, ${playerWeight.relativeDelta >= 0 ? `+${playerWeight.relativeDelta}` : playerWeight.relativeDelta} vs média da divisão).`
                          : 'Os jurados ponderam prestígio, consideração na liga, comunidade, sócio-torcedor, porte, patronos e Holding Secreta — mantendo pelo menos uma cabine estritamente técnica por quesito.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWeightPanel((v) => !v)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2C3346] bg-[#161B27] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#D4AF37]/50 hover:text-[#F2D675] cursor-pointer"
                  >
                    {showWeightPanel ? 'Ocultar leitura' : 'Ver peso das escolas'}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${showWeightPanel ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>

                {showWeightPanel && (
                  <div className="border-t border-[#252B3B]">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F131B] px-5 py-2.5 text-[11px] text-[#98A0B3]">
                      <div>
                        Cabines em{' '}
                        <span className="font-semibold text-[#F2D675]">
                          {getQuesitoLabel(activeQuesitoId, city)}
                        </span>
                        :{' '}
                        {activeCabinArchetypes.map((arch, idx) => (
                          <span key={idx} className="mr-3 inline-block">
                            <span className="font-mono font-semibold text-[#E5E7EB]">J{idx + 1}</span>{' '}
                            {arch ? JUDGE_ARCHETYPE_LABELS[arch].replace('Cabine ', '') : '—'}
                          </span>
                        ))}
                      </div>
                      <span className="text-[#7B849B]">
                        Passe o cursor nas notas J1–J{numJudges} para ver o perfil da cabine
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#252B3B] bg-[#141824] text-[11px] text-[#98A0B3]">
                            <th className="px-4 py-2 font-medium">Agremiação &amp; Porte</th>
                            <th className="px-3 py-2 text-right font-mono font-medium">Peso</th>
                            <th className="px-3 py-2 text-center font-mono font-medium">Prest. / Moral</th>
                            <th className="px-3 py-2 text-center font-mono font-medium">Comun. / Sócio</th>
                            <th className="px-3 py-2 font-medium">Bastidores (Holding &amp; Patrono)</th>
                            <th className="px-4 py-2 font-medium">Leitura nas Cabines</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/6">
                          {sortedJudgingWeights.map(({ schoolId, school, weight }) => {
                            const isPlayer = state.playerSchoolId === schoolId;
                            const impact = impactLabels[weight.impactTier];
                            const patronMeta = patronLabels[weight.patronStatus];
                            const bonusText =
                              weight.netStrengthBonus >= 0
                                ? `+${weight.netStrengthBonus.toFixed(1).replace('.', ',')}`
                                : weight.netStrengthBonus.toFixed(1).replace('.', ',');
                            return (
                              <tr
                                key={schoolId}
                                className={isPlayer ? 'bg-sky-500/[0.08]' : 'hover:bg-white/[0.02]'}
                              >
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2.5">
                                    <SchoolCrest school={school} size={22} />
                                    <div className="min-w-0">
                                      <div className="truncate font-medium text-[#F1EFEA]">
                                        {school.shortName}
                                        {isPlayer && (
                                          <span className="ml-1.5 text-[10px] text-sky-400">· Você</span>
                                        )}
                                      </div>
                                      <div className="text-[10px] text-[#7B849B]">
                                        Porte {weight.sizeTier} ({weight.components.size}/100)
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                                  <div className="font-semibold text-[#F7F5F0]">{weight.overallIndex}</div>
                                  <div
                                    className={`text-[10px] ${
                                      weight.relativeDelta > 0
                                        ? 'text-emerald-400'
                                        : weight.relativeDelta < 0
                                          ? 'text-amber-300'
                                          : 'text-[#7B849B]'
                                    }`}
                                  >
                                    {weight.relativeDelta >= 0
                                      ? `+${weight.relativeDelta}`
                                      : weight.relativeDelta}{' '}
                                    vs média
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-center font-mono tabular-nums text-[#C6CBD6]">
                                  {weight.components.prestige} · {weight.components.consideration}
                                </td>
                                <td className="px-3 py-2.5 text-center font-mono tabular-nums text-[#C6CBD6]">
                                  {weight.components.community} · {weight.components.socio}
                                </td>
                                <td className="px-3 py-2.5 text-[11px]">
                                  <div
                                    className={
                                      weight.holdingStatus === 'core'
                                        ? 'font-semibold text-[#F2D675]'
                                        : weight.holdingStatus === 'member'
                                          ? 'text-emerald-300'
                                          : weight.holdingStatus === 'probation'
                                            ? 'text-amber-300'
                                            : 'text-[#7B849B]'
                                    }
                                  >
                                    {holdingLabels[weight.holdingStatus]}
                                  </div>
                                  <div className={`text-[10px] ${patronMeta.cls}`}>{patronMeta.text}</div>
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <span className={`font-semibold ${impact.cls}`}>{impact.label}</span>
                                    <span className="font-mono text-[10px] text-[#98A0B3]">
                                      (efeito {bonusText})
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#98A0B3]">
                                    {weight.highlights.slice(0, 3).join(' · ')}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {/* Ocorrências de Pista */}
          {allIncidents.length > 0 && (
            <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
              <h2 className="text-sm font-semibold text-[#F1EFEA]">
                Boletim Oficial de Pista · Ocorrências e Penalidades ({allIncidents.length})
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {allIncidents.map((inc) => (
                  <div
                    key={inc.id}
                    className={`rounded-lg border p-3 text-xs ${
                      inc.type === 'bonus'
                        ? 'border-emerald-500/30 bg-emerald-500/[0.06]'
                        : inc.type === 'penalty'
                          ? 'border-red-500/35 bg-red-500/[0.08]'
                          : 'border-amber-500/30 bg-amber-500/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-[#F1EFEA]">
                        {inc.type === 'bonus' ? (
                          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <AlertTriangle
                            className={`h-3.5 w-3.5 ${
                              inc.type === 'penalty' ? 'text-red-400' : 'text-amber-400'
                            }`}
                          />
                        )}
                        {inc.schoolName}
                      </span>
                      {inc.penaltyTenths < 0 && (
                        <span className="font-mono text-red-400">
                          {formatTenths(inc.penaltyTenths)} pts
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-medium text-[#E5E7EB]">{inc.title}</div>
                    <p className="mt-0.5 text-[#98A0B3]">{inc.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

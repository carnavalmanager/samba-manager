/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Lock,
  Sparkles,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  DivisionId,
  GameState,
  QUESITO_SHORT_LABELS,
  QuesitoId,
} from '../types/carnaval';
import { getMonthIndex } from '../engine/calendar';
import { canPlayerActInDivision } from '../engine/governance';
import {
  evaluateAiSwapDecision,
  evaluateParadeSlotProfile,
} from '../engine/paradeOrder';
import { getParadeOrderFixedOpeners } from '../engine/season';
import { SchoolCrest } from './SchoolCrest';

interface ParadeDrawPanelProps {
  state: GameState;
  divisionId: DivisionId;
  compact?: boolean;
  onProposeParadeSwap?: (divisionId: DivisionId, targetSchoolId: string) => void;
  onRespondParadeSwapOffer?: (divisionId: DivisionId, offerId: string, accept: boolean) => void;
  onFinalizeParadeDraw?: (divisionId: DivisionId) => void;
}

function verdictStyle(verdict: 'vantagem' | 'equilibrado' | 'desvantagem'): string {
  if (verdict === 'vantagem') {
    return 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300';
  }
  if (verdict === 'desvantagem') {
    return 'border-amber-500/35 bg-amber-500/12 text-amber-300';
  }
  return 'border-[#252B3B] bg-[#151924] text-[#C6CBD6]';
}

export function ParadeDrawPanel({
  state,
  divisionId,
  compact = false,
  onProposeParadeSwap,
  onRespondParadeSwapOffer,
  onFinalizeParadeDraw,
}: ParadeDrawPanelProps) {
  const division = state.divisions[divisionId];
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');

  const drawEvent =
    state.paradeDrawEvents?.[divisionId]?.year === state.year
      ? state.paradeDrawEvents[divisionId]
      : undefined;

  const monthIdx = getMonthIndex(state);
  const canActHere = canPlayerActInDivision(state, divisionId);
  const playerSchoolId =
    !state.directorMode && state.playerSchoolId && state.schools[state.playerSchoolId]?.divisionId === divisionId
      ? state.playerSchoolId
      : null;
  const playerSchool = playerSchoolId ? state.schools[playerSchoolId] : null;

  const order = division?.paradeOrder ?? [];
  const total = order.length;
  const nights = division?.regulation.paradeNights ?? 1;
  const fixedOpeners = useMemo(
    () =>
      division
        ? getParadeOrderFixedOpeners(division, state.schools)
        : { day1OpenerId: null, day2OpenerId: null, day3OpenerId: null, openersByNight: [] },
    [division, state.schools]
  );
  const openerBadgeBySchoolId = useMemo(
    () => new Map(fixedOpeners.openersByNight.map((o) => [o.schoolId, o.badgeLabel])),
    [fixedOpeners]
  );
  const fixedSet = useMemo(
    () =>
      new Set(
        drawEvent?.fixedOpenerIds?.length
          ? drawEvent.fixedOpenerIds
          : fixedOpeners.openersByNight.map((o) => o.schoolId)
      ),
    [drawEvent, fixedOpeners]
  );
  const swappedSet = useMemo(() => new Set(drawEvent?.swappedSchoolIds ?? []), [drawEvent]);

  const playerSlotIndex = playerSchoolId ? order.indexOf(playerSchoolId) : -1;
  const playerImpact = useMemo(() => {
    if (!division || !playerSchool || playerSlotIndex < 0) return null;
    return evaluateParadeSlotProfile(
      playerSlotIndex,
      total,
      nights,
      playerSchool,
      state.professionals
    );
  }, [division, playerSchool, playerSlotIndex, total, nights, state.professionals]);

  const isSwapWindowOpen = drawEvent?.status === 'swap_window_open';
  const playerIsFixed = Boolean(playerSchoolId && fixedSet.has(playerSchoolId));
  const playerAlreadySwapped = Boolean(playerSchoolId && swappedSet.has(playerSchoolId));
  const canNegotiateSwap =
    isSwapWindowOpen &&
    canActHere &&
    Boolean(playerSchoolId) &&
    !playerIsFixed &&
    !playerAlreadySwapped &&
    Boolean(onProposeParadeSwap);

  const pendingOffers = useMemo(
    () => (drawEvent?.offers ?? []).filter((o) => o.status === 'pending'),
    [drawEvent]
  );

  const eligibleTargets = useMemo(() => {
    if (!playerSchoolId || !canNegotiateSwap) return [];
    return order
      .map((id, idx) => ({ id, idx, school: state.schools[id] }))
      .filter(
        (item) =>
          item.school &&
          item.id !== playerSchoolId &&
          !fixedSet.has(item.id) &&
          !swappedSet.has(item.id)
      );
  }, [order, playerSchoolId, canNegotiateSwap, state.schools, fixedSet, swappedSet]);

  const activeTargetId =
    selectedTargetId && eligibleTargets.some((t) => t.id === selectedTargetId)
      ? selectedTargetId
      : eligibleTargets[0]?.id ?? '';

  const swapPreview = useMemo(() => {
    if (!playerSchoolId || !activeTargetId || !canNegotiateSwap) return null;
    return evaluateAiSwapDecision(state, divisionId, playerSchoolId, activeTargetId);
  }, [state, divisionId, playerSchoolId, activeTargetId, canNegotiateSwap]);

  if (!division) return null;

  const perNight = Math.ceil(Math.max(1, total) / Math.max(1, nights));

  return (
    <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
            <ArrowLeftRight className="h-4 w-4 text-[#D4AF37]" />
            Sorteio da Ordem dos Desfiles (Abril) — {division.shortName}
          </h3>
          <p className="mt-0.5 text-xs text-[#98A0B3]">
            A posição na pista influencia diretamente a apuração (abertura fria, horário nobre ou
            amanhecer). Em Abril, escolas sorteadas podem negociar trocas estratégicas com coirmãs.
          </p>
        </div>
        <div className="shrink-0">
          {isSwapWindowOpen ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F2D675]">
              <Sparkles className="h-3.5 w-3.5" />
              Janela de Troca Aberta (Abril)
            </span>
          ) : drawEvent?.status === 'finalized' ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Ordem {state.year} Homologada
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#252B3B] bg-[#0D1017] px-2.5 py-1 text-[11px] text-[#98A0B3]">
              <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" />
              {monthIdx < 2 ? 'Sorteio oficial em Abril' : `Ordem ${state.year}`}
            </span>
          )}
        </div>
      </div>

      {/* Diagnóstico da posição do jogador na apuração */}
      {playerSchool && playerImpact && (
        <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <SchoolCrest school={playerSchool} size={28} />
              <div>
                <div className="font-semibold text-[#F7F5F0]">
                  Sua Posição: {playerSlotIndex + 1}ª escola · Noite {playerImpact.night} ({playerImpact.posInNight}ª da noite)
                </div>
                <div className="text-[11px] text-[#D4AF37]">{playerImpact.label}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {playerIsFixed && (
                <span className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-medium text-[#F2D675]">
                  <Lock className="h-3 w-3" />
                  Abertura fixa · {openerBadgeBySchoolId.get(playerSchool.id) ?? 'Regulamento'}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${verdictStyle(
                  playerImpact.verdict
                )}`}
              >
                {playerImpact.verdict === 'vantagem' ? (
                  <TrendingUp className="h-3 w-3" />
                ) : playerImpact.verdict === 'desvantagem' ? (
                  <TrendingDown className="h-3 w-3" />
                ) : null}
                Impacto na Apuração: {playerImpact.fitScore >= 0 ? `+${playerImpact.fitScore}` : playerImpact.fitScore}
              </span>
            </div>
          </div>

          <p className="text-[#C6CBD6] leading-relaxed">{playerImpact.explanation}</p>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {(Object.entries(playerImpact.quesitoModifiers) as Array<[QuesitoId, number]>).map(
              ([qId, mod]) => (
                <span
                  key={qId}
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                    mod > 0
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-red-500/30 bg-red-500/10 text-red-300'
                  }`}
                >
                  {QUESITO_SHORT_LABELS[qId]} {mod > 0 ? `+${mod.toFixed(1)}` : mod.toFixed(1)}
                </span>
              )
            )}
          </div>
        </div>
      )}

      {/* Propostas de troca enviadas por escolas da IA durante a janela de Abril */}
      {isSwapWindowOpen && canActHere && pendingOffers.length > 0 && onRespondParadeSwapOffer && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#F2D675]">
            Propostas de Troca de Posição Recebidas da IA ({pendingOffers.length})
          </div>
          {pendingOffers.map((offer) => {
            const fromSchool = state.schools[offer.fromSchoolId];
            if (!fromSchool) return null;
            return (
              <div
                key={offer.id}
                className="rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/8 p-3.5 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SchoolCrest school={fromSchool} size={24} />
                    <span className="font-semibold text-[#F7F5F0]">
                      {offer.fromSchoolName} ({offer.fromSlotIndex + 1}ª) quer trocar com você ({offer.toSlotIndex + 1}ª)
                    </span>
                    <span className="rounded border border-[#252B3B] bg-[#0D1017] px-1.5 py-0.5 text-[10px] text-[#98A0B3]">
                      {offer.sameNight ? 'Mesma noite' : 'Noite diferente'}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRespondParadeSwapOffer(divisionId, offer.id, true)}
                      className="rounded-md bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-[#090B10] hover:bg-emerald-400 cursor-pointer"
                    >
                      Aceitar Troca
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondParadeSwapOffer(divisionId, offer.id, false)}
                      className="rounded-md border border-[#252B3B] bg-[#151924] px-2.5 py-1 text-[11px] text-[#C6CBD6] hover:text-white cursor-pointer"
                    >
                      Recusar
                    </button>
                  </div>
                </div>
                <div className="text-[#C6CBD6]">{offer.reason}</div>
                <div className="text-[11px] text-[#F2D675]">{offer.strategicBenefitForReceiver}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Negociação manual de troca estratégica na janela de Abril */}
      {isSwapWindowOpen && canActHere && (
        <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-4 space-y-3 text-xs">
          {canNegotiateSwap && eligibleTargets.length > 0 ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-[#F7F5F0]">
                  Negociar Troca de Posição com outra Agremiação do {division.shortName}
                </div>
                {onFinalizeParadeDraw && (
                  <button
                    type="button"
                    onClick={() => onFinalizeParadeDraw(divisionId)}
                    className="rounded-md border border-[#252B3B] bg-[#151924] px-3 py-1 text-[11px] text-[#C6CBD6] hover:border-[#D4AF37]/40 hover:text-white cursor-pointer"
                  >
                    Manter Posição e Homologar
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3 items-end">
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-[#98A0B3] mb-1">
                    Escolher coirmã para propor troca
                  </label>
                  <select
                    value={activeTargetId}
                    onChange={(e) => setSelectedTargetId(e.target.value)}
                    className="w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-xs text-[#F7F5F0]"
                  >
                    {eligibleTargets.map(({ id, idx, school }) => {
                      const imp = evaluateParadeSlotProfile(idx, total, nights, school, state.professionals);
                      return (
                        <option key={id} value={id}>
                          {idx + 1}ª posição (Noite {imp.night} · {imp.shortLabel}) — {school.shortName}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!activeTargetId || !swapPreview?.eligible}
                  onClick={() => activeTargetId && onProposeParadeSwap?.(divisionId, activeTargetId)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Propor Troca
                </button>
              </div>

              {swapPreview && (
                <div className="rounded-md border border-[#252B3B] bg-[#11141C] p-3 space-y-1.5 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#98A0B3]">
                      Seu ganho de encaixe:{' '}
                      <strong
                        className={
                          swapPreview.proposerGain > 0
                            ? 'text-emerald-400'
                            : swapPreview.proposerGain < 0
                              ? 'text-red-400'
                              : 'text-[#F7F5F0]'
                        }
                      >
                        {swapPreview.proposerGain >= 0
                          ? `+${swapPreview.proposerGain}`
                          : swapPreview.proposerGain}{' '}
                        pts
                      </strong>{' '}
                      · Ganho da coirmã:{' '}
                      <strong
                        className={
                          swapPreview.targetGain > 0
                            ? 'text-emerald-400'
                            : swapPreview.targetGain < 0
                              ? 'text-amber-300'
                              : 'text-[#F7F5F0]'
                        }
                      >
                        {swapPreview.targetGain >= 0
                          ? `+${swapPreview.targetGain}`
                          : swapPreview.targetGain}{' '}
                        pts
                      </strong>
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        swapPreview.acceptanceChance >= 60
                          ? 'text-emerald-400'
                          : swapPreview.acceptanceChance >= 35
                            ? 'text-[#F2D675]'
                            : 'text-red-400'
                      }`}
                    >
                      Chance de aceite (IA): {swapPreview.acceptanceChance}%
                    </span>
                  </div>
                  <div className="text-[#C6CBD6]">{swapPreview.reason}</div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[#98A0B3]">
                {playerIsFixed
                  ? 'Sua escola ocupa uma posição fixa obrigatória de abertura pelo regulamento e não pode trocar.'
                  : 'Você já concluiu sua decisão nesta janela de sorteio.'}
              </div>
              {onFinalizeParadeDraw && (
                <button
                  type="button"
                  onClick={() => onFinalizeParadeDraw(divisionId)}
                  className="rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                >
                  Homologar Sorteio do Grupo
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Grade completa de noites (no modo completo) */}
      {!compact && total > 0 && (
        <div
          className={`grid grid-cols-1 gap-3 ${
            nights === 1 ? 'md:grid-cols-1' : nights === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
          }`}
        >
          {Array.from({ length: nights }).map((_, nIdx) => {
            const slice = order.slice(nIdx * perNight, (nIdx + 1) * perNight);
            return (
              <div
                key={nIdx}
                className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3 space-y-1.5"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                  Noite {nIdx + 1} ({slice.length} escolas)
                </div>
                {slice.map((sId, idxInNight) => {
                  const globalIdx = nIdx * perNight + idxInNight;
                  const sc = state.schools[sId];
                  if (!sc) return null;
                  const imp = evaluateParadeSlotProfile(globalIdx, total, nights, sc, state.professionals);
                  const isMe = sId === playerSchoolId;
                  const isLocked = fixedSet.has(sId);
                  return (
                    <div
                      key={sId}
                      className={`flex items-center justify-between gap-2 rounded px-2 py-1.5 text-xs ${
                        isMe ? 'bg-[#D4AF37]/15 text-[#F2D675]' : 'text-[#C6CBD6]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-5 font-mono text-[11px] text-[#7B849B]">
                          {globalIdx + 1}.
                        </span>
                        <SchoolCrest school={sc} size={18} />
                        <span className="truncate font-medium">{sc.shortName}</span>
                        {isLocked && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-1 py-0.2 text-[9px] text-[#F2D675]">
                            <Lock className="h-2.5 w-2.5" />
                            {openerBadgeBySchoolId.get(sId) ?? 'Fixa'}
                          </span>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${verdictStyle(
                          imp.verdict
                        )}`}
                      >
                        {imp.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Histórico de trocas estratégicas realizadas no sorteio de Abril */}
      {drawEvent && drawEvent.swaps.length > 0 && (
        <div className="space-y-1.5 border-t border-[#252B3B] pt-3">
          <div className="text-[11px] font-semibold text-[#98A0B3]">
            Trocas Estratégicas Registradas no Sorteio de Abril ({drawEvent.swaps.length})
          </div>
          {drawEvent.swaps.map((sw) => (
            <div
              key={sw.id}
              className="rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[11px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-1 font-medium text-[#F7F5F0]">
                <span>
                  {sw.schoolAName} ({sw.oldSlotA}º → {sw.newSlotA}º) ⇄ {sw.schoolBName} ({sw.oldSlotB}º → {sw.newSlotB}º)
                </span>
                <span className="rounded bg-[#151924] px-1.5 py-0.5 text-[10px] text-[#D4AF37]">
                  {sw.initiatedBy === 'player' ? 'Negociação do Jogador' : 'Estratégia IA'}
                </span>
              </div>
              <div className="mt-0.5 text-[#98A0B3]">{sw.reason}</div>
            </div>
          ))}
        </div>
      )}

      {!canActHere && isSwapWindowOpen && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[11px] text-[#7B849B]">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          Somente escolas do {division.shortName} podem negociar trocas neste sorteio.
        </div>
      )}
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  EyeOff,
  Handshake,
  LogOut,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Vote,
  XCircle,
} from 'lucide-react';
import { GameState, LeagueId, Patron, School } from '../types/carnaval';
import {
  getSchoolInfluence,
  getSchoolPresidentName,
  getSchoolsInLeague,
} from '../engine/council';
import {
  HOLDING_HISTORY_RETENTION_YEARS,
  HOLDING_MIN_BUDGET_FOR_ENTRY,
  HOLDING_MIN_SEASONS_IN_DIVISION,
  PlayerHoldingAction,
  computeHoldingEntryFee,
  computeHoldingPowerScore,
  ensureEliteHoldingsState,
  estimateHoldingAdmissionChance,
  getHoldingDivisionTenureEligibility,
  getStrengthenPactCostBreakdown,
  pruneHoldingAdmissionHistory,
  pruneHoldingHistory,
} from '../engine/holding';
import { getLeaguePresidentRelation } from '../engine/governance';
import { formatCurrency } from '../engine/scoring';
import { SchoolCrest } from './SchoolCrest';

interface EliteHoldingPanelProps {
  state: GameState;
  leagueId: LeagueId;
  managedSchoolId: string;
  onHoldingAction?: (leagueId: LeagueId, action: PlayerHoldingAction, targetId?: string) => void;
}

const STATUS_META = {
  core: { label: 'Núcleo Duro', color: 'text-[#F2D675]' },
  member: { label: 'Membro', color: 'text-emerald-400' },
  probation: { label: 'Sob Risco', color: 'text-amber-400' },
} as const;

const EVENT_TYPE_META: Record<string, { label: string; color: string }> = {
  founded: { label: 'Pacto', color: 'text-[#D4AF37]' },
  admitted: { label: 'Entrada (30%)', color: 'text-emerald-400' },
  admission_rejected: { label: 'Barrada na Votação', color: 'text-rose-400' },
  fee_declined: { label: 'Recusou Taxa 30%', color: 'text-amber-400' },
  expelled: { label: 'Saída / Expulsão', color: 'text-rose-400' },
  left: { label: 'Desligamento', color: 'text-[#98A0B3]' },
  patron_joined: { label: 'Patrono +', color: 'text-[#F2D675]' },
  patron_left: { label: 'Patrono −', color: 'text-[#98A0B3]' },
  rescue_approved: { label: 'Blindagem', color: 'text-emerald-400' },
  rescue_failed: { label: 'Queda', color: 'text-rose-400' },
  pact_strengthened: { label: 'Alinhamento', color: 'text-sky-400' },
};

const ADMISSION_STATUS_META: Record<string, { label: string; color: string }> = {
  admitted: { label: 'Admitida · 30% pago', color: 'text-emerald-400' },
  rejected: { label: 'Rejeitada na votação', color: 'text-rose-400' },
  declined_fee: { label: 'Desistiu da taxa de 30%', color: 'text-amber-400' },
  awaiting_payment: { label: 'Aprovada · Aguardando 30%', color: 'text-[#F2D675]' },
  pending_player_vote: { label: 'Aguardando seu voto', color: 'text-sky-400' },
};

export function EliteHoldingPanel({
  state: rawState,
  leagueId,
  managedSchoolId,
  onHoldingAction,
}: EliteHoldingPanelProps) {
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [showAdmissionPreview, setShowAdmissionPreview] = useState(false);

  const state = useMemo(() => ensureEliteHoldingsState(rawState), [rawState]);
  const league = state.leagues[leagueId];
  const council = state.councils?.[leagueId];
  const holding = council?.eliteHolding;
  const managedSchool = state.schools[managedSchoolId];
  const managedDiv = managedSchool ? state.divisions[managedSchool.divisionId] : undefined;

  const isPlayerInThisLeague = Boolean(managedDiv && managedDiv.leagueId === leagueId);
  const isCarnavalesco =
    (state.playerRole === 'carnavalesco' || Boolean(state.presidency?.councilOppositionMode)) &&
    !state.directorMode;
  const canAct = Boolean(onHoldingAction && isPlayerInThisLeague && !isCarnavalesco);

  const commandingPatrons = useMemo(() => {
    if (!holding) return [];
    return holding.commandingPatronIds
      .map((pid) => state.patrons?.[pid])
      .filter((p): p is Patron => Boolean(p && p.fortune > 0));
  }, [holding, state.patrons]);

  const memberEntries = useMemo(() => {
    if (!holding) return [];
    return holding.members
      .map((rec) => {
        const school = state.schools[rec.schoolId];
        if (!school) return null;
        const sponsor = rec.patronSponsorId ? state.patrons?.[rec.patronSponsorId] : null;
        const presRel = getLeaguePresidentRelation(state, leagueId, school.id);
        return { rec, school, sponsor, presRel };
      })
      .filter(
        (x): x is {
          rec: (typeof holding.members)[number];
          school: School;
          sponsor: Patron | null | undefined;
          presRel: number;
        } => Boolean(x)
      );
  }, [holding, state, leagueId]);

  const topChallengers = useMemo(() => {
    if (!holding) return [];
    const memberSet = new Set(holding.members.map((m) => m.schoolId));
    return getSchoolsInLeague(state, leagueId)
      .filter((s) => !memberSet.has(s.id))
      .map((s) => ({
        school: s,
        score: computeHoldingPowerScore(state, s, leagueId, holding.commandingPatronIds),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  }, [holding, state, leagueId]);

  const admissionEstimate = useMemo(() => {
    if (!holding || !managedSchool || !isPlayerInThisLeague) return null;
    if (holding.members.some((m) => m.schoolId === managedSchool.id)) return null;
    return estimateHoldingAdmissionChance(state, leagueId, managedSchool.id);
  }, [holding, managedSchool, isPlayerInThisLeague, state, leagueId]);

  if (!league || !council || !holding) {
    return (
      <section className="rounded-xl border border-[#222836] bg-[#10131B] p-6 text-sm text-[#98A0B3]">
        Esta liga ainda não possui número mínimo de agremiações para formar uma holding secreta de elite.
      </section>
    );
  }

  const playerMemberRec = managedSchool
    ? holding.members.find((m) => m.schoolId === managedSchool.id)
    : undefined;
  const playerIsMember = Boolean(playerMemberRec);
  const playerPowerScore =
    managedSchool && isPlayerInThisLeague
      ? computeHoldingPowerScore(state, managedSchool, leagueId, holding.commandingPatronIds)
      : null;
  const playerTenure = managedSchool ? getHoldingDivisionTenureEligibility(managedSchool) : null;

  const pendingInvite =
    holding.pendingPlayerInvite &&
    holding.pendingPlayerInvite.status === 'pending' &&
    managedSchool &&
    holding.pendingPlayerInvite.schoolId === managedSchool.id &&
    !isCarnavalesco
      ? holding.pendingPlayerInvite
      : null;

  const pendingApps = holding.pendingApplications ?? [];
  const playerAwaitingPaymentApp = managedSchool
    ? pendingApps.find(
        (a) => a.status === 'awaiting_payment' && a.applicantSchoolId === managedSchool.id
      ) ?? null
    : null;
  const pendingPlayerVotes =
    playerIsMember || state.directorMode
      ? pendingApps.filter((a) => a.status === 'pending_player_vote')
      : [];

  const admissionHistory = pruneHoldingAdmissionHistory(holding.admissionHistory, state.year);
  const recentHistory = pruneHoldingHistory(holding.history, state.year);
  const exactEntryFee30 = managedSchool ? computeHoldingEntryFee(managedSchool) : 0;

  const pactBreakdown = getStrengthenPactCostBreakdown(state, managedDiv?.baseBudget ?? 1_000_000);
  const pactCost = pactBreakdown.cost;

  const periodKey = state.year * 100 + Math.max(1, Math.round(state.week || 1));
  const alreadyActedThisMonth =
    Boolean(managedSchool) &&
    !state.directorMode &&
    (state.holdingActed?.[`${managedSchool.id}:${leagueId}`] ?? 0) === periodKey;

  return (
    <div className="space-y-5">
      {/* Cabeçalho e KPIs da Holding Secreta */}
      <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37]/12 text-[#F2D675]">
              <EyeOff className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-[#D4AF37]">
                Holding Secreta &amp; Conselheiros Oficiais · {league.acronym}
              </div>
              <h2 className="mt-0.5 text-lg font-semibold text-[#F7F5F0]">
                {holding.codename}
              </h2>
              <p className="mt-1 max-w-2xl text-xs text-[#98A0B3] leading-relaxed">
                Os presidentes desta cúpula de até{' '}
                <strong className="text-[#F2D675]">{holding.maxMembers} cadeiras</strong> são os{' '}
                <strong className="text-[#F1EFEA]">Conselheiros oficiais da {league.acronym}</strong>.
                As integrantes são <strong className="text-emerald-400">incaíveis</strong>, recebem
                as melhores notas na apuração e decidem pedidos de virada de mesa de escolas fora da
                cúpula. Quem pedir entrada passa por{' '}
                <strong className="text-[#F1EFEA]">votação diplomática</strong> e paga{' '}
                <strong className="text-[#F2D675]">30% do saldo financeiro</strong>.
              </p>
            </div>
          </div>

          {/* Ações do Jogador nos Bastidores */}
          {canAct && managedSchool && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {playerIsMember ? (
                <div className="flex flex-col items-end gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={alreadyActedThisMonth || managedSchool.budget < pactCost}
                      onClick={() => onHoldingAction?.(leagueId, 'strengthen_pact')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Reforçar Pacto ({formatCurrency(pactCost)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onHoldingAction?.(leagueId, 'leave_holding')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#222836] bg-[#161B26] px-3 py-2 text-xs font-medium text-[#98A0B3] transition-colors hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Deixar Núcleo
                    </button>
                  </div>
                  <div className="text-[10px] text-[#98A0B3] text-right">
                    Reajuste +15% a cada 3 anos ({pactBreakdown.triennialCycles > 0 ? `+${pactBreakdown.triennialPctIncrease}%` : 'base'}, próx. {pactBreakdown.nextAdjustmentYear}) + inflação ({pactBreakdown.inflationPct >= 0 ? '+' : ''}{pactBreakdown.inflationPct}%)
                  </div>
                </div>
              ) : !pendingInvite && !playerAwaitingPaymentApp ? (
                <div className="flex flex-col items-end gap-1">
                  <button
                    type="button"
                    onClick={() => setShowAdmissionPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
                  >
                    <Vote className="h-3.5 w-3.5" />
                    {showAdmissionPreview
                      ? 'Ocultar Pedido de Entrada'
                      : playerTenure && !playerTenure.eligible
                        ? `Carência (${playerTenure.seasonsInDivision}/${HOLDING_MIN_SEASONS_IN_DIVISION} Carnavais)`
                        : 'Solicitar Entrada (30% Caixa)'}
                  </button>
                  {playerTenure && !playerTenure.eligible && (
                    <div className="text-[10px] text-amber-300 text-right">
                      Acesso recente: firme-se por {HOLDING_MIN_SEASONS_IN_DIVISION} Carnavais no grupo ({playerTenure.seasonsInDivision}/{HOLDING_MIN_SEASONS_IN_DIVISION})
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Faixa horizontal de indicadores sem cards aninhados */}
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-4 sm:grid-cols-4">
          <div>
            <div className="text-[11px] text-[#7B849B]">Coesão do Bloco</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F7F5F0]">
              {holding.cohesion}
              <span className="text-xs font-normal text-[#7B849B]">/100</span>
            </div>
            <div className="text-[11px] text-[#98A0B3]">
              {holding.members.length}/{holding.maxMembers} cadeiras ocupadas
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#7B849B]">Presidente da Liga</div>
            <div
              className={`mt-0.5 text-sm font-semibold ${
                holding.presidentAligned ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {holding.presidentAligned ? 'Fechado com a Cúpula' : 'Alinhamento Tenso'}
            </div>
            <div className="truncate text-[11px] text-[#98A0B3]">
              {council.president?.name ?? 'Presidência'} ·{' '}
              <span className="font-mono tabular-nums">{holding.presidentAlignmentScore}/100</span>
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#7B849B]">Blindagem &amp; Reforço de Pacto</div>
            <div className="mt-0.5 text-sm font-semibold text-emerald-400">
              Incaíveis · Pacto {formatCurrency(pactCost)}
            </div>
            <div className="text-[11px] text-[#98A0B3]">
              +15% a cada 3 anos (próx. {pactBreakdown.nextAdjustmentYear}) · Inflação {pactBreakdown.inflationPct >= 0 ? '+' : ''}{pactBreakdown.inflationPct}%
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[#7B849B]">Sua Situação</div>
            <div
              className={`mt-0.5 text-sm font-semibold ${
                playerIsMember
                  ? STATUS_META[playerMemberRec!.status].color
                  : playerAwaitingPaymentApp || pendingInvite
                    ? 'text-[#F2D675]'
                    : 'text-[#C6CBD6]'
              }`}
            >
              {!isPlayerInThisLeague
                ? 'Outra liga'
                : playerIsMember
                  ? `${STATUS_META[playerMemberRec!.status].label} · ${playerMemberRec!.standing}/100`
                  : playerAwaitingPaymentApp
                    ? 'Aprovada · Pagar 30%'
                    : pendingInvite
                      ? 'Convite Reservado'
                      : 'Apenas filiada à liga'}
            </div>
            <div className="text-[11px] text-[#98A0B3]">
              {isPlayerInThisLeague && playerPowerScore !== null
                ? `Força de elite: ${playerPowerScore}/100`
                : 'Apenas acompanhamento'}
            </div>
          </div>
        </div>
      </section>

      {/* PAINEL DE PRÉVIA E SOLICITAÇÃO DE ENTRADA DO JOGADOR (Votação Diplomática + 30% do Caixa) */}
      {showAdmissionPreview &&
        canAct &&
        managedSchool &&
        !playerIsMember &&
        !playerAwaitingPaymentApp &&
        admissionEstimate && (
          <section className="rounded-xl border border-[#D4AF37]/45 bg-[#10131B] p-5 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="text-xs font-semibold text-[#F2D675]">
                  Pedido Secreto de Ingresso · Votação das Escolas da {holding.codename}
                </div>
                <h3 className="mt-0.5 text-sm font-semibold text-[#F7F5F0]">
                  Termômetro Diplomático de {managedSchool.shortName} junto ao Núcleo
                </h3>
                <p className="mt-1 text-xs text-[#98A0B3]">
                  Cada escola membro vota conforme sua <strong className="text-[#F1EFEA]">diplomacia bilateral</strong>{' '}
                  com você. Se a maioria aprovar, será obrigatório transferir{' '}
                  <strong className="font-mono text-[#F2D675]">
                    {formatCurrency(admissionEstimate.requiredEntryFee)}
                  </strong>{' '}
                  (30% do saldo atual de {formatCurrency(managedSchool.budget)}) para ingressar.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={
                    alreadyActedThisMonth ||
                    !admissionEstimate.canPayEntryFee ||
                    !admissionEstimate.tenureEligible
                  }
                  onClick={() => {
                    onHoldingAction?.(leagueId, 'request_admission');
                    setShowAdmissionPreview(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  <Vote className="h-3.5 w-3.5" />
                  {!admissionEstimate.tenureEligible
                    ? `Carência (${admissionEstimate.seasonsInDivision}/${admissionEstimate.minRequiredSeasons} Carnavais)`
                    : alreadyActedThisMonth
                      ? 'Já solicitado este mês'
                      : 'Submeter à Votação da Holding'}
                </button>
              </div>
            </div>

            {!admissionEstimate.tenureEligible && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs text-amber-200 leading-relaxed">
                <strong>Carência de Acesso na Divisão:</strong>{' '}
                {admissionEstimate.tenureReason ??
                  `Escolas recém-promovidas precisam se firmar por ${HOLDING_MIN_SEASONS_IN_DIVISION} Carnavais na divisão antes de pleitear entrada na Holding.`}
              </div>
            )}

            {!admissionEstimate.canPayEntryFee && (
              <div className="text-xs text-rose-400">
                Caixa insuficiente: é preciso ter saldo mínimo de{' '}
                <span className="font-mono font-semibold">
                  {formatCurrency(HOLDING_MIN_BUDGET_FOR_ENTRY)}
                </span>{' '}
                para poder arcar com a taxa de 30% da conta financeira.
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 border-y border-white/[0.06] py-3 sm:grid-cols-4 text-xs">
              <div>
                <div className="text-[11px] text-[#7B849B]">Diplomacia Média</div>
                <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F2D675]">
                  {admissionEstimate.avgDiplomacy}/100
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7B849B]">Termômetro de Votos</div>
                <div className="mt-0.5 font-mono text-xs tabular-nums">
                  <span className="text-emerald-400">{admissionEstimate.likelyFor} sim</span> ·{' '}
                  <span className="text-[#98A0B3]">{admissionEstimate.undecided} dúv.</span> ·{' '}
                  <span className="text-rose-400">{admissionEstimate.likelyAgainst} não</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7B849B]">Chance Estimada</div>
                <div
                  className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                    admissionEstimate.estimatedApprovalPct >= 60
                      ? 'text-emerald-400'
                      : admissionEstimate.estimatedApprovalPct >= 40
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }`}
                >
                  {admissionEstimate.estimatedApprovalPct}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7B849B]">Taxa de Ingresso (30%)</div>
                <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F7F5F0]">
                  {formatCurrency(admissionEstimate.requiredEntryFee)}
                </div>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {admissionEstimate.memberPreviews.map((m) => (
                <div
                  key={m.schoolId}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#F1EFEA]">{m.schoolName}</span>{' '}
                    <span className="text-[#7B849B]">· Pres. {m.presidentName}</span>
                    {m.isRival && <span className="ml-1.5 text-rose-400">· Rival</span>}
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] tabular-nums">
                    <span className="text-[#98A0B3]">Dipl. {m.diplomacy}/100</span>
                    <span
                      className={
                        m.stance === 'support'
                          ? 'font-semibold text-emerald-400'
                          : m.stance === 'oppose'
                            ? 'font-semibold text-rose-400'
                            : 'text-amber-300'
                      }
                    >
                      {m.stance === 'support'
                        ? 'Tendência Sim'
                        : m.stance === 'oppose'
                          ? 'Tendência Não'
                          : 'Indecisa'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      {/* BANNER: JOGADOR APROVADO NA VOTAÇÃO -> CONFIRMAR PAGAMENTO DOS 30% DA CONTA FINANCEIRA */}
      {playerAwaitingPaymentApp && canAct && managedSchool && (
        <section className="rounded-xl border border-emerald-500/45 bg-emerald-500/[0.07] p-5 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <Coins className="mt-0.5 h-5 w-5 shrink-0 text-[#F2D675]" />
              <div>
                <div className="text-xs font-semibold text-emerald-300">
                  Votação Aprovada ({playerAwaitingPaymentApp.votesFor}×
                  {playerAwaitingPaymentApp.votesAgainst} · Diplomacia média{' '}
                  {playerAwaitingPaymentApp.avgDiplomacy}/100)
                </div>
                <h3 className="mt-0.5 text-sm font-semibold text-[#F7F5F0]">
                  {managedSchool.shortName} foi aceita na {holding.codename} — Pague os 30% da conta
                </h3>
                <p className="mt-1 text-xs text-[#D8DDE8] leading-relaxed">
                  Para formalizar o ingresso no grupinho das protegidas, transfira exatos{' '}
                  <strong className="font-mono text-[#F2D675]">
                    {formatCurrency(exactEntryFee30)}
                  </strong>{' '}
                  (30% do saldo atual de {formatCurrency(managedSchool.budget)}).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={managedSchool.budget < HOLDING_MIN_BUDGET_FOR_ENTRY}
                onClick={() => onHoldingAction?.(leagueId, 'confirm_entry_payment')}
                className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                Pagar 30% ({formatCurrency(exactEntryFee30)}) e Entrar
              </button>
              <button
                type="button"
                onClick={() => onHoldingAction?.(leagueId, 'decline_entry_payment')}
                className="rounded-lg border border-[#222836] bg-[#10131B] px-3.5 py-2 text-xs font-medium text-[#C6CBD6] hover:text-[#F7F5F0] whitespace-nowrap cursor-pointer"
              >
                Desistir da Vaga
              </button>
            </div>
          </div>

          {playerAwaitingPaymentApp.ballots.length > 0 && (
            <div className="divide-y divide-white/[0.06] border-t border-white/[0.08] pt-2 text-xs">
              {playerAwaitingPaymentApp.ballots.map((b) => (
                <div key={b.schoolId} className="flex items-start justify-between gap-3 py-1.5">
                  <div className="min-w-0">
                    <span className="font-medium text-[#F1EFEA]">{b.schoolName}</span>{' '}
                    <span className="font-mono text-[11px] text-[#7B849B]">
                      · Dipl. {b.diplomacy}/100
                    </span>
                    <div className="text-[11px] text-[#98A0B3]">{b.reason}</div>
                  </div>
                  <span
                    className={`shrink-0 font-semibold ${
                      b.vote === 'for'
                        ? 'text-emerald-400'
                        : b.vote === 'against'
                          ? 'text-rose-400'
                          : 'text-[#98A0B3]'
                    }`}
                  >
                    {b.vote === 'for' ? 'A favor' : b.vote === 'against' ? 'Contra' : 'Abst.'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* BANNER: PEDIDOS DE ESCOLAS AGUARDANDO VOTO DO JOGADOR (quando jogador integra a Holding) */}
      {pendingPlayerVotes.length > 0 && canAct && (
        <section className="rounded-xl border border-sky-500/40 bg-sky-500/[0.06] p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
            <Vote className="h-4 w-4 shrink-0" />
            Pedidos de Entrada de Escolas na {holding.codename} ({pendingPlayerVotes.length})
          </div>
          <div className="divide-y divide-white/[0.08]">
            {pendingPlayerVotes.map((app) => {
              const applicant = state.schools[app.applicantSchoolId];
              const fee30 = applicant ? computeHoldingEntryFee(applicant) : app.requiredEntryFee;
              return (
                <div key={app.id} className="py-3.5 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      {applicant && <SchoolCrest school={applicant} size={32} />}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F7F5F0]">
                          {app.applicantSchoolName} solicita ingresso na Holding
                        </div>
                        <div className="mt-0.5 text-xs text-[#98A0B3]">
                          Diplomacia média com o núcleo:{' '}
                          <span className="font-mono font-semibold text-[#F2D675]">
                            {app.avgDiplomacy}/100
                          </span>{' '}
                          · Parcial atual:{' '}
                          <span className="font-mono text-[#F1EFEA]">
                            {app.votesFor}×{app.votesAgainst}
                          </span>{' '}
                          · Taxa se aprovada (30%):{' '}
                          <span className="font-mono text-[#F2D675]">{formatCurrency(fee30)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onHoldingAction?.(leagueId, 'vote_applicant_for', app.id)}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#090B10] hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
                      >
                        Aprovar Entrada
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onHoldingAction?.(leagueId, 'vote_applicant_against', app.id)
                        }
                        className="rounded-lg border border-rose-500/45 bg-rose-500/12 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap cursor-pointer"
                      >
                        Vetar Entrada
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onHoldingAction?.(leagueId, 'vote_applicant_abstain', app.id)
                        }
                        className="rounded-lg border border-[#222836] bg-[#10131B] px-3 py-1.5 text-xs text-[#98A0B3] hover:text-[#F1EFEA] whitespace-nowrap cursor-pointer"
                      >
                        Abster
                      </button>
                    </div>
                  </div>
                  {app.ballots.length > 0 && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#98A0B3]">
                      {app.ballots.map((b) => (
                        <span key={b.schoolId}>
                          {b.schoolName} (dipl. {b.diplomacy}):{' '}
                          <strong
                            className={
                              b.vote === 'for'
                                ? 'text-emerald-400'
                                : b.vote === 'against'
                                  ? 'text-rose-400'
                                  : 'text-[#98A0B3]'
                            }
                          >
                            {b.vote === 'for' ? 'Sim' : b.vote === 'against' ? 'Não' : 'Abst.'}
                          </strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Banner de Convite Secreto Pendente para o Jogador */}
      {pendingInvite && canAct && managedSchool && (
        <section className="flex flex-col gap-4 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/[0.07] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <Crown className="mt-0.5 h-5 w-5 shrink-0 text-[#F2D675]" />
            <div>
              <div className="text-xs font-semibold text-[#F2D675]">
                Convite Reservado dos Bastidores · {pendingInvite.sponsorPatronName}
              </div>
              <h3 className="mt-0.5 text-sm font-semibold text-[#F7F5F0]">
                {managedSchool.shortName} foi convidada a integrar a {holding.codename}
              </h3>
              <p className="mt-1 text-xs text-[#D8DDE8] leading-relaxed">
                {pendingInvite.rationale} Aporte obrigatório de ingresso (30% do saldo atual):{' '}
                <span className="font-mono font-semibold text-[#F2D675]">
                  {formatCurrency(exactEntryFee30)}
                </span>
                .
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={managedSchool.budget < HOLDING_MIN_BUDGET_FOR_ENTRY}
              onClick={() => onHoldingAction?.(leagueId, 'accept_invite')}
              className="rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              Pagar 30% e Entrar
            </button>
            <button
              type="button"
              onClick={() => onHoldingAction?.(leagueId, 'decline_invite')}
              className="rounded-lg border border-[#222836] bg-[#10131B] px-3.5 py-2 text-xs font-medium text-[#C6CBD6] hover:text-[#F7F5F0] whitespace-nowrap cursor-pointer"
            >
              Recusar
            </button>
          </div>
        </section>
      )}

      {/* Grid Principal: Membros do Núcleo (Esq) + Patronos & Votações/Movimentações (Dir) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Coluna Esquerda (7 cols): Escolas do Núcleo + Votações de Ingresso + Desafiantes */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#F7F5F0]">
                  Conselheiros da Liga · Integrantes da Holding
                </h3>
                <p className="mt-0.5 text-xs text-[#98A0B3]">
                  Conselheiros oficiais da {league.acronym}: escolas incaíveis com blindagem na
                  apuração, poder decisivo em viradas de mesa e voto secreto sobre novas postulantes.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#D4AF37]">
                {memberEntries.length}/{holding.maxMembers}
              </span>
            </div>

            <div className="mt-4 divide-y divide-white/[0.06]">
              {memberEntries.map(({ rec, school, sponsor, presRel }) => {
                const isMe = school.id === managedSchoolId && !state.directorMode;
                const statusMeta = STATUS_META[rec.status];
                return (
                  <div
                    key={school.id}
                    className={`flex items-start justify-between gap-3 py-3 first:pt-1 ${
                      isMe ? 'bg-sky-500/[0.05] -mx-2 px-2 rounded-lg' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <SchoolCrest school={school} size={32} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="truncate text-sm font-semibold text-[#F7F5F0]">
                            {school.shortName}
                          </span>
                          <span className={`text-[11px] font-semibold ${statusMeta.color}`}>
                            · {statusMeta.label}
                          </span>
                          <span className="text-[11px] text-emerald-400/90">
                            · Conselheiro · Incaível
                          </span>
                          {isMe && <span className="text-[11px] text-sky-400">· Você</span>}
                        </div>
                        <div className="mt-0.5 text-xs text-[#98A0B3]">
                          Pres. {getSchoolPresidentName(school)} · Desde {rec.joinedYear}
                          {sponsor ? ` · Padrinho: ${sponsor.nickname || sponsor.name}` : ''}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#7B849B]">
                          {rec.lastEvaluationNote}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#F2D675]">
                        {rec.standing}
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-[#7B849B]">
                        P {school.prestige} · I {getSchoolInfluence(school)} · L {presRel}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desafiantes apenas filiadas à liga */}
            {topChallengers.length > 0 && (
              <div className="mt-5 border-t border-white/[0.06] pt-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C6CBD6]">
                  <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Escolas Apenas Filiadas à Liga (Podem Solicitar Entrada)
                </div>
                <div className="mt-2.5 divide-y divide-white/[0.05]">
                  {topChallengers.map(({ school, score }) => {
                    const isMe = school.id === managedSchoolId && !state.directorMode;
                    const chalTenure = getHoldingDivisionTenureEligibility(school);
                    return (
                      <div
                        key={school.id}
                        className="flex items-center justify-between gap-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <SchoolCrest school={school} size={22} />
                          <span className="truncate font-medium text-[#F1EFEA]">
                            {school.shortName}
                            {isMe && <span className="ml-1.5 text-sky-400">· Você</span>}
                          </span>
                          <span className="hidden truncate text-[11px] text-[#7B849B] sm:inline">
                            · Pres. {getSchoolPresidentName(school)}
                          </span>
                          {!chalTenure.eligible && (
                            <span className="shrink-0 font-mono text-[10px] text-amber-300">
                              · {chalTenure.seasonsInDivision}/{HOLDING_MIN_SEASONS_IN_DIVISION} carnavais
                            </span>
                          )}
                        </div>
                        <div className="shrink-0 font-mono tabular-nums text-[#98A0B3]">
                          Força <span className="font-semibold text-[#F1EFEA]">{score}</span>/100 ·
                          30%:{' '}
                          <span className="text-[#D4AF37]">
                            {formatCurrency(computeHoldingEntryFee(school))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Histórico de Votações Secretas de Ingresso (Jogador e Coirmãs) */}
          <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Handshake className="h-4 w-4 text-[#D4AF37]" />
                <h3 className="text-sm font-semibold text-[#F7F5F0]">
                  Votações de Ingresso na Holding
                </h3>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#7B849B]">
                Últimos {HOLDING_HISTORY_RETENTION_YEARS} anos · {admissionHistory.length}
              </span>
            </div>

            {admissionHistory.length === 0 ? (
              <p className="mt-3 text-xs text-[#98A0B3]">
                Nenhum pedido formal de ingresso votado nos últimos {HOLDING_HISTORY_RETENTION_YEARS} anos.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-white/[0.06]">
                {admissionHistory.map((vote) => {
                  const statusMeta = ADMISSION_STATUS_META[vote.status] ?? {
                    label: vote.status,
                    color: 'text-[#98A0B3]',
                  };
                  const expanded = expandedAppId === vote.id;
                  return (
                    <div key={vote.id} className="py-2.5 first:pt-1">
                      <button
                        type="button"
                        onClick={() => setExpandedAppId(expanded ? null : vote.id)}
                        className="flex w-full items-start justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            {vote.status === 'admitted' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                            )}
                            <span className="font-semibold text-[#F7F5F0]">
                              {vote.applicantSchoolName}
                            </span>
                            <span className={`font-medium ${statusMeta.color}`}>
                              · {statusMeta.label}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#98A0B3] leading-relaxed">
                            {vote.summary}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] tabular-nums text-[#C6CBD6]">
                          <span>
                            {vote.votesFor}×{vote.votesAgainst}
                          </span>
                          <span className="text-[#7B849B]">· {vote.year}</span>
                          {vote.ballots.length > 0 &&
                            (expanded ? (
                              <ChevronUp className="h-3.5 w-3.5 text-[#7B849B]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[#7B849B]" />
                            ))}
                        </div>
                      </button>

                      {expanded && vote.ballots.length > 0 && (
                        <div className="mt-2.5 border-t border-white/[0.06] pt-2 divide-y divide-white/[0.04] text-[11px]">
                          {vote.ballots.map((b) => (
                            <div
                              key={b.schoolId}
                              className="flex items-start justify-between gap-2 py-1.5"
                            >
                              <div className="min-w-0">
                                <span className="font-medium text-[#F1EFEA]">{b.schoolName}</span>{' '}
                                <span className="font-mono text-[#7B849B]">
                                  (Dipl. {b.diplomacy}/100)
                                </span>
                                <div className="text-[#98A0B3]">{b.reason}</div>
                              </div>
                              <span
                                className={`shrink-0 font-semibold ${
                                  b.vote === 'for'
                                    ? 'text-emerald-400'
                                    : b.vote === 'against'
                                      ? 'text-rose-400'
                                      : 'text-[#98A0B3]'
                                }`}
                              >
                                {b.vote === 'for' ? 'Sim' : b.vote === 'against' ? 'Não' : 'Abst.'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Coluna Direita (5 cols): Patronos Comandantes + Histórico de Entradas/Saídas */}
        <div className="space-y-5 lg:col-span-5">
          {/* Cúpula dos Patronos Aliados */}
          <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#D4AF37]" />
              <h3 className="text-sm font-semibold text-[#F7F5F0]">
                Patronos Aliados no Comando
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#98A0B3]">
              Articulam entradas, expulsões e pressionam presidentes indecisos nas plenárias.
            </p>

            <div className="mt-3.5 divide-y divide-white/[0.06]">
              {commandingPatrons.map((p) => {
                const activeSchool = p.activeSchoolId ? state.schools[p.activeSchoolId] : null;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-1"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#F7F5F0]">
                        {p.name}{' '}
                        <span className="font-normal text-[#D4AF37]">· {p.nickname}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[#7B849B]">
                        {activeSchool
                          ? `Patrono na ${activeSchool.shortName}`
                          : 'Atuação livre nos bastidores'}{' '}
                        · Fortuna {formatCurrency(p.fortune)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-xs font-semibold tabular-nums text-[#F2D675]">
                        Poder {p.influencePower}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {council.president && (
              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs">
                <div className="flex items-center gap-2 text-[#C6CBD6] min-w-0">
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">
                    Pres. da {league.acronym}:{' '}
                    <strong className="text-[#F7F5F0]">{council.president.name}</strong>
                  </span>
                </div>
                <span
                  className={`shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
                    holding.presidentAligned ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {holding.presidentAlignmentScore}/100
                </span>
              </div>
            )}
          </section>

          {/* Movimentações Recentes (Entradas, Saídas, Patronos, Blindagens) */}
          <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D4AF37]" />
                <h3 className="text-sm font-semibold text-[#F7F5F0]">
                  Movimentações da Holding
                </h3>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#7B849B]">
                Últimos {HOLDING_HISTORY_RETENTION_YEARS} anos · {recentHistory.length}
              </span>
            </div>

            {recentHistory.length === 0 ? (
              <p className="mt-3 text-xs text-[#98A0B3]">
                Nenhuma movimentação registrada nos últimos {HOLDING_HISTORY_RETENTION_YEARS} anos.
              </p>
            ) : (
              <div className="mt-3 max-h-[340px] divide-y divide-white/[0.06] overflow-y-auto pr-1">
                {recentHistory.map((evt) => {
                  const meta = EVENT_TYPE_META[evt.type] ?? {
                    label: 'Bastidores',
                    color: 'text-[#C6CBD6]',
                  };
                  return (
                    <div key={evt.id} className="py-2.5 first:pt-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`font-semibold ${meta.color}`}>{meta.label}</span>
                        <span className="font-mono tabular-nums text-[#7B849B]">{evt.year}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#C6CBD6] leading-relaxed">
                        {evt.summary}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

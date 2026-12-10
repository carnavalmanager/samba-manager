/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building,
  Crown,
  Gavel,
  Lock,
  ShieldAlert,
  Tv,
  UserCheck,
  Users,
} from 'lucide-react';
import { BroadcastChannelType, DivisionId, GameState, LeagueId } from '../types/carnaval';
import { getAlliedBlocInDivision } from '../engine/council';
import {
  type PresidentDiplomacyAction,
  canPlayerActInDivision,
  canPlayerActInLeague,
  canSchoolNominateLeaguePresident,
  evaluateOutsiderLeagueAlliance,
  getLeaguePresidentRelation,
  getPresidentDiplomacyCost,
} from '../engine/governance';
import {
  BROADCAST_CHANNEL_LABELS,
  computeContractFinancialAudit,
  evaluateBroadcastOfferForLeague,
  getBroadcastOffersForDivision,
} from '../engine/leagueFund';
import { formatCurrency } from '../engine/scoring';

interface LeagueGovernanceExtrasProps {
  state: GameState;
  leagueId: LeagueId;
  divisionId: DivisionId;
  section?: 'all' | 'governance' | 'broadcast';
  onNominateLeaguePresident: (leagueId: LeagueId, candidateName: string) => void;
  onHoldLeaguePresidentElection: (leagueId: LeagueId, playerVoteSchoolId?: string) => void;
  onVoteBroadcastContract: (divisionId: DivisionId, offerId: string, playerVote: 'for' | 'against') => void;
  onFoundBreakawayLeague: (params: {
    name: string;
    acronym: string;
    holdingPresidentName: string;
  }) => void;
  onPresidentDiplomacy?: (leagueId: LeagueId, action: PresidentDiplomacyAction) => void;
}

export function LeagueGovernanceExtras({
  state,
  leagueId,
  divisionId,
  section = 'all',
  onNominateLeaguePresident,
  onHoldLeaguePresidentElection,
  onVoteBroadcastContract,
  onFoundBreakawayLeague,
  onPresidentDiplomacy,
}: LeagueGovernanceExtrasProps) {
  const [candName, setCandName] = useState('');
  const [newLeagueName, setNewLeagueName] = useState('');
  const [newLeagueAcronym, setNewLeagueAcronym] = useState('');
  const [holdingPresName, setHoldingPresName] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | BroadcastChannelType>('all');

  const league = state.leagues[leagueId];
  const council = state.councils?.[leagueId];
  const division = state.divisions[divisionId];
  const fund = state.divisionFunds?.[divisionId];
  const activeContract = state.broadcastContracts?.[divisionId];

  if (!league || !council || !division) return null;

  const playerSchool = state.playerSchoolId ? state.schools[state.playerSchoolId] : null;
  const canActInThisLeague = canPlayerActInLeague(state, leagueId);
  const canActInThisDivision = canPlayerActInDivision(state, divisionId);
  const outsiderAlliance = evaluateOutsiderLeagueAlliance(state, leagueId);
  const nominationEligibility =
    playerSchool && canActInThisLeague
      ? canSchoolNominateLeaguePresident(state, leagueId, playerSchool.id)
      : null;
  const canNominate =
    state.directorMode || Boolean(canActInThisLeague && nominationEligibility?.allowed);
  const electionTermDue = council.president ? state.year >= council.president.termEndYear : true;
  const canHoldElection = canActInThisLeague && (state.directorMode || electionTermDue);

  const pres = council.president;
  const nominatedEntries = Object.entries(council.nominatedCandidateBySchool ?? {});
  const tvOffers = getBroadcastOffersForDivision(division, state);
  const filteredTvOffers =
    channelFilter === 'all'
      ? tvOffers
      : tvOffers.filter((o) => o.channelType === channelFilter);
  const recentTerminations = (state.terminatedBroadcastContracts ?? []).filter(
    (c) => c.divisionId === divisionId && (c.terminatedYear ?? 0) >= state.year - 2
  );

  const bloc =
    playerSchool && playerSchool.divisionId === divisionId && canActInThisDivision
      ? getAlliedBlocInDivision(state, playerSchool.id)
      : null;

  const showGovernance = section === 'all' || section === 'governance';
  const showBroadcast = section === 'all' || section === 'broadcast';

  return (
    <div className="space-y-6">
      {/* 1. Presidência da Liga (Mandato Independente de 5 anos) */}
      {showGovernance && (
      <>
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
              <Crown className="h-4 w-4 text-[#D4AF37]" />
              Presidência da {league.acronym} (Eleições a cada 5 anos)
            </h3>
            <p className="mt-0.5 text-xs text-[#98A0B3]">
              O presidente da liga é independente e não comanda escola. Enquanto não houver Aliança
              diplomática fora da Holding, apenas integrantes da Holding podem indicar candidatos
              individualmente; formada a Aliança, as escolas fora da Holding lançam 1 candidato
              unificado para disputar a presidência contra a Holding.
            </p>
          </div>
          {league.isBreakaway && (
            <span className="self-start rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-semibold text-[#F2D675]">
              Liga Fundada por Holding ({league.foundedYear})
            </span>
          )}
        </div>

        {pres && (
          <div className="space-y-3 rounded-lg border border-[#D4AF37]/25 bg-[#0D1017] p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D4AF37]/15 text-[#F2D675]">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#F7F5F0]">{pres.name}</span>
                    <span className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#F2D675]">
                      <Gavel className="h-2.5 w-2.5" />
                      Palavra Final em Plenária
                    </span>
                  </div>
                  <div className="text-xs text-[#98A0B3]">
                    Indicado por:{' '}
                    <strong className="text-[#F2D675]">{pres.nominatedBySchoolName}</strong>
                    {pres.isHoldingAppointee ? ' · Nomeação inicial da Holding' : ''}
                    {(pres.sanctionCount ?? 0) + (pres.vetoCount ?? 0) > 0 && (
                      <span className="ml-2 text-[11px] text-[#7B849B]">
                        · Sanções: <strong className="text-emerald-400">{pres.sanctionCount ?? 0}</strong> / Vetos:{' '}
                        <strong className="text-red-400">{pres.vetoCount ?? 0}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-xs text-[#98A0B3] md:text-right">
                <div>
                  Mandato:{' '}
                  <strong className="font-mono text-[#F7F5F0]">
                    {pres.termStartYear}–{pres.termEndYear}
                  </strong>
                </div>
                <div className="text-[11px] text-[#7B849B]">
                  Próxima eleição: {pres.termEndYear + 1}
                </div>
              </div>
            </div>

            {/* Relação institucional da escola do jogador com o presidente da liga */}
            {playerSchool &&
              state.divisions[playerSchool.divisionId]?.leagueId === leagueId &&
              (() => {
                const rel = getLeaguePresidentRelation(state, leagueId, playerSchool.id);
                const relTone =
                  rel >= 72
                    ? 'text-emerald-400'
                    : rel >= 46
                      ? 'text-[#F2D675]'
                      : 'text-red-400';
                const barTone =
                  rel >= 72 ? 'bg-emerald-400' : rel >= 46 ? 'bg-[#D4AF37]' : 'bg-red-400';
                const alignCost = getPresidentDiplomacyCost(state, division.baseBudget, 'align');
                const fundCost = getPresidentDiplomacyCost(state, division.baseBudget, 'fund_support');
                return (
                  <div className="border-t border-[#252B3B] pt-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#98A0B3]">
                        Relação da <strong className="text-[#F1EFEA]">{playerSchool.shortName}</strong> com{' '}
                        {pres.name}:
                      </span>
                      <span className={`font-mono font-bold ${relTone}`}>
                        {rel}/100{' '}
                        <span className="font-sans text-[10px] font-normal">
                          ({rel >= 74 ? 'Excelente · Pode bancar pautas' : rel >= 46 ? 'Estável' : 'Risco de VETO!'})
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2130]">
                      <div className={`h-full transition-all ${barTone}`} style={{ width: `${rel}%` }} />
                    </div>
                    {canActInThisLeague && onPresidentDiplomacy && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onPresidentDiplomacy(leagueId, 'visit')}
                          className="rounded-md border border-[#252B3B] bg-[#151924] px-2.5 py-1 text-[11px] font-medium text-[#D8DDE8] hover:border-[#D4AF37]/50 cursor-pointer"
                        >
                          Visita de Cortesia (Grátis)
                        </button>
                        <button
                          type="button"
                          onClick={() => onPresidentDiplomacy(leagueId, 'align')}
                          className="rounded-md border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-medium text-[#F2D675] hover:bg-[#D4AF37]/20 cursor-pointer"
                        >
                          Alinhamento Político ({formatCurrency(alignCost)})
                        </button>
                        <button
                          type="button"
                          onClick={() => onPresidentDiplomacy(leagueId, 'fund_support')}
                          className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          Apoio à Caixinha ({formatCurrency(fundCost)})
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
          </div>
        )}

        {canNominate ? (
          <div className="space-y-2">
            {nominationEligibility && !state.directorMode && (
              <div className="text-[11px] text-emerald-300/90">
                {nominationEligibility.role === 'outsider_alliance'
                  ? `Indicação pela Aliança de Oposição (${outsiderAlliance.alliedSchoolIds.length} escolas fora da Holding): você pode registrar o candidato unificado contra a Holding.`
                  : 'Indicação pela Holding: sua escola pode lançar representante individual à presidência da liga.'}
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={candName}
                onChange={(e) => setCandName(e.target.value)}
                placeholder={
                  nominationEligibility?.role === 'outsider_alliance'
                    ? 'Nome do candidato único da Aliança de Oposição'
                    : 'Nome do representante indicado (não pode ser presidente de escola)'
                }
                className="flex-1 rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!candName.trim()) return;
                  onNominateLeaguePresident(leagueId, candName);
                  setCandName('');
                }}
                className="rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3.5 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/25 cursor-pointer"
              >
                {nominationEligibility?.role === 'outsider_alliance'
                  ? 'Indicar Candidato da Aliança'
                  : 'Indicar Candidato'}
              </button>
            </div>
          </div>
        ) : (
          canActInThisLeague &&
          nominationEligibility && (
            <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[11px] text-[#98A0B3]">
              <Lock className="mr-1.5 inline h-3 w-3 text-[#D4AF37]" />
              {nominationEligibility.reason}
            </div>
          )
        )}

        {nominatedEntries.length > 0 && (
          <div className="text-xs text-[#C6CBD6]">
            <span className="text-[#98A0B3]">Indicados registrados: </span>
            {nominatedEntries.map(([schId, name]) => (
              <span
                key={schId}
                className="mr-2 inline-block rounded border border-[#252B3B] bg-[#151924] px-2 py-0.5 text-[11px]"
              >
                {name} ({state.schools[schId]?.shortName ?? schId})
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {canActInThisLeague ? (
            <button
              type="button"
              disabled={!canHoldElection}
              onClick={() =>
                onHoldLeaguePresidentElection(
                  leagueId,
                  playerSchool && council.nominatedCandidateBySchool?.[playerSchool.id]
                    ? playerSchool.id
                    : undefined
                )
              }
              className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E5C458] disabled:opacity-40 cursor-pointer"
            >
              {canHoldElection
                ? `Convocar Eleição Presidencial da ${league.acronym}`
                : `Eleição prevista para ${pres ? pres.termEndYear + 1 : state.year + 1}`}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-1.5 text-[11px] text-[#7B849B]">
              <Lock className="h-3 w-3" />
              Somente escolas filiadas à {league.acronym} votam ou convocam eleições nesta liga
            </span>
          )}
          {(council.presidentElectionHistory?.length ?? 0) > 0 && (
            <span className="text-[11px] text-[#7B849B]">
              Última eleição: {council.presidentElectionHistory![0].summary}
            </span>
          )}
        </div>
      </div>

      </>
      )}

      {/* 2. Direitos de Transmissão (TV Aberta, Canais Fechados e Streaming) via Caixinha da Liga */}
      {showBroadcast && (
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
              <Tv className="h-4 w-4 text-[#D4AF37]" />
              Direitos de Transmissão — {division.shortName}
            </h3>
            <p className="mt-0.5 text-xs text-[#98A0B3]">
              Emissoras reais de <strong>TV Aberta</strong>, <strong>Canais Fechados</strong> e{' '}
              <strong>Streaming</strong> enviam propostas conforme o grupo. A liga assina de acordo
              com o seu caixa — se a saúde financeira cair, a emissora pode rescindir o contrato.
            </p>
          </div>
          {fund && (
            <div className="text-xs text-[#98A0B3] shrink-0 text-right">
              <div>
                Caixinha:{' '}
                <strong className="font-mono text-[#F2D675]">{formatCurrency(fund.balance)}</strong>
              </div>
              <div className="text-[11px] text-[#7B849B]">
                Saúde:{' '}
                <strong className="font-mono text-[#C6CBD6]">
                  {Math.round((fund.balance / Math.max(1, fund.healthyTarget)) * 100)}% da meta
                </strong>
              </div>
            </div>
          )}
        </div>

        {activeContract && activeContract.endYear >= state.year ? (
          (() => {
            const liveAudit = computeContractFinancialAudit(state, divisionId, activeContract);
            const minReqPct = Math.round(
              (activeContract.minFundRatioRequired ?? 0.5) * 100
            );
            const healthTone =
              liveAudit.status === 'critico'
                ? 'border-red-500/40 bg-red-500/10'
                : liveAudit.status === 'alerta'
                  ? 'border-amber-500/40 bg-amber-500/10'
                  : 'border-emerald-500/30 bg-emerald-500/10';
            const badgeTone =
              liveAudit.status === 'critico'
                ? 'border-red-500/40 bg-red-500/20 text-red-300'
                : liveAudit.status === 'alerta'
                  ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                  : 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300';
            return (
              <div className={`rounded-lg border p-4 text-xs space-y-3 ${healthTone}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-[#F7F5F0]">
                      <Award className="h-4 w-4 text-[#D4AF37]" />
                      <span>
                        Contrato Vigente: {activeContract.networkName} ({activeContract.format})
                      </span>
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${badgeTone}`}>
                        {liveAudit.status === 'critico'
                          ? 'Risco Crítico de Rescisão'
                          : liveAudit.status === 'alerta'
                            ? 'Emissora em Alerta'
                            : 'Auditoria Saudável'}
                      </span>
                    </div>
                    <div className="mt-1 text-[#C6CBD6]">{activeContract.summary}</div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="text-emerald-300 font-bold">
                      +{formatCurrency(activeContract.annualPayoutPerSchool)}/escola
                    </div>
                    <div className="text-[11px] text-[#98A0B3]">
                      Válido até {activeContract.endYear}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-lg border border-white/10 bg-[#0D1017]/80 p-3 sm:grid-cols-3 text-[11px]">
                  <div>
                    <span className="text-[#7B849B]">Caixa Atual / Exigido:</span>{' '}
                    <strong className="font-mono text-[#F7F5F0]">
                      {Math.round(liveAudit.fundRatio * 100)}% / {minReqPct}%
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#7B849B]">Risco de Rescisão (IA):</span>{' '}
                    <strong
                      className={`font-mono ${
                        liveAudit.rescissionRiskPct >= 55
                          ? 'text-red-400'
                          : liveAudit.rescissionRiskPct >= 30
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {liveAudit.rescissionRiskPct}%
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#7B849B]">Notificações Formais:</span>{' '}
                    <strong className="font-mono text-[#F2D675]">
                      {activeContract.warningCount ?? 0}
                    </strong>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-[11px] text-[#C6CBD6]">
                  {liveAudit.status !== 'saudavel' && (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  )}
                  <span>{activeContract.lastAuditNote || liveAudit.auditNote}</span>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="space-y-3">
            {/* Filtro por modalidade: TV Aberta / Canal Fechado / Streaming */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Todas (${tvOffers.length})` },
                  {
                    id: 'tv_aberta',
                    label: `TV Aberta (${tvOffers.filter((o) => o.channelType === 'tv_aberta').length})`,
                  },
                  {
                    id: 'tv_fechada',
                    label: `Canais Fechados (${tvOffers.filter((o) => o.channelType === 'tv_fechada').length})`,
                  },
                  {
                    id: 'streaming',
                    label: `Streaming (${tvOffers.filter((o) => o.channelType === 'streaming').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChannelFilter(tab.id)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    channelFilter === tab.id
                      ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F2D675]'
                      : 'border-[#252B3B] bg-[#0D1017] text-[#98A0B3] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTvOffers.map((of) => {
                const evalInfo = evaluateBroadcastOfferForLeague(state, divisionId, of);
                const fitBadge =
                  evalInfo.fitLabel === 'ideal'
                    ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                    : evalInfo.fitLabel === 'viavel'
                      ? 'border-[#D4AF37]/35 bg-[#D4AF37]/12 text-[#F2D675]'
                      : evalInfo.fitLabel === 'arriscado'
                        ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                        : 'border-red-500/35 bg-red-500/12 text-red-300';
                const fitText =
                  evalInfo.fitLabel === 'ideal'
                    ? 'Ideal p/ caixa'
                    : evalInfo.fitLabel === 'viavel'
                      ? 'Viável'
                      : evalInfo.fitLabel === 'arriscado'
                        ? `Arriscado (${evalInfo.estimatedRescissionRiskPct}% rescisão)`
                        : 'Sem caixa';

                return (
                  <div
                    key={of.id}
                    className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3.5 text-xs flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#F7F5F0]">{of.networkName}</div>
                          <div className="text-[11px] text-[#7B849B]">
                            {BROADCAST_CHANNEL_LABELS[of.channelType]} · {of.termYears} ano(s)
                          </div>
                        </div>
                        <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${fitBadge}`}>
                          {fitText}
                        </span>
                      </div>

                      <div className="text-[11px] text-[#98A0B3]">{of.reachLabel}</div>
                      {of.pitchNote && (
                        <div className="text-[10px] leading-snug text-[#7B849B] italic">
                          {of.pitchNote}
                        </div>
                      )}

                      <div className="mt-1.5 space-y-0.5 font-mono text-[11px] border-t border-white/5 pt-2">
                        <div className="text-emerald-400">
                          Cota/escola: +{formatCurrency(of.annualPayoutPerSchool)}
                        </div>
                        <div className={evalInfo.canAffordFee ? 'text-[#F2D675]' : 'text-red-400'}>
                          Caixinha liga: -{formatCurrency(of.leagueFundFee)}
                        </div>
                        <div className="text-[#98A0B3] text-[10px]">
                          Caixa mín. exigido: {Math.round(of.minFundRatioRequired * 100)}% · Interesse IA:{' '}
                          {of.aiInterestScore ?? 75}%
                        </div>
                      </div>
                    </div>

                    {canActInThisDivision ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={!evalInfo.canAffordFee}
                          onClick={() => onVoteBroadcastContract(divisionId, of.id, 'for')}
                          className="flex-1 rounded-md bg-[#D4AF37] px-2.5 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E5C458] disabled:opacity-40 cursor-pointer"
                        >
                          Votar a Favor
                        </button>
                        <button
                          type="button"
                          disabled={!evalInfo.canAffordFee}
                          onClick={() => onVoteBroadcastContract(divisionId, of.id, 'against')}
                          className="rounded-md border border-[#252B3B] bg-[#151924] px-2.5 py-1.5 text-[11px] text-[#C6CBD6] hover:text-white disabled:opacity-40 cursor-pointer"
                        >
                          Contra
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center justify-center gap-1 rounded-md border border-[#252B3B] bg-[#151924] px-2 py-1.5 text-[10px] text-[#7B849B]">
                        <Lock className="h-3 w-3" />
                        Somente {division.shortName} vota
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Histórico de rescisões recentes pela emissora */}
        {recentTerminations.length > 0 && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/8 p-3 space-y-1.5 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-red-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Rescisões Recentes de Transmissão no {division.shortName}
            </div>
            {recentTerminations.slice(0, 3).map((tc) => (
              <div key={tc.id} className="text-[#C6CBD6]">
                <strong className="text-red-200">
                  {tc.networkName} ({tc.format} · {tc.terminatedYear}):
                </strong>{' '}
                {tc.terminatedReason}
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* 3. Fundar Nova Liga (Holding Aliada > 50% do grupo) */}
      {showGovernance && (bloc || state.directorMode) && (
        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
          <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <Building className="h-4 w-4 text-[#D4AF37]" />
                Fundar Nova Liga na Divisão (Aliança &gt; 50%)
              </h3>
              <p className="mt-0.5 text-xs text-[#98A0B3]">
                Quando sua escola formar aliança diplomática (relação &ge; 68) com mais da metade das
                agremiações do grupo, o bloco pode romper e fundar uma nova liga com monopólio inicial
                da holding e eleições normais após 5 anos.
              </p>
            </div>
            {bloc && (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-1.5 text-xs">
                <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>
                  Aliadas:{' '}
                  <strong className={bloc.hasMajority ? 'text-emerald-400' : 'text-[#F2D675]'}>
                    {bloc.alliedSchools.length}/{bloc.totalInDivision}
                  </strong>{' '}
                  (mín. {bloc.requiredForMajority})
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-4 items-end">
            <div>
              <label className="block text-[11px] text-[#98A0B3] mb-1">Nome da Nova Liga</label>
              <input
                type="text"
                value={newLeagueName}
                onChange={(e) => setNewLeagueName(e.target.value)}
                placeholder="Ex: Liga Independente do Samba"
                className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-xs text-[#F1EFEA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#98A0B3] mb-1">Sigla</label>
              <input
                type="text"
                maxLength={10}
                value={newLeagueAcronym}
                onChange={(e) => setNewLeagueAcronym(e.target.value.toUpperCase())}
                placeholder="Ex: UNILIGA"
                className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-xs text-[#F1EFEA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#98A0B3] mb-1">
                Presidente da Holding
              </label>
              <input
                type="text"
                value={holdingPresName}
                onChange={(e) => setHoldingPresName(e.target.value)}
                placeholder="Ex: Rodrigo Bastos"
                className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-xs text-[#F1EFEA]"
              />
            </div>
            <button
              type="button"
              disabled={!state.directorMode && !bloc?.hasMajority}
              onClick={() => {
                onFoundBreakawayLeague({
                  name: newLeagueName,
                  acronym: newLeagueAcronym,
                  holdingPresidentName: holdingPresName,
                });
                setNewLeagueName('');
                setNewLeagueAcronym('');
                setHoldingPresName('');
              }}
              className="w-full rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E5C458] disabled:opacity-40 cursor-pointer"
            >
              Fundar Nova Liga
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

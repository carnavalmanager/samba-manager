/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Coins,
  Crown,
  EyeOff,
  FileText,
  Gavel,
  Handshake,
  HeartHandshake,
  Landmark,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import {
  DivisionId,
  DivisionRegulation,
  GameState,
  LeagueId,
  PressDissatisfactionTone,
} from '../types/carnaval';
import { type FileAppealParams } from '../engine/appeals';
import {
  PLENARY_MINUTES_RETENTION_YEARS,
  comparePoliticalStanding,
  getLeagueDisplayAcronym,
  getSchoolInfluence,
  getSchoolPresidentName,
  getTopConsideredCouncilSchool,
  isSchoolInCouncil,
  prunePlenaryHistory,
} from '../engine/council';
import { applyInflationToCost, getPriceIndex } from '../engine/economy';
import { evaluateOutsiderLeagueAlliance } from '../engine/governance';
import {
  type PlayerHoldingAction,
  evaluateHoldingPlenaryProtection,
} from '../engine/holding';
import {
  PROSECUTOR_ALERT_LABELS,
  evaluateLeagueProsecutorRisk,
  getLeagueProsecutorWatch,
  getProsecutorOfficeName,
} from '../engine/publicProsecutor';
import { formatCurrency } from '../engine/scoring';
import { getThreatenedBigSchools } from '../engine/season';
import { DiplomacyPanel, LeagueAppealsPanel } from './AppealsAndDiplomacyPanel';
import { EliteHoldingPanel } from './EliteHoldingPanel';
import { LeagueFundPanel } from './LeagueFundPanel';
import { LeagueGovernanceExtras } from './LeagueGovernanceExtras';
import { LeagueParadeOrderTab } from './LeagueParadeOrderTab';
import { RegulationEditor } from './RegulationEditor';
import { SchoolCrest } from './SchoolCrest';

export type LeagueSubTab =
  | 'holding'
  | 'politics'
  | 'parade_order'
  | 'fund'
  | 'appeals'
  | 'diplomacy'
  | 'regulation'
  | 'minutes';

interface CouncilViewProps {
  state: GameState;
  managedSchoolId: string;
  initialSubTab?: LeagueSubTab;
  onSubTabChange?: (tab: LeagueSubTab) => void;
  onRunElection?: (schoolId: string) => void;
  onLobby: (schoolId: string, cost: number, gain: number, label: string) => void;
  onHoldViradaPlenary: (divisionId: DivisionId, playerVote?: 'for' | 'against') => void;
  onSubmitRegulationProposal: (divisionId: DivisionId, proposed: DivisionRegulation) => void;
  onReshuffleOrder: (divisionId: DivisionId) => void;
  onFileAppeal: (params: FileAppealParams) => void;
  onVoteAppeal: (appealId: string, playerVote?: 'for' | 'against' | 'abstain') => void;
  onIssuePressStatement?: (
    divisionId: DivisionId,
    tone: PressDissatisfactionTone,
    customQuote?: string
  ) => void;
  onDiplomacyAction: (
    actorSchoolId: string,
    targetSchoolId: string,
    cost: number,
    relationGain: number,
    moralGain: number,
    label: string
  ) => void;
  onPayCaixinha: (schoolId: string) => void;
  onVotePendingProposal?: (proposalId: string, playerVote?: 'for' | 'against' | 'abstain') => void;
  onAdvanceSeason?: () => void;
  onNominateLeaguePresident?: (leagueId: LeagueId, candidateName: string) => void;
  onHoldLeaguePresidentElection?: (leagueId: LeagueId, playerVoteSchoolId?: string) => void;
  onVoteBroadcastContract?: (divisionId: DivisionId, offerId: string, playerVote: 'for' | 'against') => void;
  onFoundBreakawayLeague?: (params: {
    name: string;
    acronym: string;
    holdingPresidentName: string;
  }) => void;
  onPresidentDiplomacy?: (leagueId: LeagueId, action: 'visit' | 'align' | 'fund_support') => void;
  onProposeParadeSwap?: (divisionId: DivisionId, targetSchoolId: string) => void;
  onRespondParadeSwapOffer?: (divisionId: DivisionId, offerId: string, accept: boolean) => void;
  onFinalizeParadeDraw?: (divisionId: DivisionId) => void;
  onHoldingAction?: (leagueId: LeagueId, action: PlayerHoldingAction, targetId?: string) => void;
}

export function CouncilView({
  state,
  managedSchoolId,
  initialSubTab = 'holding',
  onSubTabChange,
  onLobby,
  onHoldViradaPlenary,
  onSubmitRegulationProposal,
  onReshuffleOrder,
  onFileAppeal,
  onVoteAppeal,
  onIssuePressStatement,
  onDiplomacyAction,
  onPayCaixinha,
  onVotePendingProposal,
  onAdvanceSeason,
  onNominateLeaguePresident,
  onHoldLeaguePresidentElection,
  onVoteBroadcastContract,
  onFoundBreakawayLeague,
  onPresidentDiplomacy,
  onProposeParadeSwap,
  onRespondParadeSwapOffer,
  onFinalizeParadeDraw,
  onHoldingAction,
}: CouncilViewProps) {
  const allLeagueIds = useMemo(() => Object.keys(state.leagues) as LeagueId[], [state.leagues]);
  const managedSchool = state.schools[managedSchoolId];
  const managedDiv = state.divisions[managedSchool.divisionId];
  const [selectedLeagueId, setSelectedLeagueId] = useState<LeagueId>(managedDiv.leagueId);
  const [subTab, setInternalSubTab] = useState<LeagueSubTab>(initialSubTab);
  const [expandedVoteId, setExpandedVoteId] = useState<string | null>(null);

  const setSubTab = (next: LeagueSubTab) => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };

  useEffect(() => {
    setInternalSubTab(initialSubTab);
  }, [initialSubTab]);

  const league = state.leagues[selectedLeagueId];
  const council = state.councils?.[selectedLeagueId];

  const councilMembers = useMemo(() => {
    if (!council) return [];
    const ids =
      council.eliteHolding && council.eliteHolding.members.length > 0
        ? council.eliteHolding.members.map((m) => m.schoolId)
        : council.memberSchoolIds;
    return ids
      .map((id) => state.schools[id])
      .filter(Boolean)
      .sort(comparePoliticalStanding);
  }, [council, state.schools]);

  const isCarnavalesco = state.playerRole === 'carnavalesco' && !state.directorMode;
  const topSchool = getTopConsideredCouncilSchool(state, selectedLeagueId);
  const isPlayerInThisLeague = managedDiv.leagueId === selectedLeagueId;
  const playerIsMember =
    !isCarnavalesco &&
    isPlayerInThisLeague &&
    isSchoolInCouncil(state, selectedLeagueId, managedSchool.id);
  const playerIsTop =
    !isCarnavalesco &&
    isPlayerInThisLeague &&
    Boolean(topSchool && topSchool.id === managedSchool.id);

  const priceIndex = getPriceIndex(state);
  const lobbyCostSmall = applyInflationToCost(
    Math.max(8000, Math.round((managedDiv.baseBudget * 0.015) / 1000) * 1000),
    priceIndex,
    1000
  );
  const lobbyCostBig = applyInflationToCost(
    Math.max(20000, Math.round((managedDiv.baseBudget * 0.038) / 1000) * 1000),
    priceIndex,
    1000
  );

  const outsiderAlliance = useMemo(
    () => evaluateOutsiderLeagueAlliance(state, selectedLeagueId),
    [state, selectedLeagueId]
  );

  // Divisões desta liga que encerraram a apuração e possuem escolas grandes ameaçadas
  const activePlenaryDivisions = useMemo(() => {
    return Object.values(state.divisions)
      .filter((d) => d.leagueId === selectedLeagueId)
      .filter((d) => d.tier < (d.city === 'RJ' ? 5 : 8))
      .filter((d) => Boolean(state.apuracaoCompleted[d.id]) || state.phase === 'offseason')
      .map((d) => ({
        division: d,
        threatened: getThreatenedBigSchools(state, d.id),
      }))
      .filter((x) => x.threatened.length > 0 || x.division.regulation.viradaDeMesaActive);
  }, [state, selectedLeagueId]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F7F5F0]">
            Ligas e Conselho Arbitral
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#98A0B3]">
            Regulamentos, caixinha, recursos, diplomacia e plenárias oficiais de cada liga.
          </p>
        </div>

        {/* Seletor de Liga */}
        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#222836] bg-[#10131B] p-1 no-scrollbar touch-scroll-x self-start">
          {allLeagueIds.map((lId) => {
            const isMine = managedDiv.leagueId === lId;
            return (
              <button
                key={lId}
                type="button"
                onClick={() => setSelectedLeagueId(lId)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedLeagueId === lId
                    ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                    : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                }`}
              >
                {getLeagueDisplayAcronym(state, lId)}
                {isMine && !state.directorMode ? ' · Sua' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Faixa de Status do Presidente na Liga */}
      <section className="rounded-xl border border-[#222836] bg-[#10131B] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37]/12 text-[#F2D675]">
              {playerIsTop ? <Crown className="h-5 w-5" /> : <Landmark className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-xs text-[#D4AF37]">
                {league.acronym} — {league.name} · Conselheiros (Holding):{' '}
                {councilMembers.length}/{council?.eliteHolding?.maxMembers ?? council?.maxSeats ?? 9}{' '}
                cadeiras
              </div>
              <h2 className="mt-0.5 text-base font-semibold text-[#F7F5F0] sm:truncate">
                {isCarnavalesco
                  ? 'Carnavalesco(a) · Apenas presidentes da Holding integram o Conselho'
                  : state.presidency?.councilOppositionMode && !state.directorMode
                    ? `Conselheiro Deliberativo (${managedSchool.shortName}) · Presidência da escola sob gestão da IA`
                    : !isPlayerInThisLeague
                      ? `Você preside ${managedSchool.shortName} (${getLeagueDisplayAcronym(state, managedDiv.leagueId)})`
                      : playerIsTop
                        ? `${getSchoolPresidentName(managedSchool)} · Conselheiro Decisor da Holding`
                        : playerIsMember
                          ? `${getSchoolPresidentName(managedSchool)} · Conselheiro (Holding ${league.acronym})`
                          : `${getSchoolPresidentName(managedSchool)} · Fora da Holding / Conselho`}
              </h2>
              {topSchool && (
                <p className="mt-0.5 text-xs text-[#98A0B3]">
                  Decisor atual da {league.acronym}:{' '}
                  <span className="font-semibold text-[#F2D675]">
                    {getSchoolPresidentName(topSchool)} ({topSchool.shortName})
                  </span>{' '}
                  · Consideração{' '}
                  <span className="font-mono tabular-nums">{getSchoolInfluence(topSchool)}/100</span>
                </p>
              )}
            </div>
          </div>

          {isPlayerInThisLeague &&
            !state.directorMode &&
            !isCarnavalesco &&
            !state.presidency?.councilOppositionMode && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={managedSchool.budget < lobbyCostSmall || getSchoolInfluence(managedSchool) >= 100}
                onClick={() =>
                  onLobby(
                    managedSchool.id,
                    lobbyCostSmall,
                    3,
                    'Visita às quadras coirmãs'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#222836] bg-[#161B26] px-3 py-2 text-xs font-medium text-[#F1EFEA] transition-colors hover:border-[#D4AF37]/60 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Handshake className="h-3.5 w-3.5 text-[#D4AF37]" />
                Articulação +3 ({formatCurrency(lobbyCostSmall)})
              </button>
              <button
                type="button"
                disabled={managedSchool.budget < lobbyCostBig || getSchoolInfluence(managedSchool) >= 100}
                onClick={() =>
                  onLobby(
                    managedSchool.id,
                    lobbyCostBig,
                    6,
                    'Jantar institucional da presidência'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#222836] bg-[#161B26] px-3 py-2 text-xs font-medium text-[#F1EFEA] transition-colors hover:border-[#D4AF37]/60 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Handshake className="h-3.5 w-3.5 text-emerald-400" />
                Grande Aliança +6 ({formatCurrency(lobbyCostBig)})
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Sub-abas internas da Liga */}
      <div className="flex max-w-full items-center gap-1 overflow-x-auto border-b border-[#222836] no-scrollbar touch-scroll-x">
        {(() => {
          const pendingAppealsCount = (state.appeals ?? []).filter(
            (a) => a.leagueId === selectedLeagueId && a.year === state.year && a.status === 'pending'
          ).length;
          const pendingRegCount = (state.pendingRegulationProposals ?? []).filter(
            (p) => p.leagueId === selectedLeagueId && p.year === state.year && p.status === 'pending'
          ).length;
          const holdingData = council?.eliteHolding;
          const playerInThisHolding = Boolean(
            holdingData?.members.some((m) => m.schoolId === managedSchool.id)
          );
          const pendingHoldingInviteCount =
            (holdingData?.pendingPlayerInvite?.status === 'pending' &&
            holdingData.pendingPlayerInvite.schoolId === managedSchool.id
              ? 1
              : 0) +
            (holdingData?.pendingApplications ?? []).filter(
              (app) =>
                (app.status === 'awaiting_payment' &&
                  app.applicantSchoolId === managedSchool.id) ||
                (app.status === 'pending_player_vote' &&
                  (playerInThisHolding || state.directorMode))
            ).length;
          const politicsAlertCount =
            activePlenaryDivisions.length + (outsiderAlliance.isAllianceFormed ? 1 : 0);
          const recentMinutesCount = prunePlenaryHistory(
            council?.plenaryHistory,
            state.year
          ).length;
          return [
            {
              id: 'holding' as const,
              label: 'Holding',
              count: pendingHoldingInviteCount,
              icon: EyeOff,
            },
            {
              id: 'politics' as const,
              label: 'Política da Liga',
              count: politicsAlertCount,
              icon: Landmark,
            },
            { id: 'parade_order' as const, label: 'Ordem dos Desfiles', count: 0, icon: Calendar },
            { id: 'fund' as const, label: 'Caixinha e TV', count: 0, icon: Coins },
            { id: 'regulation' as const, label: 'Regulamento', count: pendingRegCount, icon: Gavel },
            { id: 'appeals' as const, label: 'Recursos', count: pendingAppealsCount, icon: Scale },
            { id: 'diplomacy' as const, label: 'Diplomacia', count: 0, icon: HeartHandshake },
            {
              id: 'minutes' as const,
              label: 'Atas',
              count: recentMinutesCount,
              icon: FileText,
            },
          ];
        })().map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-[#D4AF37] text-[#F2D675]'
                  : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span className="font-mono text-[11px] font-semibold tabular-nums text-[#F2D675]">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* SUB-ABA: ORDEM DOS DESFILES (SEPARADA E DEDICADA) */}
      {subTab === 'parade_order' && (
        <LeagueParadeOrderTab
          state={state}
          leagueId={selectedLeagueId}
          onReshuffleOrder={onReshuffleOrder}
          onProposeParadeSwap={onProposeParadeSwap}
          onRespondParadeSwapOffer={onRespondParadeSwapOffer}
          onFinalizeParadeDraw={onFinalizeParadeDraw}
        />
      )}

      {/* SUB-ABA: HOLDING SECRETA (LIMPA E FOCADA) */}
      {subTab === 'holding' && (
        <EliteHoldingPanel
          state={state}
          leagueId={selectedLeagueId}
          managedSchoolId={managedSchoolId}
          onHoldingAction={onHoldingAction}
        />
      )}

      {/* SUB-ABA: POLÍTICA DA LIGA, ALIANÇA DE OPOSIÇÃO, MINISTÉRIO PÚBLICO E PRESIDÊNCIA */}
      {subTab === 'politics' && (
        <div className="space-y-6">
          {/* Aliança Diplomática das Escolas Fora da Holding para Eleição Presidencial */}
          {(() => {
            const playerIsInHolding = outsiderAlliance.holdingMemberIds.includes(managedSchool.id);
            const playerInAlliance = outsiderAlliance.alliedSchoolIds.includes(managedSchool.id);
            const progressPct = Math.min(
              100,
              Math.round(
                (outsiderAlliance.alliedSchoolIds.length /
                  Math.max(1, outsiderAlliance.requiredAllies)) *
                  100
              )
            );
            return (
              <section
                className={`rounded-xl border p-5 space-y-4 ${
                  outsiderAlliance.isAllianceFormed
                    ? 'border-[#D4AF37]/45 bg-[#D4AF37]/[0.05]'
                    : 'border-[#252B3B] bg-[#10131B]'
                }`}
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-3">
                    <Handshake
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        outsiderAlliance.isAllianceFormed ? 'text-[#D4AF37]' : 'text-[#98A0B3]'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#F2D675]">
                        Disputa pela Presidência da {league.acronym} · Holding vs Aliança de Oposição
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-[#F7F5F0]">
                        Aliança das Escolas Fora da Holding
                      </h3>
                      <p className="mt-1 text-xs text-[#98A0B3] leading-relaxed">
                        Enquanto não houver aliança diplomática consolidada fora da Holding,{' '}
                        <strong className="text-[#F1EFEA]">apenas escolas da Holding</strong> podem
                        indicar representantes individualmente à presidência da liga. Quando escolas
                        fora da Holding se unem diplomaticamente, lançam{' '}
                        <strong className="text-[#F2D675]">1 candidato conjunto de oposição</strong>{' '}
                        contra a Holding.
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        outsiderAlliance.isAllianceFormed ? 'text-emerald-400' : 'text-[#C6CBD6]'
                      }`}
                    >
                      {outsiderAlliance.isAllianceFormed
                        ? `ALIANÇA FORMADA · ${outsiderAlliance.alliedSchoolIds.length} escolas`
                        : `${outsiderAlliance.alliedSchoolIds.length}/${outsiderAlliance.requiredAllies} aliadas`}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7B849B]">
                      {playerIsInHolding
                        ? 'Sua escola está na Holding (indicação individual liberada)'
                        : playerInAlliance && outsiderAlliance.isAllianceFormed
                          ? 'Sua escola integra a Aliança (pode indicar o candidato único)'
                          : 'Cultive diplomacia ≥ 68 com escolas fora da Holding'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
                  <div className="flex items-center justify-between text-[11px] text-[#98A0B3]">
                    <span>
                      Coesão diplomática fora da Holding:{' '}
                      <strong className="font-mono text-[#F7F5F0] tabular-nums">
                        {outsiderAlliance.alliedSchoolIds.length}/{outsiderAlliance.requiredAllies} quórum
                        {outsiderAlliance.alliedSchoolIds.length >= 2
                          ? ` · dipl. média ${outsiderAlliance.avgAllianceDiplomacy}/100`
                          : ''}
                      </strong>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                      Força política: {outsiderAlliance.allianceStrengthScore}/100
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#1A1F2C]">
                    <div
                      className={`h-full transition-all ${
                        outsiderAlliance.isAllianceFormed ? 'bg-emerald-400' : 'bg-[#D4AF37]/70'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#98A0B3]">{outsiderAlliance.summary}</p>
                </div>

                {outsiderAlliance.alliedSchoolIds.length >= 2 && (
                  <div className="flex flex-wrap gap-2">
                    {outsiderAlliance.alliedSchoolIds.map((sId) => {
                      const sc = state.schools[sId];
                      if (!sc) return null;
                      return (
                        <div
                          key={sId}
                          className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA]"
                        >
                          <SchoolCrest school={sc} size={18} />
                          <span>{sc.shortName}</span>
                          {sId === outsiderAlliance.leaderSchoolId && (
                            <span className="text-[10px] font-medium text-[#F2D675]">· Articuladora</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })()}

          {/* Monitoramento do Ministério Público */}
          {(() => {
            const watch = getLeagueProsecutorWatch(state, selectedLeagueId);
            const office = getProsecutorOfficeName(league.city);
            const primaryDivId =
              managedDiv.leagueId === selectedLeagueId
                ? managedDiv.id
                : ((Object.values(state.divisions).find((d) => d.leagueId === selectedLeagueId)
                    ?.id ?? managedDiv.id) as DivisionId);
            const mpRisk = evaluateLeagueProsecutorRisk(state, primaryDivId);
            const tacActive = Boolean(
              watch.tacActiveUntilYear && watch.tacActiveUntilYear >= state.year
            );
            const alertColor =
              mpRisk.alertLevel === 'critico'
                ? 'text-red-400'
                : mpRisk.alertLevel === 'alto'
                  ? 'text-amber-400'
                  : mpRisk.alertLevel === 'moderado'
                    ? 'text-yellow-300'
                    : 'text-emerald-400';
            const barColor =
              mpRisk.alertLevel === 'critico'
                ? 'bg-red-500'
                : mpRisk.alertLevel === 'alto'
                  ? 'bg-amber-500'
                  : mpRisk.alertLevel === 'moderado'
                    ? 'bg-yellow-400'
                    : 'bg-emerald-500';
            return (
              <section className="rounded-xl border border-[#252B3B] bg-[#10131B] p-5 space-y-3">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-start gap-3">
                    <Scale className={`mt-0.5 h-4 w-4 shrink-0 ${alertColor}`} />
                    <div>
                      <h3 className="text-sm font-semibold text-[#F7F5F0]">
                        Monitoramento do Ministério Público · {office.short}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#98A0B3]">
                        {watch.lastAssessmentSummary}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                    <div>
                      <div className="text-[11px] text-[#7B849B]">Risco p/ Virada</div>
                      <div className={`font-mono font-semibold tabular-nums ${alertColor}`}>
                        {PROSECUTOR_ALERT_LABELS[mpRisk.alertLevel]} ({mpRisk.riskScore}%)
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#7B849B]">Viradas Toleradas</div>
                      <div
                        className={`font-mono font-semibold tabular-nums ${
                          mpRisk.exceedsToleranceLimit
                            ? 'text-red-400'
                            : mpRisk.viradasInWindow === 1
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                        }`}
                      >
                        {mpRisk.viradasInWindow}/{mpRisk.maxToleratedViradas}
                        {mpRisk.exceedsToleranceLimit ? ' · Esgotado' : ''}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#7B849B]">Multa obrigatória</div>
                      <div className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                        {mpRisk.expectedFinePctMin}% do caixa
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#7B849B]">Status TAC</div>
                      <div
                        className={`font-semibold ${tacActive ? 'text-red-400' : 'text-[#98A0B3]'}`}
                      >
                        {tacActive ? `Ativo até ${watch.tacActiveUntilYear}` : 'Sem TAC'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A1F2C]">
                  <div
                    className={`h-full transition-all ${barColor}`}
                    style={{ width: `${Math.min(100, mpRisk.riskScore)}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#98A0B3]">
                  <span>
                    {mpRisk.exceedsToleranceLimit
                      ? `Limite de ${mpRisk.maxToleratedViradas} viradas esgotado: nova virada sofre intervenção e anulação obrigatórias para cumprir o regulamento.`
                      : `O ${office.short} tolera até ${mpRisk.maxToleratedViradas} viradas de mesa; cumprir o regulamento reduz o risco temporada a temporada.`}
                  </span>
                  {mpRisk.consecutiveCleanSeasons > 0 && !mpRisk.exceedsToleranceLimit && (
                    <span className="font-mono text-emerald-400/90">
                      {mpRisk.consecutiveCleanSeasons}{' '}
                      {mpRisk.consecutiveCleanSeasons === 1 ? 'ano limpo' : 'anos limpos'}
                    </span>
                  )}
                </div>

                {(watch.complianceHistory?.length ?? 0) > 0 && (
                  <div className="space-y-1 border-t border-white/8 pt-2.5">
                    <div className="text-[11px] font-medium text-[#7B849B]">
                      Histórico recente de cumprimento do regulamento
                    </div>
                    {watch.complianceHistory!.slice(0, 3).map((ev, i) => (
                      <div
                        key={`${ev.year}_${i}`}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="text-[#C6CBD6] truncate">
                          <span className="font-mono text-[#7B849B]">{ev.year}</span> · {ev.note}
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums shrink-0 ${
                            ev.complied ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {ev.delta > 0 ? `+${ev.delta}` : ev.delta}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {watch.interventions.length > 0 && (
                  <div className="space-y-1.5 border-t border-white/8 pt-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-red-300/90">
                      Intervenções Recentes do {office.short} ({watch.totalInterventions})
                    </div>
                    {watch.interventions.slice(0, 3).map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-col gap-1 rounded-lg border border-red-500/25 bg-red-500/[0.06] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="text-[#E6E3DC]">
                          <span className="font-semibold text-red-300">
                            {rec.year} · {rec.divisionName}
                          </span>{' '}
                          — {rec.annulledDecision ? 'Virada ANULADA' : 'Virada multada'} · Multa{' '}
                          <span className="font-mono tabular-nums font-semibold text-red-200">
                            {rec.finePct}% ({formatCurrency(rec.fineAmount)})
                          </span>
                        </div>
                        <span className="text-[11px] text-[#98A0B3] shrink-0">
                          {rec.viradasInWindow} virada(s) no ciclo
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })()}

          {/* Pautas de Emergência abertas (Virada de Mesa ao fim da apuração) */}
          {activePlenaryDivisions.length > 0 && (
            <section className="space-y-3">
              {activePlenaryDivisions.map(({ division, threatened }) => {
                const isActive = Boolean(division.regulation.viradaDeMesaActive);
                const playerInThisDiv =
                  state.directorMode ||
                  (!isCarnavalesco && managedSchool.divisionId === division.id);
                const canDecide = state.directorMode || (playerInThisDiv && playerIsTop);
                const canVote = playerInThisDiv;
                const holdingPlan = evaluateHoldingPlenaryProtection(state, division.id, threatened);
                const mpRisk = evaluateLeagueProsecutorRisk(state, division.id);
                const mpColor =
                  mpRisk.alertLevel === 'critico'
                    ? 'text-red-400'
                    : mpRisk.alertLevel === 'alto'
                      ? 'text-amber-300'
                      : 'text-[#C6CBD6]';
                return (
                  <div
                    key={division.id}
                    className="flex flex-col gap-4 rounded-xl border border-amber-500/45 bg-amber-500/[0.08] p-5 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                      <div>
                        <div className="text-xs font-semibold text-amber-300">
                          Pauta Extraordinária · Fim da Apuração {state.year}
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-[#F7F5F0]">
                          Virada de Mesa no {division.shortName} — Proteção a{' '}
                          {threatened.map((s) => s.shortName).join(', ')}
                        </h3>
                        <p className="mt-1 text-xs text-[#D8DDE8]">
                          {isActive
                            ? `Status: Aprovada para ${state.year} (desativa automaticamente em ${state.year + 1}).`
                            : !playerInThisDiv
                              ? `Jurisdição exclusiva: apenas escolas pertencentes ao ${division.shortName} podem votar nesta plenária.`
                              : canDecide
                                ? 'Como conselheiro decisor da Holding, seu voto pesa na plenária com palavra final da presidência da liga.'
                                : 'Os conselheiros da Holding e as escolas do grupo votam com palavra final da presidência da liga.'}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#C6CBD6]">
                          Avaliação {mpRisk.prosecutorShort}:{' '}
                          <span className={`font-semibold ${mpColor}`}>
                            Risco {PROSECUTOR_ALERT_LABELS[mpRisk.alertLevel]} ({mpRisk.riskScore}%)
                          </span>{' '}
                          · Tolerância{' '}
                          <span className="font-mono tabular-nums font-semibold">
                            {mpRisk.viradasInWindow}/{mpRisk.maxToleratedViradas}
                          </span>
                          {mpRisk.exceedsToleranceLimit
                            ? ` · Intervenção e multa de ${mpRisk.expectedFinePctMin}% obrigatórias`
                            : ` · Multa se exceder: ${mpRisk.expectedFinePctMin}% do caixa (+30% na caixinha se negativar)`}
                          {mpRisk.hasActiveTac ? ' · TAC ativo' : ''}
                        </p>
                        {holdingPlan.holdingMpRationale && (
                          <p
                            className={`mt-1 text-[11px] ${
                              holdingPlan.holdingMpDecision === 'recuar'
                                ? 'text-red-300'
                                : holdingPlan.holdingMpDecision === 'cautela'
                                  ? 'text-amber-300'
                                  : 'text-emerald-300/90'
                            }`}
                          >
                            {holdingPlan.holdingMpRationale}
                          </p>
                        )}
                        {holdingPlan.mobilized && (
                          <p className="mt-1 text-[11px] text-[#F2D675]">
                            <span className="font-semibold">
                              Bastidores ({holdingPlan.codename}):
                            </span>{' '}
                            {holdingPlan.summary} Chance estimada de blindagem:{' '}
                            <span className="font-mono font-semibold tabular-nums">
                              {holdingPlan.estimatedEscapeChancePct}%
                            </span>
                            .
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {state.directorMode ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onHoldViradaPlenary(division.id, 'for')}
                            className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-amber-300 cursor-pointer"
                          >
                            Decidir: Aprovar Virada
                          </button>
                          <button
                            type="button"
                            onClick={() => onHoldViradaPlenary(division.id, 'against')}
                            className="rounded-lg border border-amber-400/50 bg-[#11141C] px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-[#1B2030] cursor-pointer"
                          >
                            Decidir: Manter Descenso
                          </button>
                        </>
                      ) : canVote ? (
                        <button
                          type="button"
                          onClick={() => setSubTab('appeals')}
                          className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-amber-300 cursor-pointer"
                        >
                          Decidir na aba Recursos →
                        </button>
                      ) : (
                        <span className="rounded-lg border border-amber-400/30 bg-[#11141C]/80 px-3 py-1.5 text-[11px] text-amber-200/80">
                          Somente {division.shortName} vota
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Presidência da Liga */}
          {onNominateLeaguePresident &&
            onHoldLeaguePresidentElection &&
            onVoteBroadcastContract &&
            onFoundBreakawayLeague && (
              <LeagueGovernanceExtras
                state={state}
                leagueId={selectedLeagueId}
                section="governance"
                divisionId={
                  managedDiv.leagueId === selectedLeagueId
                    ? managedDiv.id
                    : ((Object.values(state.divisions).find((d) => d.leagueId === selectedLeagueId)
                        ?.id ?? managedDiv.id) as DivisionId)
                }
                onNominateLeaguePresident={onNominateLeaguePresident}
                onHoldLeaguePresidentElection={onHoldLeaguePresidentElection}
                onVoteBroadcastContract={onVoteBroadcastContract}
                onFoundBreakawayLeague={onFoundBreakawayLeague}
                onPresidentDiplomacy={onPresidentDiplomacy}
              />
            )}
        </div>
      )}

      {/* SUB-ABA: CAIXINHA DA LIGA, ACESSO/DESCENSO E DIREITOS DE TRANSMISSÃO */}
      {subTab === 'fund' && (
        <div className="space-y-6">
          <LeagueFundPanel
            state={state}
            leagueId={selectedLeagueId}
            managedSchoolId={managedSchoolId}
            onPayCaixinha={onPayCaixinha}
            onSubmitRegulationProposal={onSubmitRegulationProposal}
          />
          {onNominateLeaguePresident &&
            onHoldLeaguePresidentElection &&
            onVoteBroadcastContract &&
            onFoundBreakawayLeague && (
              <LeagueGovernanceExtras
                state={state}
                leagueId={selectedLeagueId}
                section="broadcast"
                divisionId={
                  managedDiv.leagueId === selectedLeagueId
                    ? managedDiv.id
                    : ((Object.values(state.divisions).find((d) => d.leagueId === selectedLeagueId)
                        ?.id ?? managedDiv.id) as DivisionId)
                }
                onNominateLeaguePresident={onNominateLeaguePresident}
                onHoldLeaguePresidentElection={onHoldLeaguePresidentElection}
                onVoteBroadcastContract={onVoteBroadcastContract}
                onFoundBreakawayLeague={onFoundBreakawayLeague}
                onPresidentDiplomacy={onPresidentDiplomacy}
              />
            )}
        </div>
      )}

      {/* SUB-ABA: RECURSOS PÓS-APURAÇÃO (VOTAÇÃO DE TODAS AS ESCOLAS DO GRUPO) */}
      {subTab === 'appeals' && (
        <LeagueAppealsPanel
          state={state}
          leagueId={selectedLeagueId}
          managedSchoolId={managedSchoolId}
          onFileAppeal={onFileAppeal}
          onVoteAppeal={onVoteAppeal}
          onIssuePressStatement={onIssuePressStatement}
          onGoToDiplomacy={() => setSubTab('diplomacy')}
        />
      )}

      {/* SUB-ABA: DIPLOMACIA ENTRE COIRMÃS */}
      {subTab === 'diplomacy' && (
        <DiplomacyPanel
          state={state}
          leagueId={selectedLeagueId}
          managedSchoolId={managedSchoolId}
          onDiplomacyAction={onDiplomacyAction}
        />
      )}

      {/* SUB-ABA: REGULAMENTO DA LIGA */}
      {subTab === 'regulation' && (
        <RegulationEditor
          state={state}
          leagueId={selectedLeagueId}
          onSubmitProposal={onSubmitRegulationProposal}
          onVotePendingProposal={onVotePendingProposal}
          onReshuffleOrder={onReshuffleOrder}
          onHoldViradaPlenary={onHoldViradaPlenary}
          onGoToElections={() => setSubTab('politics')}
          onGoToParadeOrder={() => setSubTab('parade_order')}
          onAdvanceSeason={onAdvanceSeason}
        />
      )}



      {/* SUB-ABA: ATAS DAS PLENÁRIAS (3 ANOS · MEMÓRIA POLÍTICA DA IA) */}
      {subTab === 'minutes' && (() => {
        const recentMinutes = prunePlenaryHistory(council?.plenaryHistory, state.year);
        return (
      <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F1EFEA]">
              Atas das Plenárias · {league.acronym} ({recentMinutes.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#7B849B]">
              Histórico mantido por {PLENARY_MINUTES_RETENTION_YEARS} anos · As escolas da IA consultam estas atas para retribuir alianças ou cobrar votos contrários.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#98A0B3]">
            {state.year - (PLENARY_MINUTES_RETENTION_YEARS - 1)}–{state.year}
          </span>
        </div>
        {recentMinutes.length === 0 ? (
          <p className="mt-3 text-xs text-[#98A0B3]">
            Nenhuma votação registrada nesta liga nos últimos {PLENARY_MINUTES_RETENTION_YEARS} anos.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {recentMinutes.map((v) => {
              const expanded = expandedVoteId === v.id;
              return (
                <div
                  key={v.id}
                  className="overflow-hidden rounded-lg border border-[#252B3B] bg-[#0B0E14]"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedVoteId(expanded ? null : v.id)}
                    className="flex w-full flex-col gap-2 p-4 text-left hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#F1EFEA]">
                        {v.title}{' '}
                        <span className={v.approved ? 'text-amber-300' : 'text-red-400'}>
                          · {v.approved ? 'APROVADA' : 'REJEITADA'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#98A0B3]">{v.summary}</p>
                    </div>
                    <div className="font-mono text-xs tabular-nums text-[#C6CBD6] shrink-0">
                      {v.votesFor}×{v.votesAgainst}
                      {(v.abstentions ?? 0) > 0 ? ` (${v.abstentions} abst.)` : ''} ·{' '}
                      {expanded ? 'Ocultar votos' : 'Ver votos'}
                    </div>
                  </button>
                  {expanded && (
                    <div className="border-t border-[#252B3B] px-4 py-2 text-xs">
                      {v.mpIntervention && (
                        <div className="mb-2 mt-1 rounded-md border border-red-500/35 bg-red-500/10 px-3 py-2 text-[11px] text-red-200">
                          <span className="font-semibold text-red-300">
                            INTERVENÇÃO DO MINISTÉRIO PÚBLICO:
                          </span>{' '}
                          {v.mpIntervention.summary}
                        </div>
                      )}
                      {v.holdingMobilized && v.holdingProtectionSummary && (
                        <div className="mb-2 mt-1 border-b border-white/8 pb-2.5 text-[11px] text-[#F2D675]">
                          <span className="font-semibold">
                            Bastidores · {v.holdingCodename ?? 'Holding da Elite'}:
                          </span>{' '}
                          {v.holdingProtectionSummary}
                        </div>
                      )}
                      {v.manifestations && v.manifestations.length > 0 && (
                        <div className="mb-2 mt-1 space-y-1.5 border-b border-white/8 pb-3">
                          <div className="text-[11px] font-semibold text-amber-300">
                            Manifestações das escolas menores / ameaçadas:
                          </div>
                          {v.manifestations.map((m) => (
                            <div key={m.schoolId} className="text-[11px] text-[#C6CBD6]">
                              <span className="font-semibold text-[#F1EFEA]">{m.schoolName}</span>{' '}
                              <span className="text-[#98A0B3]">({m.profileTag}):</span>{' '}
                              <span className="italic">{m.statement}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="divide-y divide-white/6">
                      {v.ballots.map((b) => (
                        <div
                          key={b.schoolId}
                          className="flex items-start justify-between gap-3 py-2"
                        >
                          <div>
                            <div className="font-medium text-[#F1EFEA]">
                              {b.presidentName} ({b.schoolName})
                              {b.isHoldingMember && (
                                <span className="ml-2 text-[10px] font-semibold text-[#D4AF37]">
                                  · Holding da Elite
                                </span>
                              )}
                              {b.profileTag && (
                                <span className="ml-2 text-[10px] font-semibold text-amber-300/90">
                                  · {b.profileTag}
                                </span>
                              )}
                              {b.isTopPresident && (
                                <span className="ml-2 text-[11px] font-semibold text-[#F2D675]">
                                  · Voto decisivo
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#7B849B]">{b.reason}</div>
                          </div>
                          <span
                            className={`shrink-0 font-semibold ${
                              b.vote === 'for'
                                ? 'text-emerald-400'
                                : b.vote === 'abstain'
                                  ? 'text-[#98A0B3]'
                                  : 'text-red-400'
                            }`}
                          >
                            {b.vote === 'for'
                              ? 'A favor'
                              : b.vote === 'abstain'
                                ? 'Abstenção'
                                : 'Contra'}
                          </span>
                        </div>
                      ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
        );
      })()}
    </div>
  );
}

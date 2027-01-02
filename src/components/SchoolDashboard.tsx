/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  Check,
  Coins,
  Crown,
  FastForward,
  History,
  Landmark,
  Lock,
  Music,
  Paintbrush,
  Palette,
  PlayCircle,
  Plus,
  RefreshCw,
  ScrollText,
  Users,
  Vote,
} from 'lucide-react';
import {
  ALL_STAFF_ROLES,
  CounselorSuggestionType,
  ENREDO_CATEGORY_LABELS,
  EnredoCategory,
  EnredoOption,
  FormerPresidentOppositionActionType,
  GameState,
  STAFF_ROLE_LABELS,
  SambaCandidate,
} from '../types/carnaval';
import {
  DISTINCT_ENREDO_SUBTYPES,
  TOTAL_POSSIBLE_ENREDOS,
  collectGlobalUsedEnredoKeys,
  collectGlobalUsedSubjectKeys,
  formatHugeEnredoCount,
  getDivisionEnredoCategoryCounts,
  getSeasonalEnredoPool,
  isTitleAlreadyTaken,
  scaleEnredoBonus,
} from '../data/enredos';
import {
  CARNAVAL_SCHEDULE,
  getCurrentMonthInfo,
  getMonthBlockingReasons,
  getMonthCalendarYear,
  getMonthIndex,
} from '../engine/calendar';
import { applyInflationToCost, getPriceIndex } from '../engine/economy';
import {
  type CouncilElectionDecision,
  PLAYER_CARNAVALESCO_ID,
  canCarnavalescoLeaveSchool,
  computePlayerPresidentialComebackOdds,
  generateCarnavalescoExternalOffers,
  getEffectivePlayerRole,
  isPlayerExecutivePresident,
  isPlayerInCouncilOpposition,
} from '../engine/career';
import { formatQuesitoAvg } from '../engine/carnavalescoHistory';
import { getSchoolPresidentName } from '../engine/council';
import { evaluateParadeSlotProfile } from '../engine/paradeOrder';
import { getSchoolPayroll } from '../engine/market';
import { formatCurrency, formatCurrencyFull } from '../engine/scoring';
import {
  MAX_OPPOSITION_ACTIONS_PER_SEASON,
  OPPOSITION_POSTURE_LABELS,
  PlayerBoardActionType,
} from '../engine/schoolBoard';
import {
  YOUTUBE_TREND_META,
  formatYoutubeViews,
  getSchoolYoutubeRankingEntry,
} from '../engine/youtubeSambaRanking';
import { CarnavalescoHistoryContent } from './CarnavalescoHistoryModal';
import { SchoolAlmanacView } from './SchoolAlmanacView';
import { FinanceAndInfraPanel } from './FinanceAndInfraPanel';
import { SchoolBoardPanel } from './SchoolBoardPanel';
import { SchoolCrest } from './SchoolCrest';
import { SchoolQuadraPanel } from './SchoolQuadraPanel';

export type SchoolSubTab =
  | 'overview'
  | 'quadra'
  | 'diretoria'
  | 'enredo'
  | 'samba'
  | 'barracao'
  | 'finance'
  | 'career';

interface SchoolDashboardProps {
  state: GameState;
  schoolId: string;
  initialSubTab?: SchoolSubTab;
  onSubTabChange?: (tab: SchoolSubTab) => void;
  onChooseEnredo: (schoolId: string, enredo: EnredoOption) => void;
  onChooseSamba: (schoolId: string, samba: SambaCandidate) => void;
  onDelegateSambaToDirector?: (schoolId: string) => void;
  onRerollSamba: (schoolId: string) => void;
  onRotateEnredoPool?: () => void;
  onInvestBarracao: (schoolId: string, target: 'alegorias' | 'fantasias', amount: number, progressGain: number) => void;
  onRunEnsaio: (schoolId: string, cost: number) => void;
  onGoToMarket: () => void;
  onInspectSchool?: (schoolId: string) => void;
  onAdvanceMonth?: () => void;
  onFastForwardToParade?: () => void;
  onStartApuracao: () => void;
  onSwitchManagedSchool: (schoolId: string) => void;
  onResolveElection?: (runForReelection: boolean) => void;
  onResolveImpeachment?: (resignInstead?: boolean) => void;
  onOpenSchoolSelect?: () => void;
  onAcceptCarnavalescoOffer?: (
    schoolId: string,
    offer?: { salary?: number; contractYears?: number }
  ) => void;
  onRespondCarnavalescoRenewal?: (accept: boolean) => void;
  onPayCaixinha?: (schoolId: string) => void;
  onGoToLeagueFund?: () => void;
  onGoToRegulation?: () => void;
  onGoToParadeOrder?: () => void;
  onGoToYoutubeRanking?: () => void;
  onUpgradeInfra?: (schoolId: string, kind: 'barracao' | 'quadra' | 'socio') => void;
  onRespondSponsorProposal?: (proposalId: string, accept: boolean) => void;
  onTakeLoan?: (schoolId: string, bankName: string, amount: number, termYears: number) => void;
  onPayoffLoan?: (schoolId: string, loanId: string) => void;
  onRespondPatronInvite?: (inviteId: string, accept: boolean) => void;
  onBreakPatronTies?: (schoolId: string) => void;
  onUpdateBarracaoPlan?: (patch: {
    alegoriaScale?: 'compacta' | 'padrao' | 'monumental';
    alasCount?: number;
    recommendedSambaId?: string | null;
  }) => void;
  onInspectCarnavalesco?: (proId: string) => void;
  onBoardAction?: (
    schoolId: string,
    action: PlayerBoardActionType,
    preferredProfile?: string
  ) => { ok: boolean; message: string };
  onCouncilOppositionAction?: (
    schoolId: string,
    action: FormerPresidentOppositionActionType
  ) => { ok: boolean; message: string };
  onSendCounselorSuggestion?: (
    schoolId: string,
    suggestionType: CounselorSuggestionType
  ) => { ok: boolean; accepted: boolean; message: string };
  onResolveCouncilElection?: (decision: CouncilElectionDecision) => void;
}

export function SchoolDashboard({
  state,
  schoolId,
  initialSubTab = 'overview',
  onSubTabChange,
  onChooseEnredo,
  onChooseSamba,
  onDelegateSambaToDirector,
  onRerollSamba,
  onRotateEnredoPool,
  onInvestBarracao,
  onRunEnsaio,
  onGoToMarket,
  onInspectSchool,
  onFastForwardToParade,
  onSwitchManagedSchool,
  onResolveElection,
  onResolveImpeachment,
  onOpenSchoolSelect,
  onAcceptCarnavalescoOffer,
  onRespondCarnavalescoRenewal,
  onPayCaixinha,
  onGoToLeagueFund,
  onGoToRegulation,
  onGoToParadeOrder,
  onGoToYoutubeRanking,
  onUpgradeInfra,
  onRespondSponsorProposal,
  onTakeLoan,
  onPayoffLoan,
  onRespondPatronInvite,
  onBreakPatronTies,
  onUpdateBarracaoPlan,
  onInspectCarnavalesco,
  onBoardAction,
  onCouncilOppositionAction,
  onSendCounselorSuggestion,
  onResolveCouncilElection,
}: SchoolDashboardProps) {
  const school = state.schools[schoolId];
  const division = state.divisions[school.divisionId];
  const league = state.leagues[division.leagueId];
  const prep = school.preparation;

  const effectiveRole = getEffectivePlayerRole(state);
  const isPresident = effectiveRole === 'president';
  const isCouncilOpposition = isPlayerInCouncilOpposition(state);
  const isExecutivePresident = isPlayerExecutivePresident(state);
  const isCarnavalesco = effectiveRole === 'carnavalesco';
  const presidency = isPresident ? state.presidency : null;
  const career = isCarnavalesco ? state.carnavalescoCareer : null;
  const presidentName = getSchoolPresidentName(school);
  const formerSeat = school.internalBoard?.deliberativeCouncil.formerPresidentSeat ?? null;
  const councilOppositionActionsLeft =
    formerSeat && formerSeat.isPlayer
      ? Math.max(
          0,
          MAX_OPPOSITION_ACTIONS_PER_SEASON -
            (formerSeat.lastActionYear === state.year
              ? (formerSeat.actionsUsedThisYear?.length ?? 0)
              : 0)
        )
      : 0;

  const carnavalescoOfferBundle = useMemo(() => {
    if (!isCarnavalesco || !career) {
      return { offers: [], visibilityNote: '' };
    }
    if (career.externalOffers && career.externalOffers.length > 0) {
      return {
        offers: career.externalOffers,
        visibilityNote: career.marketVisibilityNote ?? '',
      };
    }
    return generateCarnavalescoExternalOffers(state);
  }, [isCarnavalesco, career, state]);
  const monthBlockers = useMemo(() => getMonthBlockingReasons(state), [state]);

  const [subTab, setInternalSubTab] = useState<SchoolSubTab>(
    isCarnavalesco && initialSubTab === 'finance' ? 'overview' : initialSubTab
  );
  const setSubTab = (next: SchoolSubTab) => {
    const resolved: SchoolSubTab = isCarnavalesco && next === 'finance' ? 'overview' : next;
    setInternalSubTab(resolved);
    onSubTabChange?.(resolved);
  };

  useEffect(() => {
    const resolved: SchoolSubTab =
      isCarnavalesco && initialSubTab === 'finance' ? 'overview' : initialSubTab;
    setInternalSubTab(resolved);
  }, [initialSubTab, isCarnavalesco]);

  const prevPeriodRef = useRef(`${state.year}-${state.week}`);
  useEffect(() => {
    const nextPeriod = `${state.year}-${state.week}`;
    if (prevPeriodRef.current !== nextPeriod) {
      prevPeriodRef.current = nextPeriod;
      setInternalSubTab('overview');
      onSubTabChange?.('overview');
    }
  }, [state.year, state.week, onSubTabChange]);
  const pendingPatronCount = (state.patronInvites ?? []).filter(
    (inv) => inv.schoolId === school.id && inv.status === 'pending'
  ).length;
  const [enredoFilter, setEnredoFilter] = useState<EnredoCategory | 'all'>('all');
  const [customTitle, setCustomTitle] = useState('');
  const [customSynopsis, setCustomSynopsis] = useState('');
  const [customCategory, setCustomCategory] = useState<EnredoCategory>('afro');

  const payroll = useMemo(
    () => getSchoolPayroll(school.id, state.professionals),
    [school.id, state.professionals]
  );

  const staffByRole = useMemo(() => {
    const map: Record<string, typeof state.professionals[string] | undefined> = {};
    const activePlayerCarnHere =
      state.playerRole === 'carnavalesco' &&
      state.playerSchoolId === school.id &&
      Boolean(state.carnavalescoCareer) &&
      !state.carnavalescoCareer?.isDismissed &&
      !state.carnavalescoCareer?.isFreeAgent;
    const playerProId = state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco';

    for (const pro of Object.values(state.professionals)) {
      if (pro.schoolId === school.id) {
        if (pro.role === 'carnavalesco' && activePlayerCarnHere && map.carnavalesco?.id === playerProId) {
          continue;
        }
        map[pro.role] = pro;
      }
    }
    if (activePlayerCarnHere && state.professionals[playerProId]) {
      map.carnavalesco = { ...state.professionals[playerProId], schoolId: school.id };
    }
    return map;
  }, [school.id, state.professionals, state.playerRole, state.playerSchoolId, state.carnavalescoCareer]);

  const avgStaffOverall = useMemo(() => {
    const vals = ALL_STAFF_ROLES.map((r) => staffByRole[r]?.overall ?? 0).filter((v) => v > 0);
    if (vals.length === 0) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }, [staffByRole]);

  const divSchools = useMemo(
    () =>
      Object.values(state.schools)
        .filter((s) => s.divisionId === division.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state.schools, division.id]
  );

  const usedGlobalTitles = useMemo(
    () =>
      collectGlobalUsedEnredoKeys(
        state.schools,
        state.retiredEnredoTitles,
        school.id
      ),
    [state.schools, state.retiredEnredoTitles, school.id]
  );

  const divisionEnredoStats = useMemo(
    () => getDivisionEnredoCategoryCounts(state.schools, division.id, school.id),
    [state.schools, division.id, school.id]
  );

  const seasonalEnredos = useMemo(() => {
    const usedBySchoolIds = new Set((school.enredoHistory ?? []).map((h) => h.enredoId));
    const usedSubjectCtx = collectGlobalUsedSubjectKeys(
      state.schools,
      state.retiredSubjectKeys,
      school.id
    );
    const pool = getSeasonalEnredoPool(
      state.year,
      school.id,
      usedBySchoolIds,
      usedGlobalTitles,
      state.enredoPoolSeed ?? 0,
      4,
      usedSubjectCtx
    );
    if (prep.enredo && !pool.some((e) => e.id === prep.enredo!.id)) {
      return [prep.enredo, ...pool];
    }
    return pool;
  }, [
    state.year,
    state.schools,
    state.retiredSubjectKeys,
    state.enredoPoolSeed,
    school.id,
    school.enredoHistory,
    usedGlobalTitles,
    prep.enredo,
  ]);

  const filteredEnredos = useMemo(() => {
    if (enredoFilter === 'all') return seasonalEnredos;
    return seasonalEnredos.filter((e) => e.category === enredoFilter);
  }, [enredoFilter, seasonalEnredos]);

  const isLocked = state.phase !== 'preparation';
  const monthIdx = getMonthIndex(state);
  const currentMonth = getCurrentMonthInfo(state);

  const canEditEnredo = !isLocked && !isCouncilOpposition && currentMonth.windows.enredo;
  const canEditSamba =
    !isLocked &&
    !isCarnavalesco &&
    !isCouncilOpposition &&
    currentMonth.windows.samba &&
    Boolean(prep.enredo);
  const canEditBarracao =
    !isLocked && !isPresident && !isCouncilOpposition && currentMonth.windows.barracao;
  const canRunEnsaios = !isLocked && !isCouncilOpposition && currentMonth.windows.ensaios;

  // Custos escalonados pela divisão e reajustados pela inflação flutuante
  const priceIndex = getPriceIndex(state);
  const unitCostAlegoria = applyInflationToCost(
    Math.max(12000, Math.round((division.baseBudget * 0.085) / 1000) * 1000),
    priceIndex
  );
  const unitCostFantasia = applyInflationToCost(
    Math.max(10000, Math.round((division.baseBudget * 0.07) / 1000) * 1000),
    priceIndex
  );
  const unitCostEnsaio = applyInflationToCost(
    Math.max(5000, Math.round((division.baseBudget * 0.022) / 1000) * 1000),
    priceIndex
  );

  const paradeSlot = division.paradeOrder.indexOf(school.id) + 1;
  const schoolsPerNight = Math.ceil(division.paradeOrder.length / division.regulation.paradeNights);
  const paradeNight =
    paradeSlot > 0
      ? Math.min(division.regulation.paradeNights, Math.floor((paradeSlot - 1) / schoolsPerNight) + 1)
      : 1;

  const readiness = Math.round(
    (prep.enredo ? 20 : 0) +
      (prep.samba ? 20 : 0) +
      (prep.alegoriasProgress / 100) * 25 +
      (prep.fantasiasProgress / 100) * 25 +
      (Math.min(10, prep.ensaiosCount) / 10) * 10
  );

  const isCustomTitleDuplicate = useMemo(
    () => isTitleAlreadyTaken(customTitle, usedGlobalTitles),
    [customTitle, usedGlobalTitles]
  );

  const handleCreateCustomEnredo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || isCustomTitleDuplicate) return;
    const isSponsored = customCategory === 'patrocinado';
    const custom: EnredoOption = {
      id: `custom_${Date.now()}`,
      title: customTitle.trim(),
      synopsis:
        customSynopsis.trim() ||
        `Enredo autoral desenvolvido pelo departamento cultural da ${school.shortName} para o Carnaval ${state.year}.`,
      category: customCategory,
      subType: 'Autoral Exclusivo',
      potencialEnredo: isSponsored ? 82 : 91,
      potencialVisual: 91,
      potencialComunidade: isSponsored ? 81 : 90,
      sponsorshipBonus: isSponsored ? 1800000 : 0,
      prestigeDelta: isSponsored ? -1 : 1,
    };
    onChooseEnredo(school.id, custom);
    setCustomTitle('');
    setCustomSynopsis('');
    setSubTab('overview');
  };

  const [showAlmanac, setShowAlmanac] = useState(false);

  if (showAlmanac) {
    return (
      <SchoolAlmanacView
        state={state}
        school={school}
        onBack={() => setShowAlmanac(false)}
      />
    );
  }

  const caixinhaObligation = state.divisionFunds?.[school.divisionId]?.obligations[school.id];
  const activeCrisis = school.financialCrisis;
  const showCaixinhaPending =
    !activeCrisis &&
    state.phase === 'preparation' &&
    caixinhaObligation?.status === 'pending' &&
    monthIdx >= 4 &&
    monthIdx <= 6;
  const pendingRegProposal =
    state.phase !== 'apuracao'
      ? (state.pendingRegulationProposals ?? []).find(
          (p) => p.divisionId === school.divisionId && p.year === state.year && p.status === 'pending'
        )
      : undefined;
  const hasOpenParadeDrawWindow =
    state.phase === 'preparation' &&
    state.paradeDrawEvents?.[division.id]?.year === state.year &&
    state.paradeDrawEvents?.[division.id]?.status === 'swap_window_open';
  const activePromotionAdaptation =
    school.promotionAdaptation && !school.promotionAdaptation.settled
      ? school.promotionAdaptation
      : null;
  const playerYoutubeEntry = getSchoolYoutubeRankingEntry(state, school.id);
  const hasAttentionItems =
    Boolean(isPresident && presidency?.impeachmentPending) ||
    Boolean(isPresident && !presidency?.impeachmentPending && presidency?.electionPending) ||
    Boolean(isCouncilOpposition) ||
    Boolean(isPresident && presidency?.canChangeSchool && !isCouncilOpposition) ||
    Boolean(activeCrisis) ||
    showCaixinhaPending ||
    Boolean(pendingRegProposal) ||
    hasOpenParadeDrawWindow ||
    Boolean(activePromotionAdaptation) ||
    Boolean(playerYoutubeEntry) ||
    (state.phase === 'preparation' && monthBlockers.length > 0);

  return (
    <div className="space-y-5">
      {/* Cabeçalho Unificado da Agremiação + KPIs */}
      <section className="overflow-hidden rounded-xl border border-[#222836] bg-[#10131B]">
        {/* Faixa fina de cores oficiais no topo */}
        <div className="flex h-[3px] w-full">
          <div className="flex-1" style={{ backgroundColor: school.colors.primary }} />
          <div className="flex-1" style={{ backgroundColor: school.colors.secondary }} />
          <div className="flex-1" style={{ backgroundColor: school.colors.tertiary }} />
        </div>

        <div className="p-4 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
              <div className="shrink-0">
                <SchoolCrest school={school} size={48} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#98A0B3]">
                  <span className="font-medium text-[#D4AF37]">{league.acronym}</span>
                  <span className="text-[#3B4358]" aria-hidden="true">·</span>
                  <span>{division.name}</span>
                  <span className="text-[#3B4358]" aria-hidden="true">·</span>
                  <span>{school.neighborhood}</span>
                  <span className="text-[#3B4358]" aria-hidden="true">·</span>
                  <span>Fund. {school.foundedYear}</span>
                </div>
                <h1 className="font-display mt-1 text-xl font-semibold tracking-tight text-[#F7F5F0] sm:text-3xl sm:truncate">
                  {school.name}
                </h1>
                <p className="mt-0.5 text-xs text-[#98A0B3]">
                  {school.nickname} · {paradeNight}ª Noite ({paradeSlot}ª a entrar)
                  {onGoToParadeOrder && (
                    <>
                      {' '}
                      <button
                        type="button"
                        onClick={onGoToParadeOrder}
                        className="font-medium text-[#D4AF37] hover:underline cursor-pointer"
                      >
                        Ver ordem na liga →
                      </button>
                    </>
                  )}
                  {isCarnavalesco && career && (
                    <>
                      {' '}·{' '}
                      <span className="text-[#D4AF37]">
                        Carnavalesco(a): {career.name} (OVR {career.overall})
                      </span>{' '}
                      · Pres.: {presidentName}
                    </>
                  )}
                  {isCouncilOpposition && (
                    <>
                      {' '}·{' '}
                      <span className="text-amber-300">
                        Conselheiro de Oposição (até{' '}
                        {presidency?.councilSeatExpiresYear ??
                          formerSeat?.expiresAtElectionYear ??
                          state.year + 3}
                        )
                      </span>{' '}
                      · Pres.: {presidentName}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowAlmanac(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#222836] bg-[#0B0E14] px-3.5 py-2 text-xs font-medium text-[#C6CBD6] transition-colors hover:border-[#D4AF37]/50 hover:text-[#F2D675] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
                Almanaque
              </button>
            </div>
          </div>

          {/* KPIs Financeiros & Força */}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-4 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <div className="text-[11px] text-[#7B849B]">Caixa disponível</div>
              <div
                className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                  school.budget < 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
                title={formatCurrencyFull(school.budget)}
              >
                {formatCurrency(school.budget)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7B849B]">Folha salarial</div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F1EFEA]">
                {formatCurrency(payroll)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7B849B]">Prestígio</div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F1EFEA]">
                {school.prestige}/100
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7B849B]">Comunidade</div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F1EFEA]">
                {school.community}/100
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7B849B]">Média do elenco</div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F2D675]">
                {avgStaffOverall}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7B849B]">Prontidão {state.year}</div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F1EFEA]">
                {readiness}%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Linha do Tempo Compacta da Temporada (Março → Fevereiro) */}
      {state.phase === 'preparation' && (
        <section className="rounded-xl border border-[#222836] bg-[#10131B] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2.5 sm:items-center sm:gap-3 min-w-0">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37] sm:mt-0" />
              <div className="min-w-0 text-xs">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono font-semibold tabular-nums text-[#F2D675]">
                    {currentMonth.fullName}/{getMonthCalendarYear(state.year, currentMonth)}
                  </span>
                  <span className="text-[#3B4358]" aria-hidden="true">·</span>
                  <span className="font-medium text-[#F1EFEA]">
                    Etapa {monthIdx}/12 — {currentMonth.stageLabel}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-[#8C95AA] sm:truncate">{currentMonth.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {currentMonth.suggestedAction === 'market' && !isCarnavalesco && (
                <button
                  type="button"
                  onClick={onGoToMarket}
                  className="rounded-lg border border-[#222836] bg-[#161B26] px-3 py-1.5 text-xs font-medium text-[#F1EFEA] transition-colors hover:border-[#D4AF37]/60 whitespace-nowrap cursor-pointer"
                >
                  {currentMonth.suggestedActionLabel}
                </button>
              )}
              {(currentMonth.suggestedAction === 'enredo' ||
                currentMonth.suggestedAction === 'samba' ||
                currentMonth.suggestedAction === 'barracao') && (
                <button
                  type="button"
                  onClick={() => setSubTab(currentMonth.suggestedAction as typeof subTab)}
                  className="rounded-lg border border-[#222836] bg-[#161B26] px-3 py-1.5 text-xs font-medium text-[#F1EFEA] transition-colors hover:border-[#D4AF37]/60 whitespace-nowrap cursor-pointer"
                >
                  {currentMonth.suggestedActionLabel}
                </button>
              )}
              {monthIdx < 12 && onFastForwardToParade && (
                <button
                  type="button"
                  onClick={onFastForwardToParade}
                  title="Avançar mês a mês automaticamente até Fevereiro (mês dos desfiles)"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#222836] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#98A0B3] transition-colors hover:border-[#3A435B] hover:text-[#F1EFEA] whitespace-nowrap cursor-pointer"
                >
                  <FastForward className="h-3 w-3" />
                  Ir p/ Fev
                </button>
              )}
            </div>
          </div>

          {/* Barra slim dos 12 meses */}
          <div className="mt-3 grid grid-cols-6 gap-1 sm:grid-cols-12">
            {CARNAVAL_SCHEDULE.map((m) => {
              const isPast = m.index < monthIdx;
              const isCurrent = m.index === monthIdx;
              return (
                <div
                  key={m.index}
                  title={`${m.fullName}/${getMonthCalendarYear(state.year, m)} — ${m.stageLabel}: ${m.headline}`}
                  className={`rounded px-1.5 py-1 text-center font-mono text-[10px] font-medium tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                      : isPast
                        ? 'bg-emerald-500/12 text-emerald-300/90'
                        : 'bg-[#0B0E14] text-[#667085]'
                  }`}
                >
                  {m.shortName}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Central Consolidada de Atenção (Alertas urgentes, pendências e votações) */}
      {hasAttentionItems && (
        <section className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-[#2A3142] bg-[#121621] text-xs">
          {isPresident && presidency?.impeachmentPending && (
            <div className="flex flex-col gap-3 bg-red-500/[0.07] px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <div>
                  <span className="font-semibold text-red-300">
                    Impeachment em votação ({state.year}):
                  </span>{' '}
                  <span className="text-[#E6E3DC]">
                    {presidency.impeachmentReason ?? 'crise interna'} · Aprovação{' '}
                    <strong className="font-mono tabular-nums">{presidency.approval}%</strong>{' '}
                    (quórum: 18/30 conselheiros).
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onResolveImpeachment?.(false)}
                  className="rounded-md bg-red-500 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-400 whitespace-nowrap cursor-pointer"
                >
                  Enfrentar Votação
                </button>
                <button
                  type="button"
                  onClick={() => onResolveImpeachment?.(true)}
                  className="rounded-md border border-red-400/40 bg-[#10131B] px-3 py-1.5 text-[11px] font-medium text-red-200 hover:bg-[#1B2030] whitespace-nowrap cursor-pointer"
                >
                  Renunciar
                </button>
              </div>
            </div>
          )}

          {isPresident && !presidency?.impeachmentPending && presidency?.electionPending && (
            <div className="flex flex-col gap-3 bg-[#D4AF37]/[0.07] px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-2.5">
                <Vote className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
                <div>
                  <span className="font-semibold text-[#F2D675]">
                    Eleição Presidencial ({presidency.termStartYear}–{presidency.termEndYear}):
                  </span>{' '}
                  <span className="text-[#E6E3DC]">
                    Urnas abertas na {school.shortName} · Aprovação{' '}
                    <strong className="font-mono tabular-nums">{presidency.approval}%</strong>.
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onResolveElection?.(true)}
                  className="rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
                >
                  Concorrer à Reeleição
                </button>
                <button
                  type="button"
                  onClick={() => onResolveElection?.(false)}
                  className="rounded-md border border-[#D4AF37]/40 bg-[#10131B] px-3 py-1.5 text-[11px] font-medium text-[#F2D675] hover:bg-[#1B2030] whitespace-nowrap cursor-pointer"
                >
                  Encerrar Mandato
                </button>
              </div>
            </div>
          )}

          {isCouncilOpposition && presidency?.councilElectionPending && (() => {
            const comebackOddsPct = computePlayerPresidentialComebackOdds(state, school);
            return (
              <div className="flex flex-col gap-3 bg-amber-500/[0.08] px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-2.5">
                  <Vote className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <div>
                    <span className="font-semibold text-amber-200">
                      Eleição Geral na {school.shortName} ({state.year}) — Presidência &amp; Conselho:
                    </span>{' '}
                    <span className="text-[#E6E3DC]">
                      Você pode lançar chapa contra <strong>{presidentName}</strong> para tentar voltar à Presidência (chance estimada:{' '}
                      <strong className="font-mono tabular-nums text-emerald-300">
                        {comebackOddsPct}%
                      </strong>
                      ), concorrer à cadeira no Conselho Deliberativo (chance:{' '}
                      <strong className="font-mono tabular-nums text-[#F2D675]">
                        {formerSeat?.councilReelectionOddsPct ?? 55}%
                      </strong>
                      ) ou encerrar o ciclo na escola.
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResolveCouncilElection?.('run_president')}
                    className="rounded-md bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
                  >
                    Concorrer à Presidência ({comebackOddsPct}%)
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveCouncilElection?.('run_council')}
                    className="rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
                  >
                    Candidatar-se ao Conselho
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveCouncilElection?.('leave')}
                    className="rounded-md border border-amber-400/40 bg-[#10131B] px-3 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-[#1B2030] whitespace-nowrap cursor-pointer"
                  >
                    Não Concorrer (Sair)
                  </button>
                </div>
              </div>
            );
          })()}

          {isCouncilOpposition && !presidency?.councilElectionPending && (
            <div className="flex flex-col gap-3 bg-[#D4AF37]/[0.06] px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-2.5">
                <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
                <div className="text-[#E6E3DC]">
                  <span className="font-semibold text-[#F2D675]">
                    {presidency?.councilSeatStatus === 'elected_councilor'
                      ? 'Conselheiro Efetivo no Conselho Deliberativo'
                      : 'Conselheiro em Oposição Institucional'}
                    {' '}
                    (próxima eleição em{' '}
                    <span className="font-mono tabular-nums">
                      {presidency?.councilSeatExpiresYear ??
                        formerSeat?.expiresAtElectionYear ??
                        state.year + 3}
                    </span>
                    ):
                  </span>{' '}
                  Somente o Presidente Executivo (<strong>{presidentName}</strong>) executa contratações,
                  enredo, barracão e finanças. Você atua no Conselho ({councilOppositionActionsLeft}/
                  {MAX_OPPOSITION_ACTIONS_PER_SEASON} votos/fiscalizações), envia sugestões formais ao
                  Presidente Executivo e poderá concorrer de volta à Presidência na próxima eleição.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSubTab('diretoria')}
                  className="rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
                >
                  Conselho &amp; Sugestões
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSchoolSelect?.()}
                  className="rounded-md border border-[#D4AF37]/40 bg-[#10131B] px-3 py-1.5 text-[11px] font-medium text-[#F2D675] hover:bg-[#1B2030] whitespace-nowrap cursor-pointer"
                >
                  Escolher Nova Escola
                </button>
              </div>
            </div>
          )}

          {isPresident && presidency?.canChangeSchool && !isCouncilOpposition && (
            <div className="flex flex-col gap-3 bg-[#D4AF37]/[0.07] px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="text-[#E6E3DC]">
                <span className="font-semibold text-[#F2D675]">
                  Fim da gestão na {school.shortName}:
                </span>{' '}
                {presidency.lastEvent?.summary ??
                  'Você já pode escolher uma nova agremiação para presidir.'}
              </div>
              <button
                type="button"
                onClick={() => onOpenSchoolSelect?.()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#D4AF37] px-3.5 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Escolher Nova Escola
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {state.phase === 'preparation' && monthBlockers.length > 0 && (
            <div className="flex flex-col gap-2.5 bg-amber-500/[0.06] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-amber-100">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <strong className="font-semibold text-amber-200">
                    Pendência obrigatória para avançar o mês:
                  </strong>{' '}
                  {monthBlockers.map((b) => b.reason).join(' · ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const t = monthBlockers[0].target;
                  if (t === 'market') onGoToMarket();
                  else setSubTab(t);
                }}
                className="rounded-md bg-amber-400 px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {monthBlockers[0].target === 'market' ? 'Ir ao Mercado →' : 'Resolver agora →'}
              </button>
            </div>
          )}

          {activePromotionAdaptation && (
            <div className="flex flex-col gap-2 bg-sky-500/[0.05] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-[#D8DDE8]">
                <strong className="font-semibold text-sky-300">
                  Adaptação ao {activePromotionAdaptation.toDivisionName} ({activePromotionAdaptation.toLeagueAcronym}):
                </strong>{' '}
                Após subir do {activePromotionAdaptation.fromDivisionName}, a escola iniciou o ciclo com{' '}
                <span className="font-mono tabular-nums text-amber-300">
                  −{activePromotionAdaptation.prestigeLoss} prestígio
                </span>{' '}
                ·{' '}
                <span className="font-mono tabular-nums text-amber-300">
                  −{activePromotionAdaptation.influenceLoss} influência
                </span>{' '}
                · relação com a cúpula em{' '}
                <span className="font-mono tabular-nums text-[#F2D675]">
                  {activePromotionAdaptation.presRelAfter}/100
                </span>
                . Feche na metade de cima ou mantenha-se no grupo para reconquistar moral política.
              </div>
              {onGoToRegulation && (
                <button
                  type="button"
                  onClick={onGoToRegulation}
                  className="rounded-md border border-sky-400/35 bg-[#10131B] px-3 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-[#1B2030] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Diplomacia da Liga →
                </button>
              )}
            </div>
          )}

          {(activeCrisis || showCaixinhaPending) && (
            <div
              className={`flex flex-col gap-2.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between ${
                activeCrisis && !activeCrisis.settled ? 'bg-red-500/[0.06]' : ''
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    activeCrisis && !activeCrisis.settled ? 'text-red-400' : 'text-amber-400'
                  }`}
                />
                <div className="text-[#E6E3DC]">
                  {activeCrisis ? (
                    <>
                      <strong className="font-semibold text-red-300">
                        {activeCrisis.settled
                          ? 'Crise atenuada (caixinha regularizada):'
                          : `Crise financeira — Multa ${formatCurrency(activeCrisis.fineAmount)}:`}
                      </strong>{' '}
                      Barracão com atraso de <strong>-{activeCrisis.barracaoDelayPct}%</strong> no
                      desenvolvimento.
                    </>
                  ) : (
                    <>
                      <strong className="font-semibold text-amber-200">
                        Caixinha da {league.acronym} pendente:
                      </strong>{' '}
                      cota de{' '}
                      <strong className="font-mono tabular-nums">
                        {formatCurrency(
                          caixinhaObligation
                            ? Math.max(0, caixinhaObligation.amountDue - caixinhaObligation.amountPaid)
                            : 0
                        )}
                      </strong>{' '}
                      vence em <strong>Agosto</strong>.
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {caixinhaObligation &&
                  caixinhaObligation.status !== 'paid' &&
                  isExecutivePresident &&
                  state.phase === 'preparation' &&
                  onPayCaixinha && (
                    <button
                      type="button"
                      disabled={
                        school.budget <
                        Math.max(0, caixinhaObligation.amountDue - caixinhaObligation.amountPaid)
                      }
                      onClick={() => onPayCaixinha(school.id)}
                      className="rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      {caixinhaObligation.status === 'defaulted' ? 'Regularizar' : 'Quitar'} (
                      {formatCurrency(
                        Math.max(0, caixinhaObligation.amountDue - caixinhaObligation.amountPaid)
                      )}
                      )
                    </button>
                  )}
                {onGoToLeagueFund && (
                  <button
                    type="button"
                    onClick={onGoToLeagueFund}
                    className="rounded-md border border-white/15 px-2.5 py-1.5 text-[11px] font-medium text-[#C6CBD6] hover:bg-white/[0.06] whitespace-nowrap cursor-pointer"
                  >
                    Ver Caixinha
                  </button>
                )}
              </div>
            </div>
          )}

          {pendingRegProposal && (
            <div className="flex flex-col gap-2.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Vote className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
                <div className="text-[#E6E3DC]">
                  <strong className="font-semibold text-[#F2D675]">
                    Votação na {league.acronym}:
                  </strong>{' '}
                  <strong>{pendingRegProposal.proposerSchoolName}</strong> propôs{' '}
                  <em>&ldquo;{pendingRegProposal.title}&rdquo;</em>.
                </div>
              </div>
              {onGoToRegulation && (
                <button
                  type="button"
                  onClick={onGoToRegulation}
                  className="shrink-0 rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
                >
                  Ler e Votar →
                </button>
              )}
            </div>
          )}
          {hasOpenParadeDrawWindow && (
            <div className="flex flex-col gap-2.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
                <div className="text-[#E6E3DC]">
                  <strong className="font-semibold text-[#F2D675]">
                    Sorteio de Abril aberto ({division.shortName}):
                  </strong>{' '}
                  Janela de trocas estratégicas de posição ativa na aba Ordem dos Desfiles da liga.
                </div>
              </div>
              {onGoToParadeOrder && (
                <button
                  type="button"
                  onClick={onGoToParadeOrder}
                  className="shrink-0 rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
                >
                  Abrir Ordem dos Desfiles →
                </button>
              )}
            </div>
          )}
          {playerYoutubeEntry && (
            <div className="flex flex-col gap-2.5 bg-rose-500/[0.05] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <div className="text-[#E6E3DC]">
                  <strong className="font-semibold text-rose-300">
                    Ranking YouTube de Janeiro ({division.shortName}):
                  </strong>{' '}
                  A {school.shortName} ficou em{' '}
                  <strong className="font-mono tabular-nums text-[#F2D675]">
                    {playerYoutubeEntry.rank}º lugar
                  </strong>{' '}
                  com{' '}
                  <strong className="font-mono tabular-nums">
                    {formatYoutubeViews(playerYoutubeEntry.views)}
                  </strong>{' '}
                  plays ({YOUTUBE_TREND_META[playerYoutubeEntry.trendTag].label}
                  {playerYoutubeEntry.paradeSambaBoost !== 0
                    ? ` · ${
                        playerYoutubeEntry.paradeSambaBoost > 0 ? '+' : ''
                      }${playerYoutubeEntry.paradeSambaBoost.toFixed(2).replace('.', ',')} pts na avenida`
                    : ''}
                  ).
                </div>
              </div>
              {onGoToYoutubeRanking && (
                <button
                  type="button"
                  onClick={onGoToYoutubeRanking}
                  className="shrink-0 rounded-md border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap cursor-pointer"
                >
                  Ver Ranking YouTube →
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Sub-navegação limpa da Agremiação */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#222836] no-scrollbar">
        {[
          { id: 'overview', label: 'Visão Geral', badge: '', icon: Users },
          { id: 'quadra', label: 'Quadra', badge: '', icon: Building2 },
          { id: 'diretoria', label: 'Diretoria', badge: '', icon: Landmark },
          {
            id: 'enredo',
            label: 'Enredo',
            badge: prep.enredo ? '✓' : monthIdx >= 3 ? '!' : '',
            icon: ScrollText,
          },
          {
            id: 'samba',
            label: 'Samba',
            badge: prep.samba ? '✓' : monthIdx >= 5 ? '!' : '',
            icon: Music,
          },
          {
            id: 'barracao',
            label: 'Barracão',
            badge: '',
            icon: Paintbrush,
          },
          ...(!isCarnavalesco
            ? [
                {
                  id: 'finance',
                  label: 'Finanças',
                  badge: (() => {
                    const sponsorPropsCount = (state.sponsorProposals ?? []).filter(
                      (p) => p.schoolId === school.id && p.status === 'pending' && p.year === state.year
                    ).length;
                    const totalAlerts = pendingPatronCount + sponsorPropsCount;
                    return totalAlerts > 0 ? String(totalAlerts) : '';
                  })(),
                  icon: Coins,
                },
              ]
            : []),
          { id: 'career', label: 'Carreira', badge: '', icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-[#D4AF37] text-[#F2D675]'
                  : 'border-transparent text-[#98A0B3] hover:text-[#F1EFEA]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    tab.badge === '✓'
                      ? 'text-emerald-400'
                      : tab.badge === '!'
                        ? 'text-amber-300'
                        : 'text-[#F2D675]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ABA: QUADRA DA ESCOLA */}
      {subTab === 'quadra' && (
        <SchoolQuadraPanel
          state={state}
          schoolId={school.id}
          readOnly={isCarnavalesco || isCouncilOpposition || isLocked}
          onUpgradeInfra={onUpgradeInfra}
          onGoToFinance={!isCarnavalesco ? () => setSubTab('finance') : undefined}
        />
      )}

      {/* ABA: DIRETORIA INTERNA (VICE, EXECUTIVA, CONSELHO, SECRETARIA) */}
      {subTab === 'diretoria' && (
        <SchoolBoardPanel
          state={state}
          schoolId={school.id}
          readOnly={isCarnavalesco || isLocked}
          onBoardAction={isCouncilOpposition ? undefined : onBoardAction}
          onCouncilOppositionAction={onCouncilOppositionAction}
          onSendCounselorSuggestion={onSendCounselorSuggestion}
        />
      )}

      {/* ABA: VISÃO GERAL */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Coluna 1-2: Checklist + Elenco */}
          <div className="space-y-6 lg:col-span-2">
            {/* Resumo do Projeto do Ano */}
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:p-6">
              <h2 className="text-base font-semibold text-[#F1EFEA]">
                Projeto Carnaval {state.year}
              </h2>
              <div className="mt-4 divide-y divide-white/6">
                <div className="flex flex-col items-start gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0 w-full sm:w-auto">
                    <div className="text-xs text-[#98A0B3]">Enredo oficial</div>
                    <div className="mt-0.5 text-sm font-medium text-[#F1EFEA] sm:truncate">
                      {prep.enredo ? prep.enredo.title : 'Ainda não definido'}
                    </div>
                    {prep.enredo && (
                      <div className="mt-0.5 text-xs text-[#7B849B]">
                        {ENREDO_CATEGORY_LABELS[prep.enredo.category]} · Potencial{' '}
                        {prep.enredo.potencialEnredo} / Visual {prep.enredo.potencialVisual} /
                        Comunidade {prep.enredo.potencialComunidade}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab('enredo')}
                    className="min-h-[36px] rounded-md border border-[#252B3B] px-3 py-1.5 text-xs font-medium text-[#F1EFEA] hover:border-[#D4AF37] hover:text-[#F2D675] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {prep.enredo ? 'Ver / Alterar' : 'Escolher'}
                  </button>
                </div>

                <div className="flex flex-col items-start gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0 w-full sm:w-auto">
                    <div className="text-xs text-[#98A0B3]">Samba-Enredo campeão</div>
                    <div className="mt-0.5 text-sm font-medium text-[#F1EFEA] sm:truncate">
                      {prep.samba ? prep.samba.composers : 'Final de disputa pendente (3 parcerias)'}
                    </div>
                    {prep.samba && (
                      <div className="mt-0.5 font-mono text-xs tabular-nums text-[#7B849B]">
                        Melodia {prep.samba.melodia} · Letra {prep.samba.letra} · Quadra{' '}
                        {prep.samba.empolgacaoQuadra}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab('samba')}
                    className="min-h-[36px] rounded-md border border-[#252B3B] px-3 py-1.5 text-xs font-medium text-[#F1EFEA] hover:border-[#D4AF37] hover:text-[#F2D675] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {prep.samba ? 'Ver Samba' : 'Votar Final'}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-3">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#98A0B3]">Alegorias</span>
                      <span className="font-mono tabular-nums text-[#F1EFEA]">
                        {prep.alegoriasProgress}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1C2130]">
                      <div
                        className="h-full bg-[#D4AF37] transition-all"
                        style={{ width: `${prep.alegoriasProgress}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#98A0B3]">Fantasias</span>
                      <span className="font-mono tabular-nums text-[#F1EFEA]">
                        {prep.fantasiasProgress}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1C2130]">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${prep.fantasiasProgress}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#98A0B3]">Ensaios Técnicos</span>
                      <span className="font-mono tabular-nums text-[#F1EFEA]">
                        {prep.ensaiosCount}/12
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1C2130]">
                      <div
                        className="h-full bg-sky-500 transition-all"
                        style={{ width: `${(prep.ensaiosCount / 12) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSubTab('barracao')}
                  className="text-xs font-medium text-[#D4AF37] hover:underline cursor-pointer"
                >
                  Ir para o barracão e ensaios →
                </button>
              </div>
            </div>

            {/* Elenco de Segmentos */}
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#F1EFEA]">
                    Elenco Oficial de Segmentos
                  </h2>
                  {isCarnavalesco && (
                    <p className="mt-0.5 text-xs text-[#98A0B3]">
                      Contratações exclusivas do presidente {presidentName}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onGoToMarket}
                  className="text-xs font-medium text-[#D4AF37] hover:underline cursor-pointer"
                >
                  {isCarnavalesco
                    ? 'Consultar mercado →'
                    : 'Abrir mercado de transferências →'}
                </button>
              </div>
              <div className="mt-4 overflow-x-auto touch-scroll-x">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#252B3B] text-xs text-[#98A0B3]">
                      <th className="py-2 pr-4 font-medium">Cargo</th>
                      <th className="py-2 pr-4 font-medium">Profissional</th>
                      <th className="py-2 px-3 text-right font-medium">Nota</th>
                      <th className="py-2 px-3 text-right font-medium">Contrato</th>
                      <th className="py-2 pl-3 text-right font-medium">Salário/ano</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {ALL_STAFF_ROLES.map((role) => {
                      const pro = staffByRole[role];
                      return (
                        <tr key={role} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 pr-4 text-xs text-[#98A0B3] whitespace-nowrap">
                            {STAFF_ROLE_LABELS[role]}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-[#F1EFEA]">
                            {pro ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span>
                                  {pro.name}
                                  {pro.affinitySchoolIds.includes(school.id) && (
                                    <span className="ml-2 text-xs text-[#D4AF37]">· Ídolo</span>
                                  )}
                                </span>
                                {role === 'carnavalesco' && onInspectCarnavalesco && (
                                  <button
                                    type="button"
                                    onClick={() => onInspectCarnavalesco(pro.id)}
                                    className="inline-flex items-center gap-1 rounded border border-[#252B3B] bg-[#0B0E14] px-2 py-0.5 text-[11px] font-medium text-[#D4AF37] transition-colors hover:border-[#D4AF37] hover:text-[#F2D675] cursor-pointer"
                                  >
                                    <History className="h-3 w-3" />
                                    Histórico
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-red-400">Cargo vago</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#F2D675]">
                            {pro ? pro.overall : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-[#98A0B3]">
                            {pro ? `${pro.contractYears}a` : '—'}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono text-xs tabular-nums text-[#C6CBD6]">
                            {pro ? formatCurrency(pro.salary) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Coluna 3: Mandato / Carreira, Ordem de Desfile e Boletim de Notícias */}
          <div className="space-y-6">
            {isCouncilOpposition && presidency && (
              <div className="rounded-xl border border-amber-400/30 bg-[#11141C] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#F1EFEA]">
                    <Landmark className="h-4 w-4 text-amber-300" />
                    Assento no Conselho
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-amber-300">
                    até {presidency.councilSeatExpiresYear ?? formerSeat?.expiresAtElectionYear ?? state.year + 3}
                  </span>
                </div>

                <div className="text-xs text-[#98A0B3]">
                  Presidente atual: <strong className="text-[#F1EFEA]">{presidentName}</strong>
                  {' · '}
                  <span className="text-amber-300">
                    {presidency.councilSeatStatus === 'elected_councilor'
                      ? 'Conselheiro Efetivo'
                      : 'Assento Temporário'}
                  </span>
                </div>

                {formerSeat && (
                  <>
                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#98A0B3]">Influência na Oposição</span>
                        <span className="font-mono font-semibold tabular-nums text-[#F2D675]">
                          {formerSeat.oppositionInfluence}/100
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1C2130]">
                        <div
                          className="h-full bg-amber-400 transition-all"
                          style={{ width: `${formerSeat.oppositionInfluence}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/6 pt-2.5 text-xs text-[#98A0B3]">
                      <span>Postura: {OPPOSITION_POSTURE_LABELS[formerSeat.posture].label}</span>
                      <span className="font-mono tabular-nums text-[#F2D675]">
                        Reeleição {formerSeat.councilReelectionOddsPct}%
                      </span>
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSubTab('diretoria')}
                    className="flex-1 rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
                  >
                    Abrir Conselho ({councilOppositionActionsLeft}/{MAX_OPPOSITION_ACTIONS_PER_SEASON})
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSchoolSelect?.()}
                    className="rounded-md border border-[#252B3B] bg-[#0B0E14] px-3 py-1.5 text-[11px] font-medium text-[#C6CBD6] hover:border-[#D4AF37]/50 hover:text-[#F2D675] whitespace-nowrap cursor-pointer"
                  >
                    Trocar Escola
                  </button>
                </div>

                {presidency.lastEvent && (
                  <p className="rounded-lg bg-[#0B0E14] px-3 py-2 text-[11px] leading-relaxed text-[#C6CBD6]">
                    {presidency.lastEvent.summary}
                  </p>
                )}
              </div>
            )}

            {isExecutivePresident && presidency && (
              <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#F1EFEA]">
                    <Crown className="h-4 w-4 text-[#D4AF37]" />
                    Mandato Presidencial
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-[#D4AF37]">
                    {presidency.termStartYear}–{presidency.termEndYear}
                  </span>
                </div>

                <div className="mt-3">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#98A0B3]">Aprovação na quadra</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        presidency.approval <= 35
                          ? 'text-red-400'
                          : presidency.approval >= 70
                            ? 'text-emerald-400'
                            : 'text-[#F2D675]'
                      }`}
                    >
                      {presidency.approval}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1C2130]">
                    <div
                      className={`h-full transition-all ${
                        presidency.approval <= 35
                          ? 'bg-red-500'
                          : presidency.approval >= 70
                            ? 'bg-emerald-500'
                            : 'bg-[#D4AF37]'
                      }`}
                      style={{ width: `${presidency.approval}%` }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-2.5 text-xs text-[#98A0B3]">
                  <span>
                    {state.year >= presidency.termEndYear
                      ? 'Ano eleitoral'
                      : `Eleição em ${presidency.termEndYear}`}
                  </span>
                  <span className="font-mono tabular-nums">
                    {presidency.reElections}{' '}
                    {presidency.reElections === 1 ? 'reeleição' : 'reeleições'}
                  </span>
                </div>

                {formerSeat && !formerSeat.isPlayer && (
                  <div className="mt-3 rounded-lg border border-amber-400/25 bg-[#0B0E14] px-3 py-2 text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-300">
                        Oposição no Conselho: {formerSeat.personName}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSubTab('diretoria')}
                        className="text-[#F2D675] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Ver →
                      </button>
                    </div>
                    <div className="text-[#98A0B3]">
                      {OPPOSITION_POSTURE_LABELS[formerSeat.posture].label} · Assento até Eleição{' '}
                      <span className="font-mono tabular-nums">
                        {formerSeat.expiresAtElectionYear}
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-2.5 flex items-start gap-1.5 text-[11px] text-[#7B849B]">
                  <Lock className="mt-0.5 h-3 w-3 shrink-0 text-[#7B849B]" />
                  <span>
                    Troca de escola liberada apenas após eleição interna ou impeachment.
                  </span>
                </div>

                {presidency.lastEvent && (
                  <p className="mt-2.5 rounded-lg bg-[#0B0E14] px-3 py-2 text-[11px] leading-relaxed text-[#C6CBD6]">
                    {presidency.lastEvent.summary}
                  </p>
                )}
              </div>
            )}

            {isCarnavalesco && career && (() => {
              const marketVis = career.marketVisibility ?? career.reputation ?? career.overall;
              const visTrend = career.visibilityTrend ?? 'estavel';
              const visTrendLabel =
                visTrend === 'em_alta'
                  ? 'Em alta'
                  : visTrend === 'em_baixa'
                    ? 'Em baixa'
                    : 'Estável';
              const visTrendColor =
                visTrend === 'em_alta'
                  ? 'text-emerald-400'
                  : visTrend === 'em_baixa'
                    ? 'text-rose-400'
                    : 'text-[#98A0B3]';

              return (
              <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#F1EFEA]">
                    <Palette className="h-4 w-4 text-[#D4AF37]" />
                    Carreira Artística
                  </h2>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#F2D675]">
                    OVR {career.overall}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#C6CBD6]">{career.name}</span>
                  <span className={`text-[11px] font-medium ${visTrendColor}`}>
                    {visTrendLabel}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2.5 border-t border-white/6 pt-3 text-xs">
                  <div>
                    <div className="text-[11px] text-[#98A0B3]">Salário anual</div>
                    <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#F1EFEA]">
                      {formatCurrency(career.salary)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#98A0B3]">Visibilidade</div>
                    <div className={`mt-0.5 font-mono font-semibold tabular-nums ${visTrendColor}`}>
                      {marketVis}/100
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#98A0B3]">Títulos (Esp.)</div>
                    <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#F2D675]">
                      {career.titles}
                    </div>
                  </div>
                </div>

                {(career.isDismissed || career.isFreeAgent) && (
                  <div
                    className={`mt-3 rounded-lg border bg-[#0B0E14] p-3 text-xs space-y-1.5 ${
                      career.dismissedType === 'contextual'
                        ? 'border-amber-400/40'
                        : career.isDismissed
                          ? 'border-rose-500/40'
                          : 'border-white/12'
                    }`}
                  >
                    <div
                      className={`font-semibold ${
                        career.dismissedType === 'contextual'
                          ? 'text-amber-300'
                          : career.isDismissed
                            ? 'text-rose-300'
                            : 'text-[#F2D675]'
                      }`}
                    >
                      {career.dismissedType === 'contextual'
                        ? 'Demissão surpreendente · Decisão política/contextual'
                        : career.isDismissed
                          ? 'Desligado da escola · Ciclo encerrado'
                          : 'Livre no mercado · Sem contrato'}
                    </div>
                    {(career.dismissedReason || career.renewalOutcomeNote) && (
                      <p className="text-[11px] leading-relaxed text-[#C6CBD6]">
                        {career.dismissedReason ?? career.renewalOutcomeNote}
                      </p>
                    )}
                    <p className="text-[11px] text-[#98A0B3]">
                      Assine com uma das agremiações interessadas abaixo antes de iniciar a próxima temporada.
                    </p>
                  </div>
                )}

                {career.enredoObligation && !career.isDismissed && (
                  <div className="mt-3 rounded-lg border border-[#D4AF37]/30 bg-[#0B0E14] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F2D675]">
                        Obrigação de Enredo ({career.enredoObligation.year})
                      </span>
                      <span
                        className={`font-semibold text-[11px] ${
                          career.enredoObligation.status === 'fulfilled'
                            ? 'text-emerald-400'
                            : career.enredoObligation.status === 'missed'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {career.enredoObligation.status === 'fulfilled'
                          ? 'Cumprida'
                          : career.enredoObligation.status === 'missed'
                            ? 'Descumprida'
                            : 'Em aberto'}
                      </span>
                    </div>
                    <div className="font-medium text-[#F1EFEA]">
                      {career.enredoObligation.title}
                    </div>
                    <p className="text-[11px] text-[#98A0B3]">
                      {career.enredoObligation.description}
                    </p>
                  </div>
                )}

                {career.pendingRenewalOffer?.status === 'pending' && (
                  <div className="mt-3 rounded-lg border border-emerald-500/35 bg-[#0B0E14] p-3.5 text-xs space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-emerald-300">
                        Proposta de Renovação · {career.pendingRenewalOffer.year}
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#F2D675]">
                        {career.pendingRenewalOffer.contractYears}{' '}
                        {career.pendingRenewalOffer.contractYears === 1 ? 'ano' : 'anos'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#C6CBD6]">
                      {career.pendingRenewalOffer.rationale}
                    </p>
                    <div className="grid grid-cols-2 gap-2 border-t border-white/6 pt-2 text-[11px]">
                      <div>
                        <div className="text-[#7B849B]">Salário proposto</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#F1EFEA]">
                          {formatCurrency(career.pendingRenewalOffer.proposedSalary)}
                          {career.pendingRenewalOffer.salaryDeltaPct !== 0 && (
                            <span
                              className={`ml-1 text-[10px] ${
                                career.pendingRenewalOffer.salaryDeltaPct > 0
                                  ? 'text-emerald-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              ({career.pendingRenewalOffer.salaryDeltaPct > 0 ? '+' : ''}
                              {career.pendingRenewalOffer.salaryDeltaPct}%)
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#7B849B]">Critério da diretoria</div>
                        <div className="mt-0.5 font-medium text-[#F2D675]">
                          {career.pendingRenewalOffer.basis === 'both'
                            ? 'Resultado + Quesitos'
                            : career.pendingRenewalOffer.basis === 'overall_result'
                              ? 'Resultado geral'
                              : 'Notas dos seus quesitos'}
                        </div>
                      </div>
                    </div>
                    <div className="rounded bg-[#11141C] px-2.5 py-1.5 font-mono text-[10px] tabular-nums text-[#98A0B3]">
                      {career.pendingRenewalOffer.overallRank}º/{career.pendingRenewalOffer.totalSchools} ·{' '}
                      {career.pendingRenewalOffer.quesitoSummary}
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onRespondCarnavalescoRenewal?.(true)}
                        className="flex-1 rounded-md bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-[#090B10] transition-colors hover:bg-emerald-400 cursor-pointer"
                      >
                        Aceitar renovação
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondCarnavalescoRenewal?.(false)}
                        className="rounded-md border border-[#252B3B] bg-[#11141C] px-3 py-1.5 text-[11px] font-medium text-[#C6CBD6] transition-colors hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
                      >
                        Recusar
                      </button>
                    </div>
                  </div>
                )}

                {!career.isDismissed &&
                  !career.isFreeAgent &&
                  (!career.pendingRenewalOffer || career.pendingRenewalOffer.status !== 'pending') &&
                  career.renewalOutcomeNote && (
                    <div className="mt-3 rounded-lg border border-white/8 bg-[#0B0E14] px-3 py-2 text-[11px] leading-relaxed text-[#C6CBD6]">
                      {career.renewalOutcomeNote}
                    </div>
                  )}

                {carnavalescoOfferBundle.offers.length > 0 && (() => {
                  const playerLeaveCheck = canCarnavalescoLeaveSchool(state, null, career);
                  const offerSignLocked = !playerLeaveCheck.allowed;
                  return (
                  <div className="mt-4 border-t border-white/6 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#F1EFEA]">
                        Propostas de outras escolas
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[#7B849B]">
                        {carnavalescoOfferBundle.offers.length}
                      </span>
                    </div>
                    {offerSignLocked && (
                      <div className="mt-2 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-snug text-amber-200">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>
                          Vínculo ativo até {career.contractEndYear}: você só poderá assinar com outra escola após o fim da apuração ou o término do contrato.
                        </span>
                      </div>
                    )}
                    {carnavalescoOfferBundle.visibilityNote && (
                      <p className="mt-1 text-[11px] leading-relaxed text-[#98A0B3]">
                        {carnavalescoOfferBundle.visibilityNote}
                      </p>
                    )}
                    <div className="mt-2.5 max-h-72 space-y-2 overflow-y-auto pr-1">
                      {carnavalescoOfferBundle.offers.map((offer) => {
                        const offerSchool = state.schools[offer.schoolId];
                        if (!offerSchool) return null;
                        const tierLabel =
                          offer.tierTag === 'gigante'
                            ? 'Gigante'
                            : offer.tierTag === 'ascensao'
                              ? 'Em ascensão'
                              : offer.tierTag === 'reconstrucao'
                                ? 'Reconstrução'
                                : 'Projeto estável';
                        const tierTone =
                          offer.tierTag === 'gigante'
                            ? 'text-[#F2D675]'
                            : offer.tierTag === 'ascensao'
                              ? 'text-emerald-400'
                              : offer.tierTag === 'reconstrucao'
                                ? 'text-amber-300'
                                : 'text-[#98A0B3]';

                        return (
                          <div
                            key={offer.id}
                            className="rounded-md border border-white/8 bg-[#0B0E14] px-2.5 py-2 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <SchoolCrest school={offerSchool} size={20} />
                                <div className="min-w-0">
                                  <div
                                    onDoubleClick={() => onInspectSchool?.(offerSchool.id)}
                                    title="Clique duas vezes para inspecionar a escola"
                                    className="truncate font-medium text-[#F1EFEA] cursor-pointer hover:text-[#F2D675]"
                                  >
                                    {offerSchool.shortName}
                                  </div>
                                  <div className="truncate text-[10px] text-[#7B849B]">
                                    {offer.divisionName} · PREST {offer.prestige} ·{' '}
                                    <span className={tierTone}>{tierLabel}</span>
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={state.phase === 'apuracao' || offerSignLocked}
                                onClick={() =>
                                  onAcceptCarnavalescoOffer?.(offer.schoolId, {
                                    salary: offer.offeredSalary,
                                    contractYears: offer.contractYears,
                                  })
                                }
                                title={
                                  offerSignLocked
                                    ? 'Disponível somente após o fim da apuração ou término contratual'
                                    : undefined
                                }
                                className="rounded border border-[#D4AF37]/50 px-2 py-1 text-[11px] font-medium text-[#F2D675] hover:bg-[#D4AF37] hover:text-[#090B10] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {offerSignLocked ? 'Bloqueado' : 'Assinar'}
                              </button>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-white/5 pt-1.5 font-mono text-[10px] tabular-nums text-[#C6CBD6]">
                              <span>
                                {formatCurrency(offer.offeredSalary)}/ano
                                {offer.salaryDeltaPct !== 0 && (
                                  <span
                                    className={`ml-1 ${
                                      offer.salaryDeltaPct > 0
                                        ? 'text-emerald-400'
                                        : 'text-amber-300'
                                    }`}
                                  >
                                    ({offer.salaryDeltaPct > 0 ? '+' : ''}
                                    {offer.salaryDeltaPct}%)
                                  </span>
                                )}
                              </span>
                              <span className="text-[#98A0B3]">
                                {offer.contractYears}{' '}
                                {offer.contractYears === 1 ? 'ano' : 'anos'}
                              </span>
                            </div>
                            <p className="mt-1 text-[10px] leading-snug text-[#7B849B]">
                              {offer.pitch}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  );
                })()}
              </div>
              );
            })()}

            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#F1EFEA]">
                    Posição no Desfile · {division.shortName}
                  </h2>
                  <p className="mt-1 text-xs text-[#98A0B3]">
                    {paradeNight}ª Noite · {paradeSlot}ª a entrar ({division.paradeOrder.length} escolas ·{' '}
                    {division.regulation.paradeNights}{' '}
                    {division.regulation.paradeNights === 1 ? 'noite' : 'noites'})
                  </p>
                </div>
                {onGoToParadeOrder && (
                  <button
                    type="button"
                    onClick={onGoToParadeOrder}
                    className="shrink-0 rounded-md border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-2.5 py-1.5 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/18 whitespace-nowrap cursor-pointer"
                  >
                    Grade completa →
                  </button>
                )}
              </div>
              {paradeSlot > 0 && (() => {
                const myImpact = evaluateParadeSlotProfile(
                  paradeSlot - 1,
                  division.paradeOrder.length,
                  division.regulation.paradeNights,
                  school,
                  state.professionals
                );
                const impactColor =
                  myImpact.verdict === 'vantagem'
                    ? 'text-emerald-400'
                    : myImpact.verdict === 'desvantagem'
                      ? 'text-amber-400'
                      : 'text-[#C6CBD6]';
                return (
                  <div className="mt-3 rounded-lg border border-[#222836] bg-[#0B0E14] p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-semibold ${impactColor}`}>
                        {myImpact.shortLabel}
                      </span>
                      <span className={`font-mono font-semibold tabular-nums ${impactColor}`}>
                        Impacto {myImpact.fitScore >= 0 ? `+${myImpact.fitScore}` : myImpact.fitScore}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#98A0B3]">
                      {myImpact.explanation}
                    </p>
                    <p className="text-[11px] text-[#7B849B]">
                      {state.paradeDrawEvents?.[division.id]?.year === state.year
                        ? 'Sorteio de Abril realizado · Gerencie trocas na aba Ordem dos Desfiles da liga.'
                        : monthIdx < 2
                          ? 'Sorteio oficial ocorre em Abril · A grade completa fica em Informações da Liga.'
                          : 'Consulte a grade oficial de todas as noites em Informações da Liga.'}
                    </p>
                  </div>
                );
              })()}
            </div>

            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
              <h2 className="text-base font-semibold text-[#F1EFEA]">Bastidores do Samba</h2>
              <div className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-1">
                {state.news.slice(0, 8).map((item, idx) => (
                  <div key={`${item.id}_${idx}`} className="border-b border-white/6 pb-3 last:border-b-0 last:pb-0">
                    <div className="text-[11px] text-[#D4AF37]">
                      {item.city} · {item.year}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-[#F1EFEA]">
                      {item.headline}
                    </div>
                    <div className="mt-0.5 text-xs text-[#98A0B3]">{item.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA: ESCOLHA DE ENREDO */}
      {subTab === 'enredo' && (
        <div className="space-y-6">
          {isCarnavalesco && career?.enredoObligation && (
            <div
              className={`rounded-xl border p-4 text-xs space-y-1.5 ${
                career.enredoObligation.status === 'fulfilled'
                  ? 'border-emerald-500/40 bg-emerald-500/[0.07]'
                  : career.enredoObligation.status === 'missed'
                    ? 'border-rose-500/40 bg-rose-500/[0.07]'
                    : 'border-[#D4AF37]/45 bg-[#D4AF37]/[0.07]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#F2D675]">
                  Obrigação Anual do Carnavalesco · {career.enredoObligation.title}
                </span>
                <span
                  className={`font-semibold ${
                    career.enredoObligation.status === 'fulfilled'
                      ? 'text-emerald-300'
                      : career.enredoObligation.status === 'missed'
                        ? 'text-rose-300'
                        : 'text-amber-300'
                  }`}
                >
                  {career.enredoObligation.status === 'fulfilled'
                    ? 'Meta cumprida (+reputação)'
                    : career.enredoObligation.status === 'missed'
                      ? 'Meta descumprida (-reputação)'
                      : 'Prazo: Junho · Renova a cada Carnaval'}
                </span>
              </div>
              <p className="text-[#D8DDE8]">{career.enredoObligation.description}</p>
              {career.enredoObligation.requiredCategory && (
                <p className="text-[11px] text-[#98A0B3]">
                  Categoria exigida:{' '}
                  <strong className="text-[#F1EFEA]">
                    {ENREDO_CATEGORY_LABELS[career.enredoObligation.requiredCategory]}
                  </strong>
                  {career.enredoObligation.minQuality
                    ? ` · Potencial mínimo: ${career.enredoObligation.minQuality}`
                    : ''}
                </p>
              )}
            </div>
          )}
          {!isPresident && (
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEnredoFilter('all')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    enredoFilter === 'all'
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'bg-[#11141C] text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  Todos ({seasonalEnredos.length})
                </button>
                {(Object.keys(ENREDO_CATEGORY_LABELS) as EnredoCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setEnredoFilter(cat)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      enredoFilter === cat
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'bg-[#11141C] text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    {ENREDO_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              {canEditEnredo && onRotateEnredoPool && (
                <button
                  type="button"
                  onClick={onRotateEnredoPool}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-1.5 text-xs font-medium text-[#C6CBD6] hover:border-[#D4AF37] hover:text-[#F2D675] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Renovar Pauta de Enredos
                </button>
              )}
            </div>
          )}

          {!isLocked && !canEditEnredo && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/[0.07] px-4 py-3 text-xs text-[#D8DDE8]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
              <div>
                {monthIdx < 3 ? (
                  <>
                    <span className="font-semibold text-[#F2D675]">Abertura em Maio · </span>
                    {isPresident
                      ? `Em ${currentMonth.fullName} o foco é o mercado de segmentos. Ao virar para Maio, o(a) carnavalesco(a) contratado(a) (${staffByRole.carnavalesco?.name ?? 'Comissão de Carnaval'}) imporá automaticamente seu enredo autoral — e você poderá sobrepô-lo com um Enredo próprio se desejar.`
                      : `Em ${currentMonth.fullName} o foco é o mercado de segmentos. Avance o calendário até Maio para definir oficialmente o enredo de ${state.year}.`}
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-[#F2D675]">Prazo de enredo encerrado · </span>
                    O enredo foi fechado em Outubro para a produção do barracão e ensaios.
                  </>
                )}
              </div>
            </div>
          )}

          {/* No Modo Presidente: Carnavalesco impõe automaticamente o enredo autoral; Presidente pode impor Enredo próprio abaixo */}
          {isPresident ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-[#D4AF37]">
                      {prep.enredoImposedBy?.role === 'president'
                        ? 'Enredo Próprio da Presidência'
                        : 'Autonomia Artística do Carnavalesco'}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-[#F1EFEA]">
                      {prep.enredo
                        ? prep.enredo.title
                        : 'Aguardando abertura de Maio para o carnavalesco impor o enredo autoral'}
                    </h3>
                  </div>
                  {prep.enredo && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#F2D675]">
                      {ENREDO_CATEGORY_LABELS[prep.enredo.category]}
                    </span>
                  )}
                </div>

                {prep.enredo ? (
                  <>
                    <p className="mt-2 text-xs leading-relaxed text-[#C6CBD6]">
                      {prep.enredo.synopsis}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-6 border-t border-white/6 pt-3 font-mono text-xs tabular-nums text-[#C6CBD6]">
                      <span>
                        Enredo <strong className="text-[#F1EFEA]">{prep.enredo.potencialEnredo}</strong>
                      </span>
                      <span>
                        Visual <strong className="text-[#F1EFEA]">{prep.enredo.potencialVisual}</strong>
                      </span>
                      <span>
                        Chão <strong className="text-[#F1EFEA]">{prep.enredo.potencialComunidade}</strong>
                      </span>
                      {scaleEnredoBonus(prep.enredo, division.tier) > 0 && (
                        <span className="text-emerald-400">
                          +{formatCurrency(scaleEnredoBonus(prep.enredo, division.tier))}
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-[#98A0B3]">
                      {prep.enredoImposedBy?.rationale ??
                        `Enredo autoral conduzido por ${staffByRole.carnavalesco?.name ?? 'Comissão de Carnaval'}.`}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs leading-relaxed text-[#98A0B3]">
                    No modo Presidente, o(a) carnavalesco(a) titular (
                    <strong className="text-[#F1EFEA]">
                      {staffByRole.carnavalesco?.name ?? 'Comissão de Carnaval'}
                    </strong>
                    ) impõe automaticamente seu enredo autoral assim que abre Maio. Caso queira
                    intervir, você poderá impor um Enredo próprio no formulário abaixo.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              <p className="text-xs text-[#98A0B3]">
                Pauta rotativa do Carnaval {state.year} ·{' '}
                <span
                  title={`${TOTAL_POSSIBLE_ENREDOS.toLocaleString('pt-BR')} combinações únicas de títulos`}
                  className="font-mono font-semibold text-[#F2D675]"
                >
                  {formatHugeEnredoCount(TOTAL_POSSIBLE_ENREDOS)}
                </span>{' '}
                enredos inéditos em{' '}
                <strong className="text-[#E6E3DC]">{DISTINCT_ENREDO_SUBTYPES.length} vertentes temáticas</strong> ·{' '}
                <span className="font-mono text-[#C6CBD6]">
                  {usedGlobalTitles.size.toLocaleString('pt-BR')}
                </span>{' '}
                temas antigos ou já usados por outras escolas bloqueados automaticamente.
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredEnredos.map((enr) => {
                  const selected = prep.enredo?.id === enr.id;
                  const bonus = scaleEnredoBonus(enr, division.tier);
                  const catInDiv = divisionEnredoStats.counts[enr.category] ?? 0;
                  const isFreshInDiv = divisionEnredoStats.totalAssigned >= 3 && catInDiv === 0;
                  const isCrowdedInDiv =
                    divisionEnredoStats.divisionSize > 0 &&
                    catInDiv >= Math.max(4, Math.ceil(divisionEnredoStats.divisionSize * 0.4));
                  return (
                    <div
                      key={enr.id}
                      className={`flex flex-col justify-between rounded-xl border p-5 ${
                        selected
                          ? 'border-[#D4AF37] bg-[#D4AF37]/8'
                          : 'border-[#252B3B] bg-[#11141C]'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-[#98A0B3]">
                          <span className="text-[#D4AF37]">
                            {ENREDO_CATEGORY_LABELS[enr.category]}
                            {enr.subType ? ` · ${enr.subType}` : ''}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isFreshInDiv && (
                              <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Inédito no grupo
                              </span>
                            )}
                            {isCrowdedInDiv && (
                              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                Saturado ({catInDiv})
                              </span>
                            )}
                            {bonus > 0 && (
                              <span className="font-mono tabular-nums text-emerald-400">
                                +{formatCurrency(bonus)}
                              </span>
                            )}
                          </div>
                        </div>
                        <h3 className="mt-2 text-base font-semibold text-[#F1EFEA]">{enr.title}</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#98A0B3]">
                          {enr.synopsis}
                        </p>
                      </div>

                      <div className="mt-4 border-t border-white/6 pt-3">
                        <div className="flex items-center justify-between font-mono text-xs tabular-nums text-[#C6CBD6]">
                          <span>Enredo {enr.potencialEnredo}</span>
                          <span>Visual {enr.potencialVisual}</span>
                          <span>Chão {enr.potencialComunidade}</span>
                        </div>
                        <button
                          type="button"
                          disabled={!canEditEnredo || selected}
                          onClick={() => onChooseEnredo(school.id, enr)}
                          className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                            selected
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-[#1D2230] text-[#F1EFEA] hover:bg-[#D4AF37] hover:text-[#090B10] disabled:opacity-40'
                          }`}
                        >
                          {selected ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> Enredo Oficial
                            </>
                          ) : !canEditEnredo && monthIdx < 3 ? (
                            'Abre em Maio'
                          ) : (
                            'Definir como Enredo'
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Criar Enredo próprio */}
          {canEditEnredo && (
            <form
              onSubmit={handleCreateCustomEnredo}
              className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F1EFEA]">
                <Plus className="h-4 w-4 text-[#D4AF37]" />
                Criar Enredo próprio
              </h3>
              {isPresident && (
                <p className="mt-1 text-xs text-[#98A0B3]">
                  Como Presidente, você pode intervir e impor seu próprio enredo, substituindo o
                  enredo autoral proposto pelo(a) carnavalesco(a).
                </p>
              )}
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Título do enredo..."
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] placeholder:text-[#737B8F] focus:border-[#D4AF37] focus:outline-none md:col-span-2"
                />
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as EnredoCategory)}
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                >
                  {(Object.keys(ENREDO_CATEGORY_LABELS) as EnredoCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {ENREDO_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={customSynopsis}
                  onChange={(e) => setCustomSynopsis(e.target.value)}
                  placeholder="Sinopse breve (opcional)..."
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] placeholder:text-[#737B8F] focus:border-[#D4AF37] focus:outline-none md:col-span-2"
                />
                <button
                  type="submit"
                  disabled={!customTitle.trim() || isCustomTitleDuplicate}
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isPresident ? 'Impor Enredo próprio' : 'Lançar Enredo'}
                </button>
              </div>
              {isCustomTitleDuplicate && (
                <p className="mt-2.5 text-xs font-medium text-amber-300">
                  Este título já foi utilizado em um Carnaval anterior ou por outra agremiação.
                  Escolha um título inédito para manter a rotatividade oficial da liga.
                </p>
              )}
            </form>
          )}
        </div>
      )}

      {/* ABA: DISPUTA DE SAMBA-ENREDO */}
      {subTab === 'samba' && (() => {
        const hiredDirector = staffByRole.diretor_carnaval;
        return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F1EFEA]">
                Final da Disputa de Samba-Enredo {state.year}
              </h2>
              <p className="text-xs text-[#98A0B3]">
                {prep.enredo
                  ? `Tema: "${prep.enredo.title}"`
                  : 'Escolha uma das 3 parcerias finalistas da quadra.'}
              </p>
            </div>
            {canEditSamba && (
              <div className="flex flex-wrap items-center gap-2">
                {onDelegateSambaToDirector && prep.sambaCandidates.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onDelegateSambaToDirector(school.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#D4AF37]/12 px-3 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/22 cursor-pointer"
                  >
                    <Music className="h-3.5 w-3.5" />
                    Delegar a {hiredDirector?.name ?? 'Diretor de Carnaval'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRerollSamba(school.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-xs font-medium text-[#C6CBD6] hover:border-[#D4AF37] hover:text-[#F2D675] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Encomendar Novas Parcerias
                </button>
              </div>
            )}
          </div>

          {!isLocked && !isCarnavalesco && canEditSamba && !prep.samba && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#252B3B] bg-[#11141C] px-4 py-3 text-xs text-[#C6CBD6]">
              <Music className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
              <div>
                <span className="font-semibold text-[#F1EFEA]">
                  Autonomia do Diretor de Carnaval ({hiredDirector ? `${hiredDirector.name} · OVR ${hiredDirector.overall}` : 'Comissão Interina'}):{' '}
                </span>
                Se você não consagrar diretamente o samba campeão até o encerramento de Outubro,{' '}
                <strong className="text-[#F2D675]">{hiredDirector?.name ?? 'o Diretor de Carnaval'}</strong>{' '}
                fará a escolha automaticamente ao entrar em Novembro, avaliando o perfil do enredo, a
                qualidade técnica das obras e a disputa interna da quadra.
              </div>
            </div>
          )}

          {prep.sambaChosenByDirector && prep.samba && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.08] px-4 py-3 text-xs text-emerald-100">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <div className="font-semibold text-emerald-300">
                  {prep.sambaChosenByDirector.isAutomatic
                    ? `Escolha automática do Diretor de Carnaval (${prep.sambaChosenByDirector.directorName} · OVR ${prep.sambaChosenByDirector.directorOverall})`
                    : `Decisão delegada ao Diretor de Carnaval (${prep.sambaChosenByDirector.directorName} · OVR ${prep.sambaChosenByDirector.directorOverall})`}
                </div>
                <p className="mt-0.5 text-emerald-100/90">{prep.sambaChosenByDirector.rationale}</p>
              </div>
            </div>
          )}

          {playerYoutubeEntry && (
            <div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-[#121622] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-300">
                    <PlayCircle className="h-3.5 w-3.5" />
                    Desempenho no YouTube (Janeiro/{state.year})
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#F2D675]">
                    {playerYoutubeEntry.rank}º no {division.shortName}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${YOUTUBE_TREND_META[playerYoutubeEntry.trendTag].badgeClass}`}
                  >
                    {YOUTUBE_TREND_META[playerYoutubeEntry.trendTag].label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[#D8DDE8]">
                  <span>{formatYoutubeViews(playerYoutubeEntry.views)} plays</span>
                  <span>·</span>
                  <span>{formatYoutubeViews(playerYoutubeEntry.likes)} curtidas</span>
                  <span>·</span>
                  <span>Replay {playerYoutubeEntry.replayRatePct}%</span>
                  <span>·</span>
                  <span
                    className={
                      playerYoutubeEntry.paradeSambaBoost > 0
                        ? 'text-emerald-300'
                        : playerYoutubeEntry.paradeSambaBoost < 0
                          ? 'text-rose-300'
                          : 'text-[#98A0B3]'
                    }
                  >
                    Avenida:{' '}
                    {playerYoutubeEntry.paradeSambaBoost > 0
                      ? `+${playerYoutubeEntry.paradeSambaBoost.toFixed(2).replace('.', ',')} pts`
                      : playerYoutubeEntry.paradeSambaBoost < 0
                        ? `${playerYoutubeEntry.paradeSambaBoost.toFixed(2).replace('.', ',')} pts`
                        : 'Neutro'}
                  </span>
                </div>
                <p className="text-[11px] text-[#98A0B3]">{playerYoutubeEntry.analystVerdict}</p>
              </div>
              {onGoToYoutubeRanking && (
                <button
                  type="button"
                  onClick={onGoToYoutubeRanking}
                  className="shrink-0 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap cursor-pointer"
                >
                  Abrir Ranking Completo →
                </button>
              )}
            </div>
          )}

          {!isLocked && isCarnavalesco && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/[0.07] px-4 py-3 text-xs text-[#D8DDE8]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
              <div>
                <span className="font-semibold text-[#F2D675]">
                  Decisão exclusiva da Presidência / Diretoria de Carnaval ·{' '}
                </span>
                No modo Carnavalesco, apenas o presidente <strong className="text-[#F1EFEA]">{presidentName}</strong>{' '}
                ou o Diretor de Carnaval consagram o samba-enredo oficial (em Outubro). Você pode
                recomendar abaixo a parceria que melhor casa com o seu projeto visual.
              </div>
            </div>
          )}

          {!isLocked && !isCarnavalesco && !canEditSamba && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/[0.07] px-4 py-3 text-xs text-[#D8DDE8]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
              <div>
                {monthIdx < 5 ? (
                  <>
                    <span className="font-semibold text-[#F2D675]">Disputa abre em Julho · </span>
                    As eliminatórias de samba-enredo acontecem de Julho a Outubro, após o lançamento
                    da sinopse (Maio–Junho).
                  </>
                ) : !prep.enredo && monthIdx <= 8 ? (
                  <>
                    <span className="font-semibold text-[#F2D675]">Defina o enredo primeiro · </span>
                    Escolha o enredo oficial na aba{' '}
                    <button
                      type="button"
                      onClick={() => setSubTab('enredo')}
                      className="font-semibold text-[#F2D675] underline cursor-pointer"
                    >
                      Enredo
                    </button>{' '}
                    para liberar a votação das parcerias.
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-[#F2D675]">Disputa encerrada · </span>
                    O samba-enredo oficial foi consagrado na final de Outubro.
                  </>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {prep.sambaCandidates.map((cand, idx) => {
              const selected = prep.samba?.id === cand.id;
              const isRecommended =
                isCarnavalesco && career?.barracaoPlan?.recommendedSambaId === cand.id;
              const inflatedSupportCost = applyInflationToCost(cand.custoApoio, priceIndex, 1000);
              return (
                <div
                  key={cand.id}
                  className={`flex flex-col justify-between rounded-xl border p-5 ${
                    selected
                      ? 'border-[#D4AF37] bg-[#D4AF37]/8'
                      : isRecommended
                        ? 'border-sky-400/50 bg-sky-500/[0.06]'
                        : 'border-[#252B3B] bg-[#11141C]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#98A0B3]">
                      <span className="font-semibold text-[#D4AF37]">Samba {idx + 1}</span>
                      <span className="font-mono tabular-nums">
                        Apoio: {formatCurrency(inflatedSupportCost)}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-[#F1EFEA]">{cand.composers}</h3>
                    <blockquote className="mt-3 rounded-lg bg-[#0B0E14] p-3 text-xs italic leading-relaxed text-[#C6CBD6]">
                      "{cand.excerpt}"
                    </blockquote>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-white/6 pt-3 text-xs">
                    {[
                      { label: 'Melodia', val: cand.melodia },
                      { label: 'Letra / Poesia', val: cand.letra },
                      { label: 'Empolgação na Quadra', val: cand.empolgacaoQuadra },
                    ].map((metric) => (
                      <div key={metric.label} className="flex items-center justify-between">
                        <span className="text-[#98A0B3]">{metric.label}</span>
                        <span className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                          {metric.val}/99
                        </span>
                      </div>
                    ))}
                    {isCarnavalesco ? (
                      selected ? (
                        <div className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300">
                          <Check className="h-3.5 w-3.5" /> Escolhido pela Diretoria
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isLocked || !onUpdateBarracaoPlan}
                          onClick={() => onUpdateBarracaoPlan?.({ recommendedSambaId: cand.id })}
                          className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                            isRecommended
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-[#1D2230] text-[#F1EFEA] hover:bg-sky-500/25 hover:text-sky-200'
                          }`}
                        >
                          {isRecommended
                            ? 'Recomendado ao Presidente ✓'
                            : 'Recomendar ao Presidente'}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={!canEditSamba || selected}
                        onClick={() => onChooseSamba(school.id, cand)}
                        className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                          selected
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-[#1D2230] text-[#F1EFEA] hover:bg-[#D4AF37] hover:text-[#090B10] disabled:opacity-40'
                        }`}
                      >
                        {selected ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Samba Campeão
                          </>
                        ) : !canEditSamba && monthIdx < 5 ? (
                          'Abre em Julho'
                        ) : !prep.enredo ? (
                          'Defina o Enredo antes'
                        ) : (
                          'Consagrar Samba Campeão'
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        );
      })()}

      {/* ABA: BARRACÃO E ENSAIOS */}
      {subTab === 'barracao' && (() => {
        const hiredCarnavalesco = staffByRole.carnavalesco;
        return (
        <div className="space-y-4">
          {isPresident && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/[0.07] px-4 py-3 text-xs text-[#D8DDE8]">
              <Paintbrush className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
              <div>
                <span className="font-semibold text-[#F2D675]">
                  Barracão gerido exclusivamente pelo Carnavalesco Autônomo ·{' '}
                </span>
                {hiredCarnavalesco ? (
                  <>
                    <strong className="text-[#F1EFEA]">{hiredCarnavalesco.name}</strong> (OVR{' '}
                    {hiredCarnavalesco.overall}) comanda a construção de alegorias e fantasias
                    automaticamente a cada mês conforme o orçamento disponível. Como presidente, você
                    garante o caixa, a infraestrutura e os ensaios de rua/técnicos.
                  </>
                ) : (
                  <>
                    Sua escola está sem carnavalesco contratado! Contrate um profissional no{' '}
                    <button
                      type="button"
                      onClick={onGoToMarket}
                      className="font-semibold text-[#F2D675] underline cursor-pointer"
                    >
                      Mercado de Segmentos
                    </button>{' '}
                    para acelerar a produção de alegorias e fantasias.
                  </>
                )}
              </div>
            </div>
          )}

          {!isLocked && !isPresident && (!canEditBarracao || !canRunEnsaios) && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/[0.07] px-4 py-3 text-xs text-[#D8DDE8]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F2D675]" />
              <div>
                {!canEditBarracao ? (
                  <>
                    <span className="font-semibold text-[#F2D675]">Barracão abre em Agosto · </span>
                    A produção de alegorias e fantasias inicia em Agosto (e os ensaios técnicos/rua
                    em Outubro). A cada mês ativo, sua equipe também gera avanço orgânico automático.
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-[#F2D675]">Ensaios abrem em Outubro · </span>
                    O barracão já está a todo vapor! Os ensaios de rua e técnicos liberam em Outubro,
                    junto com a final de samba-enredo.
                  </>
                )}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Alegorias */}
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F1EFEA]">Alegorias e Adereços</h3>
              <span className="font-mono text-lg font-semibold tabular-nums text-[#D4AF37]">
                {prep.alegoriasProgress}%
              </span>
            </div>
            <p className="mt-1 text-xs text-[#98A0B3]">
              Chassi, ferragem, escultura, iluminação LED e acabamento dos carros alegóricos. Reduz
              risco de alegoria apagada na pista.
            </p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#1C2130]">
              <div
                className="h-full bg-[#D4AF37] transition-all"
                style={{ width: `${prep.alegoriasProgress}%` }}
              />
            </div>

            {isPresident ? (
              <div className="mt-5 rounded-lg border border-[#252B3B] bg-[#0D1017] p-3.5 text-xs text-[#98A0B3]">
                <div className="font-semibold text-[#F1EFEA]">Produção autônoma do barracão</div>
                <p className="mt-1 leading-relaxed">
                  {hiredCarnavalesco
                    ? `${hiredCarnavalesco.name} conduz a entrega das alegorias mês a mês (Agosto–Fevereiro).`
                    : 'Sem carnavalesco no barracão: avanço reduzido até contratação no Mercado.'}
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  disabled={!canEditBarracao || prep.alegoriasProgress >= 100}
                  onClick={() => onInvestBarracao(school.id, 'alegorias', unitCostAlegoria, 20)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#252B3B] bg-[#171B26] px-4 py-2.5 text-xs font-medium text-[#F1EFEA] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                >
                  <span>{!canEditBarracao ? 'Abre em Agosto' : 'Avançar +20% (Lote padrão)'}</span>
                  <span className="font-mono tabular-nums text-[#F2D675]">
                    {formatCurrency(unitCostAlegoria)}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!canEditBarracao || prep.alegoriasProgress >= 100}
                  onClick={() =>
                    onInvestBarracao(
                      school.id,
                      'alegorias',
                      Math.round(unitCostAlegoria * ((100 - prep.alegoriasProgress) / 20)),
                      100 - prep.alegoriasProgress
                    )
                  }
                  className="flex w-full items-center justify-between rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
                >
                  <span>Concluir 100%</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(
                      Math.round(unitCostAlegoria * ((100 - prep.alegoriasProgress) / 20))
                    )}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Fantasias */}
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F1EFEA]">Ateliê de Fantasias</h3>
              <span className="font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {prep.fantasiasProgress}%
              </span>
            </div>
            <p className="mt-1 text-xs text-[#98A0B3]">
              Pilotos, alas de comunidade, baianas, velha guarda, bateria e destaques de luxo.
              Impacta Fantasias e leitura de Enredo.
            </p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#1C2130]">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${prep.fantasiasProgress}%` }}
              />
            </div>
            {isPresident ? (
              <div className="mt-5 rounded-lg border border-[#252B3B] bg-[#0D1017] p-3.5 text-xs text-[#98A0B3]">
                <div className="font-semibold text-[#F1EFEA]">Ateliê sob comando do Carnavalesco</div>
                <p className="mt-1 leading-relaxed">
                  {hiredCarnavalesco
                    ? `${hiredCarnavalesco.name} coordena a confecção das alas e pilotos automaticamente.`
                    : 'Contrate um carnavalesco para destravar o ritmo do ateliê.'}
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  disabled={!canEditBarracao || prep.fantasiasProgress >= 100}
                  onClick={() => onInvestBarracao(school.id, 'fantasias', unitCostFantasia, 20)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#252B3B] bg-[#171B26] px-4 py-2.5 text-xs font-medium text-[#F1EFEA] hover:border-emerald-400 disabled:opacity-40 cursor-pointer"
                >
                  <span>{!canEditBarracao ? 'Abre em Agosto' : 'Avançar +20% (Ateliê)'}</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {formatCurrency(unitCostFantasia)}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!canEditBarracao || prep.fantasiasProgress >= 100}
                  onClick={() =>
                    onInvestBarracao(
                      school.id,
                      'fantasias',
                      Math.round(unitCostFantasia * ((100 - prep.fantasiasProgress) / 20)),
                      100 - prep.fantasiasProgress
                    )
                  }
                  className="flex w-full items-center justify-between rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
                >
                  <span>Concluir 100%</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(
                      Math.round(unitCostFantasia * ((100 - prep.fantasiasProgress) / 20))
                    )}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Ensaios Técnicos */}
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F1EFEA]">Ensaios de Rua e Técnicos</h3>
              <span className="font-mono text-lg font-semibold tabular-nums text-sky-400">
                {prep.ensaiosCount}/12
              </span>
            </div>
            <p className="mt-1 text-xs text-[#98A0B3]">
              Fortalece Harmonia, Evolução, Bateria e reduz drasticamente o risco de estouro de tempo
              ou buracos na avenida.
            </p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#1C2130]">
              <div
                className="h-full bg-sky-500 transition-all"
                style={{ width: `${(prep.ensaiosCount / 12) * 100}%` }}
              />
            </div>
            <div className="mt-5 space-y-2">
              <button
                type="button"
                disabled={!canRunEnsaios || prep.ensaiosCount >= 12}
                onClick={() => onRunEnsaio(school.id, unitCostEnsaio)}
                className="flex w-full items-center justify-between rounded-lg border border-[#252B3B] bg-[#171B26] px-4 py-2.5 text-xs font-medium text-[#F1EFEA] hover:border-sky-400 disabled:opacity-40 cursor-pointer"
              >
                <span>{!canRunEnsaios ? 'Abre em Outubro' : 'Realizar +1 Ensaio Técnico'}</span>
                <span className="font-mono tabular-nums text-sky-400">
                  {formatCurrency(unitCostEnsaio)}
                </span>
              </button>
              <button
                type="button"
                disabled={!canRunEnsaios || prep.ensaiosCount >= 12}
                onClick={() => {
                  const rem = Math.min(4, 12 - prep.ensaiosCount);
                  for (let i = 0; i < rem; i++) {
                    onRunEnsaio(school.id, unitCostEnsaio);
                  }
                }}
                className="flex w-full items-center justify-between rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-40 cursor-pointer"
              >
                <span>Pacote +{Math.min(4, 12 - prep.ensaiosCount)} Ensaios</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(unitCostEnsaio * Math.min(4, 12 - prep.ensaiosCount))}
                </span>
              </button>
            </div>
          </div>
        </div>
          {isCarnavalesco && career && onUpdateBarracaoPlan && (
            <div className="mt-6 rounded-xl border border-[#D4AF37]/30 bg-[#11141C] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F2D675]">
                    Projeto Artístico do Barracão · {career.name}
                  </h3>
                  <p className="text-xs text-[#98A0B3]">
                    Defina o porte plástico e o total de alas de acordo com o orçamento da {school.shortName}.
                  </p>
                </div>
                <div className="flex gap-3 text-xs">
                  <span className="rounded-md border border-[#252B3B] bg-[#0D1017] px-2.5 py-1 text-[#C6CBD6]">
                    Reputação: <strong className="text-[#F2D675]">{career.reputation ?? career.overall}/100</strong>
                  </span>
                  <span className="rounded-md border border-[#252B3B] bg-[#0D1017] px-2.5 py-1 text-[#C6CBD6]">
                    Comunidade: <strong className="text-emerald-400">{career.communityApproval ?? 72}/100</strong>
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3.5">
                  <div className="text-[#98A0B3] mb-1.5">Porte das Alegorias</div>
                  <select
                    value={career.barracaoPlan?.alegoriaScale ?? 'padrao'}
                    onChange={(e) =>
                      onUpdateBarracaoPlan({
                        alegoriaScale: e.target.value as 'compacta' | 'padrao' | 'monumental',
                      })
                    }
                    className="w-full rounded border border-[#252B3B] bg-[#11141C] px-2.5 py-1.5 text-xs text-[#F1EFEA]"
                  >
                    <option value="compacta">Compacta (econômica)</option>
                    <option value="padrao">Padrão Oficial</option>
                    <option value="monumental">Monumental (alto custo)</option>
                  </select>
                </div>
                <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3.5">
                  <div className="flex justify-between text-[#98A0B3]">
                    <span>Total de Alas</span>
                    <strong className="font-mono text-[#F7F5F0]">
                      {career.barracaoPlan?.alasCount ?? 22} alas
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={34}
                    step={2}
                    value={career.barracaoPlan?.alasCount ?? 22}
                    onChange={(e) => onUpdateBarracaoPlan({ alasCount: Number(e.target.value) })}
                    className="mt-2 w-full accent-[#D4AF37]"
                  />
                </div>
              </div>
              {(career.curriculum?.length ?? 0) > 0 && (
                <div className="pt-2 border-t border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="text-xs font-semibold text-[#C6CBD6]">
                      Currículo Oficial (Histórico RJ / SP)
                    </div>
                    {onInspectCarnavalesco && (
                      <button
                        type="button"
                        onClick={() =>
                          onInspectCarnavalesco(career.proId ?? PLAYER_CARNAVALESCO_ID)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D4AF37] hover:text-[#F2D675] cursor-pointer"
                      >
                        <History className="h-3 w-3" />
                        Ver dossiê completo (notas e títulos) →
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">
                    {career.curriculum!.map((cv) => (
                      <div
                        key={`${cv.year}_${cv.schoolId}`}
                        className="flex items-center justify-between gap-2 rounded bg-[#0D1017] px-3 py-1.5"
                      >
                        <span className="min-w-0 truncate">
                          <strong className="font-mono text-[#F2D675]">{cv.year}</strong> · {cv.city} ·{' '}
                          <strong className="text-[#F7F5F0]">{cv.schoolName}</strong> ({cv.divisionName}) — &ldquo;{cv.enredoTitle}&rdquo;
                        </span>
                        <span className="font-mono text-[#C6CBD6] shrink-0 text-[11px] tabular-nums">
                          {cv.rank}º/{cv.totalSchools}
                          {cv.quesitosAvgTenths !== undefined && (
                            <span className="ml-1.5 text-[#D4AF37]">
                              · Média {formatQuesitoAvg(cv.quesitosAvgTenths)}
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        );
      })()}

      {subTab === 'finance' &&
        !isCarnavalesco &&
        onUpgradeInfra &&
        onTakeLoan &&
        onPayoffLoan &&
        onRespondPatronInvite &&
        onBreakPatronTies && (
          <FinanceAndInfraPanel
            state={state}
            school={school}
            division={division}
            canManage={!isLocked && isExecutivePresident}
            onUpgradeInfra={(kind) => onUpgradeInfra(school.id, kind)}
            onRespondSponsorProposal={onRespondSponsorProposal}
            onTakeLoan={(bank, amount, yrs) => onTakeLoan(school.id, bank, amount, yrs)}
            onPayoffLoan={(loanId) => onPayoffLoan(school.id, loanId)}
            onRespondPatronInvite={onRespondPatronInvite}
            onBreakPatronTies={() => onBreakPatronTies(school.id)}
          />
        )}

      {/* ABA: CARREIRA (FUNÇÕES ESTRITAMENTE SEPARADAS) */}
      {subTab === 'career' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-2">
            <div className="text-xs font-semibold text-[#D4AF37]">
              Carreira Oficial · Funções Separadas
            </div>
            <h3 className="font-display text-lg font-semibold text-[#F7F5F0]">
              {isPresident ? 'Trajetória como Presidente de Escola' : 'Trajetória como Carnavalesco(a)'}
            </h3>
            <p className="text-xs text-[#98A0B3]">
              Os cargos de Presidente e Carnavalesco são independentes e só podem ser escolhidos ao
              iniciar uma nova partida do zero.
            </p>
          </div>

          {isCarnavalesco && (() => {
            const playerPro =
              state.professionals[career?.proId ?? PLAYER_CARNAVALESCO_ID];
            if (!playerPro) return null;
            return (
              <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:p-5">
                <CarnavalescoHistoryContent
                  state={state}
                  professional={playerPro}
                  compactHeader
                />
              </div>
            );
          })()}

          {isCarnavalesco && career && (career.enredoObligationHistory?.length ?? 0) > 0 && (
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
              <h4 className="text-sm font-semibold text-[#F7F5F0]">
                Histórico de Obrigações de Enredo
              </h4>
              <div className="mt-3 space-y-2 text-xs">
                {career.enredoObligationHistory!.map((ob) => (
                  <div
                    key={ob.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/6 bg-[#0D1017] px-3 py-2"
                  >
                    <div>
                      <span className="font-mono text-[#F2D675]">{ob.year}</span> ·{' '}
                      <strong className="text-[#F1EFEA]">{ob.title}</strong>
                      <span className="ml-1.5 text-[#98A0B3]">— {ob.description}</span>
                    </div>
                    <span
                      className={`shrink-0 font-semibold ${
                        ob.status === 'fulfilled'
                          ? 'text-emerald-400'
                          : ob.status === 'missed'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {ob.status === 'fulfilled'
                        ? 'Cumprida'
                        : ob.status === 'missed'
                          ? 'Descumprida'
                          : 'Pendente'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Histórico do Personagem */}
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
            <h4 className="text-sm font-semibold text-[#F7F5F0]">
              Histórico do Seu Personagem
            </h4>
            {(state.characterHistory?.length ?? 0) > 0 ? (
              <div className="mt-3 space-y-2 max-h-72 overflow-y-auto text-xs">
                {state.characterHistory!.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-white/6 bg-[#0D1017] p-3"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-[#F2D675]">
                        {ev.year} · {ev.city} · {ev.schoolName}
                      </span>
                      <span className="uppercase text-[10px] text-[#98A0B3]">
                        {ev.role === 'president' ? 'Presidente' : 'Carnavalesco'}
                      </span>
                    </div>
                    <p className="mt-1 text-[#C6CBD6]">{ev.summary}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg bg-[#0D1017] p-4 text-xs text-[#7B849B]">
                Seus mandatos, eleições, títulos e marcos na avenida serão gravados aqui.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Flame,
  GraduationCap,
  History,
  Lock,
  RefreshCw,
  Search,
  TrendingUp,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  ALL_STAFF_ROLES,
  GameState,
  MspbAcademyMethodology,
  Professional,
  STAFF_ROLE_LABELS,
  StaffRole,
} from '../types/carnaval';
import { getCurrentMonthInfo, getMonthCalendarYear } from '../engine/calendar';
import { getSchoolPresidentName } from '../engine/council';
import { getPriceIndex } from '../engine/economy';
import {
  canCarnavalescoLeaveSchool,
  canSchoolRequestCarnavalescoRenewal,
} from '../engine/career';
import {
  evaluateContractQuote,
  evaluateRenewalQuote,
  getSchoolPayroll,
  getStaffMarketHeat,
} from '../engine/market';
import {
  computeCarnavalescoCareerSummary,
  formatQuesitoAvg,
} from '../engine/carnavalescoHistory';
import {
  getCarnavalTenureYears,
  getRemainingFixedSeasons,
  isExclusiveAtHomeSchool,
} from '../engine/generationalLifecycle';
import { formatCurrency } from '../engine/scoring';
import { MspbAcademyPanel } from './MspbAcademyPanel';
import { CarnavalescoGenerationPanel } from './CarnavalescoGenerationPanel';

interface MarketViewProps {
  state: GameState;
  schoolId: string;
  onHire: (schoolId: string, proId: string, years: number, offerBoostPct?: number) => void;
  onFire: (schoolId: string, proId: string) => void;
  onRenew: (schoolId: string, proId: string, years: number, acceptRaise?: boolean) => void;
  onRespondStaffPoachOffer?: (offerId: string, matchSalary: boolean) => void;
  onInspectCarnavalesco?: (proId: string) => void;
  onUpgradeAcademy?: () => void;
  onChangeAcademyMethodology?: (methodology: MspbAcademyMethodology) => void;
  onRunAcademyIntensiveCamp?: () => void;
  onPromoteAcademyApprentice?: (apprenticeId: string) => void;
  onReleaseAcademyApprentice?: (apprenticeId: string) => void;
  onPoachAcademyApprentice?: (fromSchoolId: string, apprenticeId: string) => void;
  onSponsorNewGenCarnavalesco?: (prospectId: string) => void;
  onHireNewGenCarnavalesco?: (prospectId: string) => void;
}

const ATTR_LABELS: Record<string, string> = {
  criatividade: 'Criatividade',
  luxo: 'Luxo/Acab.',
  leituraEnredo: 'Leitura Enredo',
  custoBeneficio: 'Custo-Benef.',
  potenciaVocal: 'Potência',
  empolgacao: 'Empolgação',
  afinacao: 'Afinação',
  sustentacao: 'Andamento',
  bossas: 'Bossas',
  afinacaoNaipes: 'Naipes',
  sincronia: 'Sincronia',
  bailado: 'Bailado',
  cortejo: 'Cortejo',
  resistencia: 'Resistência',
  impactoVisual: 'Impacto',
  teatralidade: 'Teatralidade',
  usoTripe: 'Tripé',
  organizacao: 'Organização',
  gestaoTempo: 'Cronômetro',
  comandoComunidade: 'Comunidade',
};

export function MarketView({
  state,
  schoolId,
  onHire,
  onFire,
  onRenew,
  onRespondStaffPoachOffer,
  onInspectCarnavalesco,
  onUpgradeAcademy,
  onChangeAcademyMethodology,
  onRunAcademyIntensiveCamp,
  onPromoteAcademyApprentice,
  onReleaseAcademyApprentice,
  onPoachAcademyApprentice,
  onSponsorNewGenCarnavalesco,
  onHireNewGenCarnavalesco,
}: MarketViewProps) {
  const school = state.schools[schoolId];
  const [subView, setSubView] = useState<'market' | 'academy' | 'new_gen'>('market');
  const [roleFilter, setRoleFilter] = useState<StaffRole | 'all'>('all');
  const [scope, setScope] = useState<'roster' | 'free' | 'all'>('free');
  const [cityFilter, setCityFilter] = useState<'all' | 'RJ' | 'SP'>('all');
  const [query, setQuery] = useState('');
  const [selectedProId, setSelectedProId] = useState<string | null>(null);
  const [contractYears, setContractYears] = useState<number>(2);
  const [offerBoostPct, setOfferBoostPct] = useState<number>(0);

  const payroll = useMemo(
    () => getSchoolPayroll(school.id, state.professionals),
    [school.id, state.professionals]
  );

  const marketHeat = useMemo(() => getStaffMarketHeat(state), [state]);
  const marketInflationPct = Math.round((marketHeat.inflationIndex - 1) * 100);

  const filteredPros = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(state.professionals)
      .filter((p) => {
        if (scope === 'roster' && p.schoolId !== school.id) return false;
        if (scope === 'free' && p.schoolId !== null) return false;
        if (roleFilter !== 'all' && p.role !== roleFilter) return false;
        if (cityFilter !== 'all' && p.cityOrigin !== cityFilter) return false;
        if (q) {
          const currentName = p.schoolId ? state.schools[p.schoolId]?.name.toLowerCase() ?? '' : '';
          return p.name.toLowerCase().includes(q) || currentName.includes(q);
        }
        return true;
      })
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 80);
  }, [state.professionals, state.schools, school.id, scope, roleFilter, cityFilter, query]);

  const selectedPro: Professional | null = selectedProId
    ? state.professionals[selectedProId] ?? null
    : null;

  const priceIndex = getPriceIndex(state);
  const selectedQuote = useMemo(() => {
    if (!selectedPro || selectedPro.schoolId === school.id) return null;
    return evaluateContractQuote(selectedPro, school, state.schools, priceIndex, {
      divisions: state.divisions,
      councils: state.councils,
      marketHeatIndex: marketHeat.inflationIndex,
      offerBoostPct,
      currentYear: state.year,
      rejectedStaffOffers: state.rejectedStaffOffers,
    });
  }, [
    selectedPro,
    school,
    state.schools,
    state.divisions,
    state.councils,
    state.year,
    state.rejectedStaffOffers,
    priceIndex,
    marketHeat.inflationIndex,
    offerBoostPct,
  ]);

  const renewalQuote = useMemo(() => {
    if (!selectedPro || selectedPro.schoolId !== school.id) return null;
    return evaluateRenewalQuote(selectedPro, school, state, contractYears);
  }, [selectedPro, school, state, contractYears]);

  const pendingPoachOffers = useMemo(
    () =>
      (state.staffPoachOffers ?? []).filter(
        (o) => o.status === 'pending' && o.fromSchoolId === school.id
      ),
    [state.staffPoachOffers, school.id]
  );

  const isCarnavalesco = state.playerRole === 'carnavalesco' && !state.directorMode;
  const isCouncilOpposition = Boolean(
    !state.directorMode && state.presidency?.councilOppositionMode
  );
  const isExecutiveReadOnly = isCarnavalesco || isCouncilOpposition;
  const presidentName = getSchoolPresidentName(school);
  const currentMonth = getCurrentMonthInfo(state);
  const marketWindowClosed =
    !state.directorMode && state.phase === 'preparation' && !currentMonth.windows.market;
  const isSelectedRoleVacant = Boolean(
    selectedPro &&
      !Object.values(state.professionals).some(
        (p) => p.schoolId === school.id && p.role === selectedPro.role
      )
  );
  const isLocked = state.phase === 'apuracao' || isExecutiveReadOnly || marketWindowClosed;
  const isHireLocked =
    state.phase === 'apuracao' ||
    isExecutiveReadOnly ||
    (marketWindowClosed && !isSelectedRoleVacant);

  const selectedCarnRenewCheck: { allowed: boolean; reason?: string } =
    selectedPro && selectedPro.schoolId === school.id && selectedPro.role === 'carnavalesco'
      ? canSchoolRequestCarnavalescoRenewal(state, selectedPro)
      : { allowed: true };
  const selectedCarnLeaveCheck: { allowed: boolean; reason?: string } =
    selectedPro && selectedPro.role === 'carnavalesco' && selectedPro.schoolId
      ? canCarnavalescoLeaveSchool(state, selectedPro)
      : { allowed: true };
  const currentSchoolCarn = useMemo(
    () =>
      Object.values(state.professionals).find(
        (p) => p.schoolId === school.id && p.role === 'carnavalesco'
      ) ?? null,
    [state.professionals, school.id]
  );
  const currentCarnReplaceCheck: { allowed: boolean; reason?: string } =
    selectedPro &&
    selectedPro.role === 'carnavalesco' &&
    selectedPro.schoolId !== school.id &&
    currentSchoolCarn
      ? canCarnavalescoLeaveSchool(state, currentSchoolCarn)
      : { allowed: true };

  const carnRenewLocked = !selectedCarnRenewCheck.allowed;
  const carnFireLocked = selectedPro?.schoolId === school.id && !selectedCarnLeaveCheck.allowed;
  const carnHireLocked =
    selectedPro?.role === 'carnavalesco' &&
    selectedPro.schoolId !== school.id &&
    (!selectedCarnLeaveCheck.allowed || !currentCarnReplaceCheck.allowed);
  const carnHireLockReason = !selectedCarnLeaveCheck.allowed
    ? selectedCarnLeaveCheck.reason
    : !currentCarnReplaceCheck.allowed
      ? `Seu carnavalesco atual (${currentSchoolCarn?.name}) só pode sair após o fim da apuração ou término do contrato.`
      : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F7F5F0]">
            Mercado de Segmentos
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#98A0B3]">
            Negocie profissionais sob concorrência acirrada: em disputas quentes, os segmentos
            ponderam salário e relevância da escola. Carnavalescos cumprem contrato até o fim da apuração ou término contratual.
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs">
          <div>
            <span className="text-[#7B849B]">Caixa:</span>{' '}
            <span
              className={`font-mono font-semibold tabular-nums ${
                school.budget < 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {formatCurrency(school.budget)}
            </span>
          </div>
          <span className="text-[#3B4358]" aria-hidden="true">·</span>
          <div>
            <span className="text-[#7B849B]">Folha:</span>{' '}
            <span className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
              {formatCurrency(payroll)}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-navegação: Mercado | Academia MS/PB | Nova Geração de Carnavalescos */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#222836] no-scrollbar touch-scroll-x">
        {[
          { id: 'market' as const, label: 'Mercado & Elenco', icon: Users },
          { id: 'academy' as const, label: 'Academia MS/PB da Comunidade', icon: GraduationCap },
          { id: 'new_gen' as const, label: 'Dossiê: Nova Geração de Carnavalescos', icon: BookOpen },
        ].map((item) => {
          const Icon = item.icon;
          const active = subView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubView(item.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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

      {subView === 'academy' && (
        <MspbAcademyPanel
          state={state}
          schoolId={schoolId}
          isLocked={state.phase === 'apuracao' || isExecutiveReadOnly}
          onUpgradeAcademy={() => onUpgradeAcademy?.()}
          onChangeMethodology={(m) => onChangeAcademyMethodology?.(m)}
          onRunIntensiveCamp={() => onRunAcademyIntensiveCamp?.()}
          onPromoteApprentice={(id) => onPromoteAcademyApprentice?.(id)}
          onReleaseApprentice={(id) => onReleaseAcademyApprentice?.(id)}
          onPoachApprentice={(fromId, id) => onPoachAcademyApprentice?.(fromId, id)}
        />
      )}

      {subView === 'new_gen' && (
        <CarnavalescoGenerationPanel
          state={state}
          schoolId={schoolId}
          isLocked={state.phase === 'apuracao' || isExecutiveReadOnly}
          onSponsorProspect={(id) => onSponsorNewGenCarnavalesco?.(id)}
          onHireProspect={(id) => onHireNewGenCarnavalesco?.(id)}
          onInspectCarnavalesco={onInspectCarnavalesco}
        />
      )}

      {subView === 'market' && (
      <div className="space-y-5">
      {/* Termômetro de Competitividade e Inflação do Mercado de Segmentos */}
      <section className="flex flex-col gap-3 rounded-xl border border-[#222836] bg-[#10131B] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 min-w-0">
          <TrendingUp
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              marketInflationPct >= 14
                ? 'text-rose-400'
                : marketInflationPct >= 5
                  ? 'text-amber-300'
                  : 'text-[#D4AF37]'
            }`}
          />
          <div className="min-w-0 text-xs">
            <div className="font-semibold text-[#F7F5F0]">
              Termômetro do Mercado de Segmentos
              {marketHeat.hottestRole && (
                <span className="ml-1.5 font-normal text-[#D4AF37]">
                  · Mais disputado: {STAFF_ROLE_LABELS[marketHeat.hottestRole]}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[#98A0B3]">{marketHeat.headline}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 shrink-0 font-mono text-xs tabular-nums">
          <div>
            <span className="text-[#7B849B]">Inflação salarial </span>
            <span
              className={`font-semibold ${
                marketInflationPct >= 14
                  ? 'text-rose-400'
                  : marketInflationPct >= 5
                    ? 'text-amber-300'
                    : 'text-emerald-400'
              }`}
            >
              {marketInflationPct >= 0 ? '+' : ''}
              {marketInflationPct}%
            </span>
            <span className="text-[#6B7489]"> ({marketHeat.inflationIndex.toFixed(2)}x)</span>
          </div>
          <span className="text-[#3B4358]" aria-hidden="true">·</span>
          <div className="text-[#C6CBD6]">
            <span className="font-semibold text-[#F2D675]">{marketHeat.biddingWarsThisYear}</span>{' '}
            <span className="font-sans text-[#7B849B]">leilões no ano</span>
          </div>
        </div>
      </section>

      {!isCarnavalesco && (state.divisions[school.divisionId]?.tier ?? 1) >= 2 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-2.5 text-xs text-amber-100/90">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            <strong className="font-semibold text-amber-300">Risco de assédio e rescisão súbita:</strong>{' '}
            segmentos em agremiações de menor porte ou de grupos de acesso desejam migrar para escolas
            maiores e podem rescindir contrato repentinamente caso recebam proposta financeira superior.
          </span>
        </div>
      )}

      {isCarnavalesco && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#2A3142] bg-[#121621] px-4 py-3 text-xs text-[#D8DDE8]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
          <div>
            <span className="font-semibold text-[#F2D675]">Modo consulta · </span>
            As contratações e renovações são exclusivas do presidente{' '}
            <span className="font-semibold text-[#F1EFEA]">{presidentName}</span>.
          </div>
        </div>
      )}

      {!isCarnavalesco && marketWindowClosed && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#2A3142] bg-[#121621] px-4 py-3 text-xs text-[#D8DDE8]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
          <div>
            <span className="font-semibold text-[#F2D675]">
              Janela regular encerrada ({currentMonth.fullName}/{getMonthCalendarYear(state.year, currentMonth)}) ·{' '}
            </span>
            Mercado aberto de <strong className="text-[#F1EFEA]">Março a Junho</strong> e na entressafra. Contratações emergenciais para cargos vagos continuam liberadas.
          </div>
        </div>
      )}

      {pendingPoachOffers.length > 0 && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.07] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Propostas de Assédio e Leilões Recebidos ({pendingPoachOffers.length})
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {pendingPoachOffers.map((offer) => (
              <div
                key={offer.id}
                className="rounded-lg bg-[#0B0E14] p-3.5 text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#F7F5F0]">
                      {offer.professionalName}{' '}
                      <span className="font-mono text-[11px] text-[#F2D675]">OVR {offer.overall}</span>
                      {(offer.bidRound ?? 1) > 1 && (
                        <span className="ml-1.5 text-[10px] font-semibold text-rose-400">
                          · Leilão {offer.bidRound}ª rodada
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#98A0B3]">
                      {STAFF_ROLE_LABELS[offer.role]} · Proposta líder de{' '}
                      <strong className="text-[#F1EFEA]">{offer.toSchoolName}</strong>
                    </div>
                    {offer.competingSchoolNames && offer.competingSchoolNames.length > 0 && (
                      <div className="mt-0.5 text-[10px] text-amber-300">
                        Também na disputa: {offer.competingSchoolNames.join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-[10px] text-[#7B849B]">
                      Atual: {formatCurrency(offer.currentSalary)}
                    </div>
                    <div className="font-bold text-amber-300">
                      Oferta: {formatCurrency(offer.offeredSalary)}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-[#C6CBD6]">{offer.reason}</p>
                {!isExecutiveReadOnly && onRespondStaffPoachOffer && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onRespondStaffPoachOffer(offer.id, true)}
                      className="rounded-md bg-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                    >
                      Cobrir Oferta ({formatCurrency(offer.offeredSalary)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondStaffPoachOffer(offer.id, false)}
                      className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      Liberar (+{formatCurrency(offer.buyoutCompensation)} multa)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Controles de Filtro */}
      <div className="rounded-xl border border-[#222836] bg-[#10131B]">
        <div className="flex flex-col gap-3 p-3.5 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="inline-flex max-w-full overflow-x-auto rounded-lg bg-[#0B0E14] p-1 no-scrollbar self-start">
            {[
              { id: 'roster', label: 'Meu Elenco' },
              { id: 'free', label: 'Livres no Mercado' },
              { id: 'all', label: 'Todos (C/ Multa)' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id as typeof scope)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === item.id
                    ? 'bg-[#D4AF37] font-semibold text-[#090B10]'
                    : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:w-auto">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value as 'all' | 'RJ' | 'SP')}
              aria-label="Filtrar por cidade de origem"
              className="min-h-[38px] rounded-lg border border-[#222836] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="all">RJ e SP</option>
              <option value="RJ">Origem RJ</option>
              <option value="SP">Origem SP</option>
            </select>

            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7489]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar nome ou escola..."
                className="min-h-[38px] w-full rounded-lg border border-[#222836] bg-[#0B0E14] py-1.5 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#6B7489] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Filtro de Cargos */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-white/[0.06] px-3.5 py-2.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              roleFilter === 'all'
                ? 'bg-[#D4AF37]/16 text-[#F2D675]'
                : 'text-[#98A0B3] hover:bg-white/[0.04] hover:text-[#F1EFEA]'
            }`}
          >
            Todos os cargos
          </button>
          {ALL_STAFF_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                roleFilter === r
                  ? 'bg-[#D4AF37]/16 text-[#F2D675]'
                  : 'text-[#98A0B3] hover:bg-white/[0.04] hover:text-[#F1EFEA]'
              }`}
            >
              {STAFF_ROLE_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      {/* Layout Tabela + Painel de Negociação */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-[#222836] bg-[#10131B] lg:col-span-2">
          <div className="max-h-[420px] overflow-auto touch-scroll-x lg:max-h-[600px]">
            <table className="w-full min-w-[580px] text-left text-sm">
              <thead className="sticky top-0 bg-[#141824] text-xs text-[#98A0B3]">
                <tr className="border-b border-[#222836]">
                  <th className="px-4 py-3 font-medium">Profissional</th>
                  <th className="px-3 py-3 font-medium">Cargo</th>
                  <th className="px-3 py-3 font-medium">Escola Atual</th>
                  <th className="px-3 py-3 text-right font-medium">OVR</th>
                  <th className="px-4 py-3 text-right font-medium">Salário Base</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {filteredPros.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-xs text-[#98A0B3]">
                      Nenhum profissional encontrado com os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  filteredPros.map((pro) => {
                    const currSchool = pro.schoolId ? state.schools[pro.schoolId] : null;
                    const isSelected = selectedProId === pro.id;
                    const hasAff = pro.affinitySchoolIds.includes(school.id);
                    const isRival =
                      (currSchool && school.rivals.includes(currSchool.id)) ||
                      pro.affinitySchoolIds.some((id) => school.rivals.includes(id));
                    const hotInterest = pro.competingInterestCount ?? 0;

                    return (
                      <tr
                        key={pro.id}
                        onClick={() => {
                          setSelectedProId(pro.id);
                          setOfferBoostPct(0);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#D4AF37]/12' : 'hover:bg-white/[0.025]'
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5 font-medium text-[#F1EFEA]">
                            <span>{pro.name}</span>
                            {hotInterest > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-300">
                                <Flame className="h-3 w-3" />
                                {hotInterest} {hotInterest === 1 ? 'sondagem' : 'sondagens'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#7B849B]">
                            {pro.cityOrigin} · {pro.age} anos
                            {pro.isHistorical && ' · Lenda'}
                            {hasAff && <span className="text-[#D4AF37]"> · Identificação</span>}
                            {!hasAff && isRival && (
                              <span className="text-amber-400"> · Rival direto</span>
                            )}
                          </div>
                          {pro.lastQuesitoNote && (
                            <div
                              className={`mt-0.5 truncate text-[10px] ${
                                pro.lastQuesitoNote.startsWith('Gabaritou')
                                  ? 'text-emerald-400'
                                  : 'text-[#8C95AA]'
                              }`}
                            >
                              {pro.lastQuesitoNote}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-[#C6CBD6] whitespace-nowrap">
                          {STAFF_ROLE_LABELS[pro.role]}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-[#98A0B3] whitespace-nowrap">
                          {currSchool ? (
                            <span className={currSchool.id === school.id ? 'text-[#F2D675]' : ''}>
                              {currSchool.shortName} ({pro.contractYears}a)
                            </span>
                          ) : (
                            <span className="text-emerald-400">Livre</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#F2D675]">
                          {pro.overall}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-[#C6CBD6]">
                          {formatCurrency(pro.salary)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ficha e Negociação */}
        <div className="rounded-xl border border-[#222836] bg-[#10131B] p-5">
          {!selectedPro ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center text-sm text-[#98A0B3]">
              <p className="font-medium text-[#F1EFEA]">Selecione um profissional</p>
              <p className="mt-1 max-w-xs text-xs">
                Clique em qualquer linha da lista para ver atributos técnicos, critérios de decisão
                e negociar contrato ou renovação com reajuste.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-[#D4AF37]">
                  {STAFF_ROLE_LABELS[selectedPro.role]} · {selectedPro.cityOrigin}
                </div>
                <h2 className="mt-0.5 text-lg font-semibold text-[#F7F5F0]">{selectedPro.name}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#98A0B3]">{selectedPro.bio}</p>
              </div>

              <div className="flex items-center justify-between border-y border-white/8 py-2.5 font-mono text-xs tabular-nums">
                <div>
                  <span className="text-[#98A0B3]">Geral</span>
                  <div className="text-base font-bold text-[#F2D675]">{selectedPro.overall}</div>
                </div>
                <div>
                  <span className="text-[#98A0B3]">Idade</span>
                  <div className="text-base font-semibold text-[#F1EFEA]">{selectedPro.age}</div>
                </div>
                <div className="text-right">
                  <span className="text-[#98A0B3]">Vínculo</span>
                  <div className="text-xs font-semibold text-[#F1EFEA]">
                    {selectedPro.schoolId
                      ? `${state.schools[selectedPro.schoolId]?.shortName} (${selectedPro.contractYears}a)`
                      : 'Agente livre'}
                  </div>
                </div>
              </div>

              {/* Atributos específicos do cargo */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#C6CBD6]">Atributos técnicos</div>
                {Object.entries(selectedPro.attributes).map(([key, val]) => {
                  if (typeof val !== 'number') return null;
                  return (
                    <div key={key}>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#98A0B3]">{ATTR_LABELS[key] ?? key}</span>
                        <span className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                          {val}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#1C2130]">
                        <div className="h-full bg-[#D4AF37]" style={{ width: `${val}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {selectedPro.affinitySchoolIds.length > 0 && (
                <div className="text-xs text-[#98A0B3]">
                  <span className="text-[#C6CBD6]">Afinidade:</span>{' '}
                  {selectedPro.affinitySchoolIds
                    .map((id) => state.schools[id]?.shortName)
                    .filter(Boolean)
                    .join(', ')}
                </div>
              )}

              {(selectedPro.lastQuesitoNote || selectedPro.lastDecisionSummary || selectedPro.lastPriceDeltaReason) && (
                <div className="space-y-1.5 border-t border-white/[0.06] pt-3 text-xs">
                  {selectedPro.lastQuesitoNote && (
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-[#7B849B]">
                        Último desempenho na pista
                      </span>
                      <div
                        className={`mt-0.5 font-medium ${
                          selectedPro.lastQuesitoNote.startsWith('Gabaritou')
                            ? 'text-emerald-400'
                            : 'text-[#F1EFEA]'
                        }`}
                      >
                        {selectedPro.lastQuesitoNote}
                      </div>
                    </div>
                  )}
                  {selectedPro.lastPriceDeltaReason && (
                    <div
                      className={`text-[11px] font-medium ${
                        (selectedPro.lastSeasonPriceDeltaPct ?? 0) > 0
                          ? 'text-amber-300'
                          : (selectedPro.lastSeasonPriceDeltaPct ?? 0) < 0
                            ? 'text-sky-300'
                            : 'text-[#98A0B3]'
                      }`}
                    >
                      <span className="text-[#C6CBD6]">Cotação pós-apuração:</span>{' '}
                      {selectedPro.lastPriceDeltaReason}
                    </div>
                  )}
                  {selectedPro.lastDecisionSummary && (
                    <div className="text-[11px] text-[#98A0B3]">
                      <span className="text-[#C6CBD6]">Última movimentação:</span>{' '}
                      {selectedPro.lastDecisionSummary}
                    </div>
                  )}
                </div>
              )}

              {selectedPro.role === 'carnavalesco' && (() => {
                const histSummary = computeCarnavalescoCareerSummary(selectedPro);
                return (
                  <div className="space-y-2.5 border-t border-white/8 pt-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#C6CBD6]">Histórico de Carreira</span>
                      <span className="font-mono text-[11px] tabular-nums text-[#7B849B]">
                        {histSummary.totalSeasons}{' '}
                        {histSummary.totalSeasons === 1 ? 'desfile' : 'desfiles'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#0B0E14] p-3 text-xs font-mono tabular-nums">
                      <div>
                        <span className="font-sans text-[10px] text-[#7B849B]">Títulos Especial</span>
                        <div className="text-sm font-bold text-[#F2D675]">{histSummary.mainTitles}</div>
                      </div>
                      <div>
                        <span className="font-sans text-[10px] text-[#7B849B]">Títulos Acesso</span>
                        <div className="text-sm font-semibold text-emerald-400">
                          {histSummary.accessTitles}
                        </div>
                      </div>
                      <div>
                        <span className="font-sans text-[10px] text-[#7B849B]">Média Quesitos</span>
                        <div className="text-sm font-semibold text-[#F1EFEA]">
                          {formatQuesitoAvg(histSummary.avgQuesitosTenths)}
                        </div>
                      </div>
                      <div>
                        <span className="font-sans text-[10px] text-[#7B849B]">Gabaritos / Pódios</span>
                        <div className="text-sm font-semibold text-[#C6CBD6]">
                          {histSummary.gabaritosTotal} · {histSummary.top3Count}
                        </div>
                      </div>
                    </div>
                    {onInspectCarnavalesco && (
                      <button
                        type="button"
                        onClick={() => onInspectCarnavalesco(selectedPro.id)}
                        className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#F2D675] transition-colors hover:bg-[#D4AF37]/20 cursor-pointer"
                      >
                        <History className="h-3.5 w-3.5" />
                        Ver Histórico Completo (Notas, Escolas e Títulos)
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Ações */}
              <div className="space-y-3 border-t border-white/8 pt-4">
                {isExecutiveReadOnly ? (
                  <>
                    {selectedPro.schoolId !== school.id && selectedQuote && (
                      <div className="space-y-1.5 bg-[#0B0E14] rounded-lg p-3 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#98A0B3]">Salário estimado/ano</span>
                          <span className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                            {formatCurrency(selectedQuote.demandedSalary)}
                          </span>
                        </div>
                        {selectedQuote.buyoutFee > 0 && (
                          <div className="flex justify-between">
                            <span className="text-[#98A0B3]">Multa rescisória</span>
                            <span className="font-mono font-semibold tabular-nums text-amber-400">
                              {formatCurrency(selectedQuote.buyoutFee)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-2 rounded-lg bg-[#0B0E14] px-3 py-2.5 text-xs text-[#98A0B3]">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                      <span>
                        Apenas o presidente <strong className="text-[#F1EFEA]">{presidentName}</strong>{' '}
                        pode contratar, renovar ou rescindir segmentos.
                      </span>
                    </div>
                  </>
                ) : selectedPro.schoolId === school.id && renewalQuote ? (
                  <>
                    {/* NEGOCIAÇÃO DE RENOVAÇÃO COM PEDIDO DE AUMENTO POR APURAÇÃO */}
                    <div className="space-y-2 rounded-lg bg-[#0B0E14] p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#98A0B3]">Salário atual/ano</span>
                        <span className="font-mono tabular-nums text-[#C6CBD6]">
                          {formatCurrency(renewalQuote.currentSalary)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#98A0B3]">Pedida na renovação</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            renewalQuote.demandsRaise ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {formatCurrency(renewalQuote.demandedSalary)}
                          {renewalQuote.raisePct !== 0 && (
                            <span className="ml-1 text-[10px]">
                              ({renewalQuote.raisePct > 0 ? '+' : ''}
                              {renewalQuote.raisePct}%)
                            </span>
                          )}
                        </span>
                      </div>

                      {typeof renewalQuote.schoolRelevanceScore === 'number' && (
                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          <span className="text-[#98A0B3]">Relevância da escola</span>
                          <span className="font-mono font-semibold text-[#F2D675]">
                            {renewalQuote.schoolRelevanceScore}/100
                            {renewalQuote.schoolRelevanceLabel
                              ? ` · ${renewalQuote.schoolRelevanceLabel}`
                              : ''}
                          </span>
                        </div>
                      )}

                      {renewalQuote.factors.length > 0 && (
                        <div className="space-y-1 border-t border-white/[0.06] pt-2">
                          <div className="text-[10px] font-medium uppercase tracking-wider text-[#7B849B]">
                            Fatores da pedida
                          </div>
                          {renewalQuote.factors.map((f, idx) => (
                            <div key={idx} className="text-[11px] leading-snug">
                              <span
                                className={`font-semibold ${
                                  f.impact === 'positive'
                                    ? 'text-emerald-400'
                                    : f.impact === 'negative'
                                      ? 'text-amber-300'
                                      : 'text-[#C6CBD6]'
                                }`}
                              >
                                {f.label}:
                              </span>{' '}
                              <span className="text-[#98A0B3]">{f.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {carnRenewLocked && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>
                          {selectedCarnRenewCheck.reason ??
                            'A renovação de carnavalesco só é liberada quando o contrato chega ao fim.'}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#98A0B3]">Duração da renovação</span>
                      <select
                        value={contractYears}
                        disabled={carnRenewLocked}
                        onChange={(e) => setContractYears(Number(e.target.value))}
                        className="rounded border border-[#252B3B] bg-[#0B0E14] px-2 py-1 text-xs text-[#F1EFEA] disabled:opacity-40"
                      >
                        <option value={1}>1 ano</option>
                        <option value={2}>2 anos</option>
                        <option value={3}>3 anos</option>
                      </select>
                    </div>

                    {renewalQuote.demandsRaise ? (
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={isLocked || carnRenewLocked}
                          onClick={() => onRenew(school.id, selectedPro.id, contractYears, true)}
                          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-3.5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {carnRenewLocked
                            ? 'Renovação liberada ao fim do contrato'
                            : `Aceitar Aumento (${formatCurrency(renewalQuote.demandedSalary)} · ${renewalQuote.acceptChanceWithRaise}% aceite)`}
                        </button>
                        <button
                          type="button"
                          disabled={isLocked || carnRenewLocked}
                          onClick={() => onRenew(school.id, selectedPro.id, contractYears, false)}
                          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#252B3B] bg-[#161B26] px-3.5 py-2 text-xs font-medium text-[#C6CBD6] hover:border-amber-400/50 hover:text-[#F7F5F0] disabled:opacity-40 cursor-pointer"
                        >
                          Tentar Sem Aumento ({renewalQuote.acceptChanceWithoutRaise}% aceite)
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isLocked || carnRenewLocked}
                        onClick={() => onRenew(school.id, selectedPro.id, contractYears, true)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {carnRenewLocked
                          ? 'Renovação liberada ao fim do contrato'
                          : `Renovar (+${contractYears}a · ${formatCurrency(renewalQuote.demandedSalary)} · ${renewalQuote.acceptChanceWithRaise}%)`}
                      </button>
                    )}

                    {isExclusiveAtHomeSchool(selectedPro) && (
                      <div className="flex items-start gap-2 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-2 text-[11px] text-[#F2D675]">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                        <span>
                          Ídolo de fidelidade vitalícia exclusiva da {school.shortName} (
                          {getCarnavalTenureYears(
                            selectedPro.careerStartYear,
                            selectedPro.age,
                            state.year,
                            selectedPro.id
                          )}{' '}
                          anos de Carnaval
                          {(() => {
                            const rem = getRemainingFixedSeasons(selectedPro, state.year);
                            return rem !== null
                              ? ` · despedida prevista em ${selectedPro.fixedRetirementYear}, faltam ${rem} ${rem === 1 ? 'Carnaval' : 'Carnavais'}`
                              : ' · permanece até se aposentar';
                          })()}
                          ).
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isLocked || carnFireLocked || isExclusiveAtHomeSchool(selectedPro)}
                      onClick={() => onFire(school.id, selectedPro.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-40 cursor-pointer"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                      {isExclusiveAtHomeSchool(selectedPro)
                        ? 'Ídolo vitalício (intransferível até aposentadoria)'
                        : carnFireLocked
                          ? 'Vínculo ativo até o fim da apuração'
                          : 'Rescindir Contrato'}
                    </button>
                    {carnFireLocked && selectedCarnLeaveCheck.reason && (
                      <p className="text-center text-[11px] text-amber-300/90">
                        {selectedCarnLeaveCheck.reason}
                      </p>
                    )}
                  </>
                ) : selectedQuote ? (
                  <>
                    {/* NEGOCIAÇÃO DE CONTRATAÇÃO COM FATORES DE DECISÃO E OFERTA AGRESSIVA */}
                    <div className="space-y-1.5 rounded-lg bg-[#0B0E14] p-3 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#98A0B3]">Salário proposto/ano</span>
                        <span className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                          {formatCurrency(selectedQuote.demandedSalary)}
                        </span>
                      </div>
                      {selectedQuote.buyoutFee > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#98A0B3]">Multa rescisória</span>
                          <span className="font-mono font-semibold tabular-nums text-amber-400">
                            {formatCurrency(selectedQuote.buyoutFee)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-white/8 pt-1.5">
                        <span className="font-medium text-[#C6CBD6]">Custo imediato</span>
                        <span className="font-mono font-bold tabular-nums text-[#F2D675]">
                          {formatCurrency(selectedQuote.totalUpfrontCost)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 text-[11px]">
                        <span className="text-[#98A0B3]">Reputação no mercado</span>
                        <span className="font-mono font-semibold text-[#F2D675]">
                          {selectedQuote.proReputation}/100
                          {selectedPro.lastResultLabel ? ` · ${selectedPro.lastResultLabel}` : ''}
                        </span>
                      </div>
                      {typeof selectedQuote.schoolRelevanceScore === 'number' && (
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#98A0B3]">Relevância da sua escola</span>
                          <span className="font-mono font-semibold text-sky-300">
                            {selectedQuote.schoolRelevanceScore}/100
                            {selectedQuote.schoolRelevanceLabel
                              ? ` · ${selectedQuote.schoolRelevanceLabel}`
                              : ''}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#98A0B3]">Chance de aceite</span>
                        <span
                          className={`font-mono font-semibold ${
                            selectedQuote.blockedByLowReputation ||
                            selectedQuote.acceptanceChance < 40
                              ? 'text-red-400'
                              : selectedQuote.isReluctant
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {selectedQuote.acceptanceChance}%
                        </span>
                      </div>

                      {selectedQuote.factors.length > 0 && (
                        <div className="space-y-1 border-t border-white/[0.06] pt-2">
                          <div className="text-[10px] font-medium uppercase tracking-wider text-[#7B849B]">
                            Critérios de decisão do segmento
                          </div>
                          {selectedQuote.factors.map((f, idx) => (
                            <div key={idx} className="text-[11px] leading-snug">
                              <span
                                className={`font-semibold ${
                                  f.impact === 'positive'
                                    ? 'text-emerald-400'
                                    : f.impact === 'negative'
                                      ? 'text-rose-400'
                                      : 'text-[#C6CBD6]'
                                }`}
                              >
                                {f.label}:
                              </span>{' '}
                              <span className="text-[#98A0B3]">{f.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {selectedQuote.blockedByExclusivity && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>
                          Fidelidade absoluta: {selectedPro.name} canta exclusivamente na{' '}
                          <strong className="text-[#F7F5F0]">
                            {selectedQuote.exclusiveSchoolName ?? 'sua escola de origem'}
                          </strong>{' '}
                          até se aposentar e não aceita propostas de outras agremiações.
                        </span>
                      </div>
                    )}

                    {selectedQuote.blockedByRecentRejection && (
                      <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>
                          Proposta recusada nesta temporada: {selectedPro.name} encerrou conversas
                          com a {school.shortName}. Nova abordagem liberada somente em{' '}
                          <strong className="font-mono text-[#F7F5F0]">
                            {selectedQuote.rejectionUnlocksYear ?? state.year + 1}
                          </strong>
                          .
                        </span>
                      </div>
                    )}

                    {carnHireLocked && carnHireLockReason && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>{carnHireLockReason}</span>
                      </div>
                    )}

                    {/* Tipo de proposta: Padrão vs Agressiva (+18% para vencer leilão/relutância) */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B0E14] p-1 text-[11px]">
                      <button
                        type="button"
                        disabled={Boolean(
                          selectedQuote.blockedByExclusivity || selectedQuote.blockedByRecentRejection
                        )}
                        onClick={() => setOfferBoostPct(0)}
                        className={`rounded-md px-2 py-1.5 font-medium transition-colors disabled:opacity-40 cursor-pointer ${
                          offerBoostPct === 0
                            ? 'bg-[#1D2333] text-[#F7F5F0]'
                            : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                        }`}
                      >
                        Pedida Padrão
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(
                          selectedQuote.blockedByExclusivity || selectedQuote.blockedByRecentRejection
                        )}
                        onClick={() => setOfferBoostPct(18)}
                        className={`rounded-md px-2 py-1.5 font-medium transition-colors disabled:opacity-40 cursor-pointer ${
                          offerBoostPct === 18
                            ? 'bg-[#D4AF37]/20 text-[#F2D675]'
                            : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                        }`}
                      >
                        Oferta Agressiva (+18%)
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#98A0B3]">Contrato</span>
                      <select
                        value={contractYears}
                        disabled={Boolean(
                          selectedQuote.blockedByExclusivity || selectedQuote.blockedByRecentRejection
                        )}
                        onChange={(e) => setContractYears(Number(e.target.value))}
                        className="rounded border border-[#252B3B] bg-[#0B0E14] px-2 py-1 text-xs text-[#F1EFEA] disabled:opacity-40"
                      >
                        <option value={1}>1 temporada</option>
                        <option value={2}>2 temporadas</option>
                        <option value={3}>3 temporadas</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={
                        isHireLocked ||
                        carnHireLocked ||
                        Boolean(selectedQuote.blockedByExclusivity) ||
                        Boolean(selectedQuote.blockedByRecentRejection) ||
                        school.budget < selectedQuote.buyoutFee
                      }
                      onClick={() =>
                        onHire(school.id, selectedPro.id, contractYears, offerBoostPct)
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {selectedQuote.blockedByExclusivity
                        ? `Exclusivo da ${selectedQuote.exclusiveSchoolName ?? 'escola de origem'}`
                        : selectedQuote.blockedByRecentRejection
                          ? `Negociação bloqueada até ${selectedQuote.rejectionUnlocksYear ?? state.year + 1}`
                          : carnHireLocked
                            ? 'Contrato bloqueado até fim da apuração'
                            : offerBoostPct > 0
                              ? `Enviar Oferta Agressiva (${selectedQuote.acceptanceChance}%)`
                              : `Enviar Proposta (${selectedQuote.acceptanceChance}% aceite)`}
                    </button>
                    {!selectedQuote.blockedByExclusivity &&
                      !selectedQuote.blockedByRecentRejection &&
                      school.budget < selectedQuote.buyoutFee && (
                        <p className="text-center text-[11px] text-red-400">
                          Caixa insuficiente para pagar a multa rescisória.
                        </p>
                      )}
                  </>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
      )}
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Scale,
  Users,
  Vote,
} from 'lucide-react';
import { DivisionId, DivisionRegulation, GameState, LeagueId } from '../types/carnaval';
import {
  CAIXINHA_ADJUSTMENT_INTERVAL_YEARS,
  CAIXINHA_ADJUSTMENT_RATE,
  CAIXINHA_DUE_MONTH,
  getCaixinhaAdjustmentMeta,
  getLowerDivisionId,
  isBottomTierDivision,
} from '../engine/leagueFund';
import {
  evaluateCaixinhaAccessRelegationBounds,
  getDivisionRegulationEligibility,
  hasPlayerSubmittedRegulationProposalThisSeason,
} from '../engine/council';
import { getLeagueProsecutorWatch } from '../engine/publicProsecutor';
import { formatMonthBadge, getMonthIndex } from '../engine/calendar';
import { formatCurrency } from '../engine/scoring';
import { SchoolCrest } from './SchoolCrest';

interface LeagueFundPanelProps {
  state: GameState;
  leagueId: LeagueId;
  managedSchoolId: string;
  onPayCaixinha: (schoolId: string) => void;
  onSubmitRegulationProposal: (divisionId: DivisionId, proposed: DivisionRegulation) => void;
}

export function LeagueFundPanel({
  state,
  leagueId,
  managedSchoolId,
  onPayCaixinha,
  onSubmitRegulationProposal,
}: LeagueFundPanelProps) {
  const leagueDivisions = useMemo(
    () =>
      Object.values(state.divisions)
        .filter((d) => d.leagueId === leagueId)
        .sort((a, b) => a.tier - b.tier),
    [state.divisions, leagueId]
  );

  const managedSchool = state.schools[managedSchoolId];
  const [divisionId, setDivisionId] = useState<DivisionId>(
    leagueDivisions.find((d) => d.id === managedSchool?.divisionId)?.id ??
      leagueDivisions[0].id
  );
  const [expandedVoteId, setExpandedVoteId] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueDivisions.some((d) => d.id === divisionId)) {
      setDivisionId(leagueDivisions[0].id);
    }
  }, [leagueId, leagueDivisions, divisionId]);

  const division = state.divisions[divisionId] ?? leagueDivisions[0];
  const league = state.leagues[leagueId];
  const fund = state.divisionFunds?.[division.id];
  const reg = division.regulation;
  const currentMonth = getMonthIndex(state);
  const caixinhaBounds = evaluateCaixinhaAccessRelegationBounds(state, division.id);

  const currentBaseRel = reg.baseRelegationCount ?? reg.relegationCount;
  const [draftPromotion, setDraftPromotion] = useState<number>(reg.promotionCount);
  const [draftRelegation, setDraftRelegation] = useState<number>(currentBaseRel);

  useEffect(() => {
    setDraftPromotion(reg.promotionCount);
    setDraftRelegation(reg.baseRelegationCount ?? reg.relegationCount);
  }, [division.id, reg.promotionCount, reg.baseRelegationCount, reg.relegationCount]);

  const groupSchools = useMemo(
    () =>
      Object.values(state.schools)
        .filter((s) => s.divisionId === division.id)
        .sort((a, b) => {
          const obA = fund?.obligations[a.id];
          const obB = fund?.obligations[b.id];
          const statusRank = (st?: string) => (st === 'defaulted' ? 0 : st === 'pending' ? 1 : 2);
          const diff = statusRank(obA?.status) - statusRank(obB?.status);
          if (diff !== 0) return diff;
          return (obB?.amountDue ?? 0) - (obA?.amountDue ?? 0);
        }),
    [state.schools, division.id, fund]
  );

  if (!fund) {
    return (
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6 text-sm text-[#98A0B3]">
        Dados da caixinha indisponíveis para esta divisão.
      </div>
    );
  }

  const obligationsList = Object.values(fund.obligations).filter(
    (o) => state.schools[o.schoolId]?.divisionId === division.id
  );
  const paidCount = obligationsList.filter((o) => o.status === 'paid').length;
  const defaultedCount = obligationsList.filter((o) => o.status === 'defaulted').length;
  const healthRatio = fund.balance / Math.max(1, fund.healthyTarget);
  const healthPct = Math.min(160, Math.round(healthRatio * 100));
  const healthLabel =
    caixinhaBounds.status === 'superavit'
      ? { text: `Superavitária (até ${Math.max(caixinhaBounds.maxPromotion, caixinhaBounds.maxRelegation)} vagas)`, cls: 'text-emerald-400', bar: 'bg-emerald-500' }
      : caixinhaBounds.status === 'equilibrada'
        ? { text: `Equilibrada (até ${Math.max(caixinhaBounds.maxPromotion, caixinhaBounds.maxRelegation)} vagas)`, cls: 'text-[#F2D675]', bar: 'bg-[#D4AF37]' }
        : caixinhaBounds.status === 'apertada'
          ? { text: `Apertada (teto de ${Math.max(caixinhaBounds.maxPromotion, caixinhaBounds.maxRelegation)} vagas)`, cls: 'text-amber-400', bar: 'bg-amber-500' }
          : { text: 'Crítica (teto de 1 vaga)', cls: 'text-red-400', bar: 'bg-red-500' };

  const currentCount = groupSchools.length;
  const targetCount = reg.targetSchoolCount;
  const extraRel = reg.compensatoryRelegationAdded ?? 0;
  const isBottom = isBottomTierDivision(division);
  const isTop = division.tier === 1;

  const isPlayerInDiv = managedSchool?.divisionId === division.id;
  const isCarnavalesco =
    (state.playerRole === 'carnavalesco' || Boolean(state.presidency?.councilOppositionMode)) &&
    !state.directorMode;
  const playerOb = isPlayerInDiv ? fund.obligations[managedSchool.id] : undefined;
  const regEligibility = getDivisionRegulationEligibility(state, division.id);
  const alreadySubmittedRegThisSeason = hasPlayerSubmittedRegulationProposalThisSeason(
    state,
    division.id
  );
  const canProposeAccessRel =
    state.phase !== 'apuracao' &&
    !alreadySubmittedRegThisSeason &&
    regEligibility.canEditAccessRelegation &&
    (state.directorMode || (isPlayerInDiv && !isCarnavalesco));

  const effectiveDraftProm = isTop
    ? 0
    : Math.max(caixinhaBounds.minPromotion, Math.min(caixinhaBounds.maxPromotion, draftPromotion));
  const effectiveDraftRel =
    isBottom || reg.viradaDeMesaActive
      ? currentBaseRel
      : Math.max(caixinhaBounds.minRelegation, Math.min(caixinhaBounds.maxRelegation, draftRelegation));
  const hasAccessRelChange =
    (!isTop && effectiveDraftProm !== reg.promotionCount) ||
    (!isBottom && !reg.viradaDeMesaActive && effectiveDraftRel !== currentBaseRel);

  const recentRegPlenaries = (state.councils?.[leagueId]?.plenaryHistory ?? [])
    .filter((v) => v.divisionId === division.id && v.type === 'regulation_proposal')
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Seletor de divisões da liga */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {leagueDivisions.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDivisionId(d.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                division.id === d.id
                  ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#F2D675]'
                  : 'border-[#252B3B] bg-[#11141C] text-[#98A0B3] hover:text-[#F1EFEA]'
              }`}
            >
              {d.shortName}
            </button>
          ))}
        </div>
        <div className="text-xs text-[#98A0B3]">
          Vencimento da caixinha:{' '}
          <span className="font-semibold text-[#F1EFEA]">
            {formatMonthBadge(state.year, CAIXINHA_DUE_MONTH)} (Agosto)
          </span>
        </div>
      </div>

      {/* Alerta de caixa negativo (+30% na contribuição das escolas) */}
      {(fund.balance < 0 || fund.deficitSurchargeActive) && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/45 bg-red-500/10 px-4 py-3 text-xs text-red-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <div>
            <span className="font-semibold text-red-300">
              Caixa da Liga Negativo ({formatCurrency(fund.balance)}) · Acréscimo de +30% nas contribuições:{' '}
            </span>
            Para recompor a tesouraria após sanções e despesas, a cota da caixinha de todas as escolas
            do {division.shortName} foi elevada automaticamente em{' '}
            <strong className="font-mono text-red-200">+30%</strong> até o saldo voltar a ficar
            positivo.
          </div>
        </div>
      )}

      {/* KPIs do Fundo da Divisão */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className={`rounded-xl border p-4 ${
            fund.balance < 0
              ? 'border-red-500/45 bg-red-500/[0.06]'
              : 'border-[#252B3B] bg-[#11141C]'
          }`}
        >
          <div className="flex items-center gap-2 text-xs text-[#98A0B3]">
            <Coins className={`h-3.5 w-3.5 ${fund.balance < 0 ? 'text-red-400' : 'text-[#D4AF37]'}`} />
            Saldo da Caixinha ({league.acronym})
          </div>
          <div
            className={`mt-2 font-mono text-xl font-bold tabular-nums ${
              fund.balance < 0 ? 'text-red-400' : 'text-[#F7F5F0]'
            }`}
          >
            {formatCurrency(fund.balance)}
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1D2230]">
            <div
              className={`h-full transition-all ${fund.balance < 0 ? 'bg-red-500' : healthLabel.bar}`}
              style={{
                width: `${Math.max(0, Math.min(100, Math.round((Math.max(0, healthRatio) / 1.4) * 100)))}%`,
              }}
            />
          </div>
          <div className={`mt-1.5 text-[11px] font-medium ${fund.balance < 0 ? 'text-red-300' : healthLabel.cls}`}>
            {fund.balance < 0
              ? 'Déficit ativo · Cotas acrescidas em +30%'
              : `${healthPct}% da meta · ${healthLabel.text}`}
          </div>
        </div>

        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4">
          <div className="flex items-center gap-2 text-xs text-[#98A0B3]">
            <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
            Agremiações no Grupo
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold tabular-nums text-[#F7F5F0]">
              {currentCount}
            </span>
            <span className="text-xs text-[#98A0B3]">/ meta oficial: {targetCount}</span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#98A0B3]">
            {reg.expansionRelegationCancelled ? (
              <span className="text-emerald-400">
                Rebaixamento cancelado · +{Math.max(1, targetCount - currentCount)} acesso(s) do grupo inferior
              </span>
            ) : extraRel > 0 ? (
              <span className="text-amber-400">
                +{extraRel} rebaixamento{extraRel > 1 ? 's' : ''} extra ({reg.relegationCount} caem p/ grupo inferior)
              </span>
            ) : currentCount < targetCount ? (
              <span className="text-emerald-400">
                +{targetCount - currentCount} vaga{targetCount - currentCount > 1 ? 's' : ''} aberta{targetCount - currentCount > 1 ? 's' : ''} para próximo ano
              </span>
            ) : (
              <span>Grupo dentro do tamanho regulamentar ({reg.relegationCount} caem)</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4">
          <div className="flex items-center gap-2 text-xs text-[#98A0B3]">
            <Scale className="h-3.5 w-3.5 text-[#D4AF37]" />
            Arrecadado em {state.year}
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-[#F7F5F0]">
            {formatCurrency(fund.collectedThisYear)}
          </div>
          <div className="mt-1.5 text-[11px] text-[#98A0B3]">
            Multas retidas: <span className="font-mono text-[#F1EFEA]">{formatCurrency(fund.finesCollectedThisYear)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4">
          <div className="flex items-center gap-2 text-xs text-[#98A0B3]">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            Cumprimento das Cotas
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold tabular-nums text-emerald-400">
              {paidCount}/{obligationsList.length}
            </span>
            <span className="text-xs text-[#98A0B3]">em dia</span>
          </div>
          <div className="mt-1.5 text-[11px]">
            {defaultedCount > 0 ? (
              <span className="text-red-400">
                {defaultedCount} {defaultedCount === 1 ? 'escola multada (em crise)' : 'escolas multadas (em crise)'}
              </span>
            ) : (
              <span className="text-[#98A0B3]">Nenhuma escola inadimplente até agora</span>
            )}
          </div>
        </div>
      </div>

      {/* Reajuste Quinquenal da Caixinha (+7% a cada 5 temporadas) + eventual multa do MP */}
      {(() => {
        const adj = getCaixinhaAdjustmentMeta(state.year);
        const mult = fund.adjustmentMultiplier ?? adj.multiplier;
        const nextAdjYear = fund.nextAdjustmentYear ?? adj.nextAdjustmentYear;
        const yearsLeft = Math.max(1, nextAdjYear - state.year);
        const pctLabel = Math.round(CAIXINHA_ADJUSTMENT_RATE * 100);
        const watch = getLeagueProsecutorWatch(state, leagueId);
        const recentMpFine = watch.interventions.find(
          (i) => i.divisionId === division.id && i.year >= state.year - 2
        );
        return (
          <div className="space-y-3">
            <div className="flex flex-col gap-3 rounded-xl border border-[#252B3B] bg-[#10131B] px-4 py-3.5 text-xs md:flex-row md:items-center md:justify-between">
              <div className="space-y-0.5">
                <div className="font-semibold text-[#F1EFEA]">
                  Reajuste Quinquenal da Caixinha (+{pctLabel}% a cada {CAIXINHA_ADJUSTMENT_INTERVAL_YEARS} temporadas)
                </div>
                <p className="text-[#98A0B3]">
                  Fator vigente:{' '}
                  <span className="font-mono font-semibold tabular-nums text-[#F2D675]">
                    {mult.toFixed(2)}×
                  </span>{' '}
                  · Custo anual por escola:{' '}
                  <span className="font-mono tabular-nums text-[#E6E3DC]">
                    {formatCurrency(fund.annualCostPerSchool)}
                  </span>{' '}
                  · Meta saudável:{' '}
                  <span className="font-mono tabular-nums text-[#E6E3DC]">
                    {formatCurrency(fund.healthyTarget)}
                  </span>
                </p>
              </div>
              <div className="shrink-0 text-left md:text-right">
                <div className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                  Próximo reajuste: {nextAdjYear}
                </div>
                <div className="text-[11px] text-[#8A93A8]">
                  {adj.isAdjustmentYear
                    ? `Ciclo #${adj.cycle} (+${pctLabel}%) aplicado nesta temporada`
                    : `Falta${yearsLeft === 1 ? '' : 'm'} ${yearsLeft} ${yearsLeft === 1 ? 'temporada' : 'temporadas'} · escolas precisam acompanhar`}
                </div>
              </div>
            </div>

            {recentMpFine && (
              <div className="flex flex-col gap-1 rounded-xl border border-red-500/35 bg-red-500/[0.07] px-4 py-3 text-xs text-red-100 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-semibold text-red-300">
                    Multa do Ministério Público ({recentMpFine.year}):
                  </span>{' '}
                  {formatCurrency(recentMpFine.fineAmount)} ({recentMpFine.finePct}% da caixinha) por excesso de viradas de mesa
                  {recentMpFine.annulledDecision ? ' · Virada de mesa ANULADA.' : '.'}
                </div>
                <span className="font-mono text-[11px] tabular-nums text-red-200/80 shrink-0">
                  Saldo após multa: {formatCurrency(recentMpFine.fundBalanceAfter)}
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Aviso de expansão aprovada (cancelamento automático de rebaixamento + acesso exato do grupo inferior) */}
      {reg.expansionRelegationCancelled && !isBottom && (() => {
        const lowerId = getLowerDivisionId(division);
        const lowerDiv = lowerId ? state.divisions[lowerId] : null;
        const exactPromo = lowerDiv?.regulation.promotionCount ?? Math.max(1, targetCount - currentCount);
        return (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <strong className="font-semibold text-emerald-300">
                Expansão automática ativa em {state.year} ({currentCount} → {targetCount} escolas):
              </strong>{' '}
              o rebaixamento no {division.shortName} foi <strong>automaticamente cancelado</strong> e subirão
              exatamente <strong>{exactPromo}</strong>{' '}
              {exactPromo === 1 ? 'agremiação' : 'agremiações'} do{' '}
              <strong>{lowerDiv?.shortName ?? 'grupo inferior'}</strong> (respeitando a ordem oficial de
              classificação) para completar as vagas.
            </div>
          </div>
        );
      })()}

      {/* Aviso de rebaixamento compensatório / readequação pós-virada de mesa */}
      {extraRel > 0 && !reg.viradaDeMesaActive && !reg.expansionRelegationCancelled && (() => {
        const lowerId = getLowerDivisionId(division);
        const lowerDiv = lowerId ? state.divisions[lowerId] : null;
        const cutRank = reg.relegationCutoffRank ?? Math.max(3, currentCount - reg.relegationCount + 1);
        const isFromVirada = reg.compensatoryReason === 'virada_de_mesa';
        return (
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <strong className="font-semibold text-amber-300">
                {isFromVirada
                  ? `Readequação automática pós-virada de mesa em ${state.year}:`
                  : `Redução / compensação automática de vagas ativa em ${state.year}:`}
              </strong>{' '}
              o {division.shortName} está inchado com <strong>{currentCount}</strong> agremiações para o
              limite oficial de <strong>{targetCount}</strong>. O descenso subiu automaticamente de{' '}
              <strong>{reg.baseRelegationCount ?? reg.relegationCount - extraRel}</strong> para{' '}
              <strong>
                {reg.relegationCount} rebaixadas ({cutRank}º ao {currentCount}º lugar)
              </strong>{' '}
              para retornar ao padrão de {targetCount} escolas, com recebimento automático pelo{' '}
              <strong>{lowerDiv?.shortName ?? 'grupo inferior'}</strong>.
            </div>
          </div>
        );
      })()}

      {/* Obrigação da escola do jogador */}
      {isPlayerInDiv && playerOb && !state.directorMode && (
        <section
          className={`rounded-xl border p-5 ${
            playerOb.status === 'defaulted'
              ? 'border-red-500/45 bg-red-500/10'
              : playerOb.status === 'paid'
                ? 'border-emerald-500/35 bg-emerald-500/8'
                : currentMonth >= 5
                  ? 'border-amber-500/45 bg-amber-500/10'
                  : 'border-[#D4AF37]/40 bg-[#11141C]'
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#D4AF37]">
                Obrigação da sua agremiação · {playerOb.tierLabel}
              </div>
              <h3 className="text-base font-semibold text-[#F7F5F0]">
                {playerOb.status === 'paid'
                  ? `Caixinha quitada (${formatCurrency(playerOb.amountDue)})`
                  : playerOb.status === 'defaulted'
                    ? `Inadimplente · Multa de ${formatCurrency(playerOb.fineAmount)} aplicada`
                    : `Cota pendente: ${formatCurrency(playerOb.amountDue)}`}
              </h3>
              <p className="text-xs text-[#C6CBD6]">
                {playerOb.status === 'paid'
                  ? managedSchool.financialCrisis?.settled
                    ? 'Cota regularizada com atraso. A crise foi atenuada, mas o atraso no barracão deixa sequela leve (-0,1 pt na apuração).'
                    : 'Sua escola cumpriu a obrigação com a liga e está livre de multas nesta temporada.'
                  : playerOb.status === 'defaulted'
                    ? `Crise financeira ativa! Barracão sofrendo atraso de -${managedSchool.financialCrisis?.barracaoDelayPct ?? 30}% e penalidade prevista de -${((managedSchool.financialCrisis?.scorePenaltyTenths ?? 2) / 10).toFixed(1).replace('.', ',')} pt na apuração. Regularize a cota para atenuar os danos.`
                    : `As escolas com maior capacidade financeira arcam com cotas maiores. Se não quitar até o fim de Agosto (${formatMonthBadge(state.year, CAIXINHA_DUE_MONTH)}), a escola será multada em 45%, entrará em crise e atrasará o barracão.`}
              </p>
            </div>

            {playerOb.status !== 'paid' && !isCarnavalesco && (
              <button
                type="button"
                disabled={
                  state.phase !== 'preparation' ||
                  managedSchool.budget < Math.max(0, playerOb.amountDue - playerOb.amountPaid)
                }
                onClick={() => onPayCaixinha(managedSchool.id)}
                className="shrink-0 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
              >
                {playerOb.status === 'defaulted'
                  ? `Regularizar cota (${formatCurrency(Math.max(0, playerOb.amountDue - playerOb.amountPaid))})`
                  : `Quitar caixinha (${formatCurrency(Math.max(0, playerOb.amountDue - playerOb.amountPaid))})`}
              </button>
            )}
            {playerOb.status !== 'paid' && isCarnavalesco && (
              <span className="shrink-0 rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-[11px] text-[#98A0B3]">
                Pagamento da caixinha exclusivo do Presidente
              </span>
            )}
          </div>
        </section>
      )}

      {/* Plenária de Regulamento: Acesso e Descenso conforme o Saldo da Caixinha */}
      <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[#F7F5F0]">
              Plenária de Regulamento · Acesso e Descenso ({division.shortName})
            </h3>
            <p className="text-xs text-[#98A0B3]">
              Conforme o saldo da caixinha da liga, qualquer agremiação do grupo pode propor
              alterações diretas nas vagas de <strong className="text-[#F1EFEA]">acesso (sobem)</strong> e{' '}
              <strong className="text-[#F1EFEA]">descenso (caem)</strong> para votação imediata em plenária.
            </p>
            <p className={`text-[11px] font-medium ${healthLabel.cls}`}>
              {caixinhaBounds.recommendation}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2.5 shrink-0">
            {!isTop && (
              <label className="block text-[11px] text-[#98A0B3]">
                <span>Sobem (1–{caixinhaBounds.maxPromotion})</span>
                <select
                  disabled={!canProposeAccessRel}
                  value={effectiveDraftProm}
                  onChange={(e) => setDraftPromotion(Number(e.target.value))}
                  className="mt-1 block rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-45"
                >
                  {Array.from(
                    { length: caixinhaBounds.maxPromotion - caixinhaBounds.minPromotion + 1 },
                    (_, i) => caixinhaBounds.minPromotion + i
                  ).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'sobe' : 'sobem'}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!isBottom && (
              <label className="block text-[11px] text-[#98A0B3]">
                <span>Caem (1–{caixinhaBounds.maxRelegation})</span>
                <select
                  disabled={!canProposeAccessRel || Boolean(reg.viradaDeMesaActive)}
                  value={effectiveDraftRel}
                  onChange={(e) => setDraftRelegation(Number(e.target.value))}
                  className="mt-1 block rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-45"
                >
                  {Array.from(
                    { length: caixinhaBounds.maxRelegation - caixinhaBounds.minRelegation + 1 },
                    (_, i) => caixinhaBounds.minRelegation + i
                  ).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'cai' : 'caem'}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              disabled={!canProposeAccessRel || !hasAccessRelChange}
              onClick={() => {
                if (alreadySubmittedRegThisSeason) return;
                onSubmitRegulationProposal(division.id, {
                  ...reg,
                  promotionCount: effectiveDraftProm,
                  relegationCount: effectiveDraftRel,
                });
                setDraftPromotion(reg.promotionCount);
                setDraftRelegation(currentBaseRel);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#D4AF37]/15 px-3.5 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/25 disabled:opacity-40 cursor-pointer"
            >
              <Vote className="h-3.5 w-3.5" />
              {alreadySubmittedRegThisSeason
                ? 'Proposta já submetida'
                : !regEligibility.canEditAccessRelegation
                  ? 'Fixo em 1 (≤ 12 escolas)'
                  : !canProposeAccessRel
                    ? `Somente ${division.shortName} propõe`
                    : 'Propor na Plenária'}
            </button>
          </div>
        </div>

        {/* Histórico recente de plenárias de regulamento (acesso, descenso e regras do grupo) */}
        {recentRegPlenaries.length > 0 ? (
          <div className="space-y-2">
            {recentRegPlenaries.map((rec) => {
              const isOpen = expandedVoteId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-4 py-3 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedVoteId(isOpen ? null : rec.id)}
                    className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[#D4AF37]">{rec.year}</span>
                      <span className="mx-2 text-[#475467]">·</span>
                      <span
                        className={`font-semibold ${
                          rec.approved ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {rec.approved ? 'Aprovada' : 'Rejeitada'} ({rec.votesFor}×{rec.votesAgainst})
                      </span>
                      <span className="ml-2 text-[#C6CBD6]">{rec.summary}</span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-[#98A0B3]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#98A0B3]" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="mt-3 grid gap-1.5 border-t border-[#1D2230] pt-3 sm:grid-cols-2">
                      {rec.ballots.map((b) => (
                        <div
                          key={b.schoolId}
                          className="flex items-start justify-between gap-2 rounded border border-[#1D2230] bg-[#11141C] px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#F1EFEA]">
                              {b.schoolName}{' '}
                              <span className="font-normal text-[#98A0B3]">({b.presidentName})</span>
                            </div>
                            <div className="text-[11px] text-[#98A0B3]">{b.reason}</div>
                          </div>
                          <span
                            className={`shrink-0 text-[11px] font-semibold ${
                              b.vote === 'for'
                                ? 'text-emerald-400'
                                : b.vote === 'abstain'
                                  ? 'text-[#98A0B3]'
                                  : 'text-red-400'
                            }`}
                          >
                            {b.vote === 'for' ? 'A favor' : b.vote === 'abstain' ? 'Abst.' : 'Contra'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-[#252B3B] bg-[#0B0E14]/60 px-4 py-3 text-xs text-[#98A0B3]">
            Nenhuma plenária de acesso/descenso votada recentemente neste grupo. Ajuste as vagas
            acima dentro do limite da caixinha ou aguarde pautas individuais das escolas da IA em Maio.
          </div>
        )}
      </section>

      {/* Tabela de contribuições das escolas do grupo */}
      <section className="rounded-xl border border-[#252B3B] bg-[#11141C] overflow-hidden">
        <div className="border-b border-[#252B3B] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F7F5F0]">
            Rateio da Caixinha — {division.name} ({state.year})
          </h3>
          <p className="mt-0.5 text-xs text-[#98A0B3]">
            Cotas progressivas calculadas pela capacidade financeira de cada agremiação do grupo.
          </p>
        </div>
        <div className="overflow-x-auto touch-scroll-x">
          <table className="w-full min-w-[580px] text-left text-xs">
            <thead className="border-b border-[#252B3B] bg-[#0B0E14] text-[#98A0B3]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Agremiação</th>
                <th className="px-4 py-2.5 font-medium">Faixa</th>
                <th className="px-4 py-2.5 font-medium text-right">Cota</th>
                <th className="px-4 py-2.5 font-medium text-right">Multa</th>
                <th className="px-4 py-2.5 font-medium">Situação</th>
                <th className="px-4 py-2.5 font-medium text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2230]">
              {groupSchools.map((s) => {
                const ob = fund.obligations[s.id];
                if (!ob) return null;
                const isMine = s.id === managedSchoolId && !state.directorMode;
                const canPayRow =
                  ob.status !== 'paid' &&
                  state.phase === 'preparation' &&
                  (state.directorMode || (isMine && !isCarnavalesco));

                return (
                  <tr
                    key={s.id}
                    className={isMine ? 'bg-[#D4AF37]/8' : 'hover:bg-white/[0.02]'}
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <SchoolCrest school={s} size={24} />
                        <div>
                          <div className="font-medium text-[#F1EFEA]">
                            {s.shortName}
                            {isMine && <span className="ml-1.5 text-[11px] text-[#D4AF37]">· Você</span>}
                          </div>
                          <div className="text-[11px] text-[#98A0B3]">
                            Caixa: <span className={s.budget < 0 ? 'text-red-400 font-mono' : 'font-mono'}>{formatCurrency(s.budget)}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-[#C6CBD6]">{ob.tierLabel}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#F1EFEA]">
                      {formatCurrency(ob.amountDue)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {ob.fineAmount > 0 ? (
                        <span className="text-red-400">{formatCurrency(ob.fineAmount)}</span>
                      ) : (
                        <span className="text-[#667085]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {ob.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {s.financialCrisis?.settled ? 'Regularizada (atraso)' : 'Em dia'}
                        </span>
                      ) : ob.status === 'defaulted' ? (
                        <span className="inline-flex items-center gap-1 text-red-400 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Multada · Em crise (-{((s.financialCrisis?.scorePenaltyTenths ?? 2) / 10).toFixed(1).replace('.', ',')} pt)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#98A0B3]">
                          <Clock className="h-3.5 w-3.5" />
                          Pendente
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {canPayRow ? (
                        <button
                          type="button"
                          disabled={s.budget < Math.max(0, ob.amountDue - ob.amountPaid)}
                          onClick={() => onPayCaixinha(s.id)}
                          className="rounded border border-[#D4AF37]/60 bg-[#D4AF37]/12 px-2.5 py-1 text-[11px] font-semibold text-[#F2D675] hover:bg-[#D4AF37]/22 disabled:opacity-35 cursor-pointer"
                        >
                          {ob.status === 'defaulted' ? 'Regularizar' : 'Pagar'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#667085]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

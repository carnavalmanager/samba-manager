/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  Building2,
  Clock,
  Coins,
  Flame,
  Handshake,
  Landmark,
  Mail,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { Division, GameState, School, SponsorTier } from '../types/carnaval';
import { CARNAVAL_SCHEDULE } from '../engine/calendar';
import { ECONOMY_REGIME_LABELS, getEconomyState } from '../engine/economy';
import {
  REAL_BRAZILIAN_BANKS,
  TOTAL_SPONSOR_BRANDS,
  computeAnnualSubsidy,
  computeMonthlySocioRevenue,
  getDynamicBankOffer,
  getSchoolCommercialMoral,
  getSchoolInfrastructure,
  getUpgradeCost,
} from '../engine/finance';
import { getSchoolPatron } from '../engine/patrons';
import { formatCurrency } from '../engine/scoring';

interface FinanceAndInfraPanelProps {
  state: GameState;
  school: School;
  division: Division;
  canManage: boolean;
  onUpgradeInfra: (kind: 'barracao' | 'quadra' | 'socio') => void;
  onRespondSponsorProposal?: (proposalId: string, accept: boolean) => void;
  onTakeLoan: (bankName: string, amount: number, termYears: number) => void;
  onPayoffLoan: (loanId: string) => void;
  onRespondPatronInvite: (inviteId: string, accept: boolean) => void;
  onBreakPatronTies: () => void;
}

export function FinanceAndInfraPanel({
  state,
  school,
  division,
  canManage,
  onUpgradeInfra,
  onRespondSponsorProposal,
  onTakeLoan,
  onPayoffLoan,
  onRespondPatronInvite,
  onBreakPatronTies,
}: FinanceAndInfraPanelProps) {
  const [selectedBank, setSelectedBank] = useState(REAL_BRAZILIAN_BANKS[0].bankName);
  const [loanPct, setLoanPct] = useState(35);
  const [loanYears, setLoanYears] = useState(2);

  const econ = getEconomyState(state);
  const infra = getSchoolInfrastructure(school);
  const subsidy = school.lastSubsidy ?? computeAnnualSubsidy(division, state.year);
  const monthlySocio = computeMonthlySocioRevenue(school, division, econ.priceIndex);
  const commercialMoral = getSchoolCommercialMoral(school, division);
  const activeSponsors = (school.sponsors ?? []).filter((s) => s.endYear >= state.year);
  const pendingSponsorProposals = (state.sponsorProposals ?? []).filter(
    (p) => p.schoolId === school.id && p.status === 'pending' && p.year === state.year
  );
  const activeLoans = (school.loans ?? []).filter((l) => l.remainingBalance > 0);
  const dynamicBanks = REAL_BRAZILIAN_BANKS.map((b) => getDynamicBankOffer(b, econ, school));
  const bankObj = dynamicBanks.find((b) => b.bankName === selectedBank) ?? dynamicBanks[0];
  const maxBankCredit = bankObj.effectiveMaxCredit;
  const desiredLoan = Math.max(
    10_000,
    Math.min(maxBankCredit, Math.round(((maxBankCredit * loanPct) / 100) / 1000) * 1000)
  );

  const patron = getSchoolPatron(state, school);
  const pendingInvites = (state.patronInvites ?? []).filter(
    (inv) => inv.schoolId === school.id && inv.status === 'pending'
  );

  const tierBadge = (tier?: SponsorTier) => {
    if (tier === 'elite') {
      return {
        label: 'Marca Famosa',
        cls: 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F2D675]',
      };
    }
    if (tier === 'regional') {
      return {
        label: 'Regional',
        cls: 'border-sky-400/40 bg-sky-500/10 text-sky-300',
      };
    }
    return {
      label: 'Local',
      cls: 'border-white/15 bg-white/5 text-[#98A0B3]',
    };
  };

  const barracCost = getUpgradeCost(division, 'barracao', infra.barracaoLevel, econ.priceIndex);
  const quadraCost = getUpgradeCost(division, 'quadra', infra.quadraLevel, econ.priceIndex);
  const socioCost = getUpgradeCost(division, 'socio', infra.socioTorcedorLevel, econ.priceIndex);

  const econTone =
    econ.regime === 'crise'
      ? 'border-red-500/40 bg-red-500/10 text-red-300'
      : econ.regime === 'alta'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
        : econ.regime === 'deflacao'
          ? 'border-sky-400/40 bg-sky-500/10 text-sky-300'
          : econ.regime === 'estavel'
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
            : 'border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#F2D675]';

  return (
    <div className="space-y-6">
      {/* Termômetro Econômico — Inflação Flutuante */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
              {econ.trend === 'falling' ? (
                <TrendingDown className="h-4 w-4 text-emerald-400" />
              ) : (
                <TrendingUp className="h-4 w-4 text-[#D4AF37]" />
              )}
              Termômetro Econômico · Inflação Flutuante
            </div>
            <p className="mt-1 text-xs text-[#98A0B3]">{econ.lastHeadline}</p>
          </div>
          <span className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${econTone}`}>
            {ECONOMY_REGIME_LABELS[econ.regime]} · {econ.annualRatePct >= 0 ? '+' : ''}
            {econ.annualRatePct.toFixed(1)}% a.a.
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-2.5">
            <div className="text-[10px] text-[#7B849B]">Índice de Preços</div>
            <div className="mt-0.5 font-mono font-bold text-[#F7F5F0]">
              {econ.priceIndex.toFixed(2).replace('.', ',')}x
            </div>
          </div>
          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-2.5">
            <div className="text-[10px] text-[#7B849B]">Tendência</div>
            <div
              className={`mt-0.5 font-semibold ${
                econ.trend === 'rising'
                  ? 'text-amber-300'
                  : econ.trend === 'falling'
                    ? 'text-emerald-400'
                    : 'text-[#C6CBD6]'
              }`}
            >
              {econ.trend === 'rising'
                ? 'Em alta'
                : econ.trend === 'falling'
                  ? 'Em queda'
                  : 'Estável'}
            </div>
          </div>
          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-2.5">
            <div className="text-[10px] text-[#7B849B]">Ofertas Patrocínio</div>
            <div
              className={`mt-0.5 font-mono font-bold ${
                econ.sponsorMultiplier >= 1 ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {Math.round(econ.sponsorMultiplier * 100)}%
            </div>
          </div>
          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-2.5">
            <div className="text-[10px] text-[#7B849B]">Aportes Patronos</div>
            <div
              className={`mt-0.5 font-mono font-bold ${
                econ.patronMultiplier >= 1 ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {Math.round(econ.patronMultiplier * 100)}%
            </div>
          </div>
        </div>
      </div>
      {/* Convites de Contraventores (Abril / Maio) */}
      {pendingInvites.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            Convite de Apadrinhamento (Bastidores · Abril/Maio)
          </div>
          {pendingInvites.map((inv) => (
            <div
              key={inv.id}
              className="rounded-lg border border-amber-500/30 bg-[#0D1017] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#F7F5F0]">
                    {inv.patronName}{' '}
                    <span className="text-xs font-normal text-amber-300">({inv.patronNickname})</span>
                  </div>
                  <div className="text-[11px] text-[#98A0B3]">
                    Fortuna estimada: <strong className="text-[#F2D675]">{formatCurrency(inv.patronFortune)}</strong> ·
                    Perfil de risco (MP): <strong className="text-amber-300">{inv.riskLabel}</strong> ·
                    Influência na liga: <strong className="text-emerald-400">+{inv.leagueInfluenceBonus}</strong>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#98A0B3]">Oferta anual (comunidade)</div>
                  <div className="font-mono text-base font-bold text-emerald-400">
                    +{formatCurrency(inv.annualOffer)}
                  </div>
                </div>
              </div>
              <p className="text-xs italic text-[#C6CBD6]">{inv.message}</p>
              <p className="text-[11px] text-[#7B849B]">
                Aviso: Patronos são geridos de forma autônoma e podem tentar influenciar notas na apuração (com risco de investigação e punição pelo Ministério Público).
              </p>
              {canManage && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onRespondPatronInvite(inv.id, true)}
                    className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-[#090B10] hover:bg-amber-300 cursor-pointer"
                  >
                    Aceitar Apadrinhamento ({formatCurrency(inv.annualOffer)})
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondPatronInvite(inv.id, false)}
                    className="rounded-lg border border-[#252B3B] bg-[#151924] px-3.5 py-1.5 text-xs font-medium text-[#C6CBD6] hover:text-white cursor-pointer"
                  >
                    Recusar e manter independência
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Subvenções + Patrono Ativo */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
            <Landmark className="h-4 w-4" />
            Subvenções Oficiais ({subsidy.year})
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3 text-xs">
            <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3">
              <div className="text-[#98A0B3]">Prefeitura ({division.city})</div>
              <div className="mt-1 font-mono font-semibold text-[#F7F5F0]">
                {formatCurrency(subsidy.municipalAmount)}
              </div>
            </div>
            <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3">
              <div className="text-[#98A0B3]">Governo do Estado</div>
              <div className="mt-1 font-mono font-semibold text-[#F7F5F0]">
                {formatCurrency(subsidy.stateAmount)}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3">
              <div className="text-emerald-300">Total Anual</div>
              <div className="mt-1 font-mono font-bold text-emerald-300">
                {formatCurrency(subsidy.totalAmount)}
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-[#7B849B]">
            Creditadas automaticamente a cada virada de temporada conforme a cidade e o grupo da agremiação.
          </p>
        </div>

        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Sparkles className="h-4 w-4" />
              Patrono / Contraventor (Gestão Especializada)
            </div>
            {patron && canManage && (
              <button
                type="button"
                onClick={onBreakPatronTies}
                className="text-[11px] text-red-400 hover:underline cursor-pointer"
              >
                Romper vínculo
              </button>
            )}
          </div>
          {patron ? (
            <div className="mt-3 space-y-1.5 text-xs">
              <div className="text-sm font-semibold text-[#F7F5F0]">
                {patron.name} <span className="text-amber-300">({patron.nickname})</span>
              </div>
              <div className="text-[#98A0B3]">
                Fortuna: <strong className="text-[#F2D675]">{formatCurrency(patron.fortune)}</strong> ·
                Repasse anual: <strong className="text-emerald-400">{formatCurrency(patron.annualPayout ?? 0)}</strong>
              </div>
              {patron.relegatedGraceSeasonYear && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                  Temporada de carência ({patron.relegatedGraceSeasonYear}): na 3ª divisão ou inferior, o patrono permanece por 1 temporada para tentar o acesso; se a escola não subir, o vínculo se encerra automaticamente.
                </div>
              )}
              <div className="text-[11px] text-[#7B849B]">{patron.bio}</div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-[#98A0B3]">
              A {school.shortName} atua de forma independente. Convites de patronos (exclusivos por escola e focados apenas na <strong>1ª e 2ª divisões</strong>) chegam após as apurações nos meses de <strong>Abril e Maio</strong>.
            </p>
          )}
        </div>
      </div>

      {/* Infraestrutura & Sócio-Torcedor */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
          <Wrench className="h-4 w-4 text-[#D4AF37]" />
          Infraestrutura &amp; Sócio-Torcedor
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F7F5F0] flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Barracão
                </span>
                <span className="font-mono text-[#F2D675]">Nível {infra.barracaoLevel}/5</span>
              </div>
              <p className="mt-1.5 text-[11px] text-[#98A0B3]">
                Acelera o avanço orgânico mensal de alegorias e fantasias (+{Math.max(0, infra.barracaoLevel - 1)}%/mês) e eleva prestígio.
              </p>
            </div>
            <button
              type="button"
              disabled={!canManage || infra.barracaoLevel >= 5}
              onClick={() => onUpgradeInfra('barracao')}
              className="w-full rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 disabled:opacity-40 cursor-pointer"
            >
              {infra.barracaoLevel >= 5 ? 'Nível Máximo' : `Reformar · ${formatCurrency(barracCost)}`}
            </button>
          </div>

          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F7F5F0] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Quadra de Ensaios
                </span>
                <span className="font-mono text-[#F2D675]">Nível {infra.quadraLevel}/5</span>
              </div>
              <p className="mt-1.5 text-[11px] text-[#98A0B3]">
                Fortalece a comunidade (+2 por reforma) e melhora o rendimento dos ensaios rumo à avenida.
              </p>
            </div>
            <button
              type="button"
              disabled={!canManage || infra.quadraLevel >= 5}
              onClick={() => onUpgradeInfra('quadra')}
              className="w-full rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 disabled:opacity-40 cursor-pointer"
            >
              {infra.quadraLevel >= 5 ? 'Nível Máximo' : `Reformar · ${formatCurrency(quadraCost)}`}
            </button>
          </div>

          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F7F5F0] flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  Sócio-Torcedor
                </span>
                <span className="font-mono text-emerald-400">
                  {infra.socioTorcedorLevel === 0 ? 'Inativo' : `Nível ${infra.socioTorcedorLevel}/5`}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-[#98A0B3]">
                {infra.socioTorcedorLevel > 0
                  ? `${infra.socioMembers.toLocaleString('pt-BR')} sócios ativos gerando ~${formatCurrency(monthlySocio)}/mês.`
                  : 'Abra o programa oficial de sócios para gerar receita mensal recorrente.'}
              </p>
              {typeof infra.lastSocioDelta === 'number' && infra.lastSocioDelta !== 0 && (
                <p
                  className={`mt-1 text-[10px] font-medium ${
                    infra.lastSocioDelta > 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  Última variação: {infra.lastSocioDelta > 0 ? `+${infra.lastSocioDelta.toLocaleString('pt-BR')}` : infra.lastSocioDelta.toLocaleString('pt-BR')} sócios
                  {infra.lastSocioReason ? ` · ${infra.lastSocioReason}` : ''}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={!canManage || infra.socioTorcedorLevel >= 5}
              onClick={() => onUpgradeInfra('socio')}
              className="w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 cursor-pointer"
            >
              {infra.socioTorcedorLevel >= 5
                ? 'Nível Máximo'
                : infra.socioTorcedorLevel === 0
                  ? `Abrir Programa · ${formatCurrency(socioCost)}`
                  : `Expandir · ${formatCurrency(socioCost)}`}
            </button>
          </div>
        </div>
      </div>

      {/* Patrocínios — Propostas Espontâneas do Mercado */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
              <Handshake className="h-4 w-4 text-[#D4AF37]" />
              Patrocínios Oficiais ({activeSponsors.length}/3 ativos)
            </div>
            <div className="mt-0.5 text-[11px] text-[#98A0B3]">
              Mercado com <strong className="font-mono text-[#F2D675]">{TOTAL_SPONSOR_BRANDS.toLocaleString('pt-BR')}</strong> marcas ·
              Moral comercial <strong className="font-mono text-emerald-400">{commercialMoral}/100</strong> · {division.shortName}
            </div>
          </div>
          <div className="text-[11px] text-[#7B849B] sm:text-right">
            Propostas chegam espontaneamente do mercado conforme prestígio, grupo e resultados.
          </div>
        </div>

        {/* Propostas recebidas espontaneamente dos patrocinadores */}
        {pendingSponsorProposals.length > 0 ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.04] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <Mail className="h-3.5 w-3.5" />
                Propostas de Mercado Recebidas ({pendingSponsorProposals.length})
              </span>
              <span className="text-[11px] text-[#98A0B3]">
                Ofertas não respondidas expiram com o avanço dos meses
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {pendingSponsorProposals.map((prop) => {
                const badge = tierBadge(prop.tier);
                const expSchedule = prop.expiresMonth
                  ? CARNAVAL_SCHEDULE[Math.min(CARNAVAL_SCHEDULE.length - 1, Math.max(0, prop.expiresMonth - 1))]
                  : null;
                return (
                  <div
                    key={prop.id}
                    className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3.5 text-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-semibold text-[#F7F5F0]">{prop.brandName}</span>
                          <span className={`text-[10px] font-semibold uppercase ${badge.cls.split(' ').find((c) => c.startsWith('text-')) ?? 'text-[#98A0B3]'}`}>
                            · {badge.label}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#7B849B]">
                          {prop.sector} · {prop.termYears} {prop.termYears === 1 ? 'temporada' : 'temporadas'}
                          {expSchedule ? (
                            <span className="ml-1.5 inline-flex items-center gap-1 text-amber-300/90">
                              · <Clock className="h-3 w-3" /> até {expSchedule.shortName}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono font-bold tabular-nums text-emerald-400">
                        +{formatCurrency(prop.annualValue)}/ano
                      </div>
                    </div>
                    <p className="text-[11px] text-[#B8BECB] leading-snug">{prop.message}</p>
                    {prop.competingInterest && (
                      <div className="flex items-center gap-1.5 text-[10.5px] text-amber-300">
                        <Flame className="h-3 w-3 shrink-0" />
                        <span>{prop.competingInterest}</span>
                      </div>
                    )}
                    {prop.objectives && prop.objectives.length > 0 && (
                      <div className="border-t border-white/[0.06] pt-2 text-[10.5px] text-amber-200/90 space-y-0.5">
                        <div className="flex items-center justify-between font-semibold text-amber-300">
                          <span className="inline-flex items-center gap-1">
                            <Target className="h-3 w-3" />
                            Metas contratuais
                          </span>
                          {prop.terminationRiskOnFail ? (
                            <span className="font-mono tabular-nums">Risco rescisão: {prop.terminationRiskOnFail}%</span>
                          ) : null}
                        </div>
                        {prop.objectives.map((ob) => (
                          <div key={ob.id} className="text-[#C6CBD6]">• {ob.label}</div>
                        ))}
                      </div>
                    )}
                    {canManage && onRespondSponsorProposal && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          disabled={activeSponsors.length >= 3}
                          onClick={() => onRespondSponsorProposal(prop.id, true)}
                          className="rounded-md bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-[#090B10] hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                        >
                          Aceitar Proposta
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondSponsorProposal(prop.id, false)}
                          className="rounded-md border border-[#252B3B] bg-[#151924] px-2.5 py-1.5 text-[11px] font-medium text-[#C6CBD6] hover:text-white cursor-pointer"
                        >
                          Recusar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : activeSponsors.length < 3 ? (
          <div className="rounded-lg border border-white/[0.06] bg-[#0D1017] px-4 py-3.5 text-xs text-[#98A0B3]">
            Nenhuma proposta comercial na mesa neste mês. Marcas de mercado observam continuamente a{' '}
            <strong className="text-[#F1EFEA]">{school.shortName}</strong> (prestígio {school.prestige}, comunidade {school.community}, sócios e presença no {division.shortName}) e enviam propostas espontâneas ao longo da preparação.
          </div>
        ) : null}

        {activeSponsors.length > 0 && (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {activeSponsors.map((sp) => {
              const badge = tierBadge(sp.tier);
              return (
                <div
                  key={sp.id}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[#F7F5F0] truncate">{sp.brandName}</span>
                    {sp.tier && (
                      <span className={`shrink-0 text-[10px] font-semibold uppercase ${badge.cls.split(' ').find((c) => c.startsWith('text-')) ?? 'text-[#98A0B3]'}`}>
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#98A0B3]">{sp.sector} · até {sp.endYear}</div>
                  <div className="mt-1 font-mono font-bold tabular-nums text-emerald-300">
                    +{formatCurrency(sp.annualValue)}/ano
                  </div>
                  {sp.objectives && sp.objectives.length > 0 && (
                    <div className="mt-2 border-t border-emerald-500/20 pt-1.5 text-[10px] text-[#D8DDE8] space-y-0.5">
                      <div className="flex items-center justify-between text-amber-300 font-medium">
                        <span className="inline-flex items-center gap-1">
                          <Target className="h-3 w-3" />
                          Metas (+8% bônus)
                        </span>
                        {sp.terminationRiskOnFail ? (
                          <span className="text-[9px] text-amber-200/80 font-mono tabular-nums">
                            Rescisão {sp.terminationRiskOnFail}%
                          </span>
                        ) : null}
                      </div>
                      {sp.objectives.map((ob) => (
                        <div key={ob.id} className="truncate" title={ob.label}>
                          • {ob.label}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Empréstimos Bancários (Bancos Reais) */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
          <Coins className="h-4 w-4 text-[#D4AF37]" />
          Empréstimos Bancários ({activeLoans.length}/2)
        </div>

        {activeLoans.length > 0 && (
          <div className="space-y-2">
            {activeLoans.map((loan) => (
              <div
                key={loan.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/25 bg-red-500/5 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#F7F5F0]">{loan.bankName}</span>
                  <span className="ml-2 text-[#98A0B3]">
                    Saldo: <strong className="font-mono text-red-300">{formatCurrency(loan.remainingBalance)}</strong> ·
                    Parcela: {formatCurrency(loan.annualInstallment)}/ano · {loan.yearsRemaining} ano(s)
                  </span>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => onPayoffLoan(loan.id)}
                    className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    Quitar agora
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {activeLoans.length < 2 && canManage && (
          <div className="space-y-2.5 rounded-lg border border-[#252B3B] bg-[#0D1017] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-[#252B3B]/80 pb-2">
              <span className="text-[#98A0B3]">
                Juros reagindo à inflação ({econ.annualRatePct.toFixed(1)}% a.a. · índice{' '}
                <strong className="text-[#F2D675] font-mono">{econ.priceIndex.toFixed(2)}x</strong>)
              </span>
              <span
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  bankObj.difficultyLabel === 'Facilitado'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : bankObj.difficultyLabel === 'Normal'
                      ? 'bg-sky-500/15 text-sky-300'
                      : bankObj.difficultyLabel === 'Restrito'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-red-500/15 text-red-300'
                }`}
              >
                Crédito {bankObj.difficultyLabel} · Aprovação {bankObj.approvalChancePct}%
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4 items-end">
              <div>
                <label className="block text-[11px] text-[#98A0B3] mb-1">Instituição Bancária</label>
                <select
                  value={selectedBank}
                  onChange={(e) => setSelectedBank(e.target.value)}
                  className="w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-2.5 py-2 text-xs text-[#F1EFEA]"
                >
                  {dynamicBanks.map((b) => (
                    <option key={b.bankName} value={b.bankName}>
                      {b.bankName} ({b.effectiveInterestRatePct}% a.a.)
                    </option>
                  ))}
                </select>
                <div className="mt-1 text-[10px] text-[#98A0B3]">
                  Base {bankObj.interestRatePct}%{' '}
                  {bankObj.inflationSpreadPct >= 0
                    ? `+ ${bankObj.inflationSpreadPct}% inflação`
                    : `${bankObj.inflationSpreadPct}% deflação`}
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#98A0B3] mb-1">
                  Valor ({loanPct}% do limite {formatCurrency(maxBankCredit)})
                </label>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={10}
                  value={loanPct}
                  onChange={(e) => setLoanPct(Number(e.target.value))}
                  className="w-full accent-[#D4AF37]"
                />
                <div className="font-mono text-[#F2D675]">{formatCurrency(desiredLoan)}</div>
              </div>
              <div>
                <label className="block text-[11px] text-[#98A0B3] mb-1">Prazo (anos)</label>
                <select
                  value={Math.min(loanYears, bankObj.effectiveMaxTermYears)}
                  onChange={(e) => setLoanYears(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-2.5 py-2 text-xs text-[#F1EFEA]"
                >
                  {Array.from({ length: bankObj.effectiveMaxTermYears }, (_, i) => i + 1).map((y) => (
                    <option key={y} value={y}>
                      {y} {y === 1 ? 'temporada' : 'temporadas'}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  onTakeLoan(
                    selectedBank,
                    desiredLoan,
                    Math.min(loanYears, bankObj.effectiveMaxTermYears)
                  )
                }
                className="w-full rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E5C458] cursor-pointer"
              >
                Solicitar Crédito ({bankObj.effectiveInterestRatePct}% a.a.)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

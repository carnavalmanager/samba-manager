/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ArrowUpCircle,
  Building2,
  Coins,
  Cpu,
  Landmark,
  Megaphone,
  Shield,
  TrendingUp,
  Users,
} from 'lucide-react';
import { GameState } from '../types/carnaval';
import { computeQuadraProfile, formatBitmaskBinary } from '../engine/aiBinaryEngine';
import { getPriceIndex } from '../engine/economy';
import { getUpgradeCost } from '../engine/finance';
import { getSchoolPatron } from '../engine/patrons';
import { formatCurrency } from '../engine/scoring';

interface SchoolQuadraPanelProps {
  state: GameState;
  schoolId: string;
  readOnly?: boolean;
  onUpgradeInfra?: (schoolId: string, kind: 'barracao' | 'quadra' | 'socio') => void;
  onGoToFinance?: () => void;
}

const SIZE_COLOR: Record<string, string> = {
  Gigante: 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F2D675]',
  Grande: 'border-emerald-500/50 bg-emerald-500/12 text-emerald-300',
  'Média-Grande': 'border-sky-500/50 bg-sky-500/12 text-sky-300',
  Média: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-200',
  Emergente: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  Pequena: 'border-[#3A4256] bg-[#161B27] text-[#98A0B3]',
};

export function SchoolQuadraPanel({
  state,
  schoolId,
  readOnly = false,
  onUpgradeInfra,
  onGoToFinance,
}: SchoolQuadraPanelProps) {
  const school = state.schools[schoolId];
  if (!school) return null;
  const div = state.divisions[school.divisionId];
  const profile = computeQuadraProfile(school, div, state.year);
  const patron = getSchoolPatron(state, school);
  const activeSponsors = (school.sponsors ?? []).filter((s) => s.endYear >= state.year);
  const activeLoans = (school.loans ?? []).filter((l) => l.remainingBalance > 0 && l.yearsRemaining > 0);
  const priceIndex = getPriceIndex(state);
  const quadraCost = profile.quadraLevel < 5 && div ? getUpgradeCost(div, 'quadra', profile.quadraLevel, priceIndex) : null;
  const socioCost = profile.socioLevel < 5 && div ? getUpgradeCost(div, 'socio', profile.socioLevel, priceIndex) : null;
  const lastSocioDelta = school.infrastructure?.lastSocioDelta;
  const lastSocioReason = school.infrastructure?.lastSocioReason;

  return (
    <div className="space-y-5">
      {/* Cabeçalho da Quadra + Porte da Escola */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#D4AF37]">
              <Building2 className="h-4 w-4" />
              Sede &amp; Quadra Oficial · {school.neighborhood} ({school.city})
            </div>
            <h3 className="mt-1 font-display text-xl font-semibold text-[#F7F5F0]">
              {profile.quadraName}
            </h3>
            <p className="mt-1 text-xs text-[#98A0B3]">
              A estrutura da quadra, sócio-torcedor e patrocinadores definem o porte da agremiação,
              seu peso político na liga e o ritmo de desenvolvimento do desfile.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1.5 md:items-end">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                SIZE_COLOR[profile.sizeTier] ?? SIZE_COLOR.Média
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Porte: {profile.sizeTier} ({profile.sizeScore}/100)
            </span>
            <div className="flex flex-wrap gap-2 text-[11px] text-[#98A0B3]">
              <span>
                Peso na liga:{' '}
                <strong className={profile.leagueWeightBonus >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                  {profile.leagueWeightBonus >= 0 ? `+${profile.leagueWeightBonus}` : profile.leagueWeightBonus} pts
                </strong>
              </span>
              <span>·</span>
              <span>
                Desfile:{' '}
                <strong className={profile.paradeDevBonusPct >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                  {profile.paradeDevBonusPct >= 0 ? `+${profile.paradeDevBonusPct}%` : `${profile.paradeDevBonusPct}%`}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Métricas principais */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3">
            <div className="text-[11px] text-[#7B849B]">Capacidade da Quadra</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#F7F5F0]">
              {profile.capacity.toLocaleString('pt-BR')} <span className="text-xs font-normal text-[#98A0B3]">pessoas</span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#D4AF37]">Nível {profile.quadraLevel}/5</div>
          </div>

          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3">
            <div className="text-[11px] text-[#7B849B]">Sócio-Torcedor</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#F7F5F0]">
              {profile.socioMembers.toLocaleString('pt-BR')} <span className="text-xs font-normal text-[#98A0B3]">sócios</span>
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-400">
              {profile.socioLevel > 0
                ? `Nível ${profile.socioLevel}/5 · ${formatCurrency(profile.socioMonthlyRevenue)}/mês`
                : 'Programa ainda não aberto'}
            </div>
            {typeof lastSocioDelta === 'number' && lastSocioDelta !== 0 && (
              <div
                className={`mt-1 text-[10px] ${lastSocioDelta > 0 ? 'text-emerald-300' : 'text-red-300'}`}
                title={lastSocioReason}
              >
                {lastSocioDelta > 0 ? `+${lastSocioDelta.toLocaleString('pt-BR')}` : lastSocioDelta.toLocaleString('pt-BR')}{' '}
                {lastSocioReason ? `(${lastSocioReason})` : ''}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3">
            <div className="text-[11px] text-[#7B849B]">Marcas na Quadra</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#F7F5F0]">
              {activeSponsors.length} <span className="text-xs font-normal text-[#98A0B3]">/ 3 cotas</span>
            </div>
            <div className="mt-0.5 text-[11px] text-sky-300">
              {formatCurrency(profile.sponsorAnnualRevenue)}/ano
            </div>
          </div>

          <div className="rounded-lg border border-[#252B3B] bg-[#0D1017] p-3">
            <div className="text-[11px] text-[#7B849B]">Arrecadação Anual Total</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#F2D675]">
              {formatCurrency(profile.totalAnnualQuadraRevenue)}
            </div>
            <div className="mt-0.5 text-[11px] text-[#98A0B3]">
              Caixa atual: {formatCurrency(school.budget)}
            </div>
          </div>
        </div>

        {/* Barra de porte */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[11px] text-[#98A0B3]">
            <span>Índice de Grandeza da Agremiação (Quadra + Sócios + Marcas + Comunidade)</span>
            <span className="font-mono text-[#F2D675]">{profile.sizeScore} / 100</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C2130]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8E7022] via-[#D4AF37] to-[#F2D675] transition-all"
              style={{ width: `${profile.sizeScore}%` }}
            />
          </div>
        </div>

        {!readOnly && onUpgradeInfra && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-[#252B3B] pt-4">
            <button
              type="button"
              disabled={!quadraCost || school.budget < quadraCost}
              onClick={() => onUpgradeInfra(school.id, 'quadra')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <ArrowUpCircle className="h-3.5 w-3.5" />
              {quadraCost
                ? `Ampliar Quadra p/ Nv. ${profile.quadraLevel + 1} (${formatCurrency(quadraCost)})`
                : 'Quadra no Nível Máximo (5/5)'}
            </button>
            <button
              type="button"
              disabled={!socioCost || school.budget < socioCost}
              onClick={() => onUpgradeInfra(school.id, 'socio')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              {socioCost
                ? profile.socioLevel === 0
                  ? `Abrir Sócio-Torcedor (${formatCurrency(socioCost)})`
                  : `Expandir Sócio p/ Nv. ${profile.socioLevel + 1} (${formatCurrency(socioCost)})`
                : 'Sócio-Torcedor no Máximo (5/5)'}
            </button>
            {onGoToFinance && (
              <button
                type="button"
                onClick={onGoToFinance}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#161B27] px-3 py-2 text-xs font-medium text-[#C6CBD6] hover:border-[#D4AF37]/40 hover:text-white cursor-pointer"
              >
                <Coins className="h-3.5 w-3.5" />
                Negociar Marcas e Bancos
              </button>
            )}
          </div>
        )}
      </div>

      {/* Placas de Patrocinadores na Quadra */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
            <Megaphone className="h-4 w-4 text-[#D4AF37]" />
            Painel de Patrocinadores Exibidos na Quadra
          </h4>
          <span className="text-xs text-[#98A0B3]">{activeSponsors.length}/3 placas ocupadas</span>
        </div>

        {activeSponsors.length > 0 ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {activeSponsors.map((sp) => (
              <div
                key={sp.id}
                className="flex flex-col justify-between rounded-lg border border-[#D4AF37]/35 bg-gradient-to-br from-[#181D2B] to-[#0E1118] p-3.5"
              >
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#D4AF37]">
                    {sp.sector}
                  </div>
                  <div className="mt-1 font-display text-base font-bold text-[#F7F5F0]">
                    {sp.brandName}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-2 text-[11px]">
                  <span className="font-mono font-semibold text-emerald-400">
                    {formatCurrency(sp.annualValue)}/ano
                  </span>
                  <span className="text-[#7B849B]">até {sp.endYear}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-3 rounded-lg border border-dashed border-[#2A3144] bg-[#0D1017] p-4 text-center text-xs text-[#7B849B]">
            Nenhuma placa de patrocinador exibida na quadra nesta temporada.
          </div>
        )}
      </div>

      {/* Detalhamento da Arrecadação + Contraventor & Empréstimos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
            <Coins className="h-4 w-4 text-[#D4AF37]" />
            Demonstrativo de Arrecadação da Quadra
          </h4>
          <div className="mt-3 space-y-2 text-xs">
            {[
              { label: 'Bilheteria (ensaios, feijoadas e eliminatórias)', value: profile.ticketAnnualRevenue },
              { label: 'Bar, mesas e camarotes da quadra', value: profile.barCamaroteAnnualRevenue },
              {
                label: `Programa Sócio-Torcedor (${profile.socioMembers.toLocaleString('pt-BR')} sócios · ~R$ ${profile.socioMonthlyFee}/mês)`,
                value: profile.socioAnnualRevenue,
              },
              { label: 'Patrocínios de marcas na quadra', value: profile.sponsorAnnualRevenue },
              { label: 'Subvenção (Prefeitura + Estado)', value: profile.subsidyAnnualRevenue },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 border-b border-white/6 py-1.5"
              >
                <span className="text-[#98A0B3]">{row.label}</span>
                <span className="font-mono font-medium text-[#F1EFEA]">
                  {formatCurrency(row.value)}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 text-sm font-semibold">
              <span className="text-[#F7F5F0]">Total Estimado / Ano</span>
              <span className="font-mono text-[#F2D675]">
                {formatCurrency(profile.totalAnnualQuadraRevenue)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {/* Contraventor / Patrono */}
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
              <Shield className="h-4 w-4 text-[#D4AF37]" />
              Patrono / Contraventor (Dinâmica Especializada)
            </h4>
            {patron ? (
              <div className="mt-3 rounded-lg border border-amber-500/35 bg-amber-500/8 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-200">{patron.nickname}</span>
                  <span className="font-mono text-[11px] text-amber-300">
                    Fortuna: {formatCurrency(patron.fortune)}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-[#C6CBD6]">
                  {patron.name} · Base: {patron.city === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'}
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[#98A0B3]">
                  <span>
                    Aporte:{' '}
                    <strong className="text-emerald-400">
                      {formatCurrency(patron.annualPayout ?? 0)}/ano
                    </strong>
                  </span>
                  <span>
                    Influência liga:{' '}
                    <strong className="text-[#F2D675]">+{Math.round(patron.influencePower * 0.45)}</strong>
                  </span>
                  <span>
                    Risco MP: <strong className="text-amber-300">{patron.riskAppetite}/100</strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-[#252B3B] bg-[#0D1017] p-3 text-xs text-[#98A0B3]">
                Gestão independente — sem apadrinhamento de contraventor no momento.
              </div>
            )}
          </div>

          {/* Empréstimos Bancários */}
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
              <Landmark className="h-4 w-4 text-[#D4AF37]" />
              Empréstimos Bancários ({activeLoans.length}/2)
            </h4>
            {activeLoans.length > 0 ? (
              <div className="mt-3 space-y-2">
                {activeLoans.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-lg border border-red-500/25 bg-red-500/6 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#F7F5F0]">{l.bankName}</div>
                      <div className="text-[11px] text-[#98A0B3]">
                        {l.yearsRemaining} ano(s) restante(s) · {formatCurrency(l.annualInstallment)}/ano · {l.interestRatePct}% a.a.
                      </div>
                    </div>
                    <div className="font-mono font-semibold text-red-300">
                      {formatCurrency(l.remainingBalance)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-[#252B3B] bg-[#0D1017] p-3 text-xs text-emerald-400/90">
                Sem dívidas bancárias ativas.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Estado compactado do Motor Binário Automatizado */}
      <div className="rounded-xl border border-[#252B3B] bg-[#0D1017] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#C6CBD6]">
            <Cpu className="h-3.5 w-3.5 text-[#D4AF37]" />
            Perfil do Motor Binário Automatizado
          </span>
          <span className="font-mono text-[10px] text-[#667085]">
            {formatBitmaskBinary(profile.aiBitmask)}
          </span>
        </div>
        {profile.aiActiveFlags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {profile.aiActiveFlags.map((flag) => (
              <span
                key={flag}
                className="rounded border border-[#252B3B] bg-[#151A26] px-2 py-0.5 text-[10px] text-[#C6CBD6]"
              >
                {flag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

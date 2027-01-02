/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  Briefcase,
  Building,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gavel,
  Landmark,
  Scale,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CounselorSuggestionType,
  ExecutiveDirectorProfile,
  FormerPresidentOppositionActionType,
  GameState,
  GeneralSecretaryProfile,
  VicePresidentProfile,
} from '../types/carnaval';
import {
  COUNSELOR_SUGGESTION_META,
  COUNCIL_STANCE_LABELS,
  EXEC_PROFILE_LABELS,
  MAX_COUNSELOR_SUGGESTIONS_PER_SEASON,
  MAX_OPPOSITION_ACTIONS_PER_SEASON,
  OPPOSITION_POSTURE_LABELS,
  PlayerBoardActionType,
  SECRETARY_PROFILE_LABELS,
  VICE_PROFILE_LABELS,
  buildInitialSchoolBoard,
  computeSchoolBoardEffects,
  getCounselorSuggestionAvailability,
  getPlayerBoardActionCost,
  getPlayerCouncilOppositionAvailability,
} from '../engine/schoolBoard';
import { formatCurrency } from '../engine/scoring';

interface SchoolBoardPanelProps {
  state: GameState;
  schoolId: string;
  readOnly?: boolean;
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
}

function MeterBar({
  label,
  value,
  tone = 'gold',
}: {
  label: string;
  value: number;
  tone?: 'gold' | 'emerald' | 'sky' | 'amber' | 'rose';
}) {
  const barColor =
    tone === 'emerald'
      ? 'bg-emerald-400'
      : tone === 'sky'
        ? 'bg-sky-400'
        : tone === 'amber'
          ? 'bg-amber-400'
          : tone === 'rose'
            ? 'bg-rose-400'
            : 'bg-[#D4AF37]';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#98A0B3]">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-[#F1EFEA]">{value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2130]">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

export function SchoolBoardPanel({
  state,
  schoolId,
  readOnly = false,
  onBoardAction,
  onCouncilOppositionAction,
  onSendCounselorSuggestion,
}: SchoolBoardPanelProps) {
  const school = state.schools[schoolId];
  const division = school ? state.divisions[school.divisionId] : undefined;

  const board = useMemo(() => {
    if (!school) return null;
    return school.internalBoard ?? buildInitialSchoolBoard(school, division, state.year);
  }, [school, division, state.year]);

  const effects = useMemo(() => {
    if (!school) return null;
    return computeSchoolBoardEffects({ ...school, internalBoard: board ?? undefined });
  }, [school, board]);

  const [viceChoice, setViceChoice] = useState<VicePresidentProfile>('articulador_liga');
  const [execChoice, setExecChoice] = useState<ExecutiveDirectorProfile>('gestor_profissional');
  const [secChoice, setSecChoice] = useState<GeneralSecretaryProfile>('protocolo_impecavel');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!school || !board || !effects) return null;

  const usedThisSeason =
    board.actionsUsedYear === state.year ? (board.actionsUsedOrganIds ?? []) : [];

  const isCouncilOppositionHere = Boolean(
    !state.directorMode &&
      state.playerSchoolId === school.id &&
      state.presidency?.councilOppositionMode
  );
  const executiveReadOnly = readOnly || isCouncilOppositionHere;
  const canAct = !executiveReadOnly && Boolean(onBoardAction) && state.phase === 'preparation';

  const formerSeat = board.deliberativeCouncil.formerPresidentSeat ?? null;
  const electedFormerPresidents = board.deliberativeCouncil.electedFormerPresidents ?? [];
  const canUseOppositionControls = Boolean(
    isCouncilOppositionHere &&
      formerSeat?.isPlayer &&
      !state.presidency?.councilElectionPending &&
      onCouncilOppositionAction
  );
  const oppositionAvail = canUseOppositionControls
    ? getPlayerCouncilOppositionAvailability(state, school.id)
    : null;
  const oppositionActionsLeft = oppositionAvail?.actionsRemaining ?? 0;

  const oppositionItems: {
    action: FormerPresidentOppositionActionType;
    label: string;
    description: string;
    available: boolean;
    used: boolean;
    disabledReason?: string;
  }[] = oppositionAvail
    ? [
        {
          action: 'floor_speech_oversight',
          label: 'Pronunciamento na Tribuna (Voz)',
          description: 'Cobra transparência, metas do barracão e equilíbrio de caixa na plenária.',
          used: oppositionAvail.usedThisYear.includes('floor_speech_oversight'),
          available:
            oppositionAvail.canAct &&
            !oppositionAvail.usedThisYear.includes('floor_speech_oversight'),
        },
        {
          action: 'fiscal_vote_approve_caveats',
          label: 'Votar Contas com Ressalvas (Voto)',
          description: 'Eleva rigor fiscal e marca posição técnica sobre os gastos da gestão.',
          used: oppositionAvail.usedThisYear.includes('fiscal_vote_approve_caveats'),
          available:
            oppositionAvail.canAct &&
            !oppositionAvail.usedThisYear.includes('fiscal_vote_approve_caveats'),
        },
        {
          action: 'fiscal_vote_reject_accounts',
          label: 'Votar Contra as Contas e Abrir Auditoria',
          description: 'Rejeita o balanço, abre auditoria formal e pressiona a base aliada.',
          used: oppositionAvail.usedThisYear.includes('fiscal_vote_reject_accounts'),
          available:
            oppositionAvail.canAct &&
            oppositionAvail.canRejectAccounts &&
            !oppositionAvail.usedThisYear.includes('fiscal_vote_reject_accounts'),
          disabledReason: oppositionAvail.rejectAccountsReason,
        },
        {
          action: 'motion_impeachment_pressure',
          label: 'Protocolar Moção de Impeachment',
          description: 'Mobiliza a bancada opositora e eleva fortemente o risco de queda do presidente.',
          used: oppositionAvail.usedThisYear.includes('motion_impeachment_pressure'),
          available:
            oppositionAvail.canAct &&
            oppositionAvail.canMotionImpeachment &&
            !oppositionAvail.usedThisYear.includes('motion_impeachment_pressure'),
          disabledReason: oppositionAvail.motionImpeachmentReason,
        },
        {
          action: 'build_council_base',
          label: 'Articular Base para Eleição do Conselho',
          description: 'Fortalece sua influência política e aumenta a chance de se eleger conselheiro.',
          used: oppositionAvail.usedThisYear.includes('build_council_base'),
          available:
            oppositionAvail.canAct &&
            !oppositionAvail.usedThisYear.includes('build_council_base'),
        },
      ]
    : [];

  const triggerAction = (action: PlayerBoardActionType, preferredProfile?: string) => {
    if (!onBoardAction) return;
    const res = onBoardAction(school.id, action, preferredProfile);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const triggerOppositionAction = (action: FormerPresidentOppositionActionType) => {
    if (!onCouncilOppositionAction) return;
    const res = onCouncilOppositionAction(school.id, action);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const suggestionAvail =
    isCouncilOppositionHere && formerSeat?.isPlayer
      ? getCounselorSuggestionAvailability(state, school.id)
      : null;

  const triggerCounselorSuggestion = (suggestionType: CounselorSuggestionType) => {
    if (!onSendCounselorSuggestion) return;
    const res = onSendCounselorSuggestion(school.id, suggestionType);
    setFeedback({ ok: res.ok && res.accepted, text: res.message });
  };

  const healthBadge =
    board.governanceHealth >= 78
      ? { label: 'Blindada', cls: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' }
      : board.governanceHealth >= 62
        ? { label: 'Estável', cls: 'text-[#F2D675] border-[#D4AF37]/30 bg-[#D4AF37]/10' }
        : board.governanceHealth >= 46
          ? { label: 'Em Alerta', cls: 'text-amber-300 border-amber-500/30 bg-amber-500/10' }
          : { label: 'Turbulenta', cls: 'text-rose-400 border-rose-500/30 bg-rose-500/10' };

  const councilMeta = COUNCIL_STANCE_LABELS[board.deliberativeCouncil.stance];
  const councilTone =
    board.deliberativeCouncil.stance === 'aliado'
      ? 'emerald'
      : board.deliberativeCouncil.stance === 'vigilante'
        ? 'sky'
        : board.deliberativeCouncil.stance === 'dividido'
          ? 'amber'
          : 'rose';

  const vpCost = getPlayerBoardActionCost(school, division, 'realign_vice');
  const execCost = getPlayerBoardActionCost(school, division, 'upgrade_executive');
  const councilCost = getPlayerBoardActionCost(school, division, 'convene_council');
  const secCost = getPlayerBoardActionCost(school, division, 'upgrade_secretary');

  const formatPctDelta = (mult: number) => {
    const pct = Math.round((mult - 1) * 100);
    return pct >= 0 ? `+${pct}%` : `${pct}%`;
  };

  const penaltyShieldPct = Math.round((1 - effects.penaltyRiskMult) * 100);

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Resumo de Governança */}
      <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Landmark className="h-5 w-5 text-[#D4AF37]" />
              <h2 className="text-base font-semibold text-[#F7F5F0]">
                Diretoria Administrativa · {school.shortName}
              </h2>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${healthBadge.cls}`}
              >
                Governança {healthBadge.label} ({board.governanceHealth}/100)
              </span>
            </div>
            <p className="mt-1 text-xs text-[#98A0B3]">
              Vice-Presidência, Direção Executiva, Conselho Deliberativo &amp; Fiscal e Secretaria
              Geral atuam de forma viva no barracão, nas finanças, nos bastidores da liga e nas
              cabines de julgamento.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#7B849B]">Barracão</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  effects.barracaoEfficiencyMult >= 1 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatPctDelta(effects.barracaoEfficiencyMult)}
              </div>
            </div>
            <div className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#7B849B]">Receitas</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  effects.revenueSponsorMult >= 1 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatPctDelta(effects.revenueSponsorMult)}
              </div>
            </div>
            <div className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#7B849B]">Influência</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  effects.politicalInfluenceBonus >= 0 ? 'text-[#F2D675]' : 'text-rose-400'
                }`}
              >
                {effects.politicalInfluenceBonus >= 0
                  ? `+${effects.politicalInfluenceBonus}`
                  : effects.politicalInfluenceBonus}
              </div>
            </div>
            <div className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#7B849B]">Protocolo</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  penaltyShieldPct >= 0 ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {penaltyShieldPct >= 0 ? `-${penaltyShieldPct}% risco` : `+${Math.abs(penaltyShieldPct)}% risco`}
              </div>
            </div>
            <div className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 col-span-2 sm:col-span-1">
              <div className="text-[10px] uppercase tracking-wider text-[#7B849B]">Mercado</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  effects.marketNegotiationBonus >= 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {effects.marketNegotiationBonus >= 0
                  ? `+${effects.marketNegotiationBonus}`
                  : effects.marketNegotiationBonus}
              </div>
            </div>
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              feedback.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {/* Grid 2x2 dos 4 Órgãos Internos */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Vice-Presidência */}
        <article className="flex flex-col justify-between rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                  <UserCheck className="h-4 w-4" />
                  Vice-Presidência
                </div>
                <h3 className="mt-1 text-base font-semibold text-[#F7F5F0]">
                  {board.vicePresidency.name}
                </h3>
                <p className="text-xs text-[#98A0B3]">
                  {VICE_PROFILE_LABELS[board.vicePresidency.profile].label} · desde{' '}
                  {board.vicePresidency.termStartYear}
                </p>
              </div>
              <span className="rounded-md border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1 font-mono text-xs text-[#F2D675]">
                Peso {board.vicePresidency.politicalWeight}
              </span>
            </div>

            <p className="text-xs text-[#C6CBD6]">
              {VICE_PROFILE_LABELS[board.vicePresidency.profile].desc}
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <MeterBar label="Competência" value={board.vicePresidency.competence} tone="gold" />
              <MeterBar
                label="Lealdade"
                value={board.vicePresidency.loyalty}
                tone={board.vicePresidency.loyalty >= 65 ? 'emerald' : 'rose'}
              />
              <MeterBar
                label="Peso Político"
                value={board.vicePresidency.politicalWeight}
                tone="sky"
              />
            </div>

            <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-[11px] text-[#98A0B3]">
              {board.vicePresidency.lastActionNote}
            </div>
          </div>

          {!executiveReadOnly && (
            <div className="border-t border-white/6 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <select
                value={viceChoice}
                onChange={(e) => setViceChoice(e.target.value as VicePresidentProfile)}
                disabled={!canAct || usedThisSeason.includes('vice')}
                className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
              >
                <option value="articulador_liga">Articulador de Liga</option>
                <option value="guardiao_tradicao">Guardião da Tradição</option>
                <option value="captador_recursos">Captador de Recursos</option>
              </select>
              <button
                type="button"
                disabled={!canAct || usedThisSeason.includes('vice') || school.budget < vpCost}
                onClick={() => triggerAction('realign_vice', viceChoice)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/25 disabled:opacity-40 cursor-pointer"
              >
                {usedThisSeason.includes('vice')
                  ? 'Reformada nesta temporada'
                  : `Recompor Vice (${formatCurrency(vpCost)})`}
              </button>
            </div>
          )}
        </article>

        {/* 2. Direção Executiva */}
        <article className="flex flex-col justify-between rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  <Briefcase className="h-4 w-4" />
                  Direção Executiva
                </div>
                <h3 className="mt-1 text-base font-semibold text-[#F7F5F0]">
                  {board.executiveBoard.directorName}
                </h3>
                <p className="text-xs text-[#98A0B3]">
                  {EXEC_PROFILE_LABELS[board.executiveBoard.profile].label} · desde{' '}
                  {board.executiveBoard.termStartYear}
                </p>
              </div>
              <span className="rounded-md border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1 font-mono text-xs text-emerald-400">
                Gestão {board.executiveBoard.managementSkill}
              </span>
            </div>

            <p className="text-xs text-[#C6CBD6]">
              {EXEC_PROFILE_LABELS[board.executiveBoard.profile].desc}
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <MeterBar
                label="Gestão Geral"
                value={board.executiveBoard.managementSkill}
                tone="emerald"
              />
              <MeterBar
                label="Controle Caixa"
                value={board.executiveBoard.financialControl}
                tone="gold"
              />
              <MeterBar
                label="Logística Barracão"
                value={board.executiveBoard.barracaoLogistics}
                tone="sky"
              />
            </div>

            <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-[11px] text-[#98A0B3]">
              {board.executiveBoard.lastActionNote}
            </div>
          </div>

          {!executiveReadOnly && (
            <div className="border-t border-white/6 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <select
                value={execChoice}
                onChange={(e) => setExecChoice(e.target.value as ExecutiveDirectorProfile)}
                disabled={!canAct || usedThisSeason.includes('executive')}
                className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
              >
                <option value="gestor_profissional">Gestor Profissional</option>
                <option value="estrategista_mercado">Estrategista de Mercado</option>
                <option value="engenheiro_barracao">Engenheiro de Barracão</option>
                <option value="administrador_popular">Administrador Popular</option>
              </select>
              <button
                type="button"
                disabled={!canAct || usedThisSeason.includes('executive') || school.budget < execCost}
                onClick={() => triggerAction('upgrade_executive', execChoice)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer"
              >
                {usedThisSeason.includes('executive')
                  ? 'Reforçada nesta temporada'
                  : `Profissionalizar (${formatCurrency(execCost)})`}
              </button>
            </div>
          )}
        </article>

        {/* 3. Conselho Deliberativo & Fiscal */}
        <article className="flex flex-col justify-between rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <Scale className="h-4 w-4" />
                  Conselho Deliberativo &amp; Fiscal
                </div>
                <h3 className="mt-1 text-base font-semibold text-[#F7F5F0]">
                  Pres. {board.deliberativeCouncil.chairName}
                </h3>
                <p className="text-xs text-[#98A0B3]">
                  {board.deliberativeCouncil.seatsCount} conselheiros beneméritos e efetivos
                </p>
              </div>
              <span
                className={`rounded-md border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1 text-xs font-semibold ${councilMeta.colorClass}`}
              >
                {councilMeta.label}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <MeterBar
                label="Apoio à Gestão (%)"
                value={board.deliberativeCouncil.governmentSupportPct}
                tone={councilTone}
              />
              <MeterBar
                label="Rigor Fiscal"
                value={board.deliberativeCouncil.fiscalRigor}
                tone="gold"
              />
            </div>

            <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-[11px] text-[#C6CBD6]">
              <span className="font-semibold text-[#F2D675]">Última deliberação: </span>
              {board.deliberativeCouncil.lastResolution}
            </div>

            {formerSeat && (() => {
              const postureMeta = OPPOSITION_POSTURE_LABELS[formerSeat.posture];
              const isTemporary = formerSeat.status === 'temporary_automatic';
              return (
                <div className="rounded-lg border border-amber-400/25 bg-[#0B0E14] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                        <Gavel className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {isTemporary
                            ? 'Ex-Presidente · Assento Automático Temporário'
                            : 'Ex-Presidente · Conselheiro Efetivo'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-[#F7F5F0]">
                        {formerSeat.personName}
                        {formerSeat.isPlayer && (
                          <span className="ml-1.5 text-xs font-medium text-[#F2D675]">(Você)</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#98A0B3]">
                        Voz e Voto · Válido até Eleição{' '}
                        <span className="font-mono tabular-nums text-[#F1EFEA]">
                          {formerSeat.expiresAtElectionYear}
                        </span>
                      </div>
                    </div>
                    <span className={`text-[11px] font-semibold ${postureMeta.colorClass}`}>
                      {postureMeta.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
                    <div>
                      <div className="text-[#7B849B]">Influência</div>
                      <div className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                        {formerSeat.oppositionInfluence}/100
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7B849B]">Auditorias</div>
                      <div className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
                        {formerSeat.auditsTriggered}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7B849B]">Chance Conselho</div>
                      <div className="font-mono font-semibold tabular-nums text-[#F2D675]">
                        {formerSeat.councilReelectionOddsPct}%
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-[#C6CBD6]">
                    {formerSeat.lastStatement}
                  </p>

                  {isTemporary && (
                    <p className="text-[10px] leading-snug text-[#8A93A8]">
                      Condição de permanência: se não se candidatar ou não for eleito ao Conselho em{' '}
                      <span className="font-mono tabular-nums text-[#C6CBD6]">
                        {formerSeat.expiresAtElectionYear}
                      </span>
                      , perde o assento automaticamente.
                    </p>
                  )}

                  {canUseOppositionControls && (
                    <div className="border-t border-white/[0.06] pt-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#F2D675]">
                          Atuação no Conselho (Voz e Voto)
                        </span>
                        <span className="font-mono tabular-nums text-[#98A0B3]">
                          {oppositionActionsLeft}/{MAX_OPPOSITION_ACTIONS_PER_SEASON} ações em{' '}
                          {state.year}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {oppositionItems.map((item) => (
                          <div
                            key={item.action}
                            className="flex flex-col gap-1.5 rounded-md border border-[#222836] bg-[#11141C] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-[#F1EFEA]">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-[#8A93A8]">
                                {item.disabledReason ?? item.description}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!item.available}
                              onClick={() => triggerOppositionAction(item.action)}
                              className="shrink-0 rounded-md border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1.5 text-[11px] font-semibold text-[#F2D675] transition-colors hover:bg-[#D4AF37]/25 disabled:opacity-40 whitespace-nowrap cursor-pointer disabled:cursor-default"
                            >
                              {item.used ? 'Realizada' : 'Exercer'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isCouncilOppositionHere &&
                    formerSeat.isPlayer &&
                    suggestionAvail &&
                    onSendCounselorSuggestion && (
                      <div className="border-t border-white/[0.06] pt-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-sky-300">
                            Sugestões Formais ao Presidente Executivo ({school.presidentName})
                          </span>
                          <span className="font-mono tabular-nums text-[#98A0B3]">
                            {suggestionAvail.remaining}/{MAX_COUNSELOR_SUGGESTIONS_PER_SEASON} em{' '}
                            {state.year}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8A93A8]">
                          Como conselheiro, você não executa funções presidenciais diretamente; pode
                          enviar recomendações formais para o Presidente Executivo avaliar e decidir acatar.
                        </p>
                        <div className="space-y-1.5">
                          {(
                            [
                              'reinforce_segment',
                              'boost_barracao',
                              'financial_discipline',
                              'league_posture',
                            ] as CounselorSuggestionType[]
                          ).map((type) => {
                            const meta = COUNSELOR_SUGGESTION_META[type];
                            const alreadyUsed = suggestionAvail.usedTypesThisYear.includes(type);
                            const enabled = suggestionAvail.canSuggest && !alreadyUsed;
                            return (
                              <div
                                key={type}
                                className="flex flex-col gap-1.5 rounded-md border border-[#222836] bg-[#11141C] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-[#F1EFEA]">
                                    {meta.label}{' '}
                                    <span className="text-[10px] font-normal text-sky-300">
                                      · {meta.area}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#8A93A8]">{meta.shortDesc}</div>
                                </div>
                                <button
                                  type="button"
                                  disabled={!enabled}
                                  onClick={() => triggerCounselorSuggestion(type)}
                                  className="shrink-0 rounded-md border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-40 whitespace-nowrap cursor-pointer disabled:cursor-default"
                                >
                                  {alreadyUsed ? 'Enviada' : 'Enviar Sugestão'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                        {suggestionAvail.recentSuggestions.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#7B849B]">
                              Respostas da Presidência
                            </div>
                            {suggestionAvail.recentSuggestions.slice(0, 3).map((rec) => (
                              <div
                                key={rec.id}
                                className="rounded border border-white/[0.06] bg-[#11141C] px-2.5 py-1.5 text-[11px]"
                              >
                                <span
                                  className={
                                    rec.accepted
                                      ? 'font-semibold text-emerald-400'
                                      : 'font-semibold text-amber-300'
                                  }
                                >
                                  [{rec.year} · {rec.accepted ? 'Acatada' : 'Recusada'}]
                                </span>{' '}
                                <span className="text-[#C6CBD6]">{rec.aiResponse}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                </div>
              );
            })()}

            {electedFormerPresidents.length > 0 && (
              <div className="border-t border-white/[0.06] pt-2.5 text-[11px] text-[#98A0B3]">
                <span className="font-medium text-[#C6CBD6]">
                  Ex-presidentes eleitos no Conselho:{' '}
                </span>
                {electedFormerPresidents
                  .map((c) => `${c.personName} (até ${c.termEndYear})`)
                  .join(' · ')}
              </div>
            )}
          </div>

          {!executiveReadOnly && (
            <div className="border-t border-white/6 pt-3 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#8A93A8] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Amplia apoio interno e reduz risco de crise política
              </span>
              <button
                type="button"
                disabled={!canAct || usedThisSeason.includes('council') || school.budget < councilCost}
                onClick={() => triggerAction('convene_council')}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/25 disabled:opacity-40 cursor-pointer"
              >
                {usedThisSeason.includes('council')
                  ? 'Plenária já realizada'
                  : `Convocar Plenária (${formatCurrency(councilCost)})`}
              </button>
            </div>
          )}
        </article>

        {/* 4. Secretaria Geral */}
        <article className="flex flex-col justify-between rounded-xl border border-[#252B3B] bg-[#11141C] p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  <ClipboardCheck className="h-4 w-4" />
                  Secretaria Geral
                </div>
                <h3 className="mt-1 text-base font-semibold text-[#F7F5F0]">
                  {board.generalSecretary.secretaryName}
                </h3>
                <p className="text-xs text-[#98A0B3]">
                  {SECRETARY_PROFILE_LABELS[board.generalSecretary.profile].label} · desde{' '}
                  {board.generalSecretary.termStartYear}
                </p>
              </div>
              <span className="rounded-md border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1 font-mono text-xs text-sky-300">
                Abre-Alas {board.generalSecretary.documentationIntegrity}
              </span>
            </div>

            <p className="text-xs text-[#C6CBD6]">
              {SECRETARY_PROFILE_LABELS[board.generalSecretary.profile].desc}
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <MeterBar
                label="Compliance"
                value={board.generalSecretary.complianceRating}
                tone="sky"
              />
              <MeterBar
                label="Agilidade"
                value={board.generalSecretary.bureaucracySpeed}
                tone="emerald"
              />
              <MeterBar
                label="Documentação"
                value={board.generalSecretary.documentationIntegrity}
                tone="gold"
              />
            </div>

            <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-[11px] text-[#98A0B3]">
              {board.generalSecretary.lastActionNote}
            </div>
          </div>

          {!executiveReadOnly && (
            <div className="border-t border-white/6 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <select
                value={secChoice}
                onChange={(e) => setSecChoice(e.target.value as GeneralSecretaryProfile)}
                disabled={!canAct || usedThisSeason.includes('secretary')}
                className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
              >
                <option value="protocolo_impecavel">Protocolo Impecável</option>
                <option value="juridico_regulamentar">Jurídico &amp; Regulamentar</option>
                <option value="relacoes_institucionais">Relações Institucionais</option>
                <option value="gestao_social">Gestão Social &amp; Quadra</option>
              </select>
              <button
                type="button"
                disabled={!canAct || usedThisSeason.includes('secretary') || school.budget < secCost}
                onClick={() => triggerAction('upgrade_secretary', secChoice)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-400/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-400/25 disabled:opacity-40 cursor-pointer"
              >
                {usedThisSeason.includes('secretary')
                  ? 'Modernizada nesta temporada'
                  : `Modernizar Secretaria (${formatCurrency(secCost)})`}
              </button>
            </div>
          )}
        </article>
      </div>

      {/* Crônica Administrativa */}
      {board.chronicle.length > 0 && (
        <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#98A0B3]">
            <FileText className="h-4 w-4 text-[#D4AF37]" />
            Atas &amp; Movimentações da Diretoria Interna
          </div>
          <ul className="mt-3 divide-y divide-white/6 text-xs text-[#C6CBD6]">
            {board.chronicle.map((entry, idx) => (
              <li key={idx} className="flex items-start gap-2 py-2 first:pt-0 last:pb-0">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                <span>{entry}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(readOnly || isCouncilOppositionHere) && (
        <div className="flex items-center gap-2 rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3.5 py-2 text-[11px] text-[#98A0B3]">
          <Building className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span>
            {isCouncilOppositionHere
              ? `Atuação no Conselho Deliberativo: a gestão executiva pertence ao presidente ${school.presidentName}; você exerce voz, voto e fiscalização pelo seu assento no Conselho.`
              : 'Visualização institucional: reformas nos órgãos administrativos são exclusivas da Presidência durante a fase de preparação.'}
          </span>
        </div>
      )}
    </div>
  );
}

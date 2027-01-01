/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Handshake,
  HeartHandshake,
  Lock,
  Megaphone,
  Scale,
  Search,
  Send,
  Vote,
  XCircle,
} from 'lucide-react';
import {
  AppealType,
  DivisionId,
  GameState,
  LeagueId,
  PressDissatisfactionTone,
} from '../types/carnaval';
import {
  APPEAL_TYPE_DESCRIPTIONS,
  APPEAL_TYPE_LABELS,
  FileAppealParams,
  PRESS_TONE_DESCRIPTIONS,
  PRESS_TONE_LABELS,
  canActDiplomacyThisYear,
  canSchoolRequestViradaDeMesa,
  evaluateHoldingMoralForSchool,
  getRelationTier,
  getRequiredVotesForAppeal,
  getSchoolRelation,
} from '../engine/appeals';
import {
  getLeagueDisplayAcronym,
  getSchoolInfluence,
  getSchoolPresidentName,
} from '../engine/council';
import { applyInflationToCost, getPriceIndex } from '../engine/economy';
import { ALLIANCE_THRESHOLD } from '../engine/governance';
import { evaluateSchoolWeightForHolding } from '../engine/holding';
import {
  evaluateLeagueProsecutorRisk,
  PROSECUTOR_DEFICIT_SURCHARGE_PCT,
  PROSECUTOR_FINE_PCT,
} from '../engine/publicProsecutor';
import { formatCurrency, formatTenths } from '../engine/scoring';
import { SchoolCrest } from './SchoolCrest';

interface LeagueAppealsPanelProps {
  state: GameState;
  leagueId: LeagueId;
  managedSchoolId: string;
  onFileAppeal: (params: FileAppealParams) => void;
  onVoteAppeal: (appealId: string, playerVote?: 'for' | 'against' | 'abstain') => void;
  onIssuePressStatement?: (
    divisionId: DivisionId,
    tone: PressDissatisfactionTone,
    customQuote?: string
  ) => void;
  onGoToDiplomacy: () => void;
}

const ALL_APPEAL_TYPES: AppealType[] = [
  'anular_penalidade',
  'erro_tecnico_pista',
  'virada_de_mesa',
  'impugnar_rival',
];

const PRESS_TONES: PressDissatisfactionTone[] = [
  'rigor_cabines',
  'criterio_desempate',
  'desabafo_comunidade',
];

export function LeagueAppealsPanel({
  state,
  leagueId,
  managedSchoolId,
  onFileAppeal,
  onVoteAppeal,
  onIssuePressStatement,
  onGoToDiplomacy,
}: LeagueAppealsPanelProps) {
  const leagueDivisions = useMemo(
    () =>
      Object.values(state.divisions)
        .filter((d) => d.leagueId === leagueId)
        .sort((a, b) => a.tier - b.tier),
    [state.divisions, leagueId]
  );

  const managedSchool = state.schools[managedSchoolId];
  const isCarnavalesco =
    (state.playerRole === 'carnavalesco' || Boolean(state.presidency?.councilOppositionMode)) &&
    !state.directorMode;

  const [divisionId, setDivisionId] = useState<DivisionId>(
    leagueDivisions.find((d) => d.id === managedSchool?.divisionId)?.id ??
      leagueDivisions[0].id
  );
  const [selectedType, setSelectedType] = useState<AppealType>('erro_tecnico_pista');
  const [targetSchoolId, setTargetSchoolId] = useState<string>('');
  const [customArgument, setCustomArgument] = useState('');
  const [pressTone, setPressTone] = useState<PressDissatisfactionTone>('rigor_cabines');
  const [pressQuote, setPressQuote] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueDivisions.some((d) => d.id === divisionId)) {
      setDivisionId(
        leagueDivisions.find((d) => d.id === managedSchool?.divisionId)?.id ??
          leagueDivisions[0].id
      );
    }
  }, [leagueId, leagueDivisions, divisionId, managedSchool?.divisionId]);

  const division = state.divisions[divisionId] ?? leagueDivisions[0];
  const results = state.currentResults[division.id] ?? [];
  const isApuracaoDone =
    Boolean(state.apuracaoCompleted[division.id]) || state.phase === 'offseason';

  const isPlayerInDivision = managedSchool?.divisionId === division.id;
  const playerResult = isPlayerInDivision
    ? results.find((r) => r.schoolId === managedSchool.id)
    : undefined;

  const avgGroupRelation = useMemo(() => {
    if (!isPlayerInDivision || !managedSchool || results.length <= 1) return 50;
    const others = results.filter((r) => r.schoolId !== managedSchool.id);
    const sum = others.reduce(
      (acc, r) => acc + getSchoolRelation(state.schools, managedSchool.id, r.schoolId),
      0
    );
    return Math.round(sum / Math.max(1, others.length));
  }, [isPlayerInDivision, managedSchool, results, state.schools]);

  const rivalOptions = useMemo(() => {
    if (!managedSchool) return [];
    return results
      .filter((r) => r.schoolId !== managedSchool.id)
      .map((r) => ({ res: r, school: state.schools[r.schoolId] }))
      .filter((x) => Boolean(x.school));
  }, [results, managedSchool, state.schools]);

  useEffect(() => {
    if (rivalOptions.length > 0 && !rivalOptions.some((x) => x.school.id === targetSchoolId)) {
      const above = playerResult
        ? rivalOptions.find((x) => x.res.rank === Math.max(1, playerResult.rank - 1))
        : rivalOptions[0];
      setTargetSchoolId(above?.school.id ?? rivalOptions[0].school.id);
    }
  }, [rivalOptions, targetSchoolId, playerResult]);

  const viradaEligibility = useMemo(() => {
    if (!managedSchool || !isPlayerInDivision) return null;
    return canSchoolRequestViradaDeMesa(state, division.id, managedSchool.id);
  }, [state, division.id, managedSchool, isPlayerInDivision]);

  const holdingMoralInfo = useMemo(() => {
    if (!managedSchool || !isPlayerInDivision) return null;
    return evaluateHoldingMoralForSchool(state, division.id, managedSchool.id);
  }, [state, division.id, managedSchool, isPlayerInDivision]);

  const schoolWeightInfo = useMemo(() => {
    if (!managedSchool || !isPlayerInDivision) return null;
    return evaluateSchoolWeightForHolding(state, division.id, managedSchool.id);
  }, [state, division.id, managedSchool, isPlayerInDivision]);

  const mpRiskInfo = useMemo(
    () => evaluateLeagueProsecutorRisk(state, division.id),
    [state, division.id]
  );

  // Ajusta tipo padrão quando a escola foi rebaixada (com moral na Holding) ou penalizada
  useEffect(() => {
    if (!playerResult) return;
    if (
      playerResult.status === 'relegated' &&
      !division.regulation.viradaDeMesaActive &&
      viradaEligibility?.allowed
    ) {
      setSelectedType('virada_de_mesa');
    } else if (playerResult.totalPenaltyTenths < 0) {
      setSelectedType('anular_penalidade');
    } else {
      setSelectedType('erro_tecnico_pista');
    }
  }, [
    playerResult?.schoolId,
    playerResult?.status,
    playerResult?.totalPenaltyTenths,
    division.regulation.viradaDeMesaActive,
    viradaEligibility?.allowed,
  ]);

  const divisionPressStatements = useMemo(
    () =>
      (state.pressStatements ?? [])
        .filter((p) => p.divisionId === division.id)
        .sort((a, b) => b.year - a.year),
    [state.pressStatements, division.id]
  );

  const playerAlreadyIssuedPressThisYear = Boolean(
    managedSchool &&
      (state.pressStatements ?? []).some(
        (p) =>
          p.divisionId === division.id &&
          p.schoolId === managedSchool.id &&
          p.year === state.year
      )
  );

  const divisionAppeals = useMemo(
    () =>
      (state.appeals ?? [])
        .filter((a) => a.divisionId === division.id)
        .sort((a, b) => {
          if (a.year !== b.year) return b.year - a.year;
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
          return 0;
        }),
    [state.appeals, division.id]
  );

  const isBottomTier = division.tier === (division.city === 'RJ' ? 5 : 8);
  const canUseType = (type: AppealType): { ok: boolean; hint?: string } => {
    if (!playerResult) return { ok: false, hint: 'Sem resultado' };
    if (type === 'anular_penalidade' && playerResult.totalPenaltyTenths >= 0) {
      return { ok: false, hint: 'Sem penalidade' };
    }
    if (type === 'virada_de_mesa') {
      if (isBottomTier) return { ok: false, hint: 'Sem descenso' };
      if (division.regulation.viradaDeMesaActive) return { ok: false, hint: 'Já ativa' };
      if (playerResult.status !== 'relegated') return { ok: false, hint: 'Apenas rebaixadas' };
      if (viradaEligibility && !viradaEligibility.allowed) {
        return {
          ok: false,
          hint: `Exige moral na Holding (${viradaEligibility.holdingMoral.holdingMoralScore}/60)`,
        };
      }
    }
    return { ok: true };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedSchool) return;
    onFileAppeal({
      schoolId: managedSchool.id,
      type: selectedType,
      targetSchoolId: selectedType === 'impugnar_rival' ? targetSchoolId : undefined,
      customArgument,
    });
    setCustomArgument('');
  };

  const handlePressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onIssuePressStatement || !isApuracaoDone || isCarnavalesco) return;
    onIssuePressStatement(division.id, pressTone, pressQuote.trim() || undefined);
    setPressQuote('');
  };

  const playerAppealsThisYear = (state.appeals ?? []).filter(
    (a) => a.year === state.year && a.appellantSchoolId === managedSchool?.id
  ).length;

  return (
    <div className="space-y-6">
      {/* Seletor de divisão dentro da liga */}
      {leagueDivisions.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {leagueDivisions.map((d) => {
            const openCount = (state.appeals ?? []).filter(
              (a) => a.divisionId === d.id && a.year === state.year && a.status === 'pending'
            ).length;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDivisionId(d.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  d.id === division.id
                    ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#F2D675]'
                    : 'border-[#252B3B] bg-[#11141C] text-[#98A0B3] hover:text-[#F1EFEA]'
                }`}
              >
                {d.shortName}
                {openCount > 0 ? ` (${openCount})` : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* Formulário para protocolar recurso pós-apuração */}
      {!isApuracaoDone ? (
        <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
          <div className="flex items-start gap-3">
            <Scale className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F1EFEA]">
                Tribunal de Recursos · {division.shortName} ({state.year})
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#98A0B3]">
                Qualquer escola que se sentir prejudicada pode protocolar recursos após o término da
                apuração — inclusive pedido de virada de mesa contra o rebaixamento. Todas as
                escolas do grupo votam em plenária levando em conta a <strong className="text-[#F1EFEA]">moral</strong>{' '}
                da recorrente e a <strong className="text-[#F1EFEA]">diplomacia entre coirmãs</strong>.
              </p>
              <button
                type="button"
                onClick={onGoToDiplomacy}
                className="mt-3 text-xs font-medium text-[#D4AF37] hover:underline cursor-pointer"
              >
                Fortalecer diplomacia com coirmãs antes da apuração →
              </button>
            </div>
          </div>
        </section>
      ) : (
        isPlayerInDivision &&
        !isCarnavalesco &&
        playerResult && (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6 space-y-4"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#F1EFEA]">
                  <Scale className="h-4 w-4 text-[#D4AF37]" />
                  Entrar com Recurso Oficial · {managedSchool.shortName}
                </h2>
                <p className="mt-0.5 text-xs text-[#98A0B3]">
                  Resultado atual: <strong className="text-[#F1EFEA]">{playerResult.rank}º lugar</strong>{' '}
                  ({formatTenths(playerResult.finalTotalTenths)} pts
                  {playerResult.totalPenaltyTenths < 0
                    ? `, penalidade ${formatTenths(playerResult.totalPenaltyTenths)}`
                    : ''}
                  ) · {playerAppealsThisYear}/2 recursos usados em {state.year}
                </p>
              </div>
              <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-[#C6CBD6]">
                <span>
                  Moral: <strong className="text-[#F2D675]">{getSchoolInfluence(managedSchool)}/100</strong>
                </span>
                <span className="text-[#475066]">·</span>
                <span>
                  Dipl. média no grupo:{' '}
                  <strong className={getRelationTier(avgGroupRelation).colorClass}>
                    {avgGroupRelation}/100
                  </strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {ALL_APPEAL_TYPES.map((type) => {
                const check = canUseType(type);
                const active = selectedType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={!check.ok}
                    onClick={() => setSelectedType(type)}
                    className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#F2D675]'
                        : 'border-[#252B3B] bg-[#0B0E14] text-[#C6CBD6] hover:border-[#3A435B]'
                    }`}
                  >
                    <div className="font-semibold leading-snug">
                      {type === 'virada_de_mesa'
                        ? 'Virada de Mesa'
                        : type === 'anular_penalidade'
                          ? 'Anular Penalidade'
                          : type === 'erro_tecnico_pista'
                            ? 'Falha na Pista'
                            : 'Impugnar Rival'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#7B849B]">
                      {check.ok
                        ? type === 'virada_de_mesa'
                          ? `Quórum 60% (${getRequiredVotesForAppeal(type, results.length)}/${results.length})`
                          : 'Maioria simples'
                        : check.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#98A0B3]">
              {APPEAL_TYPE_DESCRIPTIONS[selectedType]} Impugnação de notas da apuração não é
              permitida em plenária — insatisfações com notas devem ser manifestadas pela imprensa.
            </p>

            {playerResult.status === 'relegated' &&
              viradaEligibility &&
              !viradaEligibility.allowed && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-amber-100">
                  <strong className="font-semibold text-amber-300">
                    Virada de Mesa bloqueada — sem moral na Holding:
                  </strong>{' '}
                  {viradaEligibility.reason} Fortaleça sua diplomacia com os membros da Holding ou
                  conquiste assento na cúpula para poder protocolar este pedido.
                </div>
              )}

            {selectedType === 'virada_de_mesa' && holdingMoralInfo && schoolWeightInfo && (
              <div
                className={`rounded-lg border px-3.5 py-3 text-xs space-y-1.5 ${
                  mpRiskInfo.exceedsToleranceLimit && !schoolWeightInfo.worthFacingMp
                    ? 'border-red-500/40 bg-red-500/[0.07] text-red-100'
                    : 'border-[#D4AF37]/35 bg-[#D4AF37]/[0.06] text-[#E6E2D8]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-semibold text-[#F2D675]">
                    Avaliação da Holding · Peso {schoolWeightInfo.tierLabel} ({schoolWeightInfo.weightScore}/100)
                  </strong>
                  <span className="font-mono text-[11px] tabular-nums text-[#C6CBD6]">
                    {holdingMoralInfo.isHoldingMember
                      ? 'Membro da Holding'
                      : `Moral na Holding: ${holdingMoralInfo.holdingMoralScore}/100`}
                    {' · '}
                    {mpRiskInfo.prosecutorShort}: {mpRiskInfo.viradasInWindow}/{mpRiskInfo.maxToleratedViradas} viradas
                  </span>
                </div>
                <p className="leading-relaxed">{schoolWeightInfo.summary}</p>
                <p className="text-[11px] text-[#C6CBD6]">
                  Multa do {mpRiskInfo.prosecutorShort} em caso de intervenção:{' '}
                  <strong className="font-mono text-[#F7F5F0]">
                    {PROSECUTOR_FINE_PCT}% ({formatCurrency(schoolWeightInfo.estimatedMpFine)})
                  </strong>
                  {schoolWeightInfo.wouldTurnFundNegative
                    ? ` · deixaria o caixa da liga NEGATIVO (${formatCurrency(schoolWeightInfo.fundBalanceAfterFine)}), elevando a caixinha das escolas em +${PROSECUTOR_DEFICIT_SURCHARGE_PCT}%.`
                    : ` · saldo restante estimado: ${formatCurrency(schoolWeightInfo.fundBalanceAfterFine)}.`}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {selectedType === 'impugnar_rival' && (
                <select
                  value={targetSchoolId}
                  onChange={(e) => setTargetSchoolId(e.target.value)}
                  aria-label="Escola alvo da denúncia"
                  className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                >
                  {rivalOptions.map(({ res, school }) => (
                    <option key={school.id} value={school.id}>
                      {res.rank}º {school.shortName} ({formatTenths(res.finalTotalTenths)} pts)
                    </option>
                  ))}
                </select>
              )}

              <input
                type="text"
                value={customArgument}
                onChange={(e) => setCustomArgument(e.target.value)}
                placeholder="Argumento oficial para a plenária (opcional)..."
                maxLength={180}
                className={`rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#737B8F] focus:border-[#D4AF37] focus:outline-none ${
                  selectedType === 'impugnar_rival' ? 'md:col-span-2' : 'md:col-span-3'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onGoToDiplomacy}
                className="text-xs font-medium text-[#D4AF37] hover:underline cursor-pointer"
              >
                Articular apoio na aba Diplomacia →
              </button>
              <button
                type="submit"
                disabled={playerAppealsThisYear >= 2 || !canUseType(selectedType).ok}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Protocolar Recurso na Liga
              </button>
            </div>
          </form>
        )
      )}

      {isCarnavalesco && isApuracaoDone && (
        <div className="flex items-center gap-2 rounded-xl border border-[#252B3B] bg-[#11141C] px-4 py-3 text-xs text-[#98A0B3]">
          <Lock className="h-4 w-4 shrink-0 text-[#D4AF37]" />
          <span>
            No modo Carnavalesco, as escolas da IA votam automaticamente nas plenárias e apenas
            presidentes protocolam recursos ou falam à imprensa.
          </span>
        </div>
      )}

      {/* Lista de Recursos da Divisão */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F1EFEA]">
            Plenária de Recursos · {division.shortName} ({divisionAppeals.length})
          </h3>
          <span className="text-xs text-[#7B849B]">
            Histórico de anos anteriores mantido até Abril do ano seguinte · Notas oficiais não são
            impugnáveis
          </span>
        </div>

        {divisionAppeals.length === 0 ? (
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-10 text-center text-xs text-[#98A0B3]">
            Nenhum recurso protocolado no {division.shortName} no ciclo vigente.
          </div>
        ) : (
          divisionAppeals.map((appeal) => {
            const appellantSchool = state.schools[appeal.appellantSchoolId];
            const isPending = appeal.status === 'pending';
            const expanded = expandedId === appeal.id;
            const isOwnAppeal =
              !state.directorMode && managedSchool?.id === appeal.appellantSchoolId;
            const canCastGroupVote =
              isPending &&
              isPlayerInDivision &&
              !isCarnavalesco &&
              !state.directorMode &&
              !isOwnAppeal;
            const relWithAppellant =
              managedSchool && appellantSchool && managedSchool.id !== appellantSchool.id
                ? getSchoolRelation(state.schools, managedSchool.id, appellantSchool.id)
                : null;

            return (
              <div
                key={appeal.id}
                className={`overflow-hidden rounded-xl border ${
                  isPending
                    ? 'border-[#D4AF37]/45 bg-[#11141C]'
                    : appeal.status === 'approved'
                      ? 'border-emerald-500/35 bg-[#11141C]'
                      : 'border-[#252B3B] bg-[#11141C]'
                }`}
              >
                <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3.5">
                    {appellantSchool && <SchoolCrest school={appellantSchool} size={38} />}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className="font-mono tabular-nums text-[#D4AF37]">{appeal.year}</span>
                        <span className="text-[#475066]">·</span>
                        <span className="text-[#C6CBD6]">{APPEAL_TYPE_LABELS[appeal.type]}</span>
                        <span className="text-[#475066]">·</span>
                        <span className="font-mono tabular-nums text-[#98A0B3]">
                          Moral {appeal.appellantMoral}/100
                        </span>
                        {relWithAppellant !== null && (
                          <>
                            <span className="text-[#475066]">·</span>
                            <span className={getRelationTier(relWithAppellant).colorClass}>
                              Sua dipl. {relWithAppellant}/100 (
                              {getRelationTier(relWithAppellant).label})
                            </span>
                          </>
                        )}
                      </div>

                      <h4 className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                        {appeal.status === 'approved' && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                        {appeal.status === 'rejected' && (
                          <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                        )}
                        <span>{appeal.title}</span>
                      </h4>

                      <p className="mt-1 text-xs leading-relaxed text-[#98A0B3]">
                        {appeal.argument}
                      </p>

                      {appeal.outcomeSummary && (
                        <p
                          className={`mt-2 text-xs font-medium ${
                            appeal.status === 'approved' ? 'text-emerald-300' : 'text-[#C6CBD6]'
                          }`}
                        >
                          {appeal.outcomeSummary}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ações de votação */}
                  <div className="flex flex-col items-start gap-2 lg:items-end shrink-0">
                    {isPending ? (
                      <>
                        <div className="font-mono text-[11px] tabular-nums text-[#98A0B3]">
                          {appeal.type === 'virada_de_mesa'
                            ? `Quórum: ${appeal.requiredVotes} votos (60%)`
                            : 'Quórum: maioria simples'}
                        </div>
                        {canCastGroupVote ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onVoteAppeal(appeal.id, 'for')}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                            >
                              Votar A Favor
                            </button>
                            <button
                              type="button"
                              onClick={() => onVoteAppeal(appeal.id, 'against')}
                              className="rounded-lg border border-red-500/45 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              Contra
                            </button>
                            <button
                              type="button"
                              onClick={() => onVoteAppeal(appeal.id, 'abstain')}
                              className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#98A0B3] hover:text-[#F1EFEA] cursor-pointer"
                            >
                              Abster
                            </button>
                          </div>
                        ) : state.directorMode || (isPlayerInDivision && !isCarnavalesco && isOwnAppeal) ? (
                          <button
                            type="button"
                            onClick={() => onVoteAppeal(appeal.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                          >
                            <Vote className="h-3.5 w-3.5" />
                            {isOwnAppeal
                              ? 'Convocar Votação do Grupo'
                              : 'Abrir Votação do Grupo'}
                          </button>
                        ) : (
                          <span className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-1.5 text-[11px] text-[#7B849B]">
                            Somente escolas do {division.shortName} votam
                          </span>
                        )}
                      </>
                    ) : (
                      <div className="flex flex-col items-start gap-1.5 lg:items-end">
                        <div className="font-mono text-xs tabular-nums">
                          <span className="text-emerald-400">{appeal.votesFor} sim</span>
                          <span className="mx-1.5 text-[#475066]">·</span>
                          <span className="text-red-400">{appeal.votesAgainst} não</span>
                          {appeal.abstentions > 0 && (
                            <>
                              <span className="mx-1.5 text-[#475066]">·</span>
                              <span className="text-[#98A0B3]">{appeal.abstentions} abst.</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : appeal.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#D4AF37] hover:underline cursor-pointer"
                        >
                          {expanded ? (
                            <>
                              Ocultar votos <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              Ver {appeal.ballots.length} votos <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {expanded && appeal.ballots.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 border-t border-[#252B3B] bg-[#0B0E14] p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {appeal.ballots.map((b) => (
                      <div
                        key={b.schoolId}
                        className="flex items-start justify-between gap-2 rounded-md border border-white/6 bg-[#11141C] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[#F1EFEA]">{b.schoolName}</div>
                          <div className="truncate text-[10px] text-[#7B849B]">
                            {b.presidentName} · dipl. {b.relation}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#98A0B3]">{b.reason}</div>
                        </div>
                        <span
                          className={`shrink-0 font-semibold ${
                            b.vote === 'for'
                              ? 'text-emerald-400'
                              : b.vote === 'against'
                                ? 'text-red-400'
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
          })
        )}
      </section>

      {/* Manifestações na Imprensa (Única via para insatisfação com notas da apuração) */}
      <section className="space-y-4 rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
            <div>
              <h3 className="text-sm font-semibold text-[#F1EFEA]">
                Manifestações na Imprensa · Notas da Apuração ({divisionPressStatements.length})
              </h3>
              <p className="mt-0.5 text-xs text-[#98A0B3]">
                Recursos de impugnação de notas não existem na plenária. Presidentes insatisfeitos
                com notas duvidosas só podem se pronunciar à imprensa e aceitar o resultado final
                oficial.
              </p>
            </div>
          </div>
        </div>

        {isApuracaoDone && isPlayerInDivision && !isCarnavalesco && onIssuePressStatement && (
          <form
            onSubmit={handlePressSubmit}
            className="space-y-3 rounded-lg border border-white/[0.08] bg-[#0B0E14] p-4"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PRESS_TONES.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setPressTone(tone)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    pressTone === tone
                      ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#F2D675]'
                      : 'border-[#252B3B] bg-[#11141C] text-[#C6CBD6] hover:border-[#3A435B]'
                  }`}
                >
                  <div className="font-semibold">{PRESS_TONE_LABELS[tone]}</div>
                  <div className="mt-0.5 text-[10px] text-[#8C95AA]">
                    {PRESS_TONE_DESCRIPTIONS[tone]}
                  </div>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={pressQuote}
                onChange={(e) => setPressQuote(e.target.value)}
                placeholder="Declaração opcional à imprensa sobre as notas..."
                maxLength={180}
                className="flex-1 rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#737B8F] focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="submit"
                disabled={playerAlreadyIssuedPressThisYear}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Megaphone className="h-3.5 w-3.5" />
                {playerAlreadyIssuedPressThisYear
                  ? `Nota já publicada em ${state.year}`
                  : 'Manifestar na Imprensa'}
              </button>
            </div>
          </form>
        )}

        {divisionPressStatements.length === 0 ? (
          <p className="text-xs text-[#7B849B]">
            Nenhuma manifestação de presidentes registrada na imprensa para o {division.shortName}{' '}
            neste ciclo.
          </p>
        ) : (
          <div className="space-y-2.5">
            {divisionPressStatements.map((st) => {
              const sc = state.schools[st.schoolId];
              return (
                <div
                  key={st.id}
                  className="rounded-lg border border-white/[0.06] bg-[#0B0E14] p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {sc && <SchoolCrest school={sc} size={22} />}
                      <span className="font-semibold text-[#F7F5F0] truncate">
                        {st.schoolName}
                      </span>
                      <span className="text-[#7B849B]">· Pres. {st.presidentName}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                      <span className="text-[#D4AF37]">{PRESS_TONE_LABELS[st.tone]}</span>
                      <span className="text-[#7B849B]">
                        · {st.rank}º/{st.totalSchools} · {st.year}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 font-medium text-[#E6E3DC]">{st.headline}</div>
                  <p className="mt-1 italic text-[#98A0B3]">"{st.quote}"</p>
                  <div className="mt-1.5 text-[10px] text-[#7B849B]">
                    {st.triggerReason} · Resultado final oficial acatado (sem alteração nas notas).
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface DiplomacyPanelProps {
  state: GameState;
  leagueId: LeagueId;
  managedSchoolId: string;
  onDiplomacyAction: (
    actorSchoolId: string,
    targetSchoolId: string,
    cost: number,
    relationGain: number,
    moralGain: number,
    label: string
  ) => void;
}

export function DiplomacyPanel({
  state,
  leagueId,
  managedSchoolId,
  onDiplomacyAction,
}: DiplomacyPanelProps) {
  const managedSchool = state.schools[managedSchoolId];
  const managedDiv = state.divisions[managedSchool.divisionId];
  const isCarnavalesco =
    (state.playerRole === 'carnavalesco' || Boolean(state.presidency?.councilOppositionMode)) &&
    !state.directorMode;
  const [scope, setScope] = useState<'my_div' | 'league'>('my_div');
  const [query, setQuery] = useState('');

  const priceIndex = getPriceIndex(state);
  const visitCost = applyInflationToCost(
    Math.max(4000, Math.round((managedDiv.baseBudget * 0.008) / 1000) * 1000),
    priceIndex,
    1000
  );
  const feijoadaCost = applyInflationToCost(
    Math.max(10000, Math.round((managedDiv.baseBudget * 0.018) / 1000) * 1000),
    priceIndex,
    1000
  );

  const peers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(state.schools)
      .filter((s) => s.id !== managedSchool.id)
      .filter((s) => {
        if (scope === 'my_div') return s.divisionId === managedSchool.divisionId;
        return state.divisions[s.divisionId]?.leagueId === leagueId;
      })
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.shortName.toLowerCase().includes(q) ||
          getSchoolPresidentName(s).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ra = getSchoolRelation(state.schools, managedSchool.id, a.id);
        const rb = getSchoolRelation(state.schools, managedSchool.id, b.id);
        return rb - ra;
      });
  }, [state.schools, state.divisions, managedSchool.id, managedSchool.divisionId, scope, leagueId, query]);

  const groupPeers = useMemo(
    () =>
      Object.values(state.schools).filter(
        (s) => s.id !== managedSchool.id && s.divisionId === managedSchool.divisionId
      ),
    [state.schools, managedSchool.id, managedSchool.divisionId]
  );

  const stats = useMemo(() => {
    let allies = 0;
    let cordial = 0;
    let tense = 0;
    let sum = 0;
    for (const s of groupPeers) {
      const r = getSchoolRelation(state.schools, managedSchool.id, s.id);
      sum += r;
      if (r >= ALLIANCE_THRESHOLD) allies += 1;
      else if (r >= 60) cordial += 1;
      else if (r <= 32) tense += 1;
    }
    return {
      allies,
      cordial,
      tense,
      avg: groupPeers.length > 0 ? Math.round(sum / groupPeers.length) : 50,
    };
  }, [groupPeers, state.schools, managedSchool.id]);

  return (
    <div className="space-y-6">
      {/* Resumo diplomático do grupo */}
      <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F1EFEA]">
              <HeartHandshake className="h-4 w-4 shrink-0 text-[#D4AF37]" />
              Diplomacia de {managedSchool.shortName} com as Coirmãs
            </h2>
            <p className="mt-0.5 text-xs text-[#98A0B3]">
              Boas relações garantem votos decisivos em recursos pós-apuração e pedidos de virada de
              mesa. Você pode realizar 1 ação por escola a cada temporada.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-3 font-mono text-xs tabular-nums sm:grid-cols-4 sm:gap-4 lg:w-auto lg:shrink-0">
            <div>
              <div className="font-sans text-[10px] text-[#98A0B3]">Média grupo</div>
              <div className={`text-sm font-semibold ${getRelationTier(stats.avg).colorClass}`}>
                {stats.avg}/100
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-[#98A0B3]">Aliadas</div>
              <div className="text-sm font-semibold text-emerald-400">{stats.allies}</div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-[#98A0B3]">Cordiais</div>
              <div className="text-sm font-semibold text-[#F2D675]">{stats.cordial}</div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-[#98A0B3]">Tensas/Rivais</div>
              <div className="text-sm font-semibold text-red-400">{stats.tense}</div>
            </div>
          </div>
        </div>
      </section>

      {isCarnavalesco && (
        <div className="flex items-center gap-2 rounded-xl border border-[#252B3B] bg-[#11141C] px-4 py-3 text-xs text-[#98A0B3]">
          <Lock className="h-4 w-4 shrink-0 text-[#D4AF37]" />
          <span>
            Apenas o presidente {getSchoolPresidentName(managedSchool)} conduz ações diplomáticas
            oficiais entre agremiações.
          </span>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex w-full rounded-lg border border-[#252B3B] bg-[#11141C] p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setScope('my_div')}
            className={`flex-1 sm:flex-none min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              scope === 'my_div'
                ? 'bg-[#D4AF37] text-[#090B10]'
                : 'text-[#98A0B3] hover:text-[#F1EFEA]'
            }`}
          >
            Meu Grupo ({managedDiv.shortName})
          </button>
          <button
            type="button"
            onClick={() => setScope('league')}
            className={`flex-1 sm:flex-none min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              scope === 'league'
                ? 'bg-[#D4AF37] text-[#090B10]'
                : 'text-[#98A0B3] hover:text-[#F1EFEA]'
            }`}
          >
            Toda a {getLeagueDisplayAcronym(state, leagueId)}
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737B8F]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar coirmã ou presidente..."
            className="w-full min-h-[38px] rounded-lg border border-[#252B3B] bg-[#11141C] py-1.5 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#737B8F] focus:border-[#D4AF37] focus:outline-none"
          />
        </div>
      </div>

      {/* Lista de coirmãs */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {peers.map((peer) => {
          const rel = getSchoolRelation(state.schools, managedSchool.id, peer.id);
          const tier = getRelationTier(rel);
          const canAct = !isCarnavalesco && canActDiplomacyThisYear(state, managedSchool.id, peer.id);
          const peerDiv = state.divisions[peer.divisionId];

          return (
            <div
              key={peer.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <SchoolCrest school={peer} size={34} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate text-sm font-semibold text-[#F1EFEA]">
                      <span className="truncate">{peer.shortName}</span>
                      {rel >= ALLIANCE_THRESHOLD &&
                        !managedSchool.rivals.includes(peer.id) &&
                        !peer.rivals.includes(managedSchool.id) && (
                          <span className="shrink-0 text-[10px] font-semibold text-emerald-400">
                            · Aliança Formal
                          </span>
                        )}
                    </div>
                    <div className="truncate text-xs text-[#98A0B3]">
                      {getSchoolPresidentName(peer)} · {peerDiv.shortName} · Moral{' '}
                      <span className="font-mono tabular-nums">{getSchoolInfluence(peer)}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-mono text-sm font-bold tabular-nums ${tier.colorClass}`}>
                    {rel}
                  </div>
                  <div className={`text-[10px] font-medium ${tier.colorClass}`}>{tier.label}</div>
                </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2130]">
                <div
                  className={`h-full transition-all ${tier.barClass}`}
                  style={{ width: `${rel}%` }}
                />
              </div>

              {!isCarnavalesco && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                  {!canAct ? (
                    <span className="text-[#7B849B]">
                      Ação diplomática já realizada em {state.year}.
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={managedSchool.budget < visitCost || rel >= 100}
                        onClick={() =>
                          onDiplomacyAction(
                            managedSchool.id,
                            peer.id,
                            visitCost,
                            10,
                            1,
                            'Visita oficial à quadra'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 font-medium text-[#F1EFEA] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                      >
                        <Handshake className="h-3 w-3 text-[#D4AF37]" />
                        Visita +10 ({formatCurrency(visitCost)})
                      </button>
                      <button
                        type="button"
                        disabled={managedSchool.budget < feijoadaCost || rel >= 100}
                        onClick={() =>
                          onDiplomacyAction(
                            managedSchool.id,
                            peer.id,
                            feijoadaCost,
                            18,
                            1,
                            'Feijoada e ensaio conjunto'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 font-medium text-[#F1EFEA] hover:border-emerald-400 disabled:opacity-40 cursor-pointer"
                      >
                        Feijoada +18 ({formatCurrency(feijoadaCost)})
                      </button>
                      {rel >= 55 && rel < 100 && (
                        <button
                          type="button"
                          onClick={() =>
                            onDiplomacyAction(
                              managedSchool.id,
                              peer.id,
                              0,
                              14,
                              0,
                              'Pacto de apoio mútuo em plenária'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          Pacto de Apoio +14
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Movimentações Diplomáticas Autônomas entre Escolas (IA <-> IA) */}
      <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F1EFEA]">
              <Handshake className="h-4 w-4 shrink-0 text-[#D4AF37]" />
              Movimentações Diplomáticas entre Coirmãs (IA)
            </h3>
            <p className="mt-0.5 text-xs text-[#98A0B3]">
              Alianças, pactos de sobrevivência, visitas de quadra, atritos pós-apuração e
              reconciliações firmadas autonomamente entre escolas da liga — com reflexo direto nas
              plenárias.
            </p>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-[#7B849B]">
            {
              (state.aiDiplomacyLog ?? []).filter(
                (ev) => ev.leagueId === leagueId || ev.city === managedDiv.city
              ).length
            }{' '}
            registro(s)
          </span>
        </div>

        {(() => {
          const leagueEvents = (state.aiDiplomacyLog ?? [])
            .filter((ev) => ev.leagueId === leagueId || ev.city === managedDiv.city)
            .slice(0, 14);

          if (leagueEvents.length === 0) {
            return (
              <div className="rounded-lg border border-white/[0.06] bg-[#0B0E14] px-3.5 py-4 text-xs text-[#7B849B]">
                As primeiras articulações diplomáticas autônomas entre escolas controladas pela IA
                serão registradas na virada da temporada e após as apurações.
              </div>
            );
          }

          const KIND_LABEL: Record<string, { label: string; color: string }> = {
            survival_pact: { label: 'Pacto de Sobrevivência', color: 'text-amber-300' },
            alliance: { label: 'Aliança Estratégica', color: 'text-emerald-400' },
            visit: { label: 'Visita de Coirmãs', color: 'text-sky-300' },
            rivalry: { label: 'Atrito Pós-Apuração', color: 'text-rose-400' },
            reconciliation: { label: 'Reconciliação', color: 'text-teal-300' },
          };

          return (
            <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.06] bg-[#0B0E14]">
              {leagueEvents.map((ev) => {
                const meta = KIND_LABEL[ev.kind] ?? {
                  label: 'Diplomacia',
                  color: 'text-[#C6CBD6]',
                };
                const resolvedDivId =
                  ev.divisionId ?? state.schools[ev.actorSchoolId]?.divisionId;
                const divLabel = resolvedDivId
                  ? (state.divisions[resolvedDivId]?.shortName ?? resolvedDivId)
                  : getLeagueDisplayAcronym(state, ev.leagueId);
                return (
                  <div key={ev.id} className="px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono tabular-nums text-[#7B849B]">{ev.year}</span>
                        <span className="text-[#4B5368]">·</span>
                        <span className={`font-semibold ${meta.color}`}>{meta.label}</span>
                        <span className="text-[#4B5368]">·</span>
                        <span className="text-[#98A0B3]">{divLabel}</span>
                      </div>
                      <div className="font-mono tabular-nums">
                        <span
                          className={
                            ev.relationDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          {ev.relationDelta >= 0 ? `+${ev.relationDelta}` : ev.relationDelta}
                        </span>
                        <span className="text-[#7B849B]"> → {ev.newRelation}/100</span>
                      </div>
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#F1EFEA]">{ev.headline}</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#98A0B3]">
                      {ev.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </section>
    </div>
  );
}

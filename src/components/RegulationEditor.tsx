/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Vote,
} from 'lucide-react';
import {
  DiscardRule,
  DivisionId,
  DivisionRegulation,
  GameState,
  LeagueId,
  ParadeOrderMethod,
  QuesitoId,
  getQuesitoLabel,
} from '../types/carnaval';
import {
  GROUP_SIZE_FREE_THRESHOLD,
  GROUP_SIZE_MAX_SCHOOLS,
  GROUP_SIZE_MIN_SCHOOLS,
  REGULATION_ACCESS_REL_MIN_SCHOOLS,
  buildRegulationManifestations,
  evaluateCaixinhaAccessRelegationBounds,
  getDivisionRegulationEligibility,
  getEffectiveParadeLimits,
  getSchoolPresidentName,
  getTopConsideredCouncilSchool,
  hasPlayerSubmittedRegulationProposalThisSeason,
  isPlayerDecisivePresident,
  summarizeRegulationChanges,
} from '../engine/council';
import { getThreatenedBigSchools } from '../engine/season';
import {
  PROSECUTOR_ALERT_LABELS,
  evaluateLeagueProsecutorRisk,
} from '../engine/publicProsecutor';

interface RegulationEditorProps {
  state: GameState;
  leagueId: LeagueId;
  onSubmitProposal: (divisionId: DivisionId, proposed: DivisionRegulation) => void;
  onVotePendingProposal?: (proposalId: string, playerVote?: 'for' | 'against' | 'abstain') => void;
  onReshuffleOrder: (divisionId: DivisionId) => void;
  onHoldViradaPlenary: (divisionId: DivisionId, playerVote?: 'for' | 'against') => void;
  onGoToElections: () => void;
  onGoToParadeOrder?: () => void;
  onAdvanceSeason?: () => void;
}

export function RegulationEditor({
  state,
  leagueId,
  onSubmitProposal,
  onVotePendingProposal,
  onReshuffleOrder,
  onHoldViradaPlenary,
  onGoToElections,
  onGoToParadeOrder,
  onAdvanceSeason,
}: RegulationEditorProps) {
  const leagueDivisions = useMemo(
    () =>
      Object.values(state.divisions)
        .filter((d) => d.leagueId === leagueId)
        .sort((a, b) => a.tier - b.tier),
    [state.divisions, leagueId]
  );

  const [divisionId, setDivisionId] = useState<DivisionId>(
    leagueDivisions.find((d) => d.id === state.selectedDivisionId)?.id ??
      leagueDivisions[0].id
  );

  useEffect(() => {
    if (!leagueDivisions.some((d) => d.id === divisionId)) {
      setDivisionId(leagueDivisions[0].id);
    }
  }, [leagueId, leagueDivisions, divisionId]);

  const division = state.divisions[divisionId] ?? leagueDivisions[0];
  const league = state.leagues[leagueId];
  const officialReg = division.regulation;

  const [draft, setDraft] = useState<DivisionRegulation>(() => structuredClone(officialReg));
  const [dragInfo, setDragInfo] = useState<{
    list: 'reading' | 'tiebreaker';
    index: number;
  } | null>(null);

  // Sincroniza rascunho quando troca de divisão ou quando o regulamento oficial é atualizado em plenária
  useEffect(() => {
    setDraft(structuredClone(officialReg));
  }, [division.id, officialReg]);

  const currentSchoolsInDiv = Object.values(state.schools).filter(
    (s) => s.divisionId === division.id
  ).length;

  const isBottomTier = division.tier === (division.city === 'RJ' ? 5 : 8);
  const isDivisionApuracaoDone =
    Boolean(state.apuracaoCompleted[division.id]) || state.phase === 'offseason';
  const threatenedBigSchools =
    isDivisionApuracaoDone && !isBottomTier ? getThreatenedBigSchools(state, division.id) : [];

  const isCarnavalesco = state.playerRole === 'carnavalesco' && !state.directorMode;
  const isCouncilOpposition = Boolean(state.presidency?.councilOppositionMode && !state.directorMode);
  const topCouncilSchool = getTopConsideredCouncilSchool(state, leagueId);
  const playerSchoolInThisDiv =
    !state.directorMode &&
    !isCarnavalesco &&
    !isCouncilOpposition &&
    Boolean(state.playerSchoolId && state.schools[state.playerSchoolId]?.divisionId === division.id);
  const canActInDiv = state.directorMode || playerSchoolInThisDiv;
  const playerIsDecider = canActInDiv && isPlayerDecisivePresident(state, leagueId);
  const caixinhaBounds = evaluateCaixinhaAccessRelegationBounds(state, division.id);
  const regEligibility = getDivisionRegulationEligibility(state, division.id);
  const alreadySubmittedThisSeason = hasPlayerSubmittedRegulationProposalThisSeason(
    state,
    division.id
  );

  // Qualquer escola presidida pelo jogador na divisão pode propor 1 pauta de alterações por temporada à plenária
  const canDraft = canActInDiv && state.phase !== 'apuracao' && !alreadySubmittedThisSeason;

  const [showLatestDetails, setShowLatestDetails] = useState(false);

  const pendingChanges = useMemo(
    () => summarizeRegulationChanges(officialReg, draft, division.city),
    [officialReg, draft, division.city]
  );

  const draftManifestations = useMemo(() => {
    if (!canDraft || pendingChanges.length === 0) return [];
    const proposerId = !state.directorMode ? state.playerSchoolId : topCouncilSchool?.id;
    return buildRegulationManifestations(state, division.id, draft, proposerId);
  }, [canDraft, pendingChanges.length, state, division.id, draft, topCouncilSchool?.id]);

  const pendingAiProposals = useMemo(
    () =>
      (state.pendingRegulationProposals ?? []).filter(
        (p) => p.divisionId === division.id && p.year === state.year && p.status === 'pending'
      ),
    [state.pendingRegulationProposals, division.id, state.year]
  );

  const latestRegVote = state.councils?.[leagueId]?.plenaryHistory.find(
    (v) => v.year === state.year && v.divisionId === division.id && v.type === 'regulation_proposal'
  );

  const patchDraft = (partial: Partial<DivisionRegulation>) => {
    setDraft((prev) => ({ ...prev, ...partial }));
  };

  const reorderList = (listType: 'reading' | 'tiebreaker', from: number, to: number) => {
    if (from === to) return;
    const source = listType === 'reading' ? [...draft.readingOrder] : [...draft.tiebreakerOrder];
    if (to < 0 || to >= source.length) return;
    const [moved] = source.splice(from, 1);
    source.splice(to, 0, moved);
    if (listType === 'reading') {
      patchDraft({ readingOrder: source });
    } else {
      patchDraft({ tiebreakerOrder: source });
    }
  };

  const renderDraggableQuesitoList = (
    title: string,
    subtitle: string,
    listType: 'reading' | 'tiebreaker',
    items: QuesitoId[]
  ) => (
    <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
      <h3 className="text-sm font-semibold text-[#F1EFEA]">{title}</h3>
      <p className="mt-0.5 text-xs text-[#98A0B3]">{subtitle}</p>
      <ul className="mt-4 space-y-1.5">
        {items.map((qId, idx) => {
          const isLastReading = listType === 'reading' && idx === items.length - 1;
          const isFirstTie = listType === 'tiebreaker' && idx === 0;
          return (
            <li
              key={qId}
              draggable={canDraft}
              onDragStart={() => setDragInfo({ list: listType, index: idx })}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragInfo && dragInfo.list === listType) {
                  reorderList(listType, dragInfo.index, idx);
                }
                setDragInfo(null);
              }}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors ${
                isLastReading || isFirstTie
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/10 text-[#F2D675]'
                  : 'border-[#252B3B] bg-[#0B0E14] text-[#F1EFEA]'
              } ${canDraft ? 'cursor-grab active:cursor-grabbing' : 'opacity-70'}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                <span className="w-5 font-mono tabular-nums text-[#98A0B3]">{idx + 1}º</span>
                <span className="truncate font-medium">
                  {getQuesitoLabel(qId, division.city)}
                </span>
                {isLastReading && (
                  <span className="text-[11px] text-[#D4AF37] whitespace-nowrap">
                    · Último lido
                  </span>
                )}
                {isFirstTie && (
                  <span className="text-[11px] text-[#D4AF37] whitespace-nowrap">
                    · 1º critério
                  </span>
                )}
              </div>
              {canDraft && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Mover para cima"
                    disabled={idx === 0}
                    onClick={() => reorderList(listType, idx, idx - 1)}
                    className="rounded p-1 text-[#98A0B3] hover:bg-white/10 hover:text-white disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Mover para baixo"
                    disabled={idx === items.length - 1}
                    onClick={() => reorderList(listType, idx, idx + 1)}
                    className="rounded p-1 text-[#98A0B3] hover:bg-white/10 hover:text-white disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Seletor de divisões desta liga (se a liga tiver mais de 1 divisão) */}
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

        <div className="flex flex-wrap items-center gap-2">
          {state.phase === 'offseason' && onAdvanceSeason && (
            <button
              type="button"
              onClick={onAdvanceSeason}
              className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
            >
              Homologar e Iniciar Carnaval {state.year + 1} →
            </button>
          )}
        </div>
      </div>

      {/* Propostas pendentes protocoladas por escolas do Conselho (IA) para votação de TODO o grupo */}
      {pendingAiProposals.map((prop) => (
        <section
          key={prop.id}
          className="rounded-xl border border-[#D4AF37]/55 bg-[#D4AF37]/[0.07] p-5 space-y-4"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#D4AF37]">
                Pauta do Conselho em Votação · {currentSchoolsInDiv} escolas do {division.shortName} votam
              </div>
              <h3 className="text-base font-semibold text-[#F7F5F0]">{prop.title}</h3>
              <p className="text-xs text-[#C6CBD6]">
                Proposta por <strong className="text-[#F2D675]">{prop.proposerSchoolName}</strong> (
                {prop.proposerPresidentName}): {prop.rationale}
              </p>
              <div className="pt-1 text-xs font-medium text-[#F2D675]">
                Alterações: {prop.changes.join(' · ')}
              </div>
              {prop.survivalBlocMeta && (
                <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <strong className="text-amber-100">
                    Bloco de Sobrevivência contra Mod Alta Cúpula ({prop.survivalBlocMeta.unprotectedCount} desprotegidas vs {prop.survivalBlocMeta.protectedCount} blindadas):
                  </strong>{' '}
                  risco real de descenso saltou de{' '}
                  <span className="font-mono font-semibold">{prop.survivalBlocMeta.baseRelegationOddsPct}%</span> para{' '}
                  <span className="font-mono font-semibold text-amber-100">
                    {prop.survivalBlocMeta.compressedRelegationOddsPct}%
                  </span>
                  . O bloco pode aprovar a expansão por maioria absoluta na plenária.
                </div>
              )}
            </div>

            {onVotePendingProposal && state.phase !== 'apuracao' && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {playerSchoolInThisDiv ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onVotePendingProposal(prop.id, 'for')}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      Votar A Favor
                    </button>
                    <button
                      type="button"
                      onClick={() => onVotePendingProposal(prop.id, 'against')}
                      className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                    >
                      Votar Contra
                    </button>
                    <button
                      type="button"
                      onClick={() => onVotePendingProposal(prop.id, 'abstain')}
                      className="rounded-lg border border-white/20 bg-[#11141C] px-3 py-2 text-xs font-medium text-[#C6CBD6] hover:text-white cursor-pointer"
                    >
                      Abster-se
                    </button>
                  </>
                ) : state.directorMode ? (
                  <button
                    type="button"
                    onClick={() => onVotePendingProposal(prop.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                  >
                    <Vote className="h-3.5 w-3.5" />
                    Abrir votação do grupo
                  </button>
                ) : (
                  <span className="rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-1.5 text-[11px] text-[#7B849B]">
                    Apenas escolas do {division.shortName} votam
                  </span>
                )}
              </div>
            )}
          </div>

          {prop.manifestations.length > 0 && (
            <div className="space-y-2 border-t border-[#D4AF37]/20 pt-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#E6E3DC]">
                <Megaphone className="h-3.5 w-3.5 text-amber-400" />
                Manifestações das escolas de menor caixa, menor peso ou ameaçadas de queda:
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {prop.manifestations.map((m) => (
                  <div
                    key={m.schoolId}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      m.stance === 'protest'
                        ? 'border-red-500/35 bg-red-500/[0.08]'
                        : m.stance === 'support'
                          ? 'border-emerald-500/35 bg-emerald-500/[0.08]'
                          : 'border-amber-500/35 bg-amber-500/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F1EFEA]">
                        {m.schoolName}{' '}
                        <span className="font-normal text-[#98A0B3]">({m.presidentName})</span>
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase ${
                          m.stance === 'protest'
                            ? 'text-red-300'
                            : m.stance === 'support'
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                        }`}
                      >
                        {m.profileTag}
                      </span>
                    </div>
                    <p className="mt-1 italic text-[#D8DDE8]">{m.statement}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ))}

      {/* Aviso de jurisdição ou limite de 1 pauta por temporada */}
      {!canDraft && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[#C6CBD6]">
            {state.phase === 'apuracao' ? (
              <span>
                Alterações de regulamento ficam bloqueadas durante a apuração ao vivo. Encerre a
                temporada para votar mudanças na plenária da {league.acronym}.
              </span>
            ) : alreadySubmittedThisSeason ? (
              <span>
                Sua agremiação já submeteu uma proposta de regulamento às escolas do{' '}
                <strong className="text-[#F2D675]">{division.shortName}</strong> neste Carnaval (
                {state.year}). Uma nova proposta só poderá ser protocolada na próxima temporada.
              </span>
            ) : isCarnavalesco ? (
              <span>
                No modo Carnavalesco, as decisões e votações de regulamento na plenária da{' '}
                <strong>{league.acronym}</strong> são conduzidas automaticamente pelas presidências das escolas.
              </span>
            ) : (
              <span>
                Apenas presidentes de escolas do <strong>{division.shortName}</strong> podem protocolar
                e votar propostas de regulamento neste grupo.
              </span>
            )}
          </div>
          {state.phase !== 'apuracao' && !isCarnavalesco && !alreadySubmittedThisSeason && (
            <button
              type="button"
              onClick={onGoToElections}
              className="shrink-0 rounded-lg border border-[#D4AF37]/60 bg-[#171B26] px-3.5 py-2 text-xs font-medium text-[#F2D675] hover:bg-[#1E2433] whitespace-nowrap cursor-pointer"
            >
              Ver Governança da Liga
            </button>
          )}
        </div>
      )}

      {/* Barra de Proposta Pendente do Jogador (Plenária de TODAS as escolas do grupo) */}
      {canDraft && pendingChanges.length > 0 && (
        <div className="rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/10 p-4 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="text-xs">
              <div className="font-semibold text-[#F2D675]">
                Pauta pronta para votação no {division.shortName} ({pendingChanges.length}{' '}
                {pendingChanges.length === 1 ? 'alteração' : 'alterações'})
              </div>
              <p className="mt-1 text-[#E6E3DC]">{pendingChanges.join(' · ')}</p>
              <p className="mt-1 text-[11px] text-[#C6CBD6]">
                Todas as {currentSchoolsInDiv} escolas do {division.shortName} votarão em plenária (aprovação por maioria simples).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDraft(structuredClone(officialReg))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#11141C] px-3 py-2 text-xs text-[#C6CBD6] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Descartar
              </button>
              <button
                type="button"
                disabled={alreadySubmittedThisSeason}
                onClick={() => {
                  if (alreadySubmittedThisSeason) return;
                  onSubmitProposal(division.id, draft);
                  setDraft(structuredClone(officialReg));
                  setShowLatestDetails(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-50 cursor-pointer"
              >
                <Vote className="h-3.5 w-3.5" />
                Submeter às {currentSchoolsInDiv} escolas
              </button>
            </div>
          </div>

          {draftManifestations.length > 0 && (
            <div className="space-y-1.5 border-t border-[#D4AF37]/25 pt-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F2D675]">
                <Megaphone className="h-3.5 w-3.5" />
                Repercussão prévia entre escolas menores / ameaçadas:
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {draftManifestations.map((m) => (
                  <div
                    key={m.schoolId}
                    className={`rounded-lg border px-3 py-2 text-[11px] ${
                      m.stance === 'protest'
                        ? 'border-red-500/35 bg-red-950/35 text-red-100'
                        : m.stance === 'support'
                          ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-100'
                          : 'border-amber-500/35 bg-amber-950/35 text-amber-100'
                    }`}
                  >
                    <span className="font-semibold">{m.schoolName}</span>{' '}
                    <span className="opacity-75">({m.profileTag})</span>: {m.statement}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Último veredito de regulamento da divisão (expansível com manifestações e todos os votos) */}
      {latestRegVote && pendingChanges.length === 0 && (
        <div
          className={`rounded-xl border text-xs overflow-hidden ${
            latestRegVote.approved
              ? 'border-emerald-500/35 bg-emerald-500/[0.07] text-emerald-100'
              : 'border-red-500/35 bg-red-500/[0.07] text-red-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setShowLatestDetails((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
          >
            <div>
              <span className="font-semibold">
                Última plenária ({latestRegVote.votesFor}×{latestRegVote.votesAgainst}
                {(latestRegVote.abstentions ?? 0) > 0 ? `, ${latestRegVote.abstentions} abst.` : ''}):
              </span>{' '}
              {latestRegVote.summary}
            </div>
            {showLatestDetails ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>

          {showLatestDetails && (
            <div className="space-y-3 border-t border-white/10 bg-[#0B0E14]/75 p-4 text-[#D8DDE8]">
              {latestRegVote.manifestations && latestRegVote.manifestations.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                    <Megaphone className="h-3.5 w-3.5" />
                    Manifestações registradas em ata:
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {latestRegVote.manifestations.map((m) => (
                      <div
                        key={m.schoolId}
                        className="rounded border border-white/10 bg-[#11141C] px-2.5 py-2 text-[11px]"
                      >
                        <div className="font-semibold text-[#F1EFEA]">
                          {m.schoolName}{' '}
                          <span className="font-normal text-[#98A0B3]">· {m.profileTag}</span>
                        </div>
                        <p className="mt-0.5 italic text-[#C6CBD6]">{m.statement}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#98A0B3]">
                  Votos nominais ({latestRegVote.ballots.length} escolas):
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {latestRegVote.ballots.map((b) => (
                    <div
                      key={b.schoolId}
                      className="flex items-start justify-between gap-2 rounded border border-[#1D2230] bg-[#11141C] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#F1EFEA]">
                          {b.schoolName}
                          {b.profileTag && (
                            <span className="ml-1.5 text-[10px] text-amber-300/90">
                              · {b.profileTag}
                            </span>
                          )}
                        </div>
                        <div className="text-[#98A0B3]">{b.reason}</div>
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
                        {b.vote === 'for' ? 'A favor' : b.vote === 'abstain' ? 'Abst.' : 'Contra'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Parâmetros Principais */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/8 pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F1EFEA]">
              Regulamento — {division.name}
            </h2>
            <p className="text-xs text-[#98A0B3]">
              {league.acronym} · {currentSchoolsInDiv} agremiações
              {topCouncilSchool && (
                <>
                  {' · '}Decisor:{' '}
                  <span className="font-medium text-[#F2D675]">
                    {getSchoolPresidentName(topCouncilSchool)} ({topCouncilSchool.shortName})
                  </span>
                </>
              )}
            </p>
          </div>
          {officialReg.viradaDeMesaActive && !isBottomTier && (
            <span className="text-xs font-semibold text-amber-400">
              Virada de mesa ativa em {state.year} (em {state.year + 1} rebaixa todas as excedentes para retornar ao limite de {officialReg.targetSchoolCount})
            </span>
          )}
          {officialReg.expansionRelegationCancelled && !isBottomTier && (
            <span className="text-xs font-semibold text-emerald-400">
              Expansão aprovada ({currentSchoolsInDiv} → {officialReg.targetSchoolCount}): rebaixamento cancelado e acesso exato do grupo inferior
            </span>
          )}
          {officialReg.expansionPromotionOverride !== undefined && division.tier > 1 && (
            <span className="text-xs font-semibold text-emerald-400">
              Vagas de acesso ampliadas para {officialReg.promotionCount} (expansão do grupo superior)
            </span>
          )}
          {!officialReg.viradaDeMesaActive &&
            !officialReg.expansionRelegationCancelled &&
            !isBottomTier &&
            (officialReg.compensatoryRelegationAdded ?? 0) > 0 && (
              <span className="text-xs font-semibold text-amber-400">
                {officialReg.compensatoryReason === 'virada_de_mesa'
                  ? 'Readequação pós-virada:'
                  : 'Descenso ajustado:'}{' '}
                caem {officialReg.relegationCount} escolas (
                {officialReg.relegationCutoffRank ?? Math.max(3, currentSchoolsInDiv - officialReg.relegationCount + 1)}º ao{' '}
                {currentSchoolsInDiv}º) para retornar ao limite de {officialReg.targetSchoolCount}
              </span>
            )}
        </div>

        <div className="mt-4 rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/6 px-3.5 py-2.5 text-xs text-[#E5E7EB]">
          <span className="font-semibold text-[#F2D675]">
            Artigo de Participantes ({GROUP_SIZE_MIN_SCHOOLS} a {GROUP_SIZE_MAX_SCHOOLS} escolas) e
            Acesso/Descenso:
          </span>{' '}
          este grupo possui{' '}
          <span className="font-mono font-semibold tabular-nums text-[#F1EFEA]">
            {currentSchoolsInDiv}
          </span>{' '}
          agremiações. As escolas têm{' '}
          <span className="font-semibold text-[#F1EFEA]">liberdade total</span> para propor aumentar
          de{' '}
          <span className="font-mono tabular-nums text-[#F1EFEA]">{GROUP_SIZE_MIN_SCHOOLS}</span>{' '}
          até{' '}
          <span className="font-mono tabular-nums text-[#F1EFEA]">{GROUP_SIZE_MAX_SCHOOLS}</span>{' '}
          escolas ou reduzir de{' '}
          <span className="font-mono tabular-nums text-[#F1EFEA]">{GROUP_SIZE_MAX_SCHOOLS}</span>{' '}
          até{' '}
          <span className="font-mono tabular-nums text-[#F1EFEA]">{GROUP_SIZE_MIN_SCHOOLS}</span>.{' '}
          {regEligibility.canEditAccessRelegation ? (
            <>
              Por contar com{' '}
              <span className="font-semibold text-emerald-300">
                {REGULATION_ACCESS_REL_MIN_SCHOOLS} ou mais participantes
              </span>
              , o grupo está liberado para propor acesso e descenso de{' '}
              <span className="font-semibold text-[#F1EFEA]">2 ou mais escolas</span> conforme a
              caixinha.
            </>
          ) : (
            <>
              Por contar com{' '}
              <span className="font-semibold text-amber-300">12 ou menos participantes</span>, sobe
              e cai <span className="font-semibold text-[#F1EFEA]">sempre apenas 1 escola</span>{' '}
              (2 ou mais vagas só são liberadas a partir de {REGULATION_ACCESS_REL_MIN_SCHOOLS}{' '}
              participantes).
            </>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {regEligibility.canEditGroupSize && (
            <label className="block">
              <span className="flex items-center justify-between text-xs text-[#98A0B3]">
                <span>Participantes do grupo (ajuste livre 8–18)</span>
                <span className="font-mono text-[10px] tabular-nums text-[#F2D675]">
                  Atual: {currentSchoolsInDiv} · Meta: {officialReg.targetSchoolCount}
                </span>
              </span>
              <select
                disabled={!canDraft}
                value={draft.targetSchoolCount}
                onChange={(e) => patchDraft({ targetSchoolCount: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
              >
                {regEligibility.allowedSizeOptions.map((n) => {
                  const diff = n - officialReg.targetSchoolCount;
                  const label =
                    diff > 0
                      ? `${n} escolas (+${diff} · expansão)`
                      : diff < 0
                        ? `${n} escolas (${diff} · redução)`
                        : `${n} escolas (manter atual)`;
                  return (
                    <option key={n} value={n}>
                      {label}
                    </option>
                  );
                })}
              </select>
              <span className="mt-1 block text-[10px] text-[#8A93A8]">
                Liberdade total para propor de {GROUP_SIZE_MIN_SCHOOLS} até{' '}
                {GROUP_SIZE_MAX_SCHOOLS} participantes (aumentar ou reduzir).
              </span>
            </label>
          )}

          <label className="block">
            <span className="flex items-center justify-between text-xs text-[#98A0B3]">
              <span>Zona de acesso (sobem)</span>
              {division.tier > 1 && regEligibility.canEditAccessRelegation && (
                <span className="text-[10px] text-[#D4AF37]">
                  Caixinha {caixinhaBounds.statusLabel}: máx {caixinhaBounds.maxPromotion}
                </span>
              )}
              {division.tier > 1 && !regEligibility.canEditAccessRelegation && (
                <span className="text-[10px] text-amber-300">
                  Travado (&lt; {REGULATION_ACCESS_REL_MIN_SCHOOLS} escolas)
                </span>
              )}
            </span>
            <select
              disabled={!canDraft || division.tier === 1 || !regEligibility.canEditAccessRelegation}
              value={
                division.tier === 1
                  ? 0
                  : !regEligibility.canEditAccessRelegation
                    ? officialReg.promotionCount
                    : Math.min(
                        state.directorMode ? 4 : caixinhaBounds.maxPromotion,
                        Math.max(1, draft.promotionCount)
                      )
              }
              onChange={(e) => patchDraft({ promotionCount: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
            >
              {division.tier === 1 ? (
                <option value={0}>0 (grupo de elite)</option>
              ) : (
                [1, 2, 3, 4].map((n) => {
                  const blockedByFund = !state.directorMode && n > caixinhaBounds.maxPromotion;
                  return (
                    <option key={n} value={n} disabled={blockedByFund}>
                      {n} {n === 1 ? 'escola sobe' : 'escolas sobem'}
                      {blockedByFund ? ' (caixinha insuf.)' : ''}
                    </option>
                  );
                })
              )}
            </select>
            {division.tier > 1 && (
              <span className="mt-1 block text-[10px] text-[#8A93A8]">
                {regEligibility.canEditAccessRelegation
                  ? 'Independente: 2+ vagas permitidas (divisão com 13 ou mais escolas).'
                  : `Regra fixa (≤ 12 escolas): sobe sempre apenas 1 escola. 2+ vagas liberam a partir de ${REGULATION_ACCESS_REL_MIN_SCHOOLS} escolas.`}
              </span>
            )}
          </label>

          <label className="block">
            <span className="flex items-center justify-between text-xs text-[#98A0B3]">
              <span>Zona de descenso padrão (caem)</span>
              {!isBottomTier && regEligibility.canEditAccessRelegation && (
                <span className="text-[10px] text-[#D4AF37]">
                  Caixinha {caixinhaBounds.statusLabel}: máx {caixinhaBounds.maxRelegation}
                </span>
              )}
              {!isBottomTier && !regEligibility.canEditAccessRelegation && (
                <span className="text-[10px] text-amber-300">
                  Travado (&lt; {REGULATION_ACCESS_REL_MIN_SCHOOLS} escolas)
                </span>
              )}
            </span>
            <select
              disabled={
                !canDraft ||
                isBottomTier ||
                Boolean(officialReg.viradaDeMesaActive) ||
                !regEligibility.canEditAccessRelegation
              }
              value={
                isBottomTier
                  ? 0
                  : officialReg.viradaDeMesaActive
                    ? (officialReg.previousRelegationCount ?? 1)
                    : !regEligibility.canEditAccessRelegation
                      ? officialReg.relegationCount
                      : Math.min(
                          state.directorMode ? 4 : caixinhaBounds.maxRelegation,
                          Math.max(1, draft.relegationCount)
                        )
              }
              onChange={(e) => patchDraft({ relegationCount: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
            >
              {isBottomTier ? (
                <option value={0}>0 (última divisão)</option>
              ) : (
                [1, 2, 3, 4].map((n) => {
                  const blockedByFund = !state.directorMode && n > caixinhaBounds.maxRelegation;
                  return (
                    <option key={n} value={n} disabled={blockedByFund}>
                      {n} {n === 1 ? 'escola cai' : 'escolas caem'}
                      {blockedByFund ? ' (caixinha insuf.)' : ''}
                    </option>
                  );
                })
              )}
            </select>
            {!isBottomTier && (
              <span className="mt-1 block text-[10px] text-[#8A93A8]">
                {regEligibility.canEditAccessRelegation
                  ? 'Independente: 2+ rebaixamentos permitidos (divisão com 13 ou mais escolas).'
                  : `Regra fixa (≤ 12 escolas): cai sempre apenas 1 escola. 2+ vagas liberam a partir de ${REGULATION_ACCESS_REL_MIN_SCHOOLS} escolas.`}
              </span>
            )}
          </label>

          <label className="block">
            <span className="text-xs text-[#98A0B3]">Jurados por quesito</span>
            <select
              disabled={!canDraft}
              value={draft.judgeCount}
              onChange={(e) => patchDraft({ judgeCount: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
            >
              <option value={3}>3 jurados</option>
              <option value={4}>4 jurados (padrão oficial)</option>
              <option value={5}>5 jurados</option>
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="text-xs text-[#98A0B3]">Regra de descarte</span>
            <select
              disabled={!canDraft}
              value={draft.discardRule}
              onChange={(e) => patchDraft({ discardRule: e.target.value as DiscardRule })}
              className="mt-1.5 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
            >
              <option value="lowest">
                Descartar apenas a menor nota (Padrão RJ / SP atual)
              </option>
              <option value="highest_and_lowest">
                Descartar a maior e a menor nota (Regulamento antigo)
              </option>
              <option value="none">Sem descarte (todas as notas valem)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs text-[#98A0B3]">Formato de desfile</span>
            <select
              disabled={!canDraft}
              value={draft.paradeNights}
              onChange={(e) => patchDraft({ paradeNights: Number(e.target.value) as 1 | 2 | 3 })}
              className="mt-1.5 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
            >
              <option value={1}>1 noite de desfile</option>
              <option value={2}>2 noites de desfile</option>
              <option value={3}>3 noites de desfile</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs text-[#98A0B3]">Critério da ordem de entrada</span>
            <select
              disabled={!canDraft}
              value={draft.orderMethod}
              onChange={(e) => patchDraft({ orderMethod: e.target.value as ParadeOrderMethod })}
              className="mt-1.5 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
            >
              <option value="draw">Sorteio oficial (acesso abre 1º dia · penúltima abre 2º)</option>
              <option value="previous_rank">
                Classificação anterior (escola que subiu sempre abre em 1º)
              </option>
            </select>
            {draft.orderMethod === 'previous_rank' && (
              <span className="mt-1 block text-[11px] text-[#98A0B3]">
                Exceção regulamentar: a regra por classificação não vale para a escola que subiu, que será sempre a 1ª a desfilar.
              </span>
            )}
          </label>

          {(() => {
            const divFund = state.divisionFunds?.[division.id];
            const limits = getEffectiveParadeLimits(
              division,
              divFund?.balance,
              divFund?.healthyTarget
            );
            const curMinMin = draft.minParadeMinutes ?? limits.minParadeMinutes;
            const curMaxMin = draft.maxParadeMinutes ?? limits.maxParadeMinutes;
            const curMinAleg = draft.minAlegorias ?? limits.minAlegorias;
            const curMaxAleg = draft.maxAlegorias ?? limits.maxAlegorias;
            const maxAllowed = limits.maxAllowedAlegoriasByBudget;
            const alegOptions = [3, 4, 5, 6, 7, 8];

            return (
              <>
                <label className="block">
                  <span className="text-xs text-[#98A0B3]">
                    Tempo de desfile (mín / máx min)
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <select
                      disabled={!canDraft}
                      value={curMinMin}
                      onChange={(e) => {
                        const minVal = Number(e.target.value);
                        patchDraft({
                          minParadeMinutes: minVal,
                          maxParadeMinutes: Math.max(minVal + 5, curMaxMin),
                        });
                      }}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                    >
                      {[25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75].map((m) => (
                        <option key={m} value={m}>
                          Mín {m} min
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-[#667085]">a</span>
                    <select
                      disabled={!canDraft}
                      value={curMaxMin}
                      onChange={(e) => {
                        const maxVal = Number(e.target.value);
                        patchDraft({
                          minParadeMinutes: Math.min(curMinMin, maxVal - 5),
                          maxParadeMinutes: maxVal,
                        });
                      }}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                    >
                      {[30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85].map((m) => (
                        <option key={m} value={m} disabled={m <= curMinMin}>
                          Máx {m} min
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                <label className="block">
                  <span className="flex items-center justify-between text-xs text-[#98A0B3]">
                    <span>Alegorias permitidas (3 a 8)</span>
                    <span className="text-[10px] text-[#D4AF37]">
                      Teto caixa/grupo: {maxAllowed}
                    </span>
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <select
                      disabled={!canDraft}
                      value={curMinAleg}
                      onChange={(e) => {
                        const minVal = Number(e.target.value);
                        patchDraft({
                          minAlegorias: minVal,
                          maxAlegorias: Math.max(minVal, Math.min(maxAllowed, curMaxAleg)),
                        });
                      }}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                    >
                      {alegOptions.map((n) => (
                        <option key={n} value={n} disabled={n > maxAllowed}>
                          Mín {n} carros
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-[#667085]">a</span>
                    <select
                      disabled={!canDraft}
                      value={Math.min(curMaxAleg, maxAllowed)}
                      onChange={(e) => {
                        const maxVal = Number(e.target.value);
                        patchDraft({
                          minAlegorias: Math.min(curMinAleg, maxVal),
                          maxAlegorias: maxVal,
                        });
                      }}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                    >
                      {alegOptions.map((n) => (
                        <option key={n} value={n} disabled={n > maxAllowed || n < curMinAleg}>
                          Máx {n} {n > maxAllowed ? '(caixa insuf.)' : 'carros'}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>
              </>
            );
          })()}
        </div>

        {/* Plenária de Virada de Mesa (somente ao fim da apuração e com escola grande ameaçada) */}
        {!isBottomTier && (() => {
          const mpRisk = evaluateLeagueProsecutorRisk(state, division.id);
          const mpTone =
            mpRisk.alertLevel === 'critico'
              ? 'text-red-400'
              : mpRisk.alertLevel === 'alto'
                ? 'text-amber-400'
                : mpRisk.alertLevel === 'moderado'
                  ? 'text-yellow-300'
                  : 'text-emerald-400';
          return (
          <div className="mt-5 flex flex-col gap-3 rounded-lg border border-[#252B3B] bg-[#0B0E14] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs">
              <ShieldAlert
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  officialReg.viradaDeMesaActive || threatenedBigSchools.length > 0
                    ? 'text-amber-400'
                    : 'text-[#667085]'
                }`}
              />
              <div>
                <div className="font-semibold text-[#F1EFEA]">
                  Virada de Mesa (Proteção a Escolas Grandes)
                </div>
                <p className="mt-0.5 text-[#98A0B3]">
                  {!isDivisionApuracaoDone
                    ? 'Disponível somente ao fim da apuração caso alguma escola grande/tradicional (campeã histórica ou prestígio ≥ 82) termine na zona de rebaixamento.'
                    : officialReg.viradaDeMesaActive
                      ? `Ativa para ${state.year}, salvando ${threatenedBigSchools.map((s) => s.shortName).join(', ')}. Desativa automaticamente no início do Carnaval ${state.year + 1}.`
                      : threatenedBigSchools.length > 0
                        ? `Ameaçada(s) em ${state.year}: ${threatenedBigSchools.map((s) => s.shortName).join(', ')}.`
                        : `Nenhuma escola grande terminou na zona de rebaixamento em ${state.year}.`}
                </p>
                <p className="mt-1.5 text-[11px] text-[#8A93A8]">
                  Risco {mpRisk.prosecutorShort}:{' '}
                  <span className={`font-semibold ${mpTone}`}>
                    {PROSECUTOR_ALERT_LABELS[mpRisk.alertLevel]} ({mpRisk.riskScore}%)
                  </span>{' '}
                  · Multa estimada{' '}
                  <span className="font-mono tabular-nums text-[#E6E3DC]">
                    {mpRisk.expectedFinePctMin}% do caixa
                  </span>
                  {mpRisk.hasActiveTac ? ' · TAC vigente' : ''}
                </p>
              </div>
            </div>

            {isDivisionApuracaoDone &&
              (threatenedBigSchools.length > 0 || officialReg.viradaDeMesaActive) && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {state.directorMode ? (
                    <button
                      type="button"
                      onClick={() =>
                        onHoldViradaPlenary(
                          division.id,
                          officialReg.viradaDeMesaActive ? 'against' : 'for'
                        )
                      }
                      className={`rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        officialReg.viradaDeMesaActive
                          ? 'border border-amber-400/50 bg-[#171B26] text-amber-300 hover:bg-[#1E2433]'
                          : 'bg-amber-400 text-[#090B10] hover:bg-amber-300'
                      }`}
                    >
                      {officialReg.viradaDeMesaActive
                        ? 'Decidir: Revogar Virada'
                        : 'Decidir: Aprovar Virada'}
                    </button>
                  ) : canActInDiv ? (
                    <span className="rounded-md border border-amber-400/35 bg-[#171B26]/80 px-3 py-1.5 text-[11px] text-amber-200">
                      Pedido de virada de mesa disponível na aba <strong className="text-amber-300">Recursos</strong> (exige moral na Holding)
                    </span>
                  ) : (
                    <span className="rounded-md border border-amber-400/30 bg-[#171B26]/70 px-3 py-1.5 text-[11px] text-amber-200/80">
                      Somente {division.shortName} vota
                    </span>
                  )}
                </div>
              )}
          </div>
          );
        })()}

        {/* Atalhos */}
        {canDraft && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/8 pt-4 text-xs">
            <span className="text-[#98A0B3]">Atalhos:</span>
            <button
              type="button"
              onClick={() =>
                patchDraft({
                  tiebreakerOrder: [...draft.readingOrder].reverse(),
                })
              }
              className="rounded-md border border-[#252B3B] bg-[#171B26] px-2.5 py-1 text-[#C6CBD6] hover:border-[#D4AF37] cursor-pointer"
            >
              Sincronizar desempate (inverso da leitura)
            </button>
            <button
              type="button"
              onClick={() => onReshuffleOrder(division.id)}
              className="inline-flex items-center gap-1 rounded-md border border-[#252B3B] bg-[#171B26] px-2.5 py-1 text-[#C6CBD6] hover:border-[#D4AF37] cursor-pointer"
            >
              <Shuffle className="h-3 w-3" />
              Refazer sorteio da ordem de desfile
            </button>
          </div>
        )}
      </div>

      {/* Drag and Drop: Ordem de Leitura e Desempate */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {renderDraggableQuesitoList(
          'Ordem de Leitura na Apuração',
          'Arraste os quesitos para propor a sequência dos envelopes. O 9º é o último e mais tenso.',
          'reading',
          draft.readingOrder
        )}
        {renderDraggableQuesitoList(
          'Critérios Oficiais de Desempate',
          'Em caso de empate no total, a liga aplica esta ordem; persistindo, compara a soma das descartadas.',
          'tiebreaker',
          draft.tiebreakerOrder
        )}
      </div>

      {/* Acesso rápido à nova aba dedicada de Ordem dos Desfiles */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252B3B] bg-[#10131B] px-5 py-3.5 text-xs">
        <span className="text-[#98A0B3]">
          A grade oficial por noite, o sorteio de abril e as trocas de posição agora ficam organizados na aba{' '}
          <strong className="text-[#F1EFEA]">Ordem dos Desfiles</strong>.
        </span>
        {onGoToParadeOrder && (
          <button
            type="button"
            onClick={onGoToParadeOrder}
            className="rounded-md border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-3 py-1.5 font-semibold text-[#F2D675] hover:bg-[#D4AF37]/18 whitespace-nowrap cursor-pointer"
          >
            Abrir Ordem dos Desfiles →
          </button>
        )}
      </div>
    </div>
  );
}

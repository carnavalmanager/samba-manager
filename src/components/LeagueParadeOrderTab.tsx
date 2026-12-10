/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Shuffle } from 'lucide-react';
import { DivisionId, GameState, LeagueId, ParadeOrderMethod } from '../types/carnaval';
import { isPlayerDecisivePresident } from '../engine/council';
import { canPlayerActInDivision } from '../engine/governance';
import { evaluateParadeSlotProfile } from '../engine/paradeOrder';
import { getParadeOrderFixedOpeners } from '../engine/season';
import { ParadeDrawPanel } from './ParadeDrawPanel';
import { SchoolCrest } from './SchoolCrest';

interface LeagueParadeOrderTabProps {
  state: GameState;
  leagueId: LeagueId;
  onReshuffleOrder: (divisionId: DivisionId) => void;
  onProposeParadeSwap?: (divisionId: DivisionId, targetSchoolId: string) => void;
  onRespondParadeSwapOffer?: (divisionId: DivisionId, offerId: string, accept: boolean) => void;
  onFinalizeParadeDraw?: (divisionId: DivisionId) => void;
}

const ORDER_METHOD_LABELS: Record<ParadeOrderMethod, string> = {
  draw: 'Sorteio oficial',
  previous_rank: 'Classificação anterior (quem subiu abre em 1º)',
};

export function LeagueParadeOrderTab({
  state,
  leagueId,
  onReshuffleOrder,
  onProposeParadeSwap,
  onRespondParadeSwapOffer,
  onFinalizeParadeDraw,
}: LeagueParadeOrderTabProps) {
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
    if (!leagueDivisions.some((d) => d.id === divisionId) && leagueDivisions[0]) {
      setDivisionId(leagueDivisions[0].id);
    }
  }, [leagueId, leagueDivisions, divisionId]);

  const division = state.divisions[divisionId] ?? leagueDivisions[0];
  if (!division) return null;

  const officialReg = division.regulation;
  const playerSchoolId = !state.directorMode ? state.playerSchoolId : null;
  const canReshuffle =
    state.phase === 'preparation' &&
    canPlayerActInDivision(state, division.id) &&
    (state.directorMode || isPlayerDecisivePresident(state, leagueId));

  const fixedOpeners = getParadeOrderFixedOpeners(division, state.schools);
  const openerByNightAndSchool = new Map(
    fixedOpeners.openersByNight.map((o) => [`${o.night}:${o.schoolId}`, o.badgeLabel])
  );

  const perNight = Math.max(
    1,
    Math.ceil(division.paradeOrder.length / Math.max(1, officialReg.paradeNights))
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho e seletor de divisão da liga */}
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

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#98A0B3]">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span className="font-mono tabular-nums text-[#F1EFEA]">
              {division.paradeOrder.length}
            </span>{' '}
            escolas ·{' '}
            <span className="font-mono tabular-nums text-[#F1EFEA]">
              {officialReg.paradeNights}
            </span>{' '}
            {officialReg.paradeNights === 1 ? 'noite' : 'noites'} ·{' '}
            {ORDER_METHOD_LABELS[officialReg.orderMethod]}
          </span>
          {canReshuffle && (
            <button
              type="button"
              onClick={() => onReshuffleOrder(division.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#252B3B] bg-[#171B26] px-2.5 py-1.5 text-xs font-medium text-[#C6CBD6] hover:border-[#D4AF37] hover:text-[#F2D675] whitespace-nowrap cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Refazer sorteio
            </button>
          )}
        </div>
      </div>

      {/* Painel do Sorteio de Abril, impacto nas notas e negociação de trocas estratégicas */}
      <ParadeDrawPanel
        state={state}
        divisionId={division.id}
        onProposeParadeSwap={onProposeParadeSwap}
        onRespondParadeSwapOffer={onRespondParadeSwapOffer}
        onFinalizeParadeDraw={onFinalizeParadeDraw}
      />

      {/* Grade Oficial de Desfiles por Noite */}
      <section className="rounded-xl border border-[#252B3B] bg-[#10131B] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#F1EFEA]">
              Grade Oficial de Desfiles · {division.shortName} ({state.year})
            </h3>
            <p className="mt-1 text-xs text-[#8A93A8]">
              {officialReg.orderMethod === 'draw'
                ? 'Regra de aberturas: 1 acesso abre a 1ª noite (penúltima mantida abre a 2ª); 2 acessos colocam a 2ª na 1ª noite e a Campeã na 2ª; 3 acessos escalam 3ª → 2ª → Campeã.'
                : 'A posição na noite influencia diretamente as notas de Harmonia, Evolução, Alegorias, Samba-Enredo e Bateria.'}
            </p>
          </div>
          <span className="text-[11px] text-[#7B849B]">
            Impacto tático por posição calculado ao vivo
          </span>
        </div>

        <div
          className={`mt-4 grid grid-cols-1 gap-4 ${
            officialReg.paradeNights === 1
              ? 'md:grid-cols-1'
              : officialReg.paradeNights === 2
                ? 'md:grid-cols-2'
                : 'md:grid-cols-3'
          }`}
        >
          {Array.from({ length: officialReg.paradeNights }).map((_, nightIdx) => {
            const slice = division.paradeOrder.slice(
              nightIdx * perNight,
              (nightIdx + 1) * perNight
            );
            return (
              <div
                key={nightIdx}
                className="rounded-lg border border-[#222838] bg-[#0B0E14] overflow-hidden"
              >
                <div className="flex items-center justify-between border-b border-[#1B2030] bg-[#121621] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[#F2D675]">
                    {nightIdx + 1}ª Noite
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#7B849B]">
                    {slice.length} {slice.length === 1 ? 'escola' : 'escolas'}
                  </span>
                </div>

                <ol className="divide-y divide-[#171B26]">
                  {slice.map((sId, idx) => {
                    const s = state.schools[sId];
                    if (!s) return null;
                    const isPlayer = sId === playerSchoolId;
                    const openerNote =
                      idx === 0
                        ? openerByNightAndSchool.get(`${nightIdx + 1}:${sId}`) ?? null
                        : null;
                    const globalSlotIdx = nightIdx * perNight + idx;
                    const profile = evaluateParadeSlotProfile(
                      globalSlotIdx,
                      division.paradeOrder.length,
                      officialReg.paradeNights,
                      s,
                      state.professionals
                    );
                    const verdictColor =
                      profile.verdict === 'vantagem'
                        ? 'text-emerald-400'
                        : profile.verdict === 'desvantagem'
                          ? 'text-amber-400'
                          : 'text-[#8A93A8]';

                    return (
                      <li
                        key={sId}
                        title={profile.explanation}
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs ${
                          isPlayer ? 'bg-[#D4AF37]/[0.08]' : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="w-5 shrink-0 font-mono tabular-nums text-[#7B849B]">
                            {idx + 1}ª
                          </span>
                          <SchoolCrest school={s} size={20} />
                          <div className="min-w-0">
                            <div
                              className={`truncate font-medium ${
                                isPlayer ? 'text-[#F2D675]' : 'text-[#E6E3DC]'
                              }`}
                            >
                              {s.shortName}
                              {isPlayer ? ' (Você)' : ''}
                            </div>
                            {openerNote && (
                              <div className="text-[10px] text-[#D4AF37]/85 truncate">
                                {openerNote}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className={`text-[10px] font-medium ${verdictColor}`}>
                            {profile.shortLabel}
                          </div>
                          <div className="font-mono text-[10px] tabular-nums text-[#6F788E]">
                            {profile.fitScore >= 0 ? `+${profile.fitScore}` : profile.fitScore}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

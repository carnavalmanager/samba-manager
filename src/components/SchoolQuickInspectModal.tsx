/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { History, X } from 'lucide-react';
import { GameState, School } from '../types/carnaval';
import { formatCurrency } from '../engine/scoring';
import { SchoolAlmanacView } from './SchoolAlmanacView';
import { SchoolCrest } from './SchoolCrest';

function normalizeLookupText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchSchoolInText(
  normalizedText: string,
  candidates: Array<{ schoolId: string; norm: string }>
): string | null {
  if (!normalizedText || normalizedText.length < 3) return null;

  // 1. Correspondência exata imediata
  for (const c of candidates) {
    if (normalizedText === c.norm) return c.schoolId;
  }

  // 2. Correspondência por fronteira de palavra (mais longas primeiro)
  for (const c of candidates) {
    if (c.norm.length < 4) continue;
    const re = new RegExp(`(^| )${escapeRegExp(c.norm)}( |$)`);
    if (re.test(normalizedText)) {
      return c.schoolId;
    }
  }
  return null;
}

/**
 * Identifica qual escola foi clicada duas vezes em qualquer tela do jogo.
 * Funciona tanto por atributo explícito (`data-school-id`) quanto pelo nome/nome curto
 * da agremiação exibido em tabelas, cards, notícias, mercado, apuração ou plenárias.
 */
export function resolveSchoolIdFromDoubleClick(
  target: HTMLElement | null,
  schools: Record<string, School>
): string | null {
  if (!target) return null;

  // Nunca intercepta duplo clique dentro de campos editáveis ou dentro do próprio modal de inspeção
  if (
    target.closest(
      'input, textarea, select, [contenteditable="true"], [data-school-quick-modal="true"]'
    )
  ) {
    return null;
  }

  // 1. Match direto por data-school-id em qualquer ancestral próximo
  const explicitEl = target.closest('[data-school-id]') as HTMLElement | null;
  const explicitId = explicitEl?.getAttribute('data-school-id');
  if (explicitId && schools[explicitId]) {
    return explicitId;
  }

  // 2. Monta índice ordenado do nome mais específico/longo para o mais curto
  const candidates: Array<{ schoolId: string; norm: string }> = [];
  for (const school of Object.values(schools)) {
    const normFull = normalizeLookupText(school.name);
    const normShort = normalizeLookupText(school.shortName);
    if (normFull) candidates.push({ schoolId: school.id, norm: normFull });
    if (normShort && normShort !== normFull) {
      candidates.push({ schoolId: school.id, norm: normShort });
    }
  }
  candidates.sort((a, b) => b.norm.length - a.norm.length);

  // 3. Tenta primeiro no elemento clicado e em até 2 ancestrais curtos (ex.: span dentro de td/button/h3)
  let el: HTMLElement | null = target;
  for (let depth = 0; depth < 3 && el; depth++) {
    const raw = (el.textContent ?? '').trim();
    if (raw.length >= 3 && raw.length <= 160) {
      const matched = matchSchoolInText(normalizeLookupText(raw), candidates);
      if (matched) return matched;
    }
    el = el.parentElement;
  }

  // 4. Fallback na palavra/trecho selecionado pelo duplo clique
  const selectionText =
    typeof window !== 'undefined' ? window.getSelection()?.toString().trim() ?? '' : '';
  if (selectionText.length >= 4 && selectionText.length <= 80) {
    const matched = matchSchoolInText(normalizeLookupText(selectionText), candidates);
    if (matched) return matched;
  }

  return null;
}

interface SchoolQuickInspectModalProps {
  state: GameState;
  school: School;
  onClose: () => void;
  onInspectCarnavalesco?: (proId: string) => void;
}

export function SchoolQuickInspectModal({
  state,
  school,
  onClose,
  onInspectCarnavalesco,
}: SchoolQuickInspectModalProps) {
  const division = state.divisions[school.divisionId];
  const league = division ? state.leagues[division.leagueId] : null;
  const isPlayerActiveCarnHere =
    state.playerRole === 'carnavalesco' &&
    state.playerSchoolId === school.id &&
    Boolean(state.carnavalescoCareer) &&
    !state.carnavalescoCareer?.isDismissed &&
    !state.carnavalescoCareer?.isFreeAgent;
  const playerProId = state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco';
  const currentCarn =
    (isPlayerActiveCarnHere ? state.professionals[playerProId] : undefined) ??
    Object.values(state.professionals).find(
      (p) => p.schoolId === school.id && p.role === 'carnavalesco'
    );
  const prep = school.preparation;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      data-school-quick-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#252B3B] bg-[#0B0E14] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#252B3B] bg-[#11141C] px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <SchoolCrest school={school} size={32} />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-[#F1EFEA]">
                {school.name}
              </h2>
              <p className="truncate text-xs text-[#98A0B3]">
                {division?.shortName ?? school.divisionId}
                {league ? ` · ${league.acronym}` : ''} · Ficha completa (duplo clique)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar informações da escola"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#252B3B] bg-[#0B0E14] text-[#98A0B3] transition-colors hover:border-[#D4AF37] hover:text-[#F1EFEA] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] px-4 py-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-xs font-semibold text-[#F1EFEA]">
                Barracão e Preparação · Carnaval {state.year}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#98A0B3]">
                <span>
                  Carnavalesco(a):{' '}
                  <span className="font-medium text-[#F2D675]">
                    {currentCarn ? `${currentCarn.name} (OVR ${currentCarn.overall})` : 'Sem carnavalesco titular'}
                  </span>
                </span>
                {currentCarn && onInspectCarnavalesco && (
                  <button
                    type="button"
                    onClick={() => onInspectCarnavalesco(currentCarn.id)}
                    className="inline-flex items-center gap-1 rounded border border-[#252B3B] bg-[#0B0E14] px-2 py-0.5 text-[10px] font-medium text-[#D4AF37] transition-colors hover:border-[#D4AF37] hover:text-[#F2D675] cursor-pointer"
                  >
                    <History className="h-3 w-3" />
                    Ver histórico
                  </button>
                )}
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
              <div>
                <div className="text-[11px] text-[#7B849B]">Alegorias</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#F1EFEA]">
                  {prep.alegoriasProgress}%
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#222836]">
                  <div
                    className="h-full bg-[#D4AF37]"
                    style={{ width: `${Math.min(100, Math.max(0, prep.alegoriasProgress))}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7B849B]">Fantasias</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#F1EFEA]">
                  {prep.fantasiasProgress}%
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#222836]">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.min(100, Math.max(0, prep.fantasiasProgress))}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7B849B]">Ensaios</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#F1EFEA]">
                  {prep.ensaiosCount}/12
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7B849B]">Investido</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#C6CBD6]">
                  {formatCurrency(prep.investimentoBarracao ?? 0)}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[11px] text-[#7B849B]">Enredo / Samba</div>
                <div className="mt-0.5 truncate text-[11px] font-medium text-[#F1EFEA]" title={prep.enredo?.title ?? 'A definir'}>
                  {prep.enredo?.title ?? 'A definir'}
                </div>
                <div className="truncate text-[10px] text-[#7B849B]">
                  {prep.samba ? `Samba definido` : 'Disputa em andamento'}
                </div>
              </div>
            </div>
          </div>

          <SchoolAlmanacView state={state} school={school} onBack={onClose} />
        </div>
      </div>
    </div>
  );
}

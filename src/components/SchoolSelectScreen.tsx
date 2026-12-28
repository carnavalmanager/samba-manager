/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Crown,
  FolderOpen,
  Palette,
  Pencil,
  PlusCircle,
  Search,
  Sliders,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { CityId, DivisionId, GameState, SaveSlotMeta } from '../types/carnaval';
import { getDivisionOrderForCity } from '../data/leagues';
import { getPlayerSchoolElectionCooldown } from '../engine/governance';
import { formatCurrency } from '../engine/scoring';
import { FoundSchoolInput, FoundSchoolModal } from './FoundSchoolModal';
import { PreGameEditorModal } from './PreGameEditorModal';
import { SchoolCrest } from './SchoolCrest';

const SAPUCAI_IMG = './assets/aistudio/47233931942_a5749f9361_o-1_75751a1e.png';
const ANHEMBI_IMG = './assets/aistudio/Untitled_04e6b85e.webp';

const MENU_BACKGROUNDS = [
  {
    id: 'RJ' as const,
    src: SAPUCAI_IMG,
    alt: 'Desfile na Marquês de Sapucaí à noite — Rio de Janeiro',
    label: 'Marquês de Sapucaí · RJ',
  },
  {
    id: 'SP' as const,
    src: ANHEMBI_IMG,
    alt: 'Desfile no Sambódromo do Anhembi à noite — São Paulo',
    label: 'Sambódromo do Anhembi · SP',
  },
];

interface SchoolSelectScreenProps {
  state: GameState;
  hasExistingSave: boolean;
  saveSlots?: SaveSlotMeta[];
  onSelectSchool: (
    schoolId: string,
    role: 'president' | 'carnavalesco',
    playerName?: string
  ) => void;
  onFoundSchool: (input: FoundSchoolInput) => void;
  onContinueSave?: () => void;
  onLoadSaveSlot?: (slotId: string) => void;
  onImportSaveFile?: (file: File) => void;
  onRenameSaveSlot?: (slotId: string, newName: string) => void;
  onDeleteSaveSlot?: (slotId: string) => void;
  onApplyEditedState?: (nextState: GameState) => void;
  onResetDefaultDatabase?: () => void;
}

export function SchoolSelectScreen({
  state,
  hasExistingSave,
  saveSlots = [],
  onSelectSchool,
  onFoundSchool,
  onContinueSave,
  onLoadSaveSlot,
  onImportSaveFile,
  onRenameSaveSlot,
  onDeleteSaveSlot,
  onApplyEditedState,
  onResetDefaultDatabase,
}: SchoolSelectScreenProps) {
  const [city, setCity] = useState<CityId>(state.selectedCity);
  const [divisionId, setDivisionId] = useState<DivisionId>(
    state.selectedCity === 'RJ' ? 'RJ_ESPECIAL' : 'SP_ESPECIAL'
  );
  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<'president' | 'carnavalesco'>(
    state.playerRole === 'carnavalesco' ? 'carnavalesco' : 'president'
  );
  const [presidentName, setPresidentName] = useState('');
  const [carnavalescoName, setCarnavalescoName] = useState(
    state.carnavalescoCareer?.name ?? ''
  );
  const [showFoundModal, setShowFoundModal] = useState(false);
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editingSlotName, setEditingSlotName] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [bgIndex, setBgIndex] = useState<number>(state.selectedCity === 'SP' ? 1 : 0);
  const divOrder = getDivisionOrderForCity(city);

  // Alterna suavemente entre as fotos da Sapucaí e do Anhembi no fundo do menu principal
  useEffect(() => {
    const timer = window.setInterval(() => {
      setBgIndex((prev) => (prev + 1) % MENU_BACKGROUNDS.length);
    }, 9500);
    return () => window.clearInterval(timer);
  }, [city]);

  const handleCityChange = (nextCity: CityId) => {
    setCity(nextCity);
    setDivisionId(nextCity === 'RJ' ? 'RJ_ESPECIAL' : 'SP_ESPECIAL');
    setBgIndex(nextCity === 'SP' ? 1 : 0);
    setQuery('');
  };

  const schoolsInView = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Object.values(state.schools).filter((s) => {
      if (q) {
        return (
          s.city === city &&
          (s.name.toLowerCase().includes(q) ||
            s.neighborhood.toLowerCase().includes(q) ||
            s.nickname.toLowerCase().includes(q))
        );
      }
      return s.divisionId === divisionId;
    });
    return list.sort((a, b) => b.prestige - a.prestige);
  }, [state.schools, city, divisionId, query]);

  const activeDivision = state.divisions[divisionId];
  const activeLeague = state.leagues[activeDivision.leagueId];
  const totalSchoolsCount = Object.keys(state.schools).length;

  return (
    <div className="relative min-h-screen bg-[#090B10] text-[#F1EFEA]">
      {/* Fundo cinematográfico em tela cheia alternando Sapucaí (RJ) e Anhembi (SP) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {MENU_BACKGROUNDS.map((bg, idx) => (
          <img
            key={bg.id}
            src={bg.src}
            alt={bg.alt}
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ease-in-out ${
              bgIndex === idx ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-b from-[#090B10]/55 via-[#090B10]/74 to-[#090B10]/90" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_15%,rgba(9,11,16,0.55)_100%)]" />
      </div>

      <div className="relative z-10">
      {/* Barra Superior limpa de 3 zonas */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090B10]/75 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6">
          <span className="font-display text-base font-semibold tracking-tight text-[#F7F5F0] whitespace-nowrap shrink-0 sm:text-lg">
            Apoteose Manager
          </span>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#98A0B3]">
            <button
              type="button"
              onClick={() => setShowFoundModal(true)}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[#F7F5F0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5 text-[#D4AF37]" />
              Fundar Escola
            </button>
            {onApplyEditedState && (
              <button
                type="button"
                onClick={() => setShowEditorModal(true)}
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#F7F5F0] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sliders className="h-3.5 w-3.5 text-[#D4AF37]" />
                Editor do Jogo
              </button>
            )}
            {onImportSaveFile && (
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#F7F5F0] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-[#D4AF37]" />
                Carregar (.json)
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {hasExistingSave && onContinueSave ? (
              <button
                type="button"
                onClick={onContinueSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Continuar {state.year}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="font-mono text-xs tabular-nums text-[#98A0B3] whitespace-nowrap">
                Temporada {state.year}
              </span>
            )}
          </div>
        </div>
        {onImportSaveFile && (
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportSaveFile(f);
              e.currentTarget.value = '';
            }}
          />
        )}
      </header>

      {/* Hero Editorial Compacto sobre o fundo do Sambódromo */}
      <section className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-[#090B10]/15 via-[#090B10]/30 to-[#090B10]/65">
        <div className="relative mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10 lg:py-12">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="text-[11px] font-medium text-[#D4AF37] drop-shadow sm:text-xs">
                LIESA · LIGA-RJ · SUPERLIGA · LIGA-SP · UESP
              </div>
              <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight text-[#F7F5F0] drop-shadow-sm sm:text-3xl lg:text-4xl">
                Escolha sua agremiação e comande o desfile
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#C6CBD6]">
                Atue como <strong className="text-[#F7F5F0]">Presidente</strong> ou{' '}
                <strong className="text-[#F7F5F0]">Carnavalesco(a)</strong> em uma das{' '}
                {totalSchoolsCount} escolas oficiais do Rio de Janeiro e de São Paulo — da quadra
                e do barracão às plenárias das ligas e à apuração ao vivo.
              </p>
            </div>

            {/* Ações rápidas no mobile (no desktop ficam na barra superior) */}
            <div className="flex flex-wrap items-center gap-2 md:hidden">
              <button
                type="button"
                onClick={() => setShowFoundModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#222836] bg-[#10131B]/90 px-3 py-2 text-xs font-medium text-[#F1EFEA] whitespace-nowrap cursor-pointer"
              >
                <PlusCircle className="h-3.5 w-3.5 text-[#D4AF37]" />
                Fundar Escola
              </button>
              {onApplyEditedState && (
                <button
                  type="button"
                  onClick={() => setShowEditorModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#222836] bg-[#10131B]/90 px-3 py-2 text-xs font-medium text-[#F1EFEA] whitespace-nowrap cursor-pointer"
                >
                  <Sliders className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Editor
                </button>
              )}
              {onImportSaveFile && (
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#222836] bg-[#10131B]/90 px-3 py-2 text-xs font-medium text-[#F1EFEA] whitespace-nowrap cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Carregar (.json)
                </button>
              )}
            </div>
          </div>

          {/* Barra de métricas limpa */}
          <div className="mt-7 grid grid-cols-2 gap-6 border-t border-white/[0.08] pt-5 sm:grid-cols-4">
            <div>
              <div className="text-xs text-[#98A0B3]">Temporada</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F7F5F0]">
                {state.year}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#98A0B3]">Agremiações oficiais</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F7F5F0]">
                {totalSchoolsCount}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#98A0B3]">Divisões</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F7F5F0]">
                {(() => {
                  const divs = Object.values(state.divisions);
                  const rjCount = divs.filter((d) => d.city === 'RJ').length;
                  const spCount = divs.filter((d) => d.city === 'SP').length;
                  return `${divs.length} (${rjCount} RJ · ${spCount} SP)`;
                })()}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#98A0B3]">Profissionais ativos</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F7F5F0]">
                {Object.keys(state.professionals).length}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Conteúdo Principal */}
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 pb-safe sm:space-y-6 sm:px-6 sm:py-7">
        {/* Partidas Salvas */}
        {saveSlots.length > 0 && onLoadSaveSlot && (
          <section className="rounded-xl border border-white/10 bg-[#10131B]/82 backdrop-blur-md p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F2D675]">
                <FolderOpen className="h-4 w-4" />
                Partidas Salvas ({saveSlots.length})
              </div>
              <span className="text-[11px] text-[#7B849B]">
                Carregue, renomeie ou exclua seus arquivos salvos
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {saveSlots.map((slot) => {
                const isEditing = editingSlotId === slot.id;
                return (
                  <div
                    key={slot.id}
                    className="flex flex-col justify-between gap-2 rounded-lg bg-[#0B0E14] p-3 text-xs"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingSlotName}
                          onChange={(e) => setEditingSlotName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && editingSlotName.trim()) {
                              onRenameSaveSlot?.(slot.id, editingSlotName.trim());
                              setEditingSlotId(null);
                            }
                          }}
                          className="min-w-0 flex-1 rounded border border-[#D4AF37] bg-[#151A26] px-2 py-1 text-xs text-white focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (editingSlotName.trim()) {
                              onRenameSaveSlot?.(slot.id, editingSlotName.trim());
                            }
                            setEditingSlotId(null);
                          }}
                          className="rounded bg-[#D4AF37] px-2.5 py-1 text-[11px] font-semibold text-[#090B10] cursor-pointer"
                        >
                          OK
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#F7F5F0]">{slot.name}</div>
                          <div className="mt-0.5 truncate text-[11px] text-[#98A0B3]">
                            {slot.schoolName} · {slot.roleLabel} · {slot.monthLabel}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {onRenameSaveSlot && (
                            <button
                              type="button"
                              title="Renomear save"
                              onClick={() => {
                                setEditingSlotId(slot.id);
                                setEditingSlotName(slot.name);
                              }}
                              className="rounded p-1 text-[#98A0B3] hover:bg-white/[0.08] hover:text-[#F2D675] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {onDeleteSaveSlot && (
                            <button
                              type="button"
                              title="Excluir save"
                              onClick={() => onDeleteSaveSlot(slot.id)}
                              className="rounded p-1 text-[#98A0B3] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
                      <span className="font-mono text-[10px] tabular-nums text-[#6B7489]">
                        {new Date(slot.savedAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => onLoadSaveSlot(slot.id)}
                        className="text-[11px] font-semibold text-[#F2D675] hover:underline cursor-pointer"
                      >
                        Carregar →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {state.presidency?.canChangeSchool && state.presidency.lastEvent && (
          <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/[0.08] px-5 py-3.5 text-xs text-[#F7F5F0]">
            <span className="font-semibold text-[#F2D675]">
              Troca de agremiação liberada ({state.year}):
            </span>{' '}
            <span className="text-[#D8DDE8]">{state.presidency.lastEvent.summary}</span>
          </div>
        )}

        {/* Painel Unificado de Configuração e Filtros */}
        <section className="rounded-xl border border-white/10 bg-[#10131B]/82 backdrop-blur-md">
          {/* Linha 1: Cargo + Nome */}
          <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center min-w-0">
              <div className="flex w-full rounded-lg bg-[#0B0E14] p-1 sm:inline-flex sm:w-auto sm:self-start shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedRole('president')}
                  className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:flex-none sm:px-3.5 cursor-pointer ${
                    selectedRole === 'president'
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  <Crown className="h-3.5 w-3.5" />
                  Presidente
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole('carnavalesco')}
                  className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:flex-none sm:px-3.5 cursor-pointer ${
                    selectedRole === 'carnavalesco'
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" />
                  Carnavalesco(a)
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#98A0B3]">
                {selectedRole === 'president'
                  ? 'Gerencia finanças, contrata segmentos e vota na liga (mandato de 3 anos).'
                  : 'Comanda enredo, samba, barracão e ensaios enquanto o presidente gere finanças e liga.'}
              </p>
            </div>

            <div className="w-full sm:w-72 shrink-0">
              {selectedRole === 'president' ? (
                <input
                  type="text"
                  value={presidentName}
                  onChange={(e) => setPresidentName(e.target.value)}
                  placeholder="Seu nome de presidente (opcional)"
                  maxLength={40}
                  aria-label="Seu nome de presidente"
                  className="w-full rounded-lg border border-[#222836] bg-[#0B0E14] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#6B7489] focus:border-[#D4AF37] focus:outline-none"
                />
              ) : (
                <input
                  type="text"
                  value={carnavalescoName}
                  onChange={(e) => setCarnavalescoName(e.target.value)}
                  placeholder="Seu nome de carnavalesco(a)"
                  maxLength={40}
                  aria-label="Seu nome de carnavalesco"
                  className="w-full rounded-lg border border-[#222836] bg-[#0B0E14] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#6B7489] focus:border-[#D4AF37] focus:outline-none"
                />
              )}
            </div>
          </div>

          {/* Linha 2: Cidade + Busca + Divisões */}
          <div className="border-t border-white/[0.06] p-4 space-y-3.5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex w-full rounded-lg bg-[#0B0E14] p-1 sm:inline-flex sm:w-auto sm:self-start">
                <button
                  type="button"
                  onClick={() => handleCityChange('RJ')}
                  className={`min-h-[38px] flex-1 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:flex-none cursor-pointer ${
                    city === 'RJ'
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  Rio de Janeiro
                </button>
                <button
                  type="button"
                  onClick={() => handleCityChange('SP')}
                  className={`min-h-[38px] flex-1 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:flex-none cursor-pointer ${
                    city === 'SP'
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  São Paulo
                </button>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7489]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Buscar escola ou bairro (${city})...`}
                  className="w-full rounded-lg border border-[#222836] bg-[#0B0E14] py-2 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#6B7489] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {divOrder.map((dId) => {
                const div = state.divisions[dId];
                const count = Object.values(state.schools).filter((s) => s.divisionId === dId).length;
                const active = divisionId === dId && !query.trim();
                return (
                  <button
                    key={dId}
                    type="button"
                    onClick={() => {
                      setDivisionId(dId);
                      setQuery('');
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#D4AF37]/16 text-[#F2D675]'
                        : 'text-[#98A0B3] hover:bg-white/[0.04] hover:text-[#F1EFEA]'
                    }`}
                  >
                    {div.shortName} <span className="font-mono text-[11px] opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Cabeçalho da Divisão Ativa */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#98A0B3]">
          <div>
            <span className="text-sm font-semibold text-[#F7F5F0]">{activeDivision.name}</span>
            <span className="mx-2 text-[#3B4358]" aria-hidden="true">·</span>
            <span>{activeLeague.acronym} — {activeLeague.name}</span>
            <span className="mx-2 text-[#3B4358]" aria-hidden="true">·</span>
            <span>{activeLeague.venue}</span>
          </div>
          <div className="font-mono tabular-nums text-[#C6CBD6]">
            Orçamento base: {formatCurrency(activeDivision.baseBudget)}
          </div>
        </div>

        {/* Grade de Agremiações */}
        {schoolsInView.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#10131B]/82 backdrop-blur-md p-12 text-center text-sm text-[#98A0B3]">
            Nenhuma agremiação encontrada para &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {schoolsInView.map((school) => {
              const div = state.divisions[school.divisionId];
              const cd =
                selectedRole === 'president'
                  ? getPlayerSchoolElectionCooldown(state, school.id)
                  : null;
              return (
                <button
                  key={school.id}
                  type="button"
                  onClick={() =>
                    onSelectSchool(
                      school.id,
                      selectedRole,
                      selectedRole === 'carnavalesco' ? carnavalescoName : presidentName
                    )
                  }
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border text-left backdrop-blur-md transition-colors cursor-pointer ${
                    cd?.blocked
                      ? 'border-red-500/35 bg-[#10131B]/72 opacity-75 hover:border-red-500/60'
                      : 'border-white/10 bg-[#10131B]/80 hover:border-[#D4AF37]/65 hover:bg-[#141824]/88'
                  }`}
                >
                  {/* Faixa fina oficial no topo */}
                  <div className="flex h-[3px] w-full">
                    <div className="flex-1" style={{ backgroundColor: school.colors.primary }} />
                    <div className="flex-1" style={{ backgroundColor: school.colors.secondary }} />
                    <div className="flex-1" style={{ backgroundColor: school.colors.tertiary }} />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div className="flex items-start gap-3.5">
                      <SchoolCrest school={school} size={44} />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-semibold text-[#F7F5F0] transition-colors group-hover:text-[#F2D675]">
                          {school.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-[#98A0B3]">
                          {school.neighborhood} · Fund. {school.foundedYear}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] italic text-[#737C91]">
                          {school.nickname}
                        </p>
                        {cd?.blocked && cd.record && (
                          <p className="mt-1.5 text-[11px] font-medium text-red-400">
                            Inelegível até {cd.record.eligibleYear} (quarentena de 5 anos)
                          </p>
                        )}
                        {cd?.requiresComebackElection && (
                          <p className="mt-1.5 text-[11px] font-medium text-amber-300">
                            Retorno exige vencer eleição na quadra
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums text-[#C6CBD6]">
                        <span>Prestígio {school.prestige}</span>
                        <span className="text-[#3B4358]" aria-hidden="true">·</span>
                        <span>Com. {school.community}</span>
                        {school.historicalTitles > 0 && (
                          <>
                            <span className="text-[#3B4358]" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#D4AF37]">
                              <Trophy className="h-3 w-3" />
                              {school.historicalTitles}
                            </span>
                          </>
                        )}
                      </div>
                      <span className="font-medium text-[#D4AF37] opacity-85 transition-opacity group-hover:opacity-100 whitespace-nowrap">
                        {query.trim()
                          ? div.shortName
                          : selectedRole === 'carnavalesco'
                            ? 'Assinar →'
                            : 'Assumir →'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {showFoundModal && (
        <FoundSchoolModal
          state={state}
          initialCity={city}
          initialRole={selectedRole}
          initialPlayerName={
            selectedRole === 'carnavalesco' ? carnavalescoName : presidentName
          }
          onClose={() => setShowFoundModal(false)}
          onCreate={(input) => {
            setShowFoundModal(false);
            onFoundSchool(input);
          }}
        />
      )}
      {showEditorModal && onApplyEditedState && (
        <PreGameEditorModal
          state={state}
          onApplyState={onApplyEditedState}
          onResetDefault={() => onResetDefaultDatabase?.()}
          onClose={() => setShowEditorModal(false)}
        />
      )}
      </div>
    </div>
  );
}

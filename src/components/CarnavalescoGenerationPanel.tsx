import { useMemo, useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  MapPin,
  Palette,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  CarnavalescoFormationStage,
  CityId,
  ENREDO_CATEGORY_LABELS,
  GameState,
} from '../types/carnaval';
import {
  FORMATION_STAGE_LABELS,
  ensureCarnavalescoGenerationState,
} from '../engine/carnavalescoDossier';
import { formatCurrency } from '../engine/scoring';

interface CarnavalescoGenerationPanelProps {
  state: GameState;
  schoolId: string;
  isLocked: boolean;
  onSponsorProspect: (prospectId: string) => void;
  onHireProspect: (prospectId: string) => void;
  onInspectCarnavalesco?: (proId: string) => void;
}

export function CarnavalescoGenerationPanel({
  state,
  schoolId,
  isLocked,
  onSponsorProspect,
  onHireProspect,
  onInspectCarnavalesco,
}: CarnavalescoGenerationPanelProps) {
  const [cityFilter, setCityFilter] = useState<'ALL' | CityId>('ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | CarnavalescoFormationStage>('ALL');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'prospects' | 'graduated'>('prospects');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleProspectNotes = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const ensured = useMemo(() => ensureCarnavalescoGenerationState(state), [state]);
  const gen = ensured.carnavalescoGeneration!;
  const school = ensured.schools[schoolId];
  const tier = school ? ensured.divisions[school.divisionId]?.tier ?? 3 : 3;
  const sponsorCost = tier === 1 ? 65_000 : tier === 2 ? 35_000 : 18_000;

  const filteredProspects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...gen.prospects]
      .filter((p) => {
        if (cityFilter !== 'ALL' && p.city !== cityFilter) return false;
        if (stageFilter !== 'ALL' && p.stage !== stageFilter) return false;
        if (q) {
          return (
            p.name.toLowerCase().includes(q) ||
            p.originPlace.toLowerCase().includes(q) ||
            p.artisticStyle.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.readiness + b.overall - (a.readiness + a.overall));
  }, [gen.prospects, cityFilter, stageFilter, query]);

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Dossiê */}
      <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#D4AF37]">
              <BookOpen className="h-4 w-4" />
              <span>Dossiê Nacional de Formação Artística · RJ &amp; SP</span>
            </div>
            <h2 className="font-display mt-1 text-xl font-semibold text-[#F7F5F0]">
              Formação das Novas Gerações de Carnavalescos
            </h2>
            <p className="mt-1 text-xs text-[#98A0B3]">
              Acompanhe jovens talentos oriundos da EBA-UFRJ, Parintins, Fábrica do Samba, Intendente Magalhães e UESP. Convide assistentes para o seu barracão ou lance revelações diretamente como titulares.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('prospects')}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'prospects'
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F2D675]'
                  : 'border-[#252B3B] bg-[#0B0E14] text-[#98A0B3]'
              }`}
            >
              Em Formação ({gen.prospects.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('graduated')}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'graduated'
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F2D675]'
                  : 'border-[#252B3B] bg-[#0B0E14] text-[#98A0B3]'
              }`}
            >
              Já Lançados ({gen.graduated.length})
            </button>
          </div>
        </div>
        <div className="rounded-lg bg-[#0B0E14] px-3.5 py-2 text-xs text-[#B8C0D2]">
          {gen.cohortSummary}
        </div>
      </section>

      {tab === 'prospects' ? (
        <div className="space-y-4">
          {/* Filtros */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'RJ', 'SP'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCityFilter(c)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    cityFilter === c
                      ? 'bg-[#D4AF37] text-[#0B0E14]'
                      : 'bg-[#10131B] text-[#98A0B3] hover:text-[#F1EFEA]'
                  }`}
                >
                  {c === 'ALL' ? 'Todos (RJ + SP)' : c}
                </button>
              ))}
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'ALL' | CarnavalescoFormationStage)}
                className="rounded-md border border-[#252B3B] bg-[#10131B] px-2.5 py-1.5 text-xs text-[#E6E3DC] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="ALL">Todos os estágios</option>
                {(Object.keys(FORMATION_STAGE_LABELS) as CarnavalescoFormationStage[]).map((st) => (
                  <option key={st} value={st}>
                    {FORMATION_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7B849B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar nome, origem ou estilo..."
                className="w-full rounded-lg border border-[#252B3B] bg-[#10131B] py-1.5 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#6B7489] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          {/* Cards dos Jovens Carnavalescos */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredProspects.map((p) => {
              const isMentoredByMe = p.mentorSchoolId === schoolId;
              const canHireNow = p.readiness >= 55;
              return (
                <article
                  key={p.id}
                  className="flex flex-col justify-between rounded-xl border border-[#222836] bg-[#10131B] p-4 sm:p-5 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F2D675]">
                            {FORMATION_STAGE_LABELS[p.stage]}
                          </span>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#C6CBD6]">
                            {p.city} · Safra {p.cohortYear}
                          </span>
                          {p.mentorSchoolName && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              Assistente: {p.mentorSchoolName}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-semibold text-[#F7F5F0]">
                          {p.name}{' '}
                          <span className="text-xs font-normal text-[#98A0B3]">({p.age} anos)</span>
                        </h3>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <div className="text-lg font-bold text-[#F2D675]">{p.overall}</div>
                        <div className="text-[10px] text-emerald-400">Pot {p.potential}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px]">
                      <div className="rounded-lg bg-[#0B0E14] p-2.5">
                        <div className="flex items-center gap-1 font-semibold text-[#D4AF37]">
                          <MapPin className="h-3 w-3" />
                          Onde Surgiu
                        </div>
                        <div className="mt-1 text-[#E6E3DC]">{p.originPlace}</div>
                      </div>
                      <div className="rounded-lg bg-[#0B0E14] p-2.5">
                        <div className="flex items-center gap-1 font-semibold text-[#D4AF37]">
                          <Palette className="h-3 w-3" />
                          Estilo · {ENREDO_CATEGORY_LABELS[p.specialty]}
                        </div>
                        <div className="mt-1 text-[#E6E3DC]">{p.artisticStyle}</div>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[#C6CBD6]">{p.originStory}</p>

                    <div className="grid grid-cols-4 gap-2 rounded-lg bg-[#0B0E14] p-2.5 text-center font-mono text-[11px]">
                      <div>
                        <div className="font-sans text-[10px] text-[#7B849B]">Criativ.</div>
                        <div className="font-semibold text-[#F1EFEA]">{p.creativity}</div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-[#7B849B]">Enredo</div>
                        <div className="font-semibold text-[#F1EFEA]">{p.enredoSkill}</div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-[#7B849B]">Visual</div>
                        <div className="font-semibold text-[#F1EFEA]">{p.visualSkill}</div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-[#7B849B]">Prontidão</div>
                        <div className="font-semibold text-emerald-400">{p.readiness}%</div>
                      </div>
                    </div>

                    {p.formationNotes.length > 0 && (
                      <div className="rounded-lg border border-white/[0.06] bg-[#0B0E14] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                            Diário de Formação ({p.formationNotes.length} {p.formationNotes.length === 1 ? 'registro' : 'registros'})
                          </span>
                          {p.formationNotes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => toggleProspectNotes(p.id)}
                              className="text-[10px] font-medium text-[#98A0B3] hover:text-[#F2D675] cursor-pointer"
                            >
                              {expandedIds[p.id] ? 'Recolher histórico' : 'Ler dossiê completo'}
                            </button>
                          )}
                        </div>
                        <ul className="space-y-1.5 text-[11px] leading-relaxed text-[#B8C0D2]">
                          {(expandedIds[p.id] ? p.formationNotes : p.formationNotes.slice(0, 2)).map((note, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]/70" />
                              <span>{note}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="border-t border-white/[0.05] pt-2 text-[11px] leading-relaxed text-[#8E96AA]">
                          Avaliação técnica: {p.creativity >= 82
                            ? 'forte assinatura autoral e inventividade plástica na criação de alegorias'
                            : 'criatividade em amadurecimento consistente sob supervisão de barracão'},{' '}
                          {p.enredoSkill >= 80
                            ? 'excelente domínio de pesquisa histórica e roteiro de desfile'
                            : 'boa leitura narrativa em desenvolvimento prático'}{' '}
                          e prontidão atual de {p.readiness}% para assumir a chefia artística de uma escola
                          {p.mentorSchoolName ? ` após estágio ativo em ${p.mentorSchoolName}` : ''}.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
                    <button
                      type="button"
                      disabled={isLocked || isMentoredByMe || !school || school.budget < sponsorCost}
                      onClick={() => onSponsorProspect(p.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      {isMentoredByMe
                        ? 'No seu Barracão'
                        : `Convidar Assistente (${formatCurrency(sponsorCost)})`}
                    </button>

                    <button
                      type="button"
                      disabled={isLocked || !canHireNow}
                      onClick={() => onHireProspect(p.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B0E14] hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {canHireNow ? 'Contratar Titular' : `Prontidão ${p.readiness}% (mín. 55%)`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
            <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            Revelações da Nova Geração Lançadas no Circuito ({gen.graduated.length})
          </h3>
          {gen.graduated.length === 0 ? (
            <div className="rounded-lg bg-[#0B0E14] p-4 text-xs text-[#98A0B3]">
              Nenhum talento da nova safra foi lançado como titular ainda. Contrate uma revelação ou avance a temporada para acompanhar as estreias da nova geração.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {gen.graduated.map((g) => (
                <div
                  key={`grad_${g.id}_${g.graduatedYear}`}
                  className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#0B0E14] p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#F7F5F0]">{g.name}</span>
                      <span className="font-mono text-[11px] text-[#F2D675]">
                        Estreia {g.graduatedYear}
                      </span>
                    </div>
                    <div className="text-xs text-[#98A0B3]">
                      Destino: <strong className="text-[#E6E3DC]">{g.graduatedSchoolName}</strong> ·{' '}
                      {g.originPlace}
                    </div>
                    <p className="text-[11px] text-[#7B849B] line-clamp-2">{g.originStory}</p>
                  </div>
                  {g.graduatedProfessionalId && onInspectCarnavalesco && (
                    <button
                      type="button"
                      onClick={() => onInspectCarnavalesco(g.graduatedProfessionalId!)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1.5 text-xs font-medium text-[#F2D675] hover:bg-[#D4AF37]/20 cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Ver Dossiê
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

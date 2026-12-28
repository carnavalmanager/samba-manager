import { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Award,
  Flame,
  GraduationCap,
  Search,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CityId,
  GameState,
  MspbAcademyMethodology,
  MspbApprenticeCouple,
} from '../types/carnaval';
import {
  MSPB_METHODOLOGY_META,
  MSPB_RANK_LABELS,
  computeMspbAcademyLeaderboard,
  ensureMspbAcademiesState,
  getMspbAcademyUpgradeCost,
  getMspbIntensiveCampCost,
  getPoachApprenticeFee,
} from '../engine/mspbAcademy';
import { formatCurrency } from '../engine/scoring';
import { SchoolCrest } from './SchoolCrest';

interface MspbAcademyPanelProps {
  state: GameState;
  schoolId: string;
  isLocked: boolean;
  onUpgradeAcademy: () => void;
  onChangeMethodology: (methodology: MspbAcademyMethodology) => void;
  onRunIntensiveCamp: () => void;
  onPromoteApprentice: (apprenticeId: string) => void;
  onReleaseApprentice: (apprenticeId: string) => void;
  onPoachApprentice: (fromSchoolId: string, apprenticeId: string) => void;
}

export function MspbAcademyPanel({
  state,
  schoolId,
  isLocked,
  onUpgradeAcademy,
  onChangeMethodology,
  onRunIntensiveCamp,
  onPromoteApprentice,
  onReleaseApprentice,
  onPoachApprentice,
}: MspbAcademyPanelProps) {
  const [viewMode, setViewMode] = useState<'my_academy' | 'ranking' | 'scouting'>('my_academy');
  const [cityFilter, setCityFilter] = useState<'ALL' | CityId>('ALL');
  const [scoutQuery, setScoutQuery] = useState('');

  const ensuredState = useMemo(() => ensureMspbAcademiesState(state), [state]);
  const school = ensuredState.schools[schoolId];
  const academy = ensuredState.mspbAcademies?.[schoolId];
  const division = school ? ensuredState.divisions[school.divisionId] : null;
  const tier = division?.tier ?? 3;

  const currentFirstCouple = useMemo(
    () =>
      Object.values(ensuredState.professionals).find(
        (p) => p.schoolId === schoolId && p.role === 'casal_mspb'
      ) ?? null,
    [ensuredState.professionals, schoolId]
  );

  const leaderboard = useMemo(
    () => computeMspbAcademyLeaderboard(ensuredState, cityFilter),
    [ensuredState, cityFilter]
  );

  const myRank = useMemo(() => {
    const full = computeMspbAcademyLeaderboard(ensuredState, 'ALL');
    const idx = full.findIndex((r) => r.schoolId === schoolId);
    return idx >= 0 ? idx + 1 : null;
  }, [ensuredState, schoolId]);

  const scoutTargets = useMemo(() => {
    const q = scoutQuery.trim().toLowerCase();
    const list: Array<{
      fromSchoolId: string;
      fromSchoolName: string;
      fromShortName: string;
      fromCity: CityId;
      fromDivName: string;
      fromTier: number;
      apprentice: MspbApprenticeCouple;
      fee: number;
    }> = [];

    for (const [sId, ac] of Object.entries(ensuredState.mspbAcademies ?? {})) {
      if (sId === schoolId) continue;
      const sch = ensuredState.schools[sId];
      if (!sch) continue;
      if (cityFilter !== 'ALL' && sch.city !== cityFilter) continue;
      const d = ensuredState.divisions[sch.divisionId];
      const fTier = d?.tier ?? 3;

      for (const app of ac.apprentices) {
        if (app.rank === 'casal_mirim') continue;
        if (
          q &&
          !app.displayName.toLowerCase().includes(q) &&
          !sch.name.toLowerCase().includes(q) &&
          !app.trait.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({
          fromSchoolId: sId,
          fromSchoolName: sch.name,
          fromShortName: sch.shortName,
          fromCity: sch.city,
          fromDivName: d?.shortName ?? sch.divisionId,
          fromTier: fTier,
          apprentice: app,
          fee: getPoachApprenticeFee(app, ac, fTier),
        });
      }
    }

    return list
      .sort(
        (a, b) =>
          b.apprentice.overall +
          b.apprentice.potential -
          (a.apprentice.overall + a.apprentice.potential)
      )
      .slice(0, 48);
  }, [ensuredState, schoolId, cityFilter, scoutQuery]);

  if (!school || !academy) return null;

  const upgradeCost = getMspbAcademyUpgradeCost(academy, tier);
  const campCost = getMspbIntensiveCampCost(academy, tier);
  const campAlreadyDone = academy.intensiveCampDoneYear === ensuredState.year;

  return (
    <div className="space-y-5">
      {/* Navegação interna da Academia */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'my_academy' as const, label: 'Minha Academia Comunitária', icon: GraduationCap },
            { id: 'scouting' as const, label: 'Olheiro de Bases Rivais', icon: Search },
            { id: 'ranking' as const, label: 'Ranking Formador RJ & SP', icon: Trophy },
          ].map((item) => {
            const Icon = item.icon;
            const active = viewMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setViewMode(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F2D675]'
                    : 'border-[#252B3B] bg-[#10131B] text-[#98A0B3] hover:text-[#F1EFEA]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {viewMode !== 'my_academy' && (
          <div className="flex items-center gap-1">
            {(['ALL', 'RJ', 'SP'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCityFilter(c)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  cityFilter === c
                    ? 'bg-[#D4AF37] text-[#0B0E14]'
                    : 'bg-[#10131B] text-[#98A0B3] hover:text-[#F1EFEA]'
                }`}
              >
                {c === 'ALL' ? 'RJ + SP' : c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* MODO 1: MINHA ACADEMIA COMUNITÁRIA */}
      {viewMode === 'my_academy' && (
        <div className="space-y-5">
          {/* Cabeçalho da Academia da Escola */}
          <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5 space-y-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#D4AF37]">
                  <GraduationCap className="h-4 w-4" />
                  <span>Academia Comunitária de Formação MS/PB</span>
                  {myRank && (
                    <span className="rounded bg-[#D4AF37]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#F2D675]">
                      #{myRank} no Ranking Geral
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-semibold text-[#F7F5F0]">
                  {academy.academyName}
                </h2>
                <p className="text-xs text-[#98A0B3]">
                  Coordenação: <strong className="text-[#E6E3DC]">{academy.coordinatorName}</strong> ·
                  1º Casal Mentor:{' '}
                  <strong className="text-[#F2D675]">
                    {currentFirstCouple
                      ? `${currentFirstCouple.name} (${currentFirstCouple.overall} OVR)`
                      : 'Vaga em aberto (oportunidade para o 2º Casal!)'}
                  </strong>
                </p>
                {academy.lastSeasonSummary && (
                  <p className="text-xs text-[#B8C0D2]">{academy.lastSeasonSummary}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 shrink-0">
                <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-center">
                  <div className="text-[10px] text-[#7B849B]">Estrutura</div>
                  <div className="font-mono text-base font-bold text-[#F2D675]">Nv. {academy.level}/5</div>
                </div>
                <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-center">
                  <div className="text-[10px] text-[#7B849B]">Prestígio</div>
                  <div className="font-mono text-base font-bold text-emerald-400">{academy.reputation}</div>
                </div>
                <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-center">
                  <div className="text-[10px] text-[#7B849B]">Revelados</div>
                  <div className="font-mono text-base font-bold text-[#F7F5F0]">{academy.talentsRevealedCount}</div>
                </div>
                <div className="rounded-lg bg-[#0B0E14] px-3 py-2 text-center">
                  <div className="text-[10px] text-[#7B849B]">Custeio/Ano</div>
                  <div className="font-mono text-xs font-semibold text-[#C6CBD6] mt-1">
                    {formatCurrency(academy.annualUpkeep)}
                  </div>
                </div>
              </div>
            </div>

            {/* Ações da Estrutura & Ciclo Intensivo */}
            <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
              {academy.level < 5 ? (
                <button
                  type="button"
                  disabled={isLocked || school.budget < upgradeCost}
                  onClick={onUpgradeAcademy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B0E14] transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  Ampliar para Nível {academy.level + 1} ({formatCurrency(upgradeCost)})
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                  <Award className="h-3.5 w-3.5" />
                  Estrutura de Excelência Máxima (Nível 5)
                </span>
              )}

              <button
                type="button"
                disabled={isLocked || campAlreadyDone || school.budget < campCost}
                onClick={onRunIntensiveCamp}
                className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-2 text-xs font-semibold text-[#F2D675] transition-colors hover:bg-[#D4AF37]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Flame className="h-3.5 w-3.5" />
                {campAlreadyDone
                  ? `Ciclo Intensivo Concluído (${ensuredState.year})`
                  : `Realizar Ciclo Intensivo (${formatCurrency(campCost)})`}
              </button>
            </div>
          </section>

          {/* Metodologia de Formação */}
          <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F7F5F0]">
                Metodologia de Formação da Comunidade
              </h3>
              <p className="text-xs text-[#98A0B3]">
                Define quais fundamentos serão priorizados nos ensaios semanais e na virada anual dos casais.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(Object.keys(MSPB_METHODOLOGY_META) as MspbAcademyMethodology[]).map((mKey) => {
                const meta = MSPB_METHODOLOGY_META[mKey];
                const active = academy.methodology === mKey;
                return (
                  <button
                    key={mKey}
                    type="button"
                    disabled={isLocked}
                    onClick={() => onChangeMethodology(mKey)}
                    className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                        : 'border-[#222836] bg-[#0B0E14] hover:border-[#364059]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${active ? 'text-[#F2D675]' : 'text-[#F7F5F0]'}`}>
                        {meta.label}
                      </span>
                      {active && <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#98A0B3]">
                      {meta.description}
                    </p>
                    <div className="mt-2 text-[10px] font-medium text-[#D4AF37]">{meta.focusSummary}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Casais da Casa em Lapidação */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <Users className="h-4 w-4 text-[#D4AF37]" />
                Casais da Casa em Formação ({academy.apprentices.length})
              </h3>
              <span className="text-xs text-[#98A0B3]">
                Prata da casa promovida recebe desconto salarial de 28% e +3 Comunidade
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {academy.apprentices.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col justify-between rounded-xl border border-[#222836] bg-[#10131B] p-4 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F2D675]">
                          {MSPB_RANK_LABELS[app.rank]}
                        </span>
                        <h4 className="mt-1.5 text-sm font-semibold text-[#F7F5F0]">
                          {app.displayName}
                        </h4>
                        <div className="text-[11px] text-[#98A0B3]">
                          {app.age} anos · {app.trait} · {app.seasonsInAcademy} temp. na base
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-lg font-bold text-[#F2D675]">{app.overall}</div>
                        <div className="text-[10px] text-emerald-400">Pot {app.potential}</div>
                      </div>
                    </div>

                    {/* Barras de Atributos */}
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#0B0E14] p-3 text-[11px]">
                      {[
                        { label: 'Sincronia', val: app.sincronia },
                        { label: 'Bailado', val: app.bailado },
                        { label: 'Cortejo', val: app.cortejo },
                        { label: 'Resistência', val: app.resistencia },
                      ].map((stat) => (
                        <div key={stat.label}>
                          <div className="flex justify-between">
                            <span className="text-[#98A0B3]">{stat.label}</span>
                            <span className="font-mono font-semibold text-[#F1EFEA]">{stat.val}</span>
                          </div>
                          <div className="mt-1 h-1 w-full rounded-full bg-[#1C2130]">
                            <div
                              className="h-full rounded-full bg-[#D4AF37]"
                              style={{ width: `${Math.min(100, stat.val)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#98A0B3]">Prontidão para 1º Pavilhão</span>
                        <span className="font-mono font-semibold text-emerald-400">{app.readiness}%</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-[#1C2130]">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${Math.min(100, app.readiness)}%` }}
                        />
                      </div>
                    </div>

                    <p className="text-[11px] leading-relaxed text-[#98A0B3]">{app.originNote}</p>

                    {app.developmentLog.length > 0 && (
                      <div className="rounded-lg border border-white/[0.05] bg-[#0B0E14] p-2.5 text-[10px] text-[#7B849B]">
                        {app.developmentLog[0]}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => onPromoteApprentice(app.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B0E14] hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Promover a 1º Casal
                    </button>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => onReleaseApprentice(app.id)}
                      className="rounded-lg border border-[#2A3142] bg-[#151A26] px-2.5 py-2 text-[11px] text-[#C6CBD6] hover:text-[#F7F5F0] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Graduar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Galeria de Talentos Revelados */}
          {academy.graduates.length > 0 && (
            <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5 space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <Award className="h-4 w-4 text-[#D4AF37]" />
                Talentos Revelados Recentemente ({academy.graduates.length})
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {academy.graduates.slice(0, 9).map((g) => (
                  <div
                    key={g.id}
                    className="rounded-lg border border-white/[0.05] bg-[#0B0E14] px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F7F5F0]">{g.displayName}</span>
                      <span className="font-mono text-[#F2D675]">OVR {g.graduationOverall}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#98A0B3]">
                      {g.graduatedYear} ·{' '}
                      {g.destination === 'promoted_first_couple'
                        ? `Promovido a 1º Casal da casa`
                        : g.destination === 'poached_by_rival'
                          ? `Vendido p/ ${g.destinationSchoolName} (${formatCurrency(g.transferFee ?? 0)})`
                          : 'Graduado ao mercado oficial'}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* MODO 2: OLHEIRO DE BASES RIVAIS */}
      {viewMode === 'scouting' && (
        <section className="rounded-xl border border-[#222836] bg-[#10131B] p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#F7F5F0]">
                Olheiro de Joias das Academias Rivais
              </h3>
              <p className="text-xs text-[#98A0B3]">
                Observe 2º e 3º Casais de destaque em escolas de todo o Rio e São Paulo. Ao recrutar, sua escola paga taxa formativa à agremiação reveladora.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7B849B]" />
              <input
                type="text"
                value={scoutQuery}
                onChange={(e) => setScoutQuery(e.target.value)}
                placeholder="Buscar casal, escola ou traço..."
                className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] py-2 pl-8 pr-3 text-xs text-[#F1EFEA] placeholder:text-[#6B7489] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {scoutTargets.map((item) => {
              const fromSch = ensuredState.schools[item.fromSchoolId];
              return (
                <div
                  key={item.apprentice.id}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-[#0B0E14] p-4 space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {fromSch && <SchoolCrest school={fromSch} size={28} />}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#F7F5F0]">
                            {item.apprentice.displayName}
                          </div>
                          <div className="truncate text-[10px] text-[#98A0B3]">
                            {item.fromShortName} · {item.fromDivName} ({item.fromCity})
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <div className="text-sm font-bold text-[#F2D675]">{item.apprentice.overall}</div>
                        <div className="text-[10px] text-emerald-400">Pot {item.apprentice.potential}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#B8C0D2]">
                      <span className="rounded bg-[#151A26] px-1.5 py-0.5 text-[#D4AF37]">
                        {MSPB_RANK_LABELS[item.apprentice.rank]}
                      </span>
                      <span>{item.apprentice.age} anos</span>
                      <span>· {item.apprentice.trait}</span>
                      <span>· Pront. {item.apprentice.readiness}%</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isLocked || school.budget < item.fee}
                    onClick={() => onPoachApprentice(item.fromSchoolId, item.apprentice.id)}
                    className="w-full rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Recrutar p/ 1º Casal ({formatCurrency(item.fee)})
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* MODO 3: RANKING FORMADOR RJ & SP */}
      {viewMode === 'ranking' && (
        <section className="overflow-hidden rounded-xl border border-[#222836] bg-[#10131B]">
          <div className="border-b border-[#222836] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#F7F5F0]">
              Ranking Competitivo de Academias Comunitárias MS/PB ({leaderboard.length} escolas)
            </h3>
            <p className="text-xs text-[#98A0B3]">
              Classificação viva baseada em estrutura, prestígio formador, talentos revelados e força da safra atual.
            </p>
          </div>
          <div className="overflow-x-auto touch-scroll-x">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead className="border-b border-[#222836] bg-[#0B0E14] text-[#98A0B3]">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-3 py-2.5">Agremiação &amp; Academia</th>
                  <th className="px-3 py-2.5">Divisão</th>
                  <th className="px-3 py-2.5 text-center">Nível</th>
                  <th className="px-3 py-2.5 text-right">Prestígio</th>
                  <th className="px-3 py-2.5 text-right">Revelados</th>
                  <th className="px-4 py-2.5">Principal Joia da Base</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {leaderboard.slice(0, 40).map((row, idx) => {
                  const sch = ensuredState.schools[row.schoolId];
                  const isMine = row.schoolId === schoolId;
                  return (
                    <tr
                      key={row.schoolId}
                      className={isMine ? 'bg-[#D4AF37]/10' : 'hover:bg-white/[0.02]'}
                    >
                      <td className="px-4 py-2.5 font-mono font-bold text-[#F2D675]">#{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {sch && <SchoolCrest school={sch} size={24} />}
                          <div className="min-w-0">
                            <div className="font-semibold text-[#F7F5F0]">
                              {row.shortName}
                              {isMine && (
                                <span className="ml-1.5 text-[10px] font-normal text-[#F2D675]">(Sua)</span>
                              )}
                            </div>
                            <div className="truncate text-[10px] text-[#7B849B]">{row.academyName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[#98A0B3]">
                        {row.divisionName} ({row.city})
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-semibold text-[#F2D675]">
                        Nv. {row.level}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-400">
                        {row.reputation}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[#F1EFEA]">
                        {row.talentsRevealedCount}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#E6E3DC]">{row.topApprenticeName}</div>
                        <div className="font-mono text-[10px] text-[#98A0B3]">
                          OVR {row.topApprenticeOverall} · Pot {row.topApprenticePotential}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

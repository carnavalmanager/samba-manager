/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Crown,
  Minus,
  Plus,
  Power,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  AltaCupulaDivisionConfig,
  AltaCupulaModConfig,
  CityId,
  Division,
  DivisionId,
  GameState,
  MAX_SAFE_GAME_YEAR,
  School,
} from '../types/carnaval';
import {
  countActiveAltaCupulaRules,
  countConfiguredAltaCupulaRules,
  createDefaultAltaCupulaMod,
  evaluateAltaCupulaSurvivalPressure,
  getAltaCupulaDivisionConfig,
  getAltaCupulaRemainingYears,
  getAltaCupulaRuleEndYear,
  getEffectiveDivisionRelegationCount,
  getMaxSafeShieldCount,
  isAltaCupulaRuleActive,
} from '../engine/altaCupula';
import { getLeagueDisplayAcronym } from '../engine/council';
import { SchoolCrest } from './SchoolCrest';

interface AltaCupulaEditorPanelProps {
  draft: GameState;
  onChangeMod: (nextMod: AltaCupulaModConfig) => void;
  onNotify?: (msg: string) => void;
}

const YEAR_PRESETS = [1, 3, 5, 10, 50];

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function formatRuleSpan(
  rule: { enabled: boolean; startYear: number; durationYears: number; infinite?: boolean },
  currentYear: number,
  activeNow: boolean
): string {
  if (rule.infinite) {
    return `${rule.startYear}–∞ · Permanente`;
  }
  const endYear = getAltaCupulaRuleEndYear(rule);
  if (rule.enabled && !activeNow) {
    return `Expirada (${rule.startYear}–${endYear ?? rule.startYear})`;
  }
  const rem = getAltaCupulaRemainingYears(rule, currentYear);
  return `${rule.startYear}–${endYear ?? '∞'}${activeNow && rem !== null ? ` · ${rem}a rest.` : ''}`;
}

function resolveFreshStartYear(
  rule: { enabled: boolean; startYear: number; durationYears: number; infinite?: boolean },
  currentYear: number
): number {
  return isAltaCupulaRuleActive(rule, currentYear) ? rule.startYear : currentYear;
}

export function AltaCupulaEditorPanel({
  draft,
  onChangeMod,
  onNotify,
}: AltaCupulaEditorPanelProps) {
  const mod: AltaCupulaModConfig = draft.altaCupulaMod ?? createDefaultAltaCupulaMod();
  const [cityFilter, setCityFilter] = useState<'all' | CityId>('all');

  const orderedDivisions = useMemo(() => {
    return (Object.values(draft.divisions) as Division[])
      .filter((d) => (cityFilter === 'all' ? true : d.city === cityFilter))
      .sort((a, b) => {
        if (a.city !== b.city) return a.city === 'RJ' ? -1 : 1;
        return a.tier - b.tier;
      });
  }, [draft.divisions, cityFilter]);

  const [selectedDivId, setSelectedDivId] = useState<DivisionId>(
    () => orderedDivisions[0]?.id ?? 'RJ_ESPECIAL'
  );

  const activeDivId: DivisionId = draft.divisions[selectedDivId]
    ? selectedDivId
    : orderedDivisions[0]?.id ?? 'RJ_ESPECIAL';
  const division = draft.divisions[activeDivId];
  const league = division ? draft.leagues[division.leagueId] : undefined;

  const divSchools = useMemo(() => {
    if (!division) return [] as School[];
    return Object.values(draft.schools)
      .filter((s) => s.divisionId === division.id)
      .sort((a, b) => b.prestige - a.prestige || a.shortName.localeCompare(b.shortName));
  }, [draft.schools, division]);

  const maxSafeShield = division ? getMaxSafeShieldCount(division, divSchools.length) : 1;
  const effectiveRelCount = division
    ? getEffectiveDivisionRelegationCount(division, divSchools.length)
    : 0;
  const maxTopSix = Math.min(6, Math.max(1, divSchools.length));
  const paradeNights = Math.max(1, division?.regulation.paradeNights ?? 1);

  const divConfig: AltaCupulaDivisionConfig = useMemo(
    () =>
      getAltaCupulaDivisionConfig(
        mod,
        activeDivId,
        draft.year,
        Math.min(4, maxSafeShield)
      ),
    [mod, activeDivId, draft.year, maxSafeShield]
  );

  // Escolas por dia de desfile atual da divisão (para pré-visualização da regra do Dia da Campeã)
  const schoolsByDay = useMemo(() => {
    if (!division) return [] as { day: number; schools: School[] }[];
    const validOrder = division.paradeOrder.filter(
      (id) => draft.schools[id]?.divisionId === division.id
    );
    const missing = divSchools.map((s) => s.id).filter((id) => !validOrder.includes(id));
    const fullOrder = [...validOrder, ...missing];
    const perNight = Math.max(1, Math.ceil(fullOrder.length / paradeNights));
    const buckets: { day: number; schools: School[] }[] = Array.from(
      { length: paradeNights },
      (_, idx) => ({ day: idx + 1, schools: [] })
    );
    fullOrder.forEach((id, idx) => {
      const dayIdx = Math.min(paradeNights - 1, Math.floor(idx / perNight));
      const sc = draft.schools[id];
      if (sc) buckets[dayIdx].schools.push(sc);
    });
    return buckets;
  }, [division, draft.schools, divSchools, paradeNights]);

  const activeRulesGlobalCount = countActiveAltaCupulaRules(mod, draft.year);
  const configuredRulesGlobalCount = countConfiguredAltaCupulaRules(mod);

  const updateDivConfig = (updater: (prev: AltaCupulaDivisionConfig) => AltaCupulaDivisionConfig) => {
    const nextDivCfg = updater(divConfig);
    onChangeMod({
      ...mod,
      divisions: {
        ...mod.divisions,
        [activeDivId]: nextDivCfg,
      },
    });
  };

  const handleToggleMaster = () => {
    const nextEnabled = !mod.enabled;
    onChangeMod({
      ...mod,
      enabled: nextEnabled,
    });
    onNotify?.(
      nextEnabled
        ? 'Mod Alta Cúpula ativado! As regras do Grupo Fechado valerão na apuração.'
        : 'Mod Alta Cúpula desativado. O jogo voltará à apuração padrão sem interferências.'
    );
  };

  const handleClearDivision = () => {
    const nextDivs = { ...mod.divisions };
    delete nextDivs[activeDivId];
    onChangeMod({
      ...mod,
      divisions: nextDivs,
    });
    onNotify?.(`Regras do Alta Cúpula removidas para ${division?.shortName ?? activeDivId}.`);
  };

  // --- Handlers Regra 1: Proteção contra Rebaixamento ---
  const shieldIdsInDiv = divConfig.relegationShield.schoolIds.filter(
    (id) => draft.schools[id]?.divisionId === activeDivId
  );
  const currentMaxShield = clampInt(
    divConfig.relegationShield.maxSchools,
    1,
    maxSafeShield
  );

  const handleChangeShieldCount = (nextCountRaw: number) => {
    const nextCount = clampInt(nextCountRaw, 1, maxSafeShield);
    updateDivConfig((prev) => ({
      ...prev,
      relegationShield: {
        ...prev.relegationShield,
        maxSchools: nextCount,
        schoolIds: prev.relegationShield.schoolIds
          .filter((id) => draft.schools[id]?.divisionId === activeDivId)
          .slice(0, nextCount),
      },
    }));
  };

  const handleToggleShieldSchool = (schoolId: string) => {
    updateDivConfig((prev) => {
      const current = prev.relegationShield.schoolIds.filter(
        (id) => draft.schools[id]?.divisionId === activeDivId
      );
      if (current.includes(schoolId)) {
        return {
          ...prev,
          relegationShield: {
            ...prev.relegationShield,
            schoolIds: current.filter((id) => id !== schoolId),
          },
        };
      }
      if (current.length >= currentMaxShield) {
        onNotify?.(
          `Limite de ${currentMaxShield} escola(s) atingido. Aumente a quantidade ou desmarque uma escola.`
        );
        return prev;
      }
      return {
        ...prev,
        relegationShield: {
          ...prev.relegationShield,
          enabled: true,
          startYear: resolveFreshStartYear(prev.relegationShield, draft.year),
          schoolIds: [...current, schoolId],
        },
      };
    });
  };

  const handleAutoFillShield = () => {
    const picks = divSchools.slice(0, currentMaxShield).map((s) => s.id);
    updateDivConfig((prev) => ({
      ...prev,
      relegationShield: {
        ...prev.relegationShield,
        enabled: true,
        startYear: draft.year,
        schoolIds: picks,
      },
    }));
  };

  // --- Handlers Regra 2: Revezamento no Top 6 ---
  const topSixIdsInDiv = divConfig.topSixRotation.schoolIds.filter(
    (id) => draft.schools[id]?.divisionId === activeDivId
  );

  const handleToggleTopSixSchool = (schoolId: string) => {
    updateDivConfig((prev) => {
      const current = prev.topSixRotation.schoolIds.filter(
        (id) => draft.schools[id]?.divisionId === activeDivId
      );
      if (current.includes(schoolId)) {
        return {
          ...prev,
          topSixRotation: {
            ...prev.topSixRotation,
            schoolIds: current.filter((id) => id !== schoolId),
          },
        };
      }
      if (current.length >= maxTopSix) {
        onNotify?.(`O Grupo Fechado do Top 6 aceita no máximo ${maxTopSix} escolas nesta divisão.`);
        return prev;
      }
      return {
        ...prev,
        topSixRotation: {
          ...prev.topSixRotation,
          enabled: true,
          startYear: resolveFreshStartYear(prev.topSixRotation, draft.year),
          schoolIds: [...current, schoolId],
        },
      };
    });
  };

  const handleAutoFillTopSix = () => {
    const picks = divSchools.slice(0, maxTopSix).map((s) => s.id);
    updateDivConfig((prev) => ({
      ...prev,
      topSixRotation: {
        ...prev.topSixRotation,
        enabled: true,
        startYear: draft.year,
        schoolIds: picks,
      },
    }));
  };

  // --- Handlers Regra 3: Dia da Campeã ---
  const selectedChampDay = clampInt(divConfig.championDayRule.championDay, 1, paradeNights);
  const selectedDaySchools = schoolsByDay.find((b) => b.day === selectedChampDay)?.schools ?? [];

  // Aviso de harmonia caso Top 6 esteja com 6 escolas e nenhuma desfile no dia escolhido
  const topSixOnSelectedDayCount = topSixIdsInDiv.filter((id) =>
    selectedDaySchools.some((s) => s.id === id)
  ).length;
  const hasTopSixDayOverlapWarning =
    divConfig.topSixRotation.enabled &&
    divConfig.championDayRule.enabled &&
    topSixIdsInDiv.length === 6 &&
    topSixOnSelectedDayCount === 0;

  // Resumo global de divisões configuradas
  const configuredDivisionsSummary = useMemo(() => {
    return (Object.keys(mod.divisions ?? {}) as DivisionId[])
      .map((dId) => {
        const d = draft.divisions[dId];
        const cfg = mod.divisions?.[dId];
        if (!d || !cfg) return null;
        const parts: string[] = [];
        if (cfg.relegationShield.enabled && cfg.relegationShield.schoolIds.length > 0) {
          parts.push(
            `Imunes: ${cfg.relegationShield.schoolIds.length} (${cfg.relegationShield.infinite ? '∞' : `${cfg.relegationShield.durationYears}a`})`
          );
        }
        if (cfg.topSixRotation.enabled && cfg.topSixRotation.schoolIds.length > 0) {
          parts.push(
            `Top 6: ${cfg.topSixRotation.schoolIds.length} (${cfg.topSixRotation.infinite ? '∞' : `${cfg.topSixRotation.durationYears}a`})`
          );
        }
        if (cfg.championDayRule.enabled) {
          parts.push(
            `Campeã: ${Math.min(d.regulation.paradeNights, cfg.championDayRule.championDay)}º Dia (${cfg.championDayRule.infinite ? '∞' : `${cfg.championDayRule.durationYears}a`})`
          );
        }
        if (parts.length === 0) return null;
        return { division: d, summary: parts.join(' · ') };
      })
      .filter((x): x is { division: Division; summary: string } => Boolean(x));
  }, [mod.divisions, draft.divisions]);

  if (!division) return null;

  const shieldActiveNow = isAltaCupulaRuleActive(divConfig.relegationShield, draft.year);
  const topSixActiveNow = isAltaCupulaRuleActive(divConfig.topSixRotation, draft.year);
  const champDayActiveNow = isAltaCupulaRuleActive(divConfig.championDayRule, draft.year);

  return (
    <div className="space-y-4">
      {/* Barra Mestra de Ativação do Mod Alta Cúpula */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${
          mod.enabled
            ? 'border-[#D4AF37]/45 bg-[#131722]'
            : 'border-[#252B3B] bg-[#11141C]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
              mod.enabled
                ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F2D675]'
                : 'border-[#252B3B] bg-[#0D1017] text-[#737C91]'
            }`}
          >
            <Crown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#F7F5F0]">
                Mod Alta Cúpula
              </h3>
              <span className="text-xs text-[#737C91]">·</span>
              <span className="text-xs font-medium text-[#D4AF37]">Grupo Fechado</span>
            </div>
            <p className="mt-0.5 text-xs text-[#98A0B3]">
              {mod.enabled
                ? `Ativo na temporada ${draft.year} · ${activeRulesGlobalCount} ${activeRulesGlobalCount === 1 ? 'regra ativa' : 'regras ativas'} no jogo.`
                : 'Desativado no momento · Configure as divisões abaixo e ative quando desejar aplicar nos desfiles.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleMaster}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            mod.enabled
              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/22'
              : 'border-[#2D3548] bg-[#0D1017] text-[#C6CBD6] hover:border-[#D4AF37]/50 hover:text-[#F2D675]'
          }`}
        >
          <Power className="h-3.5 w-3.5" />
          {mod.enabled ? 'Mod Ativado' : 'Ativar Mod Alta Cúpula'}
        </button>
      </div>

      {/* Aviso explícito quando existem regras configuradas mas a chave mestra manual ainda está desligada */}
      {!mod.enabled && configuredRulesGlobalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p className="leading-relaxed">
              Você configurou{' '}
              <strong className="font-mono tabular-nums text-amber-200">
                {configuredRulesGlobalCount}
              </strong>{' '}
              {configuredRulesGlobalCount === 1 ? 'regra' : 'regras'} em{' '}
              <strong className="font-mono tabular-nums text-amber-200">
                {configuredDivisionsSummary.length}
              </strong>{' '}
              {configuredDivisionsSummary.length === 1 ? 'divisão' : 'divisões'}, mas o mod ainda está{' '}
              <strong className="text-amber-200">DESATIVADO</strong>. Clique em{' '}
              <strong className="text-amber-200">Ativar Mod Alta Cúpula</strong> acima e depois em{' '}
              <strong className="text-amber-200">Salvar Alterações</strong> para aplicar na apuração.
            </p>
          </div>
        </div>
      )}

      {/* Grade Principal: Divisões à esquerda + 3 Regras do Grupo Fechado à direita */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Coluna Esquerda: Seletor de Divisão e Resumo Global */}
        <div className="space-y-3 lg:col-span-4">
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-3">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F7F5F0]">Divisões</span>
              <div className="flex items-center gap-1">
                {(['all', 'RJ', 'SP'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCityFilter(c)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                      cityFilter === c
                        ? 'bg-[#D4AF37]/18 text-[#F2D675]'
                        : 'text-[#8F98AD] hover:text-white'
                    }`}
                  >
                    {c === 'all' ? 'Todas' : c}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[420px] space-y-1 overflow-y-auto pr-0.5">
              {orderedDivisions.map((d) => {
                const cfg = mod.divisions?.[d.id];
                const scCount = Object.values(draft.schools).filter(
                  (s) => s.divisionId === d.id
                ).length;
                const activeTags: string[] = [];
                if (cfg?.relegationShield.enabled && cfg.relegationShield.schoolIds.length > 0) {
                  activeTags.push(`Imunes ${cfg.relegationShield.schoolIds.length}`);
                }
                if (cfg?.topSixRotation.enabled && cfg.topSixRotation.schoolIds.length > 0) {
                  activeTags.push(`Top 6 (${cfg.topSixRotation.schoolIds.length})`);
                }
                if (cfg?.championDayRule.enabled) {
                  activeTags.push(
                    `${Math.min(d.regulation.paradeNights, cfg.championDayRule.championDay)}º Dia`
                  );
                }
                const selected = d.id === activeDivId;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDivId(d.id)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#D4AF37]/55 bg-[#D4AF37]/10'
                        : 'border-transparent bg-[#0D1017] hover:border-[#252B3B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#F1EFEA]">
                        {d.shortName}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#8F98AD]">
                        {d.city} · {d.regulation.paradeNights}d
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-[#737C91]">
                      <span className="font-mono tabular-nums">
                        {scCount} escolas · {d.regulation.relegationCount} descenso
                      </span>
                    </div>
                    {activeTags.length > 0 && (
                      <div className="mt-1 truncate text-[10px] font-medium text-[#E4C252]">
                        {activeTags.join(' · ')}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resumo Global das Divisões com Regras Configuradas */}
          <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F7F5F0]">
                Resumo Global ({configuredDivisionsSummary.length})
              </span>
              {configuredDivisionsSummary.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeMod({ ...mod, divisions: {} });
                    onNotify?.('Todas as regras de divisões do Alta Cúpula foram limpas.');
                  }}
                  className="text-[11px] text-[#8F98AD] hover:text-red-300 whitespace-nowrap cursor-pointer"
                >
                  Limpar tudo
                </button>
              )}
            </div>
            {configuredDivisionsSummary.length === 0 ? (
              <p className="text-[11px] text-[#737C91]">
                Nenhuma divisão configurada ainda. Selecione uma divisão ao lado e ative as regras do Grupo Fechado.
              </p>
            ) : (
              <div className="space-y-1.5">
                {configuredDivisionsSummary.map(({ division: d, summary }) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDivId(d.id)}
                    className="w-full rounded-lg border border-white/[0.06] bg-[#0D1017] px-2.5 py-2 text-left hover:border-[#D4AF37]/40 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#F1EFEA]">{d.shortName}</span>
                      <span className="font-mono text-[10px] text-[#737C91]">{d.city}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#D4AF37]">{summary}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Coluna Direita: As 3 Regras do Grupo Fechado na Divisão Selecionada */}
        <div className="space-y-4 lg:col-span-8">
          {/* Cabeçalho da Divisão Selecionada */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F7F5F0]">{division.name}</div>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#8F98AD]">
                {getLeagueDisplayAcronym(draft, division.leagueId)} · {divSchools.length} escolas · {paradeNights}{' '}
                {paradeNights === 1 ? 'dia de desfile' : 'dias de desfile'} · {effectiveRelCount}{' '}
                {effectiveRelCount === 1 ? 'vaga de rebaixamento' : 'vagas de rebaixamento'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearDivision}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-1.5 text-[11px] font-medium text-[#98A0B3] hover:border-red-500/40 hover:text-red-300 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Limpar divisão
            </button>
          </div>

          {/* =================================================================
              REGRA 1: PROTEÇÃO CONTRA REBAIXAMENTO (NUNCA NA ZONA DE DESCENSO)
             ================================================================= */}
          <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F7F5F0]">
                    Blindagem contra Rebaixamento (Nunca Caem)
                  </div>
                  <p className="mt-0.5 text-xs text-[#98A0B3]">
                    Escolha a quantidade e quais escolas receberão notas altas e competitivas (9,8 a 10,0 na parte de cima) e jamais terminarão na zona de rebaixamento desta divisão.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDivConfig((prev) => {
                    const expired =
                      prev.relegationShield.enabled &&
                      !isAltaCupulaRuleActive(prev.relegationShield, draft.year);
                    return {
                      ...prev,
                      relegationShield: {
                        ...prev.relegationShield,
                        enabled: expired ? true : !prev.relegationShield.enabled,
                        startYear:
                          expired || !prev.relegationShield.enabled
                            ? draft.year
                            : prev.relegationShield.startYear,
                      },
                    };
                  })
                }
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  divConfig.relegationShield.enabled && !shieldActiveNow
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/22'
                    : divConfig.relegationShield.enabled
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#252B3B] bg-[#0D1017] text-[#8F98AD] hover:text-white'
                }`}
              >
                {divConfig.relegationShield.enabled && !shieldActiveNow
                  ? 'Expirada · Renovar'
                  : divConfig.relegationShield.enabled
                    ? 'Ativa'
                    : 'Inativa'}
              </button>
            </div>

            {/* Controles de Quantidade + Duração (Anos) */}
            <div className="grid gap-3 rounded-lg border border-white/[0.06] bg-[#0D1017] p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#98A0B3]">Quantidade de escolas protegidas</span>
                  <span className="font-mono tabular-nums text-[#737C91]">
                    Máx. {maxSafeShield}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    onClick={() => handleChangeShieldCount(currentMaxShield - 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#252B3B] bg-[#11141C] text-[#C6CBD6] hover:text-white cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={maxSafeShield}
                    value={currentMaxShield}
                    onChange={(e) => handleChangeShieldCount(Number(e.target.value))}
                    className="h-8 w-16 rounded-md border border-[#252B3B] bg-[#11141C] px-2 text-center font-mono text-xs tabular-nums text-[#F1EFEA]"
                  />
                  <button
                    type="button"
                    aria-label="Aumentar quantidade"
                    onClick={() => handleChangeShieldCount(currentMaxShield + 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#252B3B] bg-[#11141C] text-[#C6CBD6] hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoFillShield}
                    className="ml-auto inline-flex h-8 items-center gap-1 rounded-md border border-[#252B3B] bg-[#11141C] px-2.5 text-[11px] font-medium text-[#E4C252] hover:border-[#D4AF37]/45 whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Auto ({currentMaxShield})
                  </button>
                </div>
              </div>

              {(() => {
                const pressure = evaluateAltaCupulaSurvivalPressure(draft, division.id);
                if (!divConfig.relegationShield.enabled || pressure.effectiveProtectedCount === 0) return null;
                return (
                  <div
                    className={`sm:col-span-2 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                      pressure.mobilized
                        ? 'border-amber-500/45 bg-amber-500/10 text-amber-200'
                        : 'border-[#252B3B] bg-[#11141C] text-[#98A0B3]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-amber-100">
                        Reação das Coirmãs na Plenária:{' '}
                        {pressure.mobilized
                          ? `Bloco de Sobrevivência MOBILIZADO (${pressure.unprotectedCount} escolas)`
                          : 'Monitoramento diplomático'}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums">
                        Risco de queda das desprotegidas: {pressure.baseRelegationOddsPct}% →{' '}
                        <strong className="text-amber-100">{pressure.compressedRelegationOddsPct}%</strong>
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] opacity-90">{pressure.summary}</p>
                  </div>
                );
              })()}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#98A0B3]">Tempo de proteção (anos)</span>
                  <span className="font-mono tabular-nums text-[#E4C252]">
                    {formatRuleSpan(divConfig.relegationShield, draft.year, shieldActiveNow)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={MAX_SAFE_GAME_YEAR}
                    disabled={Boolean(divConfig.relegationShield.infinite)}
                    value={divConfig.relegationShield.durationYears}
                    onChange={(e) =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        relegationShield: {
                          ...prev.relegationShield,
                          startYear: draft.year,
                          infinite: false,
                          durationYears: clampInt(Number(e.target.value), 1, MAX_SAFE_GAME_YEAR),
                        },
                      }))
                    }
                    className="h-8 w-24 rounded-md border border-[#252B3B] bg-[#11141C] px-2 text-center font-mono text-xs tabular-nums text-[#F1EFEA] disabled:opacity-45"
                  />
                  {YEAR_PRESETS.map((yrs) => (
                    <button
                      key={yrs}
                      type="button"
                      onClick={() =>
                        updateDivConfig((prev) => ({
                          ...prev,
                          relegationShield: {
                            ...prev.relegationShield,
                            startYear: draft.year,
                            infinite: false,
                            durationYears: yrs,
                          },
                        }))
                      }
                      className={`h-8 rounded-md border px-2 font-mono text-[11px] tabular-nums whitespace-nowrap cursor-pointer ${
                        !divConfig.relegationShield.infinite &&
                        divConfig.relegationShield.durationYears === yrs
                          ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F2D675]'
                          : 'border-[#252B3B] bg-[#11141C] text-[#8F98AD] hover:text-white'
                      }`}
                    >
                      {yrs}a
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        relegationShield: {
                          ...prev.relegationShield,
                          startYear: draft.year,
                          infinite: !prev.relegationShield.infinite,
                        },
                      }))
                    }
                    className={`h-8 rounded-md border px-2.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      divConfig.relegationShield.infinite
                        ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#252B3B] bg-[#11141C] text-[#8F98AD] hover:text-white'
                    }`}
                  >
                    ∞ Infinito
                  </button>
                </div>
              </div>
            </div>

            {effectiveRelCount === 0 && (
              <p className="text-[11px] text-amber-300/90">
                Esta divisão está sem descenso no regulamento atual, mas as escolas protegidas ainda receberão notas altas e competitivas (9,8 a 10,0) na apuração.
              </p>
            )}

            {/* Seleção de Escolas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#98A0B3]">
                  Escolas protegidas:{' '}
                  <strong className="font-mono tabular-nums text-[#F1EFEA]">
                    {shieldIdsInDiv.length} / {currentMaxShield}
                  </strong>
                </span>
                {shieldIdsInDiv.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        relegationShield: { ...prev.relegationShield, schoolIds: [] },
                      }))
                    }
                    className="text-[#8F98AD] hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    Desmarcar todas
                  </button>
                )}
              </div>

              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {divSchools.map((sc) => {
                  const checked = shieldIdsInDiv.includes(sc.id);
                  const reachedLimit = !checked && shieldIdsInDiv.length >= currentMaxShield;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => handleToggleShieldSchool(sc.id)}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        checked
                          ? 'border-emerald-500/50 bg-emerald-500/12 text-[#F7F5F0]'
                          : reachedLimit
                            ? 'border-[#1E2432] bg-[#0B0E14] text-[#5D667B] hover:border-[#2A3245]'
                            : 'border-[#222836] bg-[#0D1017] text-[#C6CBD6] hover:border-[#3A435B]'
                      }`}
                    >
                      <SchoolCrest school={sc} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium">{sc.shortName}</div>
                        <div className="font-mono text-[10px] tabular-nums text-[#737C91]">
                          Prestígio {sc.prestige}
                        </div>
                      </div>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-emerald-400 bg-emerald-500 text-[#090B10]'
                            : 'border-[#333B4E]'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* =================================================================
              REGRA 2: REVEZAMENTO NO TOP 6 (GRUPO FECHADO NO TOPO)
             ================================================================= */}
          <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#F2D675]">
                  <Trophy className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F7F5F0]">
                    Revezamento no Top 6 (Grupo Fechado)
                  </div>
                  <p className="mt-0.5 text-xs text-[#98A0B3]">
                    Escolha até {maxTopSix} escolas que ficarão sempre revezando posições e títulos entre as 6 primeiras da apuração.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDivConfig((prev) => {
                    const expired =
                      prev.topSixRotation.enabled &&
                      !isAltaCupulaRuleActive(prev.topSixRotation, draft.year);
                    return {
                      ...prev,
                      topSixRotation: {
                        ...prev.topSixRotation,
                        enabled: expired ? true : !prev.topSixRotation.enabled,
                        startYear:
                          expired || !prev.topSixRotation.enabled
                            ? draft.year
                            : prev.topSixRotation.startYear,
                      },
                    };
                  })
                }
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  divConfig.topSixRotation.enabled && !topSixActiveNow
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/22'
                    : divConfig.topSixRotation.enabled
                      ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F2D675]'
                      : 'border-[#252B3B] bg-[#0D1017] text-[#8F98AD] hover:text-white'
                }`}
              >
                {divConfig.topSixRotation.enabled && !topSixActiveNow
                  ? 'Expirada · Renovar'
                  : divConfig.topSixRotation.enabled
                    ? 'Ativa'
                    : 'Inativa'}
              </button>
            </div>

            {/* Controles de Duração (Anos) + Auto-preencher */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#0D1017] p-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-[#98A0B3]">Tempo de revezamento (anos)</span>
                  <span className="font-mono tabular-nums text-[#E4C252]">
                    {formatRuleSpan(divConfig.topSixRotation, draft.year, topSixActiveNow)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={MAX_SAFE_GAME_YEAR}
                    disabled={Boolean(divConfig.topSixRotation.infinite)}
                    value={divConfig.topSixRotation.durationYears}
                    onChange={(e) =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        topSixRotation: {
                          ...prev.topSixRotation,
                          startYear: draft.year,
                          infinite: false,
                          durationYears: clampInt(Number(e.target.value), 1, MAX_SAFE_GAME_YEAR),
                        },
                      }))
                    }
                    className="h-8 w-24 rounded-md border border-[#252B3B] bg-[#11141C] px-2 text-center font-mono text-xs tabular-nums text-[#F1EFEA] disabled:opacity-45"
                  />
                  {YEAR_PRESETS.map((yrs) => (
                    <button
                      key={yrs}
                      type="button"
                      onClick={() =>
                        updateDivConfig((prev) => ({
                          ...prev,
                          topSixRotation: {
                            ...prev.topSixRotation,
                            startYear: draft.year,
                            infinite: false,
                            durationYears: yrs,
                          },
                        }))
                      }
                      className={`h-8 rounded-md border px-2 font-mono text-[11px] tabular-nums whitespace-nowrap cursor-pointer ${
                        !divConfig.topSixRotation.infinite &&
                        divConfig.topSixRotation.durationYears === yrs
                          ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F2D675]'
                          : 'border-[#252B3B] bg-[#11141C] text-[#8F98AD] hover:text-white'
                      }`}
                    >
                      {yrs}a
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        topSixRotation: {
                          ...prev.topSixRotation,
                          startYear: draft.year,
                          infinite: !prev.topSixRotation.infinite,
                        },
                      }))
                    }
                    className={`h-8 rounded-md border px-2.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      divConfig.topSixRotation.infinite
                        ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#252B3B] bg-[#11141C] text-[#8F98AD] hover:text-white'
                    }`}
                  >
                    ∞ Infinito
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoFillTopSix}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-[#252B3B] bg-[#11141C] px-2.5 text-[11px] font-medium text-[#E4C252] hover:border-[#D4AF37]/45 whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" />
                  Auto ({maxTopSix} mais fortes)
                </button>
                {topSixIdsInDiv.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        topSixRotation: { ...prev.topSixRotation, schoolIds: [] },
                      }))
                    }
                    className="h-8 rounded-md px-2 text-[11px] text-[#8F98AD] hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Seleção das Escolas do Top 6 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#98A0B3]">
                <span>
                  Integrantes no Top 6:{' '}
                  <strong className="font-mono tabular-nums text-[#F1EFEA]">
                    {topSixIdsInDiv.length} / {maxTopSix}
                  </strong>
                </span>
                <span>Revezamento automático de posições a cada Carnaval</span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {divSchools.map((sc) => {
                  const checked = topSixIdsInDiv.includes(sc.id);
                  const reachedLimit = !checked && topSixIdsInDiv.length >= maxTopSix;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => handleToggleTopSixSchool(sc.id)}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        checked
                          ? 'border-[#D4AF37]/55 bg-[#D4AF37]/12 text-[#F7F5F0]'
                          : reachedLimit
                            ? 'border-[#1E2432] bg-[#0B0E14] text-[#5D667B] hover:border-[#2A3245]'
                            : 'border-[#222836] bg-[#0D1017] text-[#C6CBD6] hover:border-[#3A435B]'
                      }`}
                    >
                      <SchoolCrest school={sc} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium">{sc.shortName}</div>
                        <div className="font-mono text-[10px] tabular-nums text-[#737C91]">
                          Títulos: {sc.historicalTitles} · Prest. {sc.prestige}
                        </div>
                      </div>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-[#D4AF37] bg-[#D4AF37] text-[#090B10]'
                            : 'border-[#333B4E]'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* =================================================================
              REGRA 3: DIA OBRIGATÓRIO DE ONDE SEMPRE SAI A CAMPEÃ
             ================================================================= */}
          <section className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/10 text-sky-300">
                  <Calendar className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F7F5F0]">
                    Dia Obrigatório da Campeã
                  </div>
                  <p className="mt-0.5 text-xs text-[#98A0B3]">
                    Defina de qual dia de desfile sempre sairá a campeã desta divisão (adaptado aos {paradeNights}{' '}
                    {paradeNights === 1 ? 'dia' : 'dias'} do regulamento).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDivConfig((prev) => {
                    const expired =
                      prev.championDayRule.enabled &&
                      !isAltaCupulaRuleActive(prev.championDayRule, draft.year);
                    return {
                      ...prev,
                      championDayRule: {
                        ...prev.championDayRule,
                        enabled: expired ? true : !prev.championDayRule.enabled,
                        championDay: clampInt(prev.championDayRule.championDay, 1, paradeNights),
                        startYear:
                          expired || !prev.championDayRule.enabled
                            ? draft.year
                            : prev.championDayRule.startYear,
                      },
                    };
                  })
                }
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  divConfig.championDayRule.enabled && !champDayActiveNow
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/22'
                    : divConfig.championDayRule.enabled
                      ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                      : 'border-[#252B3B] bg-[#0D1017] text-[#8F98AD] hover:text-white'
                }`}
              >
                {divConfig.championDayRule.enabled && !champDayActiveNow
                  ? 'Expirada · Renovar'
                  : divConfig.championDayRule.enabled
                    ? 'Ativa'
                    : 'Inativa'}
              </button>
            </div>

            <div className="grid gap-3 rounded-lg border border-white/[0.06] bg-[#0D1017] p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#98A0B3]">Dia de onde sairá a campeã</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {schoolsByDay.map((bucket) => {
                    const isPicked = selectedChampDay === bucket.day;
                    return (
                      <button
                        key={bucket.day}
                        type="button"
                        onClick={() =>
                          updateDivConfig((prev) => ({
                            ...prev,
                            championDayRule: {
                              ...prev.championDayRule,
                              enabled: true,
                              championDay: bucket.day,
                              startYear: draft.year,
                            },
                          }))
                        }
                        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                          isPicked
                            ? 'border-sky-400/55 bg-sky-500/15 text-sky-200'
                            : 'border-[#252B3B] bg-[#11141C] text-[#98A0B3] hover:text-white'
                        }`}
                      >
                        <span>{bucket.day}º Dia</span>
                        <span className="font-mono text-[10px] tabular-nums opacity-75">
                          ({bucket.schools.length})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#98A0B3]">Tempo de vigência (anos)</span>
                  <span className="font-mono tabular-nums text-[#E4C252]">
                    {formatRuleSpan(divConfig.championDayRule, draft.year, champDayActiveNow)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={MAX_SAFE_GAME_YEAR}
                    disabled={Boolean(divConfig.championDayRule.infinite)}
                    value={divConfig.championDayRule.durationYears}
                    onChange={(e) =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        championDayRule: {
                          ...prev.championDayRule,
                          startYear: draft.year,
                          infinite: false,
                          durationYears: clampInt(Number(e.target.value), 1, MAX_SAFE_GAME_YEAR),
                        },
                      }))
                    }
                    className="h-8 w-24 rounded-md border border-[#252B3B] bg-[#11141C] px-2 text-center font-mono text-xs tabular-nums text-[#F1EFEA] disabled:opacity-45"
                  />
                  {YEAR_PRESETS.map((yrs) => (
                    <button
                      key={yrs}
                      type="button"
                      onClick={() =>
                        updateDivConfig((prev) => ({
                          ...prev,
                          championDayRule: {
                            ...prev.championDayRule,
                            startYear: draft.year,
                            infinite: false,
                            durationYears: yrs,
                          },
                        }))
                      }
                      className={`h-8 rounded-md border px-2 font-mono text-[11px] tabular-nums whitespace-nowrap cursor-pointer ${
                        !divConfig.championDayRule.infinite &&
                        divConfig.championDayRule.durationYears === yrs
                          ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F2D675]'
                          : 'border-[#252B3B] bg-[#11141C] text-[#8F98AD] hover:text-white'
                      }`}
                    >
                      {yrs}a
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateDivConfig((prev) => ({
                        ...prev,
                        championDayRule: {
                          ...prev.championDayRule,
                          startYear: draft.year,
                          infinite: !prev.championDayRule.infinite,
                        },
                      }))
                    }
                    className={`h-8 rounded-md border px-2.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      divConfig.championDayRule.infinite
                        ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#252B3B] bg-[#11141C] text-[#8F98AD] hover:text-white'
                    }`}
                  >
                    ∞ Infinito
                  </button>
                </div>
              </div>
            </div>

            {/* Prévia das escolas escaladas atualmente para o dia selecionado */}
            <div className="space-y-1.5 text-[11px]">
              <div className="text-[#8F98AD]">
                Escolas escaladas no {selectedChampDay}º Dia da ordem atual ({selectedDaySchools.length}):
              </div>
              <div className="text-xs text-[#C6CBD6]">
                {selectedDaySchools.length > 0
                  ? selectedDaySchools.map((s) => s.shortName).join(' · ')
                  : 'Ordem ainda não sorteada.'}
              </div>
              {hasTopSixDayOverlapWarning && (
                <p className="text-[11px] text-amber-300/90">
                  Aviso de harmonia: nenhuma das 6 escolas escolhidas no Top 6 está escalada no {selectedChampDay}º Dia atual. A campeã sairá do {selectedChampDay}º Dia e 5 escolas do grupo ficarão entre 2º e 6º lugar até que alguma caia nesse dia no sorteio.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collectGlobalUsedEnredoKeys,
  collectGlobalUsedSubjectKeys,
  generateSambaCandidates,
  getDivisionEnredoCategoryCounts,
  getSeasonalEnredoPool,
  scaleEnredoBonus,
} from '../data/enredos';
import { ALL_STAFF_ROLES, GameState, MarketNewsItem, STAFF_ROLE_LABELS, School } from '../types/carnaval';
import { runMonthlyBinaryAiTick } from './aiBinaryEngine';
import { pruneLeagueAppeals, prunePressStatements } from './appeals';
import {
  evaluateCarnavalescoEnredoObligation,
  syncPlayerCarnavalescoOwnership,
} from './career';
import { maybeGenerateSeasonalAiProposals } from './council';
import { applyInflationToCost, applyMonthlyInflationDrift, getPriceIndex } from './economy';
import {
  runMonthlyAiDiplomacyTick,
  syncAllSchoolsAlegoriasByCarnavalesco,
} from './governance';
import {
  computeMonthlySocioRevenue,
  getSchoolInfrastructure,
  processMonthlySponsorProposals,
} from './finance';
import {
  CAIXINHA_DUE_MONTH,
  processMonthlyBroadcastMarketAndAudits,
  processMonthlyCaixinha,
} from './leagueFund';
import { runMidSeasonMarketPressureAI } from './market';
import {
  finalizeParadeDrawWindow,
  runAprilParadeDrawForAllDivisions,
} from './paradeOrder';
import { runMathematicalHomeostasis } from './mathHomeostasis';
import {
  processAprilMayPatronInvites,
  processMonthlyPatronBarracaoSupport,
} from './patrons';
import { imposeCarnavalescoAutoredEnredo, runMonthlyAiBarracaoTick } from './season';
import { chooseSambaByCarnavalDirector } from './sambaDirector';
import { formatCurrency } from './scoring';
import {
  YOUTUBE_RANKING_MONTH,
  formatYoutubeViews,
  getSchoolYoutubeRankingEntry,
  publishJanuaryYoutubeSambaRankings,
} from './youtubeSambaRanking';

export type CalendarStageId =
  | 'segmentos'
  | 'enredo'
  | 'samba'
  | 'barracao'
  | 'ensaios'
  | 'desfiles';

export interface CarnavalMonthInfo {
  index: number; // 1..12 (1 = Março do ano anterior, 12 = Fevereiro do ano do Carnaval)
  shortName: string; // 'Mar', 'Abr', ...
  fullName: string; // 'Março', 'Abril', ...
  yearOffset: -1 | 0; // -1 = ano anterior ao Carnaval, 0 = ano do Carnaval
  stageId: CalendarStageId;
  stageLabel: string;
  headline: string;
  description: string;
  windows: {
    market: boolean; // contratação/demissão regular de segmentos
    enredo: boolean; // escolha / criação de enredo
    samba: boolean; // disputa e escolha do samba-enredo
    barracao: boolean; // alegorias e fantasias
    ensaios: boolean; // ensaios de rua e técnicos
    parade: boolean; // desfiles e apuração liberados
  };
  suggestedAction: 'market' | 'enredo' | 'samba' | 'barracao' | 'parade';
  suggestedActionLabel: string;
}

export const CARNAVAL_SCHEDULE: CarnavalMonthInfo[] = [
  {
    index: 1,
    shortName: 'Mar',
    fullName: 'Março',
    yearOffset: -1,
    stageId: 'segmentos',
    stageLabel: 'Segmentos',
    headline: 'Abertura do Mercado de Segmentos',
    description:
      'Avalie o elenco, renove contratos e negocie reforços para os 6 segmentos oficiais antes da definição do enredo.',
    windows: { market: true, enredo: false, samba: false, barracao: false, ensaios: false, parade: false },
    suggestedAction: 'market',
    suggestedActionLabel: 'Ir ao Mercado',
  },
  {
    index: 2,
    shortName: 'Abr',
    fullName: 'Abril',
    yearOffset: -1,
    stageId: 'segmentos',
    stageLabel: 'Sorteio & Elenco',
    headline: 'Sorteio da Ordem dos Desfiles e Fechamento da Equipe',
    description:
      'Evento oficial de sorteio da ordem de desfile com janela estratégica de troca de posição entre coirmãs, além dos últimos ajustes de elenco.',
    windows: { market: true, enredo: false, samba: false, barracao: false, ensaios: false, parade: false },
    suggestedAction: 'market',
    suggestedActionLabel: 'Revisar Elenco',
  },
  {
    index: 3,
    shortName: 'Mai',
    fullName: 'Maio',
    yearOffset: -1,
    stageId: 'enredo',
    stageLabel: 'Enredo',
    headline: 'Definição e Lançamento do Enredo',
    description:
      'Hora de escolher ou criar o enredo oficial da escola e atrair patrocínio cultural. Mercado segue aberto.',
    windows: { market: true, enredo: true, samba: false, barracao: false, ensaios: false, parade: false },
    suggestedAction: 'enredo',
    suggestedActionLabel: 'Escolher Enredo',
  },
  {
    index: 4,
    shortName: 'Jun',
    fullName: 'Junho',
    yearOffset: -1,
    stageId: 'enredo',
    stageLabel: 'Sinopse',
    headline: 'Entrega da Sinopse aos Compositores',
    description:
      'Feche seu enredo e finalize contratações: a janela regular de segmentos encerra ao fim deste mês.',
    windows: { market: true, enredo: true, samba: false, barracao: false, ensaios: false, parade: false },
    suggestedAction: 'enredo',
    suggestedActionLabel: 'Definir Enredo',
  },
  {
    index: 5,
    shortName: 'Jul',
    fullName: 'Julho',
    yearOffset: -1,
    stageId: 'samba',
    stageLabel: 'Disputa de Samba',
    headline: 'Início das Eliminatórias de Samba',
    description:
      'As parcerias de compositores sobem ao palco da quadra. Avalie melodia e letra (ou encomende novas parcerias).',
    windows: { market: false, enredo: true, samba: true, barracao: false, ensaios: false, parade: false },
    suggestedAction: 'samba',
    suggestedActionLabel: 'Disputa de Samba',
  },
  {
    index: 6,
    shortName: 'Ago',
    fullName: 'Agosto',
    yearOffset: -1,
    stageId: 'samba',
    stageLabel: 'Samba e Barracão',
    headline: 'Eliminatórias e Abertura do Barracão',
    description:
      'Disputa de samba a todo vapor e início da construção de alegorias e pilotos de fantasias no barracão.',
    windows: { market: false, enredo: true, samba: true, barracao: true, ensaios: false, parade: false },
    suggestedAction: 'barracao',
    suggestedActionLabel: 'Abrir Barracão',
  },
  {
    index: 7,
    shortName: 'Set',
    fullName: 'Setembro',
    yearOffset: -1,
    stageId: 'samba',
    stageLabel: 'Samba e Barracão',
    headline: 'Semifinais de Samba e Produção',
    description:
      'Reta decisiva das eliminatórias na quadra enquanto ferragem, escultura e ateliê de fantasias avançam.',
    windows: { market: false, enredo: true, samba: true, barracao: true, ensaios: false, parade: false },
    suggestedAction: 'samba',
    suggestedActionLabel: 'Ver Parcerias',
  },
  {
    index: 8,
    shortName: 'Out',
    fullName: 'Outubro',
    yearOffset: -1,
    stageId: 'samba',
    stageLabel: 'Final de Samba',
    headline: 'Grande Final de Samba-Enredo',
    description:
      'Último mês para consagrar o hino oficial da escola. Os ensaios de quadra e rua estão liberados!',
    windows: { market: false, enredo: true, samba: true, barracao: true, ensaios: true, parade: false },
    suggestedAction: 'samba',
    suggestedActionLabel: 'Escolher Samba',
  },
  {
    index: 9,
    shortName: 'Nov',
    fullName: 'Novembro',
    yearOffset: -1,
    stageId: 'barracao',
    stageLabel: 'Barracão',
    headline: 'Produção Pesada no Barracão',
    description:
      'Samba na ponta da língua! Invista em alegorias, confecção de alas e ensaios de comunidade.',
    windows: { market: false, enredo: false, samba: false, barracao: true, ensaios: true, parade: false },
    suggestedAction: 'barracao',
    suggestedActionLabel: 'Ir ao Barracão',
  },
  {
    index: 10,
    shortName: 'Dez',
    fullName: 'Dezembro',
    yearOffset: -1,
    stageId: 'barracao',
    stageLabel: 'Barracão',
    headline: 'Acabamento e Ensaios de Rua',
    description:
      'Acelere esculturas, revestimento, entrega de fantasias e refine o canto da comunidade na rua.',
    windows: { market: false, enredo: false, samba: false, barracao: true, ensaios: true, parade: false },
    suggestedAction: 'barracao',
    suggestedActionLabel: 'Acelerar Barracão',
  },
  {
    index: 11,
    shortName: 'Jan',
    fullName: 'Janeiro',
    yearOffset: 0,
    stageId: 'ensaios',
    stageLabel: 'Ensaios & YouTube',
    headline: 'Ensaios Técnicos & Ranking YouTube dos Sambas-Enredo',
    description:
      'Sai o ranking oficial dos sambas mais ouvidos no YouTube em todas as divisões! Testes de cronômetro, iluminação e canto oficial na avenida.',
    windows: { market: false, enredo: false, samba: false, barracao: true, ensaios: true, parade: false },
    suggestedAction: 'barracao',
    suggestedActionLabel: 'Fazer Ensaios',
  },
  {
    index: 12,
    shortName: 'Fev',
    fullName: 'Fevereiro',
    yearOffset: 0,
    stageId: 'desfiles',
    stageLabel: 'Desfiles',
    headline: 'É Carnaval! Mês dos Desfiles Oficiais',
    description:
      'Últimos retoques no barracão e concentração. Tudo pronto para entrar na avenida e abrir os envelopes!',
    windows: { market: false, enredo: false, samba: false, barracao: true, ensaios: true, parade: true },
    suggestedAction: 'parade',
    suggestedActionLabel: 'Desfilar e Apurar',
  },
];

export function getMonthIndex(state: Pick<GameState, 'week'>): number {
  const raw = Math.round(state.week || 1);
  return Math.max(1, Math.min(12, raw));
}

export function getCurrentMonthInfo(state: Pick<GameState, 'week'>): CarnavalMonthInfo {
  return CARNAVAL_SCHEDULE[getMonthIndex(state) - 1];
}

export function getMonthCalendarYear(carnavalYear: number, info: CarnavalMonthInfo): number {
  return carnavalYear + info.yearOffset;
}

export function formatMonthBadge(carnavalYear: number, monthIndex: number): string {
  const info = CARNAVAL_SCHEDULE[Math.max(1, Math.min(12, monthIndex)) - 1];
  return `${info.shortName}/${carnavalYear + info.yearOffset}`;
}

export function formatMonthFull(carnavalYear: number, monthIndex: number): string {
  const info = CARNAVAL_SCHEDULE[Math.max(1, Math.min(12, monthIndex)) - 1];
  return `${info.fullName} de ${carnavalYear + info.yearOffset}`;
}

/**
 * Verifica pendências obrigatórias antes de permitir avançar o mês no cronograma:
 * - A partir de Abril (mês 2): todos os 6 segmentos preenchidos (no modo Presidente).
 * - A partir de Junho (mês 4): Enredo oficial definido.
 * - A partir de Outubro (mês 8): Samba-Enredo campeão escolhido na disputa.
 * - A partir de Janeiro (mês 11): Barracão mínimo (35% alegorias, 35% fantasias) e ao menos 1 ensaio na quadra.
 */
export function getMonthBlockingReasons(state: GameState): Array<{
  reason: string;
  target: 'market' | 'enredo' | 'samba' | 'barracao';
}> {
  if (
    state.phase !== 'preparation' ||
    state.directorMode ||
    !state.playerSchoolId ||
    state.presidency?.councilOppositionMode
  ) {
    return [];
  }
  const school = state.schools[state.playerSchoolId];
  if (!school) return [];

  const month = getMonthIndex(state);
  const blockers: Array<{ reason: string; target: 'market' | 'enredo' | 'samba' | 'barracao' }> = [];
  const isCarnavalesco = state.playerRole === 'carnavalesco';

  // Segmentos completos obrigatórios antes de sair da janela de mercado (mês 2 = Abril)
  if (month >= 2 && !isCarnavalesco) {
    const filledRoles = new Set(
      Object.values(state.professionals)
        .filter((p) => p.schoolId === school.id)
        .map((p) => p.role)
    );
    const missing = ALL_STAFF_ROLES.filter((r) => !filledRoles.has(r));
    if (missing.length > 0) {
      blockers.push({
        reason: `Contrate os segmentos pendentes antes de avançar: ${missing.map((r) => STAFF_ROLE_LABELS[r]).join(', ')}.`,
        target: 'market',
      });
    }
  }

  // Enredo obrigatório antes de sair de Junho (mês 4 -> Julho) — apenas no modo Carnavalesco
  // (No modo Presidente, o carnavalesco contratado impõe automaticamente seu enredo autoral a partir de Maio!)
  if (month >= 4 && isCarnavalesco && !school.preparation.enredo) {
    blockers.push({
      reason: 'Escolha ou crie o Enredo oficial antes de avançar para a disputa de samba (Julho).',
      target: 'enredo',
    });
  }

  // Nota: caso o Presidente não escolha diretamente o samba até Outubro (mês 8),
  // o Diretor de Carnaval (IA) assume e consagra automaticamente o samba campeão ao entrar em Novembro!

  // Desenvolvimento mínimo de barracão (no modo Carnavalesco) e ensaios antes de entrar em Fevereiro (mês 11 -> 12)
  if (month >= 11) {
    if (
      isCarnavalesco &&
      (school.preparation.alegoriasProgress < 35 || school.preparation.fantasiasProgress < 35)
    ) {
      blockers.push({
        reason: `Avance o barracão para no mínimo 35% (Alegorias: ${school.preparation.alegoriasProgress}%, Fantasias: ${school.preparation.fantasiasProgress}%) antes de Fevereiro.`,
        target: 'barracao',
      });
    }
    if (!isCarnavalesco && school.preparation.ensaiosCount < 1) {
      blockers.push({
        reason: 'Realize pelo menos 1 ensaio na quadra antes de entrar no mês dos desfiles.',
        target: 'barracao',
      });
    }
  }

  return blockers;
}

/**
 * Avança 1 mês no cronograma de preparação (Março → Fevereiro).
 * Bloqueia o avanço se houver pendências obrigatórias (enredo, segmentos, disputa de samba),
 * exceto quando `bypassGates = true` (usado apenas por Modo Diretor / fallback).
 */
export function advancePreparationMonth(
  state: GameState,
  options?: { bypassGates?: boolean }
): {
  nextState: GameState;
  summary: string;
  blocked?: boolean;
} {
  if (state.phase !== 'preparation') {
    return { nextState: state, summary: 'O cronograma mensal está ativo apenas na preparação.' };
  }

  const currentIdx = getMonthIndex(state);
  if (currentIdx >= 12) {
    return {
      nextState: state,
      summary: `Já estamos em Fevereiro de ${state.year}! Tudo pronto para os desfiles e apuração.`,
    };
  }

  if (!options?.bypassGates) {
    const blockers = getMonthBlockingReasons(state);
    if (blockers.length > 0) {
      return {
        nextState: state,
        blocked: true,
        summary: `Ação obrigatória pendente: ${blockers[0].reason}`,
      };
    }
  }

  const nextIdx = currentIdx + 1;
  const nextInfo = CARNAVAL_SCHEDULE[nextIdx - 1];

  // Flutuação mensal da inflação (preços sobem e descem suavemente)
  const { nextState: econDrifted, note: econNote } = applyMonthlyInflationDrift(state, nextIdx);

  // Processa pagamentos da caixinha da liga (IA) e aplica multas/crises após Agosto (mês 6)
  const { nextState: fundProcessed, notes: fundNotes } = processMonthlyCaixinha(econDrifted, nextIdx);

  // Auditoria financeira inteligente de contratos de transmissão (TV Aberta / Canal Fechado / Streaming) + assinatura IA conforme caixa
  const { nextState: broadcastProcessed, notes: broadcastNotes } =
    processMonthlyBroadcastMarketAndAudits(fundProcessed, nextIdx);

  // Evento de convite e movimentação de contraventores (Abril..Junho = meses 2..4) + aportes no barracão (meses 6..11)
  const { nextState: afterPatronsRaw, notes: patronNotes } = processAprilMayPatronInvites(
    broadcastProcessed,
    nextIdx
  );
  const afterPatrons = processMonthlyPatronBarracaoSupport(afterPatronsRaw, nextIdx);

  // Evento oficial de Sorteio da Ordem dos Desfiles em Abril (mês 2), com janela de trocas estratégicas
  let workingState = afterPatrons;
  const drawNotes: string[] = [];
  if (nextIdx === 2) {
    const drawRes = runAprilParadeDrawForAllDivisions(workingState);
    workingState = drawRes.nextState;
    drawNotes.push(...drawRes.notes);
  } else if (nextIdx >= 3) {
    // Ao sair de Abril para Maio, encerra automaticamente janelas de troca ainda abertas e conclui trocas da IA
    for (const [divId, evt] of Object.entries(workingState.paradeDrawEvents ?? {})) {
      if (evt && evt.year === workingState.year && evt.status === 'swap_window_open') {
        workingState = finalizeParadeDrawWindow(workingState, divId as keyof GameState['divisions'], {
          aiAuto: true,
        }).nextState;
      }
    }
  }

  // Mudanças de regulamento propostas pela IA acontecem sempre em Maio (mês 3)
  // Ao virar de Abril (mês 2) para Maio (mês 3), encerra a vigência do histórico de recursos de anos anteriores!
  const regNotes: string[] = [];
  if (nextIdx === 3) {
    const prevAppealsLen = (workingState.appeals ?? []).length;
    const prunedAppeals = pruneLeagueAppeals(
      workingState.appeals,
      workingState.year,
      nextIdx,
      'preparation'
    );
    const prunedStatements = prunePressStatements(
      workingState.pressStatements,
      workingState.year,
      nextIdx,
      'preparation'
    );
    workingState = {
      ...workingState,
      appeals: prunedAppeals,
      pressStatements: prunedStatements,
    };
    if (prevAppealsLen > prunedAppeals.length) {
      regNotes.push(
        `histórico de recursos de anos anteriores arquivado após Abril (${prevAppealsLen - prunedAppeals.length} pauta(s))`
      );
    }

    const beforeCount = (workingState.pendingRegulationProposals ?? []).filter(
      (p) => p.status === 'pending'
    ).length;
    workingState = maybeGenerateSeasonalAiProposals(workingState);
    const afterCount = (workingState.pendingRegulationProposals ?? []).filter(
      (p) => p.status === 'pending'
    ).length;
    if (afterCount > beforeCount) {
      regNotes.push('nova proposta de regulamento pautada na plenária de Maio (Conselho)');
    }
  }

  // Diplomacia ativa mensal da IA (coirmãs aliadas, Aliança de Oposição fora da Holding e relação com presidente da liga)
  workingState = runMonthlyAiDiplomacyTick(workingState, nextIdx);

  // Processa envio automático de propostas de patrocínio (50.000+ marcas reais para jogador e IA)
  const { nextState: afterSponsors, notes: sponsorNotes } = processMonthlySponsorProposals(
    workingState,
    nextIdx
  );
  workingState = afterSponsors;

  const nextSchools: Record<string, School> = { ...workingState.schools };
  const addedNews: MarketNewsItem[] = [];
  const autoNotes: string[] = [
    ...(econNote ? [econNote] : []),
    ...fundNotes,
    ...broadcastNotes,
    ...drawNotes,
    ...patronNotes,
    ...regNotes,
    ...sponsorNotes,
  ];

  const playerSchool =
    !fundProcessed.directorMode &&
    !fundProcessed.presidency?.councilOppositionMode &&
    fundProcessed.playerSchoolId
      ? nextSchools[fundProcessed.playerSchoolId]
      : null;

  if (playerSchool) {
    const div = state.divisions[playerSchool.divisionId];
    const schoolPros = Object.values(state.professionals).filter(
      (p) => p.schoolId === playerSchool.id
    );
    const carnOvr =
      schoolPros.find((p) => p.role === 'carnavalesco')?.overall ?? 60;
    const dirOvr =
      schoolPros.find((p) => p.role === 'diretor_carnaval')?.overall ?? 60;

    let enredo = playerSchool.preparation.enredo;
    let enredoImposedBy = playerSchool.preparation.enredoImposedBy;
    let samba = playerSchool.preparation.samba;
    let sambaChosenByDirector = playerSchool.preparation.sambaChosenByDirector;
    let budget = playerSchool.budget;
    let patrocinio = playerSchool.preparation.patrocinioRecebido;
    let alegorias = playerSchool.preparation.alegoriasProgress;
    let fantasias = playerSchool.preparation.fantasiasProgress;
    let ensaios = playerSchool.preparation.ensaiosCount;
    let enredoJustImposed = false;

    const isCarnavalescoMode = workingState.playerRole === 'carnavalesco';
    const isPresidentMode = !workingState.directorMode && !isCarnavalescoMode;
    const hiredCarn = schoolPros.find((p) => p.role === 'carnavalesco');
    const priceIndex = getPriceIndex(workingState);

    // No Modo Presidente: assim que abre a janela de enredo (Maio = mês 3), o Carnavalesco contratado
    // impõe automaticamente seu enredo autoral! (O Presidente pode depois impor um "Enredo próprio" se quiser.)
    if (isPresidentMode && nextIdx >= 3 && !enredo) {
      const usedGlobalTitles = collectGlobalUsedEnredoKeys(
        workingState.schools,
        workingState.retiredEnredoTitles,
        playerSchool.id
      );
      const subjCtx = collectGlobalUsedSubjectKeys(
        workingState.schools,
        workingState.retiredSubjectKeys,
        playerSchool.id
      );
      const divInfo = getDivisionEnredoCategoryCounts(
        workingState.schools,
        playerSchool.divisionId,
        playerSchool.id
      );
      const imposed = imposeCarnavalescoAutoredEnredo({
        school: playerSchool,
        division: div,
        year: state.year,
        seedOffset: (state.enredoPoolSeed ?? 0) + nextIdx,
        usedGlobalTitles,
        professionals: workingState.professionals,
        allowAiPresidentOverride: false,
        rotationContext: {
          activeSubjectKeys: subjCtx.activeThisSeason,
          retiredSubjectKeys: subjCtx.recentRetired,
          divisionCategoryCounts: divInfo.counts,
          divisionSize: divInfo.divisionSize,
        },
      });
      enredo = imposed.enredo;
      enredoImposedBy = imposed.enredoImposedBy;
      enredoJustImposed = true;
      patrocinio += imposed.sponsorshipBonus;
      budget += imposed.sponsorshipBonus;
      autoNotes.push(
        `enredo autoral imposto por ${imposed.enredoImposedBy.authorName} ("${imposed.enredo.title}")`
      );
      addedNews.push({
        id: `news_enr_carn_${state.year}_${playerSchool.id}_${nextIdx}`,
        year: state.year,
        city: playerSchool.city,
        type: 'regulation',
        headline: `${imposed.enredoImposedBy.authorName} impõe enredo autoral na ${playerSchool.shortName}: "${imposed.enredo.title}"`,
        detail: `${imposed.enredoImposedBy.rationale} A presidência ainda pode intervir e lançar um Enredo próprio na aba Enredo até Outubro.`,
      });
    }

    // Fallback de segurança ao virar para Novembro (mês 9), caso algum modo (ex.: Diretor/Carnavalesco) siga sem enredo
    if (nextIdx >= 9 && !enredo) {
      const usedBySchoolIds = new Set((playerSchool.enredoHistory ?? []).map((h) => h.enredoId));
      const usedGlobalTitles = collectGlobalUsedEnredoKeys(
        workingState.schools,
        workingState.retiredEnredoTitles,
        playerSchool.id
      );
      const subjCtx = collectGlobalUsedSubjectKeys(
        workingState.schools,
        workingState.retiredSubjectKeys,
        playerSchool.id
      );
      const pool = getSeasonalEnredoPool(
        state.year,
        playerSchool.id,
        usedBySchoolIds,
        usedGlobalTitles,
        state.enredoPoolSeed ?? 0,
        3,
        subjCtx
      );
      const picked = pool[0];
      if (picked) {
        enredo = picked;
        enredoJustImposed = true;
        const bonus = scaleEnredoBonus(picked, div.tier);
        patrocinio += bonus;
        budget += bonus;
        autoNotes.push(`enredo definido pela diretoria ("${picked.title}")`);
      }
    }

    // Escolha automática do Samba-Enredo pelo Diretor de Carnaval (IA):
    // - No Modo Carnavalesco: entra em ação em Outubro (mês 8) considerando a recomendação do carnavalesco.
    // - No Modo Presidente: se o presidente não escolher diretamente até o fim de Outubro,
    //   ao virar para Novembro (mês 9) o Diretor de Carnaval (IA) escolhe automaticamente!
    if (
      ((isCarnavalescoMode && nextIdx >= 8) || nextIdx >= 9) &&
      !samba &&
      playerSchool.preparation.sambaCandidates.length > 0
    ) {
      const recId = isCarnavalescoMode
        ? workingState.carnavalescoCareer?.barracaoPlan?.recommendedSambaId ?? null
        : null;
      const decision = chooseSambaByCarnavalDirector({
        school: playerSchool,
        division: div,
        year: state.year,
        candidates: playerSchool.preparation.sambaCandidates,
        enredo,
        professionals: workingState.professionals,
        recommendedSambaId: recId,
        priceIndex,
        isAutomatic: true,
      });
      if (decision) {
        samba = decision.chosen;
        budget -= decision.supportCost;
        sambaChosenByDirector = {
          directorName: decision.directorName,
          directorOverall: decision.directorOverall,
          isInterim: decision.isInterim,
          rationale: decision.rationale,
          isAutomatic: true,
        };
        autoNotes.push(
          `samba escolhido automaticamente por ${decision.directorName} (${decision.chosen.composers})`
        );
        addedNews.push({
          id: `news_samba_dir_${state.year}_${playerSchool.id}_${nextIdx}`,
          year: state.year,
          city: playerSchool.city,
          type: 'regulation',
          headline: decision.headline,
          detail: decision.detail,
        });
      }
    }

    // Receita mensal do programa de Sócio-Torcedor (corrigida pelo índice inflacionário)
    const socioRev = computeMonthlySocioRevenue(playerSchool, div, priceIndex);
    if (socioRev > 0) {
      budget += socioRev;
      autoNotes.push(`sócio-torcedor: +${formatCurrency(socioRev)}`);
    }

    // Atualiza letras dos sambas concorrentes ao impor o enredo ou ao entrar em Julho (mês 5)
    let sambaCandidates = playerSchool.preparation.sambaCandidates;
    if ((enredoJustImposed || nextIdx === 5) && enredo && !samba) {
      sambaCandidates = generateSambaCandidates(
        playerSchool.id,
        state.year,
        playerSchool.community,
        div.tier,
        nextIdx,
        enredo
      );
    }

    // Gestão do Barracão (Agosto a Fevereiro):
    // - No Modo Presidente: SOMENTE o Carnavalesco contratado (IA) toca o barracão de forma autônoma!
    // - No Modo Carnavalesco: o jogador conduz o barracão + progresso orgânico da equipe.
    const infra = getSchoolInfrastructure(playerSchool);
    if (nextIdx >= 6 && nextIdx <= 12) {
      const crisis = playerSchool.financialCrisis;
      if (isPresidentMode) {
        const barracBonus = Math.max(0, infra.barracaoLevel - 1) * 1.4;
        const targetMonthlySpend = applyInflationToCost(
          Math.max(18_000, Math.round(div.baseBudget * 0.042)),
          priceIndex,
          1000
        );
        const spend =
          budget > targetMonthlySpend * 0.5
            ? Math.min(targetMonthlySpend, Math.max(0, Math.round(budget * 0.16)))
            : 0;
        const fundedFactor = targetMonthlySpend > 0 ? Math.min(1.15, 0.52 + (spend / targetMonthlySpend) * 0.63) : 0.8;
        const rawAiGain = Math.round(
          ((carnOvr >= 88 ? 15 : carnOvr >= 78 ? 13 : carnOvr >= 68 ? 11 : 9) + barracBonus) * fundedFactor
        );
        const aiGain = crisis
          ? Math.max(4, Math.round(rawAiGain * (1 - crisis.barracaoDelayPct / 100)))
          : Math.max(6, rawAiGain);
        if (spend > 0 && (alegorias < 100 || fantasias < 100)) {
          budget -= spend;
        }
        alegorias = Math.min(100, alegorias + aiGain);
        fantasias = Math.min(100, fantasias + aiGain);
        const carnLabel = hiredCarn?.name ?? 'Comissão de Carnaval';
        autoNotes.push(
          `barracão conduzido por ${carnLabel} (IA): +${aiGain}%${spend > 0 ? ` · ${formatCurrency(spend)}` : ''}`
        );
        if (crisis && !crisis.settled && nextIdx >= 7) {
          autoNotes.push(`barracão atrasado pela crise (-${crisis.barracaoDelayPct}%)`);
        }
      } else {
        const barracBonus = Math.max(0, infra.barracaoLevel - 1);
        const baseOrganic = (carnOvr >= 86 ? 8 : carnOvr >= 74 ? 6 : 5) + barracBonus;
        const organicGain = crisis
          ? Math.max(2, Math.round(baseOrganic * (1 - crisis.barracaoDelayPct / 100)))
          : baseOrganic;
        alegorias = Math.min(100, alegorias + organicGain);
        fantasias = Math.min(100, fantasias + organicGain);
        if (crisis && !crisis.settled && nextIdx >= 7) {
          autoNotes.push(`barracão atrasado pela crise (-${crisis.barracaoDelayPct}%)`);
        }
      }
    }

    // Alerta no mês de vencimento da caixinha (Agosto = 6)
    if (nextIdx === CAIXINHA_DUE_MONTH) {
      const ob = workingState.divisionFunds?.[playerSchool.divisionId]?.obligations[playerSchool.id];
      if (ob && ob.status === 'pending') {
        autoNotes.push('atenção: caixinha da liga vence neste mês (Agosto)');
      }
    }

    // Ensaio de comunidade orgânico mensal (Outubro a Fevereiro) conduzido pelo diretor de carnaval + nível da quadra
    if (nextIdx >= 8 && nextIdx <= 12 && ensaios < 12) {
      const ensaioGain = (dirOvr >= 85 || infra.quadraLevel >= 4) && nextIdx >= 11 ? 2 : 1;
      ensaios = Math.min(12, ensaios + ensaioGain);
    }

    nextSchools[playerSchool.id] = {
      ...playerSchool,
      budget,
      preparation: {
        ...playerSchool.preparation,
        enredo,
        enredoImposedBy,
        samba,
        sambaCandidates,
        sambaChosenByDirector,
        patrocinioRecebido: patrocinio,
        alegoriasProgress: alegorias,
        fantasiasProgress: fantasias,
        ensaiosCount: ensaios,
      },
    };
  }

  // Notícia de marco do calendário nos meses-chave
  if ([3, 5, 6, 8, 11, 12].includes(nextIdx)) {
    const city = playerSchool?.city ?? state.selectedCity;
    addedNews.push({
      id: `news_cal_${state.year}_m${nextIdx}`,
      year: state.year,
      city,
      type: 'regulation',
      headline: `${nextInfo.fullName}/${getMonthCalendarYear(state.year, nextInfo)}: ${nextInfo.headline}`,
      detail: nextInfo.description,
    });
  }

  const label = `${nextInfo.fullName}/${getMonthCalendarYear(state.year, nextInfo)} · ${nextInfo.stageLabel}`;
  const summary =
    autoNotes.length > 0 ? `${label} (${autoNotes.join('; ')}).` : label;

  let baseNext: GameState = {
    ...workingState,
    week: nextIdx,
    schools: nextSchools,
    news: addedNews.length > 0 ? [...addedNews, ...workingState.news].slice(0, 60) : workingState.news,
    lastSavedAt: new Date().toISOString(),
  };

  // No Modo Carnavalesco, avalia cumprimento da obrigação anual de enredo ao passar de Junho (mês 4 -> 5)
  if (
    baseNext.playerRole === 'carnavalesco' &&
    nextIdx >= 5 &&
    baseNext.carnavalescoCareer?.enredoObligation?.status === 'pending' &&
    baseNext.playerSchoolId
  ) {
    const pEnredo = baseNext.schools[baseNext.playerSchoolId]?.preparation.enredo ?? null;
    baseNext = evaluateCarnavalescoEnredoObligation(baseNext, pEnredo, {
      missedDeadline: !pEnredo,
    });
  }

  // Executa a movimentação mensal viva dos barracões da IA + Motor Binário + Mercado Mensal + Autocorreção
  const afterAiBarracao = runMonthlyAiBarracaoTick(baseNext, nextIdx);
  const afterBinaryAi = syncAllSchoolsAlegoriasByCarnavalesco(
    runMonthlyBinaryAiTick(afterAiBarracao, nextIdx)
  );
  const afterMidMarket = runMidSeasonMarketPressureAI(afterBinaryAi);
  const { nextState: afterHomeostasis } = runMathematicalHomeostasis(afterMidMarket, 'monthly');

  let finalState = syncPlayerCarnavalescoOwnership(afterHomeostasis);
  let finalSummary = summary;

  // Todo mês de Janeiro (mês 11): publica o Ranking Oficial dos Sambas-Enredo Mais Ouvidos no YouTube em TODAS as divisões!
  if (nextIdx === YOUTUBE_RANKING_MONTH) {
    const ytRes = publishJanuaryYoutubeSambaRankings(finalState);
    finalState = ytRes.nextState;
    if (ytRes.publishedNow && finalState.playerSchoolId && !finalState.directorMode) {
      const pEntry = getSchoolYoutubeRankingEntry(finalState, finalState.playerSchoolId);
      if (pEntry) {
        finalSummary = `${summary} · YouTube Janeiro: ${pEntry.schoolShortName} em ${pEntry.rank}º no ${pEntry.divisionShortName} (${formatYoutubeViews(pEntry.views)} plays)!`;
      }
    }
  }

  return {
    nextState: finalState,
    summary: finalSummary,
  };
}

/**
 * Avança diretamente mês a mês até Fevereiro (mês 12).
 * Se houver pendência obrigatória (enredo, segmentos ou samba) para o jogador, para no mês bloqueado.
 */
export function fastForwardToParadeMonth(state: GameState): GameState {
  let working = state;
  while (working.phase === 'preparation' && getMonthIndex(working) < 12) {
    const res = advancePreparationMonth(working);
    if (res.blocked) break;
    working = res.nextState;
  }
  return working;
}

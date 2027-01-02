/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Coins,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  Lock,
  LogOut,
  Menu,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  PlayCircle,
  Save,
  Scale,
  ScrollText,
  Sliders,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  CityId,
  CounselorSuggestionType,
  DivisionId,
  DivisionRegulation,
  EnredoOption,
  FormerPresidentOppositionActionType,
  GameState,
  LeagueId,
  MspbAcademyMethodology,
  PressDissatisfactionTone,
  Professional,
  STAFF_ROLE_LABELS,
  SambaCandidate,
  School,
} from './types/carnaval';
import { generateSambaCandidates, scaleEnredoBonus } from './data/enredos';
import { getDivisionOrderForCity } from './data/leagues';
import { generateStaffForNewSchool } from './data/professionals';
import {
  applyInflationToCost,
  ensureEconomyState,
  getEconomyState,
  getPriceIndex,
} from './engine/economy';
import {
  evaluateContractQuote,
  evaluateRenewalQuote,
  getStaffMarketHeat,
  respondToStaffPoachOffer,
} from './engine/market';
import {
  ensureMspbAcademiesState,
  poachRivalMspbApprentice,
  promoteMspbApprenticeToFirstCouple,
  releaseMspbApprenticeToMarket,
  runSchoolMspbIntensiveCamp,
  setSchoolMspbMethodology,
  upgradeSchoolMspbAcademy,
} from './engine/mspbAcademy';
import {
  ensureCarnavalescoGenerationState,
  hireEmergingCarnavalesco,
  sponsorEmergingCarnavalesco,
} from './engine/carnavalescoDossier';
import { formatCurrency } from './engine/scoring';
import {
  CARNAVAL_SCHEDULE,
  advancePreparationMonth,
  fastForwardToParadeMonth,
  formatMonthBadge,
  getCurrentMonthInfo,
  getMonthIndex,
} from './engine/calendar';
import { runMathematicalHomeostasis } from './engine/mathHomeostasis';
import {
  advanceToNextSeason,
  buildParadeOrderForDivision,
  createInitialGameState,
  finalizeSeasonToOffseason,
  startApuracaoPhase,
} from './engine/season';
import {
  PlayerBoardActionType,
  performPlayerCouncilOppositionAction,
  performPlayerSchoolBoardAction,
  sendCounselorSuggestionToAiPresident,
} from './engine/schoolBoard';
import {
  ensureCouncilsState,
  foundBreakawayLeague,
  getLeagueDisplayAcronym,
  hasPlayerSubmittedRegulationProposalThisSeason,
  holdLeaguePresidentElection,
  holdRegulationPlenary,
  holdViradaDeMesaPlenary,
  nominateLeaguePresidentCandidate,
  performPoliticalLobby,
  runCouncilElection,
  triggerImmediateAltaCupulaAiReaction,
  votePendingRegulationProposal,
} from './engine/council';
import {
  type PlayerHoldingAction,
  getDivisionHoldingMemberIds,
  performPlayerHoldingAction,
  runMonthlyHoldingPulseAI,
} from './engine/holding';
import {
  countActiveAltaCupulaRules,
  countConfiguredAltaCupulaRules,
  reapplyAltaCupulaToOpenApuracao,
  sanitizeAltaCupulaMod,
} from './engine/altaCupula';
import {
  ensureDivisionFundsState,
  paySchoolCaixinha,
  syncAllDivisionsCompensatoryRelegation,
  voteBroadcastContractPlenary,
} from './engine/leagueFund';
import {
  ensureSchoolsFinanceState,
  payoffBankLoan,
  respondToSponsorProposal,
  takeBankLoan,
  upgradeSchoolInfrastructure,
} from './engine/finance';
import {
  breakPatronTies,
  enforcePatronInvariants,
  ensurePatronsState,
  respondToPatronInvite,
} from './engine/patrons';
import { ensureAllSchoolsPresidentHistory } from './engine/presidentHistory';
import {
  type FileAppealParams,
  fileLeagueAppeal,
  generateCpuAppealsForDivision,
  generateCpuPressDissatisfactionForDivision,
  issuePlayerPressDissatisfaction,
  performDiplomacyAction,
  pruneLeagueAppeals,
  prunePressStatements,
  voteLeagueAppealPlenary,
} from './engine/appeals';
import {
  type CouncilElectionDecision,
  assignPlayerAsCarnavalesco,
  canCarnavalescoLeaveSchool,
  canSchoolRequestCarnavalescoRenewal,
  createPresidency,
  detachPlayerFromFormerPresidentSeat,
  ensureCareerState,
  evaluateCareerAfterSeason,
  evaluateCarnavalescoEnredoObligation,
  getEffectivePlayerRole,
  isPlayerInCouncilOpposition,
  resolveImpeachmentVote,
  resolvePlayerCouncilElection,
  resolveSchoolElection,
  respondToCarnavalescoRenewalOffer,
  updateCarnavalescoBarracaoPlan,
} from './engine/career';
import {
  ensureGenerationalMetadata,
  isExclusiveAtHomeSchool,
} from './engine/generationalLifecycle';
import {
  type PresidentDiplomacyAction,
  canPlayerActInDivision,
  getPlayerSchoolElectionCooldown,
  performPresidentDiplomacy,
  resolvePlayerComebackElection,
  syncAllSchoolsAlegoriasByCarnavalesco,
} from './engine/governance';
import {
  finalizeParadeDrawWindow,
  proposePlayerParadeSwap,
  respondToParadeSwapOffer,
} from './engine/paradeOrder';
import { chooseSambaByCarnavalDirector } from './engine/sambaDirector';
import {
  clearSavedGameState,
  deleteSaveSlot,
  exportSaveStateAsFile,
  getAutoSavePreference,
  listSaveSlotsAsync,
  listSaveSlotsSync,
  loadGameState,
  parseImportedSaveFile,
  renameSaveSlot,
  saveGameState,
  setActiveSavedGame,
  setAutoSavePreference,
} from './engine/storage';
import { getMonthBlockingReasons } from './engine/calendar';
import type { SaveSlotMeta } from './types/carnaval';
import { ensureCarnavalescoHistoriesState } from './engine/carnavalescoHistory';
import { ApuracaoView } from './components/ApuracaoView';
import { CarnavalescoHistoryModal } from './components/CarnavalescoHistoryModal';
import { CouncilView, type LeagueSubTab } from './components/CouncilView';
import { MarketView } from './components/MarketView';
import { SchoolCrest } from './components/SchoolCrest';
import { SchoolDashboard, type SchoolSubTab } from './components/SchoolDashboard';
import {
  SchoolQuickInspectModal,
  resolveSchoolIdFromDoubleClick,
} from './components/SchoolQuickInspectModal';
import { SchoolsDirectoryView } from './components/SchoolsDirectoryView';
import { type FoundSchoolInput } from './components/FoundSchoolModal';
import { SchoolSelectScreen } from './components/SchoolSelectScreen';
import { PreGameEditorModal } from './components/PreGameEditorModal';
import { TrophyRoomView } from './components/TrophyRoomView';
import { YoutubeSambaRankingView } from './components/YoutubeSambaRankingView';

type SidebarItemId =
  | 'school_overview'
  | 'school_enredo'
  | 'school_barracao'
  | 'school_finance'
  | 'market'
  | 'league_council'
  | 'league_regulation'
  | 'apuracao'
  | 'schools'
  | 'youtube'
  | 'trophies'
  | 'system_editor';

interface NavItemDef {
  id: SidebarItemId;
  label: string;
  icon: typeof LayoutDashboard;
  tab?: ActiveTab;
  schoolSubTab?: SchoolSubTab;
  leagueSubTab?: LeagueSubTab;
  action?: 'editor';
  hideForCarnavalesco?: boolean;
}

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'apoteose_sidebar_collapsed_v1';

const NAV_GROUPS: Array<{ title: string; items: NavItemDef[] }> = [
  {
    title: 'Minha Escola',
    items: [
      {
        id: 'school_overview',
        label: 'Painel Geral',
        icon: LayoutDashboard,
        tab: 'dashboard',
        schoolSubTab: 'overview',
      },
      {
        id: 'school_enredo',
        label: 'Enredo & Samba',
        icon: ScrollText,
        tab: 'dashboard',
        schoolSubTab: 'enredo',
      },
      {
        id: 'school_barracao',
        label: 'Barracão & Quadra',
        icon: Paintbrush,
        tab: 'dashboard',
        schoolSubTab: 'barracao',
      },
      {
        id: 'school_finance',
        label: 'Finanças & Infra',
        icon: Coins,
        tab: 'dashboard',
        schoolSubTab: 'finance',
        hideForCarnavalesco: true,
      },
      {
        id: 'market',
        label: 'Mercado',
        icon: Users,
        tab: 'market',
      },
    ],
  },
  {
    title: 'Liga & Competição',
    items: [
      {
        id: 'league_council',
        label: 'Plenárias & Cúpula',
        icon: Landmark,
        tab: 'council',
        leagueSubTab: 'holding',
      },
      {
        id: 'league_regulation',
        label: 'Regulamento',
        icon: Scale,
        tab: 'council',
        leagueSubTab: 'regulation',
      },
      {
        id: 'apuracao',
        label: 'Apuração',
        icon: ListOrdered,
        tab: 'apuracao',
      },
    ],
  },
  {
    title: 'Mídia & Acervo',
    items: [
      {
        id: 'schools',
        label: 'Escolas & Ligas',
        icon: Building2,
        tab: 'schools',
      },
      {
        id: 'youtube',
        label: 'YouTube Sambas',
        icon: PlayCircle,
        tab: 'youtube',
      },
      {
        id: 'trophies',
        label: 'Sala de Troféus',
        icon: Trophy,
        tab: 'trophies',
      },
    ],
  },
  {
    title: 'Sistema',
    items: [
      {
        id: 'system_editor',
        label: 'Editor & Mods',
        icon: Sliders,
        action: 'editor',
      },
    ],
  },
];

const NAV_ITEMS: NavItemDef[] = NAV_GROUPS.flatMap((g) => g.items);

const PHASE_LABELS: Record<GameState['phase'], string> = {
  preparation: 'Preparação',
  apuracao: 'Apuração ao Vivo',
  offseason: 'Entressafra · Conselho Arbitral',
};

export default function App() {
  const [state, setState] = useState<GameState>(() =>
    runMathematicalHomeostasis(
      syncAllSchoolsAlegoriasByCarnavalesco(
        ensureEconomyState(
          ensurePatronsState(
            ensureSchoolsFinanceState(
              ensureDivisionFundsState(ensureCareerState(ensureCouncilsState(createInitialGameState())))
            )
          )
        )
      ),
      'init'
    ).nextState
  );
  const [hydrated, setHydrated] = useState(false);
  const [hasExistingSave, setHasExistingSave] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => getAutoSavePreference());
  const [saveSlots, setSaveSlots] = useState<SaveSlotMeta[]>(() => listSaveSlotsSync());
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveNameDraft, setSaveNameDraft] = useState('');
  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const [showSelectScreen, setShowSelectScreen] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [schoolSubTab, setSchoolSubTab] = useState<SchoolSubTab>('overview');
  const [leagueSubTab, setLeagueSubTab] = useState<LeagueSubTab>('holding');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [collapsedTooltip, setCollapsedTooltip] = useState<{
    label: string;
    detail?: string;
    top: number;
  } | null>(null);
  const [inspectedSchoolId, setInspectedSchoolId] = useState<string | null>(null);
  const [quickInspectSchoolId, setQuickInspectSchoolId] = useState<string | null>(null);
  const [inspectedCarnavalescoId, setInspectedCarnavalescoId] = useState<string | null>(null);
  const [inGameEditorOpen, setInGameEditorOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const toggleSidebarCollapsed = useCallback(() => {
    setCollapsedTooltip(null);
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignora indisponibilidade de storage
      }
      return next;
    });
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const normalizeLoadedGameState = useCallback((raw: GameState): GameState => {
    const base = createInitialGameState();
    const REMOVED_SCHOOL_IDS = new Set(['sp_valenca_perus', 'sp_unidos_parque_bristol']);
    const LEGACY_FOUNDED_YEARS: Record<string, number> = {
      sp_so_vou: 1978,
      sp_leoes_zona_oeste: 1994,
      sp_primeira_aclimacao: 1975,
      sp_raizes_samba: 2016,
      sp_paulistano_gloria: 1957,
    };
    const hadRemovedSchools = Object.keys(raw.schools ?? {}).some((id) =>
      REMOVED_SCHOOL_IDS.has(id)
    );

    const mergedDivisions = { ...base.divisions };
    for (const [divId, div] of Object.entries(raw.divisions ?? {})) {
      const key = divId as DivisionId;
      const baseDiv = base.divisions[key];
      const cleanedParadeOrder = Array.isArray(div.paradeOrder)
        ? div.paradeOrder.filter((id) => !REMOVED_SCHOOL_IDS.has(id))
        : (baseDiv?.paradeOrder ?? []);
      mergedDivisions[key] = baseDiv
        ? {
            ...baseDiv,
            ...div,
            paradeOrder: cleanedParadeOrder,
            regulation: { ...baseDiv.regulation, ...(div.regulation ?? {}) },
          }
        : {
            ...div,
            paradeOrder: cleanedParadeOrder,
          };
    }

    if (
      hadRemovedSchools &&
      mergedDivisions.SP_BAIRROS_2 &&
      mergedDivisions.SP_BAIRROS_2.regulation.targetSchoolCount === 18
    ) {
      mergedDivisions.SP_BAIRROS_2 = {
        ...mergedDivisions.SP_BAIRROS_2,
        regulation: {
          ...mergedDivisions.SP_BAIRROS_2.regulation,
          targetSchoolCount: base.divisions.SP_BAIRROS_2.regulation.targetSchoolCount,
        },
      };
    }

    const mergedSchools: Record<string, School> = {};
    for (const [sId, s] of Object.entries(raw.schools ?? {})) {
      if (REMOVED_SCHOOL_IDS.has(sId)) continue;
      const baseSchool = base.schools[sId];
      const basePrep: Partial<School['preparation']> = baseSchool?.preparation ?? {};
      const rawPrep: Partial<School['preparation']> = s.preparation ?? {};
      const isLegacyAlegria = sId === 'rj_alegria_zs';
      const isLegacyPaulistanoGloria = sId === 'sp_paulistano_gloria';
      const migratedName =
        isLegacyAlegria && s.name === 'Alegria da Zona Sul' && baseSchool
          ? baseSchool.name
          : isLegacyPaulistanoGloria && s.name === 'Paulistano da Glória' && baseSchool
            ? baseSchool.name
            : s.name;
      const migratedShortName =
        isLegacyAlegria && s.shortName === 'Alegria Z. Sul' && baseSchool
          ? baseSchool.shortName
          : isLegacyPaulistanoGloria && s.shortName === 'Paulistano Glória' && baseSchool
            ? baseSchool.shortName
            : s.shortName;
      const migratedFoundedYear =
        baseSchool && LEGACY_FOUNDED_YEARS[sId] === s.foundedYear
          ? baseSchool.foundedYear
          : s.foundedYear;
      const isLegacyPaulistanoColors =
        isLegacyPaulistanoGloria &&
        Array.isArray(s.colors) &&
        s.colors.length === 3 &&
        s.colors[0] === '#0052A5' &&
        s.colors[1] === '#FFFFFF' &&
        s.colors[2] === '#D4AF37';
      const migratedColors =
        isLegacyPaulistanoColors && baseSchool ? baseSchool.colors : s.colors;
      const hasOfficialLocalCrest = Boolean(
        baseSchool?.emblemUrl && baseSchool.emblemUrl.startsWith('/assets/aistudio/')
      );
      const isCustomUploadedCrest =
        typeof s.emblemUrl === 'string' && s.emblemUrl.startsWith('data:');
      const resolvedEmblemUrl =
        hasOfficialLocalCrest && !isCustomUploadedCrest
          ? baseSchool?.emblemUrl
          : s.emblemUrl || baseSchool?.emblemUrl;
      mergedSchools[sId] = {
        ...(baseSchool ?? {}),
        ...s,
        name: migratedName,
        shortName: migratedShortName,
        foundedYear: migratedFoundedYear,
        colors: migratedColors,
        emblemUrl: resolvedEmblemUrl,
        rivals: (Array.isArray(s.rivals) ? s.rivals : (baseSchool?.rivals ?? [])).filter(
          (id) => !REMOVED_SCHOOL_IDS.has(id)
        ),
        preparation: {
          enredo: rawPrep.enredo ?? basePrep.enredo ?? null,
          samba: rawPrep.samba ?? basePrep.samba ?? null,
          sambaCandidates: Array.isArray(rawPrep.sambaCandidates)
            ? rawPrep.sambaCandidates
            : (basePrep.sambaCandidates ?? []),
          alegoriasProgress: rawPrep.alegoriasProgress ?? basePrep.alegoriasProgress ?? 0,
          fantasiasProgress: rawPrep.fantasiasProgress ?? basePrep.fantasiasProgress ?? 0,
          ensaiosCount: rawPrep.ensaiosCount ?? basePrep.ensaiosCount ?? 0,
          investimentoBarracao: rawPrep.investimentoBarracao ?? basePrep.investimentoBarracao ?? 0,
          patrocinioRecebido: rawPrep.patrocinioRecebido ?? basePrep.patrocinioRecebido ?? 0,
          ...basePrep,
          ...rawPrep,
        },
      };
    }

    // Incorpora novas escolas e divisões adicionadas em atualizações sem sobrescrever escolas já existentes no save
    const newlyAddedSchoolIds = new Set<string>();
    for (const [sId, baseSchool] of Object.entries(base.schools)) {
      if (!mergedSchools[sId]) {
        mergedSchools[sId] = structuredClone(baseSchool);
        newlyAddedSchoolIds.add(sId);
      }
    }

    // Em saves ainda na 1ª temporada (antes de qualquer apuração), move Unidos da Ponte para a Série Ouro
    const isFreshInitialSave =
      raw.year === base.year &&
      raw.phase === 'preparation' &&
      (!Array.isArray(raw.history) || raw.history.length === 0);
    if (isFreshInitialSave && mergedSchools.rj_unidos_ponte?.divisionId === 'RJ_BRONZE') {
      const basePonte = base.schools.rj_unidos_ponte;
      mergedSchools.rj_unidos_ponte = {
        ...mergedSchools.rj_unidos_ponte,
        divisionId: 'RJ_OURO',
        prestige: Math.max(mergedSchools.rj_unidos_ponte.prestige, basePonte?.prestige ?? 65),
        community: Math.max(mergedSchools.rj_unidos_ponte.community, basePonte?.community ?? 73),
        annualRevenue: Math.max(
          mergedSchools.rj_unidos_ponte.annualRevenue,
          basePonte?.annualRevenue ?? mergedSchools.rj_unidos_ponte.annualRevenue
        ),
        budget: Math.max(
          mergedSchools.rj_unidos_ponte.budget,
          basePonte?.budget ?? mergedSchools.rj_unidos_ponte.budget
        ),
      };
      if (mergedDivisions.RJ_BRONZE) {
        mergedDivisions.RJ_BRONZE = {
          ...mergedDivisions.RJ_BRONZE,
          paradeOrder: mergedDivisions.RJ_BRONZE.paradeOrder.filter((id) => id !== 'rj_unidos_ponte'),
          regulation: {
            ...mergedDivisions.RJ_BRONZE.regulation,
            targetSchoolCount: base.divisions.RJ_BRONZE.regulation.targetSchoolCount,
          },
        };
      }
      if (mergedDivisions.RJ_OURO) {
        const ouroOrder = mergedDivisions.RJ_OURO.paradeOrder.includes('rj_unidos_ponte')
          ? mergedDivisions.RJ_OURO.paradeOrder
          : [...mergedDivisions.RJ_OURO.paradeOrder, 'rj_unidos_ponte'];
        mergedDivisions.RJ_OURO = {
          ...mergedDivisions.RJ_OURO,
          paradeOrder: ouroOrder,
          regulation: {
            ...mergedDivisions.RJ_OURO.regulation,
            targetSchoolCount: base.divisions.RJ_OURO.regulation.targetSchoolCount,
          },
        };
      }
    }

    const mergedProfessionals: Record<string, Professional> =
      raw.professionals && typeof raw.professionals === 'object'
        ? { ...raw.professionals }
        : { ...base.professionals };
    for (const [pId, pro] of Object.entries(mergedProfessionals)) {
      if (pro.schoolId && REMOVED_SCHOOL_IDS.has(pro.schoolId)) {
        delete mergedProfessionals[pId];
      }
    }
    if (newlyAddedSchoolIds.size > 0) {
      for (const [pId, basePro] of Object.entries(base.professionals)) {
        if (!mergedProfessionals[pId] && basePro.schoolId && newlyAddedSchoolIds.has(basePro.schoolId)) {
          mergedProfessionals[pId] = structuredClone(basePro);
        }
      }
      const touchedDivs = new Set<DivisionId>();
      for (const newSchoolId of newlyAddedSchoolIds) {
        const sc = mergedSchools[newSchoolId];
        if (!sc) continue;
        const div = mergedDivisions[sc.divisionId];
        if (!div) continue;
        if (!div.paradeOrder.includes(newSchoolId)) {
          mergedDivisions[sc.divisionId] = {
            ...div,
            paradeOrder: [...div.paradeOrder, newSchoolId],
          };
        }
        touchedDivs.add(sc.divisionId);
      }
      for (const divId of touchedDivs) {
        const div = mergedDivisions[divId];
        const baseDiv = base.divisions[divId];
        if (!div || !baseDiv) continue;
        mergedDivisions[divId] = {
          ...div,
          regulation: {
            ...div.regulation,
            targetSchoolCount: Math.max(
              div.regulation.targetSchoolCount,
              baseDiv.regulation.targetSchoolCount
            ),
            paradeNights:
              div.regulation.paradeNights >= baseDiv.regulation.paradeNights
                ? div.regulation.paradeNights
                : baseDiv.regulation.paradeNights,
          },
        };
      }
    }
    for (const [pId, basePro] of Object.entries(base.professionals)) {
      if (!mergedProfessionals[pId] && basePro.schoolId === null && pId.startsWith('real_fa_')) {
        mergedProfessionals[pId] = structuredClone(basePro);
      }
    }
    const isLegacyPreGenerationalSave =
      raw.rejectedStaffOffers === undefined && raw.aiDiplomacyLog === undefined;
    if (isLegacyPreGenerationalSave && !mergedProfessionals.pro_neguinho && base.professionals.pro_neguinho) {
      mergedProfessionals.pro_neguinho = {
        ...structuredClone(base.professionals.pro_neguinho),
        fixedRetirementYear: undefined,
      };
    }

    const cleanedCurrentResults: GameState['currentResults'] = {};
    for (const [divId, results] of Object.entries(raw.currentResults ?? {})) {
      if (!Array.isArray(results)) continue;
      cleanedCurrentResults[divId as DivisionId] = results.filter(
        (res) => !REMOVED_SCHOOL_IDS.has(res.schoolId)
      );
    }

    const cleanedAltaCupulaMod = raw.altaCupulaMod
      ? {
          ...raw.altaCupulaMod,
          divisions: Object.fromEntries(
            Object.entries(raw.altaCupulaMod.divisions ?? {}).map(([divId, cfg]) => [
              divId,
              cfg
                ? {
                    ...cfg,
                    relegationShield: {
                      ...cfg.relegationShield,
                      schoolIds: (cfg.relegationShield?.schoolIds ?? []).filter(
                        (id) => !REMOVED_SCHOOL_IDS.has(id)
                      ),
                    },
                    topSixRotation: {
                      ...cfg.topSixRotation,
                      schoolIds: (cfg.topSixRotation?.schoolIds ?? []).filter(
                        (id) => !REMOVED_SCHOOL_IDS.has(id)
                      ),
                    },
                  }
                : cfg,
            ])
          ),
        }
      : undefined;

    const hydratedRaw: GameState = {
      ...base,
      ...raw,
      version: 1,
      year: typeof raw.year === 'number' && Number.isFinite(raw.year) ? raw.year : base.year,
      week: typeof raw.week === 'number' && Number.isFinite(raw.week) ? raw.week : 1,
      phase:
        raw.phase === 'preparation' || raw.phase === 'apuracao' || raw.phase === 'offseason'
          ? raw.phase
          : 'preparation',
      selectedCity: raw.selectedCity === 'SP' ? 'SP' : 'RJ',
      selectedDivisionId:
        raw.selectedDivisionId && mergedDivisions[raw.selectedDivisionId]
          ? raw.selectedDivisionId
          : raw.selectedCity === 'SP'
            ? 'SP_ESPECIAL'
            : 'RJ_ESPECIAL',
      leagues: { ...base.leagues, ...(raw.leagues ?? {}) },
      divisions: mergedDivisions,
      schools: mergedSchools,
      professionals: mergedProfessionals,
      currentResults: cleanedCurrentResults,
      ...(cleanedAltaCupulaMod ? { altaCupulaMod: cleanedAltaCupulaMod } : {}),
      history: Array.isArray(raw.history) ? raw.history : [],
      news: Array.isArray(raw.news) ? raw.news : [],
      interLeagueAccords: Array.isArray(raw.interLeagueAccords) ? raw.interLeagueAccords : [],
      terminatedBroadcastContracts: Array.isArray(raw.terminatedBroadcastContracts)
        ? raw.terminatedBroadcastContracts
        : [],
      paradeDrawEvents:
        raw.paradeDrawEvents && typeof raw.paradeDrawEvents === 'object'
          ? raw.paradeDrawEvents
          : {},
      electionCooldowns: Array.isArray(raw.electionCooldowns) ? raw.electionCooldowns : [],
      changeLog: Array.isArray(raw.changeLog) ? raw.changeLog : [],
      playerSchoolId:
        raw.playerSchoolId && mergedSchools[raw.playerSchoolId] ? raw.playerSchoolId : null,
    };

    const normalizedBase = ensureCarnavalescoHistoriesState(
      runMathematicalHomeostasis(
        syncAllDivisionsCompensatoryRelegation(
          syncAllSchoolsAlegoriasByCarnavalesco(
            ensureEconomyState(
              ensurePatronsState(
                ensureSchoolsFinanceState(
                  ensureDivisionFundsState(ensureCareerState(ensureCouncilsState(hydratedRaw)))
                )
              )
            )
          ),
          { emitNews: false }
        ),
        'hydrate'
      ).nextState
    );

    const preNormalized = ensureCarnavalescoGenerationState(
      ensureMspbAcademiesState(normalizedBase)
    );
    const withAcademiesAndGen = sanitizeAltaCupulaMod(
      enforcePatronInvariants({
        ...preNormalized,
        schools: ensureAllSchoolsPresidentHistory(
          preNormalized.schools,
          preNormalized.year,
          preNormalized.changeLog,
          preNormalized.playerSchoolId,
          !preNormalized.directorMode &&
            preNormalized.playerRole !== 'carnavalesco' &&
            !preNormalized.presidency?.councilOppositionMode
        ),
      })
    );

    return ensureGenerationalMetadata({
      ...withAcademiesAndGen,
      rejectedStaffOffers:
        raw.rejectedStaffOffers && typeof raw.rejectedStaffOffers === 'object'
          ? raw.rejectedStaffOffers
          : {},
      aiDiplomacyLog: Array.isArray(raw.aiDiplomacyLog) ? raw.aiDiplomacyLog : [],
      usedPlenarySpeechHashes: Array.isArray(raw.usedPlenarySpeechHashes)
        ? raw.usedPlenarySpeechHashes
        : [],
      appeals: pruneLeagueAppeals(
        normalizedBase.appeals,
        normalizedBase.year,
        normalizedBase.week,
        normalizedBase.phase
      ),
      pressStatements: prunePressStatements(
        normalizedBase.pressStatements,
        normalizedBase.year,
        normalizedBase.week,
        normalizedBase.phase
      ),
    });
  }, []);

  // Carrega progresso salvo (IndexedDB / LocalStorage) e sincroniza lista de slots
  useEffect(() => {
    let active = true;
    Promise.all([
      loadGameState().catch(() => null),
      listSaveSlotsAsync().catch(() => listSaveSlotsSync()),
    ]).then(([saved, syncedSlots]) => {
      if (!active) return;
      setSaveSlots(syncedSlots);
      if (saved) {
        try {
          const normalized = normalizeLoadedGameState(saved);
          setState(normalized);
          const alreadyStarted = Boolean(normalized.playerSchoolId);
          setHasExistingSave(alreadyStarted);
          setShowSelectScreen(!alreadyStarted);
        } catch {
          // Mantém estado inicial caso o último save esteja corrompido
        }
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [normalizeLoadedGameState]);

  // Autosave após hidratação (somente quando o modo automático estiver ativado)
  useEffect(() => {
    if (!hydrated || !autoSaveEnabled) return;
    if (!state.playerSchoolId) return;
    const handle = window.setTimeout(() => {
      void saveGameState(state, undefined, undefined, { isAutoSave: true }).then(() => {
        setSaveSlots(listSaveSlotsSync());
      });
    }, 350);
    return () => window.clearTimeout(handle);
  }, [state, hydrated, autoSaveEnabled]);

  const handleSelectSchool = (
    schoolId: string,
    role: 'president' | 'carnavalesco',
    playerName?: string
  ) => {
    const trimmedName = playerName?.trim() ?? '';
    let comebackWin: {
      message: string;
      electionCooldowns: GameState['electionCooldowns'];
      news: GameState['news'];
    } | null = null;

    if (role === 'president' && state.playerSchoolId !== schoolId) {
      const cd = getPlayerSchoolElectionCooldown(state, schoolId);
      if (cd.blocked && cd.record) {
        const sName = state.schools[schoolId]?.shortName ?? cd.record.schoolName;
        notify(
          `Quarentena eleitoral: após perder eleição na ${sName}, você só poderá concorrer novamente em ${cd.record.eligibleYear} (faltam ${cd.yearsRemaining} ano${cd.yearsRemaining > 1 ? 's' : ''}).`
        );
        return;
      }
      if (cd.requiresComebackElection) {
        const elec = resolvePlayerComebackElection(state, schoolId, trimmedName || undefined);
        if (!elec.won) {
          setState(elec.nextState);
          notify(elec.message);
          return;
        }
        comebackWin = {
          message: elec.message,
          electionCooldowns: elec.nextState.electionCooldowns,
          news: elec.nextState.news,
        };
      }
    }

    setState((prev) => {
      const target = prev.schools[schoolId];
      if (!target) return prev;
      const div = prev.divisions[target.divisionId];
      const nextSchools =
        prev.playerSchoolId && prev.playerSchoolId !== schoolId
          ? detachPlayerFromFormerPresidentSeat(prev.schools, prev.playerSchoolId)
          : { ...prev.schools };

      // Se é primeira escolha / troca na fase de preparação e ainda está com prep auto da CPU,
      // libera enredo/samba/barracão com um avanço inicial confortável para o jogador comandar!
      if (prev.phase === 'preparation' && prev.playerSchoolId !== schoolId) {
        const earlyCycle = getMonthIndex(prev) < 6;
        nextSchools[schoolId] = {
          ...target,
          preparation: {
            enredo: null,
            samba: null,
            sambaCandidates: generateSambaCandidates(schoolId, prev.year, target.community, div.tier),
            alegoriasProgress: earlyCycle ? 0 : 40,
            fantasiasProgress: earlyCycle ? 0 : 40,
            ensaiosCount: earlyCycle ? 0 : 3,
            investimentoBarracao: 0,
            patrocinioRecebido: 0,
          },
        };
      }

      const withSchools: GameState = { ...prev, schools: nextSchools };

      if (role === 'carnavalesco') {
        return ensureCarnavalescoHistoriesState(
          syncAllSchoolsAlegoriasByCarnavalesco(
            assignPlayerAsCarnavalesco(withSchools, schoolId, trimmedName || undefined)
          )
        );
      }

      const currentTarget = nextSchools[schoolId];
      const previousPresident = currentTarget.presidentName;
      const hasCustomPresident = trimmedName.length > 0;
      const presidency = createPresidency(schoolId, prev.year);

      if (hasCustomPresident) {
        nextSchools[schoolId] = {
          ...currentTarget,
          presidentName: trimmedName,
          presidentTermStartYear: presidency.termStartYear,
          presidentTermEndYear: presidency.termEndYear,
        };
      }

      const nextChangeLog =
        hasCustomPresident && previousPresident && previousPresident !== trimmedName
          ? [
              {
                id: `chg_pres_player_${prev.year}_${schoolId}_${Date.now()}`,
                year: prev.year,
                city: target.city,
                divisionId: target.divisionId,
                schoolId,
                schoolName: target.shortName,
                type: 'president' as const,
                reason: 'election' as const,
                previousName: previousPresident,
                newName: trimmedName,
                summary: `Posse presidencial: ${trimmedName} assumiu a presidência no lugar de ${previousPresident}.`,
              },
              ...(prev.changeLog ?? []),
            ].slice(0, 500)
          : prev.changeLog;

      return syncAllSchoolsAlegoriasByCarnavalesco({
        ...withSchools,
        schools: nextSchools,
        changeLog: nextChangeLog,
        electionCooldowns: comebackWin ? comebackWin.electionCooldowns : prev.electionCooldowns,
        news: comebackWin ? comebackWin.news : prev.news,
        playerSchoolId: schoolId,
        playerRole: 'president',
        directorMode: false,
        presidency,
        carnavalescoCareer: null,
        selectedCity: target.city,
        selectedDivisionId: target.divisionId,
      });
    });
    setHasExistingSave(true);
    setShowSelectScreen(false);
    setActiveTab('dashboard');
    const shortName = state.schools[schoolId]?.shortName ?? 'escola';
    notify(
      comebackWin
        ? comebackWin.message
        : role === 'carnavalesco'
          ? `Contrato assinado! Você é o(a) novo(a) carnavalesco(a) da ${shortName}.`
          : trimmedName
            ? `${trimmedName} assumiu a presidência da ${shortName} (mandato ${state.year}–${state.year + 2}).`
            : `Você assumiu a presidência da ${shortName} (mandato ${state.year}–${state.year + 2}).`
    );
  };

  const handleFoundSchool = (input: FoundSchoolInput) => {
    const cityOrder = getDivisionOrderForCity(input.city);
    const entryDivisionId = cityOrder[cityOrder.length - 1];

    setState((prev) => {
      const div = prev.divisions[entryDivisionId];
      if (!div) return prev;

      const slug = input.shortName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 18);
      const schoolId = `custom_${input.city.toLowerCase()}_${slug || 'escola'}_${Date.now()}`;

      const tierStats: Record<number, { prestige: number; community: number; moral: number }> = {
        1: { prestige: 76, community: 78, moral: 58 },
        2: { prestige: 66, community: 70, moral: 52 },
        3: { prestige: 57, community: 64, moral: 46 },
        4: { prestige: 50, community: 58, moral: 42 },
        5: { prestige: 45, community: 54, moral: 38 },
        6: { prestige: 42, community: 52, moral: 36 },
      };
      const base = tierStats[div.tier] ?? { prestige: 40, community: 50, moral: 35 };
      const annualRevenue = Math.round((div.baseBudget * 0.9) / 1000) * 1000;
      const presidency = createPresidency(schoolId, prev.year);
      const cleanPlayerName = input.playerName?.trim() ?? '';
      const founderPresidentName =
        input.role === 'president' && cleanPlayerName
          ? cleanPlayerName
          : `Fundação ${input.shortName}`;

      const newSchool: School = {
        id: schoolId,
        name: input.name,
        shortName: input.shortName,
        city: input.city,
        divisionId: entryDivisionId,
        neighborhood: input.neighborhood,
        foundedYear: prev.year,
        nickname: input.nickname,
        colors: input.colors,
        motif: input.motif,
        ...(input.emblemUrl ? { emblemUrl: input.emblemUrl } : {}),
        prestige: base.prestige,
        community: base.community,
        politicalInfluence: base.moral,
        presidentName: founderPresidentName,
        presidentTermStartYear: presidency.termStartYear,
        presidentTermEndYear: presidency.termEndYear,
        budget: annualRevenue,
        annualRevenue,
        historicalTitles: 0,
        accessTitles: 0,
        rivals: [],
        lastRank: 0,
        lastSeasonMovement: 'promoted',
        preparation: {
          enredo: null,
          samba: null,
          sambaCandidates: generateSambaCandidates(schoolId, prev.year, base.community, div.tier),
          alegoriasProgress: getMonthIndex(prev) < 6 ? 0 : 40,
          fantasiasProgress: getMonthIndex(prev) < 6 ? 0 : 40,
          ensaiosCount: getMonthIndex(prev) < 6 ? 0 : 3,
          investimentoBarracao: 0,
          patrocinioRecebido: 0,
        },
        enredoHistory: [],
      };

      const nextSchools = { ...prev.schools, [schoolId]: newSchool };
      const countInDiv = Object.values(nextSchools).filter(
        (s) => s.divisionId === div.id
      ).length;
      const updatedDiv = {
        ...div,
        regulation: {
          ...div.regulation,
          targetSchoolCount: Math.max(div.regulation.targetSchoolCount, countInDiv),
        },
      };
      updatedDiv.paradeOrder = buildParadeOrderForDivision(updatedDiv, nextSchools);

      const newStaff = generateStaffForNewSchool(newSchool, updatedDiv);
      const nextProfessionals = { ...prev.professionals, ...newStaff };

      const foundedLeagueAcronym = getLeagueDisplayAcronym(prev, div.leagueId);
      const foundedNews = {
        id: `news_founded_${prev.year}_${schoolId}`,
        year: prev.year,
        city: input.city,
        type: 'regulation' as const,
        headline: `Nova escola fundada: ${input.name} estreia no ${div.shortName}!`,
        detail: `Com sede em ${input.neighborhood}, a ${input.shortName} foi filiada à ${foundedLeagueAcronym} e abrirá os desfiles de ${prev.year}.`,
      };

      const baseNext: GameState = {
        ...prev,
        schools: nextSchools,
        divisions: { ...prev.divisions, [div.id]: updatedDiv },
        professionals: nextProfessionals,
        news: [foundedNews, ...prev.news].slice(0, 60),
        changeLog: [
          {
            id: `chg_found_${prev.year}_${schoolId}`,
            year: prev.year,
            city: input.city,
            divisionId: div.id,
            schoolId,
            schoolName: input.shortName,
            type: 'division' as const,
            reason: 'promoted' as const,
            newName: div.shortName,
            summary: `Fundação oficial em ${input.neighborhood} e filiação ao ${div.shortName} (${foundedLeagueAcronym}).`,
          },
          ...(prev.changeLog ?? []),
        ].slice(0, 500),
        selectedCity: input.city,
        selectedDivisionId: div.id,
        lastSavedAt: new Date().toISOString(),
      };

      if (input.role === 'carnavalesco') {
        return ensureCarnavalescoHistoriesState(
          ensureDivisionFundsState(
            ensureCouncilsState(
              assignPlayerAsCarnavalesco(baseNext, schoolId, cleanPlayerName || undefined)
            )
          )
        );
      }

      return ensureDivisionFundsState(
        ensureCouncilsState({
          ...baseNext,
          playerSchoolId: schoolId,
          playerRole: 'president',
          directorMode: false,
          presidency,
          carnavalescoCareer: null,
        })
      );
    });

    setHasExistingSave(true);
    setShowSelectScreen(false);
    setActiveTab('dashboard');
    notify(
      `${input.shortName} fundada com sucesso! Estreia confirmada no ${state.divisions[entryDivisionId]?.name ?? 'Grupo de Avaliação'}.`
    );
  };

  const isBlockedAsCounselor = () => {
    if (!state.directorMode && isPlayerInCouncilOpposition(state)) {
      notify(
        'Em mandato de Conselheiro Deliberativo, apenas o Presidente executivo executa funções executivas. Envie sugestões formais na aba Diretoria.'
      );
      return true;
    }
    return false;
  };

  const handleChooseEnredo = (schoolId: string, enredo: EnredoOption) => {
    if (isBlockedAsCounselor()) return;
    setState((prev) => {
      const s = prev.schools[schoolId];
      if (!s) return prev;
      const div = prev.divisions[s.divisionId];
      const prevBonus = s.preparation.patrocinioRecebido;
      const newBonus = scaleEnredoBonus(enredo, div.tier);
      const diff = newBonus - prevBonus;
      const prevPrestigeDelta = s.preparation.enredo?.prestigeDelta ?? 0;
      const prestigeDiff = enredo.prestigeDelta - prevPrestigeDelta;
      const updatedSambaCandidates =
        s.preparation.samba === null
          ? generateSambaCandidates(schoolId, prev.year, s.community, div.tier, 0, enredo)
          : s.preparation.sambaCandidates;
      const effectiveRole = getEffectivePlayerRole(prev);
      const isPresidentOverride =
        effectiveRole === 'president' && prev.playerSchoolId === schoolId;
      const prevImposed = s.preparation.enredoImposedBy;
      const overrodeCarn = isPresidentOverride && prevImposed?.role === 'carnavalesco';
      const origCarnTitle = overrodeCarn
        ? s.preparation.enredo?.title
        : prevImposed?.originalCarnavalescoTitle;
      const presName = s.presidentName?.trim() || 'Presidência';

      const nextEnredoImposedBy = isPresidentOverride
        ? {
            role: 'president' as const,
            authorName: presName,
            overrodeCarnavalesco: Boolean(overrodeCarn || origCarnTitle),
            originalCarnavalescoTitle: origCarnTitle,
            rationale: overrodeCarn
              ? `Presidência (${presName}) impôs Enredo próprio, sobrepondo o tema autoral "${origCarnTitle}" concebido por ${prevImposed?.authorName ?? 'o carnavalesco'}.`
              : `Enredo próprio imposto diretamente pela Presidência (${presName}).`,
          }
        : prevImposed;

      const addedNews =
        overrodeCarn && origCarnTitle
          ? [
              {
                id: `news_enr_pres_${prev.year}_${schoolId}_${Date.now()}`,
                year: prev.year,
                city: s.city,
                type: 'regulation' as const,
                headline: `Presidência da ${s.shortName} impõe Enredo próprio: "${enredo.title}"`,
                detail: `${presName} interveio no projeto artístico e vetou o enredo autoral "${origCarnTitle}" de ${prevImposed?.authorName ?? 'seu carnavalesco'}.`,
              },
            ]
          : [];

      const nextState: GameState = {
        ...prev,
        schools: {
          ...prev.schools,
          [schoolId]: {
            ...s,
            budget: s.budget + diff,
            prestige: Math.max(20, Math.min(99, s.prestige + prestigeDiff)),
            preparation: {
              ...s.preparation,
              enredo,
              enredoImposedBy: nextEnredoImposedBy,
              patrocinioRecebido: newBonus,
              sambaCandidates: updatedSambaCandidates,
            },
          },
        },
        news: addedNews.length > 0 ? [...addedNews, ...prev.news].slice(0, 60) : prev.news,
      };
      if (effectiveRole === 'carnavalesco' && prev.playerSchoolId === schoolId) {
        return evaluateCarnavalescoEnredoObligation(nextState, enredo);
      }
      return nextState;
    });
    notify(`Enredo oficial definido: "${enredo.title}".`);
  };

  const handleChooseSamba = (schoolId: string, samba: SambaCandidate) => {
    if (getEffectivePlayerRole(state) === 'carnavalesco') {
      notify(
        'No modo Carnavalesco, apenas o Presidente ou o Diretor de Carnaval escolhem o samba-enredo oficial. Você pode recomendar uma parceria no painel.'
      );
      return;
    }
    if (isBlockedAsCounselor()) return;
    setState((prev) => {
      const s = prev.schools[schoolId];
      if (!s) return prev;
      const priceIdx = getPriceIndex(prev);
      const prevCost = s.preparation.samba
        ? applyInflationToCost(s.preparation.samba.custoApoio, priceIdx, 1000)
        : 0;
      const nextCost = applyInflationToCost(samba.custoApoio, priceIdx, 1000);
      const diff = nextCost - prevCost;
      return {
        ...prev,
        schools: {
          ...prev.schools,
          [schoolId]: {
            ...s,
            budget: s.budget - diff,
            preparation: {
              ...s.preparation,
              samba,
              sambaChosenByDirector: undefined,
            },
          },
        },
      };
    });
    notify('Samba-enredo campeão consagrado na quadra!');
  };

  const handleDelegateSambaToDirector = (schoolId: string) => {
    if (getEffectivePlayerRole(state) === 'carnavalesco') {
      notify('No modo Carnavalesco, o Diretor de Carnaval decide automaticamente em Outubro.');
      return;
    }
    if (isBlockedAsCounselor()) return;
    const targetSchool = state.schools[schoolId];
    if (!targetSchool) return;
    const div = state.divisions[targetSchool.divisionId];
    const priceIdx = getPriceIndex(state);
    const decision = chooseSambaByCarnavalDirector({
      school: targetSchool,
      division: div,
      year: state.year,
      candidates: targetSchool.preparation.sambaCandidates,
      enredo: targetSchool.preparation.enredo,
      professionals: state.professionals,
      priceIndex: priceIdx,
      isAutomatic: false,
    });
    if (!decision) {
      notify('Nenhuma parceria finalista disponível para avaliação do Diretor de Carnaval.');
      return;
    }
    setState((prev) => {
      const s = prev.schools[schoolId];
      if (!s) return prev;
      const prevCost = s.preparation.samba
        ? applyInflationToCost(s.preparation.samba.custoApoio, priceIdx, 1000)
        : 0;
      const diff = decision.supportCost - prevCost;
      return {
        ...prev,
        schools: {
          ...prev.schools,
          [schoolId]: {
            ...s,
            budget: s.budget - diff,
            preparation: {
              ...s.preparation,
              samba: decision.chosen,
              sambaChosenByDirector: {
                directorName: decision.directorName,
                directorOverall: decision.directorOverall,
                isInterim: decision.isInterim,
                rationale: decision.rationale,
                isAutomatic: false,
              },
            },
          },
        },
        news: [
          {
            id: `news_samba_delegate_${prev.year}_${schoolId}_${Date.now()}`,
            year: prev.year,
            city: s.city,
            type: 'regulation' as const,
            headline: decision.headline,
            detail: decision.detail,
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
    notify(`${decision.directorName} escolheu "${decision.chosen.composers}" como samba oficial!`);
  };

  const handleRerollSamba = (schoolId: string) => {
    if (getEffectivePlayerRole(state) === 'carnavalesco') {
      notify('Apenas o Presidente ou o Diretor de Carnaval conduzem a final de samba-enredo.');
      return;
    }
    if (isBlockedAsCounselor()) return;
    setState((prev) => {
      const s = prev.schools[schoolId];
      if (!s) return prev;
      const div = prev.divisions[s.divisionId];
      const seedOffset = Date.now() % 10000;
      return {
        ...prev,
        schools: {
          ...prev.schools,
          [schoolId]: {
            ...s,
            preparation: {
              ...s.preparation,
              samba: null,
              sambaChosenByDirector: undefined,
              sambaCandidates: generateSambaCandidates(
                schoolId,
                prev.year,
                s.community,
                div.tier,
                seedOffset,
                s.preparation.enredo
              ),
            },
          },
        },
      };
    });
    notify('Novas 3 parcerias inscritas na final de samba.');
  };

  const handleInvestBarracao = (
    schoolId: string,
    target: 'alegorias' | 'fantasias',
    amount: number,
    progressGain: number
  ) => {
    if (isBlockedAsCounselor()) return;
    if (getEffectivePlayerRole(state) === 'president') {
      notify(
        'No modo Presidente, somente o carnavalesco contratado cuida do desenvolvimento do barracão.'
      );
      return;
    }
    const crisis = state.schools[schoolId]?.financialCrisis;
    const effectiveGain = crisis
      ? Math.max(3, Math.round(progressGain * (1 - crisis.barracaoDelayPct / 100)))
      : progressGain;

    setState((prev) => {
      const s = prev.schools[schoolId];
      if (!s) return prev;
      const prep = s.preparation;
      const gain = s.financialCrisis
        ? Math.max(3, Math.round(progressGain * (1 - s.financialCrisis.barracaoDelayPct / 100)))
        : progressGain;
      const nextAleg =
        target === 'alegorias' ? Math.min(100, prep.alegoriasProgress + gain) : prep.alegoriasProgress;
      const nextFant =
        target === 'fantasias' ? Math.min(100, prep.fantasiasProgress + gain) : prep.fantasiasProgress;
      return {
        ...prev,
        schools: {
          ...prev.schools,
          [schoolId]: {
            ...s,
            budget: s.budget - amount,
            preparation: {
              ...prep,
              alegoriasProgress: nextAleg,
              fantasiasProgress: nextFant,
              investimentoBarracao: prep.investimentoBarracao + amount,
            },
          },
        },
      };
    });
    notify(
      crisis
        ? `${target === 'alegorias' ? 'Alegorias' : 'Fantasias'} avançaram +${effectiveGain}% (reduzido pela crise financeira · ${formatCurrency(amount)}).`
        : `${target === 'alegorias' ? 'Alegorias' : 'Fantasias'} avançaram +${effectiveGain}% (${formatCurrency(amount)}).`
    );
  };

  const handlePayCaixinha = (schoolId: string) => {
    if (getEffectivePlayerRole(state) === 'carnavalesco' || isBlockedAsCounselor()) {
      if (getEffectivePlayerRole(state) === 'carnavalesco') {
        notify('O pagamento da caixinha da liga é atribuição exclusiva do presidente da escola.');
      }
      return;
    }
    const res = paySchoolCaixinha(state, schoolId);
    if (res.ok) {
      setState(res.nextState);
    }
    notify(res.message);
  };

  const handleRunEnsaio = (schoolId: string, cost: number) => {
    if (isBlockedAsCounselor()) return;
    setState((prev) => {
      if (prev.phase !== 'preparation') return prev;
      const s = prev.schools[schoolId];
      if (!s || s.preparation.ensaiosCount >= 12) return prev;
      return {
        ...prev,
        schools: {
          ...prev.schools,
          [schoolId]: {
            ...s,
            budget: s.budget - cost,
            preparation: {
              ...s.preparation,
              ensaiosCount: Math.min(12, s.preparation.ensaiosCount + 1),
            },
          },
        },
      };
    });
  };

  const handleHire = (
    schoolId: string,
    proId: string,
    years: number,
    offerBoostPct = 0
  ) => {
    if (getEffectivePlayerRole(state) === 'carnavalesco') {
      notify('Apenas o presidente da agremiação pode contratar segmentos.');
      return;
    }
    if (isBlockedAsCounselor()) return;
    const targetSchool = state.schools[schoolId];
    const targetPro = state.professionals[proId];
    if (!targetSchool || !targetPro) return;
    if (targetPro.role === 'carnavalesco') {
      if (targetPro.schoolId && targetPro.schoolId !== schoolId) {
        const leaveTargetCheck = canCarnavalescoLeaveSchool(state, targetPro);
        if (!leaveTargetCheck.allowed) {
          notify(leaveTargetCheck.reason ?? 'Este carnavalesco só pode sair da escola após o fim da apuração ou término do contrato.');
          return;
        }
      }
      const existingCarn = Object.values(state.professionals).find(
        (p) => p.schoolId === schoolId && p.role === 'carnavalesco' && p.id !== targetPro.id
      );
      if (existingCarn) {
        const leaveExistingCheck = canCarnavalescoLeaveSchool(state, existingCarn);
        if (!leaveExistingCheck.allowed) {
          notify(
            `Não é possível substituir ${existingCarn.name} agora: ${leaveExistingCheck.reason ?? 'o carnavalesco só pode sair após o fim da apuração ou término do contrato.'}`
          );
          return;
        }
      }
    }
    const marketHeat = getStaffMarketHeat(state);
    const preQuote = evaluateContractQuote(
      targetPro,
      targetSchool,
      state.schools,
      getPriceIndex(state),
      {
        divisions: state.divisions,
        councils: state.councils,
        marketHeatIndex: marketHeat.inflationIndex,
        offerBoostPct,
        currentYear: state.year,
        rejectedStaffOffers: state.rejectedStaffOffers,
      }
    );
    if (preQuote.blockedByExclusivity) {
      notify(
        `${targetPro.name} tem fidelidade vitalícia exclusiva à ${preQuote.exclusiveSchoolName ?? 'sua escola de origem'} e jamais canta em outra agremiação.`
      );
      return;
    }
    if (preQuote.blockedByRecentRejection) {
      notify(
        `${targetPro.name} já recusou uma proposta da ${targetSchool.shortName} nesta temporada. Novas propostas serão liberadas em ${preQuote.rejectionUnlocksYear ?? state.year + 1}.`
      );
      return;
    }
    if (preQuote.acceptanceChance < 100) {
      const roll = Math.random() * 100;
      if (roll > preQuote.acceptanceChance) {
        const offerKey = `${schoolId}:${proId}`;
        setState((prev) => ({
          ...prev,
          rejectedStaffOffers: {
            ...(prev.rejectedStaffOffers ?? {}),
            [offerKey]: prev.year,
          },
        }));
        const topNeg = preQuote.factors.find((f) => f.impact === 'negative');
        notify(
          `${targetPro.name} (rep. ${preQuote.proReputation}) recusou a proposta da ${targetSchool.shortName} e encerrou negociações até ${state.year + 1}. ${topNeg ? topNeg.detail : ''}`.trim()
        );
        return;
      }
    }
    setState((prev) => {
      const school = prev.schools[schoolId];
      const pro = prev.professionals[proId];
      if (!school || !pro) return prev;
      const prevHeat = getStaffMarketHeat(prev);
      const quote = evaluateContractQuote(pro, school, prev.schools, getPriceIndex(prev), {
        divisions: prev.divisions,
        councils: prev.councils,
        marketHeatIndex: prevHeat.inflationIndex,
        offerBoostPct,
        currentYear: prev.year,
        rejectedStaffOffers: prev.rejectedStaffOffers,
      });
      if (quote.blockedByExclusivity || quote.blockedByRecentRejection) return prev;
      const nextPros = { ...prev.professionals };

      // Libera titular atual do mesmo cargo (protegendo ídolos exclusivos em sua própria escola)
      let previousName: string | undefined;
      for (const existing of Object.values(nextPros)) {
        if (existing.schoolId === schoolId && existing.role === pro.role) {
          if (isExclusiveAtHomeSchool(existing)) {
            return prev;
          }
          previousName = existing.name;
          nextPros[existing.id] = { ...existing, schoolId: null, contractYears: 0 };
        }
      }

      nextPros[proId] = {
        ...pro,
        schoolId,
        salary: quote.demandedSalary,
        contractYears: years,
        renewedInYear: prev.phase === 'offseason' ? prev.year : undefined,
        competingInterestCount: 0,
        lastDecisionSummary:
          offerBoostPct > 0
            ? `Assinou com a ${school.shortName} após proposta agressiva (+${offerBoostPct}%).`
            : `Assinou contrato de ${years} ${years === 1 ? 'ano' : 'anos'} com a ${school.shortName}.`,
      };

      const nextMarketHeat =
        offerBoostPct > 0
          ? {
              ...prevHeat,
              inflationIndex: Number(Math.min(1.65, prevHeat.inflationIndex + 0.015).toFixed(3)),
              biddingWarsThisYear: prevHeat.biddingWarsThisYear + 1,
              hottestRole: pro.role,
              headline: `Oferta agressiva da ${school.shortName} por ${pro.name} aqueceu ainda mais a janela`,
            }
          : prevHeat;

      const changeItem = {
        id: `chg_user_hire_${Date.now()}_${proId}`,
        year: prev.year,
        city: school.city,
        divisionId: school.divisionId,
        schoolId: school.id,
        schoolName: school.shortName,
        type: 'staff' as const,
        role: pro.role,
        reason: 'signing' as const,
        previousName,
        newName: pro.name,
        summary: previousName
          ? `${STAFF_ROLE_LABELS[pro.role]}: sai ${previousName}, entra ${pro.name} (OVR ${pro.overall} · ${formatCurrency(quote.demandedSalary)}/ano).`
          : `${STAFF_ROLE_LABELS[pro.role]}: contratado(a) ${pro.name} (OVR ${pro.overall} · ${formatCurrency(quote.demandedSalary)}/ano).`,
      };

      const sellerSchoolId = pro.schoolId && pro.schoolId !== schoolId ? pro.schoolId : null;
      const updatedSchools: Record<string, School> = {
        ...prev.schools,
        [schoolId]: {
          ...school,
          budget: school.budget - quote.buyoutFee,
        },
      };
      if (sellerSchoolId && updatedSchools[sellerSchoolId] && quote.buyoutFee > 0) {
        updatedSchools[sellerSchoolId] = {
          ...updatedSchools[sellerSchoolId],
          budget: updatedSchools[sellerSchoolId].budget + quote.buyoutFee,
        };
      }

      return {
        ...prev,
        staffMarketHeat: nextMarketHeat,
        schools: updatedSchools,
        professionals: nextPros,
        changeLog: [changeItem, ...(prev.changeLog ?? [])].slice(0, 500),
        news: [
          {
            id: `news_user_hire_${Date.now()}`,
            year: prev.year,
            city: school.city,
            type: 'signing' as const,
            headline: `${school.shortName} anuncia ${pro.name}`,
            detail: `Novo reforço para ${STAFF_ROLE_LABELS[pro.role]} por ${years} ${years === 1 ? 'temporada' : 'temporadas'} (${formatCurrency(quote.demandedSalary)}/ano).`,
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
    notify(
      `${targetPro.name} aceitou a proposta da ${targetSchool.shortName} (${formatCurrency(preQuote.demandedSalary)}/ano)!`
    );
  };

  const handleFire = (schoolId: string, proId: string) => {
    if (getEffectivePlayerRole(state) === 'carnavalesco') {
      notify('Apenas o presidente da agremiação pode rescindir contratos.');
      return;
    }
    if (isBlockedAsCounselor()) return;
    const pro = state.professionals[proId];
    const school = state.schools[schoolId];
    if (!pro || !school || pro.schoolId !== schoolId) return;
    if (isExclusiveAtHomeSchool(pro)) {
      notify(
        `${pro.name} é ídolo vitalício exclusivo da ${school.shortName} e permanece no microfone oficial até sua aposentadoria.`
      );
      return;
    }
    if (pro.role === 'carnavalesco') {
      const leaveCheck = canCarnavalescoLeaveSchool(state, pro);
      if (!leaveCheck.allowed) {
        notify(leaveCheck.reason ?? 'O carnavalesco só pode sair da escola após o fim da apuração ou término do contrato.');
        return;
      }
    }
    setState((prev) => ({
      ...prev,
      professionals: {
        ...prev.professionals,
        [proId]: { ...prev.professionals[proId], schoolId: null, contractYears: 0 },
      },
      changeLog: [
        {
          id: `chg_user_fire_${Date.now()}_${proId}`,
          year: prev.year,
          city: school.city,
          divisionId: school.divisionId,
          schoolId: school.id,
          schoolName: school.shortName,
          type: 'staff' as const,
          role: pro.role,
          reason: 'release' as const,
          previousName: pro.name,
          summary: `${STAFF_ROLE_LABELS[pro.role]}: ${pro.name} teve o contrato rescindido.`,
        },
        ...(prev.changeLog ?? []),
      ].slice(0, 500),
    }));
    notify(`Contrato de ${pro.name} rescindido.`);
  };

  const handleRenew = (
    schoolId: string,
    proId: string,
    years: number,
    acceptRaise = true
  ) => {
    if (getEffectivePlayerRole(state) === 'carnavalesco') {
      notify('Apenas o presidente da agremiação pode renovar contratos.');
      return;
    }
    if (isBlockedAsCounselor()) return;
    const pro = state.professionals[proId];
    const school = state.schools[schoolId];
    if (!pro || !school || pro.schoolId !== schoolId) return;
    if (pro.role === 'carnavalesco') {
      const renewCheck = canSchoolRequestCarnavalescoRenewal(state, pro);
      if (!renewCheck.allowed) {
        notify(renewCheck.reason ?? 'A escola só pode solicitar renovação de carnavalesco ao término do contrato.');
        return;
      }
    }

    const quote = evaluateRenewalQuote(pro, school, state, years);
    const chance = acceptRaise ? quote.acceptChanceWithRaise : quote.acceptChanceWithoutRaise;

    if (chance < 100) {
      const roll = Math.random() * 100;
      if (roll > chance) {
        notify(
          acceptRaise
            ? `${pro.name} recusou a renovação mesmo com reajuste (chance ${chance}%). Sondagens externas e momento da escola pesaram na decisão.`
            : `${pro.name} rejeitou renovar sem aumento (chance ${chance}%). O profissional exige ${formatCurrency(quote.demandedSalary)}/ano (${quote.raisePct > 0 ? `+${quote.raisePct}%` : 'reajuste'}) após a apuração.`
        );
        return;
      }
    }

    const nextSalary = acceptRaise ? quote.demandedSalary : pro.salary;
    setState((prev) => {
      const prevPro = prev.professionals[proId];
      if (!prevPro) return prev;
      const isOffseason = prev.phase === 'offseason';
      const alreadyRenewedThisOffseason = isOffseason && prevPro.renewedInYear === prev.year;
      const nextContractYears = isOffseason
        ? alreadyRenewedThisOffseason
          ? prevPro.contractYears + years
          : Math.max(0, prevPro.contractYears - 1) + years
        : prevPro.contractYears + years;
      return {
        ...prev,
        professionals: {
          ...prev.professionals,
          [proId]: {
            ...prevPro,
            salary: nextSalary,
            contractYears: Math.max(1, nextContractYears),
            renewedInYear: isOffseason ? prev.year : prevPro.renewedInYear,
            competingInterestCount: 0,
            lastDecisionSummary:
              nextSalary > prevPro.salary
                ? `Renovou com a ${school.shortName} com aumento para ${formatCurrency(nextSalary)}/ano (+${years}a).`
                : `Renovou com a ${school.shortName} mantendo salário de ${formatCurrency(nextSalary)}/ano (+${years}a).`,
          },
        },
      };
    });
    notify(
      nextSalary > pro.salary
        ? `${pro.name} renovou por +${years} ${years === 1 ? 'ano' : 'anos'} com aumento para ${formatCurrency(nextSalary)}/ano!`
        : `${pro.name} aceitou renovar por +${years} ${years === 1 ? 'ano' : 'anos'} (${formatCurrency(nextSalary)}/ano).`
    );
  };

  const handleAdvanceMonth = () => {
    const res = advancePreparationMonth(state);
    if (res.blocked) {
      setActiveTab('dashboard');
      notify(res.summary);
      return;
    }
    const afterHolding = runMonthlyHoldingPulseAI(res.nextState);
    setState(afterHolding);
    setActiveTab('dashboard');
    notify(res.summary);
  };

  const openSaveAndExitModal = () => {
    const schoolLabel =
      (state.playerSchoolId ? state.schools[state.playerSchoolId]?.shortName : null) ?? 'Carreira';
    setSaveNameDraft(state.saveName || `${schoolLabel} (${state.year})`);
    setMobileNavOpen(false);
    setSaveModalOpen(true);
  };

  const handleConfirmSave = async (opts: { exitAfter: boolean; asNewSlot?: boolean; downloadFile?: boolean }) => {
    const cleanName = saveNameDraft.trim() || state.saveName || `Carnaval ${state.year}`;
    const targetSlotId = opts.asNewSlot ? `slot_${Date.now()}` : state.saveSlotId;
    const meta = await saveGameState(state, cleanName, targetSlotId);
    const updated: GameState = {
      ...state,
      saveSlotId: meta.id,
      saveName: meta.name,
      lastSavedAt: meta.savedAt,
    };
    setState(updated);
    setSaveSlots(listSaveSlotsSync());
    setHasExistingSave(true);
    if (opts.downloadFile) {
      exportSaveStateAsFile(updated, cleanName);
    }
    setSaveModalOpen(false);
    if (opts.exitAfter) {
      setShowSelectScreen(true);
    }
    notify(`Partida salva como "${meta.name}"!`);
  };

  const handleToggleAutoSave = (enabled: boolean) => {
    setAutoSaveEnabled(enabled);
    setAutoSavePreference(enabled);
    notify(
      enabled
        ? 'Salvamento automático ativado.'
        : 'Salvamento manual ativado — use o menu "Salvar" quando desejar gravar.'
    );
  };

  const handleImportSaveFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseImportedSaveFile(text);
      if (!parsed) {
        notify('Arquivo .json inválido ou incompatível com o Apoteose Manager.');
        return;
      }
      const nextState = normalizeLoadedGameState(parsed);
      const fallbackSchoolId =
        nextState.playerSchoolId || Object.keys(nextState.schools)[0] || null;
      const readyState: GameState = {
        ...nextState,
        directorMode: false,
        playerSchoolId: fallbackSchoolId,
      };
      const meta = await saveGameState(
        readyState,
        readyState.saveName || file.name.replace(/\.json$/i, ''),
        `slot_${Date.now()}`
      );
      setState({
        ...readyState,
        saveSlotId: meta.id,
        saveName: meta.name,
        lastSavedAt: meta.savedAt,
      });
      setSaveSlots(listSaveSlotsSync());
      setHasExistingSave(true);
      setSaveModalOpen(false);
      setShowSelectScreen(false);
      setActiveTab('dashboard');
      notify(`Arquivo "${meta.name}" carregado do dispositivo!`);
    } catch {
      notify('Erro ao ler ou importar o arquivo selecionado.');
    }
  };

  const handleRespondStaffPoachOffer = (offerId: string, matchSalary: boolean) => {
    const res = respondToStaffPoachOffer(state, offerId, matchSalary);
    if (res.ok) {
      setState(res.nextState);
    }
    notify(res.message);
  };

  const handleUpgradeAcademy = () => {
    if (!state.playerSchoolId) return;
    const res = upgradeSchoolMspbAcademy(state, state.playerSchoolId);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handleChangeAcademyMethodology = (methodology: MspbAcademyMethodology) => {
    if (!state.playerSchoolId) return;
    const res = setSchoolMspbMethodology(state, state.playerSchoolId, methodology);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handleRunAcademyIntensiveCamp = () => {
    if (!state.playerSchoolId) return;
    const res = runSchoolMspbIntensiveCamp(state, state.playerSchoolId);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handlePromoteAcademyApprentice = (apprenticeId: string) => {
    if (!state.playerSchoolId) return;
    const res = promoteMspbApprenticeToFirstCouple(state, state.playerSchoolId, apprenticeId);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handleReleaseAcademyApprentice = (apprenticeId: string) => {
    if (!state.playerSchoolId) return;
    const res = releaseMspbApprenticeToMarket(state, state.playerSchoolId, apprenticeId);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handlePoachAcademyApprentice = (fromSchoolId: string, apprenticeId: string) => {
    if (!state.playerSchoolId) return;
    const res = poachRivalMspbApprentice(state, state.playerSchoolId, fromSchoolId, apprenticeId);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handleSponsorNewGenCarnavalesco = (prospectId: string) => {
    if (!state.playerSchoolId || isBlockedAsCounselor()) return;
    const res = sponsorEmergingCarnavalesco(state, state.playerSchoolId, prospectId);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handleHireNewGenCarnavalesco = (prospectId: string) => {
    if (!state.playerSchoolId || isBlockedAsCounselor()) return;
    const existingCarn = Object.values(state.professionals).find(
      (p) => p.schoolId === state.playerSchoolId && p.role === 'carnavalesco'
    );
    if (existingCarn) {
      const leaveCheck = canCarnavalescoLeaveSchool(state, existingCarn);
      if (!leaveCheck.allowed) {
        notify(
          `Não é possível trocar ${existingCarn.name} agora: ${leaveCheck.reason ?? 'o carnavalesco só pode sair após o fim da apuração ou término do contrato.'}`
        );
        return;
      }
    }
    const res = hireEmergingCarnavalesco(state, state.playerSchoolId, prospectId);
    if (res.ok) setState(res.state);
    notify(res.message);
  };

  const handleLoadSaveSlot = async (slotId: string) => {
    try {
      const loaded = await loadGameState(slotId);
      if (!loaded) {
        const refreshed = await listSaveSlotsAsync();
        setSaveSlots(refreshed);
        notify('Este arquivo salvo não foi encontrado no navegador. Se tiver backup, use "Carregar Save (.json)".');
        return;
      }
      const normalized = normalizeLoadedGameState(loaded);
      const fallbackSchoolId =
        normalized.playerSchoolId || Object.keys(normalized.schools)[0] || null;
      const readyState: GameState = {
        ...normalized,
        directorMode: false,
        saveSlotId: normalized.saveSlotId || slotId,
        playerSchoolId: fallbackSchoolId,
      };
      setState(readyState);
      void setActiveSavedGame(readyState);
      setHasExistingSave(true);
      setSaveModalOpen(false);
      setShowSelectScreen(false);
      setActiveTab('dashboard');
      notify(`Partida "${readyState.saveName || 'Salva'}" carregada!`);
    } catch {
      notify('Erro ao carregar este arquivo salvo (formato corrompido ou incompatível).');
    }
  };

  const handleRenameSaveSlot = async (slotId: string, newName: string) => {
    const next = await renameSaveSlot(slotId, newName);
    setSaveSlots(next);
    if (state.saveSlotId === slotId) {
      setState((prev) => ({ ...prev, saveName: newName.trim() }));
    }
    notify(`Arquivo salvo renomeado para "${newName.trim()}".`);
  };

  const handleDeleteSaveSlot = async (slotId: string) => {
    const next = await deleteSaveSlot(slotId);
    setSaveSlots(next);
    notify('Arquivo salvo excluído.');
  };

  const handleApplyEditedState = (edited: GameState) => {
    const normalized = ensureCarnavalescoGenerationState(
      ensureMspbAcademiesState(
        ensureCarnavalescoHistoriesState(
          runMathematicalHomeostasis(
            syncAllDivisionsCompensatoryRelegation(
              syncAllSchoolsAlegoriasByCarnavalesco(
                ensureEconomyState(
                  ensurePatronsState(
                    ensureSchoolsFinanceState(
                      ensureDivisionFundsState(ensureCareerState(ensureCouncilsState(edited)))
                    )
                  )
                )
              ),
              { emitNews: false }
            ),
            'hydrate'
          ).nextState
        )
      )
    );
    const withPresHistory = {
      ...normalized,
      schools: ensureAllSchoolsPresidentHistory(
        normalized.schools,
        normalized.year,
        normalized.changeLog,
        normalized.playerSchoolId,
        !normalized.directorMode &&
          normalized.playerRole !== 'carnavalesco' &&
          !normalized.presidency?.councilOppositionMode
      ),
    };
    const { nextState: afterReapply, recalibratedDivisions } = reapplyAltaCupulaToOpenApuracao(
      sanitizeAltaCupulaMod(enforcePatronInvariants(withPresHistory)),
      getDivisionHoldingMemberIds
    );
    let finalState = afterReapply;
    const aiReactionNotes: string[] = [];
    if (finalState.altaCupulaMod?.enabled) {
      for (const divId of Object.keys(finalState.divisions) as DivisionId[]) {
        const react = triggerImmediateAltaCupulaAiReaction(finalState, divId);
        if (react.triggered) {
          finalState = react.nextState;
          if (react.summary) aiReactionNotes.push(react.summary);
        }
      }
    }
    setState(finalState);

    const activeAltaCount = countActiveAltaCupulaRules(finalState.altaCupulaMod, finalState.year);
    const configuredAltaCount = countConfiguredAltaCupulaRules(finalState.altaCupulaMod);
    if (finalState.altaCupulaMod?.enabled) {
      const recalibNote =
        recalibratedDivisions > 0 ? ' Envelopes em aberto da apuração atualizados!' : '';
      const blocNote =
        aiReactionNotes.length > 0
          ? ` Bloco de Sobrevivência das coirmãs protocolou pauta de expansão na plenária (${aiReactionNotes.length} grupo(s))!`
          : '';
      notify(
        `Alterações aplicadas! Mod Alta Cúpula ATIVO (${activeAltaCount} ${activeAltaCount === 1 ? 'regra vigente' : 'regras vigentes'} em ${finalState.year}).${recalibNote}${blocNote}`
      );
    } else if (configuredAltaCount > 0) {
      notify(
        `Alterações aplicadas! Aviso: o Mod Alta Cúpula tem ${configuredAltaCount} ${configuredAltaCount === 1 ? 'regra configurada' : 'regras configuradas'}, mas está DESATIVADO — clique no botão mestre do mod para ativar.`
      );
    } else {
      notify('Alterações do Editor Completo aplicadas!');
    }
  };

  const handleUpgradeInfra = (schoolId: string, kind: 'barracao' | 'quadra' | 'socio') => {
    if (isBlockedAsCounselor()) return;
    const res = upgradeSchoolInfrastructure(state, schoolId, kind);
    setState(res.nextState);
    notify(res.message);
  };

  const handleBoardAction = (
    schoolId: string,
    action: PlayerBoardActionType,
    preferredProfile?: string
  ) => {
    if (isBlockedAsCounselor()) {
      return { ok: false, message: 'Apenas o Presidente Executivo pode alterar a diretoria executiva.' };
    }
    const res = performPlayerSchoolBoardAction(state, schoolId, action, preferredProfile);
    if (res.ok) {
      setState(res.nextState);
    }
    notify(res.message);
    return { ok: res.ok, message: res.message };
  };

  const handleCouncilOppositionAction = (
    schoolId: string,
    action: FormerPresidentOppositionActionType
  ) => {
    const res = performPlayerCouncilOppositionAction(state, schoolId, action);
    if (res.ok) {
      setState(res.nextState);
    }
    notify(res.message);
    return { ok: res.ok, message: res.message };
  };

  const handleSendCounselorSuggestion = (
    schoolId: string,
    suggestionType: CounselorSuggestionType
  ) => {
    const res = sendCounselorSuggestionToAiPresident(state, schoolId, suggestionType);
    if (res.ok) {
      setState(res.nextState);
    }
    notify(res.message);
    return { ok: res.ok, accepted: res.accepted, message: res.message };
  };

  const handleRespondSponsorProposal = (proposalId: string, accept: boolean) => {
    if (isBlockedAsCounselor()) return;
    const res = respondToSponsorProposal(state, proposalId, accept);
    setState(res.nextState);
    notify(res.message);
  };

  const handleTakeLoan = (schoolId: string, bankName: string, amount: number, termYears: number) => {
    if (isBlockedAsCounselor()) return;
    const res = takeBankLoan(state, schoolId, bankName, amount, termYears);
    setState(res.nextState);
    notify(res.message);
  };

  const handlePayoffLoan = (schoolId: string, loanId: string) => {
    if (isBlockedAsCounselor()) return;
    const res = payoffBankLoan(state, schoolId, loanId);
    setState(res.nextState);
    notify(res.message);
  };

  const handleRespondPatronInvite = (inviteId: string, accept: boolean) => {
    if (isBlockedAsCounselor()) return;
    const res = respondToPatronInvite(state, inviteId, accept);
    setState(res.nextState);
    notify(res.message);
  };

  const handleBreakPatronTies = (schoolId: string) => {
    if (isBlockedAsCounselor()) return;
    const res = breakPatronTies(state, schoolId);
    setState(res.nextState);
    notify(res.message);
  };

  const handleUpdateBarracaoPlan = (patch: {
    alegoriaScale?: 'compacta' | 'padrao' | 'monumental';
    alasCount?: number;
    recommendedSambaId?: string | null;
  }) => {
    setState((prev) => updateCarnavalescoBarracaoPlan(prev, patch));
    notify(
      patch.recommendedSambaId !== undefined
        ? 'Recomendação artística enviada ao presidente da escola.'
        : 'Plano artístico do barracão atualizado.'
    );
  };

  const handleNominateLeaguePresident = (leagueId: LeagueId, candidateName: string) => {
    const schoolId = state.playerSchoolId ?? Object.keys(state.schools)[0];
    const res = nominateLeaguePresidentCandidate(state, leagueId, schoolId, candidateName);
    setState(res.nextState);
    notify(res.message);
  };

  const handleHoldLeaguePresidentElection = (leagueId: LeagueId, playerVoteSchoolId?: string) => {
    const res = holdLeaguePresidentElection(state, leagueId, playerVoteSchoolId);
    setState(res.nextState);
    notify(res.message);
  };

  const handleVoteBroadcastContract = (
    divisionId: DivisionId,
    offerId: string,
    playerVote: 'for' | 'against'
  ) => {
    const res = voteBroadcastContractPlenary(state, divisionId, offerId, playerVote);
    setState(res.nextState);
    notify(res.message);
  };

  const handleFoundBreakawayLeague = (params: {
    name: string;
    acronym: string;
    holdingPresidentName: string;
  }) => {
    const schoolId = state.playerSchoolId ?? Object.keys(state.schools)[0];
    const res = foundBreakawayLeague(state, schoolId, params);
    setState(res.nextState);
    notify(res.message);
  };

  const handleFastForwardToParade = () => {
    const next = fastForwardToParadeMonth(state);
    setState(next);
    setActiveTab('dashboard');
    if (getMonthIndex(next) < 12) {
      const blockers = getMonthBlockingReasons(next);
      notify(
        blockers.length > 0
          ? `Avanço pausado em ${formatMonthBadge(next.year, getMonthIndex(next))}: ${blockers[0].reason}`
          : `Avanço pausado em ${formatMonthBadge(next.year, getMonthIndex(next))}.`
      );
      return;
    }
    notify(`Fevereiro de ${state.year}! Tudo pronto para os desfiles e apuração.`);
  };

  const handleStartApuracao = () => {
    if (state.phase !== 'preparation') return;
    setState((prev) => {
      if (prev.phase !== 'preparation') return prev;
      const ready = getMonthIndex(prev) < 12 ? fastForwardToParadeMonth(prev) : prev;
      return startApuracaoPhase(ready);
    });
    setActiveTab('apuracao');
    notify(`Desfiles de ${state.year} concluídos! Envelopes prontos para abertura.`);
  };

  const handleMarkDivisionCompleted = useCallback((divisionId: DivisionId) => {
    setState((prev) => {
      if (prev.apuracaoCompleted[divisionId]) return prev;
      const updated: GameState = {
        ...prev,
        apuracaoCompleted: { ...prev.apuracaoCompleted, [divisionId]: true },
      };
      return generateCpuPressDissatisfactionForDivision(
        generateCpuAppealsForDivision(updated, divisionId),
        divisionId
      );
    });
  }, []);

  const handleFinalizeSeason = () => {
    if (state.phase !== 'apuracao') return;
    let next = evaluateCareerAfterSeason(finalizeSeasonToOffseason(state));
    for (const divId of Object.keys(next.divisions) as DivisionId[]) {
      next = generateCpuAppealsForDivision(next, divId);
      next = generateCpuPressDissatisfactionForDivision(next, divId);
    }
    setState(next);
    if (next.playerRole === 'president' && next.presidency?.impeachmentPending) {
      setActiveTab('dashboard');
      notify('Crise na quadra! Processo de impeachment aberto na sua agremiação.');
    } else if (next.playerRole === 'president' && next.presidency?.electionPending) {
      setActiveTab('dashboard');
      notify(`Carnaval ${state.year} encerrado! Eleição presidencial aberta na sua escola.`);
    } else if (next.playerRole === 'president' && next.presidency?.councilElectionPending) {
      setActiveTab('dashboard');
      notify(
        `Carnaval ${state.year} encerrado! Eleição do Conselho Deliberativo aberta: decida se concorrerá para manter seu assento.`
      );
    } else if (
      next.playerRole === 'carnavalesco' &&
      next.carnavalescoCareer?.isDismissed
    ) {
      setActiveTab('dashboard');
      notify(
        next.carnavalescoCareer.dismissedType === 'contextual'
          ? 'Reviravolta na diretoria! Você foi demitido mesmo após bom resultado — confira as propostas no Painel da Escola.'
          : 'Você foi desligado da escola após a apuração. Escolha uma nova agremiação nas propostas do Painel da Escola.'
      );
    } else if (
      next.playerRole === 'carnavalesco' &&
      next.carnavalescoCareer?.pendingRenewalOffer?.status === 'pending'
    ) {
      setActiveTab('dashboard');
      notify(
        `Proposta de renovação recebida da ${next.carnavalescoCareer.pendingRenewalOffer.schoolName}! Responda no Painel da Escola.`
      );
    } else {
      notify(`Carnaval ${state.year} homologado! Troféus gravados e Conselho Arbitral aberto.`);
    }
  };

  const handleIssuePressStatement = (
    _divisionId: DivisionId,
    tone: PressDissatisfactionTone,
    customQuote?: string
  ) => {
    const schoolId = state.playerSchoolId ?? managedSchoolId;
    const res = issuePlayerPressDissatisfaction(state, { schoolId, tone, customQuote });
    if (res.statement) {
      setState(res.nextState);
      notify(`Nota oficial publicada na imprensa: ${res.statement.headline}`);
    } else {
      notify(res.error ?? 'Não foi possível emitir nota à imprensa.');
    }
  };

  const handleFileAppeal = (params: FileAppealParams) => {
    const { nextState, appeal, error } = fileLeagueAppeal(state, params);
    if (!appeal) {
      notify(error ?? 'Não foi possível protocolar o recurso.');
      return;
    }
    setState(nextState);
    notify(`Recurso protocolado na liga! Aguardando votação da plenária do grupo.`);
  };

  const handleVoteAppeal = (
    appealId: string,
    playerVote?: 'for' | 'against' | 'abstain'
  ) => {
    const targetAppeal = (state.appeals ?? []).find((a) => a.id === appealId);
    if (targetAppeal && !canPlayerActInDivision(state, targetAppeal.divisionId)) {
      notify('Jurisdição bloqueada: apenas escolas do grupo deste recurso podem abrir ou votar nesta plenária.');
      return;
    }
    const { nextState, appeal } = voteLeagueAppealPlenary(state, appealId, playerVote);
    if (!appeal) {
      notify('Este recurso já foi julgado ou não está disponível.');
      return;
    }
    setState(nextState);
    notify(
      appeal.status === 'approved'
        ? `Recurso APROVADO (${appeal.votesFor}×${appeal.votesAgainst})! ${appeal.outcomeSummary ?? ''}`.trim()
        : `Recurso INDEFERIDO (${appeal.votesFor}×${appeal.votesAgainst}). ${appeal.outcomeSummary ?? ''}`.trim()
    );
  };

  const handleDiplomacyAction = (
    actorSchoolId: string,
    targetSchoolId: string,
    cost: number,
    relationGain: number,
    moralGain: number,
    label: string
  ) => {
    const actor = state.schools[actorSchoolId];
    const target = state.schools[targetSchoolId];
    if (!actor || !target) return;
    if (actor.budget < cost) {
      notify('Orçamento insuficiente para esta ação diplomática.');
      return;
    }
    const next = performDiplomacyAction(
      state,
      actorSchoolId,
      targetSchoolId,
      cost,
      relationGain,
      moralGain,
      label
    );
    if (next === state) {
      notify(`Você já realizou uma ação diplomática com ${target.shortName} neste ano.`);
      return;
    }
    setState(next);
    notify(
      `${label}: +${relationGain} diplomacia com ${target.shortName}${moralGain > 0 ? ` · +${moralGain} moral` : ''}.`
    );
  };

  const handleAdvanceSeason = () => {
    if (state.phase !== 'offseason') return;
    const role = getEffectivePlayerRole(state);
    if (role === 'president' && state.presidency) {
      if (state.presidency.impeachmentPending) {
        setActiveTab('dashboard');
        notify('Resolva a votação de impeachment antes de iniciar a próxima temporada.');
        return;
      }
      if (state.presidency.electionPending) {
        setActiveTab('dashboard');
        notify('Resolva a eleição presidencial da sua escola antes de avançar o ano.');
        return;
      }
      if (state.presidency.councilElectionPending) {
        setActiveTab('dashboard');
        notify(
          'Decida sua candidatura ao Conselho Deliberativo antes de iniciar a próxima temporada.'
        );
        return;
      }
      if (state.presidency.canChangeSchool && !state.presidency.councilOppositionMode) {
        setShowSelectScreen(true);
        notify('Escolha uma nova agremiação antes de iniciar a próxima temporada.');
        return;
      }
    }
    if (role === 'carnavalesco' && state.carnavalescoCareer) {
      if (state.carnavalescoCareer.pendingRenewalOffer?.status === 'pending') {
        setActiveTab('dashboard');
        notify('Responda à proposta de renovação da sua escola antes de iniciar a próxima temporada.');
        return;
      }
      if (state.carnavalescoCareer.isDismissed || state.carnavalescoCareer.isFreeAgent) {
        setActiveTab('dashboard');
        notify('Você está sem contrato! Assine com uma das escolas interessadas no Painel da Escola antes de avançar o ano.');
        return;
      }
    }

    const nextYear = state.year + 1;
    const hadAnyVirada = Object.values(state.divisions).some(
      (d) => d.regulation.viradaDeMesaActive
    );
    setState((prev) => {
      if (prev.phase !== 'offseason') return prev;
      return ensureCareerState(ensureCouncilsState(advanceToNextSeason(prev)));
    });
    setActiveTab('dashboard');
    notify(
      hadAnyVirada
        ? `Carnaval ${nextYear} iniciado! Virada de mesa desativada automaticamente.`
        : `Bem-vindo ao Carnaval ${nextYear}! Acessos, descensos e mercado aplicados.`
    );
  };

  const handleResolveElection = (runForReelection: boolean) => {
    const { nextState, event } = resolveSchoolElection(state, runForReelection);
    if (event && state.playerSchoolId && state.schools[state.playerSchoolId]) {
      const sc = state.schools[state.playerSchoolId];
      const nextSchool = nextState.schools[state.playerSchoolId];
      const reason = event.type === 'election_won' ? ('reelection' as const) : ('election' as const);
      const logEntry = {
        id: `chg_player_elec_${Date.now()}_${sc.id}`,
        year: state.year,
        city: sc.city,
        divisionId: sc.divisionId,
        schoolId: sc.id,
        schoolName: sc.shortName,
        type: 'president' as const,
        reason,
        previousName: sc.presidentName,
        newName:
          event.type === 'election_won'
            ? sc.presidentName
            : (nextSchool?.presidentName ?? 'Nova Diretoria Eleita'),
        summary: event.summary,
      };
      setState({
        ...nextState,
        changeLog: [logEntry, ...(nextState.changeLog ?? [])].slice(0, 500),
      });
      notify(event.summary);
      return;
    }
    setState(nextState);
    if (event) notify(event.summary);
  };

  const handleResolveCouncilElection = (decision: CouncilElectionDecision) => {
    const { nextState, event } = resolvePlayerCouncilElection(state, decision);
    if (event && state.playerSchoolId && state.schools[state.playerSchoolId]) {
      const sc = state.schools[state.playerSchoolId];
      const nextSc = nextState.schools[state.playerSchoolId];
      const logEntry = {
        id: `chg_player_council_${Date.now()}_${sc.id}`,
        year: state.year,
        city: sc.city,
        divisionId: sc.divisionId,
        schoolId: sc.id,
        schoolName: sc.shortName,
        type: 'president' as const,
        reason: 'election' as const,
        previousName:
          event.type === 'president_returned'
            ? sc.presidentName
            : (state.presidency?.formerPresidentName ?? sc.presidentName),
        newName:
          event.type === 'president_returned'
            ? (nextSc?.presidentName ?? state.presidency?.formerPresidentName ?? 'Retorno à Presidência')
            : event.type === 'president_comeback_lost'
              ? `${sc.presidentName} (Reeleito)`
              : event.type === 'council_seat_won'
                ? 'Conselheiro Efetivo'
                : 'Assento Encerrado no Conselho',
        summary: event.summary,
      };
      setState({
        ...nextState,
        changeLog: [logEntry, ...(nextState.changeLog ?? [])].slice(0, 500),
      });
      notify(event.summary);
      return;
    }
    setState(nextState);
    if (event) notify(event.summary);
  };

  const handleResolveImpeachment = (resignInstead = false) => {
    const { nextState, event } = resolveImpeachmentVote(state, resignInstead);
    if (event && event.type === 'impeached' && state.playerSchoolId && state.schools[state.playerSchoolId]) {
      const sc = state.schools[state.playerSchoolId];
      const logEntry = {
        id: `chg_player_imp_${Date.now()}_${sc.id}`,
        year: state.year,
        city: sc.city,
        divisionId: sc.divisionId,
        schoolId: sc.id,
        schoolName: sc.shortName,
        type: 'president' as const,
        reason: 'impeachment' as const,
        previousName: sc.presidentName,
        newName: 'Junta / Nova Diretoria',
        summary: event.summary,
      };
      setState({
        ...nextState,
        changeLog: [logEntry, ...(nextState.changeLog ?? [])].slice(0, 500),
      });
      notify(event.summary);
      return;
    }
    setState(nextState);
    if (event) notify(event.summary);
  };

  const handleAcceptCarnavalescoOffer = (
    targetSchoolId: string,
    offer?: { salary?: number; contractYears?: number }
  ) => {
    const target = state.schools[targetSchoolId];
    if (!target) return;
    if (state.carnavalescoCareer && state.playerSchoolId && state.playerSchoolId !== targetSchoolId) {
      const leaveCheck = canCarnavalescoLeaveSchool(state, null, state.carnavalescoCareer);
      if (!leaveCheck.allowed) {
        notify(leaveCheck.reason ?? 'Você só pode deixar sua escola atual após o fim da apuração ou o término do contrato.');
        return;
      }
    }
    setState((prev) =>
      ensureCarnavalescoHistoriesState(
        syncAllSchoolsAlegoriasByCarnavalesco(
          assignPlayerAsCarnavalesco(prev, targetSchoolId, undefined, offer)
        )
      )
    );
    notify(
      offer?.salary
        ? `Você assinou com a ${target.shortName} por ${formatCurrency(offer.salary)}/ano (${offer.contractYears ?? 2} ${(offer.contractYears ?? 2) === 1 ? 'ano' : 'anos'})!`
        : `Você assinou como carnavalesco(a) da ${target.shortName}!`
    );
  };

  const handleRespondCarnavalescoRenewal = (accept: boolean) => {
    const res = respondToCarnavalescoRenewalOffer(state, accept);
    if (res.ok) {
      setState(res.nextState);
    }
    notify(res.message);
  };

  const handleRotateEnredoPool = () => {
    setState((prev) => ({
      ...prev,
      enredoPoolSeed: (prev.enredoPoolSeed ?? 0) + 1,
    }));
    notify(`Nova pauta de enredos gerada para ${state.year}.`);
  };

  const handleRunCouncilElection = (schoolId: string) => {
    const { nextState, result } = runCouncilElection(state, schoolId);
    setState(nextState);
    notify(
      result.elected
        ? `Candidatura aprovada pelo ${result.divisionName ?? 'grupo'} (${result.votesFor}×${result.votesAgainst})!`
        : `Candidatura rejeitada pelo ${result.divisionName ?? 'grupo'} (${result.votesFor}×${result.votesAgainst}). Aumente sua moral e diplomacia!`
    );
  };

  const handlePoliticalLobby = (schoolId: string, cost: number, gain: number, label: string) => {
    setState((prev) => performPoliticalLobby(prev, schoolId, cost, gain, label));
    notify(`Articulação concluída: +${gain} de consideração na liga (${label}).`);
  };

  const handlePresidentDiplomacy = (leagueId: LeagueId, action: PresidentDiplomacyAction) => {
    if (!managedSchoolId) return;
    const res = performPresidentDiplomacy(state, leagueId, managedSchoolId, action);
    if (res.ok) setState(res.nextState);
    notify(res.message);
  };

  const handleHoldViradaPlenary = (divisionId: DivisionId, playerVote?: 'for' | 'against') => {
    if (!canPlayerActInDivision(state, divisionId)) {
      notify('Jurisdição bloqueada: apenas escolas do próprio grupo podem convocar ou votar em virada de mesa.');
      return;
    }
    const { nextState, voteRecord } = holdViradaDeMesaPlenary(state, divisionId, playerVote);
    setState(nextState);
    if (!voteRecord) return;
    if (voteRecord.mpIntervention) {
      const mp = voteRecord.mpIntervention;
      notify(
        mp.annulledDecision
          ? `INTERVENÇÃO DO MP: Virada de mesa ANULADA e multa de ${mp.finePct}% (${formatCurrency(mp.fineAmount)}) na caixinha!`
          : `ALERTA DO MP: Multa de ${mp.finePct}% (${formatCurrency(mp.fineAmount)}) na caixinha e TAC imposto até ${state.year + 3}!`
      );
      return;
    }
    notify(
      voteRecord.approved
        ? `Virada de mesa aprovada por ${voteRecord.decidedByPresidentName} (${voteRecord.decidedBySchoolName})!`
        : `Virada de mesa barrada por ${voteRecord.decidedByPresidentName} (${voteRecord.decidedBySchoolName}).`
    );
  };

  const handleHoldingAction = (
    leagueId: LeagueId,
    action: PlayerHoldingAction,
    targetId?: string
  ) => {
    if (!managedSchoolId) return;
    const res = performPlayerHoldingAction(state, leagueId, managedSchoolId, action, targetId);
    if (res.ok) setState(res.nextState);
    notify(res.message);
  };

  const handleSubmitRegulationProposal = (
    divisionId: DivisionId,
    proposed: DivisionRegulation
  ) => {
    if (!canPlayerActInDivision(state, divisionId)) {
      notify('Jurisdição bloqueada: apenas escolas deste grupo podem propor ou votar alterações no regulamento.');
      return;
    }
    if (hasPlayerSubmittedRegulationProposalThisSeason(state, divisionId)) {
      notify(
        'Sua escola já submeteu uma proposta de regulamento às escolas nesta temporada. Novas alterações só poderão ser pautadas no próximo Carnaval.'
      );
      return;
    }
    const { nextState, voteRecord } = holdRegulationPlenary(state, divisionId, proposed);
    setState(nextState);
    if (!voteRecord) return;
    const abstText =
      (voteRecord.abstentions ?? 0) > 0 ? `, ${voteRecord.abstentions} abst.` : '';
    notify(
      voteRecord.approved
        ? `Proposta aprovada pelo grupo (${voteRecord.votesFor}×${voteRecord.votesAgainst}${abstText})!`
        : `Proposta barrada pelas escolas do grupo (${voteRecord.votesFor}×${voteRecord.votesAgainst}${abstText}).`
    );
  };

  const handleVotePendingProposal = (
    proposalId: string,
    playerVote?: 'for' | 'against' | 'abstain'
  ) => {
    const targetProposal = (state.pendingRegulationProposals ?? []).find((p) => p.id === proposalId);
    if (targetProposal && !canPlayerActInDivision(state, targetProposal.divisionId)) {
      notify('Jurisdição bloqueada: apenas escolas deste grupo podem votar nesta pauta de regulamento.');
      return;
    }
    const { nextState, voteRecord } = votePendingRegulationProposal(state, proposalId, playerVote);
    setState(nextState);
    if (!voteRecord) return;
    notify(
      voteRecord.approved
        ? `Plenária aprovou a proposta (${voteRecord.votesFor}×${voteRecord.votesAgainst})!`
        : `Escolas do grupo rejeitaram a proposta (${voteRecord.votesFor}×${voteRecord.votesAgainst}).`
    );
  };

  const handleReshuffleOrder = (divisionId: DivisionId) => {
    if (!canPlayerActInDivision(state, divisionId)) {
      notify('Jurisdição bloqueada: apenas escolas do próprio grupo podem sortear ou alterar a ordem de desfile.');
      return;
    }
    setState((prev) => {
      const div = prev.divisions[divisionId];
      return {
        ...prev,
        divisions: {
          ...prev.divisions,
          [divisionId]: {
            ...div,
            paradeOrder: buildParadeOrderForDivision(div, prev.schools),
          },
        },
      };
    });
    notify(`Ordem de desfile de ${state.divisions[divisionId]?.shortName} atualizada.`);
  };

  const handleProposeParadeSwap = (divisionId: DivisionId, targetSchoolId: string) => {
    const res = proposePlayerParadeSwap(state, divisionId, targetSchoolId);
    if (res.ok) setState(res.nextState);
    notify(res.message);
  };

  const handleRespondParadeSwapOffer = (
    divisionId: DivisionId,
    offerId: string,
    accept: boolean
  ) => {
    const res = respondToParadeSwapOffer(state, divisionId, offerId, accept);
    if (res.ok) setState(res.nextState);
    notify(res.message);
  };

  const handleFinalizeParadeDraw = (divisionId: DivisionId) => {
    const res = finalizeParadeDrawWindow(state, divisionId);
    if (res.ok) setState(res.nextState);
    notify(res.message);
  };

  const handleExitToMainMenu = () => {
    setMobileNavOpen(false);
    setSaveModalOpen(false);
    setShowSelectScreen(true);
  };

  const handleResetGame = async () => {
    await clearSavedGameState();
    const fresh = ensureCareerState(ensureCouncilsState(createInitialGameState()));
    setState(fresh);
    setHasExistingSave(false);
    setShowSelectScreen(true);
    setActiveTab('dashboard');
    notify('Novo jogo iniciado.');
  };

  const canResumeCurrentSchool =
    hasExistingSave &&
    (!state.presidency?.canChangeSchool || Boolean(state.presidency?.councilOppositionMode));

  if (showSelectScreen) {
    return (
      <>
        <SchoolSelectScreen
          state={state}
          hasExistingSave={canResumeCurrentSchool}
          saveSlots={saveSlots}
          onSelectSchool={handleSelectSchool}
          onFoundSchool={handleFoundSchool}
          onContinueSave={canResumeCurrentSchool ? () => setShowSelectScreen(false) : undefined}
          onLoadSaveSlot={(id) => void handleLoadSaveSlot(id)}
          onImportSaveFile={(file) => void handleImportSaveFile(file)}
          onRenameSaveSlot={(id, name) => void handleRenameSaveSlot(id, name)}
          onDeleteSaveSlot={(id) => void handleDeleteSaveSlot(id)}
          onApplyEditedState={handleApplyEditedState}
          onResetDefaultDatabase={() => void handleResetGame()}
        />
        {toast && (
          <div
            role="status"
            className="fixed bottom-4 left-3 right-3 z-50 rounded-lg border border-[#D4AF37]/50 bg-[#151924] px-4 py-3 text-xs font-medium text-[#F7F5F0] shadow-xl sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  const managedSchoolId =
    state.playerSchoolId && state.schools[state.playerSchoolId]
      ? state.playerSchoolId
      : Object.keys(state.schools)[0];
  const managedSchool = state.schools[managedSchoolId];
  const managedDiv = state.divisions[managedSchool.divisionId];

  const effectiveRole = getEffectivePlayerRole(state);
  const isPresidentLocked =
    effectiveRole === 'president' && !state.presidency?.canChangeSchool;
  const isPresidentFreeToSwitch =
    effectiveRole === 'president' && Boolean(state.presidency?.canChangeSchool);

  const isCarnavalescoRole = effectiveRole === 'carnavalesco';

  const marketAlertsCount = (state.staffPoachOffers ?? []).filter(
    (o) => o.status === 'pending' && o.fromSchoolId === managedSchool.id
  ).length;
  const managedHolding = state.councils?.[managedDiv.leagueId]?.eliteHolding;
  const managedIsInHolding = Boolean(
    managedHolding?.members.some((m) => m.schoolId === managedSchool.id)
  );
  const holdingAlertsCount =
    (managedHolding?.pendingPlayerInvite?.status === 'pending' &&
    managedHolding.pendingPlayerInvite.schoolId === managedSchool.id
      ? 1
      : 0) +
    (managedHolding?.pendingApplications ?? []).filter(
      (app) =>
        (app.status === 'awaiting_payment' && app.applicantSchoolId === managedSchool.id) ||
        (app.status === 'pending_player_vote' && managedIsInHolding)
    ).length;

  const regulationAlertsCount = (state.pendingRegulationProposals ?? []).filter(
    (p) => p.divisionId === managedSchool.divisionId && p.year === state.year && p.status === 'pending'
  ).length;
  const councilPoliticsAlertsCount =
    (state.appeals ?? []).filter(
      (a) => a.leagueId === managedDiv.leagueId && a.year === state.year && a.status === 'pending'
    ).length + holdingAlertsCount;
  const leagueAlertsCount = regulationAlertsCount + councilPoliticsAlertsCount;

  const financeAlertsCount = isCarnavalescoRole
    ? 0
    : (state.sponsorProposals ?? []).filter(
        (p) => p.schoolId === managedSchool.id && p.status === 'pending' && p.year === state.year
      ).length +
      (state.patronInvites ?? []).filter(
        (inv) => inv.schoolId === managedSchool.id && inv.status === 'pending'
      ).length;

  const isSidebarItemActive = (item: NavItemDef): boolean => {
    if (item.action === 'editor') return inGameEditorOpen;
    if (item.tab === 'dashboard') {
      if (activeTab !== 'dashboard') return false;
      if (item.id === 'school_overview') {
        return (
          schoolSubTab === 'overview' ||
          schoolSubTab === 'diretoria' ||
          schoolSubTab === 'career'
        );
      }
      if (item.id === 'school_enredo') {
        return schoolSubTab === 'enredo' || schoolSubTab === 'samba';
      }
      if (item.id === 'school_barracao') {
        return schoolSubTab === 'barracao' || schoolSubTab === 'quadra';
      }
      if (item.id === 'school_finance') {
        return schoolSubTab === 'finance';
      }
      return false;
    }
    if (item.tab === 'council') {
      if (activeTab !== 'council' && activeTab !== 'regulation') return false;
      const effectiveLeagueSubTab: LeagueSubTab =
        activeTab === 'regulation' ? 'regulation' : leagueSubTab;
      if (item.id === 'league_regulation') {
        return effectiveLeagueSubTab === 'regulation';
      }
      if (item.id === 'league_council') {
        return effectiveLeagueSubTab !== 'regulation';
      }
      return false;
    }
    return item.tab === activeTab;
  };

  const getSidebarItemCount = (id: SidebarItemId): number => {
    if (id === 'school_finance') return financeAlertsCount;
    if (id === 'market') return marketAlertsCount;
    if (id === 'league_council') return councilPoliticsAlertsCount;
    if (id === 'league_regulation') return regulationAlertsCount;
    return 0;
  };

  const getTabCount = (id: ActiveTab): number => {
    if (id === 'dashboard') return financeAlertsCount;
    if (id === 'market') return marketAlertsCount;
    if (id === 'council') return leagueAlertsCount;
    return 0;
  };

  const handleSidebarItemClick = (item: NavItemDef, closeMobile?: boolean) => {
    setCollapsedTooltip(null);
    if (item.action === 'editor') {
      setInGameEditorOpen(true);
      if (closeMobile) setMobileNavOpen(false);
      return;
    }
    if (item.tab === 'dashboard' && item.schoolSubTab) {
      setSchoolSubTab(item.schoolSubTab);
      setActiveTab('dashboard');
    } else if (item.tab === 'council' && item.leagueSubTab) {
      setLeagueSubTab(item.leagueSubTab);
      setActiveTab('council');
    } else if (item.tab) {
      setActiveTab(item.tab);
    }
    if (closeMobile) setMobileNavOpen(false);
  };

  const currentTabLabel = (() => {
    if (activeTab === 'dashboard') {
      if (schoolSubTab === 'diretoria') return 'Diretoria & Conselho';
      if (schoolSubTab === 'career') return 'Carreira & Retrospecto';
      if (schoolSubTab === 'enredo' || schoolSubTab === 'samba') return 'Enredo & Samba';
      if (schoolSubTab === 'barracao' || schoolSubTab === 'quadra') return 'Barracão & Quadra';
      if (schoolSubTab === 'finance') return 'Finanças & Infra';
      return 'Painel Geral';
    }
    if (activeTab === 'council' || activeTab === 'regulation') {
      const effectiveLeagueSubTab: LeagueSubTab =
        activeTab === 'regulation' ? 'regulation' : leagueSubTab;
      if (effectiveLeagueSubTab === 'regulation') return 'Regulamento';
      if (effectiveLeagueSubTab === 'parade_order') return 'Ordem de Desfile';
      return 'Plenárias & Cúpula';
    }
    return NAV_ITEMS.find((n) => n.tab === activeTab)?.label ?? 'Painel Geral';
  })();

  const showCollapsedTooltip = (
    e: React.MouseEvent<HTMLElement>,
    label: string,
    detail?: string
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCollapsedTooltip({
      label,
      detail,
      top: rect.top + rect.height / 2,
    });
  };

  const roleSummaryText =
    effectiveRole === 'carnavalesco'
      ? `Carnavalesco · OVR ${state.carnavalescoCareer?.overall ?? 80}`
      : isPlayerInCouncilOpposition(state)
        ? `Conselheiro · até ${state.presidency?.councilSeatExpiresYear ?? state.year + 3}`
        : `Presidente · ${state.presidency?.termStartYear ?? state.year}–${state.presidency?.termEndYear ?? state.year + 2}`;

  const renderSidebarNav = (closeMobile?: boolean, collapsed = false) => (
    <nav
      className={`flex-1 overflow-y-auto py-3.5 ${
        collapsed ? 'px-2 space-y-3' : 'px-3 space-y-4'
      }`}
      onScroll={() => {
        if (collapsed && collapsedTooltip) setCollapsedTooltip(null);
      }}
    >
      {NAV_GROUPS.map((group, groupIdx) => {
        const visibleItems = group.items.filter(
          (item) => !(item.hideForCarnavalesco && isCarnavalescoRole)
        );
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.title}>
            {collapsed ? (
              groupIdx > 0 && <div className="mx-2 mb-2.5 border-t border-white/[0.07]" />
            ) : (
              <div className="px-3 pb-1.5 text-[11px] font-medium text-[#6B7489]">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = isSidebarItemActive(item);
                const count = getSidebarItemCount(item.id);
                const isEditorWithModOn =
                  item.action === 'editor' && Boolean(state.altaCupulaMod?.enabled);
                const tooltipDetail = isEditorWithModOn
                  ? 'Alta Cúpula ON'
                  : count > 0
                    ? `${count} pendência${count > 1 ? 's' : ''}`
                    : undefined;

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    title={
                      collapsed
                        ? tooltipDetail
                          ? `${item.label} · ${tooltipDetail}`
                          : item.label
                        : undefined
                    }
                    onClick={() => handleSidebarItemClick(item, closeMobile)}
                    onMouseEnter={
                      collapsed
                        ? (e) => showCollapsedTooltip(e, item.label, tooltipDetail)
                        : undefined
                    }
                    onMouseLeave={collapsed ? () => setCollapsedTooltip(null) : undefined}
                    className={`relative flex items-center rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      collapsed
                        ? 'mx-auto h-10 w-10 justify-center'
                        : 'w-full min-h-[38px] justify-between gap-2 px-3 py-2'
                    } ${
                      active
                        ? 'bg-[#D4AF37]/14 text-[#F2D675]'
                        : 'text-[#98A0B3] hover:bg-white/[0.04] hover:text-[#F1EFEA]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? 'text-[#D4AF37]'
                            : item.action === 'editor'
                              ? 'text-[#D4AF37]/80'
                              : 'text-[#737C91]'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>

                    {!collapsed && count > 0 && (
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#F2D675]">
                        {count}
                      </span>
                    )}
                    {!collapsed && isEditorWithModOn && (
                      <span className="font-mono text-[10px] font-semibold text-emerald-400">
                        ON
                      </span>
                    )}

                    {collapsed && count > 0 && (
                      <span className="absolute right-0.5 top-0.5 font-mono text-[9px] font-bold leading-none tabular-nums text-[#F2D675]">
                        {count}
                      </span>
                    )}
                    {collapsed && isEditorWithModOn && (
                      <span className="absolute bottom-0.5 right-0.5 font-mono text-[8px] font-bold leading-none text-emerald-400">
                        ON
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  const handleGlobalDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (quickInspectSchoolId || inspectedCarnavalescoId || saveModalOpen || inGameEditorOpen) return;
    const target = e.target as HTMLElement | null;
    const foundId = resolveSchoolIdFromDoubleClick(target, state.schools);
    if (foundId && state.schools[foundId]) {
      window.getSelection()?.removeAllRanges();
      setQuickInspectSchoolId(foundId);
    }
  };

  return (
    <div
      className="flex min-h-[100dvh] bg-[#090B10] text-[#F1EFEA]"
      onDoubleClick={handleGlobalDoubleClick}
    >
      {/* Sidebar Desktop (Retrátil) */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#222836] bg-[#0C0F16] transition-[width] duration-200 ease-out lg:sticky lg:top-0 lg:flex lg:h-screen ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div
          className={`flex items-center border-b border-[#222836] ${
            sidebarCollapsed ? 'justify-center px-2 py-3.5' : 'justify-between gap-2 px-4 py-3.5'
          }`}
        >
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="font-display text-lg font-semibold tracking-tight text-[#F7F5F0] whitespace-nowrap truncate">
                Apoteose Manager
              </div>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#98A0B3] truncate">
                Carnaval {state.year} · {PHASE_LABELS[state.phase]}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            title={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            onMouseEnter={
              sidebarCollapsed
                ? (e) =>
                    showCollapsedTooltip(
                      e,
                      'Expandir menu',
                      `Carnaval ${state.year} · ${PHASE_LABELS[state.phase]}`
                    )
                : undefined
            }
            onMouseLeave={sidebarCollapsed ? () => setCollapsedTooltip(null) : undefined}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8C95AA] transition-colors hover:bg-white/[0.06] hover:text-[#F2D675] cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Escola gerenciada */}
        {sidebarCollapsed ? (
          <div className="flex justify-center border-b border-[#222836] px-2 py-3">
            <button
              type="button"
              onClick={() => {
                setSchoolSubTab('overview');
                setActiveTab('dashboard');
              }}
              aria-label={managedSchool.shortName}
              title={`${managedSchool.shortName} · ${managedDiv.shortName} · ${formatCurrency(managedSchool.budget)}`}
              onMouseEnter={(e) =>
                showCollapsedTooltip(
                  e,
                  managedSchool.shortName,
                  `${managedDiv.shortName} · ${formatCurrency(managedSchool.budget)}`
                )
              }
              onMouseLeave={() => setCollapsedTooltip(null)}
              className="rounded-lg p-1 transition-colors hover:bg-white/[0.05] cursor-pointer"
            >
              <SchoolCrest school={managedSchool} size={36} />
            </button>
          </div>
        ) : (
          <div className="border-b border-[#222836] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <SchoolCrest school={managedSchool} size={38} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-[#F7F5F0]">
                  {managedSchool.shortName}
                </div>
                <div className="truncate text-xs text-[#98A0B3]">
                  {managedSchool.city} · {managedDiv.shortName}
                </div>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2 text-[11px]">
              <span className="truncate text-[#98A0B3]">{roleSummaryText}</span>
              <span
                className={`ml-2 shrink-0 font-mono font-semibold tabular-nums ${
                  managedSchool.budget < 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {formatCurrency(managedSchool.budget)}
              </span>
            </div>
          </div>
        )}

        {/* Navegação agrupada */}
        {renderSidebarNav(false, sidebarCollapsed)}

        {/* Rodapé da Sidebar (ações de sessão e carreira) */}
        <div
          className={`border-t border-[#222836] space-y-1.5 ${
            sidebarCollapsed ? 'p-2' : 'p-3'
          }`}
        >
          {isPresidentLocked &&
            (sidebarCollapsed ? (
              <div
                className="mx-auto flex h-8 w-8 items-center justify-center text-[#737C91]"
                title={`Mandato até ${state.presidency?.termEndYear ?? state.year + 2}`}
                onMouseEnter={(e) =>
                  showCollapsedTooltip(
                    e,
                    `Mandato até ${state.presidency?.termEndYear ?? state.year + 2}`
                  )
                }
                onMouseLeave={() => setCollapsedTooltip(null)}
              >
                <Lock className="h-3.5 w-3.5" />
              </div>
            ) : (
              <div
                className="flex items-start gap-2 px-3 py-1 text-[11px] leading-snug text-[#737C91]"
                title="Presidentes só podem trocar de escola após eleição interna ou impeachment."
              >
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Mandato até {state.presidency?.termEndYear ?? state.year + 2}</span>
              </div>
            ))}
          {isPresidentFreeToSwitch && (
            <button
              type="button"
              onClick={() => setShowSelectScreen(true)}
              aria-label="Escolher Nova Escola"
              title={sidebarCollapsed ? 'Escolher Nova Escola' : undefined}
              onMouseEnter={
                sidebarCollapsed
                  ? (e) => showCollapsedTooltip(e, 'Escolher Nova Escola')
                  : undefined
              }
              onMouseLeave={sidebarCollapsed ? () => setCollapsedTooltip(null) : undefined}
              className={`flex items-center rounded-lg bg-[#D4AF37] text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] whitespace-nowrap cursor-pointer ${
                sidebarCollapsed ? 'mx-auto h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
              }`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Escolher Nova Escola</span>}
            </button>
          )}
          <button
            type="button"
            onClick={openSaveAndExitModal}
            aria-label="Salvar o jogo"
            title={sidebarCollapsed ? 'Salvar o jogo' : undefined}
            onMouseEnter={
              sidebarCollapsed ? (e) => showCollapsedTooltip(e, 'Salvar o jogo') : undefined
            }
            onMouseLeave={sidebarCollapsed ? () => setCollapsedTooltip(null) : undefined}
            className={`flex items-center rounded-lg bg-[#141824] text-xs font-medium text-[#E4C252] transition-colors hover:bg-[#1B2030] whitespace-nowrap cursor-pointer ${
              sidebarCollapsed ? 'mx-auto h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            }`}
          >
            <Save className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Salvar o jogo</span>}
          </button>
          <button
            type="button"
            onClick={handleExitToMainMenu}
            aria-label="Sair para o menu inicial"
            title={sidebarCollapsed ? 'Sair para o menu inicial' : undefined}
            onMouseEnter={
              sidebarCollapsed
                ? (e) => showCollapsedTooltip(e, 'Sair para o menu inicial')
                : undefined
            }
            onMouseLeave={sidebarCollapsed ? () => setCollapsedTooltip(null) : undefined}
            className={`flex items-center rounded-lg border border-[#222836] bg-[#0B0E14] text-xs font-medium text-[#C6CBD6] transition-colors hover:border-[#3A435B] hover:text-[#F7F5F0] whitespace-nowrap cursor-pointer ${
              sidebarCollapsed ? 'mx-auto h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Sair para o menu inicial</span>}
          </button>
        </div>
      </aside>

      {/* Tooltip flutuante fora da área com scroll quando a sidebar desktop está recolhida */}
      {sidebarCollapsed && collapsedTooltip && (
        <div
          role="tooltip"
          style={{ top: collapsedTooltip.top }}
          className="pointer-events-none fixed left-[80px] z-50 hidden -translate-y-1/2 rounded-lg border border-[#2A3142] bg-[#121622] px-3 py-1.5 shadow-xl lg:block"
        >
          <div className="text-xs font-medium text-[#F7F5F0] whitespace-nowrap">
            {collapsedTooltip.label}
          </div>
          {collapsedTooltip.detail && (
            <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#98A0B3] whitespace-nowrap">
              {collapsedTooltip.detail}
            </div>
          )}
        </div>
      )}

      {/* Drawer Mobile e Tablet (< lg) */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-[100dvh] w-72 max-w-[85vw] flex-col border-r border-[#222836] bg-[#0C0F16]">
            <div className="flex items-center justify-between border-b border-[#222836] px-4 py-3.5">
              <div>
                <div className="font-display text-base font-semibold text-[#F7F5F0]">
                  Apoteose Manager
                </div>
                <div className="font-mono text-[10px] tabular-nums text-[#98A0B3]">
                  Carnaval {state.year} · {PHASE_LABELS[state.phase]}
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar menu"
                onClick={() => setMobileNavOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#98A0B3] hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Resumo da escola gerenciada no Drawer */}
            <div className="border-b border-[#222836] px-4 py-3.5">
              <div className="flex items-center gap-3">
                <SchoolCrest school={managedSchool} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[#F7F5F0]">
                    {managedSchool.shortName}
                  </div>
                  <div className="truncate text-xs text-[#98A0B3]">
                    {managedSchool.city} · {managedDiv.shortName}
                  </div>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2 text-[11px]">
                <span className="truncate text-[#98A0B3]">{roleSummaryText}</span>
                <span
                  className={`ml-2 shrink-0 font-mono font-semibold tabular-nums ${
                    managedSchool.budget < 0 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {formatCurrency(managedSchool.budget)}
                </span>
              </div>
            </div>

            {renderSidebarNav(true, false)}
            <div className="border-t border-[#222836] p-3 pb-safe space-y-1.5">
              {isPresidentLocked && (
                <div className="flex items-center gap-2 px-3 py-1 text-[11px] text-[#737C91]">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>Mandato até {state.presidency?.termEndYear ?? state.year + 2}</span>
                </div>
              )}
              {isPresidentFreeToSwitch && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setShowSelectScreen(true);
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#090B10] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  Escolher Nova Escola
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  openSaveAndExitModal();
                }}
                className="flex min-h-[42px] w-full items-center gap-2 rounded-lg bg-[#141824] px-3 py-2 text-xs font-medium text-[#E4C252] hover:bg-[#1B2030] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5 shrink-0" />
                Salvar o jogo
              </button>
              <button
                type="button"
                onClick={handleExitToMainMenu}
                className="flex min-h-[42px] w-full items-center gap-2 rounded-lg border border-[#222836] bg-[#0B0E14] px-3 py-2 text-xs font-medium text-[#C6CBD6] hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                Sair para o menu inicial
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar limpa com breadcrumb, status discreto e 1 ação principal */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-[#222836] bg-[#090B10]/95 px-3 backdrop-blur sm:gap-4 sm:px-6">
          <div className="flex items-center gap-2 min-w-0 sm:gap-3">
            <button
              type="button"
              aria-label="Abrir menu"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#98A0B3] hover:bg-white/[0.08] hover:text-white lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5 sm:gap-2 truncate text-xs sm:text-sm text-[#98A0B3] min-w-0">
              <span className="font-mono font-medium tabular-nums text-[#D4AF37] whitespace-nowrap shrink-0">
                {state.phase === 'preparation'
                  ? formatMonthBadge(state.year, getMonthIndex(state))
                  : `Carnaval ${state.year}`}
              </span>
              {state.phase === 'preparation' && (
                <>
                  <span className="hidden text-[#3B4358] md:inline" aria-hidden="true">·</span>
                  <span className="hidden text-xs text-[#98A0B3] md:inline truncate">
                    {getCurrentMonthInfo(state).stageLabel}
                  </span>
                </>
              )}
              <span className="text-[#3B4358] shrink-0" aria-hidden="true">/</span>
              <span className="font-medium text-[#F1EFEA] truncate">{currentTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex lg:hidden items-center gap-1.5 text-xs text-[#7B849B] whitespace-nowrap">
              <span
                className={`font-mono font-semibold tabular-nums ${
                  managedSchool.budget < 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {formatCurrency(managedSchool.budget)}
              </span>
            </div>

            {state.phase === 'preparation' &&
              (() => {
                const mIdx = getMonthIndex(state);
                if (mIdx < 12) {
                  const nextMonth = CARNAVAL_SCHEDULE[mIdx];
                  return (
                    <button
                      type="button"
                      onClick={handleAdvanceMonth}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] whitespace-nowrap shrink-0 sm:px-4 cursor-pointer"
                    >
                      <span className="hidden sm:inline">Avançar p/ {nextMonth.shortName}</span>
                      <span className="sm:hidden">{nextMonth.shortName}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  );
                }
                return (
                  <button
                    type="button"
                    onClick={handleStartApuracao}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] whitespace-nowrap shrink-0 sm:px-4 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span className="hidden sm:inline">Desfilar e Apurar</span>
                    <span className="sm:hidden">Apurar</span>
                  </button>
                );
              })()}
            {state.phase === 'apuracao' && (
              <button
                type="button"
                onClick={handleFinalizeSeason}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] whitespace-nowrap shrink-0 sm:px-4 cursor-pointer"
              >
                Encerrar {state.year}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {state.phase === 'offseason' && (
              <button
                type="button"
                onClick={handleAdvanceSeason}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] whitespace-nowrap shrink-0 sm:px-4 cursor-pointer"
              >
                Iniciar {state.year + 1}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Conteúdo da Aba */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-3 py-4 pb-20 sm:px-6 sm:py-6 md:pb-6 lg:px-8">
          {activeTab === 'dashboard' && (
            <SchoolDashboard
              state={state}
              schoolId={managedSchoolId}
              initialSubTab={schoolSubTab}
              onSubTabChange={setSchoolSubTab}
              onChooseEnredo={handleChooseEnredo}
              onChooseSamba={handleChooseSamba}
              onDelegateSambaToDirector={handleDelegateSambaToDirector}
              onRerollSamba={handleRerollSamba}
              onRotateEnredoPool={handleRotateEnredoPool}
              onInvestBarracao={handleInvestBarracao}
              onRunEnsaio={handleRunEnsaio}
              onGoToMarket={() => setActiveTab('market')}
              onInspectSchool={(id) => {
                setInspectedSchoolId(id);
                setActiveTab('schools');
              }}
              onAdvanceMonth={handleAdvanceMonth}
              onFastForwardToParade={handleFastForwardToParade}
              onStartApuracao={handleStartApuracao}
              onSwitchManagedSchool={(id) =>
                setState((prev) => ({
                  ...prev,
                  playerSchoolId: id,
                  selectedCity: prev.schools[id]?.city ?? prev.selectedCity,
                  selectedDivisionId: prev.schools[id]?.divisionId ?? prev.selectedDivisionId,
                }))
              }
              onResolveElection={handleResolveElection}
              onResolveImpeachment={handleResolveImpeachment}
              onOpenSchoolSelect={() => setShowSelectScreen(true)}
              onAcceptCarnavalescoOffer={handleAcceptCarnavalescoOffer}
              onRespondCarnavalescoRenewal={handleRespondCarnavalescoRenewal}
              onPayCaixinha={handlePayCaixinha}
              onGoToLeagueFund={() => {
                setLeagueSubTab('fund');
                setActiveTab('council');
              }}
              onGoToRegulation={() => {
                setLeagueSubTab('regulation');
                setActiveTab('council');
              }}
              onGoToParadeOrder={() => {
                setLeagueSubTab('parade_order');
                setActiveTab('council');
              }}
              onGoToYoutubeRanking={() => setActiveTab('youtube')}
              onUpgradeInfra={handleUpgradeInfra}
              onRespondSponsorProposal={handleRespondSponsorProposal}
              onTakeLoan={handleTakeLoan}
              onPayoffLoan={handlePayoffLoan}
              onRespondPatronInvite={handleRespondPatronInvite}
              onBreakPatronTies={handleBreakPatronTies}
              onUpdateBarracaoPlan={handleUpdateBarracaoPlan}
              onInspectCarnavalesco={(proId) => setInspectedCarnavalescoId(proId)}
              onBoardAction={handleBoardAction}
              onCouncilOppositionAction={handleCouncilOppositionAction}
              onSendCounselorSuggestion={handleSendCounselorSuggestion}
              onResolveCouncilElection={handleResolveCouncilElection}
            />
          )}

          {activeTab === 'schools' && (
            <SchoolsDirectoryView
              state={state}
              initialSchoolId={inspectedSchoolId ?? managedSchoolId}
              onInspectCarnavalesco={(proId) => setInspectedCarnavalescoId(proId)}
            />
          )}

          {activeTab === 'market' && (
            <MarketView
              state={state}
              schoolId={managedSchoolId}
              onHire={handleHire}
              onFire={handleFire}
              onRenew={handleRenew}
              onRespondStaffPoachOffer={handleRespondStaffPoachOffer}
              onInspectCarnavalesco={(proId) => setInspectedCarnavalescoId(proId)}
              onUpgradeAcademy={handleUpgradeAcademy}
              onChangeAcademyMethodology={handleChangeAcademyMethodology}
              onRunAcademyIntensiveCamp={handleRunAcademyIntensiveCamp}
              onPromoteAcademyApprentice={handlePromoteAcademyApprentice}
              onReleaseAcademyApprentice={handleReleaseAcademyApprentice}
              onPoachAcademyApprentice={handlePoachAcademyApprentice}
              onSponsorNewGenCarnavalesco={handleSponsorNewGenCarnavalesco}
              onHireNewGenCarnavalesco={handleHireNewGenCarnavalesco}
            />
          )}

          {(activeTab === 'council' || activeTab === 'regulation') && (
            <CouncilView
              state={state}
              managedSchoolId={managedSchoolId}
              initialSubTab={activeTab === 'regulation' ? 'regulation' : leagueSubTab}
              onSubTabChange={(next) => {
                setLeagueSubTab(next);
                if (activeTab === 'regulation' && next !== 'regulation') {
                  setActiveTab('council');
                }
              }}
              onRunElection={handleRunCouncilElection}
              onLobby={handlePoliticalLobby}
              onHoldViradaPlenary={handleHoldViradaPlenary}
              onSubmitRegulationProposal={handleSubmitRegulationProposal}
              onReshuffleOrder={handleReshuffleOrder}
              onFileAppeal={handleFileAppeal}
              onVoteAppeal={handleVoteAppeal}
              onIssuePressStatement={handleIssuePressStatement}
              onDiplomacyAction={handleDiplomacyAction}
              onPayCaixinha={handlePayCaixinha}
              onVotePendingProposal={handleVotePendingProposal}
              onAdvanceSeason={handleAdvanceSeason}
              onNominateLeaguePresident={handleNominateLeaguePresident}
              onHoldLeaguePresidentElection={handleHoldLeaguePresidentElection}
              onVoteBroadcastContract={handleVoteBroadcastContract}
              onFoundBreakawayLeague={handleFoundBreakawayLeague}
              onPresidentDiplomacy={handlePresidentDiplomacy}
              onProposeParadeSwap={handleProposeParadeSwap}
              onRespondParadeSwapOffer={handleRespondParadeSwapOffer}
              onFinalizeParadeDraw={handleFinalizeParadeDraw}
              onHoldingAction={handleHoldingAction}
            />
          )}

          {activeTab === 'apuracao' && (
            <ApuracaoView
              state={state}
              onAdvanceMonth={handleAdvanceMonth}
              onFastForwardToParade={handleFastForwardToParade}
              onStartApuracao={handleStartApuracao}
              onMarkDivisionCompleted={handleMarkDivisionCompleted}
              onFinalizeSeason={handleFinalizeSeason}
              onGoToRegulation={() => {
                setLeagueSubTab('regulation');
                setActiveTab('council');
              }}
              onGoToCouncil={() => {
                setLeagueSubTab('holding');
                setActiveTab('council');
              }}
              onGoToAppeals={() => {
                setLeagueSubTab('appeals');
                setActiveTab('council');
              }}
              onIssuePressStatement={handleIssuePressStatement}
              onAdvanceSeason={handleAdvanceSeason}
              onHoldViradaPlenary={handleHoldViradaPlenary}
              onChangeDivision={(city, divisionId) =>
                setState((prev) => ({ ...prev, selectedCity: city, selectedDivisionId: divisionId }))
              }
            />
          )}

          {activeTab === 'youtube' && (
            <YoutubeSambaRankingView
              state={state}
              onInspectSchool={(id) => {
                setInspectedSchoolId(id);
                setActiveTab('schools');
              }}
            />
          )}

          {activeTab === 'trophies' && (
            <TrophyRoomView
              state={state}
              onInspectCarnavalesco={(proId) => setInspectedCarnavalescoId(proId)}
            />
          )}
        </main>
        {/* Barra inferior de navegação rápida para celular (< md) */}
        <nav
          aria-label="Navegação rápida mobile"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#222836] bg-[#0C0F16]/95 backdrop-blur-md pb-safe md:hidden"
        >
          <div className="grid h-14 grid-cols-5 items-center">
            {[
              { id: 'dashboard' as const, label: 'Escola', icon: LayoutDashboard },
              { id: 'market' as const, label: 'Mercado', icon: Users },
              { id: 'council' as const, label: 'Liga', icon: Landmark },
              { id: 'apuracao' as const, label: 'Apuração', icon: ListOrdered },
            ].map((item) => {
              const Icon = item.icon;
              const active =
                activeTab === item.id || (item.id === 'council' && activeTab === 'regulation');
              const count = getTabCount(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-[#F2D675]' : 'text-[#8C95AA]'
                  }`}
                >
                  <div className="relative">
                    <Icon className={`h-4 w-4 ${active ? 'text-[#D4AF37]' : 'text-[#8C95AA]'}`} />
                    {count > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 font-mono text-[9px] font-bold tabular-nums text-[#F2D675]">
                        {count}
                      </span>
                    )}
                  </div>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#8C95AA] transition-colors hover:text-[#F1EFEA] cursor-pointer"
            >
              <Menu className="h-4 w-4" />
              <span>Mais</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Modal Salvar — Automático/Manual, Mesmo Arquivo, Novo Arquivo e Dispositivo */}
      {saveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-[#222836] bg-[#10131B] p-4 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F5F0]">
                <Save className="h-4 w-4 text-[#D4AF37]" />
                Opções de Salvamento
              </div>
              <button
                type="button"
                aria-label="Fechar opções de salvamento"
                onClick={() => setSaveModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#98A0B3] hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4 text-xs">
              {/* Modo: Automático vs Manual */}
              <div className="rounded-lg bg-[#0B0E14] p-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold text-[#F7F5F0]">Modo de salvamento</div>
                    <div className="mt-0.5 text-[11px] text-[#7B849B]">
                      {autoSaveEnabled
                        ? 'Grava automaticamente no navegador a cada alteração.'
                        : 'Somente grava quando você clicar em salvar.'}
                    </div>
                  </div>
                  <div className="inline-flex self-start rounded-lg bg-[#141824] p-0.5 shrink-0 sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handleToggleAutoSave(true)}
                      className={`min-h-[34px] rounded-md px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        autoSaveEnabled
                          ? 'bg-emerald-500 text-[#090B10]'
                          : 'text-[#98A0B3] hover:text-white'
                      }`}
                    >
                      Automático
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleAutoSave(false)}
                      className={`min-h-[34px] rounded-md px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        !autoSaveEnabled
                          ? 'bg-[#D4AF37] text-[#090B10]'
                          : 'text-[#98A0B3] hover:text-white'
                      }`}
                    >
                      Manual
                    </button>
                  </div>
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[#98A0B3]">Nome do arquivo de salvamento</span>
                <input
                  type="text"
                  value={saveNameDraft}
                  onChange={(e) => setSaveNameDraft(e.target.value)}
                  placeholder="Ex.: Minha Carreira Portela 2027"
                  className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2.5 text-sm text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
                  autoFocus
                />
                {state.saveName && (
                  <span className="block text-[10px] text-[#7B849B]">
                    Arquivo atual: <strong className="text-[#C6CBD6]">{state.saveName}</strong>
                  </span>
                )}
              </label>

              {/* Ações de salvamento no navegador */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void handleConfirmSave({ exitAfter: false, asNewSlot: false })}
                    className="min-h-[42px] rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-3 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    Salvar no Mesmo Arquivo
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmSave({ exitAfter: false, asNewSlot: true })}
                    className="min-h-[42px] rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-3 py-2.5 text-xs font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 cursor-pointer"
                  >
                    Salvar em Novo Arquivo
                  </button>
                </div>

                {/* Ações de arquivo no dispositivo */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void handleConfirmSave({ exitAfter: false, downloadFile: true })}
                    className="min-h-[40px] rounded-lg border border-[#252B3B] bg-[#161B27] px-3 py-2 text-xs font-medium text-[#C6CBD6] hover:border-[#D4AF37]/40 hover:text-white cursor-pointer"
                  >
                    Salvar no Dispositivo (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => importFileInputRef.current?.click()}
                    className="min-h-[40px] rounded-lg border border-[#252B3B] bg-[#161B27] px-3 py-2 text-xs font-medium text-[#C6CBD6] hover:border-sky-400/40 hover:text-white cursor-pointer"
                  >
                    Carregar do Dispositivo
                  </button>
                  <input
                    ref={importFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportSaveFile(f);
                      e.currentTarget.value = '';
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void handleConfirmSave({ exitAfter: false })}
                    className="min-h-[42px] rounded-lg bg-[#D4AF37] px-3 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
                  >
                    Salvar o jogo
                  </button>
                  <button
                    type="button"
                    onClick={handleExitToMainMenu}
                    className="min-h-[42px] rounded-lg border border-[#252B3B] bg-[#161B27] px-3 py-2.5 text-xs font-semibold text-[#E6E3DC] hover:border-red-400/50 hover:text-white cursor-pointer"
                  >
                    Sair para o menu inicial
                  </button>
                </div>
              </div>

              {saveSlots.length > 0 && (
                <div className="border-t border-[#252B3B] pt-3">
                  <div className="mb-2 text-[11px] font-semibold text-[#98A0B3]">
                    Carregar outra partida salva ({saveSlots.length})
                  </div>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {saveSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#252B3B] bg-[#0D1017] px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold text-[#F7F5F0]">
                            {slot.name}
                          </div>
                          <div className="truncate text-[10px] text-[#7B849B]">
                            {slot.schoolName} · {slot.monthLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleLoadSaveSlot(slot.id)}
                          className="shrink-0 rounded border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1.5 text-[11px] font-semibold text-[#F2D675] hover:bg-[#D4AF37]/25 cursor-pointer"
                        >
                          Carregar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal global de inspeção rápida via duplo clique em qualquer escola */}
      {quickInspectSchoolId && state.schools[quickInspectSchoolId] && (
        <SchoolQuickInspectModal
          state={state}
          school={state.schools[quickInspectSchoolId]}
          onClose={() => setQuickInspectSchoolId(null)}
          onInspectCarnavalesco={(proId) => setInspectedCarnavalescoId(proId)}
        />
      )}

      {/* Modal global de histórico completo de carnavalescos (Jogador e Autônomos) */}
      {inspectedCarnavalescoId && state.professionals[inspectedCarnavalescoId] && (
        <CarnavalescoHistoryModal
          state={state}
          professional={state.professionals[inspectedCarnavalescoId]}
          onClose={() => setInspectedCarnavalescoId(null)}
        />
      )}

      {/* Modal do Editor & Mod Alta Cúpula acessível durante a carreira */}
      {inGameEditorOpen && (
        <PreGameEditorModal
          state={state}
          initialTab="alta_cupula"
          isInGame
          onApplyState={handleApplyEditedState}
          onResetDefault={() => void handleResetGame()}
          onClose={() => setInGameEditorOpen(false)}
        />
      )}

      {/* Toast sutil de confirmação */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-18 left-3 right-3 z-50 rounded-lg border border-[#D4AF37]/50 bg-[#151924] px-4 py-3 text-xs font-medium text-[#F7F5F0] shadow-xl md:bottom-5 md:left-auto md:right-5 md:max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CityId = 'RJ' | 'SP';

export type LeagueId =
  | 'LIESA'
  | 'LIGA-RJ'
  | 'SUPERLIGA'
  | 'LIGA-SP'
  | 'UESP'
  | (string & {});

export type DivisionId =
  | 'RJ_ESPECIAL'
  | 'RJ_OURO'
  | 'RJ_PRATA'
  | 'RJ_BRONZE'
  | 'RJ_AVALIACAO'
  | 'SP_ESPECIAL'
  | 'SP_ACESSO_1'
  | 'SP_ACESSO_2'
  | 'SP_BAIRROS_ESP'
  | 'SP_BAIRROS_1'
  | 'SP_BAIRROS_2'
  | 'SP_BAIRROS_3';

/**
 * Pontuação armazenada em décimos inteiros para evitar erros de ponto flutuante.
 * Exemplo: 100 = 10.0, 99 = 9.9, 98 = 9.8, 2698 = 269.8.
 */
export type IntTenths = number;

export type QuesitoId =
  | 'bateria'
  | 'samba_enredo'
  | 'harmonia'
  | 'evolucao'
  | 'enredo'
  | 'alegorias'
  | 'fantasias'
  | 'comissao_frente'
  | 'mestre_sala_porta_bandeira';

export type DiscardRule = 'lowest' | 'highest_and_lowest' | 'none';

export type ParadeOrderMethod = 'draw' | 'previous_rank';

export type StaffRole =
  | 'carnavalesco'
  | 'interprete'
  | 'mestre_bateria'
  | 'casal_mspb'
  | 'coreografo'
  | 'diretor_carnaval';

export type CrestMotif =
  | 'crown'
  | 'eagle'
  | 'star'
  | 'flower'
  | 'lion'
  | 'bird'
  | 'tiger'
  | 'dragon'
  | 'drum'
  | 'diamond'
  | 'anchor'
  | 'leaf'
  | 'shield'
  | 'sword'
  | 'sun'
  | 'compass'
  | 'feather'
  | 'bell'
  | 'peacock';

export type EnredoCategory =
  | 'historico'
  | 'afro'
  | 'homenagem'
  | 'critico'
  | 'patrocinado'
  | 'folclorico';

export interface League {
  id: LeagueId;
  city: CityId;
  name: string;
  acronym: string;
  awardName: string; // Ex: Estandarte de Ouro / Troféu Nota 10
  venue: string;
  isBreakaway?: boolean;
  foundedYear?: number;
  holdingSchoolIds?: string[]; // escolas aliadas que fundaram a nova liga
}

export interface LeaguePresident {
  name: string;
  nominatedBySchoolId: string | null;
  nominatedBySchoolName: string;
  termStartYear: number;
  termEndYear: number; // mandato de 5 anos (start + 4)
  isHoldingAppointee?: boolean;
  /** Relação institucional (0..100) do presidente da liga com cada agremiação */
  relationsBySchool?: Record<string, number>;
  sanctionCount?: number;
  vetoCount?: number;
}

export interface LeaguePresidentCandidate {
  id: string;
  name: string;
  nominatedBySchoolId: string;
  nominatedBySchoolName: string;
  votes: number;
}

export interface LeaguePresidentElectionRecord {
  year: number;
  leagueId: LeagueId;
  winner: LeaguePresident;
  candidates: LeaguePresidentCandidate[];
  summary: string;
}

export type BroadcastChannelType = 'tv_aberta' | 'tv_fechada' | 'streaming';

export interface BroadcastNetworkOffer {
  id: string;
  networkName: string; // Ex: TV Globo, Band, Multishow, Globoplay, CazéTV, Amazon Prime Video, SBT, Record
  channelType: BroadcastChannelType;
  format: 'TV Aberta' | 'Canal Fechado' | 'Streaming' | 'TV + Streaming';
  annualPayoutPerSchool: number;
  leagueFundFee: number; // contrapartida da caixinha da liga para assinar/produzir
  minFundRatioRequired: number; // relação mínima saldo/meta da caixinha exigida pela emissora (0.25..0.80)
  termYears: number;
  prestigeBonus: number;
  reachLabel: string;
  exclusivityLabel?: string;
  aiInterestScore?: number; // 0..100 interesse dinâmico da emissora neste grupo
  pitchNote?: string;
}

export interface BroadcastContract {
  id: string;
  leagueId: LeagueId;
  divisionId: DivisionId;
  networkName: string;
  channelType?: BroadcastChannelType;
  format: 'TV Aberta' | 'Canal Fechado' | 'Streaming' | 'TV + Streaming';
  annualPayoutPerSchool: number;
  leagueFundFee: number;
  minFundRatioRequired?: number;
  startYear: number;
  endYear: number;
  votesFor: number;
  votesAgainst: number;
  summary: string;
  financialHealthStatus?: 'saudavel' | 'alerta' | 'critico' | 'rescindido';
  warningCount?: number;
  rescissionRiskPct?: number; // 0..100
  lastAuditNote?: string;
  terminatedYear?: number;
  terminatedMonth?: number;
  terminatedReason?: string;
  signedByAi?: boolean;
}

export type ParadeSlotCategory =
  | 'opening'
  | 'warmup'
  | 'prime'
  | 'late_night'
  | 'dawn_closing';

export interface ParadeSlotImpact {
  night: number;
  posInNight: number;
  schoolsInNight: number;
  category: ParadeSlotCategory;
  label: string;
  shortLabel: string;
  /** Bônus/penalidade estimado por quesito (em pontos de força, ex: -1.4 a +1.6) */
  quesitoModifiers: Partial<Record<QuesitoId, number>>;
  /** Ajuste relativo de risco de estouro/atraso de pista */
  timeRiskMultiplier: number;
  /** Nota estratégica personalizada para a escola (-10 a +10) */
  fitScore: number;
  verdict: 'vantagem' | 'equilibrado' | 'desvantagem';
  explanation: string;
}

export interface ParadeSwapOffer {
  id: string;
  divisionId: DivisionId;
  year: number;
  fromSchoolId: string;
  fromSchoolName: string;
  fromSlotIndex: number;
  toSchoolId: string;
  toSchoolName: string;
  toSlotIndex: number;
  sameNight: boolean;
  reason: string;
  strategicBenefitForReceiver: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
}

export interface ParadeSwapRecord {
  id: string;
  divisionId: DivisionId;
  year: number;
  schoolAId: string;
  schoolAName: string;
  schoolBId: string;
  schoolBName: string;
  oldSlotA: number; // 1-indexed
  oldSlotB: number; // 1-indexed
  newSlotA: number; // 1-indexed
  newSlotB: number; // 1-indexed
  initiatedBy: 'player' | 'ai';
  reason: string;
}

export interface ParadeDrawEvent {
  year: number;
  divisionId: DivisionId;
  drawnInMonth: number; // 2 = Abril
  status: 'awaiting_april' | 'swap_window_open' | 'finalized';
  initialOrder: string[];
  fixedOpenerIds: string[]; // Escolas com abertura fixa por regulamento (não podem trocar)
  swappedSchoolIds: string[]; // Cada escola pode trocar no máximo 1 vez no sorteio
  offers: ParadeSwapOffer[];
  swaps: ParadeSwapRecord[];
  summary: string;
}

export interface Patron {
  id: string;
  name: string;
  nickname: string;
  city: CityId;
  fortune: number; // R$ 100M a R$ 200M
  riskAppetite: number; // 15..85 (avaliação de risco antes de manobras na liga/apuração)
  influencePower: number; // 10..28 bônus de influência na liga
  activeSchoolId: string | null;
  sponsoredSinceYear?: number;
  annualPayout?: number;
  investigatedUntilYear?: number;
  bio: string;
}

export interface PatronInvite {
  id: string;
  year: number;
  month: number; // 2 (Abril) ou 3 (Maio)
  patronId: string;
  patronName: string;
  patronNickname: string;
  patronFortune: number;
  schoolId: string;
  annualOffer: number; // baseado na influência na comunidade
  leagueInfluenceBonus: number;
  riskLabel: 'Baixo' | 'Moderado' | 'Alto';
  message: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface PatronIncident {
  id: string;
  year: number;
  divisionId: DivisionId;
  schoolId: string;
  schoolName: string;
  patronId: string;
  patronName: string;
  type: 'boost_applied' | 'mp_scandal' | 'aborted_high_risk';
  quesitoId?: QuesitoId;
  deltaTenths: IntTenths;
  fineAmount?: number;
  summary: string;
}

export interface SchoolInfrastructure {
  barracaoLevel: number; // 1..5
  quadraLevel: number; // 1..5
  socioTorcedorLevel: number; // 0 (inativo) .. 5
  socioMembers: number;
  lastSocioDelta?: number;
  lastSocioReason?: string;
}

export type SponsorTier = 'elite' | 'regional' | 'local';

export type SponsorObjectiveType =
  | 'top_rank'
  | 'avoid_relegation'
  | 'max_quesito'
  | 'champion'
  | 'min_avg_score'
  | 'promote'
  | 'no_penalty'
  | 'quesito_score'
  | 'barracao_ready';

export interface SponsorObjective {
  id: string;
  type: SponsorObjectiveType;
  label: string;
  targetValue: number; // ex: rank <= 5, qtd de quesitos 10.0, nota mínima em décimos (99 = 9.9), etc.
  quesitoId?: QuesitoId;
  status?: 'pending' | 'met' | 'failed';
}

export interface SponsorDeal {
  id: string;
  brandName: string; // Ex: Brahma, Itaú, Petrobras, Mercado Livre, Nubank...
  sector: string;
  tier?: SponsorTier;
  annualValue: number;
  startYear: number;
  endYear: number;
  objectives?: SponsorObjective[];
  terminationRiskOnFail?: number; // 0.35..0.95 chance de rescindir se descumprir
}

export interface SponsorProposal {
  id: string;
  schoolId: string;
  brandName: string;
  sector: string;
  tier: SponsorTier;
  annualValue: number;
  termYears: number;
  monthSent: number;
  expiresMonth?: number;
  year: number;
  minMoralRequired: number;
  message: string;
  competingInterest?: string;
  objectives?: SponsorObjective[];
  terminationRiskOnFail?: number;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
}

export type EconomyRegime =
  | 'deflacao'
  | 'estavel'
  | 'moderada'
  | 'alta'
  | 'crise';

export interface EconomyState {
  annualRatePct: number;
  priceIndex: number;
  regime: EconomyRegime;
  trend: 'rising' | 'falling' | 'stable';
  sponsorMultiplier: number; // 0.56 .. 1.22
  patronMultiplier: number; // 0.72 .. 1.18
  cycleMomentum: number; // usado pelo motor de ciclo para subir/descer suavemente
  lastHeadline: string;
}

export interface StaffMarketHeatState {
  inflationIndex: number; // 1.00 .. 1.80 inflação salarial gerada por guerras de propostas da IA
  annualDeltaPct: number; // variação percentual no último ciclo
  biddingWarsThisYear: number; // quantidade de leilões/disputas competitivas no mercado
  hottestRole?: StaffRole;
  headline: string;
}

export interface StaffPoachOffer {
  id: string;
  professionalId: string;
  professionalName: string;
  role: StaffRole;
  overall: number;
  fromSchoolId: string;
  fromSchoolName: string;
  toSchoolId: string;
  toSchoolName: string;
  currentSalary: number;
  offeredSalary: number;
  buyoutCompensation: number;
  competingSchoolNames?: string[]; // outras escolas que entraram no leilão e inflacionaram a oferta
  bidRound?: number;
  reason: string;
  year: number;
  status: 'pending' | 'matched' | 'released';
}

export interface BankLoan {
  id: string;
  bankName: string; // Ex: Banco do Brasil, Itaú Unibanco, Bradesco, Caixa, Santander...
  principal: number;
  remainingBalance: number;
  interestRatePct: number; // ex: 12% ao ano
  annualInstallment: number;
  yearsRemaining: number;
  takenYear: number;
}

export interface SubsidyRecord {
  year: number;
  municipalAmount: number; // Prefeitura
  stateAmount: number; // Governo do Estado
  totalAmount: number;
}

export interface DivisionRegulation {
  divisionId: DivisionId;
  targetSchoolCount: number;
  promotionCount: number;
  relegationCount: number;
  baseRelegationCount?: number;
  compensatoryRelegationAdded?: number;
  /** Posição a partir da qual caem as escolas (ex.: 12 = do 12º para baixo em grupo previsto para 12) */
  relegationCutoffRank?: number;
  /** Penúltima colocação acima da zona de rebaixamento original preservada (ex.: 11º lugar) */
  preservedPenultimateRank?: number;
  /** Motivo do rebaixamento compensatório ativo (pós-virada de mesa, redução de vagas ou excesso) */
  compensatoryReason?: 'virada_de_mesa' | 'group_reduction' | 'excess_schools';
  /** Ano da virada de mesa que originou o excesso de escolas no grupo */
  viradaDeMesaSourceYear?: number;
  lastSizeReviewYear?: number;
  viradaDeMesaActive?: boolean;
  previousRelegationCount?: number;
  /** Quando true, uma expansão de vagas cancelou o rebaixamento nesta temporada */
  expansionRelegationCancelled?: boolean;
  /** Vagas de acesso originais antes de um ajuste temporário por expansão do grupo superior */
  previousPromotionCount?: number;
  /** Quantidade exata de subidas temporárias para preencher expansão aprovada no grupo superior */
  expansionPromotionOverride?: number;
  judgeCount: number; // 3, 4 ou 5
  discardRule: DiscardRule;
  readingOrder: QuesitoId[];
  tiebreakerOrder: QuesitoId[];
  paradeNights: 1 | 2 | 3;
  orderMethod: ParadeOrderMethod;
  minParadeMinutes?: number; // Ex: 60..75 no Especial, 45..55 no Acesso
  maxParadeMinutes?: number; // Ex: 70..80 no Especial, 55..65 no Acesso
  minAlegorias?: number; // 3..8 carros alegóricos
  maxAlegorias?: number; // 3..8 carros alegóricos (limitado por grupo e caixa da liga)
}

export interface Division {
  id: DivisionId;
  city: CityId;
  leagueId: LeagueId;
  name: string;
  shortName: string;
  tier: number; // 1 = topo
  baseBudget: number; // em R$
  regulation: DivisionRegulation;
  paradeOrder: string[]; // IDs das escolas ordenadas para o ano atual
}

export interface StaffAttributes {
  // Carnavalesco
  criatividade?: number;
  luxo?: number;
  leituraEnredo?: number;
  custoBeneficio?: number;
  // Intérprete
  potenciaVocal?: number;
  empolgacao?: number;
  afinacao?: number;
  // Mestre de Bateria
  sustentacao?: number;
  bossas?: number;
  afinacaoNaipes?: number;
  // Casal MS/PB
  sincronia?: number;
  bailado?: number;
  cortejo?: number;
  resistencia?: number;
  // Coreógrafo
  impactoVisual?: number;
  teatralidade?: number;
  usoTripe?: number;
  // Diretor de Carnaval e Harmonia
  organizacao?: number;
  gestaoTempo?: number;
  comandoComunidade?: number;
}

export interface Professional {
  id: string;
  name: string;
  role: StaffRole;
  cityOrigin: CityId;
  overall: number; // 40 a 99
  age: number;
  salary: number; // custo anual em R$
  contractYears: number; // anos restantes
  schoolId: string | null; // null = livre no mercado
  affinitySchoolIds: string[]; // identificação / ídolo
  isHistorical?: boolean;
  reputation?: number; // 20..100 reputação dinâmica de mercado baseada em resultados
  lastResultLabel?: string; // ex: "1º · Especial RJ (2026)"
  lastQuesitoNote?: string; // ex: "Gabaritou Bateria (30,0)" ou "Comissão de Frente (-0,4)"
  lastDecisionSummary?: string; // ex: "Renovado após nota máxima" ou "Dispensado após perda de décimos"
  lastPerformanceScore?: number; // -100..+100 desempenho auditado na última apuração
  lastVerdict?: 'gabaritou' | 'excelente' | 'estavel' | 'pressionado' | 'critico';
  competingInterestCount?: number; // nº de escolas IA sondando o profissional nesta janela
  /** Ano em que o contrato foi renovado na janela pós-apuração (evita demissão/reavaliação duplicada no rollover) */
  renewedInYear?: number;
  /** Visibilidade atual no mercado de carnavalescos/segmentos (0..100) — define acesso a escolas exigentes */
  marketVisibility?: number;
  /** Tendência recente de visibilidade no mercado */
  visibilityTrend?: MarketVisibilityTrend;
  /** Tipo do último desligamento (por desempenho ruim ou demissão contextual mesmo após bom resultado) */
  lastDismissalType?: 'poor_performance' | 'contextual' | null;
  /** Histórico completo de carnavais (notas de Enredo/Alegorias/Fantasias, resultados nas escolas e títulos) — válido para jogador e IA */
  careerSeasons?: CarnavalescoSeasonRecord[];
  bio: string;
  attributes: StaffAttributes;
}

export interface CarnavalescoQuesitoGrade {
  quesitoId: 'enredo' | 'alegorias' | 'fantasias';
  avgTenths: number; // média das notas válidas em décimos (ex: 99.7 = 9,97)
  validSumTenths: IntTenths; // soma válida no quesito (ex: 300 = 30,0)
  maxPossibleTenths: IntTenths; // nota máxima possível (ex: 300 = 30,0)
  scores: IntTenths[]; // notas individuais dos jurados em décimos (ex: [100, 100, 99, 100])
  gabaritou: boolean; // gabaritou o quesito (todas as notas válidas = 10,0)
  wonAward?: boolean; // venceu prêmio de melhor quesito da divisão
}

export interface CarnavalescoSeasonRecord {
  year: number;
  city: CityId;
  schoolId: string;
  schoolName: string;
  divisionId: DivisionId;
  divisionName: string;
  divisionTier: number; // 1 = Grupo Especial, 2+ = Acesso/Bairros
  leagueAcronym: string;
  enredoTitle: string;
  rank: number;
  totalSchools: number;
  finalScoreTenths: IntTenths;
  totalPenaltyTenths: IntTenths;
  status: SchoolParadeResult['status'];
  isMainTitle: boolean; // Campeão do Grupo Especial (tier 1)
  isAccessTitle: boolean; // Campeão de divisão de Acesso / Bairros (tier > 1)
  enredoGrade: CarnavalescoQuesitoGrade;
  alegoriasGrade: CarnavalescoQuesitoGrade;
  fantasiasGrade: CarnavalescoQuesitoGrade;
  quesitosAvgTenths: number; // média consolidada dos 3 quesitos do carnavalesco (ex: 99.6)
  gabaritouCount: number; // 0..3 quesitos gabaritados
  awardsWon: QuesitoId[]; // prêmios de melhor quesito da divisão vencidos neste ano
  source: 'simulated' | 'historical';
  note?: string;
}

export type MarketVisibilityTrend = 'em_alta' | 'estavel' | 'em_baixa';

export interface EnredoOption {
  id: string;
  title: string;
  synopsis: string;
  category: EnredoCategory;
  potencialEnredo: number; // 65..99
  potencialVisual: number; // 65..99
  potencialComunidade: number; // 65..99
  sponsorshipBonus: number; // R$ extra (para enredos patrocinados ou culturais)
  prestigeDelta: number; // impacto no prestígio
}

export interface SambaCandidate {
  id: string;
  composers: string;
  excerpt: string;
  melodia: number; // 60..99
  letra: number; // 60..99
  custoApoio: number; // investimento na quadra / gravação
  empolgacaoQuadra: number; // 60..99
}

export interface SchoolPreparation {
  enredo: EnredoOption | null;
  /** Registro de autoria/imposição do enredo (Carnavalesco impõe autoral automaticamente ou Presidente impõe Enredo próprio) */
  enredoImposedBy?: {
    role: 'carnavalesco' | 'president';
    authorName: string;
    overall?: number;
    rationale: string;
    overrodeCarnavalesco?: boolean;
    originalCarnavalescoTitle?: string;
  };
  samba: SambaCandidate | null;
  sambaCandidates: SambaCandidate[];
  /** Registro quando o Diretor de Carnaval (IA) escolhe automaticamente ou por delegação o samba campeão */
  sambaChosenByDirector?: {
    directorName: string;
    directorOverall: number;
    isInterim: boolean;
    rationale: string;
    isAutomatic: boolean;
  };
  alegoriasProgress: number; // 0..100
  fantasiasProgress: number; // 0..100
  /** Número de carros alegóricos decidido pelo carnavalesco dentro dos limites do regulamento */
  alegoriasPlanned?: number;
  alegoriasDecidedBy?: string;
  alegoriasRationale?: string;
  ensaiosCount: number; // 0..12
  investimentoBarracao: number; // R$ gasto no ano
  patrocinioRecebido: number; // R$
}

export interface SchoolColors {
  primary: string;
  secondary: string;
  tertiary: string;
}

export interface SchoolEnredoHistoryEntry {
  year: number;
  enredoId: string;
  title: string;
  category: EnredoCategory;
  divisionId: DivisionId;
  divisionName: string;
  rank?: number;
  carnavalescoName?: string;
  presidentName?: string;
}

export type SchoolChangeType = 'president' | 'staff' | 'enredo' | 'division';

export interface SchoolChangeEvent {
  id: string;
  year: number;
  city: CityId;
  divisionId: DivisionId;
  schoolId: string;
  schoolName: string;
  type: SchoolChangeType;
  role?: StaffRole;
  reason?:
    | 'election'
    | 'reelection'
    | 'impeachment'
    | 'signing'
    | 'renewal'
    | 'dismissal'
    | 'release'
    | 'promoted'
    | 'relegated'
    | 'enredo';
  previousName?: string;
  newName?: string;
  summary: string;
}

export interface School {
  id: string;
  name: string;
  shortName: string;
  city: CityId;
  divisionId: DivisionId;
  neighborhood: string;
  foundedYear: number;
  nickname: string;
  colors: SchoolColors;
  motif: CrestMotif;
  emblemUrl?: string; // URL opcional (Wikimedia/repositório)
  prestige: number; // 1..100
  community: number; // 1..100
  politicalInfluence?: number; // 1..100 (consideração na liga)
  presidentName?: string;
  presidentTermStartYear?: number;
  presidentTermEndYear?: number;
  budget: number; // caixa disponível em R$
  annualRevenue: number; // receita base prevista em R$
  historicalTitles: number; // títulos na 1ª divisão
  accessTitles: number; // títulos em divisões de acesso
  rivals: string[]; // IDs de escolas rivais diretas
  diplomacy?: Record<string, number>; // relação bilateral 0..100 com outras escolas
  lastRank: number;
  lastSeasonMovement?: 'promoted' | 'relegated' | 'stayed';
  promotionAdaptation?: SchoolPromotionAdaptation | null;
  financialCrisis?: SchoolFinancialCrisis | null;
  patronId?: string | null;
  infrastructure?: SchoolInfrastructure;
  sponsors?: SponsorDeal[];
  loans?: BankLoan[];
  lastSubsidy?: SubsidyRecord | null;
  preparation: SchoolPreparation;
  enredoHistory?: SchoolEnredoHistoryEntry[];
  /** Quantos Carnavais consecutivos a escola já se firmou no grupo atual (exige 5 para solicitar vaga na Holding após subir) */
  seasonsInCurrentDivision?: number;
  /** Ano em que a escola subiu para o grupo atual */
  promotedToCurrentDivisionYear?: number;
  /** Memória dos jurados pelos últimos 4 Carnavais: boas notas geram reputação positiva nas cabines */
  judgeGoodImpressionHistory?: Array<{
    year: number;
    divisionId: DivisionId;
    avgGradeTenths: number;
    rank: number;
    bonusStrength: number;
  }>;
}

export interface SchoolPromotionAdaptation {
  year: number;
  fromDivisionName: string;
  toDivisionName: string;
  fromLeagueAcronym: string;
  toLeagueAcronym: string;
  prestigeLoss: number;
  influenceLoss: number;
  presRelAfter: number;
  seasonsInTier: number;
  settled?: boolean;
}

export interface SchoolFinancialCrisis {
  year: number;
  fineAmount: number;
  unpaidQuota: number;
  severity: 'moderate' | 'severe';
  barracaoDelayPct: number; // ex: 30 ou 45 (%) de atraso no desenvolvimento
  scorePenaltyTenths: IntTenths; // ex: 2 (= -0.2) ou 3 (= -0.3) na apuração
  settled?: boolean; // se quitou multa depois, atenua impacto no desfile
  reason: string;
}

export interface ParadeIncident {
  id: string;
  schoolId: string;
  type: 'penalty' | 'bonus' | 'issue';
  title: string;
  description: string;
  penaltyTenths: IntTenths; // ex: -2 = -0.2 no total geral
  affectedQuesito?: QuesitoId;
  quesitoDeltaTenths?: IntTenths;
}

export type JudgeArchetype =
  | 'tecnico_rigoroso'
  | 'tradicionalista'
  | 'sensivel_arquibancada'
  | 'alinhado_bastidores';

export interface SchoolJudgingWeightSummary {
  /** Índice geral de peso institucional da escola nas cabines (0..100) */
  overallIndex: number;
  /** Diferença em relação à média das escolas da mesma divisão (-35..+35) */
  relativeDelta: number;
  /** Porte oficial calculado (Gigante, Grande, Média-Grande, Média, Emergente, Pequena) */
  sizeTier: SchoolSizeTier;
  /** Nível de influência percebida nas cabines */
  impactTier: 'dominante' | 'forte' | 'equilibrado' | 'desafiador';
  /** Impacto líquido médio aplicado na força dos quesitos (-2.8..+3.6) */
  netStrengthBonus: number;
  /** Componentes individuais (0..100) avaliados pelos jurados */
  components: {
    prestige: number;
    consideration: number;
    community: number;
    socio: number;
    size: number;
    patron: number;
    holding: number;
  };
  /** Se a escola integra a Holding Secreta da Elite da liga */
  holdingStatus: 'core' | 'member' | 'probation' | 'ousted_consideration' | 'none';
  /** Se conta com patrono ativo (ou se o patrono está sob investigação do MP) */
  patronStatus: 'active' | 'investigated' | 'none';
  /** Bônus nas cabines por boas notas nos últimos 4 Carnavais (0..+1.75) */
  goodImpressionBonus?: number;
  /** Quantidade de Carnavais de destaque nos últimos 4 anos lembrados pelos jurados (0..4) */
  goodImpressionYearsCount?: number;
  /** Peso da bandeira da agremiação (0..100) usado para calibrar rigor quando a escola sobe de grupo */
  flagWeightScore?: number;
  /** Rigor extra ("caneta pesada") aplicado a escola recém-promovida conforme peso da bandeira (0..-2.35) */
  promotedScrutinyPenalty?: number;
  /** Principais fatores destacados nas cabines (em português) */
  highlights: string[];
  /** Resumo curto da leitura das cabines sobre o peso da agremiação */
  summary: string;
}

export interface JudgeScore {
  judgeIndex: number; // 0..4
  value: IntTenths; // 90..100
  discarded: boolean;
  discardReason?: 'lowest' | 'highest';
  justification?: string;
  judgeArchetype?: JudgeArchetype;
}

export interface QuesitoResult {
  quesitoId: QuesitoId;
  scores: JudgeScore[];
  validSum: IntTenths;
  discardedSum: IntTenths;
}

export interface SchoolParadeResult {
  schoolId: string;
  paradeNight: number;
  paradeSlot: number;
  enredoTitle: string;
  sambaComposers: string;
  quesitos: Record<QuesitoId, QuesitoResult>;
  incidents: ParadeIncident[];
  totalPenaltyTenths: IntTenths; // <= 0
  totalValidTenths: IntTenths;
  totalDiscardedTenths: IntTenths;
  finalTotalTenths: IntTenths; // totalValidTenths + totalPenaltyTenths
  rank: number;
  isTied: boolean;
  tiebreakerUsed?: string;
  tiebreakerDetail?: string;
  status: 'champion' | 'promoted' | 'relegated' | 'safe';
  judgingWeight?: SchoolJudgingWeightSummary;
}

export interface DivisionAward {
  quesitoId: QuesitoId;
  schoolId: string;
  schoolName: string;
  validSum: IntTenths;
}

export interface SeasonDivisionHistory {
  year: number;
  divisionId: DivisionId;
  divisionName: string;
  city: CityId;
  leagueAcronym: string;
  championId: string;
  championName: string;
  championEnredo: string;
  championScore: IntTenths;
  runnerUpId: string;
  runnerUpName: string;
  runnerUpScore: IntTenths;
  promotedIds: string[];
  relegatedIds: string[];
  standings: Array<{
    schoolId: string;
    schoolName: string;
    rank: number;
    finalTotalTenths: IntTenths;
    totalPenaltyTenths: IntTenths;
    isTied: boolean;
    status: SchoolParadeResult['status'];
    carnavalescoName?: string;
    enredoTitle?: string;
  }>;
  awards: DivisionAward[];
  awardLabel: string;
}

export interface MarketNewsItem {
  id: string;
  year: number;
  city: CityId;
  headline: string;
  detail: string;
  type: 'signing' | 'release' | 'title' | 'regulation';
}

export interface LeagueCouncilElectionVoter {
  schoolId: string;
  schoolName: string;
  vote: 'for' | 'against' | 'abstain';
  reason: string;
  relation?: number; // relação diplomática bilateral 0..100
  voterMoral?: number; // moral da escola votante
}

export interface LeagueCouncilElectionResult {
  year: number;
  divisionId?: DivisionId;
  divisionName?: string;
  candidateSchoolId: string;
  candidateSchoolName: string;
  candidateMoral?: number;
  groupAvgMoral?: number;
  votesFor: number;
  votesAgainst: number;
  abstentions: number;
  elected: boolean;
  replacedSchoolName?: string;
  voters: LeagueCouncilElectionVoter[];
}

export type ManifestationProfileTag =
  | 'Menor caixa'
  | 'Menor peso'
  | 'Risco de queda'
  | 'Recém-promovida'
  | 'Em crise';

export interface RegulationManifestation {
  schoolId: string;
  schoolName: string;
  presidentName: string;
  profileTag: ManifestationProfileTag;
  stance: 'protest' | 'concern' | 'support';
  statement: string;
}

export interface PendingRegulationProposal {
  id: string;
  year: number;
  leagueId: LeagueId;
  divisionId: DivisionId;
  proposerSchoolId: string;
  proposerSchoolName: string;
  proposerPresidentName: string;
  proposedByAI: boolean;
  title: string;
  rationale: string;
  changes: string[];
  proposedRegulation: DivisionRegulation;
  manifestations: RegulationManifestation[];
  status: 'pending' | 'resolved';
}

export interface LeaguePlenaryBallot {
  schoolId: string;
  schoolName: string;
  presidentName: string;
  vote: 'for' | 'against' | 'abstain';
  isTopPresident: boolean;
  isCouncilor?: boolean;
  isHoldingMember?: boolean;
  profileTag?: ManifestationProfileTag;
  reason: string;
}

export type LeaguePresidentDecision =
  | 'sanctioned'
  | 'vetoed'
  | 'tiebreaker_approved'
  | 'override_approved';

export interface LeaguePlenaryVote {
  id: string;
  year: number;
  leagueId: LeagueId;
  divisionId: DivisionId;
  type:
    | 'virada_de_mesa'
    | 'regulation_proposal'
    | 'group_size_review'
    | 'broadcast_contract'
    | 'league_president_election'
    | 'breakaway_league'
    | 'secret_coup'
    | 'inter_league_accord';
  title: string;
  summary: string;
  votesFor: number;
  votesAgainst: number;
  abstentions?: number;
  proposerSchoolId?: string;
  proposerSchoolName?: string;
  proposedByAI?: boolean;
  manifestations?: RegulationManifestation[];
  decidedBySchoolId: string;
  decidedBySchoolName: string;
  decidedByPresidentName: string;
  topPresidentVote: 'for' | 'against';
  /** Palavra final do presidente independente da liga */
  presidentDecision?: LeaguePresidentDecision;
  presidentName?: string;
  presidentRelation?: number;
  presidentNote?: string;
  /** Coirmãs aliadas que se uniram para apoiar/salvar uma aliada */
  alliedCoalitionNames?: string[];
  /** Atuação da Holding Secreta da Elite na plenária */
  holdingMobilized?: boolean;
  holdingCodename?: string;
  holdingProtectedSchools?: string[];
  holdingBlocVotes?: number;
  holdingProtectionSummary?: string;
  /** Avaliação prévia e eventual intervenção do Ministério Público em viradas de mesa */
  mpRiskScore?: number;
  mpRiskLevel?: ProsecutorAlertLevel;
  mpIntervention?: ProsecutorInterventionRecord;
  approved: boolean;
  ballots: LeaguePlenaryBallot[];
}

export interface InterLeaguePromotionAccord {
  id: string;
  year: number;
  city: CityId;
  lowerDivisionId: DivisionId;
  lowerLeagueId: LeagueId;
  upperDivisionId: DivisionId;
  upperLeagueId: LeagueId;
  currentPromotionCount: number;
  requestedPromotionCount: number;
  proposerSchoolId?: string;
  proposerSchoolName: string;
  proposedByAI: boolean;
  rationale: string;
  concessionType?: 'standard' | 'compensatory_guarantee' | 'revenue_share' | 'gradual_cycle';
  concessionLabel?: string;
  negotiationScore?: number; // 0..100 viabilidade político-financeira estimada
  counterOfferPromotionCount?: number;
  status:
    | 'pending_upper_vote'
    | 'pending_lower_plenary'
    | 'approved'
    | 'rejected'
    | 'vetoed'
    | 'lower_rejected';
  upperVotesFor?: number;
  upperVotesAgainst?: number;
  upperAbstentions?: number;
  upperBallots?: LeaguePlenaryBallot[];
  upperPresidentDecision?: LeaguePresidentDecision;
  upperPresidentName?: string;
  upperPresidentNote?: string;
  lowerVotesFor?: number;
  lowerVotesAgainst?: number;
  lowerAbstentions?: number;
  lowerBallots?: LeaguePlenaryBallot[];
  lowerPresidentDecision?: LeaguePresidentDecision;
  lowerPresidentName?: string;
  lowerPresidentNote?: string;
  summary?: string;
}

export interface ElectionCooldown {
  id: string;
  schoolId: string;
  schoolName: string;
  personName: string;
  isPlayer: boolean;
  lostYear: number;
  eligibleYear: number; // lostYear + 5
  reason: 'election_lost' | 'reelection_lost' | 'impeached';
}

export type SchoolObligationStatus = 'pending' | 'paid' | 'defaulted';

export type CaixinhaTierLabel = 'Cota Alta' | 'Cota Média' | 'Cota Básica';

export interface LeagueSchoolObligation {
  schoolId: string;
  schoolName: string;
  divisionId: DivisionId;
  year: number;
  tierLabel: CaixinhaTierLabel;
  amountDue: number;
  amountPaid: number;
  fineAmount: number;
  dueMonth: number; // 1..12 (6 = Agosto)
  status: SchoolObligationStatus;
  paidAtMonth?: number;
  defaultedAtMonth?: number;
}

export interface DivisionSizeVoteBallot {
  schoolId: string;
  schoolName: string;
  presidentName: string;
  vote: 'expand' | 'keep' | 'shrink';
  reason: string;
}

export interface DivisionSizeVoteRecord {
  id: string;
  year: number;
  divisionId: DivisionId;
  previousTarget: number;
  newTarget: number;
  fundBalance: number;
  fundHealthyTarget: number;
  votesExpand: number;
  votesKeep: number;
  votesShrink: number;
  changed: boolean;
  summary: string;
  ballots: DivisionSizeVoteBallot[];
}

export interface CaixinhaAdjustmentRecord {
  year: number;
  cycle: number;
  ratePct: number;
  multiplier: number;
  avgQuotaBefore: number;
  avgQuotaAfter: number;
  note: string;
}

export interface DivisionFundState {
  divisionId: DivisionId;
  year: number;
  balance: number; // saldo acumulado da caixinha do grupo em R$
  healthyTarget: number; // reserva ideal para sustentar o tamanho atual
  annualCostPerSchool: number; // custo de estrutura/subvenção por agremiação
  collectedThisYear: number;
  finesCollectedThisYear: number;
  /** Ciclo de reajuste quinquenal (+7% a cada 5 temporadas) */
  adjustmentCycle?: number;
  adjustmentMultiplier?: number;
  lastAdjustmentYear?: number;
  nextAdjustmentYear?: number;
  adjustmentHistory?: CaixinhaAdjustmentRecord[];
  /** Ativo quando o caixa da liga fica negativo (ex.: multa de 70% do MP), elevando em +30% a contribuição das escolas */
  deficitSurchargeActive?: boolean;
  obligations: Record<string, LeagueSchoolObligation>;
  lastSizeVote?: DivisionSizeVoteRecord;
  sizeVoteHistory: DivisionSizeVoteRecord[]; // últimas 3 temporadas
}

export type EliteHoldingMemberStatus = 'core' | 'member' | 'probation';

export interface EliteHoldingMemberRecord {
  schoolId: string;
  joinedYear: number;
  standing: number; // 0..100 prestígio/confiança interna no núcleo
  patronSponsorId?: string | null; // patrono aliado que apadrinha a vaga
  status: EliteHoldingMemberStatus;
  lastEvaluationNote: string;
}

export type EliteHoldingEventType =
  | 'founded'
  | 'admitted'
  | 'admission_rejected'
  | 'fee_declined'
  | 'expelled'
  | 'left'
  | 'patron_joined'
  | 'patron_left'
  | 'rescue_approved'
  | 'rescue_failed'
  | 'pact_strengthened'
  | 'coup_seized';

export interface EliteHoldingHistoryEvent {
  id: string;
  year: number;
  type: EliteHoldingEventType;
  schoolId?: string;
  schoolName?: string;
  patronId?: string;
  patronName?: string;
  summary: string;
}

export interface EliteHoldingAdmissionBallot {
  schoolId: string;
  schoolName: string;
  presidentName: string;
  diplomacy: number; // 0..100 relação diplomática bilateral com a postulante
  vote: 'for' | 'against' | 'abstain';
  reason: string;
}

export interface EliteHoldingAdmissionVote {
  id: string;
  year: number;
  leagueId: LeagueId;
  applicantSchoolId: string;
  applicantSchoolName: string;
  isPlayerApplicant: boolean;
  avgDiplomacy: number;
  votesFor: number;
  votesAgainst: number;
  abstentions: number;
  approvedByVote: boolean;
  requiredEntryFee: number; // 30% do saldo da conta financeira da escola
  status:
    | 'pending_player_vote'
    | 'awaiting_payment'
    | 'admitted'
    | 'rejected'
    | 'declined_fee';
  ballots: EliteHoldingAdmissionBallot[];
  summary: string;
}

export interface EliteHoldingInvite {
  id: string;
  year: number;
  leagueId: LeagueId;
  schoolId: string;
  sponsorPatronId: string;
  sponsorPatronName: string;
  entryContribution: number; // 30% da conta financeira
  rationale: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface LeagueEliteHolding {
  leagueId: LeagueId;
  codename: string;
  foundedYear: number;
  maxMembers: number;
  commandingPatronIds: string[]; // patronos aliados que comandam a holding
  presidentAligned: boolean;
  presidentAlignmentScore: number; // 0..100 alinhamento do Presidente da Liga com a holding
  cohesion: number; // 0..100 coesão do bloco nas plenárias
  secrecyLevel: number; // 0..100 sigilo da cúpula nos bastidores
  members: EliteHoldingMemberRecord[];
  protectionSuccessCount: number;
  protectionAttemptCount: number;
  pendingPlayerInvite?: EliteHoldingInvite | null;
  pendingApplications?: EliteHoldingAdmissionVote[];
  admissionHistory?: EliteHoldingAdmissionVote[];
  lastChurnYear: number;
  history: EliteHoldingHistoryEvent[];
}

export type ProsecutorAlertLevel = 'baixo' | 'moderado' | 'alto' | 'critico';

export interface ProsecutorInterventionRecord {
  id: string;
  year: number;
  leagueId: LeagueId;
  divisionId: DivisionId;
  divisionName: string;
  sourceType: 'virada_plenary' | 'virada_appeal';
  prosecutorOffice: string;
  annulledDecision: boolean;
  finePct: number; // 20..50
  fineAmount: number;
  fundBalanceBefore: number;
  fundBalanceAfter: number;
  savedSchoolsAffected: string[];
  viradasInWindow: number;
  riskScoreAtAction: number;
  headline: string;
  summary: string;
}

export interface LeagueProsecutorWatch {
  leagueId: LeagueId;
  scrutinyScore: number; // 0..100 vigilância acumulada do Ministério Público
  alertLevel: ProsecutorAlertLevel;
  recentViradaYears: number[]; // anos com viradas de mesa aprovadas/tentadas nos últimos 6 anos
  totalViradasRecorded: number;
  totalInterventions: number;
  lastInterventionYear?: number;
  /** Termo de Ajustamento de Conduta (TAC): durante vigência, nova virada gera anulação quase certa + multa máxima */
  tacActiveUntilYear?: number;
  /** Temporadas consecutivas cumprindo integralmente o regulamento sem virada de mesa */
  consecutiveCleanSeasons?: number;
  /** Histórico de evolução do risco conforme cumprimento ou violação do regulamento */
  complianceHistory?: Array<{
    year: number;
    complied: boolean;
    delta: number;
    note: string;
  }>;
  lastAssessmentSummary: string;
  interventions: ProsecutorInterventionRecord[];
}

export type CoupRiskLevel = 'baixo' | 'moderado' | 'elevado' | 'iminente';

export interface LeagueCoupRiskEvent {
  year: number;
  verdict: 'duvidoso' | 'justo' | 'golpe';
  delta: number;
  summary: string;
}

export interface LeagueCoupRiskWatch {
  leagueId: LeagueId;
  riskScore: number; // 0..100 — sobe com resultados duvidosos, cai com resultados justos
  level: CoupRiskLevel;
  dubiousStreak: number;
  fairStreak: number;
  lastEvaluatedYear?: number;
  lastAssessmentSummary: string;
  history: LeagueCoupRiskEvent[];
}

export interface OustedHoldingProtection {
  schoolId: string;
  schoolName: string;
  leagueId: LeagueId;
  coupYear: number;
  /** Mantém estatuto de "incaível" até este ano (inclusive) para poder se reerguer no grupo */
  incaivelUntilYear: number;
  /** Perde direito de votar em plenárias por 4 anos após o golpe (até este ano inclusive) */
  plenaryVoteBanUntilYear: number;
}

export interface LeagueCouncil {
  leagueId: LeagueId;
  maxSeats: number;
  memberSchoolIds: string[];
  lastElectionYear: number;
  playerAppliedYear?: number;
  lastElection?: LeagueCouncilElectionResult;
  president?: LeaguePresident;
  presidentElectionHistory?: LeaguePresidentElectionRecord[];
  nominatedCandidateBySchool?: Record<string, string>; // schoolId -> nome do representante indicado
  eliteHolding?: LeagueEliteHolding;
  prosecutorWatch?: LeagueProsecutorWatch;
  coupRiskWatch?: LeagueCoupRiskWatch;
  oustedHoldingProtections?: OustedHoldingProtection[];
  plenaryHistory: LeaguePlenaryVote[];
}

export type AppealType =
  | 'anular_penalidade'
  | 'revisao_nota'
  | 'erro_tecnico_pista'
  | 'virada_de_mesa'
  | 'impugnar_rival';

export interface AppealBallot {
  schoolId: string;
  schoolName: string;
  presidentName: string;
  relation: number; // 0..100 relação com a escola recorrente
  vote: 'for' | 'against' | 'abstain';
  reason: string;
}

export interface LeagueAppeal {
  id: string;
  year: number;
  leagueId: LeagueId;
  divisionId: DivisionId;
  appellantSchoolId: string;
  appellantSchoolName: string;
  appellantMoral: number; // politicalInfluence no momento do recurso
  type: AppealType;
  title: string;
  argument: string;
  targetQuesito?: QuesitoId;
  targetSchoolId?: string;
  targetSchoolName?: string;
  status: 'pending' | 'approved' | 'rejected';
  requiredVotes: number;
  votesFor: number;
  votesAgainst: number;
  abstentions: number;
  ballots: AppealBallot[];
  outcomeSummary?: string;
  createdByPlayer?: boolean;
}

export type PressDissatisfactionTone =
  | 'rigor_cabines'
  | 'criterio_desempate'
  | 'desabafo_comunidade';

export interface ApuracaoPressStatement {
  id: string;
  year: number;
  leagueId: LeagueId;
  divisionId: DivisionId;
  schoolId: string;
  schoolName: string;
  presidentName: string;
  rank: number;
  totalSchools: number;
  tone: PressDissatisfactionTone;
  headline: string;
  quote: string;
  triggerReason: string;
  acceptedFinalResult: true;
  communityDelta: number;
  leaguePresRelationDelta: number;
  createdByPlayer?: boolean;
}

export type SeasonPhase = 'preparation' | 'apuracao' | 'offseason';

export type PlayerRole = 'president' | 'carnavalesco';

export interface PresidencyEvent {
  year: number;
  type:
    | 'election_won'
    | 'election_lost'
    | 'term_ended'
    | 'impeachment_survived'
    | 'impeached';
  votesFor: number;
  votesAgainst: number;
  summary: string;
}

export interface PresidencyState {
  schoolId: string;
  termStartYear: number;
  termEndYear: number; // mandato de 3 anos (start + 2)
  approval: number; // 0..100
  reElections: number;
  impeachmentPending: boolean;
  impeachmentReason?: string;
  electionPending: boolean;
  canChangeSchool: boolean;
  lastEvent?: PresidencyEvent;
}

export interface CarnavalescoBarracaoPlan {
  alegoriasCount?: number;
  alegoriaScale: 'compacta' | 'padrao' | 'monumental';
  alasCount: number; // 14..34 alas
  recommendedSambaId?: string | null;
}

export interface CarnavalescoEnredoObligation {
  id: string;
  year: number;
  schoolId: string;
  schoolName: string;
  title: string;
  description: string;
  requiredCategory?: EnredoCategory;
  minQuality?: number;
  deadlineMonth: number; // 4 = Junho
  status: 'pending' | 'fulfilled' | 'missed';
  rewardReputation: number;
  penaltyReputation: number;
  chosenEnredoTitle?: string;
}

export interface CarnavalescoCVEntry {
  year: number;
  city: CityId;
  schoolId: string;
  schoolName: string;
  divisionId: DivisionId;
  divisionName: string;
  divisionTier?: number;
  enredoTitle: string;
  rank: number;
  totalSchools: number;
  finalScoreTenths: IntTenths;
  status: SchoolParadeResult['status'];
  communityDelta: number;
  enredoAvgTenths?: number;
  alegoriasAvgTenths?: number;
  fantasiasAvgTenths?: number;
  quesitosAvgTenths?: number;
  gabaritouCount?: number;
  isMainTitle?: boolean;
  isAccessTitle?: boolean;
}

export interface CarnavalescoRenewalOffer {
  id: string;
  year: number;
  schoolId: string;
  schoolName: string;
  divisionId: DivisionId;
  divisionName: string;
  proposedSalary: number;
  previousSalary: number;
  salaryDeltaPct: number;
  contractYears: number; // 1..3
  basis: 'overall_result' | 'quesito_grades' | 'both';
  overallRank: number;
  totalSchools: number;
  quesitoAvgTenths: number; // média de Enredo + Alegorias + Fantasias em décimos (ex: 99.4)
  enredoAvgTenths: number;
  alegoriasAvgTenths: number;
  fantasiasAvgTenths: number;
  quesitoSummary: string;
  rationale: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
}

export interface CarnavalescoCareer {
  name: string;
  overall: number; // 65..99
  reputation?: number; // 30..100 reputação no mundo do samba
  communityApproval?: number; // 0..100 influência/aprovação na comunidade atual
  titles: number;
  contractEndYear: number;
  salary: number;
  proId: string;
  barracaoPlan?: CarnavalescoBarracaoPlan;
  enredoObligation?: CarnavalescoEnredoObligation | null;
  enredoObligationHistory?: CarnavalescoEnredoObligation[];
  curriculum?: CarnavalescoCVEntry[];
  /** Proposta oficial de renovação recebida ao fim da apuração conforme resultado geral ou notas dos quesitos */
  pendingRenewalOffer?: CarnavalescoRenewalOffer | null;
  /** Nota explicativa do desfecho contratual pós-apuração (renovação aceita, recusada, demissão ou observação) */
  renewalOutcomeNote?: string;
  /** Média em décimos dos quesitos sob responsabilidade do carnavalesco (Enredo, Alegorias, Fantasias) na última apuração */
  lastSeasonQuesitoAvg?: number;
  /** Visibilidade atual do carnavalesco perante presidentes e escolas exigentes (0..100) */
  marketVisibility?: number;
  /** Tendência da visibilidade no mercado */
  visibilityTrend?: MarketVisibilityTrend;
  /** Indica se o carnavalesco foi desligado/demitido pela diretoria após a última apuração */
  isDismissed?: boolean;
  /** Tipo de demissão sofrida */
  dismissedType?: 'poor_performance' | 'contextual' | null;
  /** Motivo detalhado da demissão */
  dismissedReason?: string;
  /** Escola que desligou o carnavalesco na última janela */
  dismissedFromSchoolId?: string | null;
  /** Indica que o carnavalesco está livre no mercado (recusou renovação ou foi desligado) e precisa assinar antes da nova temporada */
  isFreeAgent?: boolean;
  /** Ofertas dinâmicas recebidas de outras agremiações calibradas pela visibilidade e pelo sucesso recente */
  externalOffers?: CarnavalescoExternalOffer[];
  /** Leitura de mercado sobre portas abertas ou fechadas diante de agremiações mais exigentes */
  marketVisibilityNote?: string;
}

export interface CarnavalescoExternalOffer {
  id: string;
  year: number;
  schoolId: string;
  schoolName: string;
  city: CityId;
  divisionId: DivisionId;
  divisionName: string;
  divisionTier: number;
  prestige: number;
  offeredSalary: number;
  salaryDeltaPct: number;
  contractYears: number;
  tierTag: 'gigante' | 'ascensao' | 'equilibrada' | 'reconstrucao';
  pitch: string;
}

export interface LeagueCoupRecord {
  id: string;
  year: number;
  month: number;
  leagueId: LeagueId;
  city: CityId;
  oldLeagueName: string;
  oldLeagueAcronym: string;
  newLeagueName: string;
  newLeagueAcronym: string;
  newHoldingCodename: string;
  newPresidentName: string;
  dissatisfiedSchoolIds: string[];
  dissatisfiedSchoolNames: string[];
  totalLeagueSchools: number;
  dissatisfiedPct: number;
  votesFor: number;
  votesAgainst: number;
  succeeded: boolean;
  holdingSeized: boolean;
  newHoldingSchoolIds?: string[];
  oustedHoldingSchoolIds?: string[];
  oustedHoldingSchoolNames?: string[];
  alliedBlocSchoolNames?: string[];
  coupRiskScoreAtVote?: number;
  summary: string;
}

export type SchoolSizeTier =
  | 'Gigante'
  | 'Grande'
  | 'Média-Grande'
  | 'Média'
  | 'Emergente'
  | 'Pequena';

export interface QuadraProfile {
  schoolId: string;
  quadraName: string;
  capacity: number; // pessoas que cabem na quadra
  quadraLevel: number; // 1..5
  barracaoLevel: number; // 1..5
  socioLevel: number; // 0..5
  socioMembers: number;
  socioMonthlyFee: number;
  socioMonthlyRevenue: number;
  socioAnnualRevenue: number;
  ticketAnnualRevenue: number; // ensaios, feijoadas, eliminatórias
  barCamaroteAnnualRevenue: number;
  sponsorAnnualRevenue: number;
  subsidyAnnualRevenue: number;
  totalAnnualQuadraRevenue: number;
  sizeScore: number; // 0..100
  sizeTier: SchoolSizeTier;
  leagueWeightBonus: number; // impacto no peso político na liga (-8..+18)
  paradeDevBonusPct: number; // impacto no ritmo de barracão/ensaios (-6..+22%)
  aiBitmask: number; // estado binário compactado (Uint32)
  aiActiveFlags: string[];
}

export interface CharacterCareerEntry {
  id: string;
  personName: string;
  isPlayer: boolean;
  year: number;
  city: CityId;
  schoolId: string;
  schoolName: string;
  divisionName: string;
  role: 'president' | 'carnavalesco';
  eventType:
    | 'assumed_presidency'
    | 'elected_from_carnavalesco'
    | 'reelected'
    | 'term_ended'
    | 'impeached'
    | 'resigned'
    | 'hired_carnavalesco'
    | 'invited_from_presidency'
    | 'season_result';
  rank?: number;
  summary: string;
}

export interface SaveSlotMeta {
  id: string;
  name: string;
  year: number;
  monthLabel: string;
  schoolName: string;
  roleLabel: string;
  savedAt: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'schools'
  | 'market'
  | 'council'
  | 'apuracao'
  | 'regulation'
  | 'trophies'
  | 'database';

export interface MathHomeostasisDivisionMetrics {
  divisionId: DivisionId;
  titleHHI: number; // 0..1 concentração de títulos recentes (menor = mais disputa)
  titleEntropy: number; // 0..1 entropia competitiva de Shannon
  budgetGini: number; // 0..1 coeficiente de Gini financeiro
  prestigeMean: number;
  prestigeStd: number;
  avgPayrollRatio: number; // folha / receita média do grupo
  hegemonSchoolId?: string | null;
  hegemonTitlesLast5?: number;
}

export interface MathHomeostasisState {
  version: number;
  lastRunYear: number;
  lastRunMonth: number;
  cyclesExecuted: number;
  totalAutoCorrections: number;
  pidEconomicIntegral: number;
  pidLastEconomicError: number;
  pidMarketHeatIntegral: number;
  generatedTalentsCount: number;
  divisionMetrics: Partial<Record<DivisionId, MathHomeostasisDivisionMetrics>>;
}

export interface GameState {
  version: number;
  saveSlotId?: string;
  saveName?: string;
  year: number;
  week: number; // 1..12 na preparação
  phase: SeasonPhase;
  playerSchoolId: string | null; // null apenas antes de escolher escola na tela inicial
  directorMode: boolean; // campo legado mantido sempre false para compatibilidade de saves antigos
  playerRole?: PlayerRole;
  presidency?: PresidencyState | null;
  carnavalescoCareer?: CarnavalescoCareer | null;
  characterHistory?: CharacterCareerEntry[];
  aiCharacterHistory?: CharacterCareerEntry[];
  selectedCity: CityId;
  selectedDivisionId: DivisionId;
  leagues: Record<LeagueId, League>;
  divisions: Record<DivisionId, Division>;
  schools: Record<string, School>;
  professionals: Record<string, Professional>;
  councils?: Record<LeagueId, LeagueCouncil>;
  divisionFunds?: Partial<Record<DivisionId, DivisionFundState>>;
  broadcastContracts?: Partial<Record<DivisionId, BroadcastContract>>;
  terminatedBroadcastContracts?: BroadcastContract[];
  paradeDrawEvents?: Partial<Record<DivisionId, ParadeDrawEvent>>;
  patrons?: Record<string, Patron>;
  patronInvites?: PatronInvite[];
  patronIncidents?: PatronIncident[];
  pendingRegulationProposals?: PendingRegulationProposal[];
  interLeagueAccords?: InterLeaguePromotionAccord[];
  electionCooldowns?: ElectionCooldown[];
  presidentDiplomacyActed?: Record<string, number>; // `${schoolId}:${leagueId}` -> year*100 + month
  holdingActed?: Record<string, number>; // `${schoolId}:${leagueId}` -> year*100 + month
  sponsorProposals?: SponsorProposal[];
  staffPoachOffers?: StaffPoachOffer[];
  staffMarketHeat?: StaffMarketHeatState;
  economy?: EconomyState;
  mathHomeostasis?: MathHomeostasisState;
  currentResults: Partial<Record<DivisionId, SchoolParadeResult[]>>;
  apuracaoCompleted: Partial<Record<DivisionId, boolean>>;
  history: SeasonDivisionHistory[];
  news: MarketNewsItem[];
  changeLog?: SchoolChangeEvent[];
  appeals?: LeagueAppeal[];
  pressStatements?: ApuracaoPressStatement[];
  coupHistory?: LeagueCoupRecord[];
  diplomacyActed?: Record<string, number>; // chave `${schoolA}:${schoolB}` -> ano da última ação
  enredoPoolSeed?: number;
  /** Registro compacto de títulos de enredos já utilizados em temporadas anteriores (elimina repetições ano a ano sem inflar saves) */
  retiredEnredoTitles?: string[];
  lastSavedAt: string;
}

export const QUESITO_LABELS_RJ: Record<QuesitoId, string> = {
  bateria: 'Bateria',
  samba_enredo: 'Samba-Enredo',
  harmonia: 'Harmonia',
  evolucao: 'Evolução',
  enredo: 'Enredo',
  alegorias: 'Alegorias e Adereços',
  fantasias: 'Fantasias',
  comissao_frente: 'Comissão de Frente',
  mestre_sala_porta_bandeira: 'Mestre-Sala e Porta-Bandeira',
};

export const QUESITO_LABELS_SP: Record<QuesitoId, string> = {
  bateria: 'Bateria',
  samba_enredo: 'Samba-Enredo',
  harmonia: 'Harmonia',
  evolucao: 'Evolução',
  enredo: 'Enredo',
  alegorias: 'Alegoria',
  fantasias: 'Fantasia',
  comissao_frente: 'Comissão de Frente',
  mestre_sala_porta_bandeira: 'Mestre-Sala e Porta-Bandeira',
};

export const QUESITO_SHORT_LABELS: Record<QuesitoId, string> = {
  bateria: 'BAT',
  samba_enredo: 'SAM',
  harmonia: 'HAR',
  evolucao: 'EVO',
  enredo: 'ENR',
  alegorias: 'ALE',
  fantasias: 'FAN',
  comissao_frente: 'COF',
  mestre_sala_porta_bandeira: 'MSPB',
};

export const ALL_QUESITOS: QuesitoId[] = [
  'alegorias',
  'bateria',
  'fantasias',
  'harmonia',
  'comissao_frente',
  'enredo',
  'mestre_sala_porta_bandeira',
  'samba_enredo',
  'evolucao',
];

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  carnavalesco: 'Carnavalesco(a)',
  interprete: 'Intérprete Oficial',
  mestre_bateria: 'Mestre de Bateria',
  casal_mspb: '1º Casal MS/PB',
  coreografo: 'Coreógrafo(a) C. Frente',
  diretor_carnaval: 'Dir. de Carnaval e Harmonia',
};

export const ALL_STAFF_ROLES: StaffRole[] = [
  'carnavalesco',
  'interprete',
  'mestre_bateria',
  'casal_mspb',
  'coreografo',
  'diretor_carnaval',
];

export const ENREDO_CATEGORY_LABELS: Record<EnredoCategory, string> = {
  historico: 'Histórico',
  afro: 'Afro-Brasileiro',
  homenagem: 'Homenagem',
  critico: 'Crítico / Social',
  patrocinado: 'Patrocinado',
  folclorico: 'Folclórico / Cultural',
};

export function getQuesitoLabel(quesitoId: QuesitoId, city: CityId): string {
  return city === 'RJ' ? QUESITO_LABELS_RJ[quesitoId] : QUESITO_LABELS_SP[quesitoId];
}

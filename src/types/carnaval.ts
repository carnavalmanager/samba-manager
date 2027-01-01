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
  | 'SP_BAIRROS_3'
  | 'SP_AVALIACAO';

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
  /** Ano de carência quando a escola apadrinhada cai para a 3ª divisão ou inferior (fica 1 temporada; se não subir, rompe) */
  relegatedGraceSeasonYear?: number;
  /** Idade atual do patrono */
  age?: number;
  /** Ano em que o patrono iniciou sua atuação no mundo do Carnaval (aposentadoria natural após 60+ anos) */
  careerStartYear?: number;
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
  /** Perfil biográfico escrito (origem, formação, estilo artístico, mentores e geração) para carnavalescos */
  writtenProfile?: CarnavalescoWrittenProfile;
  /** ID da escola cuja academia comunitária revelou este Casal MS/PB */
  originAcademySchoolId?: string;
  /** Nota cultural de origem na academia comunitária (ex: "Revelado na Academia da Estação Primeira de Mangueira (2028)") */
  academyOriginNote?: string;
  /** Variação percentual de valor de mercado após a última apuração (ex: +28 após título, -10 após descenso) */
  lastSeasonPriceDeltaPct?: number;
  /** Resumo legível do motivo da valorização/ajuste salarial pós-apuração */
  lastPriceDeltaReason?: string;
  /** Ano da última apuração já aplicada no reajuste de valorização salarial (evita duplicidade) */
  lastAppreciationYear?: number;
  /** Ano em que iniciou atuação no mundo do Carnaval (ciclo geracional de aposentadoria após 60+ anos) */
  careerStartYear?: number;
  /** Fidelidade exclusiva a um único pavilhão (ex.: Neguinho da Beija-Flor, Ernesto Teixeira): jamais atua em outra escola */
  exclusiveSchoolId?: string;
  /** Ano exato de aposentadoria garantida (ex.: Neguinho da Beija-Flor cantando por mais 10 Carnavais antes de se aposentar) */
  fixedRetirementYear?: number;
  bio: string;
  attributes: StaffAttributes;
}

export interface CarnavalescoWrittenProfile {
  originPlace: string; // Ex: "Escola de Belas Artes (EBA-UFRJ) e Barracões da Cidade do Samba"
  originStory: string; // Narrativa escrita detalhada de onde surgiu e sua trajetória inicial
  artisticStyle: string; // Ex: "Barroco Afrodiaspórico & Narrativa Popular"
  aestheticSignature: string; // Assinatura visual e marcas registradas nos desfiles
  mentors: string[]; // Mestres ou escolas formativas que o moldaram
  generationLabel: string; // Ex: "Geração Ouro Contemporânea", "Nova Safra 2027+", "Mestres Consagrados"
  notableEraSummary: string; // Síntese escrita de sua marca nos carnavais passados
}

export type MspbAcademyMethodology =
  | 'tradicao_cortejo' // Foco em sincronia clássica, bailado tradicional e respeito ao pavilhão
  | 'vigor_atletico' // Foco em resistência física, velocidade de giro e fôlego na pista
  | 'teatro_expressao' // Foco em leitura dramatúrgica, cortejo cênico e carisma com jurados
  | 'escola_integral'; // Equilíbrio completo entre técnica, garra comunitária e lapidação de potencial

export type MspbApprenticeRank = 'casal_mirim' | 'terceiro_casal' | 'segundo_casal';

export interface MspbApprenticeCouple {
  id: string;
  schoolId: string;
  city: CityId;
  mestreSalaName: string;
  portaBandeiraName: string;
  displayName: string; // Ex: "Cauã Martins & Dandara Silva"
  age: number; // 16..24 (média do casal)
  rank: MspbApprenticeRank;
  overall: number; // 54..96
  potential: number; // 66..99
  readiness: number; // 0..100 (prontidão para assumir o 1º Pavilhão)
  sincronia: number; // 50..99
  bailado: number; // 50..99
  cortejo: number; // 50..99
  resistencia: number; // 50..99
  communityBond: number; // 50..100 (identificação com a quadra e comunidade)
  trait: string; // Ex: "Giro de Veludo", "Raiz da Quadra", "Cortejo Magnético", "Prodígio do Pavilhão"
  originNote: string; // Breve nota cultural de origem na comunidade
  joinedYear: number;
  seasonsInAcademy: number;
  developmentLog: string[]; // Histórico recente de evolução na academia
}

export interface MspbAcademyGraduate {
  id: string;
  professionalId: string;
  displayName: string;
  originSchoolId: string;
  originSchoolName: string;
  graduatedYear: number;
  graduationOverall: number;
  destination: 'promoted_first_couple' | 'poached_by_rival' | 'graduated_free_agent';
  destinationSchoolId?: string;
  destinationSchoolName?: string;
  transferFee?: number; // Taxa de formação / vitrine paga à escola formadora
}

export interface MspbAcademyState {
  schoolId: string;
  academyName: string; // Ex: "Academia Comunitária do Pavilhão — Mangueira"
  level: number; // 1..5 (estrutura comunitária, professores, sala de espelhos, preparo físico)
  reputation: number; // 35..99 (prestígio formador no circuito RJ/SP)
  methodology: MspbAcademyMethodology;
  coordinatorName: string; // Ex-MS/PB ou baluarte coordenador do projeto social
  annualUpkeep: number; // Custo anual de manutenção da academia
  apprentices: MspbApprenticeCouple[]; // Até 3 casais em formação (2º Casal, 3º Casal, Casal Mirim)
  graduates: MspbAcademyGraduate[]; // Galeria histórica de talentos revelados pela casa
  intensiveCampDoneYear?: number; // Ano em que o ciclo intensivo / intercâmbio foi realizado
  lastSeasonSummary?: string; // Resumo narrativo da safra mais recente
  talentsRevealedCount: number; // Total acumulado de talentos revelados (histórico + jogo)
}

export type CarnavalescoFormationStage =
  | 'assistente_barracao' // Assistente / pesquisador em barracão
  | 'projetista_criacao' // Projetista de alegorias/figurinos e enredista
  | 'estreante_acesso' // Estreante pronto para Bairros/Acesso
  | 'revelacao_safra'; // Joia pronta para disputar grandes projetos

export type CarnavalescoOriginHub =
  | 'eba_ufrj'
  | 'barracao_especial'
  | 'parintins_norte'
  | 'intendente_suburbio'
  | 'uesp_bairros_sp'
  | 'cenografia_teatro_sp'
  | 'pesquisa_afro_cultural';

export interface EmergingCarnavalescoProspect {
  id: string;
  name: string;
  age: number; // 21..32
  city: CityId;
  stage: CarnavalescoFormationStage;
  originHub: CarnavalescoOriginHub;
  originPlace: string;
  originStory: string; // História escrita detalhada de formação e surgimento
  artisticStyle: string;
  aestheticSignature: string;
  mentors: string[];
  formationNotes: string[]; // Crônicas anuais de evolução no dossiê
  overall: number; // 62..88
  potential: number; // 76..98
  creativity: number;
  enredoSkill: number;
  visualSkill: number;
  specialty: EnredoCategory;
  cohortYear: number; // Safra de entrada no dossiê (ex: 2027)
  mentorSchoolId: string | null; // Escola que apadrinha/integra como assistente
  mentorSchoolName?: string;
  readiness: number; // 0..100 (prontidão para assinar como titular)
  graduatedProfessionalId?: string;
  graduatedYear?: number;
  graduatedSchoolName?: string;
}

export interface CarnavalescoGenerationState {
  prospects: EmergingCarnavalescoProspect[]; // Jovens talentos ativos em formação
  graduated: EmergingCarnavalescoProspect[]; // Talentos da nova geração já promovidos ao mercado oficial
  lastRolloverYear: number;
  cohortSummary: string;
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
  /** Subgênero temático específico (ex.: Mitologia & Orixás, Cordel & Sertão, Crônica Urbana) */
  subType?: string;
  /** Identificador canônico do eixo temático para rotatividade inteligente entre escolas e temporadas */
  subjectKey?: string;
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
  /** Idade atual do presidente IA em exercício */
  presidentAge?: number;
  /** Ano de início da atuação do presidente atual no mundo do Carnaval (ciclo geracional de 60+ anos) */
  presidentCareerStartYear?: number;
  /** Histórico completo e contínuo de presidentes da agremiação (preserva período inteiro em reeleições) */
  presidentHistory?: SchoolPresidentHistoryEntry[];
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
  /** Plano de mobilização financeira e esportiva pós-rebaixamento para retorno ao grupo superior */
  relegationComebackPlan?: SchoolRelegationComebackPlan | null;
  /** Estrutura administrativa interna da agremiação: Vice-Presidência, Direção Executiva, Conselho e Secretaria */
  internalBoard?: SchoolInternalBoard;
}

export interface SchoolPresidentHistoryEntry {
  name: string;
  firstStartYear: number;
  lastTermStartYear: number;
  endYear: number | null; // null = mandato vigente
  termsCount: number;
  isPlayer?: boolean;
  endReason?: 'election_lost' | 'term_ended' | 'impeachment' | 'replaced';
  titlesWon?: number;
}

export type VicePresidentProfile =
  | 'articulador_liga'
  | 'guardiao_tradicao'
  | 'captador_recursos'
  | 'opositor_ambicioso';

export type ExecutiveDirectorProfile =
  | 'gestor_profissional'
  | 'estrategista_mercado'
  | 'engenheiro_barracao'
  | 'administrador_popular';

export type CouncilStance = 'aliado' | 'vigilante' | 'dividido' | 'oposicao';

export type GeneralSecretaryProfile =
  | 'juridico_regulamentar'
  | 'protocolo_impecavel'
  | 'relacoes_institucionais'
  | 'gestao_social';

export interface SchoolVicePresidency {
  name: string;
  profile: VicePresidentProfile;
  competence: number; // 45..98
  loyalty: number; // 20..100
  politicalWeight: number; // 40..98
  termStartYear: number;
  lastActionNote?: string;
}

export interface SchoolExecutiveBoard {
  directorName: string;
  profile: ExecutiveDirectorProfile;
  managementSkill: number; // 45..98
  financialControl: number; // 45..98
  barracaoLogistics: number; // 45..98
  termStartYear: number;
  lastActionNote?: string;
}

export type FormerPresidentOppositionPosture =
  | 'fiscalizacao_tecnica'
  | 'cobranca_ativa'
  | 'oposicao_ofensiva';

export type FormerPresidentSeatStatus = 'temporary_automatic' | 'elected_councilor';

export type FormerPresidentOppositionActionType =
  | 'fiscal_vote_approve_caveats'
  | 'fiscal_vote_reject_accounts'
  | 'floor_speech_oversight'
  | 'motion_impeachment_pressure'
  | 'build_council_base';

export type CounselorSuggestionType =
  | 'reinforce_segment'
  | 'boost_barracao'
  | 'financial_discipline'
  | 'league_posture';

export interface CounselorSuggestionRecord {
  id: string;
  year: number;
  month?: number;
  type: CounselorSuggestionType;
  label?: string;
  accepted: boolean;
  aiResponse: string;
  presidentName?: string;
  effectSummary?: string;
}

export interface FormerPresidentCouncilSeat {
  personName: string;
  isPlayer: boolean;
  previousTermStartYear: number;
  previousTermEndYear: number;
  electionLostYear: number;
  /** Ano-limite estrito do assento automático temporário (ano da próxima eleição da escola) */
  expiresAtElectionYear: number;
  status: FormerPresidentSeatStatus;
  /** Direitos estatutários explícitos no Conselho Deliberativo */
  hasVoice: true;
  hasVote: true;
  /** Força política e credibilidade como fiscal/oposição (20..95) */
  oppositionInfluence: number;
  /** Pressão fiscal adicionada ao rigor do Conselho (0..22) */
  fiscalPressure: number;
  /** Postura reativa frente aos resultados e finanças da gestão atual */
  posture: FormerPresidentOppositionPosture;
  /** Controle de ações realizadas na temporada */
  lastActionYear?: number;
  actionsUsedThisYear?: FormerPresidentOppositionActionType[];
  /** Sugestões formais enviadas pelo conselheiro ao Presidente IA (até 2/temporada) */
  suggestionsUsedYear?: number;
  suggestionsSent?: CounselorSuggestionRecord[];
  /** Indica moção formal de impeachment/auditoria protocolada nesta temporada */
  impeachmentMotionYear?: number;
  /** Se a condição de permanência na próxima eleição aguarda decisão do jogador */
  councilElectionPending?: boolean;
  /** Chance estimada (0..100) de conquistar vaga efetiva na eleição do Conselho */
  councilReelectionOddsPct?: number;
  /** Último parecer ou pronunciamento em plenária */
  lastStatement: string;
  /** Total de auditorias e cobranças formais abertas durante o mandato */
  auditsTriggered: number;
}

export interface ElectedFormerPresidentCouncilor {
  personName: string;
  isPlayer: boolean;
  electedYear: number;
  termEndYear: number;
  influence: number;
  lastNote: string;
}

export interface FormerPresidentSeatOutcome {
  personName: string;
  isPlayer: boolean;
  electionYear: number;
  outcome: 'elected_to_council' | 'did_not_run' | 'not_reelected' | 'left_school';
  summary: string;
}

export interface SchoolDeliberativeCouncil {
  chairName: string;
  seatsCount: number; // 21..60 conselheiros
  governmentSupportPct: number; // 18..96 (% de apoio à gestão atual)
  fiscalRigor: number; // 45..98
  stance: CouncilStance;
  lastResolution: string;
  /** Assento automático temporário (voz e voto) do ex-presidente derrotado na última eleição, válido até a próxima eleição */
  formerPresidentSeat?: FormerPresidentCouncilSeat | null;
  /** Ex-presidentes que venceram a eleição do Conselho seguinte e mantiveram cadeira efetiva */
  electedFormerPresidents?: ElectedFormerPresidentCouncilor[];
  /** Histórico recente de transições/expirações de assentos de ex-presidentes */
  seatHistory?: FormerPresidentSeatOutcome[];
}

export interface SchoolGeneralSecretary {
  secretaryName: string;
  profile: GeneralSecretaryProfile;
  complianceRating: number; // 45..98
  bureaucracySpeed: number; // 45..98
  documentationIntegrity: number; // 45..98
  termStartYear: number;
  lastActionNote?: string;
}

export interface SchoolInternalBoard {
  vicePresidency: SchoolVicePresidency;
  executiveBoard: SchoolExecutiveBoard;
  deliberativeCouncil: SchoolDeliberativeCouncil;
  generalSecretary: SchoolGeneralSecretary;
  governanceHealth: number; // 0..100
  lastReorgYear?: number;
  actionsUsedYear?: number;
  actionsUsedOrganIds?: Array<'vice' | 'executive' | 'council' | 'secretary'>;
  chronicle: string[]; // Histórico recente de decisões/movimentações da diretoria
}

export interface SchoolRelegationComebackPlan {
  year: number;
  fromDivisionName: string;
  toDivisionName: string;
  relevanceScore: number;
  intensity: 'total' | 'competitivo' | 'estabilizacao';
  warChestInjected: number;
  summary: string;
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
  /** Índice oficial de relevância e grandeza da escola (0..100) reconhecido pelos jurados */
  relevanceScore?: number;
  /** Boa vontade permanente das cabines para escolas grandes e de alta relevância (0..+2.4) */
  relevanceGoodwillBonus?: number;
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

export interface SeasonParadeChronicleSnapshot {
  enredoCategory?: EnredoCategory;
  enredoSynopsis?: string;
  sambaComposers?: string;
  sambaExcerpt?: string;
  alegoriasProgress?: number;
  fantasiasProgress?: number;
  alegoriasPlanned?: number;
  ensaiosCount?: number;
  investimentoBarracao?: number;
  patrocinioRecebido?: number;
  paradeNight?: number;
  paradeSlot?: number;
  segments?: Partial<Record<StaffRole, string>>;
  gabaritoQuesitos?: QuesitoId[];
  weakestQuesito?: { quesitoId: QuesitoId; lostTenths: number } | null;
  incidents?: string[];
  tiebreakerDetail?: string;
  awardsWon?: QuesitoId[];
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
    paradeDetails?: SeasonParadeChronicleSnapshot;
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
  /** Metadados quando proposta nasce da reação de sobrevivência das escolas IA contra blindagens do Mod Alta Cúpula */
  survivalBlocMeta?: {
    protectedCount: number;
    unprotectedCount: number;
    compressionFactor: number;
    pressureScore: number;
    targetSchoolCountDelta: number;
    baseRelegationOddsPct?: number;
    compressedRelegationOddsPct?: number;
  };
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
    | 'impeached'
    | 'council_seat_won'
    | 'council_seat_lost'
    | 'council_seat_forfeited'
    | 'president_returned'
    | 'president_comeback_lost';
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
  /** Ativo quando o jogador perdeu a eleição presidencial e permanece no Conselho Deliberativo com voz e voto */
  councilOppositionMode?: boolean;
  /** Tipo de assento ocupado pelo jogador no Conselho da escola */
  councilSeatStatus?: 'temporary_automatic' | 'elected_councilor' | 'expired';
  /** Ano-limite estrito do assento temporário (próxima eleição da escola) */
  councilSeatExpiresYear?: number;
  /** True quando chegou a eleição seguinte e o jogador precisa decidir se concorre à Presidência ou ao Conselho */
  councilElectionPending?: boolean;
  /** True quando a eleição presidencial da escola está aberta para o conselheiro tentar voltar ao comando */
  councilPresidentialElectionPending?: boolean;
  /** Nome do ex-presidente (jogador) que ocupa o assento no Conselho */
  formerPresidentName?: string;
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
  | 'youtube'
  | 'apuracao'
  | 'regulation'
  | 'trophies'
  | 'database';

export type YoutubeSambaTrendTag =
  | 'viral_nacional'
  | 'hit_arquibancada'
  | 'favorito_critica'
  | 'crescimento_organico'
  | 'zebra_digital'
  | 'discreto';

export interface YoutubeSambaRankEntry {
  rank: number;
  schoolId: string;
  schoolName: string;
  schoolShortName: string;
  divisionId: DivisionId;
  divisionShortName: string;
  city: CityId;
  enredoTitle: string;
  enredoCategory: EnredoCategory;
  composers: string;
  interpreteName: string;
  interpreteOverall: number;
  mestreBateriaName: string;
  views: number;
  likes: number;
  comments: number;
  replayRatePct: number; // 40..98%
  hypeScore: number; // 20..100
  trendTag: YoutubeSambaTrendTag;
  analystVerdict: string;
  paradeSambaBoost: number; // -0.55 .. +1.35 impacto real na avenida em Fevereiro
  streamingRevenueBonus: number; // receita extra de streaming/engajamento em R$
  previousYearRank?: number | null;
}

export interface DivisionYoutubeSambaRanking {
  year: number;
  divisionId: DivisionId;
  city: CityId;
  publishedMonth: number; // 11 = Janeiro
  totalDivisionViews: number;
  leaderSchoolId: string;
  viralThemeOfYear: EnredoCategory;
  headline: string;
  entries: YoutubeSambaRankEntry[];
}

export interface SeasonYoutubeSambaSnapshot {
  year: number;
  viralThemeOfYear: EnredoCategory;
  rankingsByDivision: Partial<Record<DivisionId, DivisionYoutubeSambaRanking>>;
  nationalTop10: YoutubeSambaRankEntry[];
}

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

/** Limite técnico seguro de inteiro JS para `year * 100 + 12 <= Number.MAX_SAFE_INTEGER` (90 trilhões de anos — jogo sem ano limite). */
export const MAX_SAFE_GAME_YEAR = 90_000_000_000_000;

export interface AltaCupulaRelegationShieldRule {
  /** Ativa ou desativa a blindagem contra rebaixamento nesta divisão */
  enabled: boolean;
  /** Quantidade máxima de escolas protegidas escolhida para a divisão */
  maxSchools: number;
  /** IDs das escolas escolhidas para nunca terminarem a apuração na zona de rebaixamento */
  schoolIds: string[];
  /** Ano inicial de vigência da regra */
  startYear: number;
  /** Duração em anos (temporadas) da proteção */
  durationYears: number;
  /** Quando true, a regra permanece ativa indefinidamente (sem expiração) */
  infinite?: boolean;
}

export interface AltaCupulaTopSixRotationRule {
  /** Ativa ou desativa o revezamento obrigatório entre as 6 primeiras */
  enabled: boolean;
  /** IDs das escolas (até 6) que ficarão sempre revezando no Top 6 da divisão */
  schoolIds: string[];
  /** Ano inicial de vigência da regra */
  startYear: number;
  /** Duração em anos (temporadas) em que as escolas ficarão revezando no Top 6 */
  durationYears: number;
  /** Quando true, a regra permanece ativa indefinidamente (sem expiração) */
  infinite?: boolean;
}

export interface AltaCupulaChampionDayRule {
  /** Ativa ou desativa a regra de dia obrigatório da campeã */
  enabled: boolean;
  /** Dia de desfile de onde sempre sairá a campeã (1..paradeNights) */
  championDay: number;
  /** Ano inicial de vigência da regra */
  startYear: number;
  /** Duração em anos (temporadas) em que a campeã sairá sempre deste dia */
  durationYears: number;
  /** Quando true, a regra permanece ativa indefinidamente (sem expiração) */
  infinite?: boolean;
}

export interface AltaCupulaDivisionConfig {
  relegationShield: AltaCupulaRelegationShieldRule;
  topSixRotation: AltaCupulaTopSixRotationRule;
  championDayRule: AltaCupulaChampionDayRule;
}

export interface AltaCupulaModConfig {
  /** Chave mestra para ativar ou desativar o mod Alta Cúpula */
  enabled: boolean;
  /** Regras do Grupo Fechado por divisão */
  divisions: Partial<Record<DivisionId, AltaCupulaDivisionConfig>>;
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
  /** Registro permanente de títulos de enredos já utilizados em temporadas anteriores (impede repetição de temas antigos ou de rivais) */
  retiredEnredoTitles?: string[];
  /** Janela rotativa dos eixos temáticos centrais usados nas temporadas recentes para garantir alta diversidade anual */
  retiredSubjectKeys?: string[];
  /** Academias comunitárias de formação de casais de Mestre-Sala e Porta-Bandeira (todas as escolas: jogador + IA) */
  mspbAcademies?: Record<string, MspbAcademyState>;
  /** Dossiê ativo da formação das novas gerações de carnavalescos (RJ & SP) */
  carnavalescoGeneration?: CarnavalescoGenerationState;
  /** Ranking oficial de Janeiro dos sambas-enredo mais ouvidos no YouTube (todas as divisões) */
  youtubeSambaRankings?: Partial<Record<DivisionId, DivisionYoutubeSambaRanking>>;
  /** Top 10 geral RJ+SP da temporada atual no YouTube (Janeiro) */
  youtubeNationalTop10?: YoutubeSambaRankEntry[];
  /** Histórico anual dos rankings de Janeiro no YouTube (últimas 12 temporadas) */
  youtubeSambaHistory?: SeasonYoutubeSambaSnapshot[];
  /** Mod "Alta Cúpula" (Grupo Fechado) configurável no Editor do Jogo */
  altaCupulaMod?: AltaCupulaModConfig;
  /** Bloqueio de 1 temporada para profissionais que recusaram proposta de uma escola (`${schoolId}:${proId}` -> ano da recusa) */
  rejectedStaffOffers?: Record<string, number>;
  /** Registro recente das movimentações diplomáticas autônomas entre escolas controladas pela IA */
  aiDiplomacyLog?: AiDiplomacyEvent[];
  /** Impressões digitais recentes de falas usadas em plenárias para impedir repetições entre sessões */
  usedPlenarySpeechHashes?: string[];
  lastSavedAt: string;
}

export interface AiDiplomacyEvent {
  id: string;
  year: number;
  city: CityId;
  leagueId: LeagueId;
  divisionId?: DivisionId;
  actorSchoolId: string;
  targetSchoolId: string;
  kind: 'alliance' | 'visit' | 'survival_pact' | 'rivalry' | 'reconciliation';
  relationDelta: number;
  newRelation: number;
  headline: string;
  detail: string;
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

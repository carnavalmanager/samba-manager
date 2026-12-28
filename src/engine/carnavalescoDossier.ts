import {
  CarnavalescoFormationStage,
  CarnavalescoGenerationState,
  CarnavalescoOriginHub,
  CarnavalescoSeasonRecord,
  CarnavalescoWrittenProfile,
  CityId,
  ENREDO_CATEGORY_LABELS,
  EmergingCarnavalescoProspect,
  EnredoCategory,
  GameState,
  MarketNewsItem,
  Professional,
  School,
  SchoolChangeEvent,
  getQuesitoLabel,
} from '../types/carnaval';
import { computeCarnavalescoCareerSummary, formatQuesitoAvg } from './carnavalescoHistory';

function estimateCarnavalescoSalary(tier: number, overall: number): number {
  const tierFactor =
    tier === 1 ? 1.0 : tier === 2 ? 0.55 : tier === 3 ? 0.3 : tier === 4 ? 0.18 : 0.12;
  const raw = (90_000 + Math.max(0, overall - 60) * 11_000) * tierFactor;
  return Math.max(18_000, Math.round(raw / 5000) * 5000);
}

function appendDossierChange(state: GameState, ev: SchoolChangeEvent): GameState {
  return {
    ...state,
    changeLog: [ev, ...(state.changeLog ?? [])].slice(0, 260),
  };
}

function appendDossierNews(state: GameState, item: MarketNewsItem): GameState {
  return {
    ...state,
    news: [item, ...(state.news ?? [])].slice(0, 120),
  };
}

export const FORMATION_STAGE_LABELS: Record<CarnavalescoFormationStage, string> = {
  assistente_barracao: 'Assistente de Barracão',
  projetista_criacao: 'Projetista & Enredista',
  estreante_acesso: 'Estreante de Acesso/Bairros',
  revelacao_safra: 'Revelação da Safra',
};

export const ORIGIN_HUB_LABELS: Record<CarnavalescoOriginHub, string> = {
  eba_ufrj: 'Escola de Belas Artes (EBA-UFRJ)',
  barracao_especial: 'Barracões do Grupo Especial',
  parintins_norte: 'Escola de Parintins & Arte Amazônica',
  intendente_suburbio: 'Intendente Magalhães & Subúrbio Carioca',
  uesp_bairros_sp: 'Bairros da UESP & Quadras Paulistanas',
  cenografia_teatro_sp: 'Cenografia, Teatro & Moda (SP)',
  pesquisa_afro_cultural: 'Pesquisa Histórica & Cultura Afro-Brasileira',
};

const CURATED_CARNAVALESCO_PROFILES: Record<string, CarnavalescoWrittenProfile> = {
  'leandro vieira': {
    originPlace: 'Escola de Belas Artes (EBA-UFRJ) e escolas do subúrbio carioca (Caprichosos de Pilares)',
    originStory:
      'Formado em Artes Visuais pela Escola de Belas Artes da UFRJ, Leandro Vieira iniciou sua trajetória no carnaval mergulhando na pesquisa histórica popular e nos barracões da Série A, ganhando projeção nacional na Caprichosos de Pilares em 2015. No ano seguinte, recebeu o voto de confiança da Estação Primeira de Mangueira e conquistou o Grupo Especial já na estreia (2016) com o antológico tributo a Maria Bethânia. Desde então consolidou-se como um dos maiores narradores visuais do século XXI, unindo rigor documental, brasilidade e emoção popular.',
    artisticStyle: 'Narrativa Histórica Popular & Estética Brasis',
    aestheticSignature:
      'Alegorias escultóricas de leitura cristalina, paleta cromática sofisticada com forte identidade popular, fantasias ricas em simbologia e enredos que revisitam a história do Brasil sob a ótica do povo.',
    mentors: ['Escola de Belas Artes (UFRJ)', 'Tradição de Fernando Pamplona', 'Barracões do Subúrbio Carioca'],
    generationLabel: 'Geração Ouro Contemporânea',
    notableEraSummary:
      'Multi-campeão do Especial pela Mangueira (2016 e 2019 — com o icônico "História pra Ninar Gente Grande") e pela Imperatriz Leopoldinense (2023), além de títulos marcantes na Série Ouro com Império Serrano e União de Maricá.',
  },
  'tarcisio zanon': {
    originPlace: 'Cantagalo (Interior do RJ), arquitetura/design e projetos de acesso (Estácio de Sá)',
    originStory:
      'Natural de Cantagalo, no interior fluminense, Tarcísio Zanon construiu sua formação entre o design, a pesquisa afro-brasileira e os barracões da Série A, destacando-se na Estácio de Sá antes de formar uma parceria histórica com Marcus Ferreira na Unidos do Viradouro. Assumindo a criação solo em Niterói, revolucionou o acabamento alegórico da Sapucaí com enredos de densidade espiritual, precisão técnica e acabamento plástico quase cinematográfico.',
    artisticStyle: 'Monumentalidade Afro-Contemporânea & Precisão Plástica',
    aestheticSignature:
      'Esculturas hiper-realistas de altíssimo acabamento, iluminação dramática, soluções cênicas integradas à comissão de frente e enredos que entrelaçam ancestralidade, ciência e cultura popular.',
    mentors: ['Barracões da Série A', 'Parceria com Marcus Ferreira', 'Oficinas de Niterói'],
    generationLabel: 'Geração Ouro Contemporânea',
    notableEraSummary:
      'Multicampeão do Grupo Especial com a Unidos do Viradouro (2020, 2024 com o histórico "Arroboboi, Dangbé" e 2026 com "Pra Cima, Ciça!"), alcançando marcas raríssimas de gabarito nos quesitos plásticos.',
  },
  'gabriel haddad & leonardo bora': {
    originPlace: 'Pesquisa Acadêmica (UFRJ/PUC-Rio) e Cubango na Série A',
    originStory:
      'A dupla Gabriel Haddad e Leonardo Bora emergiu da confluência entre a pesquisa literária, o design e a vivência intensa nos barracões da Série A — especialmente na Acadêmicos do Cubango, onde encantaram a crítica com desfiles artesanais e poéticos. Contratados pela Grande Rio, transformaram a estética da escola de Caxias com enredos de matriz afro-religiosa e indígena de altíssima sofisticação intelectual e visual, antes de levar sua assinatura criativa para a Unidos de Vila Isabel.',
    artisticStyle: 'Poética Afro-Indígena & Artesanato Monumental',
    aestheticSignature:
      'Texturas orgânicas, palha, barro, simbologia de terreiro, figuras míticas reinterpretadas com olhar contemporâneo e enredos de forte densidade poética e antropológica.',
    mentors: ['Acadêmicos do Cubango', 'Pesquisa Cultural da UFRJ', 'Artesanato Popular Brasileiro'],
    generationLabel: 'Geração Renovadora (2018+)',
    notableEraSummary:
      'Conquistaram o inédito campeonato do Grupo Especial da Grande Rio em 2022 com o revolucionário enredo sobre Exu ("Fala, Majeté! Sete Chaves de Exu"), colecionando notas máximas em Enredo e Fantasias.',
  },
  'paulo barros': {
    originPlace: 'Ilha do Governador, Vizinha Faladeira e Virada Histórica na Unidos da Tijuca',
    originStory:
      'Ex-comissário de voo apaixonado por espetáculo e cinema, Paulo Barros começou sua caminhada carnavalesca na Vizinha Faladeira e na Paraíso do Tuiuti, no acesso carioca, até provocar um terremoto estético na Sapucaí em 2004 com o lendário "Carro do DNA" na Unidos da Tijuca. Sua chegada mudou para sempre a linguagem das alegorias vivas, das comissões de frente teatrais e da comunicação imediata com a arquibancada.',
    artisticStyle: 'Espetáculo Cênico, Alegorias Humanas & Ilusionismo Pop',
    aestheticSignature:
      'Coreografias humanas integradas às alegorias, efeitos especiais surpreendentes, humor inteligente, ritmo cinematográfico e desfiles que dialogam diretamente com o imaginário popular.',
    mentors: ['Vizinha Faladeira', 'Cinema & Teatro de Espetáculo', 'Barracões da Tijuca'],
    generationLabel: 'Mestres Revolucionários',
    notableEraSummary:
      'Tetracampeão do Grupo Especial (Unidos da Tijuca 2010, 2012, 2014 e Portela 2017 — quebrando um jejum histórico de 33 anos em Madureira), referência absoluta em criatividade e impacto visual.',
  },
  'renato lage': {
    originPlace: 'Cenografia da TV Globo, Escola de Fernando Pamplona e Era de Ouro na Mocidade',
    originStory:
      'Formado no berço da revolução visual do carnaval carioca ao lado de Fernando Pamplona e na cenografia televisiva, Renato Lage construiu um dos currículos mais longevos e respeitados da história do samba. Da explosão futurista na Mocidade Independente de Padre Miguel nos anos 1990 à consolidação estética no Salgueiro, Portela e no retorno a Padre Miguel, sua assinatura atravessa décadas unindo tecnologia, néon, leitura clara e grandiosidade.',
    artisticStyle: 'High-Tech Carnavalesco, Cenografia Monumental & Pop Brasileiro',
    aestheticSignature:
      'Estruturas arrojadas, uso magistral de iluminação, acabamentos metálicos e futuristas aliados a homenagens vibrantes à música e à cultura brasileira.',
    mentors: ['Fernando Pamplona', 'Cenografia da TV Brasileira', 'Linhagem de Padre Miguel'],
    generationLabel: 'Mestres Consagrados',
    notableEraSummary:
      'Múltiplos títulos do Grupo Especial pela Mocidade Independente (1990, 1991, 1996) e pelo Acadêmicos do Salgueiro (2009), eternizando a estética moderna do Sambódromo.',
  },
  'joao vitor araujo': {
    originPlace: 'Oficinas de Barracão da Baixada, Império Serrano e Paraíso do Tuiuti',
    originStory:
      'Cria dos barracões cariocas e forjado nas divisões de acesso, João Vitor Araújo chamou a atenção do mundo do samba pelo refinamento plástico e pela força narrativa de seus projetos na Rocinha, Cubango, Viradouro e Paraíso do Tuiuti. Ao assumir a Beija-Flor de Nilópolis, imprimiu uma leitura vigorosa, luxuosa e profundamente enraizada na identidade afro-brasileira da Baixada Fluminense.',
    artisticStyle: 'Luxo Ancestral & Dramaturgia de Avenida',
    aestheticSignature:
      'Fantasias suntuosas de leitura impecável, alegorias imponentes com riqueza escultórica e forte carga emocional na relação entre enredo e comunidade.',
    mentors: ['Barracões da Baixada Fluminense', 'Linhagem de Laíla e Nilópolis'],
    generationLabel: 'Geração Ouro Contemporânea',
    notableEraSummary:
      'Campeão do Grupo Especial pela Beija-Flor (2025, na despedida de Neguinho da Beija-Flor) e vice-campeão histórico em 2026 com "Bembé do Mercado", consolidando-se na primeira prateleira do carnaval.',
  },
  'sidnei franca': {
    originPlace: 'Mocidade Alegre (SP) — de compositor e diretor a multicampeão no Anhembi e na Sapucaí',
    originStory:
      'Nascido e criado no chão da Mocidade Alegre, no Bairro do Limão em São Paulo, Sidnei França percorreu todas as engrenagens de uma escola de samba — da ala musical e pesquisa ao barracão — antes de se tornar o carnavalesco mais vitorioso de sua geração no Carnaval Paulistano. Após empilhar títulos na Morada do Samba, na Águia de Ouro e na Vai-Vai, cruzou a Via Dutra para comandar a Estação Primeira de Mangueira no Rio de Janeiro.',
    artisticStyle: 'Enredo Literário, Coerência Narrativa & Força Comunitária',
    aestheticSignature:
      'Projetos minuciosamente amarrados do abre-alas ao último setor, clareza absoluta no desenvolvimento do enredo, acabamento refinado e respeito profundo às tradições de cada pavilhão.',
    mentors: ['Comunidade da Mocidade Alegre', 'Solange Cruz', 'Escolas do Anhembi'],
    generationLabel: 'Geração Ouro Contemporânea',
    notableEraSummary:
      'Multicampeão do Grupo Especial de São Paulo (Mocidade Alegre 2009, 2012, 2013, 2014 e Águia de Ouro 2020), hoje uma das maiores pontes artísticas entre o Anhembi e a Marquês de Sapucaí.',
  },
  'jorge silveira': {
    originPlace: 'Escola de Belas Artes, Série A Carioca (Viradouro/São Clemente) e Sucesso em SP e RJ',
    originStory:
      'Artista plástico e pesquisador de rara sensibilidade, Jorge Silveira despontou nos barracões do Rio de Janeiro pela versatilidade e acabamento impecável na Viradouro e na São Clemente. Em São Paulo, protagonizou um ciclo brilhante na Dragões da Real e na Mocidade Alegre — devolvendo à Morada do Samba títulos consecutivos no Anhembi — antes de assumir o desafio de liderar o Acadêmicos do Salgueiro na Sapucaí.',
    artisticStyle: 'Realismo Fantástico Brasileiro & Sofisticação Cromática',
    aestheticSignature:
      'Alegorias teatrais de grande impacto visual, figurinos de modelagem apurada e narrativas sensíveis que celebram ícones e culturas regionais do Brasil.',
    mentors: ['Escola de Belas Artes', 'Barracões do Rio e do Anhembi'],
    generationLabel: 'Geração Ouro Contemporânea',
    notableEraSummary:
      'Bicampeão do Especial de São Paulo pela Mocidade Alegre (2023 e 2024) e destaque de topo na Sapucaí com o Acadêmicos do Salgueiro.',
  },
  'caio araujo': {
    originPlace: 'Nova Escola Paulistana de Barracão, Equipes Criativas do Anhembi e Mocidade Alegre',
    originStory:
      'Representante brilhante da nova geração formada diretamente na rotina exigente dos barracões da Fábrica do Samba em São Paulo, Caio Araújo cresceu como projetista e braço criativo em grandes desfiles antes de receber a missão de comandar a Mocidade Alegre. Respondeu à altura logo de início, mantendo a hegemonia da Morada do Samba com frescor estético e rigor técnico.',
    artisticStyle: 'Contemporaneidade Paulistana & Rigor de Fábrica do Samba',
    aestheticSignature:
      'Equilíbrio cirúrgico entre leitura de enredo, acabamento limpo de fantasias e grandiosidade alegórica sob medida para os critérios do Anhembi.',
    mentors: ['Jorge Silveira', 'Fábrica do Samba (SP)', 'Mocidade Alegre'],
    generationLabel: 'Nova Geração Consagrada (2024+)',
    notableEraSummary:
      'Campeão do Grupo Especial de São Paulo em 2026 pela Mocidade Alegre com "Malunga Léa, Rapsódia de uma Deusa Negra", consolidando a força dos novos carnavalescos paulistanos.',
  },
  'jorge freitas': {
    originPlace: 'Belo Horizonte, Gaviões da Fiel e Consagração Histórica no Anhembi',
    originStory:
      'Mineiro que encontrou no carnaval de São Paulo o palco para sua genialidade plástica, Jorge Freitas construiu uma das trajetórias mais vencedoras da história do Anhembi. Passando por Gaviões da Fiel, Rosas de Ouro, Império de Casa Verde e Mancha Verde, elevou o padrão de luxo, iluminação e acabamento alegórico do carnaval paulistano.',
    artisticStyle: 'Luxo Clássico do Anhembi & Grandiosidade Plástica',
    aestheticSignature:
      'Carros monumentais com acabamento refinado, explosão de brilho controlado, uso magistral de plumas e esculturas de forte impacto visual.',
    mentors: ['Gaviões da Fiel', 'Tradição Plástica Paulista'],
    generationLabel: 'Mestres Consagrados',
    notableEraSummary:
      'Multicampeão do Grupo Especial de São Paulo (Gaviões 2002/2003, Rosas de Ouro 2010, Império de Casa Verde 2016 e Mancha Verde 2019/2022), um dos maiores nomes da história do Anhembi.',
  },
  'edson pereira': {
    originPlace: 'Barracões do Rio, Inocentes de Belford Roxo, Unidos de Padre Miguel e Salgueiro',
    originStory:
      'Oriundo das escolas de acesso e do subúrbio fluminense, Edson Pereira ganhou fama de artesão incansável e mestre das grandes esculturas na Unidos de Padre Miguel e na Vila Isabel. Sua linguagem forte, exuberante e de leitura direta o levou ao Salgueiro e à Unidos da Tijuca, sempre entregando conjuntos plásticos de enorme pujança visual.',
    artisticStyle: 'Barroco Exuberante & Escultura Monumental',
    aestheticSignature:
      'Esculturas imponentes, fantasias volumosas e detalhadas, cores intensas e forte exaltação da memória negra e popular.',
    mentors: ['Unidos de Padre Miguel', 'Escolas da Série Ouro'],
    generationLabel: 'Geração Ouro Contemporânea',
    notableEraSummary:
      'Acumulou prêmios de destaque em Alegorias e Fantasias na Série Ouro e no Especial, liderando desfiles memoráveis na Vila Isabel, Salgueiro e Unidos da Tijuca.',
  },
  'jack vasconcelos': {
    originPlace: 'Escola de Belas Artes (EBA-UFRJ), Acadêmicos do Cubango e Revolução na Tuiuti',
    originStory:
      'Formado na EBA-UFRJ e lapidado no barracão da Cubango e da Viradouro, Jack Vasconcelos entrou definitivamente para a história do carnaval em 2018 ao conceber o icônico e cortante "Meu Deus, Meu Deus, Está Extinta a Escravidão?" na Paraíso do Tuiuti — um dos desfiles políticos mais impactantes de todos os tempos.',
    artisticStyle: 'Crítica Social Ácida & Dramaturgia Histórica',
    aestheticSignature:
      'Enredos afiados com camadas simbólicas profundas, alegorias de impacto narrativo imediato e forte diálogo entre história brasileira e questões contemporâneas.',
    mentors: ['Escola de Belas Artes (UFRJ)', 'Tradição Crítica de Joãosinho Trinta e Pamplona'],
    generationLabel: 'Geração Ouro Contemporânea',
    notableEraSummary:
      'Vice-campeão inesquecível de 2018 pela Paraíso do Tuiuti e autor de projetos celebrados na Mocidade e na Unidos da Tijuca.',
  },
  'andre rodrigues': {
    originPlace: 'Intendente Magalhães, Equipe de Criação da Cidade do Samba e Portela',
    originStory:
      'Símbolo da ascensão meteórica de talentos forjados na Intendente Magalhães e nas equipes de criação da Cidade do Samba, André Rodrigues destacou-se pela pesquisa afro-brasileira rigorosa e pela sensibilidade estética. Após parcerias vitoriosas no Especial, assumiu o desafio monumental de assinar os desfiles da Portela.',
    artisticStyle: 'Pesquisa Afro-Brasileira & Poética Urbana',
    aestheticSignature:
      'Narrativas densas sobre memória negra, figurinos de caimento elegante e uso poético de símbolos tradicionais da escola.',
    mentors: ['Intendente Magalhães', 'Oficinas da Cidade do Samba'],
    generationLabel: 'Nova Geração Consagrada (2022+)',
    notableEraSummary:
      'Integrou a nova safra que renovou a pesquisa estética do Grupo Especial carioca, comandando grandes projetos na Beija-Flor e na Portela.',
  },
  'antonio gonzaga': {
    originPlace: 'EBA-UFRJ, Portela e Ascensão na Cidade do Samba (Grande Rio)',
    originStory:
      'Nascido artisticamente nos cursos da Escola de Belas Artes da UFRJ e nas pesquisas de enredo do carnaval carioca, Antônio Gonzaga chamou atenção na Série Ouro e na Portela antes de assumir a responsabilidade de dar sequência à fase vencedora da Acadêmicos do Grande Rio.',
    artisticStyle: 'Estética Contemporânea & Cultura Regional Brasileira',
    aestheticSignature:
      'Composição gráfica limpa, valorização da fauna, flora e culturas regionais brasileiras com frescor contemporâneo.',
    mentors: ['Escola de Belas Artes (UFRJ)', 'Portela'],
    generationLabel: 'Nova Geração Consagrada (2023+)',
    notableEraSummary:
      'Um dos nomes mais promissores da nova geração do Grupo Especial do Rio de Janeiro, somando maturidade narrativa e identidade visual própria.',
  },
};

function normalizeKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Retorna o perfil biográfico escrito completo de QUALQUER carnavalesco (curado,
 * graduado do dossiê, jogador ou IA de qualquer divisão) de forma determinística e sem erros.
 */
export function getCarnavalescoWrittenProfile(
  pro: Professional,
  state?: GameState
): CarnavalescoWrittenProfile {
  if (pro.writtenProfile) return pro.writtenProfile;

  const key = normalizeKey(pro.name);
  if (CURATED_CARNAVALESCO_PROFILES[key]) {
    return CURATED_CARNAVALESCO_PROFILES[key];
  }

  // Fallback inteligente e autêntico baseado em cidade, idade, atributos e histórico real do jogo
  const rand = seededRand(hashSeed(`profile_${pro.id}_${pro.name}`));
  const isRJ = pro.cityOrigin === 'RJ';
  const inferredSpecialty: EnredoCategory =
    (pro.attributes.leituraEnredo ?? pro.overall) >= (pro.attributes.luxo ?? pro.overall) + 3
      ? 'historico'
      : (pro.attributes.criatividade ?? pro.overall) >= (pro.attributes.luxo ?? pro.overall) + 3
        ? 'critico'
        : (['afro', 'folclorico', 'homenagem', 'historico'] as EnredoCategory[])[
            hashSeed(pro.id) % 4
          ];
  const specialtyLabel = ENREDO_CATEGORY_LABELS[inferredSpecialty] ?? 'Cultural';
  const currentSchool = pro.schoolId && state ? state.schools[pro.schoolId] : null;
  const seasons = pro.careerSeasons ?? [];
  const earliest = seasons.length > 0 ? [...seasons].sort((a, b) => a.year - b.year)[0] : null;
  const mainTitles = seasons.filter((s) => s.isMainTitle).length;
  const accessTitles = seasons.filter((s) => s.isAccessTitle).length;

  const originsRJ = [
    'Barracões da Intendente Magalhães e oficinas do subúrbio carioca',
    'Escola de Belas Artes (EBA-UFRJ) e equipes de criação da Cidade do Samba',
    'Escolas da Zona Norte do Rio de Janeiro, atuando como aderecista e projetista',
    'Circuitos culturais de Niterói e da Baixada Fluminense',
    'Pesquisa cultural e teatro de rua no Centro do Rio de Janeiro',
  ];
  const originsSP = [
    'Quadras tradicionais dos bairros da UESP e oficinas da Zona Leste paulistana',
    'Equipes de criação da Fábrica do Samba e ateliês de cenografia em São Paulo',
    'Barracões da Zona Norte de São Paulo, começando como desenhista de figurinos',
    'Cursos de moda, cenografia teatral e blocos afro da capital paulista',
    'Escolas de acesso do Anhembi, lapidado no trabalho coletivo de barracão',
  ];

  const originPlace = isRJ
    ? originsRJ[Math.floor(rand() * originsRJ.length)]
    : originsSP[Math.floor(rand() * originsSP.length)];

  const generationLabel =
    pro.age >= 55
      ? 'Mestres Veteranos'
      : pro.age >= 42
        ? 'Geração Consagrada'
        : pro.age >= 32
          ? 'Geração Contemporânea'
          : 'Nova Safra em Ascensão';

  const styleMap: Record<EnredoCategory, { style: string; sig: string }> = {
    afro: {
      style: 'Estética Afro-Diaspórica & Ancestralidade',
      sig: 'Valoriza ritos, cores simbólicas de matriz africana, texturas artesanais e forte conexão espiritual com a comunidade.',
    },
    historico: {
      style: 'Narrativa Histórica & Rigor Documental',
      sig: 'Constrói desfiles didáticos e cinematográficos, com pesquisa minuciosa de época e leitura clara nos setores.',
    },
    homenagem: {
      style: 'Biografias Poéticas & Tributo Popular',
      sig: 'Transforma trajetórias de artistas e personalidades em desfiles emocionantes, próximos da arquibancada.',
    },
    critico: {
      style: 'Carnaval Crítico, Sátira & Engajamento Social',
      sig: 'Usa ironia, impacto visual provocador e alegorias conceituais para levantar debates urgentes na avenida.',
    },
    folclorico: {
      style: 'Brasilidade Mítica & Folclore Regional',
      sig: 'Mistura lendas, festas populares e artesanato regional com paletas vibrantes e alegorias lúdicas.',
    },
    patrocinado: {
      style: 'Projetos Temáticos de Alto Impacto Visual',
      sig: 'Equilibra viabilidade financeira, acabamento luxuoso e soluções cenográficas capazes de encantar público e jurados.',
    },
  };

  const st = styleMap[inferredSpecialty] ?? styleMap.folclorico;
  const mentorsPool = isRJ
    ? ['Barracões da Cidade do Samba', 'Tradição da Intendente Magalhães', 'Artesãos do Subúrbio Carioca', 'EBA-UFRJ']
    : ['Fábrica do Samba (SP)', 'Mestres da UESP', 'Ateliês do Anhembi', 'Cenografia Paulistana'];
  const m1 = mentorsPool[Math.floor(rand() * mentorsPool.length)];
  const m2 = mentorsPool[(Math.floor(rand() * mentorsPool.length) + 1) % mentorsPool.length];

  const debutPart = earliest
    ? `Seu primeiro registro de destaque documentado ocorreu em ${earliest.year}, assinando "${earliest.enredoTitle}" pela ${earliest.schoolName} (${earliest.divisionName}).`
    : currentSchool
      ? `Atualmente lidera o projeto artístico da ${currentSchool.name}, imprimindo sua identidade no barracão.`
      : `Constrói seu nome no circuito ${isRJ ? 'carioca' : 'paulistano'} com foco em projetos de forte identidade ${specialtyLabel.toLowerCase()}.`;

  const originStory = `Surgiu artisticamente a partir de ${originPlace}, acumulando vivência prática em pesquisa de enredo, desenho de fantasias e escultura de barracão. Com ${pro.age} anos e perfil voltado a temáticas de perfil ${specialtyLabel}, consolidou uma linguagem reconhecida pela ${(pro.attributes.criatividade ?? pro.overall) >= (pro.attributes.luxo ?? pro.overall) ? 'ousadia criativa e frescor estético' : 'disciplina técnica e acabamento rigoroso na pista'}. ${debutPart}`;

  const notableEraSummary =
    mainTitles > 0
      ? `Soma ${mainTitles} título(s) no Grupo Especial${accessTitles > 0 ? ` e ${accessTitles} de acesso` : ''}, firmando-se como nome de peso na disputa pelas primeiras colocações.`
      : accessTitles > 0
        ? `Dono de ${accessTitles} título(s) em divisões de acesso/bairros, com reputação de entregar desfiles competitivos e muito bem acabados.`
        : seasons.length > 0
          ? `Acumula ${seasons.length} carnaval(is) registrados no dossiê, construindo regularidade nos quesitos plásticos e buscando afirmação definitiva.`
          : `Trajetória em construção na nova era do carnaval (${state?.year ?? 2027}+), pronto para escrever capítulos marcantes na avenida.`;

  return {
    originPlace,
    originStory,
    artisticStyle: st.style,
    aestheticSignature: st.sig,
    mentors: m1 === m2 ? [m1] : [m1, m2],
    generationLabel,
    notableEraSummary,
  };
}

/**
 * Gera uma crônica escrita realista para qualquer carnaval (histórico ou simulado)
 * de um carnavalesco, incorporando notas reais, gabaritos, prêmios e drama da apuração.
 */
export function buildCarnavalescoSeasonChronicle(
  pro: Professional,
  rec: CarnavalescoSeasonRecord
): string {
  const scoreStr = (rec.finalScoreTenths / 10).toFixed(1).replace('.', ',');
  const avgStr = (rec.quesitosAvgTenths / 10).toFixed(2).replace('.', ',');

  const gabaritos: string[] = [];
  if (rec.enredoGrade.gabaritou) gabaritos.push('Enredo');
  if (rec.alegoriasGrade.gabaritou) gabaritos.push('Alegorias');
  if (rec.fantasiasGrade.gabaritou) gabaritos.push('Fantasias');

  const resultSentence = rec.isMainTitle
    ? `Em ${rec.year}, ${pro.name} viveu uma noite apoteótica ao conquistar o título da ${rec.divisionName} pela ${rec.schoolName} (${scoreStr} pts), conduzindo o enredo "${rec.enredoTitle}" ao topo do pódio.`
    : rec.isAccessTitle
      ? `No Carnaval de ${rec.year}, ${pro.name} comandou a campanha campeã da ${rec.schoolName} na ${rec.divisionName} (${scoreStr} pts) com "${rec.enredoTitle}", garantindo o acesso e celebrando o troféu da divisão.`
      : rec.status === 'promoted'
        ? `Em ${rec.year}, assinou "${rec.enredoTitle}" pela ${rec.schoolName}, terminando em ${rec.rank}º lugar na ${rec.divisionName} (${scoreStr} pts) e carimbando o acesso à divisão superior.`
        : rec.status === 'relegated'
          ? `A temporada de ${rec.year} foi dura para ${pro.name}: à frente da ${rec.schoolName} com "${rec.enredoTitle}", amargou o ${rec.rank}º lugar (${scoreStr} pts) e o rebaixamento na ${rec.divisionName}.`
          : rec.rank <= 3
            ? `Em ${rec.year}, brilhou na ${rec.divisionName} ao levar a ${rec.schoolName} ao ${rec.rank}º lugar (${scoreStr} pts) com "${rec.enredoTitle}", brigando ponto a ponto pelas cabeças.`
            : `No desfile de ${rec.year} pela ${rec.schoolName} (${rec.divisionName}), apresentou "${rec.enredoTitle}" e encerrou a apuração na ${rec.rank}ª colocação entre ${rec.totalSchools} agremiações (${scoreStr} pts).`;

  const artisticSentence =
    gabaritos.length === 3
      ? `Sua parte artística foi impecável: gabaritou os três quesitos sob sua responsabilidade (Enredo, Alegorias e Fantasias), fechando com média perfeita de ${avgStr}.`
      : gabaritos.length > 0
        ? `No conjunto plástico, atingiu média ${avgStr} e gabaritou ${gabaritos.join(' e ')}, demonstrando forte domínio estético.`
        : rec.quesitosAvgTenths >= 98.5
          ? `Nos quesitos plásticos manteve alto nível (média ${avgStr}), perdendo poucos décimos diante de uma banca exigente.`
          : `Enfrentou cobrança rigorosa dos jurados nos quesitos de barracão (média ${avgStr}), servindo de aprendizado para os ciclos seguintes.`;

  const extra = rec.note ? ` Destaque de arquivo: ${rec.note}.` : '';
  return `${resultSentence} ${artisticSentence}${extra}`;
}

export interface CarnavalescoBiographyChapter {
  id: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
}

export interface CarnavalescoFullBiography {
  profile: CarnavalescoWrittenProfile;
  chapters: CarnavalescoBiographyChapter[];
  careerHighlights: string[];
}

export interface CarnavalescoDetailedSeasonChronicle {
  conceptionAndBarracao: string;
  artisticGradesStory: string;
  verdictAndCareerImpact: string;
  gradeBadges: Array<{
    label: string;
    avg: string;
    gabaritou: boolean;
    wonAward: boolean;
  }>;
}

/**
 * Constrói uma biografia editorial profunda em 4 capítulos cobrindo cada detalhe da
 * carreira de qualquer carnavalesco (origens, método de barracão, todas as passagens
 * por escolas/títulos/notas e momento atual no mercado).
 */
export function buildCarnavalescoFullBiography(
  pro: Professional,
  state?: GameState
): CarnavalescoFullBiography {
  const profile = getCarnavalescoWrittenProfile(pro, state);
  const summary = computeCarnavalescoCareerSummary(pro);
  const seasonsAsc = [...(pro.careerSeasons ?? [])].sort((a, b) => a.year - b.year);
  const currentSchool = pro.schoolId && state ? state.schools[pro.schoolId] : null;
  const currentDiv = currentSchool && state ? state.divisions[currentSchool.divisionId] : null;

  // Capítulo I: Raízes, Onde Surgiu & Formação Inicial
  const cap1Paragraphs: string[] = [
    profile.originStory,
    `Sua formação artística carrega a influência direta de ${profile.mentors.join(', ')}, moldando a geração classificada como "${profile.generationLabel}". ${
      seasonsAsc.length > 0
        ? `A primeira temporada documentada em sua trajetória oficial ocorreu em ${seasonsAsc[0].year}, quando assinou "${seasonsAsc[0].enredoTitle}" pela ${seasonsAsc[0].schoolName} na ${seasonsAsc[0].divisionName}, fechando em ${seasonsAsc[0].rank}º lugar.`
        : `Sua entrada no circuito profissional abre espaço para construir uma história autoral desde a temporada ${state?.year ?? 2027}.`
    }`,
  ];

  // Capítulo II: Linguagem Estética, Processo de Barracão & Perfil Técnico
  const criat = pro.attributes.criatividade ?? pro.overall;
  const luxo = pro.attributes.luxo ?? pro.overall;
  const enr = pro.attributes.leituraEnredo ?? pro.overall;
  const cb = pro.attributes.custoBeneficio ?? pro.overall;
  const topTrait =
    criat >= luxo && criat >= enr && criat >= cb
      ? `criatividade autoral (${criat}/99), buscando soluções surpreendentes e linguagem própria`
      : luxo >= enr && luxo >= cb
        ? `luxo e acabamento alegórico/de fantasias (${luxo}/99), entregando conjuntos de alto impacto visual`
        : enr >= cb
          ? `leitura e desenvolvimento de enredo (${enr}/99), amarrando cada setor da avenida com clareza narrativa`
          : `eficiência e custo-benefício no barracão (${cb}/99), extraindo resultados grandiosos mesmo sob orçamento controlado`;

  const cap2Paragraphs: string[] = [
    `Sua assinatura estética é definida pelo estilo "${profile.artisticStyle}". ${profile.aestheticSignature}`,
    `Nos bastidores do barracão, o grande diferencial técnico de ${pro.name} está na ${topTrait}. No balanço técnico completo (Criatividade ${criat} · Luxo/Acabamento ${luxo} · Leitura de Enredo ${enr} · Custo-Benefício ${cb}), ${
      cb >= 82
        ? 'demonstra rara versatilidade financeira para entregar desfiles competitivos tanto em escolas de orçamento milionário quanto em projetos mais enxutos.'
        : luxo >= 85
          ? 'prefere estruturas suntuosas e investimentos robustos para atingir o teto máximo dos jurados de Alegorias e Fantasias.'
          : 'equilibra planejamento de barracão e narrativa de enredo para construir desfiles sólidos e bem pontuados.'
    }`,
  ];

  // Capítulo III: Trajetória Completa por Escolas, Títulos e Desempenho Histórico
  const cap3Paragraphs: string[] = [];
  if (seasonsAsc.length === 0) {
    cap3Paragraphs.push(
      `${pro.name} ainda não possui desfiles apurados no arquivo histórico deste ciclo. ${profile.notableEraSummary} Cada temporada disputada a partir de ${state?.year ?? 2027} passará a compor automaticamente sua linha do tempo detalhada por escola, notas e conquistas.`
    );
  } else {
    const schoolArcs = summary.schoolsWorked.map((st) => {
      const period = st.firstYear === st.lastYear ? `em ${st.firstYear}` : `entre ${st.firstYear} e ${st.lastYear}`;
      const stintTitles = st.mainTitles + st.accessTitles;
      const titleBit =
        stintTitles > 0
          ? `, conquistando ${stintTitles} título${stintTitles === 1 ? '' : 's'}`
          : st.bestRank <= 3
            ? `, chegando ao ${st.bestRank}º lugar`
            : `, com melhor marca de ${st.bestRank}º lugar`;
      return `${st.schoolName} (${period}, ${st.seasonsCount} carnaval${st.seasonsCount === 1 ? '' : 'is'}${titleBit}, média plástica ${formatQuesitoAvg(st.avgQuesitosTenths)})`;
    });

    cap3Paragraphs.push(
      `Ao longo de ${summary.totalSeasons} temporada${summary.totalSeasons === 1 ? '' : 's'} documentada${summary.totalSeasons === 1 ? '' : 's'}, ${pro.name} passou por ${summary.schoolsWorked.length} agremiação${summary.schoolsWorked.length === 1 ? '' : 'ões'}: ${schoolArcs.join('; ')}.`
    );

    const titlesDesc =
      summary.totalTitles > 0
        ? `No quadro de honra, soma ${summary.totalTitles} conquista${summary.totalTitles === 1 ? '' : 's'} oficial${summary.totalTitles === 1 ? '' : 'is'} (${summary.mainTitles} no Grupo Especial e ${summary.accessTitles} em divisões de acesso/bairros), além de ${summary.runnerUps} vice-campeonato(s) e ${summary.top3Count} pódios (Top 3).`
        : `Embora ainda busque seu primeiro campeonato oficial, soma ${summary.runnerUps} vice-campeonato(s), ${summary.top3Count} pódios (Top 3) e ${summary.promotions} acesso(s) celebrados.`;

    const gradesDesc = `Nos três quesitos diretamente sob sua responsabilidade artística, registra médias históricas de ${formatQuesitoAvg(summary.avgEnredoTenths)} em Enredo, ${formatQuesitoAvg(summary.avgAlegoriasTenths)} em Alegorias e ${formatQuesitoAvg(summary.avgFantasiasTenths)} em Fantasias, acumulando ${summary.gabaritosTotal} nota${summary.gabaritosTotal === 1 ? '' : 's'} máxima${summary.gabaritosTotal === 1 ? '' : 's'} (gabaritos)${
      summary.awardsTotal > 0 ? ` e ${summary.awardsTotal} prêmio(s) de melhor quesito da divisão` : ''
    }.`;

    cap3Paragraphs.push(`${titlesDesc} ${gradesDesc}`);

    if (summary.bestResult) {
      const worstRec = [...seasonsAsc].sort((a, b) => b.rank - a.rank)[0];
      const contrast =
        worstRec && worstRec.year !== summary.bestResult.year && worstRec.status === 'relegated'
          ? ` Por outro lado, o episódio mais turbulento ocorreu em ${worstRec.year}, no rebaixamento com a ${worstRec.schoolName} ("${worstRec.enredoTitle}"), experiência que marcou sua curva de amadurecimento.`
          : '';
      cap3Paragraphs.push(
        `O ponto alto registrado no dossiê foi o Carnaval de ${summary.bestResult.year}, levando a ${summary.bestResult.schoolName} ao ${summary.bestResult.rank}º lugar na ${summary.bestResult.divisionName} com "${summary.bestResult.enredoTitle}".${contrast}`
      );
    }
  }

  // Capítulo IV: Momento Atual, Relação com Diretorias & Projeção
  const vis = pro.marketVisibility ?? pro.reputation ?? pro.overall;
  const trendDesc =
    pro.visibilityTrend === 'em_alta'
      ? 'em franca valorização no mercado, com diretorias de peso monitorando seus próximos passos'
      : pro.visibilityTrend === 'em_baixa'
        ? 'sob cobrança por resultados expressivos para recuperar espaço nos grandes barracões'
        : 'com prestígio consolidado e estabilidade no circuito';

  const currentRoleSentence = currentSchool
    ? `Atualmente, aos ${pro.age} anos, comanda o projeto artístico da ${currentSchool.name} (${currentDiv?.name ?? currentSchool.divisionId}), com ${pro.contractYears} ano${pro.contractYears === 1 ? '' : 's'} restante${pro.contractYears === 1 ? '' : 's'} de contrato${
        currentSchool.preparation.enredo
          ? `, assinando o enredo "${currentSchool.preparation.enredo.title}" para a temporada ${state?.year ?? 2027}`
          : ''
      }.`
    : `Atualmente, aos ${pro.age} anos, encontra-se livre no mercado de segmentos, analisando convites de escolas que busquem sua assinatura estética para o próximo ciclo.`;

  const lastEvalSentence = pro.lastDecisionSummary
    ? ` Último registro de bastidor: ${pro.lastDecisionSummary}${pro.lastQuesitoNote ? ` (${pro.lastQuesitoNote})` : ''}.`
    : '';

  const cap4Paragraphs: string[] = [
    `${currentRoleSentence} Sua visibilidade atual no mercado é de ${vis}/100, encontrando-se ${trendDesc}.${lastEvalSentence}`,
  ];

  const careerHighlights: string[] = [
    `Origem: ${profile.originPlace}`,
    `Geração: ${profile.generationLabel}`,
    `Estilo: ${profile.artisticStyle}`,
    `Média Artística Geral: ${formatQuesitoAvg(summary.avgQuesitosTenths)} (${summary.gabaritosTotal} gabaritos)`,
    ...(summary.totalTitles > 0 ? [`Títulos Oficiais: ${summary.totalTitles} (${summary.mainTitles} Especial · ${summary.accessTitles} Acesso)`] : []),
  ];

  return {
    profile,
    chapters: [
      {
        id: 'origins',
        title: 'Capítulo I — Origens, Onde Surgiu & Formação',
        subtitle: `${profile.generationLabel} · ${pro.cityOrigin === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'}`,
        paragraphs: cap1Paragraphs,
      },
      {
        id: 'method',
        title: 'Capítulo II — Linguagem Visual & Processo de Barracão',
        subtitle: profile.artisticStyle,
        paragraphs: cap2Paragraphs,
      },
      {
        id: 'trajectory',
        title: 'Capítulo III — Trajetória nas Escolas, Notas & Conquistas',
        subtitle: `${summary.totalSeasons} carnavais · ${summary.schoolsWorked.length} escola(s) · ${summary.totalTitles} título(s)`,
        paragraphs: cap3Paragraphs,
      },
      {
        id: 'moment',
        title: 'Capítulo IV — Momento Atual & Projeção no Mercado',
        subtitle: currentSchool ? `${currentSchool.shortName} · Visibilidade ${vis}/100` : `Livre no Mercado · Visibilidade ${vis}/100`,
        paragraphs: cap4Paragraphs,
      },
    ],
    careerHighlights,
  };
}

/**
 * Gera uma crônica profunda em 3 blocos para cada carnaval específico de um carnavalesco,
 * detalhando concepção do enredo/barracão, desempenho minucioso em Enredo/Alegorias/Fantasias
 * e impacto da apuração em sua carreira.
 */
export function buildCarnavalescoSeasonChronicleDetailed(
  pro: Professional,
  rec: CarnavalescoSeasonRecord,
  prevRec?: CarnavalescoSeasonRecord
): CarnavalescoDetailedSeasonChronicle {
  const scoreStr = (rec.finalScoreTenths / 10).toFixed(1).replace('.', ',');
  const avgStr = (rec.quesitosAvgTenths / 10).toFixed(2).replace('.', ',');

  const continuityContext = !prevRec
    ? `em um capítulo inaugural marcante no arquivo de sua carreira`
    : prevRec.schoolId === rec.schoolId
      ? prevRec.isMainTitle || prevRec.isAccessTitle
        ? `defendendo o título conquistado no ano anterior pela própria ${rec.schoolName}`
        : `dando continuidade ao trabalho iniciado na ${rec.schoolName} após o ${prevRec.rank}º lugar de ${prevRec.year}`
      : `estreando no barracão da ${rec.schoolName} depois de deixar a ${prevRec.schoolName}`;

  const conceptionAndBarracao = `Para o Carnaval de ${rec.year}, ${pro.name} assumiu o desafio criativo na ${rec.schoolName} (${rec.divisionName}), ${continuityContext}. No barracão, desenvolveu o enredo "${rec.enredoTitle}", conduzindo pesquisas visuais, desenho de fantasias e escultura alegórica sob a expectativa de disputar destaque frente às ${rec.totalSchools} agremiações da divisão.`;

  const describeGrade = (
    name: string,
    g: CarnavalescoSeasonRecord['enredoGrade']
  ): string => {
    const avg = (g.avgTenths / 10).toFixed(2).replace('.', ',');
    const sum = (g.validSumTenths / 10).toFixed(1).replace('.', ',');
    const max = (g.maxPossibleTenths / 10).toFixed(1).replace('.', ',');
    if (g.gabaritou) {
      return `${name} alcançou nota máxima absoluta (${avg} · ${sum}/${max}${g.wonAward ? ', premiado como melhor da divisão' : ''})`;
    }
    const lost = ((g.maxPossibleTenths - g.validSumTenths) / 10).toFixed(1).replace('.', ',');
    return `${name} fechou com média ${avg} (${sum}/${max}, cedendo -${lost} pt${g.wonAward ? ', ainda assim premiado como melhor da divisão' : ''})`;
  };

  const awardsNote =
    rec.awardsWon.length > 0
      ? ` O brilho plástico rendeu prêmio(s) oficial(is) em ${rec.awardsWon.map((q) => getQuesitoLabel(q, rec.city)).join(', ')}.`
      : '';

  const artisticGradesStory = `Nas cabines de julgamento, o conjunto artístico consolidou média ${avgStr}: ${describeGrade('Enredo', rec.enredoGrade)}; ${describeGrade('Alegorias e Adereços', rec.alegoriasGrade)}; e ${describeGrade('Fantasias', rec.fantasiasGrade)}.${awardsNote}`;

  const penText =
    rec.totalPenaltyTenths < 0
      ? ` A escola ainda sofreu penalização de ${(rec.totalPenaltyTenths / 10).toFixed(1).replace('.', ',')} pt fora dos quesitos plásticos.`
      : '';

  const impactText = rec.isMainTitle
    ? `A conquista do título da ${rec.divisionName} (${scoreStr} pts) consagrou definitivamente a assinatura de ${pro.name} e elevou seu passe ao topo do mercado.`
    : rec.isAccessTitle
      ? `O campeonato da ${rec.divisionName} (${scoreStr} pts) com acesso garantido valorizou fortemente o currículo de ${pro.name} junto às diretorias de elite.`
      : rec.status === 'promoted'
        ? `O ${rec.rank}º lugar (${scoreStr} pts) coroou a temporada com o acesso da ${rec.schoolName}, reforçando a credibilidade do seu projeto.`
        : rec.status === 'relegated'
          ? `O ${rec.rank}º lugar (${scoreStr} pts) e o consequente rebaixamento colocaram o ciclo sob forte escrutínio, exigindo poder de reação nos carnavais seguintes.`
          : rec.rank <= 3
            ? `O ${rec.rank}º lugar (${scoreStr} pts) manteve ${pro.name} entre os protagonistas da divisão e consolidou sua reputação nos bastidores.`
            : `Encerrando em ${rec.rank}º/${rec.totalSchools} (${scoreStr} pts), a escola garantiu permanência e deixou lições técnicas valiosas para a sequência da trajetória.`;

  const extraNote = rec.note ? ` Nota de arquivo: ${rec.note}.` : '';

  return {
    conceptionAndBarracao,
    artisticGradesStory,
    verdictAndCareerImpact: `${impactText}${penText}${extraNote}`,
    gradeBadges: [
      {
        label: 'Enredo',
        avg: (rec.enredoGrade.avgTenths / 10).toFixed(2).replace('.', ','),
        gabaritou: rec.enredoGrade.gabaritou,
        wonAward: Boolean(rec.enredoGrade.wonAward),
      },
      {
        label: 'Alegorias',
        avg: (rec.alegoriasGrade.avgTenths / 10).toFixed(2).replace('.', ','),
        gabaritou: rec.alegoriasGrade.gabaritou,
        wonAward: Boolean(rec.alegoriasGrade.wonAward),
      },
      {
        label: 'Fantasias',
        avg: (rec.fantasiasGrade.avgTenths / 10).toFixed(2).replace('.', ','),
        gabaritou: rec.fantasiasGrade.gabaritou,
        wonAward: Boolean(rec.fantasiasGrade.wonAward),
      },
    ],
  };
}

// ============================================================================
// DOSSIÊ ATIVO DA FORMAÇÃO DAS NOVAS GERAÇÕES DE CARNAVALESCOS (RJ & SP)
// ============================================================================

interface SeedProspectTemplate {
  name: string;
  age: number;
  city: CityId;
  stage: CarnavalescoFormationStage;
  originHub: CarnavalescoOriginHub;
  originPlace: string;
  originStory: string;
  artisticStyle: string;
  aestheticSignature: string;
  mentors: string[];
  specialty: EnredoCategory;
  overall: number;
  potential: number;
}

const INITIAL_NEW_GEN_PROSPECTS: SeedProspectTemplate[] = [
  {
    name: 'Mateus Quintanilha',
    age: 26,
    city: 'RJ',
    stage: 'revelacao_safra',
    originHub: 'eba_ufrj',
    originPlace: 'Escola de Belas Artes (EBA-UFRJ) · Graduado em Cenografia',
    originStory:
      'Criado em Madureira e formado com louvor na EBA-UFRJ, Mateus começou montando maquetes em papelão na quadra do bairro antes de integrar a equipe de pesquisa da Cidade do Samba. Seus croquis de forte carga afro-barroca já circulam entre diretores do Grupo Especial.',
    artisticStyle: 'Neo-Barroco Suburbano & Pesquisa Documental',
    aestheticSignature: 'Fantasias arquitetônicas leves e esculturas expressivas que valorizam rostos populares.',
    mentors: ['Leandro Vieira (referência estética)', 'EBA-UFRJ'],
    specialty: 'afro',
    overall: 79,
    potential: 95,
  },
  {
    name: 'Helena Viana',
    age: 25,
    city: 'RJ',
    stage: 'estreante_acesso',
    originHub: 'intendente_suburbio',
    originPlace: 'Intendente Magalhães · Ex-projetista da Série Prata',
    originStory:
      'Filha de costureira de ateliê em Oswaldo Cruz, Helena cresceu entre paetês e estruturas de arame. Assinou alas premiadas na Intendente Magalhães aos 22 anos e ganhou fama de transformar orçamentos enxutos em desfiles visualmente arrebatadores.',
    artisticStyle: 'Artesanato Poético & Luxo Inteligente',
    aestheticSignature: 'Aproveitamento genial de materiais alternativos, paletas solares e leitura imediata na pista.',
    mentors: ['Ateliês de Oswaldo Cruz', 'Barracões da Intendente'],
    specialty: 'folclorico',
    overall: 76,
    potential: 92,
  },
  {
    name: 'Kauan Tupinambá',
    age: 27,
    city: 'RJ',
    stage: 'revelacao_safra',
    originHub: 'parintins_norte',
    originPlace: 'Festival de Parintins (AM) → Cidade do Samba (RJ)',
    originStory:
      'Escultor e artista de ponta formado nos galpões dos bois de Parintins, Kauan desembarcou no Rio de Janeiro trazendo técnicas de movimentação alegórica e gigantes articulados. Sua capacidade de unir mitologia amazônica e ritmo carioca impressiona jurados e dirigentes.',
    artisticStyle: 'Engenharia Alegórica Amazônica & Realismo Mítico',
    aestheticSignature: 'Esculturas articuladas colossais, pintura aérea hiper-realista e enredos ecológicos e indígenas.',
    mentors: ['Mestres Escultores de Parintins', 'Galpões da Cidade do Samba'],
    specialty: 'folclorico',
    overall: 80,
    potential: 96,
  },
  {
    name: 'Clarice Nogueira',
    age: 24,
    city: 'RJ',
    stage: 'projetista_criacao',
    originHub: 'pesquisa_afro_cultural',
    originPlace: 'Pesquisadora de História da África (UFF) · Niterói',
    originStory:
      'Historiadora formada pela UFF e apaixonada pelas escolas de Niterói, Clarice ganhou notoriedade ao redigir sinopses premiadas que combinam poesia, oralidade de terreiro e rigor acadêmico. Hoje desenvolve seu primeiro portfólio completo de alegorias e figurinos.',
    artisticStyle: 'Dramaturgia Ancestral & Enredo Literário',
    aestheticSignature: 'Sinopses arrebatadoras, coerência absoluta de setor a setor e simbolismo afrodiaspórico profundo.',
    mentors: ['Núcleo de Estudos Afro-Brasileiros (UFF)', 'Oficinas de Niterói'],
    specialty: 'afro',
    overall: 73,
    potential: 93,
  },
  {
    name: 'Davi Marinho',
    age: 23,
    city: 'RJ',
    stage: 'assistente_barracao',
    originHub: 'barracao_especial',
    originPlace: 'Assistente de Escultura e Adereços na Cidade do Samba',
    originStory:
      'Entrou no barracão aos 18 anos ajudando na ferragem e no revestimento de carros abre-alas. Autodidata em modelagem 3D, Davi surpreendeu os veteranos ao projetar soluções cênicas de alto impacto para desfiles do Especial.',
    artisticStyle: 'Cenografia 3D & Impacto Espetacular',
    aestheticSignature: 'Iluminação cênica integrada, mecanismos móveis e estética cinematográfica.',
    mentors: ['Oficinas da Cidade do Samba', 'Linhagem de Paulo Barros'],
    specialty: 'critico',
    overall: 69,
    potential: 90,
  },
  {
    name: 'Raíssa Lacerda',
    age: 26,
    city: 'RJ',
    stage: 'estreante_acesso',
    originHub: 'eba_ufrj',
    originPlace: 'EBA-UFRJ · Especialista em Indumentária Carnavalesca',
    originStory:
      'Destacou-se ainda na graduação pela pesquisa sobre indumentária de baianas e casais de mestre-sala e porta-bandeira. Após três carnavais como figurinista-chefe em escolas de acesso, está pronta para assinar seu primeiro projeto solo.',
    artisticStyle: 'Alta Costura de Avenida & Tradição Carioca',
    aestheticSignature: 'Fantasias impecáveis de acabamento refinado e harmonia cromática arrebatadora.',
    mentors: ['EBA-UFRJ', 'Ateliês da Zona Norte'],
    specialty: 'homenagem',
    overall: 75,
    potential: 91,
  },
  {
    name: 'Breno Alencar',
    age: 22,
    city: 'RJ',
    stage: 'assistente_barracao',
    originHub: 'intendente_suburbio',
    originPlace: 'Jovem criador da Série Bronze · Subúrbio da Leopoldina',
    originStory:
      'Com apenas 22 anos, Breno já organiza oficinas de fantasias na comunidade da Leopoldina e assina desenhos autorais repletos de humor ácido e brasilidade. Observadores o apontam como uma futura estrela do carnaval crítico.',
    artisticStyle: 'Crônica Carioca & Irreverência Popular',
    aestheticSignature: 'Sátira inteligente, referências urbanas do subúrbio e comunicação imediata com o povo.',
    mentors: ['Barracões da Leopoldina', 'Carnaval de Rua Carioca'],
    specialty: 'critico',
    overall: 67,
    potential: 89,
  },
  {
    name: 'Lívia Pimentel',
    age: 28,
    city: 'RJ',
    stage: 'revelacao_safra',
    originHub: 'barracao_especial',
    originPlace: 'Ex-coordenadora de equipe de criação na Sapucaí',
    originStory:
      'Após seis anos liderando equipes de acabamento e cronograma nos maiores barracões da Cidade do Samba, Lívia decidiu alçar voo solo. Combina visão executiva impecável com sensibilidade artística apurada para grandes homenagens.',
    artisticStyle: 'Clássico Contemporâneo & Execução Cirúrgica',
    aestheticSignature: 'Barracão rigorosamente no prazo, acabamento sem falhas e leitura plástica cristalina.',
    mentors: ['Diretores de Arte da Sapucaí', 'Linhagem de Rosa Magalhães'],
    specialty: 'historico',
    overall: 78,
    potential: 92,
  },
  {
    name: 'Pedro Henrique Sato',
    age: 27,
    city: 'SP',
    stage: 'revelacao_safra',
    originHub: 'cenografia_teatro_sp',
    originPlace: 'Cenografia Teatral (SP Escola de Teatro) & Fábrica do Samba',
    originStory:
      'Formado na SP Escola de Teatro e rapidamente absorvido pelos barracões da Fábrica do Samba, Pedro Henrique une o rigor geométrico da arquitetura paulistana à emoção dos grandes desfiles do Anhembi. É tratado nos bastidores como a próxima grande assinatura de São Paulo.',
    artisticStyle: 'Arquitetura Cênica & Narrativa Contemporânea',
    aestheticSignature: 'Carros de arquitetura arrojada, iluminação dramática e narrativa teatral coesa.',
    mentors: ['SP Escola de Teatro', 'Fábrica do Samba'],
    specialty: 'historico',
    overall: 79,
    potential: 95,
  },
  {
    name: 'Tainara Ribeiro',
    age: 25,
    city: 'SP',
    stage: 'estreante_acesso',
    originHub: 'uesp_bairros_sp',
    originPlace: 'Bairros da UESP (Zona Leste de SP) · Revelação da Vila Esperança',
    originStory:
      'Nascida e criada nas quadras da Zona Leste paulistana, Tainara começou desenhando figurinos para blocos e escolas de bairro da UESP. Conquistou prêmios de melhor conjunto de fantasias nos grupos de bairro e hoje desperta interesse de escolas do Acesso 1 e 2.',
    artisticStyle: 'Força Periférica & Afro-Brasilidade Paulistana',
    aestheticSignature: 'Cores vibrantes, estampas autorais e narrativas que celebram a memória negra de São Paulo.',
    mentors: ['Escolas da UESP', 'Comunidades da Zona Leste'],
    specialty: 'afro',
    overall: 76,
    potential: 93,
  },
  {
    name: 'Lucas Cavalcanti',
    age: 26,
    city: 'SP',
    stage: 'estreante_acesso',
    originHub: 'barracao_especial',
    originPlace: 'Projetista formado na Fábrica do Samba (Barra Funda)',
    originStory:
      'Integrante da nova geração forjada no dia a dia da Fábrica do Samba, Lucas trabalhou como assistente de direção artística em desfiles campeões no Anhembi. Domina como poucos o regulamento paulistano e o ritmo de pista.',
    artisticStyle: 'Precisão do Anhembi & Acabamento de Luxo',
    aestheticSignature: 'Alegorias limpas e imponentes, leitura imediata nas cabines e zero desperdício técnico.',
    mentors: ['Sidnei França (referência)', 'Fábrica do Samba'],
    specialty: 'homenagem',
    overall: 75,
    potential: 91,
  },
  {
    name: 'Yasmin Barreto',
    age: 24,
    city: 'SP',
    stage: 'projetista_criacao',
    originHub: 'cenografia_teatro_sp',
    originPlace: 'Design de Moda (Belas Artes SP) & Ateliês da Zona Norte',
    originStory:
      'Estilista apaixonada por carnaval desde a adolescência na Casa Verde, Yasmin trouxe técnicas de alta costura e materiais leves para os ateliês paulistanos. Suas alas têm caimento elogiado e ótima mobilidade para a evolução da escola.',
    artisticStyle: 'Moda Cênica & Leveza de Evolução',
    aestheticSignature: 'Fantasias ergonômicas de alto impacto estético, texturas fluidas e paletas autorais.',
    mentors: ['Belas Artes SP', 'Ateliês da Zona Norte'],
    specialty: 'homenagem',
    overall: 72,
    potential: 90,
  },
  {
    name: 'Murilo Santana',
    age: 28,
    city: 'SP',
    stage: 'revelacao_safra',
    originHub: 'parintins_norte',
    originPlace: 'Ateliês do Norte → Fábrica do Samba de São Paulo',
    originStory:
      'Depois de brilhar na escultura e pintura artística em festivais folclóricos do Norte, Murilo migrou para São Paulo para renovar a linguagem escultórica do Anhembi. Suas criações misturam mitologia brasileira com acabamento luxuoso.',
    artisticStyle: 'Escultura Fantástica & Folclore Monumental',
    aestheticSignature: 'Bichos gigantes, cores hipnóticas e carros alegóricos de impacto instantâneo.',
    mentors: ['Artistas do Norte', 'Jorge Freitas (referência)'],
    specialty: 'folclorico',
    overall: 78,
    potential: 94,
  },
  {
    name: 'Camila Dourado',
    age: 23,
    city: 'SP',
    stage: 'assistente_barracao',
    originHub: 'pesquisa_afro_cultural',
    originPlace: 'Pesquisadora Cultural (USP) & Núcleos do Bixiga',
    originStory:
      'Pesquisadora formada na USP e frequentadora assídua das rodas de samba do Bixiga, Camila desponta como grande enredista da nova safra paulistana, transformando personagens esquecidos da história brasileira em enredos potentes.',
    artisticStyle: 'Memória Social & Poesia Histórica',
    aestheticSignature: 'Enredos de altíssima qualidade literária, riqueza de detalhes simbólicos e engajamento.',
    mentors: ['Rodas do Bixiga', 'Pesquisa Cultural USP'],
    specialty: 'critico',
    overall: 70,
    potential: 92,
  },
  {
    name: 'Vinícius Rocha',
    age: 22,
    city: 'SP',
    stage: 'assistente_barracao',
    originHub: 'uesp_bairros_sp',
    originPlace: 'Oficinas Comunitárias da Zona Sul · UESP',
    originStory:
      'Revelação das escolas de bairro da Zona Sul, Vinícius chama atenção pela maturidade precoce no desenho de carros alegóricos e pelo diálogo próximo com a bateria e a harmonia das quadras.',
    artisticStyle: 'Raiz de Bairro & Criatividade Comunitária',
    aestheticSignature: 'Projetos aguerridos, cores fortes e identificação imediata com o chão da quadra.',
    mentors: ['Escolas da Zona Sul (UESP)'],
    specialty: 'afro',
    overall: 67,
    potential: 88,
  },
  {
    name: 'Gabrielly Mendes',
    age: 27,
    city: 'SP',
    stage: 'estreante_acesso',
    originHub: 'barracao_especial',
    originPlace: 'Coordenadora de Projetos Visuais no Anhembi',
    originStory:
      'Com passagens decisivas na coordenação de fantasias de escolas do Especial de São Paulo, Gabrielly construiu reputação de organização impecável e refinamento estético em temáticas culturais e patrocinadas.',
    artisticStyle: 'Elegância Estrutural & Versatilidade Criativa',
    aestheticSignature: 'Forte equilíbrio entre viabilidade financeira, luxo visual e clareza para os jurados.',
    mentors: ['Fábrica do Samba (SP)', 'Ateliês da Barra Funda'],
    specialty: 'patrocinado',
    overall: 75,
    potential: 90,
  },
];

const NEW_GEN_FIRST_NAMES = [
  'Rafael', 'Isadora', 'Caio', 'Bianca', 'Igor', 'Manuela', 'Thiago', 'Fernanda',
  'Henrique', 'Beatriz', 'Danilo', 'Mariana', 'Arthur', 'Luiza', 'Eduardo', 'Sofia',
  'Otávio', 'Giovanna', 'Bruno', 'Laura', 'Gustavo', 'Amanda', 'Samuel', 'Clara',
];

const NEW_GEN_LAST_NAMES = [
  'Bittencourt', 'Vasconcelos', 'Azevedo', 'Fonseca', 'Guimarães', 'Cavalcante',
  'Nogueira', 'Furtado', 'Medeiros', 'Tavares', 'Peixoto', 'Albuquerque',
  'Queiroz', 'Siqueira', 'Magalhães', 'Coutinho', 'Lopes', 'Moraes',
  'Campos', 'Farias', 'Pacheco', 'Rangel', 'Barcelos', 'Prado',
];

const STAGE_ORDER: CarnavalescoFormationStage[] = [
  'assistente_barracao',
  'projetista_criacao',
  'estreante_acesso',
  'revelacao_safra',
];

function computeStageFromReadiness(overall: number, readiness: number): CarnavalescoFormationStage {
  if (overall >= 78 && readiness >= 82) return 'revelacao_safra';
  if (overall >= 73 && readiness >= 65) return 'estreante_acesso';
  if (overall >= 69 && readiness >= 42) return 'projetista_criacao';
  return 'assistente_barracao';
}

function generateFreshProspect(
  city: CityId,
  year: number,
  indexSeed: number,
  usedNames: Set<string>
): EmergingCarnavalescoProspect {
  const rand = seededRand(hashSeed(`newgen_${city}_${year}_${indexSeed}`));
  let name = '';
  for (let i = 0; i < 40; i++) {
    const fn = NEW_GEN_FIRST_NAMES[Math.floor(rand() * NEW_GEN_FIRST_NAMES.length)];
    const ln = NEW_GEN_LAST_NAMES[Math.floor(rand() * NEW_GEN_LAST_NAMES.length)];
    name = `${fn} ${ln}`;
    if (!usedNames.has(name.toLowerCase())) {
      usedNames.add(name.toLowerCase());
      break;
    }
  }

  const hubsRJ: CarnavalescoOriginHub[] = ['eba_ufrj', 'barracao_especial', 'parintins_norte', 'intendente_suburbio', 'pesquisa_afro_cultural'];
  const hubsSP: CarnavalescoOriginHub[] = ['uesp_bairros_sp', 'cenografia_teatro_sp', 'barracao_especial', 'parintins_norte', 'pesquisa_afro_cultural'];
  const originHub = city === 'RJ'
    ? hubsRJ[Math.floor(rand() * hubsRJ.length)]
    : hubsSP[Math.floor(rand() * hubsSP.length)];

  const specialties: EnredoCategory[] = ['afro', 'historico', 'folclorico', 'homenagem', 'critico', 'patrocinado'];
  const specialty = specialties[Math.floor(rand() * specialties.length)];

  const age = 21 + Math.floor(rand() * 5); // 21..25
  const overall = clamp(65 + Math.floor(rand() * 9), 64, 75);
  const potential = clamp(Math.max(overall + 12, 82 + Math.floor(rand() * 15)), 80, 97);
  const readiness = clamp(24 + (overall - 64) * 4 + Math.floor(rand() * 14), 20, 68);
  const stage = computeStageFromReadiness(overall, readiness);
  const originPlace = ORIGIN_HUB_LABELS[originHub];
  const specLabel = ENREDO_CATEGORY_LABELS[specialty];

  const originStory = `Revelado na safra de ${year} a partir de ${originPlace}, ${name} chamou a atenção de olheiros artísticos pelo traço autoral e pela dedicação em pesquisas de temática ${specLabel.toLowerCase()}. Combina repertório contemporâneo com respeito profundo ao chão de quadra e à linguagem visual da avenida.`;

  return {
    id: `prospect_${city.toLowerCase()}_${year}_${hashSeed(name).toString(36).slice(0, 6)}`,
    name,
    age,
    city,
    stage,
    originHub,
    originPlace,
    originStory,
    artisticStyle: `Nova Escola ${city === 'RJ' ? 'Carioca' : 'Paulistana'} (${specLabel})`,
    aestheticSignature: `Projetos autorais com foco em ${specLabel.toLowerCase()}, acabamento limpo e forte identidade narrativa.`,
    mentors: [originPlace],
    formationNotes: [
      `${year}: Integrado ao Dossiê da Nova Geração (${FORMATION_STAGE_LABELS[stage]} · Potencial ${potential}).`,
    ],
    overall,
    potential,
    creativity: clamp(overall + 2 + Math.floor(rand() * 5), 62, 92),
    enredoSkill: clamp(overall + Math.floor(rand() * 6 - 2), 60, 92),
    visualSkill: clamp(overall + Math.floor(rand() * 6 - 2), 60, 92),
    specialty,
    cohortYear: year,
    mentorSchoolId: null,
    readiness,
  };
}

/**
 * Garante de forma idempotente que o Dossiê da Nova Geração de Carnavalescos exista no estado.
 */
export function ensureCarnavalescoGenerationState(state: GameState): GameState {
  if (
    state.carnavalescoGeneration &&
    Array.isArray(state.carnavalescoGeneration.prospects) &&
    state.carnavalescoGeneration.prospects.length > 0
  ) {
    return state;
  }

  const usedNames = new Set<string>(
    Object.values(state.professionals).map((p) => p.name.toLowerCase())
  );

  const prospects: EmergingCarnavalescoProspect[] = INITIAL_NEW_GEN_PROSPECTS.map((tpl, idx) => {
    usedNames.add(tpl.name.toLowerCase());
    const readiness =
      tpl.stage === 'revelacao_safra'
        ? 86 + (idx % 10)
        : tpl.stage === 'estreante_acesso'
          ? 70 + (idx % 10)
          : tpl.stage === 'projetista_criacao'
            ? 48 + (idx % 10)
            : 30 + (idx % 10);

    return {
      id: `prospect_seed_${idx + 1}_${hashSeed(tpl.name).toString(36).slice(0, 5)}`,
      name: tpl.name,
      age: tpl.age,
      city: tpl.city,
      stage: tpl.stage,
      originHub: tpl.originHub,
      originPlace: tpl.originPlace,
      originStory: tpl.originStory,
      artisticStyle: tpl.artisticStyle,
      aestheticSignature: tpl.aestheticSignature,
      mentors: tpl.mentors,
      formationNotes: [
        `${state.year}: Mapeado no Dossiê Nacional de Formação como ${FORMATION_STAGE_LABELS[tpl.stage]} (${tpl.overall} OVR · Potencial ${tpl.potential}).`,
      ],
      overall: tpl.overall,
      potential: tpl.potential,
      creativity: clamp(tpl.overall + 3, 66, 93),
      enredoSkill: clamp(tpl.overall + (idx % 3), 65, 92),
      visualSkill: clamp(tpl.overall + ((idx + 1) % 3), 65, 92),
      specialty: tpl.specialty,
      cohortYear: state.year,
      mentorSchoolId: null,
      readiness: clamp(readiness, 25, 96),
    };
  });

  return {
    ...state,
    carnavalescoGeneration: {
      prospects,
      graduated: [],
      lastRolloverYear: state.year,
      cohortSummary: `Safra ${state.year}: ${prospects.length} jovens carnavalescos acompanhados entre EBA-UFRJ, Parintins, Fábrica do Samba, Intendente e UESP.`,
    },
  };
}

/**
 * A escola (jogador ou IA) apadrinha um jovem talento como Assistente de Barracão,
 * acelerando sua formação e garantindo prioridade de contratação.
 */
export function sponsorEmergingCarnavalesco(
  state: GameState,
  schoolId: string,
  prospectId: string
): { state: GameState; ok: boolean; message: string } {
  const ensured = ensureCarnavalescoGenerationState(state);
  const school = ensured.schools[schoolId];
  const gen = ensured.carnavalescoGeneration!;
  const prospect = gen.prospects.find((p) => p.id === prospectId);

  if (!school || !prospect) {
    return { state: ensured, ok: false, message: 'Jovem carnavalesco não encontrado no dossiê.' };
  }
  if (prospect.mentorSchoolId === schoolId) {
    return { state: ensured, ok: false, message: `${prospect.name} já atua como assistente no seu barracão.` };
  }

  const tier = ensured.divisions[school.divisionId]?.tier ?? 3;
  const cost = tier === 1 ? 65_000 : tier === 2 ? 35_000 : 18_000;
  if (school.budget < cost) {
    return {
      state: ensured,
      ok: false,
      message: `Caixa insuficiente para bolsa de estágio/assistência (R$ ${cost.toLocaleString('pt-BR')}).`,
    };
  }

  const currentCarn = Object.values(ensured.professionals).find(
    (p) => p.schoolId === schoolId && p.role === 'carnavalesco'
  );

  const updatedProspects = gen.prospects.map((p) => {
    if (p.id !== prospectId) return p;
    const nextReadiness = clamp(p.readiness + 12, 25, 100);
    const nextOverall = Math.min(p.potential, p.overall + 1);
    const nextMentors = currentCarn
      ? Array.from(new Set([...p.mentors, `${currentCarn.name} (${school.shortName})`])).slice(0, 4)
      : Array.from(new Set([...p.mentors, `Barracão da ${school.shortName}`])).slice(0, 4);
    return {
      ...p,
      mentorSchoolId: schoolId,
      mentorSchoolName: school.shortName,
      overall: nextOverall,
      readiness: nextReadiness,
      stage: computeStageFromReadiness(nextOverall, nextReadiness),
      mentors: nextMentors,
      formationNotes: [
        `${ensured.year}: Convidado como Assistente de Barracão da ${school.shortName}${currentCarn ? ` ao lado de ${currentCarn.name}` : ''} (+1 OVR, +12% Prontidão).`,
        ...p.formationNotes,
      ].slice(0, 6),
    };
  });

  return {
    state: {
      ...ensured,
      schools: {
        ...ensured.schools,
        [schoolId]: {
          ...school,
          budget: school.budget - cost,
        },
      },
      carnavalescoGeneration: {
        ...gen,
        prospects: updatedProspects,
      },
    },
    ok: true,
    message: `${prospect.name} agora estagia no barracão da ${school.shortName}! Evolução acelerada.`,
  };
}

function createOfficialCarnavalescoFromProspect(
  prospect: EmergingCarnavalescoProspect,
  targetSchool: School | null,
  targetTier: number,
  year: number
): Professional {
  const baseSalary = estimateCarnavalescoSalary(targetTier, prospect.overall);
  const salary =
    targetSchool && prospect.mentorSchoolId === targetSchool.id
      ? Math.max(18_000, Math.round((baseSalary * 0.78) / 5000) * 5000)
      : baseSalary;

  const proId = `pro_carn_gen_${year}_${hashSeed(prospect.id + prospect.name).toString(36).slice(0, 6)}`;

  const writtenProfile: CarnavalescoWrittenProfile = {
    originPlace: prospect.originPlace,
    originStory: `${prospect.originStory} Formado na safra de ${prospect.cohortYear} do Dossiê da Nova Geração${
      prospect.mentorSchoolName ? `, com estágio formativo no barracão da ${prospect.mentorSchoolName}` : ''
    }, estreou oficialmente no circuito profissional em ${year}${targetSchool ? ` assumindo o barracão da ${targetSchool.name}` : ''}.`,
    artisticStyle: prospect.artisticStyle,
    aestheticSignature: prospect.aestheticSignature,
    mentors: prospect.mentors,
    generationLabel: `Nova Safra ${prospect.cohortYear}`,
    notableEraSummary: targetSchool
      ? `Revelação do Dossiê da Nova Geração promovida ao cargo titular da ${targetSchool.name} em ${year}, carregando potencial de elite (${prospect.potential}).`
      : `Graduado do Dossiê da Nova Geração em ${year} e disponível no mercado para liderar projetos autorais.`,
  };

  return {
    id: proId,
    name: prospect.name,
    role: 'carnavalesco',
    cityOrigin: targetSchool?.city ?? prospect.city,
    age: prospect.age,
    overall: prospect.overall,
    reputation: clamp(Math.round(prospect.overall * 0.86 + 4), 56, 90),
    salary,
    contractYears: targetSchool ? 2 : 0,
    schoolId: targetSchool ? targetSchool.id : null,
    affinitySchoolIds: targetSchool ? [targetSchool.id] : [],
    marketVisibility: clamp(prospect.overall - 2, 50, 92),
    visibilityTrend: 'em_alta',
    careerSeasons: [],
    writtenProfile,
    bio: `${writtenProfile.originPlace}. ${prospect.artisticStyle}.`,
    attributes: {
      criatividade: prospect.creativity,
      luxo: prospect.visualSkill,
      leituraEnredo: prospect.enredoSkill,
      custoBeneficio: clamp(Math.round((prospect.overall + 76) / 2), 66, 94),
    },
  };
}

/**
 * Contrata diretamente um jovem talento do Dossiê como Carnavalesco Titular da escola!
 */
export function hireEmergingCarnavalesco(
  state: GameState,
  schoolId: string,
  prospectId: string,
  options?: { isAi?: boolean }
): { state: GameState; ok: boolean; message: string; newProfessionalId?: string } {
  const ensured = ensureCarnavalescoGenerationState(state);
  const school = ensured.schools[schoolId];
  const gen = ensured.carnavalescoGeneration!;
  const prospect = gen.prospects.find((p) => p.id === prospectId);

  if (!school || !prospect) {
    return { state: ensured, ok: false, message: 'Talento da nova geração não encontrado.' };
  }
  if (prospect.readiness < 55 && !options?.isAi) {
    return {
      state: ensured,
      ok: false,
      message: `${prospect.name} ainda está em formação inicial (${prospect.readiness}% de prontidão; mínimo 55%). Apadrinhe como assistente primeiro!`,
    };
  }

  const tier = ensured.divisions[school.divisionId]?.tier ?? 3;
  const professionals = { ...ensured.professionals };
  const prevCarn = Object.values(professionals).find(
    (p) => p.schoolId === schoolId && p.role === 'carnavalesco'
  );
  if (prevCarn) {
    professionals[prevCarn.id] = {
      ...prevCarn,
      schoolId: null,
      contractYears: 0,
      lastDecisionSummary: `Substituído pela aposta na revelação ${prospect.name} (Nova Geração)`,
    };
  }

  const newProBase = createOfficialCarnavalescoFromProspect(prospect, school, tier, ensured.year);
  const newPro: Professional =
    ensured.phase === 'offseason'
      ? { ...newProBase, renewedInYear: ensured.year }
      : newProBase;
  professionals[newPro.id] = newPro;

  const graduatedEntry: EmergingCarnavalescoProspect = {
    ...prospect,
    graduatedProfessionalId: newPro.id,
    graduatedYear: ensured.year,
    graduatedSchoolName: school.name,
    formationNotes: [
      `${ensured.year}: Promovido ao circuito oficial como Carnavalesco(a) Titular da ${school.name}!`,
      ...prospect.formationNotes,
    ].slice(0, 6),
  };

  let nextState: GameState = {
    ...ensured,
    professionals,
    carnavalescoGeneration: {
      ...gen,
      prospects: gen.prospects.filter((p) => p.id !== prospectId),
      graduated: [graduatedEntry, ...gen.graduated].slice(0, 40),
    },
  };

  nextState = appendDossierChange(nextState, {
    id: `chg_newgen_carn_${schoolId}_${ensured.year}_${newPro.id.slice(-5)}`,
    year: ensured.year,
    city: school.city,
    divisionId: school.divisionId,
    schoolId,
    schoolName: school.name,
    type: 'staff',
    role: 'carnavalesco',
    previousName: prevCarn?.name,
    newName: newPro.name,
    reason: 'signing',
    summary: `Nova geração na avenida! ${school.shortName} aposta em ${newPro.name} (${newPro.age} anos, ${newPro.overall} OVR), revelação de ${prospect.originPlace}.`,
  });

  if (!options?.isAi || tier <= 2) {
    nextState = appendDossierNews(nextState, {
      id: `news_newgen_carn_${schoolId}_${ensured.year}_${newPro.id.slice(-5)}`,
      year: ensured.year,
      city: school.city,
      type: 'signing',
      headline: `Nova geração! ${school.shortName} lança ${newPro.name} como carnavalesco titular`,
      detail: `Oriundo de ${prospect.originPlace}, ${newPro.name} (${newPro.age} anos) deixa o dossiê de formação para assinar o desfile da ${school.name}.`,
    });
  }

  return {
    state: nextState,
    ok: true,
    message: `${newPro.name} assumiu como Carnavalesco(a) Titular da ${school.shortName}!`,
    newProfessionalId: newPro.id,
  };
}

/**
 * Virada anual do Dossiê da Nova Geração de Carnavalescos:
 * - Jovens talentos evoluem, sobem de estágio e registram novas notas de formação;
 * - Escolas da IA (de Acesso/Bairros e projetos ousados do Especial) contratam revelações prontas;
 * - Talentos que atingem 30+ anos ou prontidão máxima graduam-se para o mercado oficial;
 * - Novos jovens talentos RJ e SP ingressam na nova safra para manter o dossiê sempre vivo!
 */
export function rolloverCarnavalescoGenerationForNextSeason(
  state: GameState,
  nextYear: number
): GameState {
  let next = ensureCarnavalescoGenerationState(state);
  const gen = next.carnavalescoGeneration!;
  const playerManagedSchoolId =
    next.playerRole === 'carnavalesco' ? null : next.playerSchoolId;

  // 1. Evolução anual de todos os jovens no dossiê
  let evolvedProspects: EmergingCarnavalescoProspect[] = gen.prospects.map((p) => {
    const mentoredBoost = p.mentorSchoolId ? 2 : 0;
    const room = Math.max(0, p.potential - p.overall);
    const gain = room > 0 ? Math.min(room, 1 + mentoredBoost + (Math.random() < 0.45 ? 1 : 0)) : 0;
    const nextOverall = clamp(p.overall + gain, 62, p.potential);
    const nextReadiness = clamp(p.readiness + 12 + mentoredBoost * 4 + (gain >= 2 ? 5 : 0), 25, 100);
    const nextAge = p.age + 1;
    const nextStage = computeStageFromReadiness(nextOverall, nextReadiness);

    const stageChanged = nextStage !== p.stage;
    const note = stageChanged
      ? `${nextYear}: Avançou para ${FORMATION_STAGE_LABELS[nextStage]} (${nextOverall} OVR · Prontidão ${nextReadiness}%).`
      : `${nextYear}: Evoluiu em pesquisas e maquetes para ${nextOverall} OVR${p.mentorSchoolName ? ` no barracão da ${p.mentorSchoolName}` : ''}.`;

    return {
      ...p,
      age: nextAge,
      overall: nextOverall,
      readiness: nextReadiness,
      stage: nextStage,
      creativity: clamp(Math.min(p.potential + 2, p.creativity + gain), 62, 98),
      enredoSkill: clamp(Math.min(p.potential + 2, p.enredoSkill + gain), 62, 98),
      visualSkill: clamp(Math.min(p.potential + 2, p.visualSkill + gain), 62, 98),
      formationNotes: [note, ...p.formationNotes].slice(0, 6),
    };
  });

  // 2. Escolas da IA apadrinham alguns talentos sem mentor
  const aiSchools = Object.values(next.schools).filter((s) => s.id !== playerManagedSchoolId);
  const mentorCandidates = evolvedProspects.filter((p) => !p.mentorSchoolId && p.readiness < 80);
  for (const prospect of mentorCandidates.slice(0, 4)) {
    const matchingSchools = aiSchools.filter(
      (s) => s.city === prospect.city && (next.divisions[s.divisionId]?.tier ?? 3) <= 3
    );
    if (matchingSchools.length === 0) continue;
    const picked = matchingSchools[Math.floor(Math.random() * matchingSchools.length)];
    evolvedProspects = evolvedProspects.map((p) =>
      p.id === prospect.id
        ? {
            ...p,
            mentorSchoolId: picked.id,
            mentorSchoolName: picked.shortName,
            formationNotes: [
              `${nextYear}: Passou a atuar como assistente de pesquisa/criação na ${picked.shortName}.`,
              ...p.formationNotes,
            ].slice(0, 6),
          }
        : p
    );
  }

  next = {
    ...next,
    carnavalescoGeneration: {
      ...gen,
      prospects: evolvedProspects,
      lastRolloverYear: nextYear,
    },
  };

  // 3. Escolas da IA com vaga de carnavalesco ou reformulação contratam até 4 revelações prontas!
  const readyProspects = evolvedProspects
    .filter((p) => p.readiness >= 78 && p.overall >= 74)
    .sort((a, b) => b.overall + b.potential - (a.overall + a.potential));

  let hiredByAi = 0;
  for (const prospect of readyProspects) {
    if (hiredByAi >= 4) break;
    // Prioridade para escola mentora se estiver precisando, ou escola da mesma cidade
    const candidates = Object.values(next.schools).filter((s) => {
      if (s.id === playerManagedSchoolId) return false;
      if (s.city !== prospect.city) return false;
      const tier = next.divisions[s.divisionId]?.tier ?? 3;
      const currentCarn = Object.values(next.professionals).find(
        (p) => p.schoolId === s.id && p.role === 'carnavalesco'
      );
      if (!currentCarn) return true;
      if (
        (currentCarn.lastVerdict === 'critico' || currentCarn.age >= 66) &&
        ((tier <= 2 && prospect.overall >= 78) || (tier >= 3 && prospect.overall >= 73))
      ) {
        return true;
      }
      return false;
    });

    if (candidates.length === 0) continue;
    candidates.sort((a, b) => {
      const aMentor = a.id === prospect.mentorSchoolId ? 1 : 0;
      const bMentor = b.id === prospect.mentorSchoolId ? 1 : 0;
      if (bMentor !== aMentor) return bMentor - aMentor;
      return (next.divisions[a.divisionId]?.tier ?? 5) - (next.divisions[b.divisionId]?.tier ?? 5);
    });

    const chosen = candidates[0];
    const hireRes = hireEmergingCarnavalesco(next, chosen.id, prospect.id, { isAi: true });
    if (hireRes.ok) {
      next = hireRes.state;
      hiredByAi += 1;
    }
  }

  // 4. Graduação orgânica de quem chegou aos 30+ anos sem assinar ainda (entra livre no mercado!)
  const currentGen = next.carnavalescoGeneration!;
  const remainingProspects: EmergingCarnavalescoProspect[] = [];
  const nextGraduated = [...currentGen.graduated];
  const nextPros = { ...next.professionals };

  for (const p of currentGen.prospects) {
    if (p.age >= 30 || (p.readiness >= 98 && p.overall >= 80)) {
      const freePro = createOfficialCarnavalescoFromProspect(p, null, 2, nextYear);
      nextPros[freePro.id] = freePro;
      nextGraduated.unshift({
        ...p,
        graduatedProfessionalId: freePro.id,
        graduatedYear: nextYear,
        graduatedSchoolName: 'Mercado Livre',
      });
    } else {
      remainingProspects.push(p);
    }
  }

  // 5. Repor a nova safra mantendo ~9 jovens em RJ e ~9 jovens em SP
  const usedNames = new Set<string>([
    ...Object.values(nextPros).map((p) => p.name.toLowerCase()),
    ...remainingProspects.map((p) => p.name.toLowerCase()),
    ...nextGraduated.map((p) => p.name.toLowerCase()),
  ]);

  let rjCount = remainingProspects.filter((p) => p.city === 'RJ').length;
  let spCount = remainingProspects.filter((p) => p.city === 'SP').length;
  let seq = 1;
  while (rjCount < 9) {
    remainingProspects.push(generateFreshProspect('RJ', nextYear, seq++, usedNames));
    rjCount++;
  }
  while (spCount < 9) {
    remainingProspects.push(generateFreshProspect('SP', nextYear, seq++, usedNames));
    spCount++;
  }

  return {
    ...next,
    professionals: nextPros,
    carnavalescoGeneration: {
      prospects: remainingProspects,
      graduated: nextGraduated.slice(0, 48),
      lastRolloverYear: nextYear,
      cohortSummary: `Safra ${nextYear}: ${remainingProspects.length} novos carnavalescos em lapidação (${hiredByAi} revelações lançadas no circuito nesta virada).`,
    },
  };
}

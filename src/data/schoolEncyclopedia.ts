import {
  ALL_STAFF_ROLES,
  ENREDO_CATEGORY_LABELS,
  GameState,
  MspbAcademyState,
  Professional,
  STAFF_ROLE_LABELS,
  School,
  SchoolParadeResult,
  SeasonParadeChronicleSnapshot,
  StaffRole,
  getQuesitoLabel,
} from '../types/carnaval';
import { SchoolAlmanac } from './schoolAlmanac';
import { MSPB_METHODOLOGY_META, MSPB_RANK_LABELS } from '../engine/mspbAcademy';
import { formatCurrency, formatTenths } from '../engine/scoring';

export interface SchoolParadeChronicle {
  id: string;
  year: number;
  divisionLabel: string;
  enredo: string;
  carnavalesco?: string;
  rank: number | null;
  totalSchools?: number;
  scoreLabel?: string;
  statusTag:
    | 'champion'
    | 'promoted'
    | 'relegated'
    | 'top5'
    | 'maintained'
    | 'historic'
    | 'in_progress';
  headline: string;
  /** Lead jornalístico resumido */
  narrative: string;
  /** Etapa 1: Da escolha do enredo e samba-enredo ao trabalho no barracão, ensaios e elenco */
  preparationStory: string;
  /** Etapa 2: A entrada na avenida, ordem de desfile, execução na pista e intercorrências */
  paradeNightStory: string;
  /** Etapa 3: Leitura da apuração, gabaritos, décimos decisivos, prêmios e legado */
  apuracaoAndLegacyStory: string;
  /** Destaques técnicos compactos para leitura rápida */
  technicalHighlights: string[];
  source: 'simulated' | 'historical' | 'live';
}

export interface SchoolSegmentEntry {
  role: StaffRole;
  roleLabel: string;
  professional: Professional | null;
  summaryNote: string;
}

export interface SchoolEncyclopediaChapter {
  id: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
}

export interface SchoolEncyclopediaEntry {
  schoolId: string;
  originTitle: string;
  originParagraphs: string[];
  chapters: SchoolEncyclopediaChapter[];
  foundersDetail: string;
  foundationContext: string;
  culturalIdentity: string;
  bateriaAndPavilhao: string;
  historicalIcons: string[];
  currentSegments: SchoolSegmentEntry[];
  segmentsNarrative: string;
  academy: MspbAcademyState | null;
  academyNarrative: string;
  paradeChronicles: SchoolParadeChronicle[];
}

interface CuratedHistoricChronicleSeed {
  year: number;
  divisionLabel: string;
  enredo: string;
  carnavalesco: string;
  headline: string;
  narrative: string;
  preparationStory: string;
  paradeNightStory: string;
  apuracaoAndLegacyStory: string;
  technicalHighlights: string[];
  statusTag: SchoolParadeChronicle['statusTag'];
}

interface CuratedEncyclopediaProfile {
  foundersDetail: string;
  foundationContext: string;
  originParagraphs: string[];
  quadraAndTraditionParagraphs: string[];
  culturalIdentity: string;
  bateriaAndPavilhao: string;
  historicalIcons: string[];
  historicChronicles?: CuratedHistoricChronicleSeed[];
}

const CURATED_ENCYCLOPEDIA: Record<string, CuratedEncyclopediaProfile> = {
  rj_mangueira: {
    foundersDetail:
      'Cartola, Carlos Cachaça, Zé Espinguela, Saturnino Gonçalves, Abelardo da Bolinha, Euclides Roberto dos Santos e Pedro Paquetá',
    foundationContext:
      'Fundada em 28 de abril de 1928, no Morro de Mangueira (Zona Norte do Rio de Janeiro), a partir da união de blocos tradicionais locais como os Arengueiros.',
    originParagraphs: [
      'A Estação Primeira de Mangueira nasceu no alto do Morro de Mangueira pelas mãos de poetas e sambistas lendários liderados por Cartola, Carlos Cachaça e Zé Espinguela. O nome "Estação Primeira" foi escolhido por Cartola por ser a primeira estação ferroviária da Central do Brasil a partir da qual o samba pulsava de verdade nos quintais e terreiros.',
      'Ao longo de quase um século, a Verde e Rosa tornou-se patrimônio afetivo do Brasil inteiro: consagrou a bateria inconfundível de surdo único de marcação, firmou a imponência da ala das baianas e imortalizou o chão mais cantado da Passarela do Samba. Seu pavilhão atravessa gerações defendendo a memória negra, o lirismo popular e o protagonismo do morro.',
    ],
    quadraAndTraditionParagraphs: [
      'No Palácio do Samba — a lendária quadra da Rua Visconde de Niterói —, a preparação para cada Carnaval começa muito antes do barracão ganhar forma: as eliminatórias de samba-enredo reúnem compositores veteranos e novas vozes sob o olhar exigente da Velha Guarda, enquanto os ensaios de rua transformam a comunidade em um coral único.',
      'A cultura de formação da casa estende-se das crianças da Mangueira do Amanhã aos ensaios da bateria "Tem Que Respeitar Meu Tamborim" e das oficinas de mestre-sala e porta-bandeira, preservando um jeito próprio de pisar na avenida onde emoção, garra e canto valem tanto quanto qualquer luxo alegórico.',
    ],
    culturalIdentity:
      'A "Nação Verde e Rosa" simboliza poesia, raiz comunitária e irreverência popular; sua arquibancada e sua comunidade são reconhecidas pelo canto uníssono e pela defesa intransigente da identidade negra e periférica.',
    bateriaAndPavilhao:
      'Bateria "Tem Que Respeitar Meu Tamborim", famosa mundialmente pela batida única do surdo de primeira. Pavilhão verde e rosa idealizado por Cartola em homenagem ao Rancho Arrepiados.',
    historicalIcons: [
      'Cartola',
      'Carlos Cachaça',
      'Jamelão',
      'Dona Zica',
      'Dona Neuma',
      'Delegado',
      'Nelson Sargento',
      'Alcione',
    ],
    historicChronicles: [
      {
        year: 1984,
        divisionLabel: 'Grupo Especial RJ',
        enredo: 'Yes, Nós Temos Braguinha',
        carnavalesco: 'Max Lopes',
        headline: 'A apoteose inaugural do Sambódromo e o histórico Supercampeonato',
        narrative:
          'Na estreia oficial da Passarela do Samba projetada por Oscar Niemeyer, a Mangueira realizou um dos momentos mais arrepiantes da história do Carnaval ao retornar na contramão da pista sob delírio absoluto do público.',
        preparationStory:
          'No pré-carnaval de 1984, a Mangueira apostou na leveza poética de Max Lopes homenageando o compositor João de Barro (Braguinha). Na quadra, o samba vibrante — que resgatava marchinhas imortais — incendiou os ensaios técnicos e deu ao barracão fôlego para criar alegorias solares, coloridas e de comunicação direta com a arquibancada.',
        paradeNightStory:
          'Encerrando a noite inaugural do recém-construído Sambódromo da Marquês de Sapucaí, a escola entrou com Jamelão em estado de graça e a comunidade cantando cada verso a plenos pulmões. Ao chegar à Praça da Apoteose, em vez de dispersar, o diretor de harmonia virou a escola e conduziu o povo de volta pela avenida, transformando o desfile em catarse coletiva.',
        apuracaoAndLegacyStory:
          'A Verde e Rosa venceu o desfile de domingo e, no sábado seguinte, confirmou o título no Supercampeonato das Campeãs, eternizando 1984 como o rito de batismo do Sambódromo e um marco insuperável da força popular mangueirense.',
        technicalHighlights: [
          'Enredo: Yes, Nós Temos Braguinha',
          'Carnavalesco: Max Lopes',
          'Clímax: Volta na contramão na Apoteose',
          'Resultado: Campeã & Supercampeã (1984)',
        ],
        statusTag: 'champion',
      },
      {
        year: 2019,
        divisionLabel: 'Grupo Especial RJ',
        enredo: 'História pra Ninar Gente Grande',
        carnavalesco: 'Leandro Vieira',
        headline: 'A revolução histórica na Sapucaí e o 20º campeonato',
        narrative:
          'Com um enredo cortante que revisitou os heróis apagados dos livros oficiais — negros, indígenas e lideranças populares —, a Mangueira conquistou seu 20º título sob aplausos de pé em toda a avenida.',
        preparationStory:
          'Desde a divulgação da sinopse escrita por Leandro Vieira, o projeto causou impacto nacional ao propor "a história que a história não conta". A disputa de samba revelou uma obra-prima com o verso antológico "Brasil, chegou a vez de ouvir as Marias, Mahins, Marielles, malês". No barracão da Cidade do Samba, o acabamento escultórico uniu sobriedade documental, bandeira do Brasil em verde e rosa e forte simbolismo político.',
        paradeNightStory:
          'Na madrugada de segunda-feira na Marquês de Sapucaí, a escola entrou envolta em eletricidade rara: a bateria sustentou o andamento com precisão cirúrgica enquanto a arquibancada inteira cantava junto com Marquinho Art’Samba. O carro que desconstruía o monumento aos bandeirantes e a bandeira nacional verde-e-rosa arrancaram lágrimas e ovações setor por setor.',
        apuracaoAndLegacyStory:
          'Na Quarta-Feira de Cinzas, a Estação Primeira somou 270,0 pontos (nota máxima absoluta), confirmando seu 20º título do Grupo Especial e entrando definitivamente para a história como um dos desfiles mais influentes do século XXI.',
        technicalHighlights: [
          'Enredo: História pra Ninar Gente Grande',
          'Carnavalesco: Leandro Vieira',
          'Pontuação: 270,0 pts (nota máxima)',
          'Resultado: 20º título do Grupo Especial',
        ],
        statusTag: 'champion',
      },
    ],
  },
  rj_portela: {
    foundersDetail: 'Paulo da Portela, Antônio Rufino e Antônio Caetano',
    foundationContext:
      'Fundada em 11 de abril de 1923, em Oswaldo Cruz e Madureira (Subúrbio Carioca), nascendo como Conjunto Oswaldo Cruz e depois Vai Como Pode.',
    originParagraphs: [
      'A Portela é a "Majestade do Samba" e a maior campeã da história do Carnaval do Rio de Janeiro, com 22 títulos no Grupo Especial. Sua origem remonta às rodas da casa de Dona Ester e ao bloco Baianinhas de Oswaldo Cruz, organizados por Paulo da Portela, Antônio Rufino e Antônio Caetano.',
      'Pioneira em quase todas as inovações que deram forma ao desfile moderno — da criação do enredo unificado às alegorias temáticas e à comissão de frente trajada a rigor —, a Azul e Branco de Madureira transformou a Águia Altaneira em símbolo eterno de elegância, altivez e tradição suburbana.',
    ],
    quadraAndTraditionParagraphs: [
      'O Portelão, em Madureira, respira história em cada ensaio: sob as bênçãos da Velha Guarda imortalizada por Monarco, Tia Surica e Paulinho da Viola, os compositores disputam o direito de embalar a águia em noites que atravessam a madrugada com samba de raiz e cadência majestosa.',
      'A bateria "Tabajara do Samba" dita o passo elegante da comunidade de Oswaldo Cruz e Madureira, enquanto a escola preserva uma tradição rigorosa na formação de casais de mestre-sala e porta-bandeira inspirada na lendária Vilma Nascimento.',
    ],
    culturalIdentity:
      'A "Majestade do Samba" combina elegância clássica, Velha Guarda lendária e uma das maiores legiões de compositores da música popular brasileira.',
    bateriaAndPavilhao:
      'Bateria "Tabajara do Samba", conhecida pela cadência majestosa e pelas paradinhas tradicionais. O pavilhão azul e branco ostenta a Águia Altaneira, símbolo de grandeza de Madureira.',
    historicalIcons: [
      'Paulo da Portela',
      'Natal da Portela',
      'Clara Nunes',
      'Paulinho da Viola',
      'Monarco',
      'Candeia',
      'Tia Surica',
      'Vilma Nascimento',
    ],
    historicChronicles: [
      {
        year: 2017,
        divisionLabel: 'Grupo Especial RJ',
        enredo: 'Quem Nunca Sentiu o Corpo Arrepiar ao Ver Esse Rio Passar...',
        carnavalesco: 'Paulo Barros',
        headline: 'O fim do jejum de 33 anos e o 22º campeonato em Madureira',
        narrative:
          'Unindo a alma tradicional de Oswaldo Cruz à genialidade cênica de Paulo Barros, a Portela emocionou o país ao celebrar os grandes rios da humanidade e ergueu seu 22º troféu.',
        preparationStory:
          'A preparação para 2017 mobilizou Madureira como há décadas não se via: com barracão planejado ao milímetro por Paulo Barros e um samba-enredo arrebatador escolhido sob forte emoção na quadra, a diretoria investiu pesado em acabamento alegórico, mecanismos cênicos e ensaios de rua lotados na Estrada do Portela.',
        paradeNightStory:
          'A entrada da majestosa Águia na Sapucaí anunciou uma noite histórica. As alegorias vivas representando o Rio São Francisco, o Nilo e o Amazonas encantaram o público, enquanto o chão azul e branco cantou sem perder o fôlego por toda a extensão da pista, superando qualquer pressão psicológica do longo jejum.',
        apuracaoAndLegacyStory:
          'Na apuração mais dramática da década, a Portela liderou com regularidade impressionante nos quesitos de chão e plástica, soltando o grito de campeã após 33 anos (o 22º título geral) e levando uma multidão em festa para a quadra de Madureira.',
        technicalHighlights: [
          'Enredo: Quem Nunca Sentiu o Corpo Arrepiar ao Ver Esse Rio Passar...',
          'Carnavalesco: Paulo Barros',
          'Marco histórico: Fim do jejum de 33 anos',
          'Resultado: 22º título do Grupo Especial',
        ],
        statusTag: 'champion',
      },
    ],
  },
  rj_beija_flor: {
    foundersDetail:
      'Milton de Oliveira (Negão da Cuíca), Edson Vieira Rodrigues, Helles Ferreira da Silva, Mário Silva, Walter da Silva, Hamilton Floriano e José Fernandes da Silva',
    foundationContext:
      'Fundada em 25 de dezembro de 1948, em Nilópolis (Baixada Fluminense), a partir do bloco Associação Carnavalesca Beija-Flor.',
    originParagraphs: [
      'Nascida no Natal de 1948 no coração de Nilópolis, a Beija-Flor transformou o Carnaval carioca a partir de meados dos anos 1970, quando se associou ao gênio criativo de Joãosinho Trinta e inaugurou a era do luxo monumental, da teatralidade grandiosa e do canto aguerrido da Baixada Fluminense.',
      'Sob o comando histórico de Laíla na direção de carnaval e embalada por meio século pela voz inesquecível de Neguinho da Beija-Flor e pelo bailado lendário de Selminha Sorriso e Claudinho, a "Soberana" construiu uma das dinastias mais temidas e vencedoras da Sapucaí, somando 15 títulos do Grupo Especial.',
    ],
    quadraAndTraditionParagraphs: [
      'Em Nilópolis, a preparação carnavalesca tem disciplina quase militar aliada à devoção comunitária: meses antes do desfile, a Avenida Mirandela fecha para ensaios técnicos que já soam como noite oficial, exigindo canto forte, evolução compacta e precisão total de cada ala.',
      'No barracão da Cidade do Samba, a escola cultiva a tradição de esculturas imponentes e fantasias suntuosas, enquanto sua academia de casais segue o padrão de excelência estabelecido por Selminha e Claudinho.',
    ],
    culturalIdentity:
      'A "Soberana de Nilópolis" é sinônimo de garra comunitária feroz, harmonia ensurdecedora, gigantismo plástico e mentalidade implacável de disputa pelo título.',
    bateriaAndPavilhao:
      'Bateria "Soberana", reconhecida pela pressão sonora e pela disciplina rítmica. Pavilhão azul e branco carregado com reverência absoluta pela comunidade nilopolitana.',
    historicalIcons: [
      'Joãosinho Trinta',
      'Laíla',
      'Neguinho da Beija-Flor',
      'Selminha Sorriso & Claudinho',
      'Anísio Abraão David',
    ],
    historicChronicles: [
      {
        year: 1989,
        divisionLabel: 'Grupo Especial RJ',
        enredo: 'Ratos e Urubus, Larguem Minha Fantasia',
        carnavalesco: 'Joãosinho Trinta',
        headline: 'O Cristo Mendigo e o desfile mais revolucionário de todos os tempos',
        narrative:
          'Mesmo com a alegoria do Cristo Redentor proibida pela Justiça e coberta por plástico preto com a faixa "Mesmo proibido, olhai por nós", a Beija-Flor parou o país e assinou a obra-prima eterna da Sapucaí.',
        preparationStory:
          'Joãosinho Trinta chocou o mundo do samba ao trocar o luxo clássico por um mergulho radical no lixo, nos excluídos e nos marginalizados do Brasil. Na véspera do desfile, uma liminar judicial proibiu a imagem do Cristo Mendigo; em resposta genial no barracão, Joãosinho cobriu a escultura com lona preta e pendurou a faixa que entraria para a história da arte brasileira.',
        paradeNightStory:
          'Quando o carro abre-alas coberto de plástico preto despontou sob os refletores da Sapucaí, um silêncio arrepiante deu lugar a uma explosão catártica da arquibancada. Fantasias rasgadas, teatralidade crua e a força visceral da comunidade de Nilópolis produziram um espetáculo jamais visto.',
        apuracaoAndLegacyStory:
          'Ficou com o vice-campeonato nos décimos finais diante da Imperatriz, mas conquistou a imortalidade definitiva: "Ratos e Urubus" é reverenciado mundialmente como o ponto máximo da liberdade criativa no Carnaval.',
        technicalHighlights: [
          'Enredo: Ratos e Urubus, Larguem Minha Fantasia',
          'Carnavalesco: Joãosinho Trinta',
          'Símbolo eterno: "Mesmo proibido, olhai por nós"',
          'Resultado: Vice-campeã histórica (1989)',
        ],
        statusTag: 'historic',
      },
      {
        year: 2025,
        divisionLabel: 'Grupo Especial RJ',
        enredo: 'Laíla de Todos os Santos, Laíla de Todos os Sambas',
        carnavalesco: 'João Vitor Araújo',
        headline: 'O 15º título e a despedida apoteótica de Neguinho da Beija-Flor',
        narrative:
          'Num tributo arrepiante ao eterno diretor Laíla — que também marcou o adeus oficial de Neguinho da Beija-Flor após 50 anos no microfone —, Nilópolis arrebatou o Sambódromo e ergueu seu 15º campeonato.',
        preparationStory:
          'Desde o anúncio da homenagem a Laíla, o ambiente em Nilópolis tornou-se profundamente emocional. João Vitor Araújo concebeu um projeto que entrelaçou a espiritualidade de Xangô à memória dos grandes carnavais dirigidos pelo mestre, enquanto a comunidade ensaiou na Avenida Mirandela com a certeza de que precisava entregar um desfile perfeito para coroar a despedida de Neguinho.',
        paradeNightStory:
          'Sob lágrimas desde o grito de guerra "Olha a Beija-Flor aí, gente!", a Soberana fez o chão da Sapucaí tremer. A bateria imprimiu andamento arrebatador, a harmonia soou como um trovão e as alegorias de acabamento luxuoso deram moldura majestosa à última travessia oficial de Neguinho.',
        apuracaoAndLegacyStory:
          'Na Quarta-Feira de Cinzas, a Beija-Flor dominou a apuração do início ao fim, confirmou seu 15º título do Grupo Especial e selou uma das despedidas mais emocionantes da história da cultura brasileira.',
        technicalHighlights: [
          'Enredo: Laíla de Todos os Santos, Laíla de Todos os Sambas',
          'Carnavalesco: João Vitor Araújo',
          'Marco: Despedida de Neguinho da Beija-Flor (50 anos)',
          'Resultado: 15º título do Grupo Especial',
        ],
        statusTag: 'champion',
      },
    ],
  },
  rj_viradouro: {
    foundersDetail:
      'Nelson dos Santos (Jangada), José Carlos, Orlando, Lindolfo, Otacílio e sambistas do bairro do Viradouro',
    foundationContext:
      'Fundada em 24 de junho de 1946, no bairro do Viradouro, em Niterói (RJ).',
    originParagraphs: [
      'Orgulho de Niterói, a Unidos do Viradouro nasceu em 1946 no dia de São João e dominou durante décadas o carnaval niteroiense antes de cruzar a Baía de Guanabara para conquistar o Rio de Janeiro. Subiu ao Grupo Especial em 1990 e, em 1997, venceu seu primeiro título carioca sob o gênio de Joãosinho Trinta.',
      'Na última década, a Vermelho e Branco estabeleceu um padrão de excelência gerencial, acabamento alegórico e perfeição técnica na Sapucaí, vencendo em 2020, 2024 e 2026 sob a batuta criativa de Tarcísio Zanon e a mística incomparável do Mestre Ciça.',
    ],
    quadraAndTraditionParagraphs: [
      'Na quadra do Barreto e nos ensaios de rua na Avenida Amaral Peixoto, no Centro de Niterói, a preparação da Viradouro é marcada por rigor obsessivo: cronogramas de barracão cumpridos com meses de antecedência, fantasias de acabamento impecável e treinos exaustivos de comissão de frente e casal MS/PB.',
      'A bateria "Furacão Vermelho e Branco" carrega a assinatura rítmica de Mestre Ciça — unindo pegada firme, bossas precisas e notas máximas constantes nas cabines de julgamento.',
    ],
    culturalIdentity:
      'Símbolo máximo de organização, perfeccionismo plástico, vigor rítmico e paixão de Niterói; hoje considerada referência mundial em acabamento de barracão e gestão de desfile.',
    bateriaAndPavilhao:
      'Bateria "Furacão Vermelho e Branco", comandada pela mística de Mestre Ciça e célebre pela paradinha de funk de 1997 e pela precisão cirúrgica.',
    historicalIcons: [
      'Jangada',
      'Mestre Ciça',
      'Dominguinhos do Estácio',
      'Joãosinho Trinta',
      'Tarcísio Zanon',
      'Julinho & Rute',
    ],
    historicChronicles: [
      {
        year: 2024,
        divisionLabel: 'Grupo Especial RJ',
        enredo: 'Arroboboi, Dangbé',
        carnavalesco: 'Tarcísio Zanon',
        headline: 'O desfile perfeito da serpente sagrada e o tricampeonato com 270,0',
        narrative:
          'Com uma comissão de frente hipnótica e acabamento alegórico de nível cinematográfico, a Viradouro gabaritou os quesitos e alcançou os 270,0 pontos para conquistar o tricampeonato.',
        preparationStory:
          'No barracão da Cidade do Samba, Tarcísio Zanon mergulhou no culto vodum da serpente Dangbé e no legado das guerreiras Mino. A escola trabalhou em sigilo absoluto sobre os efeitos cênicos da comissão de frente e investiu em iluminação cênica e escultura hiper-realista, enquanto os ensaios na Amaral Peixoto mostraram um canto técnico avassalador.',
        paradeNightStory:
          'Encerrando o Grupo Especial já com o céu clareando, a Viradouro hipnotizou a Sapucaí desde a comissão de frente com a serpente gigante deslizando sob efeitos ópticos. Cada carro alegórico atravessou a pista sem um único defeito estrutural, em sintonia absoluta com o Furacão Vermelho e Branco.',
        apuracaoAndLegacyStory:
          'Na Quarta-Feira de Cinzas, a escola somou 270,0 pontos — abrindo vantagem rara na era moderna do carnaval — e confirmou seu 3º campeonato, celebrada como exemplo de perfeição técnica e artística.',
        technicalHighlights: [
          'Enredo: Arroboboi, Dangbé',
          'Carnavalesco: Tarcísio Zanon',
          'Pontuação: 270,0 pontos (nota máxima)',
          'Resultado: Tricampeã do Especial RJ',
        ],
        statusTag: 'champion',
      },
      {
        year: 2026,
        divisionLabel: 'Grupo Especial RJ',
        enredo: 'Pra Cima, Ciça!',
        carnavalesco: 'Tarcísio Zanon',
        headline: 'Tetracampeã com 270,0 em homenagem viva ao lendário Mestre Ciça',
        narrative:
          'Celebrando em vida seu histórico comandante de bateria, a Viradouro emocionou Niterói e toda a Sapucaí, alcançando nota máxima absoluta (270,0) e faturando seu 4º título do Grupo Especial.',
        preparationStory:
          'A temporada 2026 foi construída sob clima de gratidão e energia contagiante: Tarcísio Zanon desenhou um desfile-tributo à trajetória de Mestre Ciça no samba carioca, integrando referências de Estácio, Grande Rio, União da Ilha e Viradouro, enquanto o barracão entregou o conjunto plástico com perfeição cirúrgica.',
        paradeNightStory:
          'A bateria "Furacão Vermelho e Branco" deu um verdadeiro concerto na Sapucaí sob o comando emocionado do homenageado. A arquibancada acompanhou cada bossa de pé, e a evolução fluida com fantasias leves coroou uma apresentação irrepreensível do começo ao fim.',
        apuracaoAndLegacyStory:
          'Repetindo os 270,0 pontos perfeitos, a Viradouro superou a disputa décimo a décimo com Beija-Flor e Vila Isabel para levantar seu 4º troféu, consolidando uma verdadeira era dourada em Niterói.',
        technicalHighlights: [
          'Enredo: Pra Cima, Ciça!',
          'Carnavalesco: Tarcísio Zanon',
          'Pontuação: 270,0 pontos',
          'Resultado: Tetracampeã do Especial RJ',
        ],
        statusTag: 'champion',
      },
    ],
  },
  sp_mocidade_alegre: {
    foundersDetail:
      'Juarez da Cruz, Carlos Augusto da Cruz, Ivalino Raimundo da Silva e familiares do Bairro do Limão',
    foundationContext:
      'Fundada em 24 de setembro de 1967, no Bairro do Limão (Zona Norte de São Paulo).',
    originParagraphs: [
      'Conhecida com orgulho como a "Morada do Samba", a Mocidade Alegre nasceu de uma família apaixonada pelo carnaval no Bairro do Limão e transformou-se numa das maiores máquinas de eficiência, garra comunitária e títulos da história do Carnaval Paulistano.',
      'Sob a liderança marcante de Solange Cruz e com um projeto de quadra extremamente unido — que forma compositores, diretores e até grandes carnavalescos dentro da própria comunidade —, a escola acumula 13 títulos do Grupo Especial de São Paulo, incluindo o ciclo recente vitorioso de 2023, 2024 e 2026.',
    ],
    quadraAndTraditionParagraphs: [
      'Na quadra da Rua Samaritá, no Bairro do Limão, a preparação para o Anhembi segue o lema histórico "A Morada não brinca em serviço": a comunidade ensaia com intensidade exemplar, o canto é treinado até a exaustão sem depender de microfones auxiliares e o barracão na Fábrica do Samba prima pelo acabamento limpo e pela leitura clara dos quesitos.',
      'A bateria "Ritmo Puro", regida por Mestre Sombra, é um dos maiores pilares da escola, aliando precisão matemática, bossas empolgantes e conexão visceral com o carro de som e o 1º casal de mestre-sala e porta-bandeira.',
    ],
    culturalIdentity:
      'A "Morada do Samba" representa disciplina de pista, canto arrepiante, leitura impecável de enredo e cultura vencedora sustentada pela força da família e da comunidade do Limão.',
    bateriaAndPavilhao:
      'Bateria "Ritmo Puro", comandada por Mestre Sombra, referência absoluta de precisão, bossas criativas e notas máximas no Anhembi. Pavilhão vermelho, verde e branco.',
    historicalIcons: [
      'Juarez da Cruz',
      'Solange Cruz',
      'Mestre Sombra',
      'Igor Sorriso',
      'Sidnei França',
      'Jorge Silveira',
      'Caio Araújo',
    ],
    historicChronicles: [
      {
        year: 2026,
        divisionLabel: 'Grupo Especial SP',
        enredo: 'Malunga Léa, Rapsódia de uma Deusa Negra',
        carnavalesco: 'Caio Araújo',
        headline: 'O 13º campeonato do Especial SP com emoção à flor da pele no Anhembi',
        narrative:
          'Celebrando a trajetória luminosa da atriz Léa Garcia, a Morada do Samba fez um desfile arrebatador no Anhembi, somou 269,8 pontos e ergueu seu 13º título paulistano.',
        preparationStory:
          'Apostando no talento jovem de Caio Araújo, forjado na própria Fábrica do Samba, a Mocidade Alegre desenvolveu um enredo biográfico potente sobre o legado de Léa Garcia no cinema, no teatro e na luta antirracista. Nos meses de preparação, o samba pegou imediatamente no Limão e os ensaios técnicos no Anhembi já colocavam a escola como franca favorita.',
        paradeNightStory:
          'Sob a regência firme da bateria "Ritmo Puro" e o canto arrepiante de toda a comunidade, a escola desfilou com evolução leve, fantasias de acabamento irrepreensível e alegorias que narravam a vida de Léa Garcia com teatralidade emocionante da concentração à dispersão.',
        apuracaoAndLegacyStory:
          'Numa apuração eletrizante decidida nos décimos finais diante de Gaviões da Fiel e Dragões da Real, a Morada do Samba fechou com 269,8 pontos, conquistou sua 13ª estrela e reafirmou sua hegemonia contemporânea em São Paulo.',
        technicalHighlights: [
          'Enredo: Malunga Léa, Rapsódia de uma Deusa Negra',
          'Carnavalesco: Caio Araújo',
          'Pontuação: 269,8 pontos',
          'Resultado: 13º título do Especial SP',
        ],
        statusTag: 'champion',
      },
    ],
  },
  sp_vai_vai: {
    foundersDetail:
      'Livinho, Benedito Sardinha, Frederico Penteado e sambistas do Cordão Cai-Cai no Bixiga (Bela Vista)',
    foundationContext:
      'Fundada em 1º de janeiro de 1930, no bairro do Bixiga / Bela Vista (Centro de São Paulo), como cordão carnavalesco.',
    originParagraphs: [
      'Maior campeã da história do Carnaval de São Paulo, com 15 títulos no Grupo Especial, a Vai-Vai é a própria alma do Bixiga e do samba paulistano. Nascida no dia 1º de janeiro de 1930 a partir de um grupo de boêmios e jogadores de futebol de várzea, atravessou a era dos cordões até se tornar a "Escola do Povo".',
      'Suas cores preto e branco e a coroa sustentada pelos ramos de café simbolizam a força da população negra paulistana e a resistência cultural da Bela Vista. Em cada desfile no Anhembi, a Saracura arrasta multidões e impõe respeito pela história incomparável.',
    ],
    quadraAndTraditionParagraphs: [
      'Os ensaios da Saracura carregam o espírito das históricas rodas de rua do Bixiga: o tambor grave da bateria "Pegada de Macaco" ecoa como chamado ancestral, reunindo gerações inteiras que defendem o manto preto e branco com orgulho inabalável.',
      'Mesmo nos ciclos de reconstrução e disputa intensa no Anhembi, a escola mantém viva sua mística de gigante popular, capaz de transformar qualquer enredo em manifesto cultural de São Paulo.',
    ],
    culturalIdentity:
      'A "Escola do Povo" e "Saracura do Bixiga" carrega o peso dos 15 títulos, a mística das rodas de samba do Bixiga e a paixão incondicional das arquibancadas do Anhembi.',
    bateriaAndPavilhao:
      'Bateria "Pegada de Macaco", lendária pelo andamento firme e pela energia contagiante no Anhembi. Pavilhão preto e branco, símbolo eterno do Bixiga.',
    historicalIcons: [
      'Seu Livinho',
      'Thobias da Vai-Vai',
      'Geraldo Filme',
      'Pé Rachado',
      'Mestre Tadeu',
      'Luiz Felipe',
    ],
  },
};

function getFoundingContextGeneric(school: School, almanac: SchoolAlmanac): {
  foundersDetail: string;
  foundationContext: string;
  originParagraphs: string[];
  quadraAndTraditionParagraphs: string[];
  culturalIdentity: string;
  bateriaAndPavilhao: string;
  historicalIcons: string[];
} {
  const neighborhood =
    school.neighborhood || (school.city === 'RJ' ? 'Subúrbio Carioca' : 'Capital Paulista');
  const cityFull = school.city === 'RJ' ? 'Rio de Janeiro' : 'São Paulo';
  const decade = Math.floor(school.foundedYear / 10) * 10;
  const isHistoric = school.foundedYear <= 1965;
  const isModern = school.foundedYear >= 1995;

  const foundersDetail =
    almanac.founders && !almanac.founders.toLowerCase().includes('baluartes da comunidade')
      ? almanac.founders
      : `Sambistas, compositores e lideranças comunitárias de ${neighborhood} (baluartes fundadores de ${school.foundedYear})`;

  const foundationContext = `Fundada em ${school.foundedYear}, no bairro de ${neighborhood} (${cityFull}), nascendo do encontro de rodas de samba, blocos de rua e famílias devotas ao pavilhão.`;

  const p1 = isHistoric
    ? `A ${school.name} carrega décadas de memória enraizadas em ${neighborhood} desde sua fundação em ${school.foundedYear}. Forjada ainda na geração dos anos ${decade}, cresceu fortalecendo os laços de vizinhança, as rodas de partido-alto e o respeito absoluto ao pavilhão, à Ala das Baianas e à Velha Guarda.`
    : isModern
      ? `Nascida em ${school.foundedYear} em ${neighborhood}, a ${school.name} representa a renovação vigorosa do carnaval ${school.city === 'RJ' ? 'carioca' : 'paulistano'}. Desde seus primeiros desfiles oficiais, destacou-se pela energia jovem da quadra, pela busca incessante por organização e pelo sonho coletivo de escalar as divisões da cidade.`
      : `Fundada em ${school.foundedYear} em ${neighborhood}, a ${school.name} consolidou sua marca ao longo dos anos ${decade} e das décadas seguintes como um ponto de encontro cultural indispensável da região, unindo famílias, ritmistas e artesãos em torno do desfile anual.`;

  const p2 =
    school.historicalTitles > 0
      ? `Dona de ${school.historicalTitles} título(s) na elite e de uma trajetória respeitada em toda a cidade, a ${school.shortName} mantém um projeto ambicioso que combina orgulho comunitário (força comunitária ${school.community}/100), prestígio histórico (${school.prestige}/100) e constante lapidação dos seus segmentos.`
      : `Com forte vínculo junto à população de ${neighborhood} (força comunitária ${school.community}/100) e trabalho incansável de barracão e quadra, a ${school.shortName} escreve temporada após temporada sua própria trajetória no samba de ${cityFull}, mirando acessos, troféus e consolidação no circuito.`;

  const q1 = `Na rotina do pré-carnaval em ${neighborhood}, a quadra da ${school.shortName} torna-se o coração pulsante da comunidade: compositores disputam o samba-enredo em noites concorridas, a bateria "${almanac.bateriaName}" lapida suas bossas e a direção de harmonia cobra canto firme de cada componente.`;
  const q2 = `No barracão e nos ateliês de fantasias, a escola busca equilibrar criatividade plástica e disciplina orçamentária para atravessar a avenida sem falhas de acabamento, sustentada pelo trabalho formativo de sua comunidade e pelos casais de mestre-sala e porta-bandeira lapidados em casa.`;

  const culturalIdentity = `Identidade marcada pela raiz de ${neighborhood}, defesa vibrante das cores do pavilhão e engajamento direto da comunidade nos ensaios de quadra e de rua.`;
  const bateriaAndPavilhao = `Bateria "${almanac.bateriaName}", formada por ritmistas criados no chão da quadra de ${neighborhood}, sustentando o ritmo do desfile enquanto o pavilhão da ${school.shortName} sintetiza o orgulho e a memória do bairro.`;
  const historicalIcons = [
    `Baluartes Fundadores de ${school.foundedYear}`,
    `Velha Guarda de ${neighborhood}`,
    `Ala das Baianas da ${school.shortName}`,
  ];

  return {
    foundersDetail,
    foundationContext,
    originParagraphs: [p1, p2],
    quadraAndTraditionParagraphs: [q1, q2],
    culturalIdentity,
    bateriaAndPavilhao,
    historicalIcons,
  };
}

function getVenueName(city: School['city'], tier: number): string {
  if (city === 'RJ') {
    if (tier <= 2) return 'Marquês de Sapucaí';
    return 'Estrada Intendente Magalhães';
  }
  if (tier <= 3) return 'Sambódromo do Anhembi';
  return 'Passarela dos Bairros da UESP';
}

function formatSegmentsInline(segments?: Partial<Record<StaffRole, string>>): string {
  if (!segments) return '';
  const parts: string[] = [];
  if (segments.carnavalesco) parts.push(`Carnavalesco: ${segments.carnavalesco}`);
  if (segments.interprete) parts.push(`Intérprete: ${segments.interprete}`);
  if (segments.mestre_bateria) parts.push(`Bateria: ${segments.mestre_bateria}`);
  if (segments.casal_mspb) parts.push(`1º Casal MS/PB: ${segments.casal_mspb}`);
  if (segments.coreografo) parts.push(`Comissão de Frente: ${segments.coreografo}`);
  if (segments.diretor_carnaval) parts.push(`Dir. de Carnaval: ${segments.diretor_carnaval}`);
  return parts.join('; ');
}

function buildDeepSimulatedChronicle(params: {
  school: School;
  year: number;
  divisionLabel: string;
  tier: number;
  enredoTitle: string;
  rank: number;
  totalSchools: number;
  finalTotalTenths: number;
  totalPenaltyTenths: number;
  status: SchoolParadeResult['status'];
  carnavalescoName?: string;
  details?: SeasonParadeChronicleSnapshot;
  yearEvents: string[];
}): SchoolParadeChronicle {
  const {
    school,
    year,
    divisionLabel,
    tier,
    enredoTitle,
    rank,
    totalSchools,
    finalTotalTenths,
    totalPenaltyTenths,
    status,
    carnavalescoName,
    details,
    yearEvents,
  } = params;

  const scoreStr = formatTenths(finalTotalTenths);
  const venue = getVenueName(school.city, tier);
  const catLabel = details?.enredoCategory
    ? ENREDO_CATEGORY_LABELS[details.enredoCategory]
    : null;

  const statusTag: SchoolParadeChronicle['statusTag'] =
    status === 'champion'
      ? 'champion'
      : status === 'promoted'
        ? 'promoted'
        : status === 'relegated'
          ? 'relegated'
          : rank <= 5
            ? 'top5'
            : 'maintained';

  const headline =
    status === 'champion'
      ? `Campeã da ${divisionLabel} com "${enredoTitle}" (${scoreStr} pts)`
      : status === 'promoted'
        ? `Acesso celebrado! ${rank}º lugar na ${divisionLabel} (${scoreStr} pts)`
        : status === 'relegated'
          ? `Queda dolorosa: ${rank}º lugar na ${divisionLabel} (${scoreStr} pts)`
          : rank === 2
            ? `Vice-campeã na disputa ponto a ponto (${scoreStr} pts)`
            : `${rank}º lugar na ${divisionLabel} com "${enredoTitle}"`;

  const narrative =
    status === 'champion'
      ? `Em ${year}, a ${school.name} escreveu um capítulo dourado na ${venue}, erguendo o campeonato da ${divisionLabel} com "${enredoTitle}" (${scoreStr} pts frente a ${totalSchools} escolas).`
      : status === 'promoted'
        ? `No Carnaval de ${year}, a ${school.name} cumpriu sua missão na ${venue} ao conquistar o ${rank}º lugar na ${divisionLabel} (${scoreStr} pts) e carimbar o acesso à divisão superior.`
        : status === 'relegated'
          ? `A temporada de ${year} terminou sob forte pressão em ${school.neighborhood || school.city}: após cruzar a ${venue} com "${enredoTitle}", a ${school.name} encerrou em ${rank}º/${totalSchools} (${scoreStr} pts) e acabou rebaixada.`
          : `No desfile de ${year} pela ${divisionLabel} na ${venue}, a ${school.name} levou "${enredoTitle}" à pista e concluiu a apuração na ${rank}ª colocação entre ${totalSchools} concorrentes (${scoreStr} pts).`;

  // ETAPA 1: PREPARAÇÃO E BASTIDORES DE BARRACÃO / QUADRA
  const prepParts: string[] = [];
  const carnLabel = carnavalescoName || details?.segments?.carnavalesco;
  prepParts.push(
    `A caminhada para o Carnaval de ${year} começou com a definição do enredo "${enredoTitle}"${
      catLabel ? ` (temática ${catLabel.toLowerCase()})` : ''
    }${carnLabel ? `, concebido sob a liderança artística de ${carnLabel}` : ''}.${
      details?.enredoSynopsis ? ` Proposta central: ${details.enredoSynopsis}` : ''
    }`
  );

  if (details?.sambaComposers) {
    prepParts.push(
      `Na quadra, a disputa musical consagrou o samba-enredo assinado por ${details.sambaComposers}${
        details.sambaExcerpt ? ` — embalado pelo verso "${details.sambaExcerpt}"` : ''
      }.`
    );
  }

  const hasBarracaoMetrics =
    typeof details?.alegoriasProgress === 'number' || typeof details?.fantasiasProgress === 'number';
  if (hasBarracaoMetrics) {
    const alePct = details?.alegoriasProgress ?? 0;
    const fanPct = details?.fantasiasProgress ?? 0;
    const ens = details?.ensaiosCount ?? 0;
    const inv = details?.investimentoBarracao ?? 0;
    const pat = details?.patrocinioRecebido ?? 0;
    const floatsText = details?.alegoriasPlanned
      ? ` estruturado em ${details.alegoriasPlanned} carros alegóricos`
      : '';
    const barracQuality =
      alePct >= 90 && fanPct >= 90
        ? 'O barracão trabalhou com folga de cronograma e acabamento primoroso'
        : alePct >= 75 && fanPct >= 75
          ? 'O barracão manteve ritmo consistente até a reta final'
          : 'A reta final no barracão exigiu corrida contra o tempo e ajustes de última hora';

    prepParts.push(
      `${barracQuality}${floatsText}, chegando à semana do desfile com ${alePct}% de conclusão em alegorias e ${fanPct}% em fantasias${
        inv > 0 ? `, após aporte de ${formatCurrency(inv)} no projeto` : ''
      }${pat > 0 ? ` (reforçado por ${formatCurrency(pat)} em patrocínios)` : ''}. Na pista de ensaios, a comunidade completou ${ens} ensaio${
        ens === 1 ? '' : 's'
      } de quadra/rua.`
    );
  }

  const segText = formatSegmentsInline(details?.segments);
  if (segText) {
    prepParts.push(`O time de segmentos que conduziu a escola à avenida contou com: ${segText}.`);
  }
  if (yearEvents.length > 0) {
    prepParts.push(`Bastidores decisivos do ciclo: ${yearEvents.slice(0, 2).join(' | ')}.`);
  }

  // ETAPA 2: REALIZAÇÃO DO DESFILE NA AVENIDA
  const nightParts: string[] = [];
  if (details?.paradeNight && details?.paradeSlot) {
    nightParts.push(
      `Na ${details.paradeNight}ª noite de desfiles na ${venue}, a ${school.shortName} entrou como a ${details.paradeSlot}ª escola a pisar na passarela, sob forte expectativa da comunidade de ${
        school.neighborhood || school.city
      }.`
    );
  } else {
    nightParts.push(
      `Quando as luzes da ${venue} se voltaram para o pavilhão da ${school.shortName}, a escola atravessou a pista buscando traduzir meses de trabalho em emoção e precisão diante das cabines.`
    );
  }

  if (details?.incidents && details.incidents.length > 0) {
    nightParts.push(
      `A passagem pela pista foi marcada por momentos de tensão e intercorrências: ${details.incidents.join('; ')}.`
    );
  } else {
    nightParts.push(
      `A escola completou todo o percurso sem intercorrências graves de cronometragem ou acidentes estruturais, mantendo fluxo constante do esquenta à dispersão.`
    );
  }

  const gabLabels = (details?.gabaritoQuesitos ?? []).map((q) => getQuesitoLabel(q, school.city));
  if (gabLabels.length >= 4) {
    nightParts.push(
      `O conjunto arrebatou arquibancadas e jurados, exibindo excelência visível especialmente em ${gabLabels.slice(0, 4).join(', ')}${gabLabels.length > 4 ? ' e demais setores' : ''}.`
    );
  } else if (gabLabels.length > 0) {
    nightParts.push(
      `Nos momentos mais aplaudidos da apresentação, brilharam os setores ligados a ${gabLabels.join(' e ')}.`
    );
  } else {
    nightParts.push(
      `O desfile exigiu superação do chão da quadra e da bateria para segurar o ritmo diante de uma banca técnica rigorosa.`
    );
  }

  // ETAPA 3: APURAÇÃO, VEREDITO E LEGADO
  const apurParts: string[] = [];
  apurParts.push(
    `Na abertura dos envelopes da ${divisionLabel}, a ${school.name} fechou com ${scoreStr} pontos, assegurando o ${rank}º lugar entre ${totalSchools} agremiações.`
  );
  if (gabLabels.length > 0) {
    apurParts.push(
      `A escola gabaritou ${gabLabels.length} quesito${gabLabels.length === 1 ? '' : 's'} (${gabLabels.join(', ')}).`
    );
  }
  if (details?.weakestQuesito && details.weakestQuesito.lostTenths > 0) {
    const wLabel = getQuesitoLabel(details.weakestQuesito.quesitoId, school.city);
    const lostStr = (details.weakestQuesito.lostTenths / 10).toFixed(1).replace('.', ',');
    apurParts.push(
      `O principal ponto de atenção apontado pelas justificativas foi ${wLabel}, onde escaparam -${lostStr} ponto(s).`
    );
  }
  if (totalPenaltyTenths < 0) {
    apurParts.push(
      `No fechamento da tabela, a penalidade regulamentar de ${formatTenths(totalPenaltyTenths)} pt pesou diretamente na soma final.`
    );
  }
  if (details?.tiebreakerDetail) {
    apurParts.push(`Critério de desempate acionado: ${details.tiebreakerDetail}.`);
  }
  if (details?.awardsWon && details.awardsWon.length > 0) {
    const awLabels = details.awardsWon.map((q) => getQuesitoLabel(q, school.city)).join(', ');
    apurParts.push(`A performance ainda rendeu premiação oficial de destaque em ${awLabels}.`);
  }

  const legacyEnding =
    status === 'champion'
      ? `O troféu consolidou a força institucional da ${school.shortName} e transformou ${year} em data inesquecível na memória do bairro.`
      : status === 'promoted'
        ? `O acesso abriu novas receitas e elevou o patamar esportivo da agremiação para o ciclo seguinte.`
        : status === 'relegated'
          ? `O rebaixamento disparou cobranças internas na diretoria e abriu um processo profundo de reformulação para o carnaval seguinte.`
          : `O resultado manteve a agremiação na divisão e serviu de termômetro técnico para planejar os ajustes da temporada seguinte.`;
  apurParts.push(legacyEnding);

  const technicalHighlights: string[] = [
    `Enredo: ${enredoTitle}`,
    ...(carnLabel ? [`Carnavalesco: ${carnLabel}`] : []),
    ...(details?.sambaComposers ? [`Samba: ${details.sambaComposers}`] : []),
    ...(typeof details?.alegoriasProgress === 'number'
      ? [`Barracão: ${details.alegoriasProgress}% Ale · ${details.fantasiasProgress ?? 0}% Fan · ${details.ensaiosCount ?? 0} ensaios`]
      : []),
    `Apuração: ${rank}º/${totalSchools} (${scoreStr} pts)${gabLabels.length > 0 ? ` · ${gabLabels.length} gabarito(s)` : ''}`,
  ];

  return {
    id: `chron_sim_${school.id}_${year}`,
    year,
    divisionLabel,
    enredo: enredoTitle,
    carnavalesco: carnLabel,
    rank,
    totalSchools,
    scoreLabel: `${scoreStr} pts`,
    statusTag,
    headline,
    narrative,
    preparationStory: prepParts.join(' '),
    paradeNightStory: nightParts.join(' '),
    apuracaoAndLegacyStory: apurParts.join(' '),
    technicalHighlights,
    source: 'simulated',
  };
}

function buildLivePreparationChronicle(
  school: School,
  state: GameState,
  schoolPros: Professional[]
): SchoolParadeChronicle {
  const div = state.divisions[school.divisionId];
  const tier = div?.tier ?? 3;
  const venue = getVenueName(school.city, tier);
  const prep = school.preparation;
  const enredoTitle = prep.enredo?.title ?? 'Enredo ainda em elaboração';
  const catLabel = prep.enredo?.category ? ENREDO_CATEGORY_LABELS[prep.enredo.category] : null;
  const carn = schoolPros.find((p) => p.role === 'carnavalesco');
  const segmentsMap: Partial<Record<StaffRole, string>> = {};
  for (const p of schoolPros) segmentsMap[p.role] = p.name;

  const prepStoryParts: string[] = [];
  if (prep.enredo) {
    prepStoryParts.push(
      `Para o Carnaval de ${state.year}, a ${school.name} definiu o enredo "${prep.enredo.title}"${
        catLabel ? ` (linha ${catLabel.toLowerCase()})` : ''
      }${carn ? `, liderado artisticamente por ${carn.name}` : ''}. ${prep.enredo.synopsis}`
    );
    if (prep.enredoImposedBy?.rationale) {
      prepStoryParts.push(`Bastidor da escolha: ${prep.enredoImposedBy.rationale}`);
    }
  } else {
    prepStoryParts.push(
      `A diretoria e o departamento artístico ainda fecham os últimos detalhes para anunciar oficialmente o enredo de ${state.year}.`
    );
  }

  if (prep.samba) {
    prepStoryParts.push(
      `Na quadra, o samba-enredo oficial já foi consagrado: obra assinada por ${prep.samba.composers}, marcada pelo trecho "${prep.samba.excerpt}" (Melodia ${prep.samba.melodia} · Letra ${prep.samba.letra} · Empolgação ${prep.samba.empolgacaoQuadra}).`
    );
  } else {
    prepStoryParts.push(
      `As eliminatórias de samba-enredo seguem movimentando a quadra da ${school.shortName} em busca do hino ideal para a avenida.`
    );
  }

  const barracStory = `No barracão, a montagem registra ${prep.alegoriasProgress}% de conclusão em alegorias${
    prep.alegoriasPlanned ? ` (projeto de ${prep.alegoriasPlanned} carros alegóricos)` : ''
  } e ${prep.fantasiasProgress}% em fantasias, com ${formatCurrency(prep.investimentoBarracao)} investidos até o momento${
    prep.patrocinioRecebido > 0 ? ` e ${formatCurrency(prep.patrocinioRecebido)} captados em patrocínios` : ''
  }. A comunidade soma ${prep.ensaiosCount} ensaio${prep.ensaiosCount === 1 ? '' : 's'} realizados.`;

  const segText = formatSegmentsInline(segmentsMap);
  const paradeExpectation = `Com ${schoolPros.length}/6 segmentos confirmados${
    segText ? ` (${segText})` : ''
  }, a ${school.shortName} prepara sua travessia na ${venue} pela ${div?.name ?? school.divisionId}. Assim que o desfile e a apuração de ${state.year} forem realizados, esta crônica será atualizada automaticamente com todos os detalhes da noite na avenida e do veredito das cabines.`;

  return {
    id: `chron_live_${school.id}_${state.year}`,
    year: state.year,
    divisionLabel: div?.shortName ?? school.divisionId,
    enredo: enredoTitle,
    carnavalesco: carn?.name,
    rank: null,
    statusTag: 'in_progress',
    headline: `Bastidores de ${state.year} (Em Preparação) — "${enredoTitle}"`,
    narrative: `Diário ao vivo da preparação da ${school.name} para o desfile na ${venue}, acompanhando mês a mês a evolução do enredo, do samba, do barracão e dos ensaios de comunidade.`,
    preparationStory: prepStoryParts.join(' '),
    paradeNightStory: barracStory,
    apuracaoAndLegacyStory: paradeExpectation,
    technicalHighlights: [
      `Status: Temporada ${state.year} em andamento (Mês ${state.week}/12)`,
      `Barracão: ${prep.alegoriasProgress}% Ale · ${prep.fantasiasProgress}% Fan`,
      `Ensaios realizados: ${prep.ensaiosCount}`,
      `Investimento atual: ${formatCurrency(prep.investimentoBarracao)}`,
    ],
    source: 'live',
  };
}

/**
 * Constrói dinamicamente e sem risco de erros a Enciclopédia Profunda de QUALQUER escola
 * (141+ escolas reais RJ/SP e escolas customizadas do jogador), integrando capítulos escritos
 * de origem, quadra, gestão atual, segmentos, academia comunitária MS/PB e crônicas detalhadas
 * de preparação até a apuração de cada desfile.
 */
export function buildSchoolEncyclopedia(
  school: School,
  state: GameState,
  almanac: SchoolAlmanac
): SchoolEncyclopediaEntry {
  const curated = CURATED_ENCYCLOPEDIA[school.id];
  const fallback = getFoundingContextGeneric(school, almanac);
  const div = state.divisions[school.divisionId];
  const tier = div?.tier ?? 3;

  const foundersDetail = curated?.foundersDetail ?? almanac.founders ?? fallback.foundersDetail;
  const foundationContext = curated?.foundationContext ?? fallback.foundationContext;
  const originParagraphs = curated?.originParagraphs ?? fallback.originParagraphs;
  const quadraParagraphs = curated?.quadraAndTraditionParagraphs ?? fallback.quadraAndTraditionParagraphs;
  const culturalIdentity = curated?.culturalIdentity ?? fallback.culturalIdentity;
  const bateriaAndPavilhao = curated?.bateriaAndPavilhao ?? fallback.bateriaAndPavilhao;
  const historicalIcons = curated?.historicalIcons ?? fallback.historicalIcons;

  // Segmentos atuais ao vivo
  const schoolPros = Object.values(state.professionals).filter((p) => p.schoolId === school.id);
  const currentSegments: SchoolSegmentEntry[] = ALL_STAFF_ROLES.map((role) => {
    const pro = schoolPros.find((p) => p.role === role) ?? null;
    let summaryNote = 'Cargo em aberto — diretoria busca reposição no mercado ou na base.';
    if (pro) {
      const extras: string[] = [`OVR ${pro.overall}`, `${pro.age} anos`];
      const carnTitles = (pro.careerSeasons ?? []).filter((s) => s.isMainTitle || s.isAccessTitle).length;
      if (carnTitles > 0) extras.push(`${carnTitles} título${carnTitles === 1 ? '' : 's'}`);
      if (pro.academyOriginNote) extras.push(pro.academyOriginNote);
      else if (pro.lastQuesitoNote) extras.push(pro.lastQuesitoNote);
      summaryNote = extras.join(' · ');
    }
    return {
      role,
      roleLabel: STAFF_ROLE_LABELS[role],
      professional: pro,
      summaryNote,
    };
  });

  const filledCount = currentSegments.filter((s) => s.professional !== null).length;
  const avgStaffOverall =
    filledCount > 0
      ? Math.round(
          currentSegments.reduce((acc, s) => acc + (s.professional?.overall ?? 0), 0) / filledCount
        )
      : 0;

  const segmentsNarrative = `Na temporada ${state.year}, a ${school.shortName} conta com ${filledCount}/6 segmentos oficiais fechados (força média ${avgStaffOverall} OVR), combinando experiência de avenida e renovação no chão da quadra.`;

  // Academia Comunitária MS/PB ao vivo
  const academy = state.mspbAcademies?.[school.id] ?? null;
  const academyNarrative = academy
    ? `A ${academy.academyName} opera no Nível ${academy.level}/5 (Prestígio formador ${academy.reputation}/99) sob coordenação de ${academy.coordinatorName}, adotando a metodologia "${MSPB_METHODOLOGY_META[academy.methodology].label}". Atualmente lapida ${academy.apprentices.length} casais da comunidade (${academy.apprentices.map((a) => `${a.displayName} — ${MSPB_RANK_LABELS[a.rank]}`).join('; ')}) e soma ${academy.talentsRevealedCount} talentos revelados.`
    : `A escola mantém oficinas comunitárias na quadra de ${school.neighborhood || school.city} dedicadas à formação de novos mestres-salas e porta-bandeiras.`;

  // Capítulo III: Gestão & Momento Atual
  const currentPres = almanac.presidents.find((p) => p.isCurrent)?.name ?? 'Diretoria em exercício';
  const recentMoves = (state.changeLog ?? [])
    .filter((ev) => ev.schoolId === school.id)
    .slice(0, 3)
    .map((ev) => `${ev.year}: ${ev.summary}`);

  const barracaoLvl = school.infrastructure?.barracaoLevel ?? 1;
  const quadraLvl = school.infrastructure?.quadraLevel ?? 1;
  const momentParagraphs: string[] = [
    `Em ${state.year}, a ${school.name} disputa a ${div?.name ?? school.divisionId} sob a presidência de ${currentPres}, apresentando prestígio institucional de ${school.prestige}/100, força comunitária de ${school.community}/100, barracão nível ${barracaoLvl}/5 e quadra nível ${quadraLvl}/5.`,
    recentMoves.length > 0
      ? `Nos bastidores recentes da agremiação, destacam-se movimentações importantes registradas na memória administrativa: ${recentMoves.join(' · ')}.`
      : `A diretoria concentra seus esforços em dar estabilidade aos segmentos e preparar um desfile competitivo capaz de honrar a história de ${almanac.summary.totalYears} anos da escola.`,
  ];

  const chapters: SchoolEncyclopediaChapter[] = [
    {
      id: 'genesis',
      title: 'Capítulo I — Origem, Fundadores & Raízes do Bairro',
      subtitle: `Fundada em ${school.foundedYear} · ${school.neighborhood || school.city}`,
      paragraphs: [foundationContext, ...originParagraphs],
    },
    {
      id: 'quadra',
      title: 'Capítulo II — Chão de Quadra, Bateria & Cultura Comunitária',
      subtitle: `Bateria "${almanac.bateriaName}" · Força Comunitária ${school.community}/100`,
      paragraphs: quadraParagraphs,
    },
    {
      id: 'momento',
      title: 'Capítulo III — Momento Institucional, Segmentos & Base MS/PB',
      subtitle: `Temporada ${state.year} · ${div?.shortName ?? school.divisionId}`,
      paragraphs: [...momentParagraphs, academyNarrative],
    },
  ];

  // Crônicas Profundas de Desfiles (Live em preparação + Apurado atual + Simulados anteriores + Históricos Curados + Landmarks)
  const chronicles: SchoolParadeChronicle[] = [];
  const seenYears = new Set<number>();

  const eventsByYear = new Map<number, string[]>();
  for (const ev of state.changeLog ?? []) {
    if (ev.schoolId !== school.id) continue;
    const arr = eventsByYear.get(ev.year) ?? [];
    arr.push(ev.summary);
    eventsByYear.set(ev.year, arr);
  }

  // 1. Temporada atual (se já apurada, crônica completa com todos os dados ao vivo!)
  let currentYearResultFound = false;
  for (const [divId, results] of Object.entries(state.currentResults)) {
    if (!Array.isArray(results)) continue;
    const found = results.find((r) => r.schoolId === school.id);
    if (!found) continue;
    currentYearResultFound = true;
    const dObj = state.divisions[divId as keyof typeof state.divisions];
    const divLabel = dObj?.shortName ?? divId;
    const dTier = dObj?.tier ?? tier;
    const carn = schoolPros.find((p) => p.role === 'carnavalesco')?.name;
    const segmentsMap: Partial<Record<StaffRole, string>> = {};
    for (const p of schoolPros) segmentsMap[p.role] = p.name;

    const gabaritoQuesitos: typeof found.quesitos[keyof typeof found.quesitos]['quesitoId'][] = [];
    let weakestQuesito: { quesitoId: keyof typeof found.quesitos; lostTenths: number } | null = null;
    for (const q of Object.values(found.quesitos ?? {})) {
      const validCount = (q.scores ?? []).filter((s) => !s.discarded).length;
      const maxPossible = validCount * 100;
      if (maxPossible > 0) {
        if (q.validSum >= maxPossible) gabaritoQuesitos.push(q.quesitoId);
        else {
          const lost = maxPossible - q.validSum;
          if (!weakestQuesito || lost > weakestQuesito.lostTenths) {
            weakestQuesito = { quesitoId: q.quesitoId, lostTenths: lost };
          }
        }
      }
    }

    const liveSnap: SeasonParadeChronicleSnapshot = {
      enredoCategory: school.preparation.enredo?.category,
      enredoSynopsis: school.preparation.enredo?.synopsis,
      sambaComposers: found.sambaComposers || school.preparation.samba?.composers,
      sambaExcerpt: school.preparation.samba?.excerpt,
      alegoriasProgress: school.preparation.alegoriasProgress,
      fantasiasProgress: school.preparation.fantasiasProgress,
      alegoriasPlanned: school.preparation.alegoriasPlanned,
      ensaiosCount: school.preparation.ensaiosCount,
      investimentoBarracao: school.preparation.investimentoBarracao,
      patrocinioRecebido: school.preparation.patrocinioRecebido,
      paradeNight: found.paradeNight,
      paradeSlot: found.paradeSlot,
      segments: segmentsMap,
      gabaritoQuesitos,
      weakestQuesito,
      incidents: (found.incidents ?? []).map(
        (inc) => `${inc.title}${inc.description ? `: ${inc.description}` : ''}`
      ),
      tiebreakerDetail: found.tiebreakerDetail,
    };

    chronicles.push(
      buildDeepSimulatedChronicle({
        school,
        year: state.year,
        divisionLabel: divLabel,
        tier: dTier,
        enredoTitle: found.enredoTitle,
        rank: found.rank,
        totalSchools: results.length,
        finalTotalTenths: found.finalTotalTenths,
        totalPenaltyTenths: found.totalPenaltyTenths,
        status: found.status,
        carnavalescoName: carn,
        details: liveSnap,
        yearEvents: eventsByYear.get(state.year) ?? [],
      })
    );
    seenYears.add(state.year);
  }

  // Se o ano atual ainda está na fase de preparação, gera o Diário Vivo da Preparação!
  if (!currentYearResultFound) {
    chronicles.push(buildLivePreparationChronicle(school, state, schoolPros));
    seenYears.add(state.year);
  }

  // 2. Histórico simulado de temporadas anteriores (com snapshot completo de preparação → desfile!)
  for (const h of [...state.history].sort((a, b) => b.year - a.year)) {
    if (seenYears.has(h.year)) continue;
    const standing = (h.standings ?? []).find((r) => r.schoolId === school.id);
    if (!standing) continue;
    const dObj = state.divisions[h.divisionId];
    const divLabel = h.divisionName || dObj?.shortName || h.divisionId;
    const retroRow = almanac.retrospect.find((r) => r.year === h.year);
    const enredoTitle =
      standing.enredoTitle ||
      retroRow?.enredo ||
      (h.championId === school.id ? h.championEnredo : `Desfile oficial de ${h.year}`);

    chronicles.push(
      buildDeepSimulatedChronicle({
        school,
        year: h.year,
        divisionLabel: divLabel,
        tier: dObj?.tier ?? tier,
        enredoTitle,
        rank: standing.rank,
        totalSchools: h.standings.length,
        finalTotalTenths: standing.finalTotalTenths,
        totalPenaltyTenths: standing.totalPenaltyTenths,
        status: standing.status,
        carnavalescoName: standing.carnavalescoName ?? retroRow?.carnavalesco,
        details: standing.paradeDetails,
        yearEvents: eventsByYear.get(h.year) ?? [],
      })
    );
    seenYears.add(h.year);
  }

  // 3. Crônicas históricas curadas de grandes desfiles
  if (curated?.historicChronicles) {
    for (const hc of curated.historicChronicles) {
      if (seenYears.has(hc.year)) continue;
      chronicles.push({
        id: `chron_hist_${school.id}_${hc.year}`,
        year: hc.year,
        divisionLabel: hc.divisionLabel,
        enredo: hc.enredo,
        carnavalesco: hc.carnavalesco,
        rank: hc.statusTag === 'champion' ? 1 : null,
        statusTag: hc.statusTag,
        headline: hc.headline,
        narrative: hc.narrative,
        preparationStory: hc.preparationStory,
        paradeNightStory: hc.paradeNightStory,
        apuracaoAndLegacyStory: hc.apuracaoAndLegacyStory,
        technicalHighlights: hc.technicalHighlights,
        source: 'historical',
      });
      seenYears.add(hc.year);
    }
  }

  // 4. Complemento profundo a partir dos desfiles marcantes (landmarks) do almanaque
  for (const lm of (almanac.landmarks ?? []).slice(0, 8)) {
    if (seenYears.has(lm.year)) continue;
    const isChamp = lm.status === 'champion' || lm.rank === 1;
    const venue = getVenueName(school.city, lm.tier ?? tier);
    chronicles.push({
      id: `chron_alm_${school.id}_${lm.year}`,
      year: lm.year,
      divisionLabel:
        lm.divisionLabel || (school.city === 'RJ' ? 'Carnaval Carioca' : 'Carnaval Paulistano'),
      enredo: lm.enredo,
      carnavalesco: lm.carnavalesco,
      rank: lm.rank,
      statusTag: isChamp ? 'champion' : 'historic',
      headline: `${lm.year} — "${lm.enredo}"${lm.rank === 1 ? ' (Campeã)' : lm.rank ? ` (${lm.rank}º lugar)` : ''}`,
      narrative: `Em ${lm.year}, a ${school.name} deixou sua marca na ${lm.divisionLabel} levando à avenida o enredo "${lm.enredo}"${lm.carnavalesco ? `, assinado por ${lm.carnavalesco}` : ''}.`,
      preparationStory: `Durante os meses que antecederam o Carnaval de ${lm.year}, a quadra de ${school.neighborhood || school.city} mobilizou compositores, costureiras e artesãos em torno do projeto "${lm.enredo}"${lm.carnavalesco ? `, desenvolvido no barracão sob a visão criativa de ${lm.carnavalesco}` : ''}. Os ensaios de comunidade prepararam a bateria "${almanac.bateriaName}" e o canto coletivo para uma apresentação memorável.`,
      paradeNightStory: `Na noite oficial na ${venue}, o pavilhão da ${school.shortName} cruzou a pista traduzindo a proposta de "${lm.enredo}" com forte entrega dos segmentos e resposta calorosa das arquibancadas.`,
      apuracaoAndLegacyStory: `${
        isChamp
          ? `A apuração consagrou a ${school.name} como campeã de ${lm.year}, inscrevendo o desfile na galeria eterna de conquistas da agremiação.`
          : `Ao final da apuração, a escola consolidou uma página marcante de sua história${lm.rank ? ` (${lm.rank}º lugar)` : ''}.`
      }${lm.note ? ` Registro de arquivo: ${lm.note}.` : ''}`,
      technicalHighlights: [
        `Enredo: ${lm.enredo}`,
        ...(lm.carnavalesco ? [`Carnavalesco: ${lm.carnavalesco}`] : []),
        `Divisão: ${lm.divisionLabel}`,
        ...(lm.note ? [lm.note] : []),
      ],
      source: 'historical',
    });
    seenYears.add(lm.year);
  }

  chronicles.sort((a, b) => b.year - a.year);

  return {
    schoolId: school.id,
    originTitle: `Enciclopédia da ${school.name}`,
    originParagraphs,
    chapters,
    foundersDetail,
    foundationContext,
    culturalIdentity,
    bateriaAndPavilhao,
    historicalIcons,
    currentSegments,
    segmentsNarrative,
    academy,
    academyNarrative,
    paradeChronicles: chronicles,
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Division, School } from '../types/carnaval';

export type PlenarySpeechScenario =
  | 'regulation_expansion'
  | 'regulation_survival_bloc'
  | 'regulation_relegation_up'
  | 'regulation_relegation_down'
  | 'regulation_promotion_up'
  | 'regulation_promotion_down'
  | 'regulation_judges'
  | 'regulation_discard'
  | 'regulation_schedule'
  | 'regulation_draw'
  | 'regulation_general'
  | 'virada_for'
  | 'virada_against'
  | 'appeal_for'
  | 'appeal_against';

export interface PlenarySpeechContext {
  scenario: PlenarySpeechScenario;
  school: School;
  division: Division;
  year: number;
  proposerName?: string;
  targetSchoolCount?: number;
  relegationCount?: number;
  promotionCount?: number;
  judgeCount?: number;
  paradeNights?: number;
  shieldProtectedCount?: number;
  compressedOddsPct?: number;
  vote?: 'for' | 'against' | 'abstain';
  relation?: number;
  salt?: string;
}

/**
 * Motor combinatório de declarações de plenária com mais de 10.000 variações únicas
 * (na prática > 1.500.000 combinações fluentes em português) com controle rígido
 * contra repetição de frases, aberturas ou argumentos dentro da mesma plenária
 * e rastreamento entre temporadas.
 */

const OPENERS: string[] = [
  'Em nome da nossa diretoria e da comunidade,',
  'Na tribuna desta plenária,',
  'Falando com total franqueza às coirmãs,',
  'Pela história que construímos na avenida,',
  'Com o peso da nossa bandeira nesta mesa,',
  'Ouvindo o clamor da nossa quadra,',
  'Diante de todas as agremiações reunidas,',
  'Com serenidade, mas sem abrir mão de firmeza,',
  'Representando o sentimento do nosso pavilhão,',
  'Como agremiação que cumpre cada linha do livro abre-alas,',
  'Sem rodeios e olhando nos olhos dos presidentes,',
  'Depois de debater longamente com nosso Conselho,',
  'Em respeito ao público que lota as arquibancadas,',
  'Falando pela sustentabilidade do espetáculo,',
  'Antes de registrar nossa posição em ata,',
  'Com responsabilidade sobre o futuro do grupo,',
  'Trazendo a voz de quem faz o barracão o ano inteiro,',
  'Em defesa de regras limpas e transparentes,',
  'Pelo equilíbrio esportivo desta temporada,',
  'Com a legitimidade de quem batalha cada décimo na pista,',
  'Assumindo publicamente nossa postura nesta votação,',
  'Em atenção ao momento decisivo da nossa liga,',
  'Diante dos números e da realidade do Carnaval,',
  'Com absoluta clareza institucional,',
];

const FRAMES: string[] = [
  'analisamos a fundo o impacto no {div} e',
  'avaliamos o efeito direto sobre as finanças do {div} e',
  'consideramos a força competitiva de todo o {div} e',
  'medimos as consequências esportivas para o próximo Carnaval no {div} e',
  'ponderamos a estabilidade institucional da liga no {div} e',
  'consultamos nossos segmentos e baluartes sobre o {div} e',
  'projetamos o equilíbrio de forças nas noites do {div} e',
  'examinamos o precedente que se cria para o {div} e',
  'comparamos o regulamento atual com os desafios do {div} e',
  'colocamos na balança a tradição e a renovação do {div} e',
  'observamos o custo operacional real das escolas do {div} e',
  'verificamos como a proposta afeta a credibilidade do {div} e',
  'refletimos sobre o calendário e a logística do {div} e',
  'olhamos além do curto prazo para proteger o {div} e',
  'revisamos o histórico recente das apurações do {div} e',
  'tomamos posição pensando no conjunto das coirmãs do {div} e',
];

const ARGUMENTS_BY_SCENARIO: Record<PlenarySpeechScenario, string[]> = {
  regulation_survival_bloc: [
    'com {shields} escola(s) blindada(s), o risco real de queda das desprotegidas saltou para {odds}%, exigindo expandir o grupo para {target} escolas',
    'não aceitaremos que apenas quem está fora da blindagem carregue {odds}% de risco de descenso — o bloco exige {target} escolas no grupo',
    'a compressão causada por {shields} agremiação(ões) protegida(s) distorce a tabela e torna indispensável ampliar o teto para {target} vagas',
    'se existem {shields} cadeiras intocáveis na mesa, a única saída justa para preservar a disputa é elevar o grupo para {target} escolas',
    'as escolas sem proteção formaram frente única porque competir com {odds}% de chance de queda inviabiliza qualquer planejamento anual',
    'a matemática do descenso ficou sufocante com {shields} protegida(s); aumentar para {target} participantes devolve oxigênio ao campeonato',
    'não podemos patrocinar um campeonato desigual onde a régua de queda recai só sobre parte do grupo; defendemos {target} escolas já',
    'o bloco de sobrevivência atua unido para neutralizar o funil criado pela proteção de {shields} escola(s) e garantir {target} vagas',
    'enquanto houver blindagem na tabela, ampliar o {div} para {target} agremiações é medida urgente de legítima defesa esportiva',
    'o investimento das comunidades sem escudo não pode ficar refém de uma zona de queda artificialmente espremida em {odds}%',
    'exigimos reequilíbrio imediato no regulamento: com {shields} escolas fora do descenso, o grupo precisa comportar {target} participantes',
    'a manutenção do formato antigo diante de {shields} blindada(s) condenaria escolas tradicionais ao rebaixamento precoce',
    'nosso voto acompanha o bloco das desprotegidas para ampliar o {div} para {target} escolas e reduzir a asfixia da tabela',
    'não há isonomia quando {shields} escolas desfilam sem risco de queda e as demais disputam sob pressão de {odds}%',
    'somente expandindo o grupo para {target} escolas conseguiremos manter patrocinadores, quadra mobilizada e competição limpa',
    'a pauta de expansão para {target} agremiações é a resposta coletiva das escolas que exigem chance real de permanência',
  ],
  regulation_expansion: [
    'ampliar o {div} para {target} escolas mexe diretamente na divisão de subvenções e no tempo útil de cada desfile',
    'receber {target} agremiações no {div} fortalece o alcance popular da liga, mas exige disciplina no rateio da receita',
    'subir o teto para {target} escolas amplia o leque de comunidades na avenida e reduz o risco de esvaziamento da divisão',
    'alterar o tamanho do grupo para {target} escolas demanda garantias claras sobre cota de TV, barracões e calendário de ensaios',
    'um {div} com {target} participantes entrega mais competitividade e protege projetos culturais de médio prazo',
    'mudar para {target} escolas exige responsabilidade orçamentária para que nenhuma agremiação perca poder de investimento',
    'o formato com {target} escolas traz dinamismo à tabela, desde que o caixa da liga cubra integralmente a estrutura extra',
    'a proposta de {proposer} para {target} agremiações precisa ser medida tanto pelo espetáculo quanto pela conta no fim do mês',
    'abrir espaço para {target} escolas revitaliza a disputa do {div} e evita que grandes pavilhões fiquem fora do foco principal',
    'inchar o grupo para {target} escolas sem ampliar receitas pode apertar o orçamento de quem já trabalha no limite do barracão',
    'estabilizar o {div} em {target} escolas permite planejar contratos plurianuais com segmentos e fornecedores',
    'o novo desenho de {target} vagas altera toda a estratégia de acesso e permanência nos próximos carnavais',
    'defendemos que o número de {target} escolas seja acompanhado de critérios objetivos de infraestrutura e pontualidade',
    'a reconfiguração para {target} agremiações pode equilibrar a força política entre veteranas e escolas em ascensão',
    'um quadro de {target} escolas na pista amplia a vitrine para novos compositores, carnavalescos e ritmistas',
    'a revisão do teto para {target} escolas só faz sentido quando preserva a qualidade visual e o ritmo das noites de desfile',
  ],
  regulation_relegation_up: [
    'elevar o rebaixamento para {rel} vaga(s) aumenta o nível de tensão na pista e pressiona quem busca reconstruir o barracão',
    'ampliar a zona de descenso para {rel} escola(s) pune severamente qualquer tropeço técnico em uma única cabine',
    'com {rel} rebaixada(s), o campeonato fica mais duro na parte de baixo e pode afastar patrocinadores cautelosos',
    'a proposta de {proposer} para {rel} descenso(s) acelera a renovação do grupo, mas eleva demais o risco institucional',
    'aumentar para {rel} queda(s) por Carnaval exige elencos mais caros e pode ampliar o endividamento das menores',
    'subir o corte do descenso para {rel} vaga(s) transforma meio campeonato em luta dramática contra o rebaixamento',
    'mais {rel} vaga(s) de descenso traz emoção até a última nota, porém reduz a margem de recuperação de escolas tradicionais',
    'endurecer o rebaixamento para {rel} escola(s) pode desequilibrar o investimento entre quem tem patrono e quem vive da quadra',
    'a ampliação do descenso para {rel} agremiação(ões) exige contrapartida de cota maior para quem permanece no grupo',
    'com {rel} queda(s) em jogo, a pressão sobre jurados e recursos pós-apuração tende a crescer exponencialmente',
    'abrir {rel} vaga(s) de queda premia quem tem regularidade, mas ameaça projetos comunitários em fase de transição',
    'o endurecimento para {rel} rebaixada(s) precisa ser debatido com foco na sobrevivência financeira do {div}',
  ],
  regulation_relegation_down: [
    'reduzir o rebaixamento para {rel} vaga(s) oferece segurança de longo prazo para investir em barracão e escola de samba-mirim',
    'conter o descenso em {rel} escola(s) evita demissões em massa e permite continuidade aos projetos culturais',
    'limitar a queda a {rel} vaga(s) fortalece o planejamento plurianual das diretorias e estabiliza contratos com patrocinadores',
    'com apenas {rel} descenso(s), as agremiações podem ousar mais nos enredos sem viver sob pânico permanente de queda',
    'a proposta de {proposer} fixando {rel} rebaixada(s) protege a estabilidade do {div} sem eliminar o mérito esportivo',
    'diminuir o corte de queda para {rel} escola(s) reduz crises financeiras abruptas após uma única noite infeliz na pista',
    'manter o descenso em {rel} vaga(s) equilibra competitividade e sustentabilidade para escolas de médio porte',
    'um rebaixamento mais enxuto de {rel} escola(s) preserva a identidade competitiva do grupo ao longo das temporadas',
    'restringir a queda a {rel} vaga(s) pode ser lido como protecionismo se não vier junto com metas claras de qualidade',
    'a redução para {rel} descenso(s) alivia a pressão imediata na parte de baixo e dá fôlego às escolas recém-promovidas',
    'definir {rel} rebaixada(s) cria previsibilidade para quem negocia verbas públicas e direitos de transmissão',
    'baixar o descenso para {rel} vaga(s) valoriza a constância do trabalho de quadra acima de um incidente isolado de alegoria',
  ],
  regulation_promotion_up: [
    'ampliar o acesso para {prom} vaga(s) renova o sangue da divisão superior e recompensa campanhas brilhantes no grupo de baixo',
    'abrir {prom} vaga(s) de subida estimula investimentos pesados em quadras que sonham chegar ao topo',
    'com {prom} promovida(s), o campeonato de acesso ganha disputa feroz até o último envelope da apuração',
    'subir o acesso para {prom} escola(s) democratiza o protagonismo e movimenta positivamente o mercado de segmentos',
    'a abertura de {prom} vaga(s) proposta por {proposer} valoriza a meritocracia e dá esperança real às escolas emergentes',
    'mais {prom} vaga(s) de acesso amplia o interesse da imprensa e da torcida pelas divisões intermediárias',
    'aumentar para {prom} acesso(s) exige atenção para não diluir o nível técnico nem apertar a cota de quem já está em cima',
    'liberar {prom} subida(s) incentiva diretorias organizadas a estruturarem barracões de primeiro nível',
    'o ganho de {prom} vaga(s) de promoção cria uma ponte saudável entre o acesso e a elite do Carnaval',
    'com {prom} acesso(s) em disputa, diminui o desânimo no meio da tabela e cresce o engajamento das comunidades',
    'expandir o acesso para {prom} escola(s) fortalece toda a pirâmide do samba quando acompanhado de suporte financeiro',
    'a elevação para {prom} vaga(s) de subida recompensa escolas que vêm batendo na trave há vários carnavais',
  ],
  regulation_promotion_down: [
    'restringir o acesso a {prom} vaga(s) torna o funil excessivamente estreito e desestimula quem investe pesado para subir',
    'fechar o acesso em {prom} escola(s) concentra poder na divisão acima e dificulta a ascensão de novas potências',
    'limitar a promoção a {prom} vaga(s) valoriza o título do grupo, mas frustra vice-campeãs que fizeram desfiles impecáveis',
    'com apenas {prom} subida(s), um único décimo contestado pode atrasar em anos o projeto esportivo de uma comunidade',
    'a redução proposta por {proposer} para {prom} acesso(s) protege a estabilidade da divisão superior, mas esfria o acesso',
    'enxugar para {prom} vaga(s) de promoção aumenta a exigência técnica para ingressar no degrau de cima',
    'menos vagas de acesso ({prom}) tendem a reduzir o apetite de patrocinadores nas divisões de base e intermediárias',
    'manter somente {prom} acesso(s) preserva a exclusividade do grupo principal, porém gera forte insatisfação nas coirmãs',
    'reduzir a promoção para {prom} escola(s) comprime a mobilidade histórica do Carnaval',
    'fixar {prom} vaga(s) de acesso só se sustenta se houver compensação financeira real para o grupo que fica represado',
    'cortar o acesso para {prom} agremiação(ões) pode alimentar tensões políticas e projetos de ligas independentes',
    'estreitar a subida para {prom} vaga(s) exige critérios de julgamento irrepreensíveis para não gerar revolta na quadra',
  ],
  regulation_judges: [
    'ajustar o corpo de jurados para {judges} cabines por quesito impacta diretamente a folha operacional e a margem estatística das notas',
    'trabalhar com {judges} jurados altera o peso de cada avaliação individual e muda a estratégia de pista das escolas',
    'o modelo de {judges} julgadores proposto por {proposer} precisa equilibrar rigor técnico e custo suportável na caixinha',
    'passar para {judges} jurados por quesito reduz distorções isoladas, desde que a liga garanta capacitação rigorosa',
    'com {judges} cabines em operação, cada detalhe de acabamento e evolução passa por escrutínio ainda mais atento',
    'alterar para {judges} jurados mexe no orçamento de logística da apuração e pede transparência nos critérios de seleção',
    'um painel com {judges} julgadores redefine o quanto uma única nota abaixo da média pode custar na classificação final',
    'a adoção de {judges} jurados exige calendário antecipado de palestras técnicas com todos os segmentos das escolas',
    'modificar a bancada para {judges} jurados sem revisar o manual de julgamento não resolve a raiz das polêmicas',
    'estruturar a avaliação em {judges} cabines traz mais estabilidade matemática ao resultado quando há isenção total',
    'o formato de {judges} jurados pesa diferente para escolas de grande porte e agremiações em ascensão no {div}',
    'a mudança para {judges} julgadores precisa vir acompanhada de justificativas públicas detalhadas em todos os envelopes',
  ],
  regulation_discard: [
    'mexer no descarte de notas altera completamente a proteção contra erros isolados de cabine durante a apuração',
    'retirar ou alterar o descarte faz com que uma única nota dissonante derrube o trabalho de doze meses de barracão',
    'manter o descarte bem calibrado impede que extremos subjetivos decidam título ou rebaixamento de forma injusta',
    'a regra de descarte proposta por {proposer} mexe no coração matemático da apuração e exige consenso qualificado',
    'sem o amortecedor adequado no descarte, a margem de erro na pista desaparece para escolas que lutam ponto a ponto',
    'revisar o descarte eleva a responsabilidade de cada jurado e aumenta a tensão na leitura dos mapas de notas',
    'o critério de descarte precisa proteger o espetáculo de desvios isolados sem mascarar falhas reais de desfile',
    'alterar o descarte muda o perfil de risco na avenida, afetando desde a escolha do samba até o acabamento das alegorias',
    'precisamos de previsibilidade no descarte para que diretores e carnavalescos saibam exatamente como serão cobrados',
    'qualquer mudança no descarte deve ser testada com transparência para não alimentar recursos intermináveis após a quarta-feira',
    'preservar um descarte equilibrado é garantia de justiça esportiva tanto na briga pelo caneco quanto contra a queda',
    'o debate sobre descarte reflete a busca permanente por uma apuração mais técnica e menos vulnerável a ruídos',
  ],
  regulation_schedule: [
    'organizar o {div} em {nights} noite(s) de desfile impacta a grade de televisão, o cansaço do público e o horário de entrada na pista',
    'distribuir as apresentações em {nights} noite(s) redefine o equilíbrio entre abrir no calor inicial e encerrar ao amanhecer',
    'o calendário de {nights} noite(s) proposto por {proposer} mexe diretamente com a logística de transporte de alegorias e armação',
    'com {nights} noite(s) de apresentação, as escolas ganham ou perdem visibilidade conforme a ordem de entrada no sambódromo',
    'ajustar o desfile para {nights} noite(s) altera a arrecadação de bilheteria e o retorno aos patrocinadores oficiais',
    'a divisão em {nights} noite(s) precisa respeitar o tempo de concentração e dispersão para evitar estouros de cronômetro',
    'mudar para {nights} noite(s) exige coordenação estreita com os órgãos públicos e a emissora detentora dos direitos',
    'o formato de {nights} noite(s) influencia a energia das arquibancadas e a resposta popular ao samba-enredo na pista',
    'concentrar ou espalhar o grupo em {nights} noite(s) deve priorizar a segurança dos componentes e a fluidez do cortejo',
    'as {nights} noite(s) previstas no texto trazem impactos distintos para escolas que desfilam nos horários extremos',
    'revisar a duração para {nights} noite(s) só é positivo quando amplia a audiência e fortalece o caixa coletivo da liga',
    'a grade em {nights} noite(s) precisa assegurar condições idênticas de iluminação, som e pista para todas as agremiações',
  ],
  regulation_draw: [
    'mudar o critério de sorteio e aberturas altera a isonomia competitiva entre recém-promovidas e escolas tradicionais',
    'o desenho do sorteio proposto por {proposer} define quem encara a pista fria de abertura e quem desfila no horário nobre',
    'rever as travas de ordem de desfile e desempate exige cuidado para não criar privilégios permanentes a um único bloco',
    'a ordem de leitura dos quesitos e o critério de desempate pesam diretamente na emoção e no veredito final da apuração',
    'regras claras de sorteio e troca de posições evitam desgastes de bastidores antes mesmo de a temporada começar',
    'o modelo de abertura e desempate precisa valorizar o mérito da pista sem penalizar injustamente quem acabou de subir',
    'alterar o sorteio sem consenso das coirmãs abre margem para desconfiança sobre favorecimento de horários nobres',
    'a transparência no sorteio e no critério de desempate é um dos pilares que sustentam a paz política da liga',
    'um sorteio equilibrado garante que todas as escolas tenham condições parecidas de brilhar diante do público e das câmeras',
    'revisar os quesitos de desempate muda onde cada diretoria concentra seus maiores investimentos de barracão',
    'garantir regras estáveis para o sorteio fortalece a credibilidade do evento frente à imprensa e aos patrocinadores',
    'qualquer ajuste na ordem de desfile deve respeitar o princípio de igualdade entre todas as bandeiras do {div}',
  ],
  regulation_general: [
    'a proposta apresentada por {proposer} traz pontos relevantes que precisam dialogar com a realidade de todas as escolas do {div}',
    'qualquer reforma no regulamento do {div} deve priorizar previsibilidade financeira, transparência e justiça esportiva',
    'o texto em pauta exige olhar técnico para garantir que pequenas, médias e grandes agremiações tenham regras equilibradas',
    'reformas pontuais no livro de regras são bem-vindas quando fortalecem o espetáculo sem sufocar o caixa das quadras',
    'o momento da liga pede maturidade institucional para aprovar apenas mudanças que elevem o nível da avenida',
    'precisamos assegurar que o novo regulamento não crie custos ocultos nem desequilíbrios competitivos no {div}',
    'a proposta de {proposer} merece debate sério porque molda o comportamento do mercado e da apuração no próximo ciclo',
    'regras duradouras dão confiança aos patrocinadores e permitem que as comunidades trabalhem com horizonte claro',
    'toda atualização de regulamento precisa ouvir quem está na ponta do barracão e na harmonia de pista',
    'defendemos que o regulamento seja instrumento de crescimento coletivo e nunca ferramenta de conveniência momentânea',
    'o equilíbrio entre tradição e modernização é o critério central que orienta nossa bancada nesta plenária',
    'mudanças bem desenhadas fortalecem a marca da liga e ampliam o prestígio do {div} perante o público',
  ],
  virada_for: [
    'o peso histórico e o impacto popular das escolas ameaçadas justificam a medida excepcional para preservar a grandeza do {div}',
    'perder forças tradicionais em um ano atípico de intercorrências reduziria o apelo de audiência e bilheteria de toda a liga',
    'diante dos incidentes técnicos registrados na pista, a manutenção integral do elenco protege o espetáculo e os contratos comerciais',
    'a união das coirmãs em momentos extraordinários já salvou grandes capítulos do Carnaval e evita um prejuízo coletivo',
    'a anulação excepcional do descenso preserva empregos nos barracões e garante o retorno pleno da competitividade no próximo ano',
    'entendemos que a solução política da plenária corrige distorções pontuais sem comprometer a readequação futura do grupo',
    'o prejuízo institucional de rebaixar pavilhões de enorme arrasto popular superaria qualquer ganho burocrático imediato',
    'votar pela manutenção das escolas demonstra solidariedade de liga e visão estratégica de médio prazo sobre as receitas',
    'frente às contestações de pista e ao apelo das comunidades, a medida excepcional é a saída mais prudente nesta noite',
    'preservar as agremiações ameaçadas mantém o nível de espetáculo que o público e os patrocinadores esperam do {div}',
    'a plenária é soberana para corrigir situações limites quando o interesse maior do Carnaval está em jogo',
    'respaldamos a solução de consenso para virar a página das polêmicas e preparar um próximo desfile ainda mais forte',
  ],
  virada_against: [
    'o resultado conquistado no chão da avenida precisa ser respeitado integralmente sob pena de destruir a credibilidade da apuração',
    'abrir precedente de virada de mesa desmoraliza o trabalho dos jurados e desrespeita quem lutou limpo para permanecer no grupo',
    'as regras foram assinadas por todos os presidentes antes do Carnaval e não podem mudar depois que os envelopes são abertos',
    'inflar o grupo artificialmente gera efeito cascata no orçamento, na caixinha e no rebaixamento compensatório do ano seguinte',
    'quem acompanha o Carnaval nas arquibancadas exige seriedade: o descenso faz parte do jogo e fortalece quem sabe se reerguer',
    'não podemos sacrificar a transparência da liga e atrair atenção do Ministério Público por conveniência política de momento',
    'a verdade da pista é inegociável; mudar o desfecho no tapetão afasta patrocinadores sérios e enfraquece a marca do {div}',
    'se todas as escolas cumprem obrigações e prazos durante o ano, todas devem aceitar com grandeza o veredito das notas',
    'ceder a pressões de bastidores após a apuração cria uma crise permanente de confiança entre as divisões de acesso e a elite',
    'nosso compromisso é com o mérito esportivo e com a estabilidade financeira do regulamento, sem exceções casuísticas',
    'uma virada de mesa hoje cobra um preço altíssimo amanhã, quando a tabela precisar voltar ao tamanho oficial',
    'rejeitamos o tapetão porque a grandeza de uma escola de samba se mede também pela dignidade diante de um resultado adverso',
  ],
  appeal_for: [
    'os elementos apresentados no recurso demonstram falha objetiva que feriu a isonomia do julgamento na avenida',
    'a documentação e as imagens de pista sustentam o pedido de reparação e justificam o acolhimento pela plenária',
    'corrigir um equívoco técnico comprovado não enfraquece a liga — ao contrário, reforça o compromisso com a justiça',
    'diante da desproporcionalidade da punição aplicada, a revisão solicitada restabelece o equilíbrio esportivo do resultado',
    'os argumentos técnicos são consistentes e mostram que houve prejuízo real alheio à responsabilidade da agremiação',
    'acolher o pleito dentro dos limites do regulamento demonstra maturidade institucional e respeito às provas apresentadas',
    'a análise cuidadosa dos mapas de notas confirma a pertinência do recurso levado à apreciação desta mesa',
    'em respeito à coerência dos precedentes da liga, reconhecemos mérito suficiente para deferir o requerimento',
    'não podemos fechar os olhos para uma falha operacional documentada que alterou diretamente a classificação',
    'a reparação pleiteada é justa, proporcional e preserva a lisura da competição neste Carnaval',
    'nosso parecer técnico acompanha o recurso por entender que o erro apontado comprometeu a avaliação correta do desfile',
    'aprovamos o pedido para que o mérito artístico da pista prevaleça sobre uma distorção administrativa',
  ],
  appeal_against: [
    'as provas apresentadas não caracterizam erro material capaz de alterar o veredito soberano das cabines de julgamento',
    'reabrir notas após o encerramento oficial da apuração gera insegurança jurídica e abre uma fila interminável de contestações',
    'o regulamento é explícito quanto às penalidades e prazos de pista, não cabendo revisão casuística em plenária',
    'em respeito à autonomia dos julgadores e ao calendário do próximo Carnaval, devemos manter o resultado homologado',
    'acolher este recurso sem respaldo conclusivo criaria um precedente perigoso para todos os desfiles futuros do {div}',
    'a apuração seguiu integralmente o rito previsto no manual, motivo pelo qual rejeitamos qualquer alteração posterior',
    'disputas esportivas devem ser resolvidas na avenida e não transferidas para batalhas regimentais nos bastidores',
    'não identificamos vício formal que justifique anular a decisão técnica já proclamada perante o público',
    'manter o mapa original das notas protege a estabilidade da liga e evita desgastes desnecessários entre coirmãs',
    'por coerência com a regra que todos assinamos antes do desfile, entendemos que o pedido não merece prosperar',
    'a revisão pleiteada fragiliza a autoridade da comissão julgadora e compromete a celeridade do encerramento da temporada',
    'nosso posicionamento é pela manutenção integral do resultado oficial proclamado na quarta-feira de cinzas',
  ],
};

const NUANCES: string[] = [
  'sempre preservando o diálogo franco entre todas as bandeiras da cidade',
  'mantendo absoluta responsabilidade com o caixa da liga e a prestação de contas',
  'pensando no fortalecimento dos barracões e na valorização dos profissionais do samba',
  'respeitando tanto a tradição das fundadoras quanto a ambição legítima de quem sobe',
  'evitando que decisões apressadas gerem crises jurídicas ou financeiras no ano seguinte',
  'buscando um regulamento claro que dê tranquilidade aos patrocinadores e à imprensa',
  'garantindo que cada comunidade tenha voz ativa nas grandes definições do calendário',
  'protegendo a credibilidade do espetáculo diante do público que acompanha o Carnaval',
  'alinhando o discurso da plenária com a realidade vivida nas quadras durante o ano',
  'defendendo critérios iguais para todos, sem privilégios ocultos nos bastidores',
  'observando o equilíbrio competitivo para que a avenida continue imprevisível e emocionante',
  'priorizando soluções maduras que mantenham a unidade institucional do grupo',
  'assegurando previsibilidade para os contratos de TV, subvenções e premiações',
  'honrando o esforço diário de ritmistas, baianas, casais e trabalhadores de alegoria',
  'construindo consenso duradouro para evitar rupturas e desgastes desnecessários',
  'zelando pela transparência em cada ata registrada no Conselho Arbitral',
];

const CLOSINGS_FOR: string[] = [
  'Por isso, a {school} registra voto favorável e apoia a aprovação da matéria.',
  'Diante disso, o pavilhão da {school} vota SIM e pede o acompanhamento das coirmãs.',
  'Assim, a {school} declara apoio integral e encaminha voto a favor nesta plenária.',
  'Com convicção, a {school} se posiciona favoravelmente à proposta em votação.',
  'Dessa forma, a {school} confirma voto favorável em defesa do grupo.',
  'Por coerência com nossa trajetória, a {school} vota pela aprovação imediata.',
  'Fica registrado em ata o voto favorável da {school} a esta deliberação.',
  'Nesse sentido, a {school} sustenta a medida e declara voto positivo.',
  'Pelo bem do espetáculo, a {school} soma seu voto à aprovação desta pauta.',
  'A {school} firma posição clara: somos favoráveis e votamos pela homologação.',
  'Portanto, a diretoria da {school} apoia a proposta e vota a favor.',
  'Com responsabilidade institucional, a {school} endossa o texto e vota SIM.',
];

const CLOSINGS_AGAINST: string[] = [
  'Por isso, a {school} vota CONTRA e pede cautela às demais presidentes.',
  'Diante disso, o pavilhão da {school} registra voto contrário em ata.',
  'Assim, a {school} se posiciona contra a medida e defende a manutenção do equilíbrio.',
  'Com firmeza, a {school} rejeita a proposta apresentada nesta plenária.',
  'Dessa forma, a {school} declara voto contrário e pede revisão ampla do tema.',
  'Por coerência institucional, a {school} não acompanha o texto e vota NÃO.',
  'Fica consignado em ata o voto contrário da {school} a esta matéria.',
  'Nesse sentido, a {school} diverge da proposta e vota pela rejeição.',
  'Em respeito às regras do grupo, a {school} se opõe ao pedido nesta votação.',
  'A {school} firma posição transparente: somos contrários e votamos NÃO.',
  'Portanto, a diretoria da {school} rejeita a pauta nos termos atuais.',
  'Com responsabilidade sobre o futuro do grupo, a {school} vota CONTRA.',
];

const CLOSINGS_NEUTRAL: string[] = [
  'A {school} solicita que sua manifestação conste integralmente na ata desta plenária.',
  'A {school} mantém canal aberto com as coirmãs antes da decisão definitiva em urna.',
  'A diretoria da {school} aguarda garantias objetivas para consolidar sua posição final.',
  'A {school} registra seu alerta institucional e pede diálogo amplo no Conselho.',
  'Fica o posicionamento oficial da {school} para reflexão de toda a mesa diretora.',
  'A {school} cobra transparência nos números antes de qualquer homologação final.',
  'Nosso pavilhão pede serenidade e equilíbrio na condução dos votos de hoje.',
  'A {school} reafirma seu compromisso com o debate franco e a unidade do grupo.',
  'A bancada da {school} acompanhará os desdobramentos técnicos até a leitura final da ata.',
  'Deixamos registrado o alerta da {school} em favor da segurança jurídica da liga.',
  'A {school} defende que todas as agremiações sejam ouvidas com o mesmo peso na mesa.',
  'Encerramos nossa fala reiterando que a {school} prioriza a estabilidade do Carnaval.',
];

function fnvHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function interpolate(template: string, ctx: PlenarySpeechContext): string {
  return template
    .replaceAll('{school}', ctx.school.shortName)
    .replaceAll('{div}', ctx.division.shortName)
    .replaceAll('{proposer}', ctx.proposerName ?? 'a diretoria proponente')
    .replaceAll('{target}', String(ctx.targetSchoolCount ?? ctx.division.regulation.targetSchoolCount))
    .replaceAll('{rel}', String(ctx.relegationCount ?? ctx.division.regulation.relegationCount))
    .replaceAll('{prom}', String(ctx.promotionCount ?? ctx.division.regulation.promotionCount))
    .replaceAll('{judges}', String(ctx.judgeCount ?? ctx.division.regulation.judgeCount))
    .replaceAll('{nights}', String(ctx.paradeNights ?? ctx.division.regulation.paradeNights))
    .replaceAll('{shields}', String(ctx.shieldProtectedCount ?? 1))
    .replaceAll('{odds}', String(ctx.compressedOddsPct ?? 25));
}

/**
 * Calcula o espaço combinatório total disponível no motor de declarações de plenária
 * (ultrapassa facilmente 10.000 frases únicas — > 1,5 milhão de combinações).
 */
export function getPlenarySpeechCombinatorialCapacity(): number {
  const totalArgs = Object.values(ARGUMENTS_BY_SCENARIO).reduce((acc, arr) => acc + arr.length, 0);
  const totalClosings = CLOSINGS_FOR.length + CLOSINGS_AGAINST.length + CLOSINGS_NEUTRAL.length;
  return OPENERS.length * FRAMES.length * totalArgs * NUANCES.length * (totalClosings / 3);
}

export interface PlenarySpeechSessionTracker {
  usedFullHashes: Set<string>;
  usedOpeners: Set<number>;
  usedArguments: Set<number>;
  usedFrames: Set<number>;
  usedClosings: Set<number>;
  historyHashes: Set<string>;
}

export function createPlenarySpeechSession(
  recentHistoryHashes?: string[]
): PlenarySpeechSessionTracker {
  return {
    usedFullHashes: new Set<string>(),
    usedOpeners: new Set<number>(),
    usedArguments: new Set<number>(),
    usedFrames: new Set<number>(),
    usedClosings: new Set<number>(),
    historyHashes: new Set<string>(recentHistoryHashes ?? []),
  };
}

/**
 * Gera uma declaração de plenária natural, contextualizada e estritamente única
 * (sem repetir frases, aberturas ou argumentos centrais entre escolas da mesma plenária).
 */
export function generateUniquePlenarySpeech(
  ctx: PlenarySpeechContext,
  session?: PlenarySpeechSessionTracker
): { text: string; hash: string } {
  const argsPool = ARGUMENTS_BY_SCENARIO[ctx.scenario] ?? ARGUMENTS_BY_SCENARIO.regulation_general;
  const closingsPool =
    ctx.vote === 'for'
      ? CLOSINGS_FOR
      : ctx.vote === 'against'
        ? CLOSINGS_AGAINST
        : CLOSINGS_NEUTRAL;

  const baseSeed = `${ctx.year}|${ctx.division.id}|${ctx.school.id}|${ctx.scenario}|${ctx.vote ?? 'n'}|${ctx.salt ?? ''}`;

  for (let attempt = 0; attempt < 128; attempt++) {
    const h1 = fnvHash(`${baseSeed}|a${attempt}`);
    const h2 = fnvHash(`${baseSeed}|b${attempt * 17 + 3}`);
    const h3 = fnvHash(`${baseSeed}|c${attempt * 31 + 7}`);

    const openerIdx = h1 % OPENERS.length;
    const frameIdx = (h1 >>> 8) % FRAMES.length;
    const argIdx = h2 % argsPool.length;
    const nuanceIdx = (h2 >>> 8) % NUANCES.length;
    const closingIdx = h3 % closingsPool.length;

    // Dentro da mesma plenária evita repetir abertura e argumento principal enquanto houver opções livres
    if (session && attempt < 64) {
      if (session.usedOpeners.size < OPENERS.length && session.usedOpeners.has(openerIdx)) {
        continue;
      }
      if (session.usedArguments.size < argsPool.length && session.usedArguments.has(argIdx)) {
        continue;
      }
      if (
        attempt < 24 &&
        session.usedClosings.size < closingsPool.length &&
        session.usedClosings.has(closingIdx)
      ) {
        continue;
      }
    }

    const part1 = interpolate(OPENERS[openerIdx], ctx);
    const part2 = interpolate(FRAMES[frameIdx], ctx);
    const part3 = interpolate(argsPool[argIdx], ctx);
    const part4 = interpolate(NUANCES[nuanceIdx], ctx);
    const part5 = interpolate(closingsPool[closingIdx], ctx);

    const text = `"${part1} ${part2} ${part3}, ${part4}. ${part5}"`;
    const hash = `${fnvHash(text).toString(36)}_${openerIdx}_${argIdx}_${nuanceIdx}_${closingIdx}`;

    if (session) {
      if (session.usedFullHashes.has(hash)) continue;
      if (attempt < 96 && session.historyHashes.has(hash)) continue;

      session.usedFullHashes.add(hash);
      session.usedOpeners.add(openerIdx);
      session.usedArguments.add(argIdx);
      session.usedFrames.add(frameIdx);
      session.usedClosings.add(closingIdx);
      session.historyHashes.add(hash);
    }

    return { text, hash };
  }

  // Fallback determinístico garantido único com carimbo contextual
  const fallback = `"${interpolate(OPENERS[fnvHash(baseSeed) % OPENERS.length], ctx)} ${interpolate(argsPool[0], ctx)}. ${interpolate(closingsPool[0], ctx)}"`;
  const fallbackHash = fnvHash(`${fallback}|${baseSeed}`).toString(36);
  session?.usedFullHashes.add(fallbackHash);
  return { text: fallback, hash: fallbackHash };
}

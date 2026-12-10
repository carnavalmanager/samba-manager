/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EnredoCategory, EnredoOption, SambaCandidate, School } from '../types/carnaval';

export const ENREDO_CATALOG: EnredoOption[] = [
  {
    id: 'enr_afro_1',
    title: 'Okê Arô: O Reino Dourado das Matas de Oxóssi',
    synopsis: 'Uma celebração monumental da ancestralidade iorubá, da caça sagrada e da preservação das florestas brasileiras sob a bênção do orixá das matas.',
    category: 'afro',
    potencialEnredo: 94,
    potencialVisual: 92,
    potencialComunidade: 96,
    sponsorshipBonus: 0,
    prestigeDelta: 2,
  },
  {
    id: 'enr_afro_2',
    title: 'Quilombo dos Palmares: A Coroa Negra de Dandara e Zumbi',
    synopsis: 'A epopeia da liberdade na Serra da Barriga, exaltando a organização política, militar e cultural do maior quilombo das Américas.',
    category: 'afro',
    potencialEnredo: 95,
    potencialVisual: 89,
    potencialComunidade: 97,
    sponsorshipBonus: 0,
    prestigeDelta: 3,
  },
  {
    id: 'enr_afro_3',
    title: 'Tia Ciata e a Pequena África: O Ventre do Samba Urbano',
    synopsis: 'Dos quintais da Praça Onze às rodas de partido-alto, a história das matriarcas baianas que fundaram a alma musical do Brasil.',
    category: 'afro',
    potencialEnredo: 92,
    potencialVisual: 88,
    potencialComunidade: 95,
    sponsorshipBonus: 250000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_afro_4',
    title: 'Xangô, o Senhor da Pedreira e da Balança de Fogo',
    synopsis: 'Justiça, trovão e realeza em um desfile arrebatador que percorre Oyó e os terreiros históricos do Brasil.',
    category: 'afro',
    potencialEnredo: 91,
    potencialVisual: 94,
    potencialComunidade: 94,
    sponsorshipBonus: 0,
    prestigeDelta: 2,
  },
  {
    id: 'enr_hist_1',
    title: 'As Caravelas do Vento: Os Mistérios da Rota das Especiarias',
    synopsis: 'Luxo, cartografia fantástica e o encontro de civilizações entre o Atlântico, o Índico e os portos coloniais.',
    category: 'historico',
    potencialEnredo: 89,
    potencialVisual: 96,
    potencialComunidade: 85,
    sponsorshipBonus: 300000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_hist_2',
    title: 'Revolta da Chibata: João Cândido, o Almirante Negro',
    synopsis: 'O levante dos marinheiros de 1910 na Baía de Guanabara contra os castigos corporais e a luta pela dignidade na República.',
    category: 'historico',
    potencialEnredo: 96,
    potencialVisual: 90,
    potencialComunidade: 93,
    sponsorshipBonus: 0,
    prestigeDelta: 3,
  },
  {
    id: 'enr_hist_3',
    title: 'Ouro Preto e o Barroco de Aleijadinho: Pedra-Sabão e Fé',
    synopsis: 'Um cortejo dourado pelas ladeiras de Minas Gerais, revelando a genialidade do maior escultor do barroco brasileiro.',
    category: 'historico',
    potencialEnredo: 90,
    potencialVisual: 95,
    potencialComunidade: 86,
    sponsorshipBonus: 400000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_hist_4',
    title: 'Cangaço: O Sol Escaldante no Chapéu de Couro',
    synopsis: 'Entre o mito e a história, o sertão nordestino em xilogravura, literatura de cordel, renda renascença e zabumba.',
    category: 'historico',
    potencialEnredo: 93,
    potencialVisual: 93,
    potencialComunidade: 92,
    sponsorshipBonus: 200000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_hom_1',
    title: 'Salve Cartola: As Rosas Não Falam, Elas Cantam',
    synopsis: 'A poesia delicada, o lirismo e a genialidade do mestre do samba, traduzidos em cores, violões e emoção pura.',
    category: 'homenagem',
    potencialEnredo: 91,
    potencialVisual: 88,
    potencialComunidade: 96,
    sponsorshipBonus: 350000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_hom_2',
    title: 'Adoniran Barbosa: Trem das Onze e Crônicas de São Paulo',
    synopsis: 'O samba paulistano, as malocas, os bairros operários e o humor melancólico do eterno cronista da garoa.',
    category: 'homenagem',
    potencialEnredo: 92,
    potencialVisual: 87,
    potencialComunidade: 95,
    sponsorshipBonus: 350000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_hom_3',
    title: 'Carolina Maria de Jesus: Quarto de Despejo em Páginas de Ouro',
    synopsis: 'A literatura potente da escritora que transformou cadernos encontrados na rua em um dos maiores livros do século XX.',
    category: 'homenagem',
    potencialEnredo: 95,
    potencialVisual: 89,
    potencialComunidade: 93,
    sponsorshipBonus: 150000,
    prestigeDelta: 3,
  },
  {
    id: 'enr_hom_4',
    title: 'Elza Soares: A Voz do Milênio no Planeta Fome',
    synopsis: 'Da favela aos maiores palcos do mundo, a trajetória indomável da mulher do fim do mundo.',
    category: 'homenagem',
    potencialEnredo: 93,
    potencialVisual: 92,
    potencialComunidade: 94,
    sponsorshipBonus: 200000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_crit_1',
    title: 'Ratos e Urubus do Novo Século: A Farsa do Progresso',
    synopsis: 'Uma sátira ácida e visceral sobre desigualdade, lixo urbano e a resistência alegre do povo que constrói o país.',
    category: 'critico',
    potencialEnredo: 96,
    potencialVisual: 91,
    potencialComunidade: 94,
    sponsorshipBonus: 0,
    prestigeDelta: 3,
  },
  {
    id: 'enr_crit_2',
    title: 'O Grito da Amazônia: Quando a Floresta Vira Cinza',
    synopsis: 'Um alerta poético e dramático unindo cosmovisão indígena, rios voadores e a urgência climática planetária.',
    category: 'critico',
    potencialEnredo: 94,
    potencialVisual: 95,
    potencialComunidade: 90,
    sponsorshipBonus: 250000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_crit_3',
    title: 'Brasil de Dois Brasis: O Espelho Quebrado da Avenida',
    synopsis: 'Do luxo dos salões aos trens lotados da madrugada, uma crônica irônica sobre quem faz a festa e quem assiste de camarote.',
    category: 'critico',
    potencialEnredo: 93,
    potencialVisual: 88,
    potencialComunidade: 95,
    sponsorshipBonus: 0,
    prestigeDelta: 2,
  },
  {
    id: 'enr_folc_1',
    title: 'Parintins na Avenida: O Boi-Bumbá e as Lendas do Norte',
    synopsis: 'Cunhã-poranga, pajelança, toadas e a magia cromática dos festivais amazônicos no coração do sambódromo.',
    category: 'folclorico',
    potencialEnredo: 90,
    potencialVisual: 96,
    potencialComunidade: 92,
    sponsorshipBonus: 450000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_folc_2',
    title: 'Noite de São João: Fogueira, Quadrilha e Baião de Dois',
    synopsis: 'Bandeirinhas, balões luminosos e o forró pé-de-serra tomando conta da avenida com alegria contagiante.',
    category: 'folclorico',
    potencialEnredo: 88,
    potencialVisual: 91,
    potencialComunidade: 93,
    sponsorshipBonus: 300000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_folc_3',
    title: 'Circo Mambembe: O Maior Espetáculo da Lona Rasgada',
    synopsis: 'Palhaços, trapezistas, ilusionistas e a nostalgia lúdica dos antigos circos que encantavam o interior do Brasil.',
    category: 'folclorico',
    potencialEnredo: 89,
    potencialVisual: 94,
    potencialComunidade: 89,
    sponsorshipBonus: 200000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_pat_1',
    title: 'Ouro Negro dos Cafezais: Do Grão ao Aroma que Conquistou o Mundo',
    synopsis: 'Enredo com forte patrocínio cultural e do setor cafeeiro, retratando a rota do café com grandes alegorias luxuosas.',
    category: 'patrocinado',
    potencialEnredo: 82,
    potencialVisual: 91,
    potencialComunidade: 80,
    sponsorshipBonus: 2200000,
    prestigeDelta: -1,
  },
  {
    id: 'enr_pat_2',
    title: 'Cidades do Amanhã: A Energia Limpa que Move o Brasil',
    synopsis: 'Parceria institucional de alto valor financeiro celebrando o sol, os ventos do Nordeste e a inovação tecnológica.',
    category: 'patrocinado',
    potencialEnredo: 78,
    potencialVisual: 89,
    potencialComunidade: 76,
    sponsorshipBonus: 3000000,
    prestigeDelta: -2,
  },
  {
    id: 'enr_pat_3',
    title: 'Caminhos do Cacau: O Fruto dos Deuses de Ilhéus ao Mundo',
    synopsis: 'Patrocínio turístico e gastronômico da Costa do Cacau, mesclando Jorge Amado, lavouras baianas e opulência visual.',
    category: 'patrocinado',
    potencialEnredo: 85,
    potencialVisual: 92,
    potencialComunidade: 84,
    sponsorshipBonus: 1800000,
    prestigeDelta: 0,
  },
  // Catálogo estendido para rotatividade real entre temporadas
  {
    id: 'enr_afro_5',
    title: 'Oya Iansã: A Senhora dos Ventos, dos Raios e da Coragem',
    synopsis: 'Tempestades de cobre, borboletas douradas e o empoderamento feminino reverenciados sob a força do orixá das transformações.',
    category: 'afro',
    potencialEnredo: 93,
    potencialVisual: 95,
    potencialComunidade: 94,
    sponsorshipBonus: 0,
    prestigeDelta: 2,
  },
  {
    id: 'enr_afro_6',
    title: 'Exu, o Mensageiro das Encruzilhadas e do Amanhã',
    synopsis: 'Uma releitura poética e filosófica do guardião dos caminhos, da palavra, do mercado e do movimento que rege a vida.',
    category: 'afro',
    potencialEnredo: 96,
    potencialVisual: 92,
    potencialComunidade: 95,
    sponsorshipBonus: 0,
    prestigeDelta: 3,
  },
  {
    id: 'enr_afro_7',
    title: 'Iemanjá: Dois de Fevereiro no Espelho Azul do Mar',
    synopsis: 'Procissão de barquinhos, flores brancas, alfazema e o canto dos pescadores baianos e cariocas para a Rainha das Águas.',
    category: 'afro',
    potencialEnredo: 91,
    potencialVisual: 96,
    potencialComunidade: 95,
    sponsorshipBonus: 200000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_afro_8',
    title: 'Cais do Valongo: Memória de Pedra, Semente de Samba',
    synopsis: 'A travessia atlântica, a dor transformada em arte e a herança dos povos bantos e iorubás na formação do Brasil.',
    category: 'afro',
    potencialEnredo: 95,
    potencialVisual: 90,
    potencialComunidade: 94,
    sponsorshipBonus: 0,
    prestigeDelta: 3,
  },
  {
    id: 'enr_hist_5',
    title: 'Cabanagem: O Povo do Grão-Pará Toma o Poder',
    synopsis: 'A revolta popular amazônica do século XIX protagonizada por indígenas, negros e ribeirinhos nas margens do Rio Amazonas.',
    category: 'historico',
    potencialEnredo: 95,
    potencialVisual: 91,
    potencialComunidade: 91,
    sponsorshipBonus: 0,
    prestigeDelta: 3,
  },
  {
    id: 'enr_hist_6',
    title: 'A Era de Ouro do Rádio: A Voz que Encantou o Brasil',
    synopsis: 'Auditórios lotados, rainhas do rádio, radionovelas e orquestras da Rádio Nacional e da Record nos anos dourados.',
    category: 'historico',
    potencialEnredo: 90,
    potencialVisual: 93,
    potencialComunidade: 91,
    sponsorshipBonus: 350000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_hist_7',
    title: 'Canudos: A Pedra Bonita e a Fé no Sertão da Bahia',
    synopsis: 'A resistência do arraial de Belo Monte narrada com dramaticidade, barro, estandartes e o lirismo do sertão profundo.',
    category: 'historico',
    potencialEnredo: 94,
    potencialVisual: 90,
    potencialComunidade: 92,
    sponsorshipBonus: 0,
    prestigeDelta: 2,
  },
  {
    id: 'enr_hist_8',
    title: 'Biblioteca de Alexandria: O Sonho de Guardar o Mundo',
    synopsis: 'Papiros, astrolábios, sábios antigos e o esplendor arquitetônico da maior casa do saber da Antiguidade.',
    category: 'historico',
    potencialEnredo: 89,
    potencialVisual: 97,
    potencialComunidade: 85,
    sponsorshipBonus: 250000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_hom_5',
    title: 'Dona Ivone Lara: O Sorriso Negro da Primeira-Dama do Samba',
    synopsis: 'A pioneira que rompeu barreiras na ala de compositores, enfermeira dedicada e dona de melodias imortais.',
    category: 'homenagem',
    potencialEnredo: 94,
    potencialVisual: 89,
    potencialComunidade: 97,
    sponsorshipBonus: 200000,
    prestigeDelta: 3,
  },
  {
    id: 'enr_hom_6',
    title: 'Ariano Suassuna: O Auto do Reino Armorial',
    synopsis: 'Tapetes, rabecas, cavaleiros do sertão e o humor genial do criador do Movimento Armorial.',
    category: 'homenagem',
    potencialEnredo: 93,
    potencialVisual: 95,
    potencialComunidade: 91,
    sponsorshipBonus: 300000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_hom_7',
    title: 'Paulo Vanzolini e a Noite Boêmia do Centro Paulista',
    synopsis: 'Ronda, volta por cima, zoologia e as madrugadas musicais da Avenida São João e da Boca do Lixo.',
    category: 'homenagem',
    potencialEnredo: 91,
    potencialVisual: 88,
    potencialComunidade: 92,
    sponsorshipBonus: 250000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_hom_8',
    title: 'Clementina de Jesus: Rainha Quelé do Partido-Alto',
    synopsis: 'Dos jongos e corimás do Vale do Paraíba à consagração tardia como a voz ancestral mais potente do Brasil.',
    category: 'homenagem',
    potencialEnredo: 95,
    potencialVisual: 89,
    potencialComunidade: 95,
    sponsorshipBonus: 0,
    prestigeDelta: 3,
  },
  {
    id: 'enr_crit_4',
    title: 'Algoritmo da Ilusão: Quem Controla a Tela do Seu Olhar?',
    synopsis: 'Uma alegoria futurista e irônica sobre hiperconexão, notícias falsas e a busca pelo abraço humano no Carnaval.',
    category: 'critico',
    potencialEnredo: 92,
    potencialVisual: 94,
    potencialComunidade: 88,
    sponsorshipBonus: 150000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_crit_5',
    title: 'Subúrbio em Festa: A Poesia que o Mapa Oficial Escondeu',
    synopsis: 'Lajes, pipas, churrasco no quintal, trens da Central e a potência criativa das periferias brasileiras.',
    category: 'critico',
    potencialEnredo: 94,
    potencialVisual: 90,
    potencialComunidade: 96,
    sponsorshipBonus: 0,
    prestigeDelta: 2,
  },
  {
    id: 'enr_crit_6',
    title: 'Mulheres de Luta: A Coroa Invisível que Sustenta a Nação',
    synopsis: 'Mães solo, feirantes, baianas, cientistas e operárias celebradas em um manifesto vibrante de equidade.',
    category: 'critico',
    potencialEnredo: 93,
    potencialVisual: 91,
    potencialComunidade: 94,
    sponsorshipBonus: 200000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_folc_4',
    title: 'Frevo e Maracatu: O Recife Explode em Sombrinhas no Céu',
    synopsis: 'Bonecos gigantes de Olinda, caboclos de lança, metais faiscantes e o passo alucinante do carnaval pernambucano.',
    category: 'folclorico',
    potencialEnredo: 91,
    potencialVisual: 96,
    potencialComunidade: 93,
    sponsorshipBonus: 350000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_folc_5',
    title: 'Festa do Divino e Congadas: As Bandeiras da Fé Popular',
    synopsis: 'Coroas de prata, fitas coloridas, caixas de folia e o sincretismo que atravessa gerações no interior do país.',
    category: 'folclorico',
    potencialEnredo: 90,
    potencialVisual: 93,
    potencialComunidade: 92,
    sponsorshipBonus: 200000,
    prestigeDelta: 1,
  },
  {
    id: 'enr_folc_6',
    title: 'Feira de Caruaru: De Tudo que Há no Mundo em Barro e Cor',
    synopsis: 'Mestre Vitalino, pífanos, ervas medicinais, cordel e a alegria barulhenta da maior feira popular do Nordeste.',
    category: 'folclorico',
    potencialEnredo: 92,
    potencialVisual: 94,
    potencialComunidade: 93,
    sponsorshipBonus: 300000,
    prestigeDelta: 2,
  },
  {
    id: 'enr_pat_4',
    title: 'Sabores do Brasil: A Mesa Farta que Alimenta os Continentes',
    synopsis: 'Parceria com cooperativas gastronômicas celebrando mandioca, milho, guaraná, castanha e a culinária regional.',
    category: 'patrocinado',
    potencialEnredo: 84,
    potencialVisual: 91,
    potencialComunidade: 85,
    sponsorshipBonus: 1900000,
    prestigeDelta: 0,
  },
  {
    id: 'enr_pat_5',
    title: 'Nos Trilhos do Progresso: A Saga das Ferrovias e dos Portos',
    synopsis: 'Patrocínio institucional retratando locomotivas a vapor, estações históricas e a logística que conecta o país.',
    category: 'patrocinado',
    potencialEnredo: 81,
    potencialVisual: 92,
    potencialComunidade: 79,
    sponsorshipBonus: 2500000,
    prestigeDelta: -1,
  },
  {
    id: 'enr_pat_6',
    title: 'Águas Termais e Parques: Um Destino de Encanto no Coração do Brasil',
    synopsis: 'Apoio turístico regional transformando cachoeiras, chapadas e santuários naturais em grandes carros espelhados.',
    category: 'patrocinado',
    potencialEnredo: 80,
    potencialVisual: 93,
    potencialComunidade: 78,
    sponsorshipBonus: 2700000,
    prestigeDelta: -1,
  },
];

const PROCEDURAL_THEMES: Record<
  EnredoCategory,
  Array<{ title: string; synopsis: string; sponsor?: number; prestigeDelta?: number }>
> = {
  afro: [
    {
      title: 'Ogum Megê: O Ferro que Forja a Estrada da Vitória',
      synopsis: 'Bigornas, espadas de luz e o clamor das comunidades guerreiras sob a proteção do senhor dos caminhos de ferro.',
    },
    {
      title: 'Oxum Apará: O Espelho Dourado das Cachoeiras Sagradas',
      synopsis: 'Águas doces, ouro reluzente, fertilidade e a delicadeza firme que sustenta o axé nos terreiros brasileiros.',
    },
    {
      title: 'Afoxé e Tambor de Crioula: A Dança que Atravessou o Oceano',
      synopsis: 'Um cortejo de paz e resistência unindo Salvador, São Luís, Rio e São Paulo no toque ancestral dos couros.',
    },
    {
      title: 'Tereza de Benguela: A Rainha do Quilombo do Quariterê',
      synopsis: 'A liderança política e econômica de uma mulher negra que desafiou o império colonial no coração do Pantanal.',
    },
    {
      title: 'Nanã Buruku: A Lama Primordial de Onde Nasce a Vida',
      synopsis: 'Mistério, sabedoria anciã e respeito aos mais velhos em uma estética lilás e prateada de grande impacto.',
    },
    {
      title: 'Nzinga de Angola: O Trono Insubmisso da África Central',
      synopsis: 'Diplomacia, estratégia e bravura da lendária soberana do Ndongo e da Matamba celebrada na passarela.',
    },
    {
      title: 'Oxalá e o Pano Branco da Paz: Águas de Janeiro',
      synopsis: 'A lavagem das escadarias, pombas brancas e o pedido coletivo de serenidade e renovação para o povo do samba.',
    },
    {
      title: 'Jongo da Serrinha: O Ponto que Ecoa no Alto do Morro',
      synopsis: 'Um diálogo entre o caxambu, a umbigada e as matriarcas que mantiveram acesa a chama do samba de raiz.',
    },
  ],
  historico: [
    {
      title: 'Pindorama antes das Velas: O Brasil dos Mil Povos',
      synopsis: 'A riqueza linguística, astronômica e artística das nações originárias que floresciam antes de 1500.',
    },
    {
      title: 'Inconfidência e Liberdade: Ainda que Tardia em Minas Gerais',
      synopsis: 'Poetas, conspiradores, sinos de Vila Rica e o sonho republicano entalhado em ouro e esperança.',
    },
    {
      title: 'Batalha do Jenipapo: O Grito de Independência no Piauí',
      synopsis: 'Vaqueiros e lavradores armados de coragem na luta esquecida que consolidou o território brasileiro.',
    },
    {
      title: 'Belle Époque Tropical: Os Salões, Cafés e Bondes da Virada',
      synopsis: 'Teatros municipais, vitrais art nouveau e o contraste fascinante com as rodas populares nas esquinas.',
    },
    {
      title: 'A Rota da Seda: Caravanas de Sonho Entre Oriente e Ocidente',
      synopsis: 'Porcelanas, especiarias, lanternas vermelhas e o intercâmbio cultural que uniu impérios milenares.',
    },
    {
      title: 'República de Palmares às Diretas: O Povo Pede Passagem',
      synopsis: 'Grandes marchas, comícios históricos e canções de coragem que moldaram a democracia no país.',
    },
    {
      title: 'O Ciclo da Borracha: Ópera e Ouro Branco na Selva',
      synopsis: 'O esplendor do Teatro Amazonas contrastado com a saga épica dos seringueiros no interior da floresta.',
    },
    {
      title: 'Navegadores da Polinésia: Os Filhos das Estrelas no Pacífico',
      synopsis: 'Canoas duplas, mapas de conchas e a ciência milenar de cruzar oceanos lendo o vento e o céu.',
    },
  ],
  homenagem: [
    {
      title: 'Nelson Cavaquinho: O Poeta das Flores em Vida',
      synopsis: 'Violão de dois dedos, boemia da Mangueira e versos cortantes sobre o tempo, o amor e a despedida.',
    },
    {
      title: 'Beth Carvalho: A Madrinha que Nunca Deixou o Samba Morrer',
      synopsis: 'Do fundo de quintal ao estrelato, o abraço generoso da cantora que revelou gerações de bambas.',
    },
    {
      title: 'Geraldo Filme: O Guardião do Samba da Barra Funda',
      synopsis: 'Tiririca, engraxates, Largo da Banana e o orgulho negro paulistano eternizado em versos de ouro.',
    },
    {
      title: 'Tarsila do Amaral: As Cores Antropofágicas do Brasil Moderno',
      synopsis: 'Abaporu, cactos, luas vibrantes e a revolução estética que pintou o país com sua própria cara.',
    },
    {
      title: 'Luiz Gonzaga: O Fole Dourado do Rei do Baião',
      synopsis: 'Asa branca, chapéu de couro e a sanfona que levou a alma nordestina para todos os cantos do Brasil.',
    },
    {
      title: 'Mercedes Baptista: A Primeira Bailarina Negra do Municipal',
      synopsis: 'Sapatilhas, dança afro-brasileira e a revolução cênica que transformou para sempre as comissões de frente.',
    },
    {
      title: 'Leci Brandão: A Voz da Quadra, do Povo e da Consciência',
      synopsis: 'Partideira destemida que levou a pauta social, o respeito e a alegria das escolas para todo o país.',
    },
    {
      title: 'Oscar Niemeyer: As Curvas que Desenharam o Futuro',
      synopsis: 'Concreto leve, arcos brancos, a própria Passarela do Samba e a poesia arquitetônica brasileira.',
    },
  ],
  critico: [
    {
      title: 'Quem Paga a Conta do Carnaval? O Suor por Trás da Purpurina',
      synopsis: 'Costureiras, soldadores, empurradores de alegoria e escultores ganham o papel de realeza no desfile.',
    },
    {
      title: 'Água, o Ouro Transparente: Antes que a Última Gota Seque',
      synopsis: 'Rios poluídos, secas extremas e o chamado urgente para proteger as nascentes e os oceanos.',
    },
    {
      title: 'O Relógio da Cidade: Entre a Pressa e o Tempo de Sonhar',
      synopsis: 'Uma crônica bem-humorada sobre o trânsito, o boleto e a libertação mágica dos quatro dias de folia.',
    },
    {
      title: 'Fome de Livro, Sede de Arte: A Educação como Abre-Alas',
      synopsis: 'Escolas públicas, professores heróis e bibliotecas comunitárias celebrados como maior riqueza da nação.',
    },
    {
      title: 'O Teatro das Máscaras: Hipocrisia e Verdade na Passarela',
      synopsis: 'Bobo da corte, espelhos deformantes e sátira política afiada na melhor tradição irreverente do Carnaval.',
    },
    {
      title: 'Cidades Invisíveis: Os Moradores que Ninguém Quer Enxergar',
      synopsis: 'Sensibilidade, denúncia e esperança em um desfile que devolve nome, rosto e dignidade aos esquecidos.',
    },
  ],
  folclorico: [
    {
      title: 'Bumba Meu Boi do Maranhão: Sotaques de Matraca e Orquestra',
      synopsis: 'Couro bordado em miçangas, cazumbás misteriosos e a grande festa de renascimento do boi encantado.',
    },
    {
      title: 'Lendas do Pantanal: Onça Pintada, Tuiuiú e Águas Encantadas',
      synopsis: 'A fauna exuberante, o ciclo das cheias e os mitos pantaneiros em alegorias vivas de cores tropicais.',
    },
    {
      title: 'Mitos da Noite Brasileira: Saci, Iara, Boitatá e Curupira',
      synopsis: 'O imaginário popular das matas e rios contado sob a ótica lúdica das histórias ao pé da fogueira.',
    },
    {
      title: 'Cordel e Xilogravura: O Mundo Impresso em Preto, Branco e Cor',
      synopsis: 'Folhetos pendurados no barbante, dragões, princesas sertanejas e pelejas de repentistas na avenida.',
    },
    {
      title: 'Círio de Nazaré: Um Rio de Corda, Cheiro e Devoção em Belém',
      synopsis: 'Brinquedos de miriti, pato no tucupi, velas acesas e o maior encontro de fé e cultura do Norte.',
    },
    {
      title: 'Veneza, Bahia e Rio: A Grande Ópera Mundial das Máscaras',
      synopsis: 'Pierrôs, colombinas, arlequins e bate-bolas dos subúrbios unidos em uma fantasia cromática inesquecível.',
    },
  ],
  patrocinado: [
    {
      title: 'Rota dos Vinhos e da Serra: A Colheita que Celebra a Vida',
      synopsis: 'Parceria enoturística retratando parreirais, imigração italiana, festas da uva e brindes na avenida.',
      sponsor: 2100000,
      prestigeDelta: 0,
    },
    {
      title: 'Céu de Prata: A História da Aviação que Aproximou os Povos',
      synopsis: 'Patrocínio do setor aéreo celebrando Santos Dumont, asas metálicas e a emoção de cruzar continentes.',
      sponsor: 2600000,
      prestigeDelta: -1,
    },
    {
      title: 'Terra das Flores: Holambra e o Jardim que Perfuma o País',
      synopsis: 'Apoio cultural de produtores de flores transformando a passarela em um espetáculo botânico perfumado.',
      sponsor: 1950000,
      prestigeDelta: 0,
    },
    {
      title: 'Alquimia do Fogo e do Vidro: A Arte Milenar da Indústria Criativa',
      synopsis: 'Patrocínio institucional exaltando cristais, vitrais espelhados e design brasileiro em carros iluminados.',
      sponsor: 2300000,
      prestigeDelta: -1,
    },
    {
      title: 'Paraíso das Dunas e Falésias: O Sol do Litoral Brasileiro',
      synopsis: 'Campanha turística celebrando jangadas, rendas de bilro, lagoas cristalinas e hospitalidade costeira.',
      sponsor: 2400000,
      prestigeDelta: -1,
    },
    {
      title: 'Do Algodão à Passarela: A Moda e os Fios que Vestem o Brasil',
      synopsis: 'Patrocínio do polo têxtil unindo rendeiras, teares históricos e alta-costura carnavalesca.',
      sponsor: 1850000,
      prestigeDelta: 0,
    },
  ],
};

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const ALL_CATEGORIES: EnredoCategory[] = [
  'afro',
  'historico',
  'homenagem',
  'critico',
  'folclorico',
  'patrocinado',
];

/**
 * Constrói o banco completo de enredos (curados + temáticos estendidos).
 */
export function buildFullEnredoBank(): EnredoOption[] {
  const bank: EnredoOption[] = [...ENREDO_CATALOG];
  for (const cat of ALL_CATEGORIES) {
    const items = PROCEDURAL_THEMES[cat];
    items.forEach((item, idx) => {
      const s = hashSeed(`bank-${cat}-${idx}-${item.title}`);
      const isSponsored = cat === 'patrocinado';
      bank.push({
        id: `enr_ext_${cat}_${idx}`,
        title: item.title,
        synopsis: item.synopsis,
        category: cat,
        potencialEnredo: isSponsored ? 79 + (s % 8) : 88 + (s % 9),
        potencialVisual: 88 + ((s >> 3) % 9),
        potencialComunidade: isSponsored ? 77 + ((s >> 5) % 9) : 86 + ((s >> 5) % 11),
        sponsorshipBonus: isSponsored
          ? (item.sponsor ?? 2100000)
          : s % 3 === 0
            ? 150000 + ((s >> 7) % 3) * 100000
            : 0,
        prestigeDelta: item.prestigeDelta ?? (isSponsored ? -1 : s % 2 === 0 ? 2 : 1),
      });
    });
  }
  return bank;
}

const FULL_ENREDO_BANK = buildFullEnredoBank();

interface DynamicSubject {
  title: string;
  focus: string;
}

interface CategoryGrammar {
  openers: string[];
  subjects: DynamicSubject[];
  modifiers: string[];
  tags: string[];
  lenses: string[];
}

const ENREDO_GRAMMAR: Record<EnredoCategory, CategoryGrammar> = {
  afro: {
    openers: [
      'Axé e Coroa:',
      'Tambor de Ouro:',
      'Alvorada de Aruanda:',
      'Sob o Manto do Sagrado:',
      'Ecos da Diáspora:',
      'No Compasso do Atabaque:',
      'Salve a Ancestralidade:',
      'Caminhos do Ori:',
      'Chama de Kilombo:',
      'Gira de Luz:',
      'Herança de Ebó e Poesia:',
      'Realeza Negra:',
      'Vozes do Atlântico:',
      'Ouro de Ofá e Espada:',
      'Bênção das Águas:',
      'Toque de Ilu e Agogô:',
      'Raízes do Baobá:',
      'Cortejo de Obá:',
    ],
    subjects: [
      { title: 'Os Reinos do Ouro e do Marfim', focus: 'a grandeza civilizatória de Mali, Songhai, Daomé e Benin antes da travessia atlântica' },
      { title: 'As Yabás das Águas e dos Ventos', focus: 'a força feminina de Oxum, Iemanjá, Iansã, Nanã e Ewá na proteção das comunidades' },
      { title: 'Os Guardiões da Encruzilhada', focus: 'a filosofia de Exu e Ogum como senhores dos caminhos, da palavra e do ferro' },
      { title: 'As Tias Baianas da Pequena África', focus: 'os quintais de Ciata, Amélia e Sadata onde o samba ganhou roda, mesa e fé' },
      { title: 'A Saga dos Mestres Griôs', focus: 'a transmissão oral de histórias, cantos e saberes preservados pelos mais velhos' },
      { title: 'O Legado dos Quilombos do Brasil', focus: 'a organização, a agricultura e a resistência de Palmares, Acotirene e Teresa de Benguela' },
      { title: 'As Folhas Sagradas de Ossain', focus: 'a botânica ancestral, as benzedeiras e o poder de cura das matas nos terreiros' },
      { title: 'Os Filhos de Xangô e da Justiça', focus: 'o machado duplo, o fogo da sabedoria e o clamor por equidade no país' },
      { title: 'O Brilho dos Maracatus de Baque Virado', focus: 'as nações pernambucanas, as calungas sagradas e os cortejos de coroação' },
      { title: 'A Travessia das Sementes do Atlântico', focus: 'os temperos, grãos, quiabo, dendê e rituais culinários que formaram o paladar brasileiro' },
      { title: 'As Rainhas Negras de Coroa e Espada', focus: 'Nzinga, Dandara, Aqualtune e Luísa Mahin como símbolos de liderança' },
      { title: 'O Mistério das Máscaras Sagradas', focus: 'a estética escultórica banto e iorubá que revolucionou a arte mundial' },
      { title: 'Os Tambores do Jongo e do Caxambu', focus: 'os pontos enigmáticos do Vale do Paraíba que deram cadência ao samba' },
      { title: 'A Festa do Xirê na Avenida', focus: 'a roda litúrgica dos orixás traduzida em cores, coreografias e paradinhas' },
      { title: 'As Irmandades de Nossa Senhora do Rosário', focus: 'os congados, moçambiques e caixas de alforria construídos pela fé negra' },
      { title: 'O Voo da Pomba Branca de Oxalá', focus: 'um pedido coletivo de paz, renovação espiritual e tolerância religiosa' },
      { title: 'A Beleza dos Turbantes e das Tranças', focus: 'os mapas de liberdade desenhados nos cabelos e a estética afro-brasileira' },
      { title: 'Os Capoeiras da Ladeira e do Cais', focus: 'o berimbau, a mandinga e a resistência corporal nas ruas imperiais' },
      { title: 'O Canto das Lavadeiras e Ganhadeiras', focus: 'as mulheres trabalhadoras que sustentaram famílias e compraram liberdades' },
      { title: 'Os Ferreiros e Ourives de Aruanda', focus: 'a metalurgia sagrada que moldou ferramentas, adornos e instrumentos de percussão' },
      { title: 'O Reino Encantado de Oxóssi Caçador', focus: 'a fartura da mata virgem, a flecha certeira e a fartura da mesa comunitária' },
      { title: 'A Memória Viva do Cais do Valongo', focus: 'a ressignificação da dor em arte, música e orgulho de um povo inteiro' },
    ],
    modifiers: [
      'da Costa da Mina à Passarela',
      'no Espelho Dourado das Águas',
      'entre Pedras, Cânticos e Alvoradas',
      'no Chão Sagrado do Terreiro',
      'sob o Céu Estrelado do Samba',
      'do Morro ao Coração da Avenida',
      'no Pulsar Eterno da Bateria',
      'em Louvor aos Nossos Ancestrais',
      'do Ventre da Mãe África ao Brasil',
      'na Força do Canto da Comunidade',
      'entre Fogo, Barro e Ouro',
      'nas Marés de Fé e Liberdade',
      'no Manto Branco da Esperança',
      'do Cais do Porto à Apoteose',
      'nos Segredos da Mata e do Rio',
      'na Coroa da Nossa Tradição',
    ],
    tags: [
      'Um Cortejo de Fé e Resistência',
      'A Epopéia do Povo de Santo',
      'O Brilho da Nossa Raiz',
      'Cântico de Liberdade e Axé',
      'Sinfonia de Couro e Prata',
      'Memória que o Tempo Não Apaga',
    ],
    lenses: [
      'A estética aposta em dourados envelhecidos, palha da costa, rendas e esculturas monumentais de inspiração africana.',
      'Com narrativa poética e forte apelo de chão, o desfile transforma cada setor em um ato ritualístico de celebração.',
      'A bateria assume papel central com bossas inspiradas em toques de ijexá, jongo, maculelê e barravento.',
      'As alas de comunidade ganham protagonismo absoluto, valorizando a leitura direta e a emoção das arquibancadas.',
      'Mistura rigor histórico-antropológico com acabamento luxuoso em tecidos naturais, metais e iluminação quente.',
      'Construído em cores vibrantes e contrastes fortes, o projeto culmina numa apoteose branca de paz e comunhão.',
    ],
  },
  historico: {
    openers: [
      'Crônicas do Tempo:',
      'Ecos da História:',
      'Memória em Festa:',
      'Impérios e Sonhos:',
      'Páginas de Ouro:',
      'Brasil Profundo:',
      'Nos Trilhos do Passado:',
      'Entre Mapas e Lendas:',
      'Sinfonia de Uma Era:',
      'Caminhos da Nação:',
      'O Livro Aberto:',
      'Retratos do Século:',
      'Horizontes Antigos:',
      'Ventos da Revolução:',
      'Sob o Sol do Império:',
      'Do Barroco ao Moderno:',
      'Aventura e Destino:',
      'Cartas de Um País:',
    ],
    subjects: [
      { title: 'As Estradas Reais do Ouro e do Café', focus: 'as trilhas de tropeiros, vilas coloniais e riquezas que costuraram o interior brasileiro' },
      { title: 'Os Portos que Moldaram a Nação', focus: 'o encontro de marinheiros, imigrantes, estivadores e culturas nos grandes ancoradouros' },
      { title: 'A Era de Ouro do Rádio Brasileiro', focus: 'as radionovelas, auditórios lotados e cantoras que embalaram o país inteiro' },
      { title: 'As Revoltas Populares do Brasil', focus: 'Cabanagem, Balaiada, Sabinada, Malês e Canudos contados pela ótica do povo' },
      { title: 'Os Grandes Teatros e Salões da Belle Époque', focus: 'as revistas musicais, cafés literários e a boemia que misturou erudição e maxixe' },
      { title: 'As Bibliotecas e Saberes da Antiguidade', focus: 'Alexandria, Timbuktu e Córdoba como faróis do conhecimento humano' },
      { title: 'A Saga das Ferrovias e dos Maquinistas', focus: 'as maria-fumaças, estações de ferro e cidades nascidas ao redor dos trilhos' },
      { title: 'Os Nômades da Rota da Seda', focus: 'o comércio de especiarias, porcelanas, astronomia e lendas entre Oriente e Ocidente' },
      { title: 'A Invenção do Cinema e da Chanchada', focus: 'os estúdios da Atlântida e Vera Cruz e o humor popular nas telas brasileiras' },
      { title: 'Os Povos Originários de Pindorama', focus: 'as civilizações marajoaras, tupinambás e amazônicas muito antes de 1500' },
      { title: 'As Expedições Científicas pelos Rios', focus: 'naturalistas, desenhistas e guias indígenas mapeando a fauna e flora do continente' },
      { title: 'A Epopeia dos Imigrantes na Cidade Grande', focus: 'cortiços, fábricas, padarias e sotaques que redesenharam o Rio e São Paulo' },
      { title: 'O Barroco Mineiro em Ouro e Pedra-Sabão', focus: 'Aleijadinho, Mestre Ataíde, anjos mestiços e igrejas erguidas nas montanhas' },
      { title: 'A História das Moedas, Feiras e Mercados', focus: 'do escambo às grandes feiras livres onde pulsa a economia e a conversa popular' },
      { title: 'Os Pioneiros da Aviação e do Sonho de Voar', focus: 'de Ícaro e Bartolomeu de Gusmão ao 14-Bis de Santos Dumont em Paris' },
      { title: 'A Revolução dos Tipos e da Imprensa Livre', focus: 'jornais abolicionistas, tipografias clandestinas e folhetins que mudaram a história' },
      { title: 'Os Faróis e Navegadores do Atlântico Sul', focus: 'cartógrafos, tempestades, astrolábios e os segredos guardados no fundo do mar' },
      { title: 'A Arquitetura dos Cortiços e Avenidas', focus: 'as reformas urbanas, o bota-abaixo e o nascimento dos subúrbios cariocas e paulistanos' },
      { title: 'O Reinado dos Grandes Circos Itinerantes', focus: 'lonas coloridas, palhaços negros como Benjamim de Oliveira e o encantamento das praças' },
      { title: 'As Universidades e Invenções que Mudaram o Mundo', focus: 'a roda, a bússola, a vacina, o telescópio e a eletricidade em festa alegórica' },
      { title: 'A Memória das Grandes Lutas Abolicionistas', focus: 'Luís Gama, José do Patrocínio, Dragão do Mar e as redes secretas de liberdade' },
      { title: 'O Esplendor das Civilizações Andinas', focus: 'Incas, Machu Picchu, o ouro do sol e os caminhos suspensos nas cordilheiras' },
    ],
    modifiers: [
      'nas Páginas Vivas da Avenida',
      'entre Mapas, Lendas e Saudade',
      'da Colônia aos Dias de Hoje',
      'em Busca de Um Novo Amanhã',
      'do Sertão ao Litoral Brasileiro',
      'sob as Luzes da Passarela',
      'no Compasso da Memória Popular',
      'entre Pedra, Ferro e Poesia',
      'contados pelos Olhos do Povo',
      'na Travessia dos Séculos',
      'em Ouro, Sépia e Esplendor',
      'do Interior à Capital do Samba',
      'no Palco da História Nacional',
      'entre Sonhos, Lutadores e Glórias',
      'em Cada Dobrada do Tempo',
      'na Apoteose da Lembrança',
    ],
    tags: [
      'Um Romance Histórico em Samba',
      'A História que Não Estava nos Livros',
      'Cortejo de Épocas e Maravilhas',
      'Crônica Épica na Passarela',
      'O Retrato Vivo de Uma Era',
      'Memória, Arte e Civilização',
    ],
    lenses: [
      'Desfile de estética clássica e luxuosa, com carros em estilo livro aberto, gravuras antigas e volumetria teatral.',
      'Releitura crítica e popular dos fatos históricos, dando rosto e voz aos personagens anônimos esquecidos.',
      'A paleta evolui de tons sépia e bronze no abre-alas até uma explosão policromática nos setores contemporâneos.',
      'Grande clareza de leitura de enredo, com fantasias ricas em simbologia e adereços de fácil identificação pelos jurados.',
      'Une precisão documental à irreverência carnavalesca, equilibrando emoção, humor e grandiosidade plástica.',
      'Alegorias com mecanismos móveis e efeitos cênicos recriam cenários de época em escala monumental.',
    ],
  },
  homenagem: {
    openers: [
      'Tributo Imortal:',
      'Salve o Mestre:',
      'Poesia na Avenida:',
      'Estrela Eterna:',
      'Aplausos de Pé:',
      'Coração em Festa:',
      'Retrato em Samba:',
      'Sob as Bênçãos de',
      'O Gênio e a Folia:',
      'Lembrança Viva:',
      'No Altar do Samba:',
      'Um Brinde a',
      'Coroa de Louros:',
      'Ecoa Tua Voz:',
      'Luz que Não Se Apaga:',
      'Da Quadra pro Mundo:',
      'Homenagem em Ouro:',
      'Obrigado, Mestre:',
    ],
    subjects: [
      { title: 'Os Compositores da Madrugada', focus: 'os poetas de mesa de bar que eternizaram melodias em caixas de fósforo e guardanapos' },
      { title: 'As Matriarcas da Velha Guarda', focus: 'as senhoras de ternura e firmeza que costuraram a história e o respeito do pavilhão' },
      { title: 'Os Artesãos Anônimos do Barracão', focus: 'ferreiros, escultores, aderecistas, costureiras e pintores que fazem a mágica acontecer' },
      { title: 'As Grandes Damas da Canção Brasileira', focus: 'as vozes femininas que levaram o samba, a bossa e a MPB aos palcos do planeta' },
      { title: 'Os Mestres-Salas e Porta-Bandeiras Eternos', focus: 'o bailado nobre, o cortejo sagrado e a elegância de quem carrega a alma da escola' },
      { title: 'Os Cronistas do Subúrbio e da Cidade', focus: 'escritores e jornalistas que transformaram o cotidiano do povo em literatura imortal' },
      { title: 'Os Arquitetos do Sonho Carnavalesco', focus: 'os carnavalescos visionários que revolucionaram a plástica dos desfiles com ousadia' },
      { title: 'As Estrelas Negras do Teatro e da TV', focus: 'atores e atrizes que romperam barreiras e abriram portas para novas gerações' },
      { title: 'Os Ritmistas e Mestres de Bateria', focus: 'os comandantes do coração da escola, da paradinha lendária ao pulso de cada surdo' },
      { title: 'Os Pintores e Escultores do Brasil Popular', focus: 'a arte naïf, a xilogravura e o modernismo que coloriram a identidade brasileira' },
      { title: 'As Baianas que Giram o Mundo', focus: 'a saia rodada, o suor, a fé e o perfume de alfazema que abrem os caminhos da pista' },
      { title: 'Os Ídolos da Bola e da Várzea', focus: 'a ginga dos campos de terra batida que fez do futebol brasileiro uma obra de arte' },
      { title: 'Os Puxadores de Voz Trovejante', focus: 'os intérpretes que com um grito de guerra levantam cem mil pessoas na arquibancada' },
      { title: 'Os Maestros e Chorões da Lapa e do Bexiga', focus: 'flautas, bandolins, sete cordas e cavaquinhos que deram sofisticação à nossa música' },
      { title: 'Os Professores e Educadores do Amanhã', focus: 'quem transforma quadros-negros e livros em passaporte para a dignidade e o sonho' },
      { title: 'Os Poetas do Cordel e da Cantoria', focus: 'repentistas, violeiros e xilogravadores que mantêm acesa a rima nordestina' },
      { title: 'As Passistas de Pé Leve e Fogo no Salão', focus: 'a coreografia espontânea, a alegria e o virtuosismo do samba no pé' },
      { title: 'Os Sambistas dos Bairros e Fundos de Quintal', focus: 'a roda de partido-alto, o tantã, o repique de mão e o abraço de domingo' },
      { title: 'Os Humoristas que Fizeram o País Rir', focus: 'a inteligência, a sátira e a leveza de quem aliviou as dores do Brasil com riso' },
      { title: 'As Parteiras, Mães e Avós do Povo', focus: 'as mãos que trazem vidas ao mundo e guardam as receitas de afeto de cada família' },
      { title: 'Os Fotógrafos da Memória do Carnaval', focus: 'os olhares sensíveis que eternizaram lágrimas, títulos e abraços na dispersão' },
      { title: 'Os Cientistas e Sanitaristas Brasileiros', focus: 'pesquisadores dedicados à saúde pública, vacinas e soberania científica do país' },
    ],
    modifiers: [
      'no Abraço Emocionado da Avenida',
      'com o Coração Batendo Mais Forte',
      'sob Uma Chuva de Prata e Flores',
      'no Palco Maior do Carnaval',
      'do Fundo do Quintal à Eternidade',
      'em Verso, Melodia e Gratidão',
      'na Voz Apaixonada da Comunidade',
      'entre Lágrimas de Alegria e Glória',
      'no Ritmo Quente da Nossa Bateria',
      'em Cada Nota do Nosso Samba',
      'pra Sempre na Memória do Povo',
      'como Farol das Novas Gerações',
      'com a Bênção do Nosso Pavilhão',
      'no Brilho das Lantejoulas e do Sol',
      'de Mãos Dadas com a Arquibancada',
      'na Grande Festa da Imortalidade',
    ],
    tags: [
      'Uma Declaração de Amor em Samba',
      'O Abraço do Povo na Passarela',
      'Vida, Obra e Emoção',
      'Legado de Ouro e Poesia',
      'A Escola Canta Tua História',
      'Eternos na Alma do Carnaval',
    ],
    lenses: [
      'Enredo de enorme empatia popular, desenhado para provocar coro uníssono nas arquibancadas e notas máximas em Harmonia.',
      'Reúne referências afetivas, objetos icônicos em escala gigante e alas que revivem fases marcantes da trajetória homenageada.',
      'Destaca retratos artísticos, tipografia retrô e iluminação cênica que valoriza o rosto dos componentes na pista.',
      'Forte apelo musical, abrindo espaço para citações melódicas sutis e bossas emocionantes na bateria.',
      'A comissão de frente traz forte carga teatral e narrativa biográfica capaz de arrancar aplausos logo na abertura.',
      'Finaliza com uma grande ala de convidados, velha guarda e crianças simbolizando a continuidade do legado.',
    ],
  },
  critico: {
    openers: [
      'Grito da Passarela:',
      'Espelho do Brasil:',
      'Manifesto de Luz:',
      'Alerta no Samba:',
      'Atenção, País:',
      'Sem Máscara:',
      'Quem Paga a Conta?',
      'Acorda, Gigante:',
      'Entre o Luxo e a Lata:',
      'O Avesso do Espelho:',
      'Sátira e Verdade:',
      'Na Boca do Povo:',
      'Crônica Ácida:',
      'Liberdade de Dizer:',
      'Olho no Olho:',
      'Fala, Periferia:',
      'Denúncia em Folia:',
      'A Voz que Não Cala:',
    ],
    subjects: [
      { title: 'O Futuro das Grandes Metrópoles', focus: 'mobilidade, moradia digna, especulação imobiliária e o direito de sonhar na cidade' },
      { title: 'A Febre das Telas e do Tempo Perdido', focus: 'a hiperconexão digital, algoritmos, solidão moderna e a urgência do abraço real' },
      { title: 'A Riqueza que Vem do Trabalho Invisível', focus: 'entregadores, garis, feirantes, babás e operários que mantêm o país de pé' },
      { title: 'O Planeta em Chamas e a Última Chance', focus: 'crise climática, desmatamento, rios poluídos e a luta pela sobrevivência da Terra' },
      { title: 'A Batalha Contra a Fome e o Desperdício', focus: 'o contraste entre safras recordes, mesas vazias e a solidariedade das cozinhas comunitárias' },
      { title: 'Os Vendedores de Ilusão e Falsas Promessas', focus: 'uma sátira ferina às mentiras políticas, boatos e milagres vendidos em praça pública' },
      { title: 'A Censura que Tenta Calar a Arte', focus: 'a resistência dos artistas, carnavalescos, músicos e foliões contra o autoritarismo' },
      { title: 'O Brasil Dividido Entre o Palácio e o Barraco', focus: 'a desigualdade histórica retratada com ironia, dor, orgulho e esperança de mudança' },
      { title: 'A Corrida das Máquinas Contra a Alma Humana', focus: 'inteligência artificial, automação e aquilo que nenhum robô consegue copiar: o samba' },
      { title: 'O Veneno na Mesa e a Força da Terra Limpa', focus: 'agroecologia, agricultura familiar e a defesa da água pura e das sementes crioulas' },
      { title: 'A Saúde Mental na Era da Pressa', focus: 'o esgotamento do dia a dia, a ansiedade coletiva e o carnaval como respiro de vida' },
      { title: 'Os Monstros do Preconceito e da Intolerância', focus: 'um desfile corajoso contra o racismo, a intolerância religiosa e todas as formas de ódio' },
      { title: 'A Luta pela Escola Pública e pelo Livro', focus: 'o contraste entre o descaso com a educação e o poder transformador do conhecimento' },
      { title: 'O Lixo que Vira Ouro na Mão do Povo', focus: 'consumismo desenfreado, catadores de recicláveis e a genialidade da economia circular' },
      { title: 'A Memória Apagada das Cidades', focus: 'demolições de patrimônio, apagamento histórico e a resistência cultural dos bairros' },
      { title: 'Os Mercadores da Fé e da Boa-Fé', focus: 'crítica bem-humorada à ganância disfarçada de virtude em contraste com a fé verdadeira' },
      { title: 'A Água: O Verdadeiro Ouro do Século XXI', focus: 'a privatização das fontes, secas severas e a proteção urgente dos aquíferos e rios' },
      { title: 'O Trânsito Caótico e a Vida em Fila', focus: 'o humor ácido sobre horas perdidas em engarrafamentos, boletos e burocracia sem fim' },
      { title: 'A Força das Mulheres Contra o Silêncio', focus: 'respeito, igualdade, autonomia e o protagonismo feminino em todos os espaços' },
      { title: 'A Cultura Popular Não Está à Venda', focus: 'a defesa das festas de rua, blocos, rodas de samba e da alma comunitária do carnaval' },
      { title: 'O Custo do Progresso Sem Alma', focus: 'grandes obras que ignoram comunidades locais versus desenvolvimento humano real' },
      { title: 'A Esperança que Teima em Florescer no Asfalto', focus: 'apesar das crises, o retrato da inventividade, do afeto e da coragem do brasileiro' },
    ],
    modifiers: [
      'no Tribunal da Avenida',
      'entre o Riso Ácido e o Protesto',
      'do Luxo ao Lixo na Passarela',
      'com a Coragem de Quem Não Se Cala',
      'no Compasso da Consciência',
      'para Acordar Quem Finge Não Ver',
      'sob os Holofotes do Carnaval',
      'da Periferia para o Mundo Inteiro',
      'em Defesa da Vida e do Amanhã',
      'com Ironia, Arte e Verdade',
      'no Espelho Real da Nossa Gente',
      'entre Sombras, Fogo e Alvorada',
      'no Grito Forte da Arquibancada',
      'com Sucata, Ouro e Poesia',
      'na Contramão do Esquecimento',
      'até que o Sol Brilhe pra Todos',
    ],
    tags: [
      'Um Manifesto Carnavalesco',
      'Sátira, Dor e Esperança',
      'O Desfile que Faz Pensar',
      'Arte como Arma de Liberdade',
      'Retrato Sem Filtro do Brasil',
      'A Passarela Exige Resposta',
    ],
    lenses: [
      'Estética provocadora e contemporânea, misturando materiais alternativos, colagens urbanas e alegorias de forte impacto visual.',
      'Inspirado nos grandes desfiles contestadores do samba, equilibra crítica contundente com humor inteligente e debochado.',
      'Apostas dramáticas em preto, vermelho, cinza metálico e neon rasgados por cores vivas no setor final de esperança.',
      'A letra do samba-enredo assume tom de crônica afiada, com refrões de fácil assimilação e grito de guerra marcante.',
      'Forte teatralidade em todas as alas, com coreografias coletivas e faixas simbólicas de leitura imediata.',
      'Alto potencial de repercussão na mídia e premiações, exigindo acabamento impecável para não perder clareza.',
    ],
  },
  folclorico: {
    openers: [
      'Encantos do Brasil:',
      'Cortejo Popular:',
      'Festa e Magia:',
      'Cores da Terra:',
      'No Reino do Imaginário:',
      'Lendas ao Luar:',
      'Sertão, Mata e Mar:',
      'Roda de Brincantes:',
      'Mistérios da Noite:',
      'Fantasia e Raiz:',
      'Baile das Lendas:',
      'Maravilhas do Norte ao Sul:',
      'Contos da Fogueira:',
      'Sonho de São João:',
      'O Encantado:',
      'Alegria em Romaria:',
      'Feitiço da Floresta:',
      'Ciranda de Luz:',
    ],
    subjects: [
      { title: 'O Boi-Bumbá das Matas e das Ilhas', focus: 'o duelo colorido de Parintins, o bumba-meu-boi do Maranhão e a morte e ressurreição do boi' },
      { title: 'As Lendas Encantadas dos Rios Amazônicos', focus: 'Iara, Boto, Cobra Grande, Vitória-Régia e os mistérios das águas barrentas e negras' },
      { title: 'A Grande Festa de São João no Sertão', focus: 'fogueiras, quadrilhas, balões de papel, sanfona, forró pé-de-serra e bandeirinhas' },
      { title: 'Os Bonecos Gigantes e o Frevo das Ladeiras', focus: 'Olinda, Recife, sombrinhas coloridas, clarins e a euforia contagiante das ruas' },
      { title: 'As Criaturas Mágicas da Floresta Brasileira', focus: 'Curupira, Saci, Boitatá, Caipora e Matinta Pereira protegendo a mata dos invasores' },
      { title: 'Os Cavalinhos-Marinhos, Reisados e Pastoris', focus: 'os autos populares de Natal e Reis com espelhos, fitas e coroas cintilantes' },
      { title: 'O Universo Fantástico das Feiras Nordestinas', focus: 'Caruaru, barro de Mestre Vitalino, redes coloridas, cordéis, ervas e pífanos' },
      { title: 'As Cavalhadas e Festas do Divino', focus: 'bandeiras vermelhas, pombas brancas, cavalos adornados e impérios comunitários' },
      { title: 'As Brincadeiras de Rua da Infância Brasileira', focus: 'pipas, piões, amarelinha, cirandas, bolas de gude e cantigas que atravessam gerações' },
      { title: 'Os Mistérios do Pantanal e do Cerrado', focus: 'araras, onças, ipês floridos, peões e causos contados ao pé do fogão a lenha' },
      { title: 'As Rendilhadas e Bordadeiras do Litoral', focus: 'bilros que cantam, labirintos, filé alagoano e a poesia tecida fio a fio' },
      { title: 'O Círio das Águas, Velas e Promessas', focus: 'a romaria fluvial, barcos enfeitados, cheiro de maniçoba e brinquedos de miriti' },
      { title: 'As Lendas do Pampa e das Missões', focus: 'o Negrinho do Pastoreio, o minuano, o chimarrão e a mística das fronteiras do sul' },
      { title: 'O Banquete das Frutas e Sabores Tropicais', focus: 'caju, açaí, jabuticaba, cupuaçu, manga e a fartura colorida dos pomares do país' },
      { title: 'As Estrelas e Constelações Indígenas', focus: 'a Ema, o Homem Velho e o céu lido pelos povos originários como calendário vivo' },
      { title: 'O Mundo Mágico dos Mamulengos e Fantoches', focus: 'teatro de bonecos, improviso, humor popular e personagens que ganham vida própria' },
      { title: 'As Danças de Fita, Fandango e Carimbó', focus: 'saias rodadas, tambores de curimbó, rabecas e a alegria que costura os estados' },
      { title: 'Os Segredos dos Corais e Sereias do Atlântico', focus: 'jangadas, pescadores, conchas, pérolas e cidades submersas da imaginação popular' },
      { title: 'O Reino dos Pássaros e Borboletas da Mata', focus: 'uirapuru, tucanos, bem-te-vis e revoadas de cores que inspiram as fantasias' },
      { title: 'As Superstições, Patuás e Simpatias do Povo', focus: 'fitinhas do Bonfim, pimenta, arruda, figa, olho grego e os amuletos de sorte' },
      { title: 'O Carnavalesco Mundo dos Sonhos e do Sono', focus: 'pesadelos engraçados, nuvens de algodão, estrelas cadentes e o despertar da folia' },
      { title: 'As Quatro Estações sob o Sol dos Trópicos', focus: 'chuvas de verão, flores da primavera, ventos de outono e noites festivas de inverno' },
    ],
    modifiers: [
      'numa Explosão de Cores e Encanto',
      'ao Som de Pífanos, Rabecas e Surdos',
      'entre Fitas, Espelhos e Estrelas',
      'na Ciranda Eterna do Povo',
      'do Oiapoque ao Chuí em Folia',
      'sob a Luz Prateada da Lua Cheia',
      'no Baú Mágico da Imaginação',
      'com Cheiro de Mato, Flor e Mar',
      'na Passarela dos Sonhos',
      'entre Causos, Rimas e Fantasia',
      'com a Alegria de Ser Brasileiro',
      'no Giro Festivo das Bandeiras',
      'como Um Conto de Fadas Tropical',
      'na Magia do Nosso Folclore',
      'entre Águas Claras e Fogueiras',
      'em Festa Grande até Amanhecer',
    ],
    tags: [
      'Um Espetáculo de Cor e Magia',
      'O Brasil que Brinca e Encanta',
      'Lenda Viva na Avenida',
      'Viagem pelo Imaginário Popular',
      'Cortejo de Sonho e Fantasia',
      'Folia, Fita e Encantamento',
    ],
    lenses: [
      'Explosão cromática com uso generoso de fitas, espelhos, chita estilizada, plumas sintéticas e artesanato popular.',
      'Leitura lúdica e solar, perfeita para conquistar crianças, famílias e jurados de Fantasias e Alegorias.',
      'Alegorias com formas orgânicas, criaturas fantásticas articuladas e iluminação feérica de alto impacto noturno.',
      'A bateria dialoga com ritmos regionais brasileiros (carimbó, baião, frevo, toada e ciranda) em bossas contagiantes.',
      'Desfile leve, fluido e altamente dançante, favorecendo a Evolução e a empolgação da comunidade.',
      'Riqueza de detalhes manuais inspirados em xilogravuras, cerâmica de barro e brinquedos de miriti.',
    ],
  },
  patrocinado: {
    openers: [
      'Rota de Ouro:',
      'Brasil que Produz:',
      'Horizontes Vivos:',
      'Destino de Luz:',
      'Caminhos do Futuro:',
      'Terra de Oportunidades:',
      'Selo de Excelência:',
      'Energia que Transforma:',
      'Vitrine do Brasil:',
      'Parceria em Festa:',
      'Sabores e Destinos:',
      'Expedição Especial:',
      'Orgulho da Terra:',
      'Passaporte Dourado:',
      'Inovação na Avenida:',
      'Maravilhas de',
      'Trilhas do Desenvolvimento:',
      'Conexão Brasil:',
    ],
    subjects: [
      { title: 'Os Caminhos do Café Especial', focus: 'das montanhas cafeeiras às xícaras premiadas ao redor do mundo, com forte apoio do setor' },
      { title: 'A Energia Limpa do Sol e dos Ventos', focus: 'parques eólicos, painéis solares e a transição energética que impulsiona o país' },
      { title: 'Os Encantos das Serras e Vinícolas do Sul', focus: 'turismo de inverno, vindima, gastronomia serrana e tradição vitivinícola' },
      { title: 'A Rota Azul do Turismo Litorâneo', focus: 'praias paradisíacas, resorts sustentáveis, esportes náuticos e hospitalidade costeira' },
      { title: 'A Força do Cacau e do Chocolate Brasileiro', focus: 'das fazendas centenárias da Bahia e do Pará à alta confeitaria internacional' },
      { title: 'O Futuro da Mobilidade e das Cidades Inteligentes', focus: 'trens modernos, veículos elétricos, conectividade e tecnologia a serviço do cotidiano' },
      { title: 'As Águas Termais e Parques do Centro-Oeste', focus: 'ecoturismo, nascentes cristalinas, chapadas e roteiros de bem-estar' },
      { title: 'A Arte da Cervejaria e das Festas de Outubro', focus: 'malte, lúpulo, tradição artesanal e grandes festivais gastronômicos' },
      { title: 'Os Tesouros da Moda e da Indústria Têxtil', focus: 'algodão brasileiro, estilistas nacionais, polos de confecção e passarelas internacionais' },
      { title: 'O Porto Digital e a Economia Criativa', focus: 'startups, games, música, design e jovens talentos movendo a nova economia' },
      { title: 'As Cidades Históricas e o Turismo Cultural', focus: 'roteiros patrimoniais, pousadas charmosas, museus vivos e festivais de cinema' },
      { title: 'A Colheita de Ouro das Frutas do Vale', focus: 'irrigação sustentável, uvas, mangas e exportação do semiárido para o planeta' },
      { title: 'A Tradição dos Queijos e Azeites da Mantiqueira', focus: 'produtores artesanais, serras altas, premiações mundiais e turismo rural' },
      { title: 'Os Grandes Mares da Construção Naval', focus: 'estaleiros, logística marítima, engenharia de ponta e comércio exterior' },
      { title: 'O Brilho das Pedras Preciosas e da Joalheria', focus: 'esmeraldas, turmalinas, águas-marinhas e design brasileiro de luxo' },
      { title: 'A Bioeconomia e os Cosméticos da Floresta', focus: 'óleos essenciais, andiroba, castanha e perfumaria sustentável de exportação' },
      { title: 'As Pontes da Aviação e do Turismo Global', focus: 'aeroportos, rotas internacionais e o Brasil de braços abertos para o mundo' },
      { title: 'O Universo da Gastronomia e dos Grandes Mercados', focus: 'chefs premiados, ingredientes regionais e a força do setor de alimentação' },
      { title: 'A Indústria do Esporte e dos Grandes Eventos', focus: 'arenas modernas, maratonas, surfe, skate e o Brasil como palco esportivo' },
      { title: 'Os Jardins de Flores de Holambra e das Serras', focus: 'floricultura, estufas tecnológicas, cores perfumadas e grandes exposições' },
      { title: 'A Arte da Papelaria, Livros e Florestas Plantadas', focus: 'celulose certificada, reflorestamento produtivo e incentivo à leitura' },
      { title: 'Os Sabores do Leite, Mel e Grãos do Interior', focus: 'cooperativas familiares, feiras agroindustriais e mesas fartas pelo país' },
    ],
    modifiers: [
      'de Braços Abertos para o Mundo',
      'com Investimento e Luxo na Pista',
      'movendo Sonhos e Gerações',
      'do Produtor ao Coração da Folia',
      'em Uma Viagem de Alta Plástica',
      'unindo Tradição e Tecnologia',
      'no Roteiro Oficial do Carnaval',
      'com Sabor, Cor e Hospitalidade',
      'conectando Regiões e Culturas',
      'do Interior para as Grandes Passarelas',
      'em Busca de Um Futuro Sustentável',
      'com Brilho Dourado e Modernidade',
      'celebrando o Talento Brasileiro',
      'em Grande Estilo na Avenida',
      'entre Natureza, Arte e Inovação',
      'no Compasso do Desenvolvimento',
    ],
    tags: [
      'Projeto Cultural Patrocinado',
      'Luxo e Fôlego Financeiro',
      'Roteiro Oficial na Avenida',
      'Apoio Institucional e Plástica',
      'Parceria de Alto Orçamento',
      'Destino em Destaque no Samba',
    ],
    lenses: [
      'Garante robusta injeção de caixa via patrocínio cultural, permitindo acabamento luxuoso em carros e fantasias.',
      'Requer sensibilidade do carnavalesco para evitar tom excessivamente comercial e preservar a emoção da comunidade.',
      'Forte apelo visual em iluminação LED, materiais nobres e efeitos especiais financiados pelos apoiadores.',
      'Estratégia ideal para equilibrar as finanças da agremiação ou sustentar uma folha salarial de estrelas.',
      'Traduz a marca e o território patrocinador em metáforas lúdicas, gastronomia e festas populares.',
      'Aposta em carros grandiosos e fantasias impecáveis para compensar eventual rigor dos jurados de Enredo.',
    ],
  },
};

/**
 * Total exato de combinações únicas de títulos disponíveis (banco curado + gerador combinatório).
 */
export const TOTAL_POSSIBLE_ENREDOS: number =
  FULL_ENREDO_BANK.length +
  ALL_CATEGORIES.reduce((sum, cat) => {
    const g = ENREDO_GRAMMAR[cat];
    // 4 estruturas distintas de título combinando openers, subjects, modifiers e tags
    return (
      sum +
      g.openers.length * g.subjects.length +
      g.subjects.length * g.modifiers.length +
      g.openers.length * g.subjects.length * g.modifiers.length +
      g.subjects.length * g.tags.length
    );
  }, 0);

/**
 * Normaliza o título de um enredo para comparação estrita (ignora acentos, caixa e pontuação)
 * garantindo que nenhuma escola do jogo repita o mesmo tema no mesmo ano ou de anos anteriores.
 */
export function normalizeEnredoTitleKey(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Coleta globalmente TODOS os títulos de enredos já usados no ano atual (em todas as 103 escolas
 * de todas as divisões) somados aos enredos aposentados de temporadas anteriores.
 */
export function collectGlobalUsedEnredoKeys(
  schools: Record<string, School>,
  retiredEnredoTitles?: string[],
  excludeSchoolId?: string | null
): Set<string> {
  const used = new Set<string>();
  if (retiredEnredoTitles) {
    for (const raw of retiredEnredoTitles) {
      if (raw) used.add(normalizeEnredoTitleKey(raw));
    }
  }
  for (const s of Object.values(schools)) {
    if (s.id !== excludeSchoolId && s.preparation?.enredo?.title) {
      used.add(normalizeEnredoTitleKey(s.preparation.enredo.title));
    }
    if (s.enredoHistory && s.enredoHistory.length > 0) {
      // Considera o histórico recente da escola (últimas 6 temporadas) para impedir repetição
      const recent = s.enredoHistory.slice(0, 6);
      for (const h of recent) {
        if (h.title) used.add(normalizeEnredoTitleKey(h.title));
      }
    }
  }
  return used;
}

/**
 * Gera uma lista compacta de títulos aposentados na virada do ano (eliminando enredos antigos
 * da pauta ativa e mantendo janela deslizante limpa para evitar crescimento infinito ou bugs).
 */
export function buildNextRetiredEnredoTitles(
  previousRetired: string[] | undefined,
  schools: Record<string, School>,
  maxEntries = 750
): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();

  const pushKey = (raw: string | undefined) => {
    if (!raw) return;
    const key = normalizeEnredoTitleKey(raw);
    if (!key || seen.has(key)) return;
    seen.add(key);
    ordered.push(key);
  };

  // Prioriza os enredos da temporada recém-encerrada no topo da janela
  for (const s of Object.values(schools)) {
    pushKey(s.preparation?.enredo?.title);
  }
  if (previousRetired) {
    for (const oldKey of previousRetired) {
      pushKey(oldKey);
      if (ordered.length >= maxEntries) break;
    }
  }
  return ordered.slice(0, maxEntries);
}

const SEASONAL_SUBTITLES: Record<EnredoCategory, string[]> = {
  afro: [
    'Canto de Axé e Memória',
    'Na Gira Sagrada da Passarela',
    'Herança Viva dos Tambores',
    'Cortejo Real da Ancestralidade',
    'Sob a Luz dos Orixás',
    'Do Terreiro ao Coração do Povo',
  ],
  historico: [
    'Memórias que Atravessam Séculos',
    'Retrato Vivo de Uma Nação',
    'Nos Trilhos do Tempo e da Glória',
    'Epopeia Contada em Samba',
    'Crônica Monumental na Avenida',
    'As Vozes que Construíram o País',
  ],
  homenagem: [
    'Aplausos Eternos na Passarela',
    'Tributo em Ouro e Poesia',
    'Legado Imortal do Nosso Povo',
    'Estrela que Brilha na Avenida',
    'Emocionado Abraço da Comunidade',
    'Coração Batendo no Ritmo do Samba',
  ],
  critico: [
    'Manifesto que Ecoa nas Arquibancadas',
    'O Grito que o Brasil Precisa Ouvir',
    'Arte, Coragem e Consciência',
    'Sem Filtro no Palco do Carnaval',
    'Da Sátira Ácida à Esperança',
    'A Voz Viva da Periferia',
  ],
  folclorico: [
    'Festa de Cores, Lendas e Encanto',
    'O Brasil Mágico em Cortejo',
    'Ciranda de Sonhos na Avenida',
    'Alegria Popular até Amanhecer',
    'Folia, Fita e Imaginário Vivo',
    'Espetáculo de Raiz e Fantasia',
  ],
  patrocinado: [
    'Roteiro de Luxo e Inovação',
    'Parceria de Grande Espetáculo',
    'Vitrine Dourada do Brasil',
    'Destino de Festa na Passarela',
    'Tecnologia, Cultura e Brilho',
    'Conexão Criativa no Carnaval',
  ],
};

function makeDynamicEnredo(
  category: EnredoCategory,
  year: number,
  salt: number,
  schoolKey = ''
): EnredoOption {
  const g = ENREDO_GRAMMAR[category];
  const subs = SEASONAL_SUBTITLES[category];
  const s1 = hashSeed(`dyn1-y${year}-${category}-${schoolKey}-${salt}`);
  const s2 = hashSeed(`dyn2-${salt * 37}-y${year * 11}-${category}-${schoolKey}`);
  const s3 = hashSeed(`dyn3-${schoolKey}-${year * 17}-${salt * 23}-${category}`);
  const s4 = hashSeed(`dyn4-${year * 29}-${salt * 41}-${schoolKey}-${category}`);

  const opener = g.openers[s1 % g.openers.length];
  const subj = g.subjects[s2 % g.subjects.length];
  const modifier = g.modifiers[s3 % g.modifiers.length];
  const tag = g.tags[(s1 + s3) % g.tags.length];
  const sub = subs[s4 % subs.length];
  const lens = g.lenses[(s2 + s4) % g.lenses.length];

  const pattern = (s1 >> 3) % 6;
  let title: string;
  if (pattern === 0) {
    title = `${opener} ${subj.title}`;
  } else if (pattern === 1) {
    title = `${subj.title} — ${modifier}`;
  } else if (pattern === 2) {
    title = opener.endsWith(':')
      ? `${opener} ${subj.title}, ${modifier}`
      : `${opener} ${subj.title} — ${modifier}`;
  } else if (pattern === 3) {
    title = `${subj.title}: ${tag}`;
  } else if (pattern === 4) {
    title = opener.endsWith(':')
      ? `${opener} ${subj.title} (${sub})`
      : `${opener} ${subj.title}: ${sub}`;
  } else {
    title = `${subj.title} — ${modifier}: ${sub}`;
  }

  const capFocus = subj.focus.charAt(0).toUpperCase() + subj.focus.slice(1);
  const synopsis = `${capFocus}. ${lens}`;

  const isSponsored = category === 'patrocinado';
  return {
    id: `enr_y${year}_${category}_${s1.toString(36)}_${(s2 % 46656).toString(36)}_${(salt % 1296).toString(36)}`,
    title,
    synopsis,
    category,
    potencialEnredo: isSponsored ? 78 + (s1 % 11) : 85 + (s1 % 13),
    potencialVisual: 85 + (s2 % 13),
    potencialComunidade: isSponsored ? 76 + (s3 % 11) : 84 + (s3 % 14),
    sponsorshipBonus: isSponsored
      ? 1650000 + ((s2 >> 2) % 6) * 250000
      : s3 % 4 === 0
        ? 120000 + ((s1 >> 5) % 4) * 90000
        : 0,
    prestigeDelta: isSponsored ? -1 : s1 % 3 === 0 ? 2 : 1,
  };
}

/**
 * Helper interno para verificar se um título já foi usado (aceita Set normalizado ou títulos brutos).
 */
function isTitleAlreadyTaken(title: string, usedSet: Set<string>): boolean {
  if (usedSet.has(title)) return true;
  const norm = normalizeEnredoTitleKey(title);
  return usedSet.has(norm);
}

function markTitleTaken(title: string, usedSet: Set<string>): void {
  usedSet.add(normalizeEnredoTitleKey(title));
}

/**
 * Retorna a pauta anual INÉDITA de enredos gerados para a temporada `year`
 * (padrão: 24 opções, 4 por categoria). Elimina enredos antigos de anos anteriores
 * e exclui absolutamente TODOS os enredos escolhidos por qualquer escola do jogo.
 */
export function getSeasonalEnredoPool(
  year: number,
  schoolId: string,
  usedBySchoolIds: Set<string>,
  globalUsedTitles: Set<string>,
  seedOffset = 0,
  perCategory = 4
): EnredoOption[] {
  const result: EnredoOption[] = [];
  const usedKeysInPool = new Set<string>();

  for (const cat of ALL_CATEGORIES) {
    const chosen: EnredoOption[] = [];

    // Apenas na 1ª temporada (ou se ainda houver clássicos nunca usados/aposentados), permite até 1 curado inédito
    if (seedOffset === 0) {
      const curatedCandidates = FULL_ENREDO_BANK.filter((e) => e.category === cat)
        .filter(
          (e) =>
            !usedBySchoolIds.has(e.id) &&
            !isTitleAlreadyTaken(e.title, globalUsedTitles) &&
            !usedKeysInPool.has(normalizeEnredoTitleKey(e.title))
        )
        .sort((a, b) => {
          const ha = hashSeed(`y${year}-${schoolId}-${seedOffset * 97}-${a.id}`);
          const hb = hashSeed(`y${year}-${schoolId}-${seedOffset * 97}-${b.id}`);
          return ha - hb;
        });

      const curatedPick = curatedCandidates[0];
      if (curatedPick) {
        // Re-etiqueta o ID com o ano para garantir ciclo limpo na temporada
        const freshCurated: EnredoOption = {
          ...curatedPick,
          id: `enr_y${year}_cur_${curatedPick.id}`,
        };
        chosen.push(freshCurated);
        usedKeysInPool.add(normalizeEnredoTitleKey(freshCurated.title));
      }
    }

    // Preenche o restante (ou 100% nas renovações de pauta) com criações procedurais anuais 100% inéditas
    let salt = 1;
    while (chosen.length < perCategory && salt <= 160) {
      const dyn = makeDynamicEnredo(cat, year, seedOffset * 173 + salt * 13, schoolId);
      const normKey = normalizeEnredoTitleKey(dyn.title);
      if (
        !usedBySchoolIds.has(dyn.id) &&
        !isTitleAlreadyTaken(dyn.title, globalUsedTitles) &&
        !usedKeysInPool.has(normKey)
      ) {
        chosen.push(dyn);
        usedKeysInPool.add(normKey);
      }
      salt += 1;
    }

    result.push(...chosen);
  }

  return result;
}

/**
 * Seleciona a categoria estratégica ideal de enredo para uma escola da IA
 * com base em caixa, comunidade, prestígio, divisão e momento esportivo.
 */
function pickStrategicCpuEnredoCategory(
  school: School,
  year: number,
  index: number,
  tier = 2
): EnredoCategory {
  const seed = hashSeed(`cpu-strat-cat-${year}-${school.id}-${index}`);
  const roll = seed % 100;

  const isLowCash =
    school.budget < school.annualRevenue * 0.14 ||
    Boolean(school.financialCrisis && !school.financialCrisis.settled);
  const isTraditionalPower = school.community >= 84 || school.historicalTitles >= 3;
  const isRisingChallenger =
    school.lastSeasonMovement === 'promoted' || (tier <= 2 && school.prestige >= 74);

  if (isLowCash) {
    if (roll < 38) return 'patrocinado';
    if (roll < 56) return 'folclorico';
    if (roll < 72) return 'homenagem';
    if (roll < 86) return 'afro';
    return 'critico';
  }
  if (isTraditionalPower) {
    if (roll < 28) return 'afro';
    if (roll < 50) return 'historico';
    if (roll < 68) return 'homenagem';
    if (roll < 82) return 'folclorico';
    if (roll < 93) return 'critico';
    return 'patrocinado';
  }
  if (isRisingChallenger) {
    if (roll < 24) return 'afro';
    if (roll < 44) return 'critico';
    if (roll < 62) return 'historico';
    if (roll < 78) return 'folclorico';
    if (roll < 90) return 'homenagem';
    return 'patrocinado';
  }

  return ALL_CATEGORIES[seed % ALL_CATEGORIES.length];
}

/**
 * Gera um enredo ANUAL ESTRITAMENTE ÚNICO para uma escola (CPU ou fallback) na temporada `year`.
 * Garante 0 repetições entre todas as 103 escolas do jogo e elimina enredos de anos anteriores.
 */
export function pickUniqueCpuEnredo(
  school: School,
  year: number,
  index: number,
  globalUsedTitles: Set<string>,
  tier = 2
): EnredoOption {
  const usedBySchool = new Set((school.enredoHistory ?? []).map((h) => h.enredoId));
  const usedTitlesBySchool = new Set(
    (school.enredoHistory ?? []).map((h) => normalizeEnredoTitleKey(h.title))
  );
  const preferredCat = pickStrategicCpuEnredoCategory(school, year, index, tier);

  const isCollision = (e: EnredoOption) => {
    const key = normalizeEnredoTitleKey(e.title);
    return (
      usedBySchool.has(e.id) ||
      usedTitlesBySchool.has(key) ||
      isTitleAlreadyTaken(e.title, globalUsedTitles)
    );
  };

  // Pequena parcela (~12%) pode usar um clássico curado que NUNCA foi usado no jogo ainda
  const curatedRoll = hashSeed(`cpu-cur-${year}-${school.id}-${index}`) % 100;
  if (curatedRoll < 12) {
    const ordered = FULL_ENREDO_BANK.filter((e) => e.category === preferredCat).sort((a, b) => {
      const ha = hashSeed(`y${year * 17}-${school.id}-${index}-${a.id}`);
      const hb = hashSeed(`y${year * 17}-${school.id}-${index}-${b.id}`);
      return ha - hb;
    });
    const ideal = ordered.find((e) => !isCollision(e));
    if (ideal) {
      const annualIdeal: EnredoOption = {
        ...ideal,
        id: `enr_y${year}_cur_${ideal.id}`,
      };
      markTitleTaken(annualIdeal.title, globalUsedTitles);
      return annualIdeal;
    }
  }

  // Gera enredo procedural anual inédito na categoria estratégica preferida (até 80 tentativas)
  for (let attempt = 1; attempt <= 80; attempt++) {
    const dyn = makeDynamicEnredo(preferredCat, year, index * 31 + attempt * 17, school.id);
    if (!isCollision(dyn)) {
      markTitleTaken(dyn.title, globalUsedTitles);
      return dyn;
    }
  }

  // Se a categoria preferida esgotou na combinação de salt, varre todas as demais categorias
  for (let catShift = 1; catShift < ALL_CATEGORIES.length; catShift++) {
    const altCat = ALL_CATEGORIES[(ALL_CATEGORIES.indexOf(preferredCat) + catShift) % ALL_CATEGORIES.length];
    for (let attempt = 1; attempt <= 60; attempt++) {
      const dyn = makeDynamicEnredo(altCat, year, index * 53 + attempt * 29 + catShift * 101, school.id);
      if (!isCollision(dyn)) {
        markTitleTaken(dyn.title, globalUsedTitles);
        return dyn;
      }
    }
  }

  // Garantia matemática absoluta contra colisão mesmo após 100+ temporadas
  const baseDyn = makeDynamicEnredo(preferredCat, year, index * 109 + year * 13, school.id);
  let uniqueTitle = `${baseDyn.title} — Edição ${school.shortName} ${year}`;
  let suffix = 2;
  while (isTitleAlreadyTaken(uniqueTitle, globalUsedTitles)) {
    uniqueTitle = `${baseDyn.title} (${school.shortName} · ${year}-${suffix})`;
    suffix++;
  }
  const guaranteed: EnredoOption = {
    ...baseDyn,
    id: `enr_y${year}_u_${school.id}_${suffix}`,
    title: uniqueTitle,
  };
  markTitleTaken(guaranteed.title, globalUsedTitles);
  return guaranteed;
}

const REAL_COMPOSERS_RJ = [
  'Cláudio Russo', 'André Diniz', 'Samir Trindade', 'Moacyr Luz', 'Fred Camacho',
  'Marcelinho Moreira', 'Júnior Fionda', 'Diego Nicolau', 'Lequinho', 'Gustavo Clarão',
  'Dudu Nobre', 'Diogo Nogueira', 'Xande de Pilares', 'Thiago Meiners', 'Gabriel Simões',
  'Rafael Gigante', 'Márcio André', 'Igor Federal', 'Paulo César Feital', 'Mauro Naval',
  'Toninho Geraes', 'Beto Savalla', 'Rodrigo Medeiros', 'Lucas Donato', 'Danilo Garcia',
  'Jefinho Rodrigues', 'Arlindinho', 'Pretinho da Serrinha', 'Me Leva', 'Tem-Tem Jr.',
];

const REAL_COMPOSERS_SP = [
  'Turko', 'Aquiles da Vila', 'Rafael Souza', 'Fábio Souza', 'Biro-Biro',
  'Gui Cruz', 'Vitor Gabriel', 'Imperial', 'Armênio Poesia', 'Rodrigo Atração',
  'Luciano Rosa', 'Lucas Mascarenhas', 'Diego Nicolau', 'Márcio André', 'Sukata',
  'Cláudio Russo', 'André Diniz', 'Vaguinho', 'Jairo Roizen', 'Marcelinho Santos',
  'Darlan Alves', 'Silas Augusto', 'Zé Paulo', 'Fredy Vianna', 'Kadu',
];

function buildDynamicSambaExcerpt(
  enredo: EnredoOption | null | undefined,
  archIdx: number,
  seed: number
): string {
  const shortTitle = enredo?.title
    ? enredo.title.split('—')[0].split(':')[0].trim().slice(0, 42)
    : 'a nossa história';
  const cat = enredo?.category ?? 'historico';

  const openersByCat: Record<string, string[]> = {
    afro: [
      `Atabaque chamou, ecoou o agogô / Em "${shortTitle}" a raiz despertou`,
      `Salve o axé que ilumina o meu chão / "${shortTitle}" é fé e proteção`,
      `Toca o tambor pra saudar o ancestral / A força preta brilha neste carnaval`,
    ],
    historico: [
      `Abre os livros do tempo, vem ver reluzir / "${shortTitle}" faz a história ressurgir`,
      `Ecoa na avenida o canto da memória / "${shortTitle}" eternizado em nossa glória`,
      `Do passado grandioso brota a inspiração / Meu pavilhão reescreve a nação`,
    ],
    homenagem: [
      `Bate na palma da mão pra aplaudir / "${shortTitle}" hoje a pista é pra ti`,
      `Estrela eterna que o povo consagrou / Em cada verso o nosso grito de amor`,
      `Hoje a arquibancada chora de emoção / Homenageando um gigante de coração`,
    ],
    critico: [
      `Levanta a voz que ninguém vai nos calar / "${shortTitle}" é o grito neste lugar`,
      `Põe o dedo na ferida, faz o povo despertar / A favela e o asfalto vêm reivindicar`,
      `Sem mordaça na avenida o samba é resistência / Nossa escola canta a luta com consciência`,
    ],
    patrocinado: [
      `Viaja comigo num sonho sem igual / "${shortTitle}" colore o carnaval`,
      `Da terra fértil nasce a prosperidade / O meu cortejo espalha felicidade`,
      `Ergue a taça, celebra o novo amanhecer / "${shortTitle}" faz o mundo acontecer`,
    ],
    folclorico: [
      `Na roda da lenda o mistério encantou / "${shortTitle}" o Brasil inteiro cantou`,
      `É festa de rua, é magia popular / Do norte ao sul meu pavilhão vai encantar`,
      `Bate o pandeiro, gira a saia no salão / A cultura do povo explode em comunhão`,
    ],
  };

  const closers = [
    'Rufa o surdo de primeira, faz o chão estremecer / Meu manto sagrado nasceu pra vencer!',
    'Explode, bateria, no compasso da paixão / Hoje a comunidade canta de coração!',
    'Abre-alas que o cortejo vai passar / Até o dia clarear neste altar!',
    'Ôôô, levanta a bandeira, arrepia a multidão / Na apoteose ecoa o grito de campeão!',
  ];

  const pool = openersByCat[cat] ?? openersByCat.historico;
  const line1 = pool[(seed + archIdx) % pool.length];
  const line2 = closers[(seed + archIdx * 2) % closers.length];
  return `${line1} / ${line2}`;
}

export function generateSambaCandidates(
  schoolId: string,
  year: number,
  community: number,
  tier: number,
  seedOffset = 0,
  enredo?: EnredoOption | null
): SambaCandidate[] {
  const hash = (str: string) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  };

  const isSP = schoolId.startsWith('sp_');
  const pool = isSP ? REAL_COMPOSERS_SP : REAL_COMPOSERS_RJ;

  const baseScale = Math.max(0.08, 1 / Math.pow(2.1, tier - 1));
  const archetypes = [
    { label: 'Parceria Tradicional da Ala', melodiaBias: 4, letraBias: 5, costMult: 1.0, empBias: 4 },
    { label: 'Samba de Explosão / Refrão Chiclete', melodiaBias: 7, letraBias: -1, costMult: 1.42, empBias: 8 },
    { label: 'Parceria Poética / Narrativa', melodiaBias: 2, letraBias: 9, costMult: 0.72, empBias: 0 },
    { label: 'Nova Geração da Quadra', melodiaBias: 5, letraBias: 4, costMult: 0.58, empBias: 5 },
  ];

  const usedComposers = new Set<string>();

  return archetypes.map((arch, idx) => {
    const s = hash(`${schoolId}-${year}-${idx}-${seedOffset}-${enredo?.id ?? ''}`);
    const picked: string[] = [];
    let cursor = s % pool.length;
    for (let k = 0; k < 3; k++) {
      let guard = 0;
      while (usedComposers.has(pool[cursor]) && guard < pool.length) {
        cursor = (cursor + 3) % pool.length;
        guard++;
      }
      picked.push(pool[cursor]);
      usedComposers.add(pool[cursor]);
      cursor = (cursor + 5 + idx) % pool.length;
    }

    const base = Math.min(93, Math.max(66, Math.round(community * 0.82 + 12 - (tier - 1) * 3)));
    const clamp = (v: number) => Math.max(60, Math.min(99, v));

    const melodia = clamp(base + arch.melodiaBias + ((s % 9) - 4));
    const letra = clamp(base + arch.letraBias + (((s >> 4) % 9) - 4));
    const empolgacaoQuadra = clamp(base + arch.empBias + (((s >> 6) % 9) - 4));
    const custoApoio = Math.round((115000 + (s % 80000)) * baseScale * arch.costMult / 1000) * 1000;

    return {
      id: `samba_${schoolId}_${year}_${idx}_${seedOffset}`,
      composers: `${picked.join(', ')} e cia. (${arch.label})`,
      excerpt: buildDynamicSambaExcerpt(enredo, idx, s),
      melodia,
      letra,
      custoApoio,
      empolgacaoQuadra,
    };
  });
}

export function scaleEnredoBonus(enredo: EnredoOption, tier: number): number {
  if (enredo.sponsorshipBonus <= 0) return 0;
  const factor = Math.max(0.06, 1 / Math.pow(2.15, tier - 1));
  return Math.round((enredo.sponsorshipBonus * factor) / 1000) * 1000;
}

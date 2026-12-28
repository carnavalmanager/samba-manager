/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EnredoCategory, EnredoOption, SambaCandidate, School } from '../types/carnaval';
import {
  DISTINCT_ENREDO_SUBTYPES,
  MEGA_ENREDO_GRAMMAR,
  TOTAL_CORE_SUBJECTS,
} from './enredoMegaGrammar';

export { DISTINCT_ENREDO_SUBTYPES, TOTAL_CORE_SUBJECTS };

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

/**
 * Total exato de combinações únicas de TÍTULOS de enredo produzíveis pelo gerador combinatório
 * multi-eixo (> 1 bilhão de temas distintos) somado ao banco curado de clássicos.
 */
export const TOTAL_POSSIBLE_ENREDOS: number =
  FULL_ENREDO_BANK.length +
  ALL_CATEGORIES.reduce((sum, cat) => {
    const g = MEGA_ENREDO_GRAMMAR[cat];
    const O = g.openers.length;
    const S = g.subjects.length;
    const M = g.motifs.length;
    const H = g.horizons.length;
    const T = g.subtitles.length;
    return (
      sum +
      O * S +
      S * H +
      O * S * M +
      O * S * M * H +
      S * M * H * T +
      O * S * M * H * T
    );
  }, 0);

/** Formatação amigável para UI (ex.: "1,23 bilhão+") */
export function formatHugeEnredoCount(count = TOTAL_POSSIBLE_ENREDOS): string {
  if (count >= 1_000_000_000) {
    return `${(count / 1_000_000_000).toFixed(2).replace('.', ',')} bilhão+`;
  }
  return count.toLocaleString('pt-BR');
}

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
 * Coleta globalmente TODOS os títulos de enredos já usados no ano atual (em TODAS as escolas
 * de todas as divisões RJ + SP) somados a TODO o histórico de temporadas passadas de cada escola
 * e ao registro permanente de títulos aposentados.
 */
export function collectGlobalUsedEnredoKeys(
  schools: Record<string, School>,
  retiredEnredoTitles?: string[],
  excludeSchoolId?: string | null
): Set<string> {
  const used = new Set<string>();
  if (retiredEnredoTitles) {
    for (const raw of retiredEnredoTitles) {
      if (raw) {
        const key = normalizeEnredoTitleKey(raw);
        if (key) used.add(key);
      }
    }
  }
  for (const s of Object.values(schools)) {
    if (s.id !== excludeSchoolId && s.preparation?.enredo?.title) {
      const key = normalizeEnredoTitleKey(s.preparation.enredo.title);
      if (key) used.add(key);
    }
    // Varre TODO o histórico da agremiação (sem truncar!) para impedir reaproveitamento de temas antigos
    if (s.enredoHistory && s.enredoHistory.length > 0) {
      for (const h of s.enredoHistory) {
        if (h.title) {
          const key = normalizeEnredoTitleKey(h.title);
          if (key) used.add(key);
        }
      }
    }
  }
  return used;
}

/**
 * Coleta os eixos temáticos centrais (`subjectKey`) já em uso na temporada atual entre todas as escolas
 * e os aposentados da temporada anterior para promover rotatividade real de assuntos.
 */
export function collectGlobalUsedSubjectKeys(
  schools: Record<string, School>,
  retiredSubjectKeys?: string[],
  excludeSchoolId?: string | null
): { activeThisSeason: Set<string>; recentRetired: Set<string> } {
  const activeThisSeason = new Set<string>();
  const recentRetired = new Set<string>();

  if (retiredSubjectKeys) {
    for (const k of retiredSubjectKeys) {
      if (k) recentRetired.add(k);
    }
  }

  for (const s of Object.values(schools)) {
    if (s.id !== excludeSchoolId && s.preparation?.enredo?.subjectKey) {
      activeThisSeason.add(s.preparation.enredo.subjectKey);
    }
  }

  return { activeThisSeason, recentRetired };
}

/**
 * Conta quantas escolas da mesma divisão já escolheram cada categoria de enredo na temporada atual.
 * Usado pela IA competitiva e pelo painel do jogador para evitar saturação e buscar originalidade.
 */
export function getDivisionEnredoCategoryCounts(
  schools: Record<string, School>,
  divisionId: string,
  excludeSchoolId?: string | null
): { counts: Record<EnredoCategory, number>; totalAssigned: number; divisionSize: number } {
  const counts: Record<EnredoCategory, number> = {
    afro: 0,
    historico: 0,
    homenagem: 0,
    critico: 0,
    folclorico: 0,
    patrocinado: 0,
  };
  let totalAssigned = 0;
  let divisionSize = 0;
  for (const s of Object.values(schools)) {
    if (s.divisionId !== divisionId) continue;
    divisionSize++;
    if (s.id === excludeSchoolId) continue;
    const cat = s.preparation?.enredo?.category;
    if (cat && counts[cat] !== undefined) {
      counts[cat]++;
      totalAssigned++;
    }
  }
  return { counts, totalAssigned, divisionSize };
}

/**
 * Gera a lista permanente de títulos aposentados na virada do ano (até 15.000 entradas,
 * cobrindo mais de 100 temporadas inteiras de 141 escolas sem jamais reciclar um tema antigo).
 */
export function buildNextRetiredEnredoTitles(
  previousRetired: string[] | undefined,
  schools: Record<string, School>,
  maxEntries = 15_000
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

  for (const s of Object.values(schools)) {
    pushKey(s.preparation?.enredo?.title);
    if (s.enredoHistory) {
      for (const h of s.enredoHistory) {
        pushKey(h.title);
      }
    }
  }
  if (previousRetired) {
    for (const oldKey of previousRetired) {
      pushKey(oldKey);
      if (ordered.length >= maxEntries) break;
    }
  }
  return ordered.slice(0, maxEntries);
}

/**
 * Gera a janela rotativa dos eixos temáticos (`subjectKey`) da temporada recém-encerrada
 * (~150 eixos em descanso imediato, mantendo sempre ~150 eixos frescos disponíveis no ano seguinte).
 */
export function buildNextRetiredSubjectKeys(
  previousRetired: string[] | undefined,
  schools: Record<string, School>,
  maxEntries = 150
): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();

  const push = (key: string | undefined) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    ordered.push(key);
  };

  for (const s of Object.values(schools)) {
    push(s.preparation?.enredo?.subjectKey);
  }
  if (previousRetired && ordered.length < maxEntries) {
    for (const old of previousRetired) {
      push(old);
      if (ordered.length >= maxEntries) break;
    }
  }
  return ordered.slice(0, maxEntries);
}

function joinOpenerAndSubject(opener: string, subjectTitle: string): string {
  const trimmed = opener.trim();
  const safeSubject =
    trimmed.endsWith(':') && subjectTitle.includes(':')
      ? subjectTitle.replace(/:\s*/, ', ')
      : subjectTitle;
  return `${trimmed} ${safeSubject}`;
}

function makeDynamicEnredo(
  category: EnredoCategory,
  year: number,
  salt: number,
  schoolKey = '',
  forcedSubjectIndex?: number
): EnredoOption {
  const g = MEGA_ENREDO_GRAMMAR[category];
  // 5 hashes independentes garantindo cobertura uniforme dos > 1,2 bilhão de estados
  const h1 = hashSeed(`mega1-y${year * 13}-${category}-${schoolKey}-${salt * 19}`);
  const h2 = hashSeed(`mega2-${salt * 37}-y${year * 17}-${category}-${schoolKey}`);
  const h3 = hashSeed(`mega3-${schoolKey}-${year * 23}-${salt * 43}-${category}`);
  const h4 = hashSeed(`mega4-${year * 29}-${salt * 59}-${schoolKey}-${category}`);
  const h5 = hashSeed(`mega5-${category}-${salt * 71}-${year * 41}-${schoolKey}`);

  const opener = g.openers[h1 % g.openers.length];
  const subjIdx =
    forcedSubjectIndex !== undefined
      ? Math.abs(forcedSubjectIndex) % g.subjects.length
      : h2 % g.subjects.length;
  const subj = g.subjects[subjIdx];
  const motif = g.motifs[h3 % g.motifs.length];
  const horizon = g.horizons[h4 % g.horizons.length];
  const subtitle = g.subtitles[h5 % g.subtitles.length];
  const lens = g.lenses[(h2 + h5) % g.lenses.length];

  // Distribuição equilibrada entre títulos curtos icônicos e grandes títulos poéticos de passarela
  const patternRoll = (h1 >> 4) % 10;
  let title: string;
  if (patternRoll === 0) {
    title = joinOpenerAndSubject(opener, subj.title);
  } else if (patternRoll === 1) {
    title = `${subj.title} — ${horizon}`;
  } else if (patternRoll === 2 || patternRoll === 3) {
    title = `${joinOpenerAndSubject(opener, subj.title)} ${motif}`;
  } else if (patternRoll === 4 || patternRoll === 5) {
    title = `${joinOpenerAndSubject(opener, subj.title)} ${motif}, ${horizon}`;
  } else if (patternRoll === 6 || patternRoll === 7) {
    title = `${subj.title} ${motif}, ${horizon} — ${subtitle}`;
  } else {
    title = `${joinOpenerAndSubject(opener, subj.title)} ${motif}, ${horizon} — ${subtitle}`;
  }

  const capFocus = subj.focus.charAt(0).toUpperCase() + subj.focus.slice(1);
  const synopsis = `${capFocus}. ${lens}`;

  const isSponsored = category === 'patrocinado';
  return {
    id: `enr_y${year}_${category}_${h1.toString(36)}_${(h2 % 46656).toString(36)}_${(h5 % 46656).toString(36)}_${(salt % 1296).toString(36)}`,
    title,
    synopsis,
    category,
    subType: subj.subType,
    subjectKey: subj.key,
    potencialEnredo: isSponsored ? 78 + (h1 % 11) : 85 + (h1 % 13),
    potencialVisual: 85 + (h2 % 13),
    potencialComunidade: isSponsored ? 76 + (h3 % 11) : 84 + (h3 % 14),
    sponsorshipBonus: isSponsored
      ? 1650000 + ((h2 >> 2) % 6) * 250000
      : h3 % 4 === 0
        ? 120000 + ((h1 >> 5) % 4) * 90000
        : 0,
    prestigeDelta: isSponsored ? -1 : h1 % 3 === 0 ? 2 : 1,
  };
}

/**
 * Verifica se um título já foi usado (aceita Set normalizado ou títulos brutos).
 */
export function isTitleAlreadyTaken(title: string, usedSet: Set<string>): boolean {
  if (!title.trim()) return false;
  if (usedSet.has(title)) return true;
  const norm = normalizeEnredoTitleKey(title);
  return norm.length > 0 && usedSet.has(norm);
}

function markTitleTaken(title: string, usedSet: Set<string>): void {
  const norm = normalizeEnredoTitleKey(title);
  if (norm) usedSet.add(norm);
}

/**
 * Retorna a pauta anual INÉDITA de enredos gerados para a temporada `year`
 * (padrão: 24 opções, 4 por categoria). Elimina enredos antigos de anos anteriores,
 * bloqueia 100% dos títulos usados por qualquer outra escola do jogo e prioriza
 * eixos temáticos (`subjectKey`) frescos que ainda não apareceram no Carnaval atual.
 */
export function getSeasonalEnredoPool(
  year: number,
  schoolId: string,
  usedBySchoolIds: Set<string>,
  globalUsedTitles: Set<string>,
  seedOffset = 0,
  perCategory = 4,
  usedSubjectContext?: { activeThisSeason: Set<string>; recentRetired: Set<string> }
): EnredoOption[] {
  const result: EnredoOption[] = [];
  const usedKeysInPool = new Set<string>();
  const usedSubjectsInPool = new Set<string>();

  for (const cat of ALL_CATEGORIES) {
    const chosen: EnredoOption[] = [];
    const g = MEGA_ENREDO_GRAMMAR[cat];

    // Apenas na 1ª carga da temporada inaugural (se ainda houver clássico nunca aposentado), inclui até 1 clássico
    if (seedOffset === 0 && year === 2027) {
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
        const freshCurated: EnredoOption = {
          ...curatedPick,
          id: `enr_y${year}_cur_${curatedPick.id}`,
          subType: curatedPick.subType ?? 'Clássico Inédito',
        };
        chosen.push(freshCurated);
        usedKeysInPool.add(normalizeEnredoTitleKey(freshCurated.title));
      }
    }

    const startIdx =
      hashSeed(`pool-start-${year}-${schoolId}-${cat}-${seedOffset}`) % g.subjects.length;
    for (let pass = 0; pass < 3 && chosen.length < perCategory; pass++) {
      for (let step = 0; step < g.subjects.length && chosen.length < perCategory; step++) {
        const subjIdx = (startIdx + step * 7) % g.subjects.length;
        const subj = g.subjects[subjIdx];
        if (usedSubjectsInPool.has(subj.key)) continue;
        if (
          pass === 0 &&
          (usedSubjectContext?.activeThisSeason.has(subj.key) ||
            usedSubjectContext?.recentRetired.has(subj.key))
        ) {
          continue;
        }
        if (pass === 1 && usedSubjectContext?.activeThisSeason.has(subj.key)) {
          continue;
        }

        for (let attempt = 1; attempt <= 6; attempt++) {
          const salt = seedOffset * 197 + step * 29 + attempt * 13 + pass * 1009;
          const dyn = makeDynamicEnredo(cat, year, salt, schoolId, subjIdx);
          const normKey = normalizeEnredoTitleKey(dyn.title);
          if (
            !usedBySchoolIds.has(dyn.id) &&
            !isTitleAlreadyTaken(dyn.title, globalUsedTitles) &&
            !usedKeysInPool.has(normKey)
          ) {
            chosen.push(dyn);
            usedKeysInPool.add(normKey);
            usedSubjectsInPool.add(subj.key);
            break;
          }
        }
      }
    }

    result.push(...chosen);
  }

  return result;
}

/**
 * Seleciona a categoria estratégica ideal de enredo para uma escola da IA
 * com dinâmica viva, realista e competitiva:
 * - Evita repetir a própria categoria das 2 últimas temporadas (rotatividade da escola)
 * - Monitora a distribuição da própria divisão para fugir de saturação temática e buscar bônus de originalidade
 * - Considera caixa/crise, identidade cultural da escola, prestígio e momento competitivo
 */
function pickStrategicCpuEnredoCategory(
  school: School,
  year: number,
  index: number,
  tier = 2,
  divisionCatCounts?: Record<EnredoCategory, number>,
  divisionSize = 12
): EnredoCategory {
  const seed = hashSeed(`cpu-strat-cat-${year}-${school.id}-${index}`);
  const isLowCash =
    school.budget < school.annualRevenue * 0.14 ||
    Boolean(school.financialCrisis && !school.financialCrisis.settled);
  const isTraditionalPower = school.community >= 84 || school.historicalTitles >= 3;
  const isRisingChallenger =
    school.lastSeasonMovement === 'promoted' || (tier <= 2 && school.prestige >= 74);

  const lastCat = school.enredoHistory?.[0]?.category;
  const prevCat = school.enredoHistory?.[1]?.category;

  const weights: Record<EnredoCategory, number> = {
    afro: isTraditionalPower ? 28 : isRisingChallenger ? 24 : 20,
    historico: isTraditionalPower ? 24 : isRisingChallenger ? 20 : 18,
    homenagem: isTraditionalPower ? 20 : 18,
    critico: isRisingChallenger ? 22 : isTraditionalPower ? 14 : 16,
    folclorico: 18,
    patrocinado: isLowCash ? 42 : isTraditionalPower ? 8 : 13,
  };

  // Onda cultural anual que rotaciona tendências a cada Carnaval
  const waveCats: EnredoCategory[] = ['afro', 'historico', 'homenagem', 'folclorico', 'critico'];
  const annualWaveCat = waveCats[hashSeed(`wave-cat-${year}`) % waveCats.length];
  weights[annualWaveCat] += 6;

  // Rotatividade própria da escola: evita repetir a mesma categoria do último ano e suavemente de 2 anos atrás
  if (lastCat && !(lastCat === 'patrocinado' && isLowCash)) {
    weights[lastCat] = Math.max(2, Math.round(weights[lastCat] * 0.18));
  }
  if (prevCat && prevCat !== lastCat) {
    weights[prevCat] = Math.max(4, Math.round(weights[prevCat] * 0.55));
  }

  // Competitividade anti-saturação na divisão: escolas fogem de categorias superlotadas no grupo
  if (divisionCatCounts && divisionSize > 0) {
    const idealPerCat = Math.max(1, divisionSize / 5);
    for (const cat of ALL_CATEGORIES) {
      const count = divisionCatCounts[cat] ?? 0;
      if (count === 0) {
        weights[cat] = Math.round(weights[cat] * 1.28);
      } else if (count >= Math.ceil(idealPerCat * 1.35)) {
        weights[cat] = Math.max(2, Math.round(weights[cat] * 0.35));
      } else if (count >= Math.ceil(idealPerCat)) {
        weights[cat] = Math.max(3, Math.round(weights[cat] * 0.65));
      }
    }
  }

  const totalWeight = ALL_CATEGORIES.reduce((acc, c) => acc + Math.max(1, weights[c]), 0);
  let cursor = seed % totalWeight;
  for (const cat of ALL_CATEGORIES) {
    cursor -= Math.max(1, weights[cat]);
    if (cursor < 0) return cat;
  }
  return ALL_CATEGORIES[seed % ALL_CATEGORIES.length];
}

export interface EnredoRotationContext {
  activeSubjectKeys?: Set<string>;
  retiredSubjectKeys?: Set<string>;
  divisionCategoryCounts?: Record<EnredoCategory, number>;
  divisionSize?: number;
}

/**
 * Gera um enredo ANUAL ESTRITAMENTE ÚNICO para uma escola (CPU ou fallback) na temporada `year`.
 * Garante:
 * - 0 repetições de título entre TODAS as 141 escolas do jogo e TODOS os anos anteriores
 * - 0 colisão de eixo temático (`subjectKey`) entre escolas na mesma temporada (300 eixos > 141 escolas)
 * - Descanso automático dos eixos usados na temporada anterior + anti-saturação por divisão
 */
export function pickUniqueCpuEnredo(
  school: School,
  year: number,
  index: number,
  globalUsedTitles: Set<string>,
  tier = 2,
  rotationContext?: EnredoRotationContext
): EnredoOption {
  const usedBySchool = new Set((school.enredoHistory ?? []).map((h) => h.enredoId));
  const usedTitlesBySchool = new Set(
    (school.enredoHistory ?? []).map((h) => normalizeEnredoTitleKey(h.title))
  );
  const preferredCat = pickStrategicCpuEnredoCategory(
    school,
    year,
    index,
    tier,
    rotationContext?.divisionCategoryCounts,
    rotationContext?.divisionSize ?? 12
  );

  const isTitleCollision = (e: EnredoOption) => {
    const key = normalizeEnredoTitleKey(e.title);
    return (
      usedBySchool.has(e.id) ||
      usedTitlesBySchool.has(key) ||
      isTitleAlreadyTaken(e.title, globalUsedTitles)
    );
  };

  const commitPick = (picked: EnredoOption): EnredoOption => {
    markTitleTaken(picked.title, globalUsedTitles);
    if (picked.subjectKey && rotationContext?.activeSubjectKeys) {
      rotationContext.activeSubjectKeys.add(picked.subjectKey);
    }
    if (rotationContext?.divisionCategoryCounts) {
      rotationContext.divisionCategoryCounts[picked.category] =
        (rotationContext.divisionCategoryCounts[picked.category] ?? 0) + 1;
    }
    return picked;
  };

  // Pequena parcela (~8% apenas nas 2 primeiras temporadas) pode estrear um clássico curado 100% inédito
  const curatedRoll = hashSeed(`cpu-cur-${year}-${school.id}-${index}`) % 100;
  if (year <= 2028 && curatedRoll < 8) {
    const ordered = FULL_ENREDO_BANK.filter((e) => e.category === preferredCat).sort((a, b) => {
      const ha = hashSeed(`y${year * 17}-${school.id}-${index}-${a.id}`);
      const hb = hashSeed(`y${year * 17}-${school.id}-${index}-${b.id}`);
      return ha - hb;
    });
    const ideal = ordered.find((e) => !isTitleCollision(e));
    if (ideal) {
      return commitPick({
        ...ideal,
        id: `enr_y${year}_cur_${ideal.id}`,
        subType: ideal.subType ?? 'Clássico Inédito',
      });
    }
  }

  const catOrder: EnredoCategory[] = [
    preferredCat,
    ...ALL_CATEGORIES.filter((c) => c !== preferredCat),
  ];

  // Passada 0: exige eixo temático NEM usado este ano NEM usado na temporada passada
  // Passada 1: exige eixo temático NÃO usado este ano (141 assuntos 100% distintos no mesmo Carnaval!)
  // Passada 2: fallback relaxado de eixo, mantendo 0 colisão de título
  for (let pass = 0; pass < 3; pass++) {
    for (let catIdx = 0; catIdx < catOrder.length; catIdx++) {
      const cat = catOrder[catIdx];
      const g = MEGA_ENREDO_GRAMMAR[cat];
      const startSubj =
        hashSeed(`cpu-subj-${year}-${school.id}-${index}-${cat}-${pass}`) % g.subjects.length;

      for (let step = 0; step < g.subjects.length; step++) {
        const subjIdx = (startSubj + step * 11) % g.subjects.length;
        const subj = g.subjects[subjIdx];

        if (pass === 0) {
          if (
            rotationContext?.activeSubjectKeys?.has(subj.key) ||
            rotationContext?.retiredSubjectKeys?.has(subj.key)
          ) {
            continue;
          }
        } else if (pass === 1) {
          if (rotationContext?.activeSubjectKeys?.has(subj.key)) {
            continue;
          }
        }

        for (let attempt = 1; attempt <= 12; attempt++) {
          const salt = index * 53 + attempt * 29 + step * 17 + catIdx * 101 + pass * 1597;
          const dyn = makeDynamicEnredo(cat, year, salt, school.id, subjIdx);
          if (!isTitleCollision(dyn)) {
            return commitPick(dyn);
          }
        }
      }
    }
  }

  // Garantia matemática absoluta contra colisão mesmo após 1.000+ temporadas
  const baseDyn = makeDynamicEnredo(preferredCat, year, index * 109 + year * 13, school.id);
  let uniqueTitle = `${baseDyn.title} — Crônica ${school.shortName} ${year}`;
  let suffix = 2;
  while (isTitleAlreadyTaken(uniqueTitle, globalUsedTitles)) {
    uniqueTitle = `${baseDyn.title} (${school.shortName} · ${year}-${suffix})`;
    suffix++;
  }
  return commitPick({
    ...baseDyn,
    id: `enr_y${year}_u_${school.id}_${suffix}`,
    title: uniqueTitle,
  });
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

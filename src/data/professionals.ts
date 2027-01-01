/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_STAFF_ROLES,
  CityId,
  Division,
  Professional,
  School,
  StaffAttributes,
  StaffRole,
} from '../types/carnaval';
import { INITIAL_DIVISIONS } from './leagues';
import {
  LOWER_DIVISION_REAL_FREE_AGENTS,
  LOWER_DIVISION_REAL_ROSTERS,
} from './lowerDivisionProfessionals';

interface NotableSeed {
  id: string;
  name: string;
  role: StaffRole;
  cityOrigin: CityId;
  overall: number;
  age: number;
  schoolId: string | null;
  affinitySchoolIds: string[];
  isHistorical?: boolean;
  exclusiveSchoolId?: string;
  fixedRetirementYear?: number;
  careerStartYear?: number;
  bio: string;
}

const NOTABLE_PROFESSIONALS: NotableSeed[] = [
  // =========================================================================
  // CARNAVALESCOS — RJ GRUPO ESPECIAL 2026 (12/12) + SÉRIE OURO + LENDAS
  // =========================================================================
  {
    id: 'pro_leandro_vieira',
    name: 'Leandro Vieira',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 96,
    age: 42,
    schoolId: 'rj_imperatriz',
    affinitySchoolIds: ['rj_imperatriz', 'rj_mangueira'],
    bio: 'Tricampeão do Grupo Especial carioca, famoso pela leitura plástica popular, cores vibrantes e clareza de enredo.',
  },
  {
    id: 'pro_tarcisio_zanon',
    name: 'Tarcísio Zanon',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 96,
    age: 39,
    schoolId: 'rj_viradouro',
    affinitySchoolIds: ['rj_viradouro', 'rj_estacio'],
    bio: 'Multicampeão com a Viradouro, referência em acabamento impecável, narrativa afro-brasileira e grandiosidade cênica.',
  },
  {
    id: 'pro_haddad_bora',
    name: 'Gabriel Haddad & Leonardo Bora',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 94,
    age: 37,
    schoolId: 'rj_vila_isabel',
    affinitySchoolIds: ['rj_vila_isabel', 'rj_grande_rio', 'rj_cubango'],
    bio: 'Dupla campeã no Especial, assumiu a Vila Isabel para 2026 com pesquisa profunda e esculturas de altíssimo impacto.',
  },
  {
    id: 'pro_antonio_gonzaga',
    name: 'Antônio Gonzaga',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 91,
    age: 37,
    schoolId: 'rj_grande_rio',
    affinitySchoolIds: ['rj_grande_rio', 'rj_portela'],
    bio: 'Assumiu o comando plástico da Grande Rio em 2026 após trabalho elogiado na Portela.',
  },
  {
    id: 'pro_joao_vitor',
    name: 'João Vitor Araújo',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 94,
    age: 44,
    schoolId: 'rj_beija_flor',
    affinitySchoolIds: ['rj_beija_flor', 'rj_tuiuti', 'rj_unidos_tijuca'],
    bio: 'Campeão em Nilópolis em 2025, arquiteto de desfiles luxuosos, emotivos e de forte assinatura visual.',
  },
  {
    id: 'pro_jorge_silveira',
    name: 'Jorge Silveira',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 92,
    age: 46,
    schoolId: 'rj_salgueiro',
    affinitySchoolIds: ['rj_salgueiro', 'sp_mocidade_alegre', 'sp_dragoes_real'],
    bio: 'Bicampeão em SP e destaque no Salgueiro, une rigor técnico, acabamento de luxo e forte leitura de avenida.',
  },
  {
    id: 'pro_sidnei_franca',
    name: 'Sidnei França',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 93,
    age: 46,
    schoolId: 'rj_mangueira',
    affinitySchoolIds: ['rj_mangueira', 'sp_mocidade_alegre', 'sp_aguia_ouro', 'sp_vai_vai'],
    bio: 'Vencedor em São Paulo e comandante plástico da Mangueira, reconhecido pelo enredo autoral e luxo de acabamento.',
  },
  {
    id: 'pro_andre_rodrigues',
    name: 'André Rodrigues',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 90,
    age: 38,
    schoolId: 'rj_portela',
    affinitySchoolIds: ['rj_portela', 'rj_tuiuti'],
    bio: 'Em voo solo na Portela em 2026, elogiado pela força narrativa e sensibilidade nas fantasias.',
  },
  {
    id: 'pro_renato_lage',
    name: 'Renato Lage',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 92,
    age: 77,
    schoolId: 'rj_tuiuti',
    affinitySchoolIds: ['rj_tuiuti', 'rj_mocidade', 'rj_salgueiro', 'rj_portela'],
    bio: 'Ícone do carnaval futurista e hi-tech, multicampeão; reforço de peso do Paraíso do Tuiuti para 2027.',
  },
  {
    id: 'pro_edson_pereira',
    name: 'Edson Pereira',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 89,
    age: 52,
    schoolId: 'rj_uniao_marica',
    affinitySchoolIds: ['rj_uniao_marica', 'rj_unidos_tijuca', 'rj_salgueiro'],
    bio: 'Especialista em alegorias monumentais; lidera a estreia da União de Maricá no Especial 2027.',
  },
  {
    id: 'pro_jack_vasconcelos',
    name: 'Jack Vasconcelos',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 89,
    age: 49,
    schoolId: null,
    affinitySchoolIds: ['rj_tuiuti', 'rj_mocidade'],
    bio: 'Autor de desfiles críticos inesquecíveis, referência em custo-benefício e mensagem social.',
  },
  {
    id: 'pro_tiago_martins',
    name: 'Tiago Martins',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 84,
    age: 37,
    schoolId: 'rj_niteroi',
    affinitySchoolIds: ['rj_niteroi', 'rj_mocidade', 'rj_sao_clemente'],
    bio: 'Campeão da Série Ouro 2025, comandou a estreia da Acadêmicos de Niterói no Grupo Especial.',
  },
  {
    id: 'pro_mauro_quintaes',
    name: 'Mauro Quintaes',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 84,
    age: 58,
    schoolId: 'rj_porto_pedra',
    affinitySchoolIds: ['rj_porto_pedra', 'rj_salgueiro', 'rj_mangueira'],
    bio: 'Experiente carnavalesco campeão na Série Ouro e com passagens marcantes pelo Especial.',
  },
  {
    id: 'pro_marcus_ferreira',
    name: 'Marcus Ferreira',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 86,
    age: 41,
    schoolId: 'rj_estacio',
    affinitySchoolIds: ['rj_estacio', 'rj_mocidade', 'rj_upm'],
    bio: 'Campeão do Especial pela Viradouro (2020), artista de traço contemporâneo e acabamento refinado.',
  },
  {
    id: 'pro_paulo_barros',
    name: 'Paulo Barros',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 92,
    age: 64,
    schoolId: null,
    affinitySchoolIds: ['rj_unidos_tijuca', 'rj_portela', 'rj_vila_isabel'],
    bio: 'Revolucionário da Sapucaí, livre no mercado em 2026. Célebre por alegorias humanas e efeitos teatrais.',
  },
  {
    id: 'pro_alex_souza',
    name: 'Alex de Souza',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 85,
    age: 55,
    schoolId: null,
    affinitySchoolIds: ['rj_salgueiro', 'rj_vila_isabel', 'rj_uniao_ilha'],
    bio: 'Carnavalesco clássico de excelente acabamento e rigor histórico.',
  },
  // (Removidos nomes já falecidos para manter o mercado 2027 apenas com profissionais vivos)

  // =========================================================================
  // CARNAVALESCOS — SP GRUPO ESPECIAL 2026 (14/14) + ACESSO
  // =========================================================================
  {
    id: 'pro_caio_araujo',
    name: 'Caio Araújo',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 94,
    age: 35,
    schoolId: 'sp_mocidade_alegre',
    affinitySchoolIds: ['sp_mocidade_alegre'],
    bio: 'Cérebro plástico da Morada do Samba, combina inventividade, leitura límpida e fantasia de altíssimo padrão.',
  },
  {
    id: 'pro_jorge_freitas',
    name: 'Jorge Freitas',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 94,
    age: 64,
    schoolId: 'sp_dragoes_real',
    affinitySchoolIds: ['sp_dragoes_real', 'sp_mancha_verde', 'sp_rosas_ouro', 'sp_imperio_cv'],
    bio: 'Um dos maiores campeões do Anhembi. Especialista em alegorias grandiosas e leitura cristalina de enredo.',
  },
  {
    id: 'pro_wagner_santos',
    name: 'Wagner Santos',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 89,
    age: 49,
    schoolId: 'sp_tatuape',
    affinitySchoolIds: ['sp_tatuape'],
    bio: 'Bicampeão pelo Tatuapé, entrega constância rara e excelente gestão de barracão.',
  },
  {
    id: 'pro_rayner_pereira',
    name: 'Rayner Pereira & Júlio Poloni',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 91,
    age: 39,
    schoolId: 'sp_gavioes',
    affinitySchoolIds: ['sp_gavioes'],
    bio: 'Responsáveis pela grande fase estética da Fiel com enredos potentes e grande impacto visual.',
  },
  {
    id: 'pro_leandro_barbosa',
    name: 'Leandro Barboza',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 89,
    age: 42,
    schoolId: 'sp_imperio_cv',
    affinitySchoolIds: ['sp_imperio_cv', 'sp_mocidade_alegre'],
    bio: 'Destaque pela exuberância plástica e domínio das escalas monumentais do Anhembi.',
  },
  {
    id: 'pro_fabio_ricardo',
    name: 'Fábio Ricardo',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 90,
    age: 50,
    schoolId: 'sp_rosas_ouro',
    affinitySchoolIds: ['sp_rosas_ouro', 'rj_grande_rio', 'rj_sao_clemente'],
    bio: 'Campeão em 2025 no Anhembi com a Roseira, traz o requinte e a leveza da estética carioca.',
  },
  {
    id: 'pro_comissao_vaivai',
    name: 'Gleuson, Marcão, Renato & Tati',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 87,
    age: 44,
    schoolId: 'sp_vai_vai',
    affinitySchoolIds: ['sp_vai_vai'],
    bio: 'Comissão de Carnaval responsável pelo projeto artístico da Escola do Povo em 2026.',
  },
  {
    id: 'pro_alexandre_louzada',
    name: 'Alexandre Louzada',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 91,
    age: 68,
    schoolId: 'sp_aguia_ouro',
    affinitySchoolIds: ['sp_aguia_ouro', 'sp_vai_vai', 'rj_beija_flor', 'rj_mocidade'],
    bio: 'Multicampeão no Rio e em São Paulo, comanda a plástica da Águia de Ouro em 2026.',
  },
  {
    id: 'pro_flavio_campello',
    name: 'Flávio Campello',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 87,
    age: 54,
    schoolId: 'sp_tom_maior',
    affinitySchoolIds: ['sp_tom_maior', 'rj_sao_clemente'],
    bio: 'Experiente carnavalesco à frente do retorno da Tom Maior ao Grupo Especial em 2026.',
  },
  {
    id: 'pro_magoo',
    name: 'Pedro Alexandre (Magoo)',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 85,
    age: 45,
    schoolId: 'sp_barroca',
    affinitySchoolIds: ['sp_barroca'],
    bio: 'Assina a estética vibrante e de forte identidade afro-brasileira da Faculdade do Samba.',
  },
  {
    id: 'pro_guilherme_estevao',
    name: 'Guilherme Estevão',
    role: 'carnavalesco',
    cityOrigin: 'RJ',
    overall: 86,
    age: 34,
    schoolId: 'sp_camisa_verde',
    affinitySchoolIds: ['sp_camisa_verde', 'rj_imperio_tijuca'],
    bio: 'Jovem talento com foco em enredos históricos e afro-religiosos no Trevo da Barra Funda.',
  },
  {
    id: 'pro_murilo_lobo',
    name: 'Murilo Lobo',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 86,
    age: 43,
    schoolId: 'sp_estrela_milenio',
    affinitySchoolIds: ['sp_estrela_milenio'],
    bio: 'Referência da ascensão da Coruja do Grajaú com concepções poéticas e bem-acabadas.',
  },
  {
    id: 'pro_david_eslavick',
    name: 'David Eslavick',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 83,
    age: 38,
    schoolId: 'sp_colorado',
    affinitySchoolIds: ['sp_colorado'],
    bio: 'Artista de forte impacto teatral à frente do barracão da Colorado do Brás.',
  },
  {
    id: 'pro_renan_ribeiro',
    name: 'Renan Ribeiro',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 84,
    age: 33,
    schoolId: 'sp_mocidade_mooca',
    affinitySchoolIds: ['sp_mocidade_mooca'],
    bio: 'Comandou o projeto histórico da estreia da Mocidade Unida da Mooca no Grupo Especial.',
  },
  {
    id: 'pro_danilo_dantas',
    name: 'Danilo Dantas',
    role: 'carnavalesco',
    cityOrigin: 'SP',
    overall: 84,
    age: 37,
    schoolId: null,
    affinitySchoolIds: ['sp_estrela_milenio', 'sp_tucuruvi'],
    bio: 'Um dos nomes promissores de São Paulo, disponível no mercado.',
  },

  // =========================================================================
  // INTÉRPRETES (PUXADORES) — RJ ESPECIAL 2026 (12/12) + SP ESPECIAL (14/14)
  // =========================================================================
  {
    id: 'pro_jessica_nino',
    name: 'Jéssica Martin & Nino',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 91,
    age: 35,
    schoolId: null,
    affinitySchoolIds: ['rj_beija_flor'],
    bio: 'Dupla de intérpretes formada em Nilópolis, disponível no mercado enquanto Neguinho da Beija-Flor cumpre seu ciclo final no microfone soberano.',
  },
  {
    id: 'pro_tinga',
    name: 'Tinga',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 95,
    age: 49,
    schoolId: 'rj_vila_isabel',
    affinitySchoolIds: ['rj_vila_isabel', 'rj_unidos_tijuca', 'sp_imperio_cv'],
    bio: 'Potência vocal impressionante, afinação cirúrgica e carisma absoluto na avenida.',
  },
  {
    id: 'pro_pitty_menezes',
    name: 'Pitty de Menezes',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 93,
    age: 33,
    schoolId: 'rj_imperatriz',
    affinitySchoolIds: ['rj_imperatriz', 'rj_porto_pedra'],
    bio: 'Fenômeno da nova geração, campeão pela Imperatriz com voz limpa e entrega arrebatadora.',
  },
  {
    id: 'pro_wander_pires',
    name: 'Wander Pires',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 95,
    age: 55,
    schoolId: 'rj_viradouro',
    affinitySchoolIds: ['rj_viradouro', 'rj_mocidade'],
    bio: 'Um dos maiores intérpretes da era moderna, dono de timbres agudos e cacos inconfundíveis.',
  },
  {
    id: 'pro_evandro_malandro',
    name: 'Evandro Malandro',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 92,
    age: 44,
    schoolId: 'rj_mocidade',
    affinitySchoolIds: ['rj_mocidade', 'rj_grande_rio', 'rj_cubango'],
    bio: 'Campeão na Sapucaí, assumiu o carro de som da Mocidade Independente para o Carnaval 2027.',
  },
  {
    id: 'pro_ze_paulo',
    name: 'Zé Paulo Sierra',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 92,
    age: 50,
    schoolId: 'rj_uniao_marica',
    affinitySchoolIds: ['rj_uniao_marica', 'rj_portela', 'rj_viradouro'],
    bio: 'Dono de timbre potente e regularidade, comanda o microfone da União de Maricá no Especial 2027.',
  },
  {
    id: 'pro_igor_sorriso',
    name: 'Igor Sorriso',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 94,
    age: 37,
    schoolId: 'rj_salgueiro',
    affinitySchoolIds: ['rj_salgueiro', 'sp_mocidade_alegre', 'rj_sao_clemente'],
    bio: 'Voz oficial da Academia do Samba no Rio e multicampeão no Anhembi.',
  },
  {
    id: 'pro_marquinhos_art',
    name: "Marquinhos Art'Samba",
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 90,
    age: 49,
    schoolId: 'rj_unidos_tijuca',
    affinitySchoolIds: ['rj_unidos_tijuca', 'rj_mangueira'],
    bio: 'Assumiu o carro de som da Unidos da Tijuca para 2026 com timbre potente e swing.',
  },
  {
    id: 'pro_igor_vianna',
    name: 'Igor Vianna',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 89,
    age: 41,
    schoolId: null,
    affinitySchoolIds: ['rj_mocidade', 'sp_camisa_verde', 'rj_alegria_zs'],
    bio: 'Intérprete carismático e afinado, disponível na dança das cadeiras do Carnaval 2027.',
  },
  {
    id: 'pro_dowglas_diniz',
    name: 'Dowglas Diniz',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 90,
    age: 37,
    schoolId: 'rj_mangueira',
    affinitySchoolIds: ['rj_mangueira'],
    bio: 'Comanda sozinho o microfone do Palácio do Samba em 2026 mantendo a cadência verde e rosa.',
  },
  {
    id: 'pro_pixule',
    name: 'Pixulé',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 88,
    age: 53,
    schoolId: 'rj_tuiuti',
    affinitySchoolIds: ['rj_tuiuti', 'rj_imperio_serrano'],
    bio: 'Dono do bordão "Tá bonito demais!", grande comunicador na avenida.',
  },
  {
    id: 'pro_emerson_dias',
    name: 'Emerson Dias',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 89,
    age: 48,
    schoolId: 'rj_niteroi',
    affinitySchoolIds: ['rj_niteroi', 'rj_salgueiro', 'rj_grande_rio'],
    bio: 'Experiente e vibrante, puxou a estreia da Acadêmicos de Niterói no Grupo Especial 2026.',
  },
  {
    id: 'pro_wantuir',
    name: 'Wantuir',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 89,
    age: 64,
    schoolId: 'rj_porto_pedra',
    affinitySchoolIds: ['rj_unidos_tijuca', 'rj_porto_pedra', 'rj_grande_rio'],
    bio: 'Veterano premiado, voz grave e potente que impõe respeito no carro de som.',
  },
  {
    id: 'pro_ito_melodia',
    name: 'Ito Melodia',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 93,
    age: 58,
    schoolId: 'rj_grande_rio',
    affinitySchoolIds: ['rj_grande_rio', 'rj_uniao_ilha', 'rj_unidos_tijuca', 'sp_imperio_cv'],
    bio: 'Seis vezes Estandarte de Ouro, contratado pela Grande Rio para o Carnaval 2027.',
  },
  {
    id: 'pro_neguinho',
    name: 'Neguinho da Beija-Flor',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 98,
    age: 77,
    schoolId: 'rj_beija_flor',
    affinitySchoolIds: ['rj_beija_flor'],
    isHistorical: true,
    exclusiveSchoolId: 'rj_beija_flor',
    fixedRetirementYear: 2037,
    careerStartYear: 1976,
    bio: 'A voz mais emblemática da Sapucaí. Fidelidade absoluta a Nilópolis — cantará exclusivamente na Beija-Flor por mais 10 Carnavais até sua aposentadoria definitiva.',
  },
  // SP Intérpretes 2026
  {
    id: 'pro_igor_sorriso_sp',
    name: 'Igor Sorriso (SP)',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 94,
    age: 37,
    schoolId: 'sp_mocidade_alegre',
    affinitySchoolIds: ['sp_mocidade_alegre'],
    bio: 'Atuação em jornada dupla no Anhembi, voz multicampeã da Morada do Samba em 2026.',
  },
  {
    id: 'pro_rene_sobral',
    name: 'Renê Sobral',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 92,
    age: 57,
    schoolId: 'sp_dragoes_real',
    affinitySchoolIds: ['sp_dragoes_real', 'sp_tom_maior'],
    bio: 'Um dos intérpretes mais técnicos e queridos de São Paulo.',
  },
  {
    id: 'pro_celsinho_mody',
    name: 'Celsinho Mody',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 91,
    age: 55,
    schoolId: 'sp_tatuape',
    affinitySchoolIds: ['sp_tatuape'],
    bio: 'Bicampeão pelo Tatuapé, sinônimo de entrega total e potência no Anhembi.',
  },
  {
    id: 'pro_ernesto_teixeira',
    name: 'Ernesto Teixeira',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 93,
    age: 65,
    schoolId: 'sp_gavioes',
    affinitySchoolIds: ['sp_gavioes'],
    isHistorical: true,
    exclusiveSchoolId: 'sp_gavioes',
    careerStartYear: 1984,
    bio: 'A voz eterna da Gaviões da Fiel desde 1984. Fidelidade absoluta ao pavilhão alvinegro — jamais canta em outra escola até sua aposentadoria.',
  },
  {
    id: 'pro_carlos_jr',
    name: 'Carlos Júnior',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 93,
    age: 56,
    schoolId: 'sp_rosas_ouro',
    affinitySchoolIds: ['sp_rosas_ouro', 'sp_imperio_cv', 'sp_tucuruvi'],
    bio: 'Voz inconfundível do Anhembi, multicampeão e recordista de prêmios.',
  },
  {
    id: 'pro_luiz_felipe',
    name: 'Luiz Felipe',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 90,
    age: 36,
    schoolId: 'sp_vai_vai',
    affinitySchoolIds: ['sp_vai_vai'],
    bio: 'Talento consolidado à frente do carro de som da Escola do Povo.',
  },
  {
    id: 'pro_tinga_tiago',
    name: 'Tinga & Tiago Nascimento',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 92,
    age: 42,
    schoolId: 'sp_imperio_cv',
    affinitySchoolIds: ['sp_imperio_cv'],
    bio: 'Dupla oficial do Tigre Guerreiro da Casa Verde no Anhembi em 2026.',
  },
  {
    id: 'pro_douglinhas_serginho',
    name: 'Douglinhas & Serginho',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 89,
    age: 52,
    schoolId: 'sp_aguia_ouro',
    affinitySchoolIds: ['sp_aguia_ouro'],
    bio: 'Dupla de vozes consagradas da Águia da Pompeia.',
  },
  {
    id: 'pro_bruno_ribas',
    name: 'Bruno Ribas',
    role: 'interprete',
    cityOrigin: 'RJ',
    overall: 91,
    age: 50,
    schoolId: 'rj_portela',
    affinitySchoolIds: ['rj_portela', 'sp_tom_maior', 'rj_unidos_tijuca'],
    bio: 'Experiente e técnico, assumiu o microfone principal da Portela para o Carnaval 2027.',
  },
  {
    id: 'pro_dodo_tingu',
    name: 'Dodô Ananias & Rafael Tinguinha',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 86,
    age: 38,
    schoolId: 'sp_barroca',
    affinitySchoolIds: ['sp_barroca'],
    bio: 'Dupla oficial responsável pelo canto vibrante da Barroca Zona Sul.',
  },
  {
    id: 'pro_charles_silva',
    name: 'Charles Silva',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 87,
    age: 41,
    schoolId: 'sp_camisa_verde',
    affinitySchoolIds: ['sp_camisa_verde'],
    bio: 'Voz oficial do Trevo da Barra Funda, elogiado pelo timbre firme.',
  },
  {
    id: 'pro_grazzi_darlan',
    name: 'Grazzi Brasil & Darlan Alves',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 89,
    age: 40,
    schoolId: 'sp_estrela_milenio',
    affinitySchoolIds: ['sp_estrela_milenio', 'sp_rosas_ouro'],
    bio: 'Dupla de enorme afinação e força emocional na Coruja do Grajaú.',
  },
  {
    id: 'pro_leo_cavaco',
    name: 'Léo do Cavaco',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 84,
    age: 43,
    schoolId: 'sp_colorado',
    affinitySchoolIds: ['sp_colorado'],
    bio: 'Intérprete oficial da Colorado do Brás no Grupo Especial 2026.',
  },
  {
    id: 'pro_trio_mum',
    name: 'Sté Oliveira, Gui Cruz & Emerson Dias',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 87,
    age: 36,
    schoolId: 'sp_mocidade_mooca',
    affinitySchoolIds: ['sp_mocidade_mooca'],
    bio: 'Trio vocal de peso que conduziu a estreia da Mocidade Unida da Mooca em 2026.',
  },
  {
    id: 'pro_fredy_vianna',
    name: 'Fredy Vianna',
    role: 'interprete',
    cityOrigin: 'SP',
    overall: 91,
    age: 52,
    schoolId: 'sp_mancha_verde',
    affinitySchoolIds: ['sp_mancha_verde', 'sp_imperio_cv'],
    bio: 'Bicampeão com a Mancha Verde, mestre em afinação e garra.',
  },

  // =========================================================================
  // MESTRES DE BATERIA — RJ ESPECIAL 2026 (12/12) + SP ESPECIAL (14/14)
  // =========================================================================
  {
    id: 'pro_mestre_cica',
    name: 'Mestre Ciça',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 98,
    age: 69,
    schoolId: 'rj_viradouro',
    affinitySchoolIds: ['rj_viradouro', 'rj_estacio', 'rj_unidos_tijuca', 'rj_grande_rio'],
    isHistorical: true,
    bio: 'Lenda viva da percussão carioca e homenageado no enredo da Viradouro em 2026.',
  },
  {
    id: 'pro_mestre_fafa',
    name: 'Mestre Fafá',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 95,
    age: 38,
    schoolId: 'rj_grande_rio',
    affinitySchoolIds: ['rj_grande_rio'],
    bio: 'Comandante da Invocada de Caxias, colecionador de notas 10 e Estandartes de Ouro.',
  },
  {
    id: 'pro_mestre_lolo',
    name: 'Mestre Lolo',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 94,
    age: 42,
    schoolId: 'rj_imperatriz',
    affinitySchoolIds: ['rj_imperatriz'],
    bio: 'À frente da Swing da Leopoldina, une precisão técnica cirúrgica e bossas arrojadas.',
  },
  {
    id: 'pro_mestre_rodney',
    name: 'Mestres Rodney & Plínio',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 94,
    age: 47,
    schoolId: 'rj_beija_flor',
    affinitySchoolIds: ['rj_beija_flor'],
    bio: 'Guardiões da Soberana de Nilópolis, reconhecida pela pegada firme e afinação impecável.',
  },
  {
    id: 'pro_mestre_macaco',
    name: 'Mestre Macaco Branco',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 93,
    age: 40,
    schoolId: 'rj_vila_isabel',
    affinitySchoolIds: ['rj_vila_isabel'],
    bio: 'Regente da Swingueira de Noel, mestre do balanço e da cadência contagiante.',
  },
  {
    id: 'pro_mestre_guilherme',
    name: 'Mestres Guilherme & Gustavo',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 93,
    age: 39,
    schoolId: 'rj_salgueiro',
    affinitySchoolIds: ['rj_salgueiro'],
    bio: 'Mantêm o padrão excelso da Furiosa do Salgueiro.',
  },
  {
    id: 'pro_mestre_vitinho',
    name: 'Mestre Vitinho',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 90,
    age: 35,
    schoolId: 'rj_portela',
    affinitySchoolIds: ['rj_portela', 'rj_imperio_serrano'],
    bio: 'Assumiu o comando da Tabajara do Samba para o Carnaval 2026.',
  },
  {
    id: 'pro_mestres_mangueira',
    name: 'Taranta Neto & Rodrigo Explosão',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 91,
    age: 41,
    schoolId: 'rj_mangueira',
    affinitySchoolIds: ['rj_mangueira'],
    bio: 'Dupla guardiã do surdo de primeira na bateria Tem Que Respeitar Meu Tamborim.',
  },
  {
    id: 'pro_mestre_dudu',
    name: 'Mestre Dudu',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 91,
    age: 44,
    schoolId: 'rj_mocidade',
    affinitySchoolIds: ['rj_mocidade'],
    bio: 'Comandante da Não Existe Mais Quente em Padre Miguel.',
  },
  {
    id: 'pro_mestre_casagrande',
    name: 'Mestre Casagrande',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 92,
    age: 50,
    schoolId: 'rj_unidos_tijuca',
    affinitySchoolIds: ['rj_unidos_tijuca'],
    bio: 'Tricampeão na Pura Cadência, referência em regularidade no Borel.',
  },
  {
    id: 'pro_mestre_marcao',
    name: 'Mestre Marcão',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 91,
    age: 54,
    schoolId: 'rj_tuiuti',
    affinitySchoolIds: ['rj_tuiuti', 'rj_salgueiro'],
    bio: 'Experiente regente à frente da bateria SuperSom do Tuiuti.',
  },
  {
    id: 'pro_mestre_branco',
    name: 'Mestre Branco Ribeiro',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 85,
    age: 42,
    schoolId: 'rj_niteroi',
    affinitySchoolIds: ['rj_niteroi'],
    bio: 'Lidera a bateria da Acadêmicos de Niterói na estreia no Grupo Especial.',
  },
  {
    id: 'pro_mestre_nilo',
    name: 'Mestre Nilo Sérgio',
    role: 'mestre_bateria',
    cityOrigin: 'RJ',
    overall: 93,
    age: 57,
    schoolId: null,
    affinitySchoolIds: ['rj_portela'],
    bio: 'Histórico comandante da Tabajara do Samba, livre no mercado após ciclo de duas décadas.',
  },
  // SP Mestres de Bateria 2026
  {
    id: 'pro_mestre_sombra',
    name: 'Mestre Sombra',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 96,
    age: 55,
    schoolId: 'sp_mocidade_alegre',
    affinitySchoolIds: ['sp_mocidade_alegre'],
    isHistorical: true,
    bio: 'Maestro da Ritmo Puro, detentor de dezenas de gabaritos consecutivos no Anhembi.',
  },
  {
    id: 'pro_mestre_klemen',
    name: 'Mestre Klemen Gioz',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 92,
    age: 40,
    schoolId: 'sp_dragoes_real',
    affinitySchoolIds: ['sp_dragoes_real'],
    bio: 'À frente da Ritmo que Incendeia, destaque em convenções ousadas e alta pressão.',
  },
  {
    id: 'pro_mestre_ciro',
    name: 'Mestre Ciro Castilho',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 92,
    age: 41,
    schoolId: 'sp_gavioes',
    affinitySchoolIds: ['sp_gavioes'],
    bio: 'Regente da Ritimão, alia a força da arquibancada com precisão de relógio.',
  },
  {
    id: 'pro_mestre_cupim',
    name: 'Mestre Leonardo Cupim',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 89,
    age: 38,
    schoolId: 'sp_tatuape',
    affinitySchoolIds: ['sp_tatuape'],
    bio: 'Comanda a bateria Qualidade Especial do Tatuapé em 2026.',
  },
  {
    id: 'pro_mestre_rafa',
    name: 'Mestre Rafa',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 91,
    age: 41,
    schoolId: 'sp_rosas_ouro',
    affinitySchoolIds: ['sp_rosas_ouro'],
    bio: 'Regente da Bateria com Identidade, campeão em 2025 com a Roseira.',
  },
  {
    id: 'pro_mestres_vaivai',
    name: 'Mestres Tadeu & Beto',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 94,
    age: 70,
    schoolId: 'sp_vai_vai',
    affinitySchoolIds: ['sp_vai_vai'],
    isHistorical: true,
    bio: 'Mestre Tadeu (mais de 50 anos de batuta) e Beto comandam a lendária Pegada de Macaco.',
  },
  {
    id: 'pro_mestre_zoinho',
    name: 'Mestre Zoinho',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 92,
    age: 53,
    schoolId: 'sp_imperio_cv',
    affinitySchoolIds: ['sp_imperio_cv'],
    bio: 'Comandante da Barcelona do Samba, referência em ousadia e afinação em SP.',
  },
  {
    id: 'pro_mestre_moleza',
    name: 'Mestre Moleza',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 87,
    age: 40,
    schoolId: 'sp_aguia_ouro',
    affinitySchoolIds: ['sp_aguia_ouro'],
    bio: 'Lidera a Batucada da Pompeia na nova fase após o ciclo histórico de Mestre Juca.',
  },
  {
    id: 'pro_mestre_carlao',
    name: 'Mestre Carlão',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 89,
    age: 48,
    schoolId: 'sp_tom_maior',
    affinitySchoolIds: ['sp_tom_maior'],
    bio: 'Presidente e comandante da bateria da Tom Maior em 2026.',
  },
  {
    id: 'pro_mestre_fernando_negao',
    name: 'Mestre Fernando Negão',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 88,
    age: 46,
    schoolId: 'sp_barroca',
    affinitySchoolIds: ['sp_barroca'],
    bio: 'Regente da bateria Tudo Nosso da Barroca Zona Sul.',
  },
  {
    id: 'pro_mestres_camisa',
    name: 'Jeferson Conceição & Jeyson Ferro',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 87,
    age: 37,
    schoolId: 'sp_camisa_verde',
    affinitySchoolIds: ['sp_camisa_verde'],
    bio: 'Duplo comando à frente da Furiosa da Barra Funda em 2026.',
  },
  {
    id: 'pro_mestre_vitor_velloso',
    name: 'Mestre Vitor Velloso',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 88,
    age: 36,
    schoolId: 'sp_estrela_milenio',
    affinitySchoolIds: ['sp_estrela_milenio'],
    bio: 'Comandante da bateria Pegada da Coruja no Grajaú.',
  },
  {
    id: 'pro_mestre_acerola',
    name: 'Mestre Acerola de Angola',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 86,
    age: 45,
    schoolId: 'sp_colorado',
    affinitySchoolIds: ['sp_colorado'],
    bio: 'Regente da Ritmo Responsa na Colorado do Brás.',
  },
  {
    id: 'pro_mestre_dennys',
    name: 'Mestre Dennys Silva',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 85,
    age: 35,
    schoolId: 'sp_mocidade_mooca',
    affinitySchoolIds: ['sp_mocidade_mooca'],
    bio: 'Maestro da bateria da Mocidade Unida da Mooca na estreia no Especial.',
  },
  {
    id: 'pro_mestre_guma',
    name: 'Mestre Guma Sena',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 91,
    age: 43,
    schoolId: 'sp_mancha_verde',
    affinitySchoolIds: ['sp_mancha_verde'],
    bio: 'Lidera a Puro Balanço com bossas impactantes e sustentação invejável.',
  },
  {
    id: 'pro_mestre_tornado',
    name: 'Mestre Tornado',
    role: 'mestre_bateria',
    cityOrigin: 'SP',
    overall: 90,
    age: 45,
    schoolId: null,
    affinitySchoolIds: ['sp_dragoes_real', 'sp_rosas_ouro'],
    bio: 'Experiente mestre de bateria disponível no mercado paulistano.',
  },

  // =========================================================================
  // 1º CASAL DE MESTRE-SALA E PORTA-BANDEIRA — RJ (12/12) + SP (14/14)
  // =========================================================================
  {
    id: 'pro_claudinho_selminha',
    name: 'Claudinho & Selminha Sorriso',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 97,
    age: 54,
    schoolId: 'rj_beija_flor',
    affinitySchoolIds: ['rj_beija_flor', 'rj_estacio'],
    isHistorical: true,
    bio: 'O casal mais premiado e longevo do carnaval brasileiro, sinônimo de majestade e sincronia.',
  },
  {
    id: 'pro_julinho_rute',
    name: 'Julinho Nascimento & Rute Alves',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 96,
    age: 45,
    schoolId: 'rj_viradouro',
    affinitySchoolIds: ['rj_viradouro', 'rj_unidos_tijuca', 'rj_vila_isabel'],
    bio: 'Perfeição técnica absoluta, gabaritando cabines por onde passam.',
  },
  {
    id: 'pro_phelipe_rafaela',
    name: 'Phelipe Lemos & Rafaela Theodoro',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 94,
    age: 36,
    schoolId: 'rj_imperatriz',
    affinitySchoolIds: ['rj_imperatriz'],
    bio: 'Bailado clássico, garbo imperial e enorme segurança na defesa do pavilhão de Ramos.',
  },
  {
    id: 'pro_daniel_taciana',
    name: 'Daniel Werneck & Taciana Couto',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 92,
    age: 35,
    schoolId: 'rj_grande_rio',
    affinitySchoolIds: ['rj_grande_rio'],
    bio: 'Afinadíssimos, combinam intensidade e cortejo elegante em Caxias.',
  },
  {
    id: 'pro_sidclei_marcella',
    name: 'Sidcley Santos & Marcella Alves',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 95,
    age: 43,
    schoolId: 'rj_salgueiro',
    affinitySchoolIds: ['rj_salgueiro'],
    bio: 'Um dos casais mais respeitados da história recente, donos de giros impressionantes.',
  },
  {
    id: 'pro_marlon_squel',
    name: 'Marlon Lamar & Squel Jorgea',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 94,
    age: 40,
    schoolId: 'rj_portela',
    affinitySchoolIds: ['rj_portela', 'rj_mangueira'],
    bio: 'Alta expressividade, leitura musical refinada e domínio de avenida.',
  },
  {
    id: 'pro_matheus_cintya',
    name: 'Matheus Olivério & Cintya Santos',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 93,
    age: 34,
    schoolId: 'rj_mangueira',
    affinitySchoolIds: ['rj_mangueira'],
    bio: 'Defensores do pavilhão verde e rosa com bailado elegante e muita leveza.',
  },
  {
    id: 'pro_raphael_dandara',
    name: 'Raphael Rodrigues & Dandara Ventapane',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 92,
    age: 35,
    schoolId: 'rj_vila_isabel',
    affinitySchoolIds: ['rj_vila_isabel'],
    bio: 'Carisma, firmeza e conexão com a comunidade de Noel Rosa.',
  },
  {
    id: 'pro_diogo_bruna',
    name: 'Diogo Jesus & Bruna Santos',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 91,
    age: 34,
    schoolId: 'rj_mocidade',
    affinitySchoolIds: ['rj_mocidade'],
    bio: 'Primeiro casal da Estrela Guia de Padre Miguel no Carnaval 2026.',
  },
  {
    id: 'pro_matheus_lucinha',
    name: 'Matheus Miranda & Lucinha Nobre',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 92,
    age: 44,
    schoolId: 'rj_unidos_tijuca',
    affinitySchoolIds: ['rj_unidos_tijuca', 'rj_portela'],
    bio: 'Experiência consagrada de Lucinha Nobre aliada à vitalidade de Matheus Miranda.',
  },
  {
    id: 'pro_vinicius_rebeca',
    name: 'Vinicius Antunes & Rebeca Tito',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 88,
    age: 31,
    schoolId: 'rj_tuiuti',
    affinitySchoolIds: ['rj_tuiuti'],
    bio: 'Primeiro casal do Paraíso do Tuiuti em 2026.',
  },
  {
    id: 'pro_emanuel_tainara',
    name: 'Emanuel Lima & Tainara Mathias',
    role: 'casal_mspb',
    cityOrigin: 'RJ',
    overall: 85,
    age: 29,
    schoolId: 'rj_niteroi',
    affinitySchoolIds: ['rj_niteroi'],
    bio: 'Defensores do pavilhão azul e branco na estreia da Acadêmicos de Niterói.',
  },
  // SP Casais MS/PB 2026
  {
    id: 'pro_diego_natali',
    name: 'Diego Motta & Nathália Lago',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 95,
    age: 37,
    schoolId: 'sp_mocidade_alegre',
    affinitySchoolIds: ['sp_mocidade_alegre'],
    bio: 'Referência de perfeição no Anhembi, defendem o pavilhão da Morada com notas máximas.',
  },
  {
    id: 'pro_rubens_janny',
    name: 'Rubens de Castro & Janny Moreno',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 92,
    age: 36,
    schoolId: 'sp_dragoes_real',
    affinitySchoolIds: ['sp_dragoes_real'],
    bio: 'Elegância, resistência física e cortejo envolvente em todas as cabines.',
  },
  {
    id: 'pro_wagner_carol',
    name: 'Wagner Lima & Carolline Barbosa',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 92,
    age: 38,
    schoolId: 'sp_gavioes',
    affinitySchoolIds: ['sp_gavioes'],
    bio: 'Gabarito recorrente pela Fiel, unindo força dramática e técnica apurada.',
  },
  {
    id: 'pro_diego_jussara',
    name: 'Diego & Jussara Souza',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 91,
    age: 35,
    schoolId: 'sp_tatuape',
    affinitySchoolIds: ['sp_tatuape'],
    bio: 'Primeiro casal do Acadêmicos do Tatuapé, sinônimo de constância.',
  },
  {
    id: 'pro_uilian_isabel',
    name: 'Uilian Cesário & Isabel Casagrande',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 91,
    age: 36,
    schoolId: 'sp_rosas_ouro',
    affinitySchoolIds: ['sp_rosas_ouro'],
    bio: 'Campeões em 2025 defendendo o pavilhão azul e rosa da Freguesia do Ó.',
  },
  {
    id: 'pro_pedro_mirelly',
    name: 'Pedro Trindade & Mirelly Nunes',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 89,
    age: 31,
    schoolId: 'sp_vai_vai',
    affinitySchoolIds: ['sp_vai_vai'],
    bio: 'Primeiro casal oficial da Escola do Povo em 2026.',
  },
  {
    id: 'pro_patrick_sofia',
    name: 'Patrick Vicente & Sofia Nascimento',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 90,
    age: 30,
    schoolId: 'sp_imperio_cv',
    affinitySchoolIds: ['sp_imperio_cv'],
    bio: 'Defensores do pavilhão do Império de Casa Verde em 2026.',
  },
  {
    id: 'pro_alex_monalisa',
    name: 'Alex Malbec & Monalisa Bueno',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 89,
    age: 35,
    schoolId: 'sp_aguia_ouro',
    affinitySchoolIds: ['sp_aguia_ouro'],
    bio: 'Primeiro casal oficial da Águia de Ouro no Carnaval 2026.',
  },
  {
    id: 'pro_ruhanan_ana',
    name: 'Ruhanan Lucas & Ana Paula Sgarbi',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 91,
    age: 34,
    schoolId: 'sp_tom_maior',
    affinitySchoolIds: ['sp_tom_maior'],
    bio: 'Casal premiado e experiente no retorno da Tom Maior ao Especial.',
  },
  {
    id: 'pro_cley_lenita',
    name: 'Cley & Lenita',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 89,
    age: 36,
    schoolId: 'sp_barroca',
    affinitySchoolIds: ['sp_barroca'],
    bio: 'Identificados com a comunidade verde e rosa do Jabaquara.',
  },
  {
    id: 'pro_marcos_lyssandra',
    name: 'Marcos Costa & Lyssandra Groothers',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 88,
    age: 33,
    schoolId: 'sp_camisa_verde',
    affinitySchoolIds: ['sp_camisa_verde'],
    bio: 'Primeiro casal do Camisa Verde e Branco no Anhembi em 2026.',
  },
  {
    id: 'pro_arthur_waleska',
    name: 'Arthur dos Santos & Waleska Gomes',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 88,
    age: 32,
    schoolId: 'sp_estrela_milenio',
    affinitySchoolIds: ['sp_estrela_milenio'],
    bio: 'Defensores do pavilhão da Estrela do Terceiro Milênio.',
  },
  {
    id: 'pro_brunno_jessika',
    name: 'Brunno Mathias & Jessika Barbosa',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 86,
    age: 31,
    schoolId: 'sp_colorado',
    affinitySchoolIds: ['sp_colorado'],
    bio: 'Novo primeiro casal da Colorado do Brás para 2026.',
  },
  {
    id: 'pro_jefferson_karina',
    name: 'Jefferson Gomes & Karina Zamparolli',
    role: 'casal_mspb',
    cityOrigin: 'SP',
    overall: 87,
    age: 34,
    schoolId: 'sp_mocidade_mooca',
    affinitySchoolIds: ['sp_mocidade_mooca'],
    bio: 'Casal oficial da Mocidade Unida da Mooca na estreia no Especial 2026.',
  },

  // =========================================================================
  // COREÓGRAFOS DE COMISSÃO DE FRENTE — RJ (12/12) + SP (14/14)
  // =========================================================================
  {
    id: 'pro_priscilla_rodrigo',
    name: 'Priscilla Mota & Rodrigo Negri',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 97,
    age: 44,
    schoolId: 'rj_viradouro',
    affinitySchoolIds: ['rj_viradouro', 'rj_unidos_tijuca', 'rj_mangueira'],
    bio: 'Mestres do ilusionismo cênico e da dança contemporânea na Sapucaí.',
  },
  {
    id: 'pro_patrick_carvalho',
    name: 'Patrick Carvalho',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 94,
    age: 41,
    schoolId: 'rj_imperatriz',
    affinitySchoolIds: ['rj_imperatriz', 'rj_salgueiro', 'rj_vila_isabel'],
    bio: 'Coreografias teatrais de alto impacto emocional e excelente uso de tripé.',
  },
  {
    id: 'pro_helio_beth',
    name: 'Hélio & Beth Bejani',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 93,
    age: 57,
    schoolId: 'rj_grande_rio',
    affinitySchoolIds: ['rj_grande_rio', 'rj_salgueiro'],
    bio: 'Casal consagrado por comissões densas, dramáticas e tecnicamente impecáveis.',
  },
  {
    id: 'pro_jorge_texeira',
    name: 'Jorge Teixeira & Saulo Finelon',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 93,
    age: 43,
    schoolId: 'rj_beija_flor',
    affinitySchoolIds: ['rj_beija_flor', 'rj_mocidade'],
    bio: 'Especialistas em grandes encenações e elementos alegóricos arrojados.',
  },
  {
    id: 'pro_claudia_edifranc',
    name: 'Cláudia Mota & Edifranc Alves',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 91,
    age: 45,
    schoolId: 'rj_portela',
    affinitySchoolIds: ['rj_portela'],
    bio: 'Bailarinos consagrados no comando da comissão de frente da Portela em 2026.',
  },
  {
    id: 'pro_lucas_karina',
    name: 'Lucas Maciel & Karina Dias',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 92,
    age: 35,
    schoolId: 'rj_mangueira',
    affinitySchoolIds: ['rj_mangueira'],
    bio: 'Assinam comissões de forte carga dramática e conexão cultural na Mangueira.',
  },
  {
    id: 'pro_marcelo_misailidis',
    name: 'Marcelo Misailidis',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 92,
    age: 56,
    schoolId: 'rj_mocidade',
    affinitySchoolIds: ['rj_mocidade', 'rj_beija_flor', 'rj_vila_isabel'],
    bio: 'Multicampeão na Sapucaí, referência em coreografias grandiosas e teatrais.',
  },
  {
    id: 'pro_ariadne_bruna',
    name: 'Ariadne Lax & Bruna Lopes',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 89,
    age: 36,
    schoolId: 'rj_unidos_tijuca',
    affinitySchoolIds: ['rj_unidos_tijuca'],
    bio: 'Dupla de coreógrafas à frente da comissão da Unidos da Tijuca em 2026.',
  },
  {
    id: 'pro_david_lima',
    name: 'David Lima',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 88,
    age: 37,
    schoolId: 'rj_tuiuti',
    affinitySchoolIds: ['rj_tuiuti'],
    bio: 'Coreógrafo oficial do Paraíso do Tuiuti em 2026.',
  },
  {
    id: 'pro_alex_neoral',
    name: 'Alex Neoral & Márcio Jahú',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 92,
    age: 46,
    schoolId: 'rj_vila_isabel',
    affinitySchoolIds: ['rj_vila_isabel', 'rj_viradouro'],
    bio: 'Linguagem contemporânea refinada e grande leitura de avenida na Vila Isabel.',
  },
  {
    id: 'pro_paulo_pinna',
    name: 'Paulo Pinna',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 91,
    age: 42,
    schoolId: 'rj_salgueiro',
    affinitySchoolIds: ['rj_salgueiro', 'rj_imperio_serrano'],
    bio: 'Lidera a comissão de frente do Salgueiro em 2026 com forte teatralidade.',
  },
  {
    id: 'pro_marlon_handerson',
    name: 'Marlon Cruz & Handerson Big',
    role: 'coreografo',
    cityOrigin: 'RJ',
    overall: 85,
    age: 36,
    schoolId: 'rj_niteroi',
    affinitySchoolIds: ['rj_niteroi'],
    bio: 'Dupla encarregada da estreia da Acadêmicos de Niterói na Sapucaí.',
  },
  // SP Coreógrafos 2026
  {
    id: 'pro_jhean_alex',
    name: 'Jhean Allex',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 94,
    age: 45,
    schoolId: 'sp_mocidade_alegre',
    affinitySchoolIds: ['sp_mocidade_alegre'],
    bio: 'Um dos maiores vencedores de Comissão de Frente do Carnaval de São Paulo.',
  },
  {
    id: 'pro_anderson_rodrigues',
    name: 'Ricardo Negreiros',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 91,
    age: 42,
    schoolId: 'sp_dragoes_real',
    affinitySchoolIds: ['sp_dragoes_real', 'sp_tatuape'],
    bio: 'Destaca-se pela teatralidade e sincronia impecável nas apresentações.',
  },
  {
    id: 'pro_helena_figueira',
    name: 'Helena Figueira',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 91,
    age: 41,
    schoolId: 'sp_gavioes',
    affinitySchoolIds: ['sp_gavioes', 'sp_rosas_ouro'],
    bio: 'Coreógrafa de grande expressividade à frente da Gaviões da Fiel.',
  },
  {
    id: 'pro_chris_brasil',
    name: 'Chris Brasil',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 87,
    age: 39,
    schoolId: 'sp_barroca',
    affinitySchoolIds: ['sp_barroca'],
    bio: 'Coreógrafo oficial da Barroca Zona Sul em 2026.',
  },
  {
    id: 'pro_paula_gasparini',
    name: 'Paula Gasparini',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 86,
    age: 38,
    schoolId: 'sp_colorado',
    affinitySchoolIds: ['sp_colorado'],
    bio: 'Assina a comissão de frente da Colorado do Brás em 2026.',
  },
  {
    id: 'pro_priscila_diogo',
    name: 'Priscila Paciência & Diogo Santos',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 88,
    age: 36,
    schoolId: 'sp_vai_vai',
    affinitySchoolIds: ['sp_vai_vai'],
    bio: 'Dupla responsável pela comissão de frente do Vai-Vai em 2026.',
  },
  {
    id: 'pro_andre_almeida',
    name: 'André Almeida',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 89,
    age: 43,
    schoolId: 'sp_aguia_ouro',
    affinitySchoolIds: ['sp_aguia_ouro', 'sp_imperio_cv'],
    bio: 'Assumiu o comando da comissão de frente da Águia de Ouro em 2026.',
  },
  {
    id: 'pro_robson_bernardino',
    name: 'Robson Bernardino',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 87,
    age: 42,
    schoolId: 'sp_camisa_verde',
    affinitySchoolIds: ['sp_camisa_verde'],
    bio: 'Experiente coreógrafo da comissão do Trevo da Barra Funda.',
  },
  {
    id: 'pro_regis_santos',
    name: 'Régis Santos',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 87,
    age: 40,
    schoolId: 'sp_estrela_milenio',
    affinitySchoolIds: ['sp_estrela_milenio'],
    bio: 'Coreógrafo oficial da Estrela do Terceiro Milênio.',
  },
  {
    id: 'pro_leo_santos_tat',
    name: 'Leonardo Santos',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 88,
    age: 39,
    schoolId: 'sp_tatuape',
    affinitySchoolIds: ['sp_tatuape'],
    bio: 'Lidera as encenações da comissão de frente do Acadêmicos do Tatuapé.',
  },
  {
    id: 'pro_fabio_gomes_rosas',
    name: 'Arthur Rozas',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 89,
    age: 38,
    schoolId: 'sp_rosas_ouro',
    affinitySchoolIds: ['sp_rosas_ouro'],
    bio: 'Comanda a comissão de frente da Sociedade Rosas de Ouro.',
  },
  {
    id: 'pro_anderson_icv',
    name: 'Anderson Rodrigues',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 90,
    age: 44,
    schoolId: 'sp_imperio_cv',
    affinitySchoolIds: ['sp_imperio_cv'],
    bio: 'Referência de impacto visual na comissão do Império de Casa Verde.',
  },
  {
    id: 'pro_andre_goncalves_tom',
    name: 'André Gonçalves',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 87,
    age: 41,
    schoolId: 'sp_tom_maior',
    affinitySchoolIds: ['sp_tom_maior'],
    bio: 'Responsável pela comissão de frente da Tom Maior em 2026.',
  },
  {
    id: 'pro_nildo_jaffer',
    name: 'Nildo Jaffer',
    role: 'coreografo',
    cityOrigin: 'SP',
    overall: 86,
    age: 39,
    schoolId: 'sp_mocidade_mooca',
    affinitySchoolIds: ['sp_mocidade_mooca'],
    bio: 'Coreógrafo da comissão de frente da Mocidade Unida da Mooca em 2026.',
  },

  // =========================================================================
  // DIRETORES DE CARNAVAL E HARMONIA — RJ (12/12) + SP (14/14)
  // =========================================================================
  // (Mercado 2027 atualizado apenas com profissionais vivos)
  {
    id: 'pro_marco_marino',
    name: 'Marco Antônio Marino',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 94,
    age: 54,
    schoolId: 'rj_beija_flor',
    affinitySchoolIds: ['rj_beija_flor'],
    bio: 'Diretor de Carnaval da Beija-Flor de Nilópolis em 2026, guardião da disciplina nilopolitana.',
  },
  {
    id: 'pro_alex_fab',
    name: 'Alex Fab',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 95,
    age: 49,
    schoolId: 'rj_viradouro',
    affinitySchoolIds: ['rj_viradouro'],
    bio: 'Comanda a máquina organizacional da Viradouro com precisão suíça.',
  },
  {
    id: 'pro_andre_bonatte',
    name: 'André Bonatte',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 94,
    age: 47,
    schoolId: 'rj_imperatriz',
    affinitySchoolIds: ['rj_imperatriz'],
    bio: 'Responsável pela harmonia avassaladora e disciplina impecável de Ramos.',
  },
  {
    id: 'pro_thiago_monteiro',
    name: 'Thiago Monteiro',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 93,
    age: 43,
    schoolId: 'rj_grande_rio',
    affinitySchoolIds: ['rj_grande_rio'],
    bio: 'Diretor de Carnaval da Grande Rio, campeão em 2022 e referência em planejamento.',
  },
  {
    id: 'pro_dudu_azevedo',
    name: 'Dudu Azevedo',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 94,
    age: 56,
    schoolId: 'rj_mangueira',
    affinitySchoolIds: ['rj_mangueira', 'rj_beija_flor', 'rj_grande_rio'],
    bio: 'Referência máxima em cronômetro e evolução fluida, à frente da direção da Mangueira.',
  },
  {
    id: 'pro_junior_schall_rj',
    name: 'Júnior Schall',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 93,
    age: 53,
    schoolId: 'rj_portela',
    affinitySchoolIds: ['rj_portela', 'rj_vila_isabel', 'rj_tuiuti'],
    bio: 'Veterano premiado na direção de carnaval carioca e paulista.',
  },
  {
    id: 'pro_wilsinho_alves',
    name: 'Wilsinho Alves',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 93,
    age: 52,
    schoolId: 'rj_salgueiro',
    affinitySchoolIds: ['rj_salgueiro', 'rj_unidos_tijuca', 'rj_vila_isabel'],
    bio: 'Multicampeão na Sapucaí, comanda o chão e o carnaval do Salgueiro em 2026.',
  },
  {
    id: 'pro_moises_carvalho',
    name: 'Moisés Carvalho',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 91,
    age: 48,
    schoolId: 'rj_vila_isabel',
    affinitySchoolIds: ['rj_vila_isabel'],
    bio: 'Diretor de Carnaval da Unidos de Vila Isabel em 2026.',
  },
  {
    id: 'pro_placido_capoeira',
    name: 'Marcelo Plácido & Wallace Capoeira',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 89,
    age: 46,
    schoolId: 'rj_mocidade',
    affinitySchoolIds: ['rj_mocidade'],
    bio: 'Dupla de diretores de carnaval da Mocidade Independente em 2026.',
  },
  {
    id: 'pro_fernando_elisa',
    name: 'Fernando Costa & Elisa Fernandes',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 89,
    age: 47,
    schoolId: 'rj_unidos_tijuca',
    affinitySchoolIds: ['rj_unidos_tijuca'],
    bio: 'Dupla responsável pela direção de carnaval da Unidos da Tijuca.',
  },
  {
    id: 'pro_leandro_azevedo',
    name: 'Leandro Azevedo',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 89,
    age: 45,
    schoolId: 'rj_tuiuti',
    affinitySchoolIds: ['rj_tuiuti'],
    bio: 'Diretor de Carnaval do Paraíso do Tuiuti em 2026.',
  },
  {
    id: 'pro_marcelinho_emocao',
    name: 'Marcelinho Emoção, Renato Kort & Fernando',
    role: 'diretor_carnaval',
    cityOrigin: 'RJ',
    overall: 86,
    age: 46,
    schoolId: 'rj_niteroi',
    affinitySchoolIds: ['rj_niteroi'],
    bio: 'Trio experiente de harmonia e direção na estreia da Acadêmicos de Niterói.',
  },
  // SP Diretores de Carnaval 2026
  {
    id: 'pro_junior_schall',
    name: 'Júnior Schall (SP)',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 95,
    age: 53,
    schoolId: 'sp_mocidade_alegre',
    affinitySchoolIds: ['sp_mocidade_alegre', 'sp_dragoes_real'],
    bio: 'Multicampeão no Anhembi, mestre em planejamento estratégico e chão de comunidade.',
  },
  {
    id: 'pro_marcio_santana',
    name: 'Márcio Santana',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 92,
    age: 50,
    schoolId: 'sp_dragoes_real',
    affinitySchoolIds: ['sp_dragoes_real'],
    bio: 'Garante a alegria contagiante e o rigor técnico nos desfiles da Vila Anastácio.',
  },
  {
    id: 'pro_dir_gavioes',
    name: 'Júlio Poloni & Comissão Fiel',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 91,
    age: 45,
    schoolId: 'sp_gavioes',
    affinitySchoolIds: ['sp_gavioes'],
    bio: 'Coordenação de pista e harmonia da Gaviões da Fiel.',
  },
  {
    id: 'pro_erivelto_coelho',
    name: 'Erivelto Coelho',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 90,
    age: 51,
    schoolId: 'sp_tatuape',
    affinitySchoolIds: ['sp_tatuape'],
    bio: 'Pilar organizacional do bicampeão Acadêmicos do Tatuapé.',
  },
  {
    id: 'pro_evandro_rosas',
    name: 'Evandro Souza',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 90,
    age: 48,
    schoolId: 'sp_rosas_ouro',
    affinitySchoolIds: ['sp_rosas_ouro'],
    bio: 'Comanda o planejamento e a evolução da Sociedade Rosas de Ouro.',
  },
  {
    id: 'pro_luiz_robles',
    name: 'Luiz Robles',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 89,
    age: 52,
    schoolId: 'sp_vai_vai',
    affinitySchoolIds: ['sp_vai_vai'],
    bio: 'Experiente gestor de harmonia e evolução do Vai-Vai.',
  },
  {
    id: 'pro_tigues',
    name: 'Rogério Figueira (Tiguês)',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 91,
    age: 49,
    schoolId: 'sp_imperio_cv',
    affinitySchoolIds: ['sp_imperio_cv'],
    bio: 'Referência de gestão e desfiles luxuosos no Império de Casa Verde.',
  },
  {
    id: 'pro_sidnei_jr',
    name: 'Sidnei Carriuolo Jr.',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 88,
    age: 41,
    schoolId: 'sp_aguia_ouro',
    affinitySchoolIds: ['sp_aguia_ouro'],
    bio: 'Coordena o departamento de carnaval da Águia de Ouro.',
  },
  {
    id: 'pro_erica_ferreira',
    name: 'Érica Ferreira',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 88,
    age: 44,
    schoolId: 'sp_tom_maior',
    affinitySchoolIds: ['sp_tom_maior'],
    bio: 'Diretora de Carnaval e Harmonia da Tom Maior em 2026.',
  },
  {
    id: 'pro_marcao_barroca',
    name: 'Marcos Alexandre (Marcão)',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 87,
    age: 47,
    schoolId: 'sp_barroca',
    affinitySchoolIds: ['sp_barroca'],
    bio: 'Comanda a harmonia da Barroca Zona Sul no Anhembi.',
  },
  {
    id: 'pro_joao_ferro',
    name: 'João Ferro',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 87,
    age: 46,
    schoolId: 'sp_camisa_verde',
    affinitySchoolIds: ['sp_camisa_verde'],
    bio: 'Coordenação de carnaval do Camisa Verde e Branco.',
  },
  {
    id: 'pro_carlos_pires',
    name: 'Carlos Pires',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 88,
    age: 45,
    schoolId: 'sp_estrela_milenio',
    affinitySchoolIds: ['sp_estrela_milenio'],
    bio: 'Diretor de Carnaval da Estrela do Terceiro Milênio.',
  },
  {
    id: 'pro_jussara_felix',
    name: 'Jussara Félix',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 85,
    age: 44,
    schoolId: 'sp_colorado',
    affinitySchoolIds: ['sp_colorado'],
    bio: 'Direção de carnaval e pista da Colorado do Brás.',
  },
  {
    id: 'pro_raimundo_mum',
    name: 'Raimundo Mercadoria & Diego Falanga',
    role: 'diretor_carnaval',
    cityOrigin: 'SP',
    overall: 86,
    age: 47,
    schoolId: 'sp_mocidade_mooca',
    affinitySchoolIds: ['sp_mocidade_mooca'],
    bio: 'Direção de Carnaval da Mocidade Unida da Mooca na estreia no Especial 2026.',
  },
];

const GEN_FIRST_NAMES = [
  'Lucas', 'Mariana', 'Bruno', 'Fernanda', 'Carlos', 'Aline', 'Felipe', 'Juliana',
  'Eduardo', 'Camila', 'Gustavo', 'Patrícia', 'Vinícius', 'Beatriz', 'Marcelo', 'Carla',
  'Ricardo', 'Larissa', 'Henrique', 'Tatiana', 'Matheus', 'Vanessa', 'Daniel', 'Priscila',
  'Rogério', 'Renata', 'Alexandre', 'Simone', 'Tiago', 'Adriana', 'Leonardo', 'Mônica',
  'Sérgio', 'Luciana', 'Paulo', 'Elaine', 'Marcos', 'Cristiane', 'Fabiano', 'Daniela',
];

const GEN_LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha',
  'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Barros', 'Freitas', 'Barbosa', 'Pinto',
  'Moura', 'Cavalcanti', 'Dias', 'Castro', 'Campos', 'Cardoso', 'Teixeira', 'Nogueira',
];

function simpleHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildAttributesForRole(role: StaffRole, overall: number, seed: number): StaffAttributes {
  const jitter = (shift: number) => ((seed >> shift) % 9) - 4;
  const c = (v: number) => Math.max(35, Math.min(99, Math.round(v)));

  switch (role) {
    case 'carnavalesco':
      return {
        criatividade: c(overall + jitter(1)),
        luxo: c(overall + jitter(3)),
        leituraEnredo: c(overall + jitter(5)),
        custoBeneficio: c(overall + jitter(7)),
      };
    case 'interprete':
      return {
        potenciaVocal: c(overall + jitter(1)),
        empolgacao: c(overall + jitter(3)),
        afinacao: c(overall + jitter(5)),
      };
    case 'mestre_bateria':
      return {
        sustentacao: c(overall + jitter(1)),
        bossas: c(overall + jitter(3)),
        afinacaoNaipes: c(overall + jitter(5)),
      };
    case 'casal_mspb':
      return {
        sincronia: c(overall + jitter(1)),
        bailado: c(overall + jitter(3)),
        cortejo: c(overall + jitter(5)),
        resistencia: c(overall + jitter(7)),
      };
    case 'coreografo':
      return {
        impactoVisual: c(overall + jitter(1)),
        teatralidade: c(overall + jitter(3)),
        usoTripe: c(overall + jitter(5)),
      };
    case 'diretor_carnaval':
      return {
        organizacao: c(overall + jitter(1)),
        gestaoTempo: c(overall + jitter(3)),
        comandoComunidade: c(overall + jitter(5)),
      };
  }
}

export function calculateBaseSalary(overall: number, role: StaffRole): number {
  const roleMultiplier: Record<StaffRole, number> = {
    carnavalesco: 1.45,
    interprete: 1.05,
    mestre_bateria: 1.0,
    casal_mspb: 1.12,
    coreografo: 0.95,
    diretor_carnaval: 1.1,
  };

  // Curva exponencial + prêmio de grife para segmentos renomados (OVR 82+ sempre no topo da tabela salarial)
  const normalized = Math.max(0, (overall - 38) / 61);
  let raw = 6000 + Math.pow(normalized, 3.35) * 620000;
  if (overall >= 92) {
    raw *= 1.38 + (overall - 92) * 0.045;
  } else if (overall >= 88) {
    raw *= 1.24 + (overall - 88) * 0.035;
  } else if (overall >= 84) {
    raw *= 1.12 + (overall - 84) * 0.03;
  } else if (overall >= 80) {
    raw *= 1.04 + (overall - 80) * 0.02;
  }
  return Math.round((raw * roleMultiplier[role]) / 1000) * 1000;
}

export function buildInitialProfessionals(schools: Record<string, School>): Record<string, Professional> {
  const pros: Record<string, Professional> = {};
  const filledSlots = new Set<string>();

  // 1. Add notable real & historical professionals
  for (const seed of NOTABLE_PROFESSIONALS) {
    const h = simpleHash(seed.id);
    const salary = calculateBaseSalary(seed.overall, seed.role);
    const school = seed.schoolId ? schools[seed.schoolId] : undefined;
    const assignedSchoolId = school ? school.id : null;

    if (assignedSchoolId) {
      filledSlots.add(`${assignedSchoolId}:${seed.role}`);
    }

    const derivedCareerStart =
      seed.careerStartYear ?? Math.max(1960, 2027 - Math.max(1, seed.age - (18 + (h % 6))));

    pros[seed.id] = {
      id: seed.id,
      name: seed.name,
      role: seed.role,
      cityOrigin: seed.cityOrigin,
      overall: seed.overall,
      age: seed.age,
      salary,
      contractYears: seed.fixedRetirementYear
        ? Math.max(1, seed.fixedRetirementYear - 2027)
        : seed.exclusiveSchoolId
          ? 5
          : assignedSchoolId
            ? 1 + (h % 3)
            : 0,
      schoolId: assignedSchoolId,
      affinitySchoolIds: seed.affinitySchoolIds,
      isHistorical: seed.isHistorical,
      exclusiveSchoolId: seed.exclusiveSchoolId,
      fixedRetirementYear: seed.fixedRetirementYear,
      careerStartYear: derivedCareerStart,
      reputation: Math.max(30, Math.min(99, seed.overall + (seed.isHistorical ? 4 : 0) + ((h % 5) - 2))),
      bio: seed.bio,
      attributes: buildAttributesForRole(seed.role, seed.overall, h),
    };
  }

  // 1b. Reforço de nomes reais vivos (RJ Série Ouro/Prata & SP Especial/Acesso 1/Acesso 2 — Carnaval 2027)
  const EXTRA_REAL_STAFF_2027: Array<{
    id: string;
    name: string;
    role: StaffRole;
    city: CityId;
    ovr: number;
    schoolId: string | null;
    age: number;
  }> = [
    // Carnavalescos reais (RJ & SP)
    { id: 'real_c_mauro_quintaes', name: 'Mauro Quintaes', role: 'carnavalesco', city: 'RJ', ovr: 82, schoolId: 'rj_porto_pedra', age: 58 },
    { id: 'real_c_marcus_ferreira', name: 'Marcus Ferreira', role: 'carnavalesco', city: 'RJ', ovr: 83, schoolId: 'rj_estacio', age: 42 },
    { id: 'real_c_rodrigo_almeida', name: 'Rodrigo Almeida', role: 'carnavalesco', city: 'RJ', ovr: 79, schoolId: 'rj_uniao_ilha', age: 44 },
    { id: 'real_c_alex_carvalho', name: 'Alexandre Louzada', role: 'carnavalesco', city: 'RJ', ovr: 84, schoolId: 'rj_upm', age: 68 },
    { id: 'real_c_lucas_milato', name: 'Lucas Milato', role: 'carnavalesco', city: 'RJ', ovr: 78, schoolId: 'rj_upm', age: 33 },
    { id: 'real_c_annik_salmon', name: 'Annik Salmon', role: 'carnavalesco', city: 'RJ', ovr: 78, schoolId: 'rj_arranco', age: 45 },
    { id: 'real_c_cristiano_bara', name: 'Cristiano Bara', role: 'carnavalesco', city: 'RJ', ovr: 76, schoolId: 'rj_inocentes', age: 40 },
    { id: 'real_c_cid_carvalho', name: 'Cid Carvalho', role: 'carnavalesco', city: 'RJ', ovr: 80, schoolId: 'rj_imperio_serrano', age: 62 },
    { id: 'real_c_wagner_goncalves', name: 'Wagner Gonçalves', role: 'carnavalesco', city: 'SP', ovr: 82, schoolId: 'sp_tatuape', age: 46 },
    { id: 'real_c_andre_machado', name: 'André Machado', role: 'carnavalesco', city: 'SP', ovr: 81, schoolId: 'sp_imperio_cv', age: 53 },
    { id: 'real_c_leandro_barboza', name: 'Leandro Barboza', role: 'carnavalesco', city: 'RJ', ovr: 77, schoolId: 'rj_tradicao', age: 39 },
    { id: 'real_c_flavio_campello', name: 'Flávio Campello', role: 'carnavalesco', city: 'SP', ovr: 81, schoolId: 'sp_tom_maior', age: 50 },
    { id: 'real_c_fabio_ricardo', name: 'Fábio Ricardo', role: 'carnavalesco', city: 'SP', ovr: 82, schoolId: 'sp_rosas_ouro', age: 48 },
    { id: 'real_c_murilo_lobo', name: 'Murilo Lobo', role: 'carnavalesco', city: 'SP', ovr: 80, schoolId: 'sp_estrela_milenio', age: 43 },
    { id: 'real_c_caio_araujo', name: 'Caio Araújo', role: 'carnavalesco', city: 'SP', ovr: 86, schoolId: 'sp_mocidade_alegre', age: 34 },
    { id: 'real_c_pedro_alexandre', name: 'Pedro Alexandre (Magoo)', role: 'carnavalesco', city: 'SP', ovr: 79, schoolId: 'sp_barroca', age: 47 },
    { id: 'real_c_danilo_dantas', name: 'Danilo Dantas', role: 'carnavalesco', city: 'SP', ovr: 78, schoolId: 'sp_colorado', age: 36 },
    { id: 'real_c_nicolas_goncalves', name: 'Nicolas Gonçalves', role: 'carnavalesco', city: 'SP', ovr: 79, schoolId: 'sp_tucuruvi', age: 35 },
    { id: 'real_c_amauri_santos', name: 'Amauri Santos', role: 'carnavalesco', city: 'SP', ovr: 76, schoolId: 'sp_x9_paulistana', age: 54 },
    { id: 'real_c_mauro_xuxa', name: 'Mauro Xuxa', role: 'carnavalesco', city: 'SP', ovr: 77, schoolId: 'sp_peruche', age: 56 },
    { id: 'real_c_cahê_rodrigues', name: 'Cahê Rodrigues', role: 'carnavalesco', city: 'RJ', ovr: 80, schoolId: 'rj_sao_clemente', age: 52 },
    { id: 'real_c_severo_luzardo', name: 'Jaime Cezário', role: 'carnavalesco', city: 'RJ', ovr: 78, schoolId: 'rj_santa_cruz', age: 61 },
    { id: 'real_c_amarildo_mello', name: 'Amarildo de Mello', role: 'carnavalesco', city: 'RJ', ovr: 75, schoolId: 'rj_caprichosos', age: 55 },
    { id: 'real_c_roberto_monteiro', name: 'Roberto Monteiro', role: 'carnavalesco', city: 'RJ', ovr: 74, schoolId: 'rj_vigario_geral', age: 49 },
    { id: 'real_c_dudu_tavares', name: 'Guilherme Estevão', role: 'carnavalesco', city: 'RJ', ovr: 76, schoolId: 'rj_parque_acari', age: 32 },
    { id: 'real_c_rodrigo_meiners', name: 'Rodrigo Meiners', role: 'carnavalesco', city: 'SP', ovr: 75, schoolId: 'sp_perola_negra', age: 38 },
    { id: 'real_c_fabio_gouveia', name: 'Fábio Gouveia', role: 'carnavalesco', city: 'SP', ovr: 76, schoolId: 'sp_nene', age: 44 },
    { id: 'real_c_chico_spinosa', name: 'Chico Spinosa', role: 'carnavalesco', city: 'SP', ovr: 80, schoolId: null, age: 72 },
    { id: 'real_c_paulo_barros_fa', name: 'Paulo Menezes', role: 'carnavalesco', city: 'RJ', ovr: 77, schoolId: null, age: 58 },

    // Intérpretes reais (RJ & SP)
    { id: 'real_i_vitor_cunha', name: 'Vitor Cunha', role: 'interprete', city: 'RJ', ovr: 80, schoolId: 'rj_imperio_serrano', age: 33 },
    { id: 'real_i_wantuir', name: 'Wantuir Oliveira', role: 'interprete', city: 'RJ', ovr: 84, schoolId: 'rj_porto_pedra', age: 60 },
    { id: 'real_i_serginho_porto', name: 'Serginho do Porto', role: 'interprete', city: 'RJ', ovr: 82, schoolId: 'rj_estacio', age: 62 },
    { id: 'real_i_tem_tem', name: 'Tem-Tem Jr', role: 'interprete', city: 'RJ', ovr: 79, schoolId: 'rj_uniao_ilha', age: 41 },
    { id: 'real_i_danilo_cezar', name: 'Danilo Cezar', role: 'interprete', city: 'RJ', ovr: 78, schoolId: 'rj_vigario_geral', age: 35 },
    { id: 'real_i_nino_mil', name: 'Nino do Milênio', role: 'interprete', city: 'RJ', ovr: 81, schoolId: 'rj_niteroi', age: 45 },
    { id: 'real_i_thiago_brito', name: 'Thiago Brito', role: 'interprete', city: 'RJ', ovr: 78, schoolId: 'rj_inocentes', age: 40 },
    { id: 'real_i_pitty_menezes_b', name: 'Leonardo Bessa', role: 'interprete', city: 'RJ', ovr: 80, schoolId: 'rj_renascer', age: 47 },
    { id: 'real_i_charles_silva', name: 'Charles Silva', role: 'interprete', city: 'RJ', ovr: 77, schoolId: 'rj_em_cima_hora', age: 38 },
    { id: 'real_i_leozinho_nunes', name: 'Leozinho Nunes', role: 'interprete', city: 'RJ', ovr: 77, schoolId: 'rj_sao_clemente', age: 36 },
    { id: 'real_i_emerson_dias', name: 'Emerson Dias', role: 'interprete', city: 'RJ', ovr: 82, schoolId: 'rj_botafogo_sc', age: 49 },
    { id: 'real_i_luan_brito', name: 'Roninho', role: 'interprete', city: 'RJ', ovr: 75, schoolId: 'rj_santa_cruz', age: 42 },
    { id: 'real_i_tiganá', name: 'Tiganá', role: 'interprete', city: 'RJ', ovr: 76, schoolId: 'rj_parque_acari', age: 43 },
    { id: 'real_i_pâmela_falcao', name: 'Pâmela Falcão', role: 'interprete', city: 'RJ', ovr: 76, schoolId: 'rj_arranco', age: 33 },
    { id: 'real_i_léo_guimaraes', name: 'Bruno Ribas (SP)', role: 'interprete', city: 'SP', ovr: 81, schoolId: 'sp_independente', age: 47 },
    { id: 'real_i_rafael_tiquinho', name: 'Celsinho Mody', role: 'interprete', city: 'SP', ovr: 84, schoolId: 'sp_tatuape', age: 43 },
    { id: 'real_i_luiz_paulo', name: 'Luiz Paulo Jr', role: 'interprete', city: 'SP', ovr: 82, schoolId: 'sp_vai_vai', age: 41 },
    { id: 'real_i_serginho_sp', name: 'Serginho do Porto (SP)', role: 'interprete', city: 'SP', ovr: 81, schoolId: 'sp_aguia_ouro', age: 61 },
    { id: 'real_i_hudson_luiz', name: 'Hudson Luiz', role: 'interprete', city: 'SP', ovr: 80, schoolId: 'sp_tucuruvi', age: 39 },
    { id: 'real_i_carlos_jr', name: 'Carlos Júnior', role: 'interprete', city: 'SP', ovr: 86, schoolId: 'sp_rosas_ouro', age: 57 },
    { id: 'real_i_gilsinho_sp', name: 'Pixulé', role: 'interprete', city: 'SP', ovr: 80, schoolId: 'sp_barroca', age: 49 },
    { id: 'real_i_darlan_alves', name: 'Darlan Alves', role: 'interprete', city: 'SP', ovr: 83, schoolId: 'sp_estrela_milenio', age: 44 },
    { id: 'real_i_guilherme_kaua', name: 'Gui Cruz', role: 'interprete', city: 'SP', ovr: 81, schoolId: 'sp_mocidade_mooca', age: 34 },
    { id: 'real_i_léo_telles', name: 'Léo do Cavaco', role: 'interprete', city: 'SP', ovr: 79, schoolId: 'sp_colorado', age: 46 },
    { id: 'real_i_agnelo', name: 'Agnaldo Amaral', role: 'interprete', city: 'SP', ovr: 83, schoolId: 'sp_nene', age: 54 },
    { id: 'real_i_helber', name: 'Helber Medeiros', role: 'interprete', city: 'SP', ovr: 77, schoolId: 'sp_x9_paulistana', age: 38 },
    { id: 'real_i_rodrigo_xara', name: 'Rodrigo Xará', role: 'interprete', city: 'SP', ovr: 78, schoolId: 'sp_dom_bosco', age: 39 },
    { id: 'real_i_lucas_donato', name: 'Lucas Donato', role: 'interprete', city: 'SP', ovr: 77, schoolId: 'sp_perola_negra', age: 35 },
    { id: 'real_i_vaguinho', name: 'Vaguinho', role: 'interprete', city: 'SP', ovr: 82, schoolId: 'sp_camisa_verde', age: 55 },
    { id: 'real_i_freddy_vianna', name: 'Fredy Vianna', role: 'interprete', city: 'SP', ovr: 84, schoolId: 'sp_mancha_verde', age: 48 },
    { id: 'real_i_renê_sobral', name: 'Renê Sobral', role: 'interprete', city: 'SP', ovr: 85, schoolId: 'sp_dragoes_real', age: 54 },

    // Mestres de Bateria reais (RJ & SP)
    { id: 'real_b_pablo', name: 'Mestre Pablo', role: 'mestre_bateria', city: 'RJ', ovr: 83, schoolId: 'rj_porto_pedra', age: 42 },
    { id: 'real_b_vitinho', name: 'Mestre Vitinho', role: 'mestre_bateria', city: 'RJ', ovr: 84, schoolId: 'rj_imperio_serrano', age: 34 },
    { id: 'real_b_chuvisco', name: 'Mestre Chuvisco', role: 'mestre_bateria', city: 'RJ', ovr: 82, schoolId: 'rj_estacio', age: 46 },
    { id: 'real_b_marcelo', name: 'Mestre Marcelo Santos', role: 'mestre_bateria', city: 'RJ', ovr: 80, schoolId: 'rj_uniao_ilha', age: 39 },
    { id: 'real_b_dudu', name: 'Mestre Dudu', role: 'mestre_bateria', city: 'RJ', ovr: 82, schoolId: 'rj_upm', age: 37 },
    { id: 'real_b_paulinho_steves', name: 'Mestre Paulinho Steves', role: 'mestre_bateria', city: 'RJ', ovr: 81, schoolId: 'rj_uniao_marica', age: 44 },
    { id: 'real_b_branco', name: 'Mestre Branco Ribeiro', role: 'mestre_bateria', city: 'RJ', ovr: 79, schoolId: 'rj_niteroi', age: 41 },
    { id: 'real_b_caliquinho', name: 'Mestre Caliquinho', role: 'mestre_bateria', city: 'RJ', ovr: 79, schoolId: 'rj_sao_clemente', age: 36 },
    { id: 'real_b_washington_paz', name: 'Mestre Washington Paz', role: 'mestre_bateria', city: 'RJ', ovr: 78, schoolId: 'rj_inocentes', age: 45 },
    { id: 'real_b_laion', name: 'Mestre Laion Jorge', role: 'mestre_bateria', city: 'RJ', ovr: 77, schoolId: 'rj_unidos_bangu', age: 33 },
    { id: 'real_b_léo_capoeira', name: 'Mestre Léo Capoeira', role: 'mestre_bateria', city: 'RJ', ovr: 77, schoolId: 'rj_vigario_geral', age: 38 },
    { id: 'real_b_higor', name: 'Mestre Higor Silva', role: 'mestre_bateria', city: 'SP', ovr: 85, schoolId: 'sp_tatuape', age: 35 },
    { id: 'real_b_zoinho', name: 'Mestre Zoinho', role: 'mestre_bateria', city: 'SP', ovr: 84, schoolId: 'sp_imperio_cv', age: 46 },
    { id: 'real_b_tadeu', name: 'Mestre Tadeu', role: 'mestre_bateria', city: 'SP', ovr: 88, schoolId: 'sp_vai_vai', age: 70 },
    { id: 'real_b_serginho', name: 'Mestre Serginho', role: 'mestre_bateria', city: 'SP', ovr: 83, schoolId: 'sp_tucuruvi', age: 44 },
    { id: 'real_b_carlão', name: 'Mestre Carlão', role: 'mestre_bateria', city: 'SP', ovr: 84, schoolId: 'sp_tom_maior', age: 49 },
    { id: 'real_b_fernando_nene', name: 'Mestre Fernando Negão', role: 'mestre_bateria', city: 'SP', ovr: 82, schoolId: 'sp_barroca', age: 47 },
    { id: 'real_b_jeyson', name: 'Mestre Jeyson', role: 'mestre_bateria', city: 'SP', ovr: 81, schoolId: 'sp_camisa_verde', age: 36 },
    { id: 'real_b_vitor_velloso', name: 'Mestre Vitor Velloso', role: 'mestre_bateria', city: 'SP', ovr: 82, schoolId: 'sp_estrela_milenio', age: 34 },
    { id: 'real_b_dennison', name: 'Mestre Dennys', role: 'mestre_bateria', city: 'SP', ovr: 80, schoolId: 'sp_mocidade_mooca', age: 37 },
    { id: 'real_b_acerola', name: 'Mestre Acerola de Angola', role: 'mestre_bateria', city: 'SP', ovr: 80, schoolId: 'sp_colorado', age: 43 },
    { id: 'real_b_rafa_oliveira', name: 'Mestre Rafael Oliveira', role: 'mestre_bateria', city: 'SP', ovr: 82, schoolId: 'sp_rosas_ouro', age: 38 },
    { id: 'real_b_juca', name: 'Mestre Juca', role: 'mestre_bateria', city: 'SP', ovr: 83, schoolId: 'sp_aguia_ouro', age: 52 },
    { id: 'real_b_moleza', name: 'Mestre Moleza', role: 'mestre_bateria', city: 'SP', ovr: 81, schoolId: 'sp_vila_maria', age: 45 },
    { id: 'real_b_matheus_machado', name: 'Mestre Matheus Machado', role: 'mestre_bateria', city: 'SP', ovr: 79, schoolId: 'sp_nene', age: 31 },
    { id: 'real_b_kito', name: 'Mestre Kito', role: 'mestre_bateria', city: 'SP', ovr: 78, schoolId: 'sp_x9_paulistana', age: 40 },
    { id: 'real_b_nêgo', name: 'Mestre Nêgo', role: 'mestre_bateria', city: 'RJ', ovr: 83, schoolId: null, age: 66 },
    { id: 'real_b_ciça_disc', name: 'Mestre Casagrande', role: 'mestre_bateria', city: 'RJ', ovr: 84, schoolId: null, age: 52 },

    // Casais de Mestre-Sala e Porta-Bandeira reais (RJ & SP)
    { id: 'real_cp_thiaguinho_amanda', name: 'Thiaguinho Mendonça & Amanda Poblete', role: 'casal_mspb', city: 'RJ', ovr: 85, schoolId: 'rj_uniao_ilha', age: 34 },
    { id: 'real_cp_anderson_vanessa', name: 'Anderson Abreu & Eliza Xavier', role: 'casal_mspb', city: 'RJ', ovr: 82, schoolId: 'rj_imperio_serrano', age: 33 },
    { id: 'real_cp_rodrigo_joyce', name: 'Rodrigo França & Joyce Santos', role: 'casal_mspb', city: 'RJ', ovr: 81, schoolId: 'rj_porto_pedra', age: 35 },
    { id: 'real_cp_feliciano_alcione', name: 'Feliciano Junior & Alcione Carvalho', role: 'casal_mspb', city: 'RJ', ovr: 81, schoolId: 'rj_estacio', age: 37 },
    { id: 'real_cp_vinicius_jessica', name: 'Vinícius Antunes & Jéssica Ferreira', role: 'casal_mspb', city: 'RJ', ovr: 83, schoolId: 'rj_upm', age: 34 },
    { id: 'real_cp_fabricio_giovanna', name: 'Fabrício Pires & Giovanna Justo', role: 'casal_mspb', city: 'RJ', ovr: 82, schoolId: 'rj_uniao_marica', age: 32 },
    { id: 'real_cp_erick_thainara', name: 'Erick Sorriso & Thainara Matias', role: 'casal_mspb', city: 'RJ', ovr: 80, schoolId: 'rj_niteroi', age: 31 },
    { id: 'real_cp_diego_bruna', name: 'Diego Moreira & Bruna Santos', role: 'casal_mspb', city: 'SP', ovr: 84, schoolId: 'sp_tatuape', age: 33 },
    { id: 'real_cp_rodrigo_jessica', name: 'Rodrigo Antônio & Jéssica Gioz', role: 'casal_mspb', city: 'SP', ovr: 84, schoolId: 'sp_imperio_cv', age: 34 },
    { id: 'real_cp_renatinho_fabiana', name: 'Renatinho Trindade & Fabiana Cid', role: 'casal_mspb', city: 'SP', ovr: 82, schoolId: 'sp_vai_vai', age: 38 },
    { id: 'real_cp_luan_beatriz', name: 'Luan Caliel & Beatriz Teixeira', role: 'casal_mspb', city: 'SP', ovr: 81, schoolId: 'sp_tucuruvi', age: 30 },
    { id: 'real_cp_ruhan_karina', name: 'Ruhan & Karina Zamparolli', role: 'casal_mspb', city: 'SP', ovr: 83, schoolId: 'sp_tom_maior', age: 32 },
    { id: 'real_cp_marcos_lenita', name: 'Marcos Eduardo & Lenita Magrini', role: 'casal_mspb', city: 'SP', ovr: 81, schoolId: 'sp_barroca', age: 35 },
    { id: 'real_cp_alex_lyssandra', name: 'Alex Malbec & Lyssandra Grooters', role: 'casal_mspb', city: 'SP', ovr: 81, schoolId: 'sp_camisa_verde', age: 31 },
    { id: 'real_cp_jefferson_daniela', name: 'Jefferson Gomes & Daniela Motta', role: 'casal_mspb', city: 'SP', ovr: 82, schoolId: 'sp_estrela_milenio', age: 33 },
    { id: 'real_cp_jefferson_monique', name: 'Jefferson & Monalisa Bueno', role: 'casal_mspb', city: 'SP', ovr: 80, schoolId: 'sp_mocidade_mooca', age: 32 },
    { id: 'real_cp_everson_gisa', name: 'Everson Sena & Gisa Camillo', role: 'casal_mspb', city: 'SP', ovr: 80, schoolId: 'sp_colorado', age: 36 },
    { id: 'real_cp_uru_isabel', name: 'Uilian Cesário & Isabel Casagrande', role: 'casal_mspb', city: 'SP', ovr: 83, schoolId: 'sp_rosas_ouro', age: 37 },
    { id: 'real_cp_joao_ana', name: 'João Carlos & Ana Paula Sgarbi', role: 'casal_mspb', city: 'SP', ovr: 82, schoolId: 'sp_aguia_ouro', age: 34 },
    { id: 'real_cp_edgar_lais', name: 'Edgar Carobina & Laís Moreira', role: 'casal_mspb', city: 'SP', ovr: 82, schoolId: 'sp_vila_maria', age: 33 },

    // Diretores de Harmonia e Carnaval reais (RJ & SP)
    { id: 'real_h_julinho', name: 'Julinho Fonseca', role: 'diretor_carnaval', city: 'RJ', ovr: 82, schoolId: 'rj_porto_pedra', age: 51 },
    { id: 'real_h_jeferson', name: 'Jeferson Carlos', role: 'diretor_carnaval', city: 'RJ', ovr: 81, schoolId: 'rj_imperio_serrano', age: 44 },
    { id: 'real_h_marcos_rocha', name: 'Marco Antônio Marino', role: 'diretor_carnaval', city: 'RJ', ovr: 82, schoolId: 'rj_estacio', age: 54 },
    { id: 'real_h_dudu_falcao', name: 'Dudu Falcão', role: 'diretor_carnaval', city: 'RJ', ovr: 80, schoolId: 'rj_uniao_ilha', age: 47 },
    { id: 'real_h_cicero', name: 'Cícero Costa', role: 'diretor_carnaval', city: 'RJ', ovr: 83, schoolId: 'rj_upm', age: 49 },
    { id: 'real_h_tiago_brito', name: 'Wilsinho Alves', role: 'diretor_carnaval', city: 'RJ', ovr: 84, schoolId: 'rj_uniao_marica', age: 52 },
    { id: 'real_h_wallace_cap', name: 'Wallace Palhares', role: 'diretor_carnaval', city: 'RJ', ovr: 80, schoolId: 'rj_niteroi', age: 43 },
    { id: 'real_h_junior_schall', name: 'Júnior Schall', role: 'diretor_carnaval', city: 'SP', ovr: 86, schoolId: 'sp_mocidade_alegre', age: 53 },
    { id: 'real_h_erivelto', name: 'Erivelto Coelho', role: 'diretor_carnaval', city: 'SP', ovr: 83, schoolId: 'sp_tatuape', age: 48 },
    { id: 'real_h_rogério_felix', name: 'Rogério Félix', role: 'diretor_carnaval', city: 'SP', ovr: 82, schoolId: 'sp_imperio_cv', age: 50 },
    { id: 'real_h_luiz_robles', name: 'Luiz Robles', role: 'diretor_carnaval', city: 'SP', ovr: 82, schoolId: 'sp_vai_vai', age: 55 },
    { id: 'real_h_rodrigo_soares', name: 'Rodrigo Soares', role: 'diretor_carnaval', city: 'SP', ovr: 81, schoolId: 'sp_tucuruvi', age: 42 },
    { id: 'real_h_bruno_freitas', name: 'Bruno Freitas', role: 'diretor_carnaval', city: 'SP', ovr: 80, schoolId: 'sp_tom_maior', age: 39 },
    { id: 'real_h_marcio_ferreira', name: 'Márcio Ferreira', role: 'diretor_carnaval', city: 'SP', ovr: 80, schoolId: 'sp_barroca', age: 46 },
    { id: 'real_h_joao_victor', name: 'João Victor', role: 'diretor_carnaval', city: 'SP', ovr: 79, schoolId: 'sp_camisa_verde', age: 37 },
    { id: 'real_h_carlos_pires', name: 'Carlos Eduardo (Kadu)', role: 'diretor_carnaval', city: 'SP', ovr: 81, schoolId: 'sp_estrela_milenio', age: 44 },
    { id: 'real_h_evandro_santos', name: 'Evandro Souza', role: 'diretor_carnaval', city: 'SP', ovr: 81, schoolId: 'sp_rosas_ouro', age: 49 },
    { id: 'real_h_paolo_bianchi', name: 'Paolo Bianchi', role: 'diretor_carnaval', city: 'SP', ovr: 82, schoolId: 'sp_mancha_verde', age: 45 },
    { id: 'real_h_marcio_santana', name: 'Márcio Santana', role: 'diretor_carnaval', city: 'SP', ovr: 83, schoolId: 'sp_dragoes_real', age: 47 },
  ];

  for (const seed of EXTRA_REAL_STAFF_2027) {
    if (pros[seed.id]) continue;
    const h = simpleHash(seed.id);
    const slotKey = seed.schoolId ? `${seed.schoolId}:${seed.role}` : null;
    const assignedSchoolId =
      seed.schoolId && schools[seed.schoolId] && slotKey && !filledSlots.has(slotKey)
        ? seed.schoolId
        : null;
    if (assignedSchoolId) {
      filledSlots.add(`${assignedSchoolId}:${seed.role}`);
    }
    pros[seed.id] = {
      id: seed.id,
      name: seed.name,
      role: seed.role,
      cityOrigin: seed.city,
      overall: seed.ovr,
      reputation: Math.max(40, Math.min(98, seed.ovr + ((h % 5) - 2))),
      age: seed.age,
      salary: calculateBaseSalary(seed.ovr, seed.role),
      contractYears: assignedSchoolId ? 1 + (h % 3) : 0,
      schoolId: assignedSchoolId,
      affinitySchoolIds: assignedSchoolId ? [assignedSchoolId] : [],
      bio: `Profissional atuante no Carnaval de ${seed.city === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'} (temporada 2027).`,
      attributes: buildAttributesForRole(seed.role, seed.ovr, h),
    };
  }

  // 1c. Elencos completos com nomes reais para todas as escolas das últimas divisões (RJ Bronze/Avaliação & SP Bairros 2/3/Avaliação)
  for (const roster of LOWER_DIVISION_REAL_ROSTERS) {
    const school = schools[roster.schoolId];
    if (!school) continue;
    const div = INITIAL_DIVISIONS[school.divisionId];
    for (const role of ALL_STAFF_ROLES) {
      const slotKey = `${school.id}:${role}`;
      if (filledSlots.has(slotKey)) continue;
      const entry = roster.segments[role];
      if (!entry) continue;
      const id = `real_ld_${school.id}_${role}`;
      const h = simpleHash(id);
      const ovr = Math.max(42, Math.min(82, Math.round(roster.baseOvr + (entry.ovrOffset ?? 0))));
      filledSlots.add(slotKey);
      pros[id] = {
        id,
        name: entry.name,
        role,
        cityOrigin: roster.city,
        overall: ovr,
        reputation: Math.max(38, Math.min(84, ovr + ((h % 5) - 2))),
        age: entry.age,
        salary: calculateBaseSalary(ovr, role),
        contractYears: 1 + (h % 3),
        schoolId: school.id,
        affinitySchoolIds: h % 2 === 0 ? [school.id] : [],
        bio: `Profissional real atuante na ${school.shortName} (${div?.shortName ?? school.divisionId} · ${roster.city}).`,
        attributes: buildAttributesForRole(role, ovr, h),
      };
    }
  }

  // 1d. Agentes livres reais adicionais para divisões de acesso, bairros e avaliação
  for (const fa of LOWER_DIVISION_REAL_FREE_AGENTS) {
    if (pros[fa.id]) continue;
    const h = simpleHash(fa.id);
    pros[fa.id] = {
      id: fa.id,
      name: fa.name,
      role: fa.role,
      cityOrigin: fa.city,
      overall: fa.overall,
      reputation: Math.max(36, Math.min(82, fa.overall + ((h % 5) - 2))),
      age: fa.age,
      salary: calculateBaseSalary(fa.overall, fa.role),
      contractYears: 0,
      schoolId: null,
      affinitySchoolIds: [],
      bio: `Profissional real disponível no mercado do Carnaval de ${fa.city === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'}.`,
      attributes: buildAttributesForRole(fa.role, fa.overall, h),
    };
  }

  // 2. Fill remaining staff slots for every single school across all divisions
  for (const school of Object.values(schools)) {
    const div = INITIAL_DIVISIONS[school.divisionId];
    for (const role of ALL_STAFF_ROLES) {
      const slotKey = `${school.id}:${role}`;
      if (filledSlots.has(slotKey)) continue;

      const id = `gen_${school.id}_${role}`;
      const h = simpleHash(id);
      const baseOvr = Math.max(
        44,
        Math.min(91, Math.round(school.prestige - 2 + ((h % 9) - 4) - (div.tier > 3 ? 2 : 0)))
      );

      let name: string;
      if (role === 'casal_mspb') {
        const f1 = GEN_FIRST_NAMES[(h % 20) * 2];
        const l1 = GEN_LAST_NAMES[(h >> 3) % GEN_LAST_NAMES.length];
        const f2 = GEN_FIRST_NAMES[((h >> 2) % 20) * 2 + 1];
        const l2 = GEN_LAST_NAMES[(h >> 5) % GEN_LAST_NAMES.length];
        name = `${f1} ${l1} & ${f2} ${l2}`;
      } else if (role === 'mestre_bateria') {
        const f = GEN_FIRST_NAMES[(h % 20) * 2];
        const l = GEN_LAST_NAMES[(h >> 4) % GEN_LAST_NAMES.length];
        name = `Mestre ${f} ${l}`;
      } else {
        const f = GEN_FIRST_NAMES[h % GEN_FIRST_NAMES.length];
        const l = GEN_LAST_NAMES[(h >> 4) % GEN_LAST_NAMES.length];
        name = `${f} ${l}`;
      }

      const age = 26 + (h % 34);
      const salary = calculateBaseSalary(baseOvr, role);

      pros[id] = {
        id,
        name,
        role,
        cityOrigin: school.city,
        overall: baseOvr,
        age,
        salary,
        contractYears: 1 + (h % 3),
        schoolId: school.id,
        affinitySchoolIds: h % 3 === 0 ? [school.id] : [],
        bio: `Profissional formado na escola de samba ${school.shortName}, com atuação consistente na ${div.shortName}.`,
        attributes: buildAttributesForRole(role, baseOvr, h),
      };
    }
  }

  // 3. Generate a rich Free-Agent Market (42 professionals across tiers & roles)
  for (let i = 0; i < 42; i++) {
    const role = ALL_STAFF_ROLES[i % ALL_STAFF_ROLES.length];
    const city: CityId = i % 2 === 0 ? 'RJ' : 'SP';
    const id = `fa_${city.toLowerCase()}_${role}_${i}`;
    const h = simpleHash(id);
    const tierBand = i % 3; // 0 = elite/mid-high, 1 = mid, 2 = acesso/bairros
    const overall =
      tierBand === 0
        ? 82 + (h % 11)
        : tierBand === 1
          ? 66 + (h % 14)
          : 48 + (h % 16);

    let name: string;
    if (role === 'casal_mspb') {
      const f1 = GEN_FIRST_NAMES[(h % 20) * 2];
      const f2 = GEN_FIRST_NAMES[((h >> 3) % 20) * 2 + 1];
      const l = GEN_LAST_NAMES[(h >> 5) % GEN_LAST_NAMES.length];
      name = `${f1} & ${f2} ${l}`;
    } else if (role === 'mestre_bateria') {
      const f = GEN_FIRST_NAMES[(h % 20) * 2];
      const l = GEN_LAST_NAMES[(h >> 4) % GEN_LAST_NAMES.length];
      name = `Mestre ${f} ${l}`;
    } else {
      const f = GEN_FIRST_NAMES[h % GEN_FIRST_NAMES.length];
      const l = GEN_LAST_NAMES[(h >> 4) % GEN_LAST_NAMES.length];
      name = `${f} ${l}`;
    }

    pros[id] = {
      id,
      name,
      role,
      cityOrigin: city,
      overall,
      age: 25 + (h % 36),
      salary: calculateBaseSalary(overall, role),
      contractYears: 0,
      schoolId: null,
      affinitySchoolIds: [],
      bio: `Agente livre disponível no mercado do carnaval (${city}).`,
      attributes: buildAttributesForRole(role, overall, h),
    };
  }

  return pros;
}

/**
 * Gera os 6 segmentos fundadores para uma escola de samba recém-criada pelo jogador,
 * com overall e salários compatíveis com o prestígio e a divisão de estreia.
 */
export function generateStaffForNewSchool(
  school: School,
  division: Division
): Record<string, Professional> {
  const pros: Record<string, Professional> = {};

  for (const role of ALL_STAFF_ROLES) {
    const id = `gen_${school.id}_${role}`;
    const h = simpleHash(id);
    const baseOvr = Math.max(
      44,
      Math.min(86, Math.round(school.prestige - 2 + ((h % 9) - 4) - (division.tier > 3 ? 2 : 0)))
    );

    let name: string;
    if (role === 'casal_mspb') {
      const f1 = GEN_FIRST_NAMES[(h % 20) * 2];
      const l1 = GEN_LAST_NAMES[(h >> 3) % GEN_LAST_NAMES.length];
      const f2 = GEN_FIRST_NAMES[((h >> 2) % 20) * 2 + 1];
      const l2 = GEN_LAST_NAMES[(h >> 5) % GEN_LAST_NAMES.length];
      name = `${f1} ${l1} & ${f2} ${l2}`;
    } else if (role === 'mestre_bateria') {
      const f = GEN_FIRST_NAMES[(h % 20) * 2];
      const l = GEN_LAST_NAMES[(h >> 4) % GEN_LAST_NAMES.length];
      name = `Mestre ${f} ${l}`;
    } else {
      const f = GEN_FIRST_NAMES[h % GEN_FIRST_NAMES.length];
      const l = GEN_LAST_NAMES[(h >> 4) % GEN_LAST_NAMES.length];
      name = `${f} ${l}`;
    }

    pros[id] = {
      id,
      name,
      role,
      cityOrigin: school.city,
      overall: baseOvr,
      age: 26 + (h % 30),
      salary: calculateBaseSalary(baseOvr, role),
      contractYears: 2,
      schoolId: school.id,
      affinitySchoolIds: [school.id],
      bio: `Segmento fundador da ${school.shortName}, estreante no ${division.shortName}.`,
      attributes: buildAttributesForRole(role, baseOvr, h),
    };
  }

  return pros;
}


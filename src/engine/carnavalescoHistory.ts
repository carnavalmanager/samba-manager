/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CarnavalescoCVEntry,
  CarnavalescoQuesitoGrade,
  CarnavalescoSeasonRecord,
  CityId,
  Division,
  DivisionId,
  GameState,
  IntTenths,
  Professional,
  QuesitoId,
  School,
  SchoolParadeResult,
} from '../types/carnaval';

const PLAYER_CARNAVALESCO_ID = 'pro_player_carnavalesco';

export const CARNAVALESCO_HISTORY_QUESITOS: Array<'enredo' | 'alegorias' | 'fantasias'> = [
  'enredo',
  'alegorias',
  'fantasias',
];

function simpleHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function makeHistoricalGrade(
  quesitoId: 'enredo' | 'alegorias' | 'fantasias',
  avgTenths: number,
  wonAward = false
): CarnavalescoQuesitoGrade {
  const clamped = clamp(Number(avgTenths.toFixed(2)), 94.0, 100.0);
  // Simula 3 notas válidas coerentes com a média histórica (padrão 30,0 máx.)
  const targetSum = Math.round(clamped * 3);
  const s1 = clamp(Math.ceil(targetSum / 3), 90, 100);
  const s2 = clamp(Math.floor((targetSum - s1) / 2), 90, 100);
  const s3 = clamp(targetSum - s1 - s2, 90, 100);
  const scores = [s1, s2, s3].sort((a, b) => b - a);
  const validSumTenths = scores[0] + scores[1] + scores[2];
  const exactAvg = Number((validSumTenths / 3).toFixed(2));
  const gabaritou = validSumTenths >= 300;
  return {
    quesitoId,
    avgTenths: exactAvg,
    validSumTenths,
    maxPossibleTenths: 300,
    scores,
    gabaritou,
    wonAward,
  };
}

interface CuratedSeasonSeed {
  year: number;
  schoolId: string;
  schoolName?: string;
  divisionId?: DivisionId;
  enredo: string;
  rank: number;
  totalSchools: number;
  status?: SchoolParadeResult['status'];
  enredoAvg: number;
  alegoriasAvg: number;
  fantasiasAvg: number;
  awards?: QuesitoId[];
  note?: string;
}

const CURATED_CARNAVALESCO_SEASONS: Record<string, CuratedSeasonSeed[]> = {
  pro_leandro_vieira: [
    {
      year: 2026,
      schoolId: 'rj_imperatriz',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Camaleônico — Ney Matogrosso na Sapucaí',
      rank: 3,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
      awards: ['fantasias'],
    },
    {
      year: 2025,
      schoolId: 'rj_imperatriz',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Ómi Tútú ao Olúfon — Água Fresca para o Senhor de Ifón',
      rank: 3,
      totalSchools: 12,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'fantasias'],
    },
    {
      year: 2024,
      schoolId: 'rj_imperatriz',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Com a Sorte Virada pra Lua Segundo o Testamento da Cigana Esmeralda',
      rank: 2,
      totalSchools: 12,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
      note: 'Vice-campeão do Grupo Especial',
    },
    {
      year: 2023,
      schoolId: 'rj_imperatriz',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'O Aperreio do Cabra Que o Excomungado Tratou com Má-Querença e o Santíssimo Não Deu Guarida',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'fantasias'],
      note: 'Tricampeão do Grupo Especial (9º título da Imperatriz)',
    },
    {
      year: 2019,
      schoolId: 'rj_mangueira',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'História pra Ninar Gente Grande',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'fantasias'],
      note: 'Bicampeão no Grupo Especial',
    },
    {
      year: 2016,
      schoolId: 'rj_mangueira',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Maria Bethânia: A Menina dos Olhos de Oyá',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
      awards: ['enredo'],
      note: '1º título no Grupo Especial',
    },
  ],
  pro_tarcisio_zanon: [
    {
      year: 2026,
      schoolId: 'rj_viradouro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Pra Cima, Ciça!',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias', 'enredo'],
      note: 'Tetracampeonato da Viradouro (3º título no Especial)',
    },
    {
      year: 2025,
      schoolId: 'rj_viradouro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Malunguinho: O Mensageiro de Três Mundos',
      rank: 4,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
    },
    {
      year: 2024,
      schoolId: 'rj_viradouro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Arroboboi, Dangbé',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'alegorias', 'fantasias'],
      note: 'Desfile histórico com pontuação perfeita (270,0)',
    },
    {
      year: 2023,
      schoolId: 'rj_viradouro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Rosa Maria Egipcíaca',
      rank: 2,
      totalSchools: 12,
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      note: 'Vice-campeão por décimos',
    },
    {
      year: 2020,
      schoolId: 'rj_viradouro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Viradouro de Alma Lavada',
      rank: 1,
      totalSchools: 13,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['fantasias'],
      note: 'Campeão do Grupo Especial (em dupla com Marcus Ferreira)',
    },
    {
      year: 2019,
      schoolId: 'rj_estacio',
      divisionId: 'RJ_OURO',
      enredo: 'A Fé Que Emerge das Águas',
      rank: 1,
      totalSchools: 13,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      note: 'Campeão da Série A / Acesso',
    },
  ],
  pro_haddad_bora: [
    {
      year: 2026,
      schoolId: 'rj_vila_isabel',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Macumbembê, Samborembá: Sonhei Que um Sambista Sonhou a África',
      rank: 4,
      totalSchools: 12,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
      awards: ['enredo'],
    },
    {
      year: 2025,
      schoolId: 'rj_grande_rio',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Pororocas Parawaras: As Águas dos Meus Encantos nas Contas dos Curimbós',
      rank: 2,
      totalSchools: 12,
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias'],
      note: 'Vice-campeões do Grupo Especial',
    },
    {
      year: 2024,
      schoolId: 'rj_grande_rio',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Nosso Destino é Ser Onça',
      rank: 3,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
    },
    {
      year: 2022,
      schoolId: 'rj_grande_rio',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Fala, Majeté! Sete Chaves de Exu',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'alegorias', 'fantasias'],
      note: '1º título inédito da Grande Rio no Especial',
    },
    {
      year: 2019,
      schoolId: 'rj_cubango',
      divisionId: 'RJ_OURO',
      enredo: 'Igbá Cubango — A Alma das Coisas e a Arte dos Milagres',
      rank: 2,
      totalSchools: 13,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
      note: 'Vice-campeões da Série A',
    },
  ],
  pro_joao_vitor: [
    {
      year: 2026,
      schoolId: 'rj_beija_flor',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Bembé do Mercado — Fé e Liberdade em Santo Amaro',
      rank: 2,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['fantasias'],
      note: 'Vice-campeão do Grupo Especial',
    },
    {
      year: 2025,
      schoolId: 'rj_beija_flor',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Laíla de Todos os Santos, Laíla de Todos os Sambas',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'alegorias'],
      note: 'Campeão do Grupo Especial em Nilópolis (15º título)',
    },
    {
      year: 2024,
      schoolId: 'rj_beija_flor',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Um Delírio de Carnaval na Maceió de Rás Gonguila',
      rank: 8,
      totalSchools: 12,
      enredoAvg: 99.3,
      alegoriasAvg: 99.3,
      fantasiasAvg: 99.7,
    },
    {
      year: 2023,
      schoolId: 'rj_tuiuti',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Mogangueiro da Cara Preta',
      rank: 8,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.3,
      fantasiasAvg: 99.7,
    },
  ],
  pro_jorge_silveira: [
    {
      year: 2026,
      schoolId: 'rj_salgueiro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'A Delirante Jornada Carnavalesca da Professora Rosa Magalhães',
      rank: 5,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
    },
    {
      year: 2024,
      schoolId: 'sp_mocidade_alegre',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Brasiléia Desvairada: A Busca de Mário de Andrade por um País',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'fantasias'],
      note: 'Bicampeão consecutivo em São Paulo',
    },
    {
      year: 2023,
      schoolId: 'sp_mocidade_alegre',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Yasuke',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'alegorias'],
      note: 'Campeão do Grupo Especial de São Paulo',
    },
    {
      year: 2022,
      schoolId: 'sp_dragoes_real',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Adoniran',
      rank: 7,
      totalSchools: 14,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
    },
  ],
  pro_sidnei_franca: [
    {
      year: 2026,
      schoolId: 'rj_mangueira',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Mestre Sacaca do Encanto Tucuju — O Guardião da Amazônia Negra',
      rank: 6,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
    },
    {
      year: 2025,
      schoolId: 'rj_mangueira',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'À Flor da Terra — No Rio da Negritude Entre Dores e Paixões',
      rank: 6,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.3,
      fantasiasAvg: 100.0,
    },
    {
      year: 2020,
      schoolId: 'sp_aguia_ouro',
      divisionId: 'SP_ESPECIAL',
      enredo: 'O Poder do Saber — Se Saber é Poder, Quem Sabe Faz a Hora, Não Espera Acontecer',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'alegorias'],
      note: '1º título inédito da Águia de Ouro em SP',
    },
    {
      year: 2014,
      schoolId: 'sp_mocidade_alegre',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Andar com Fé Eu Vou... Que a Fé Não Costuma Falhar',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Tricampeão consecutivo pela Mocidade Alegre',
    },
    {
      year: 2013,
      schoolId: 'sp_mocidade_alegre',
      divisionId: 'SP_ESPECIAL',
      enredo: 'A Sedução Me Fez Provar, Me Entregar à Tentação...',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
      note: 'Bicampeão em SP',
    },
    {
      year: 2012,
      schoolId: 'sp_mocidade_alegre',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Ojuobá — No Céu, os Olhos do Rei... Na Terra, a Morada dos Milagres',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      note: 'Campeão do Grupo Especial de SP',
    },
  ],
  pro_renato_lage: [
    {
      year: 2025,
      schoolId: 'rj_mocidade',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Voltando para o Futuro — Não Há Limites pra Sonhar',
      rank: 11,
      totalSchools: 12,
      enredoAvg: 99.0,
      alegoriasAvg: 99.3,
      fantasiasAvg: 99.0,
    },
    {
      year: 2023,
      schoolId: 'rj_portela',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'O Azul Que Vem do Infinito (Centenário)',
      rank: 10,
      totalSchools: 12,
      enredoAvg: 99.0,
      alegoriasAvg: 99.3,
      fantasiasAvg: 99.3,
    },
    {
      year: 2009,
      schoolId: 'rj_salgueiro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Tambor',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias', 'enredo'],
      note: 'Quebrou jejum de 16 anos do Salgueiro',
    },
    {
      year: 1996,
      schoolId: 'rj_mocidade',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Criador e Criatura',
      rank: 1,
      totalSchools: 18,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias'],
      note: 'Tricampeão pela Mocidade Independente',
    },
    {
      year: 1991,
      schoolId: 'rj_mocidade',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Chuê, Chuá, As Águas Vão Rolar',
      rank: 1,
      totalSchools: 16,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Bicampeão consecutivo em Padre Miguel',
    },
    {
      year: 1990,
      schoolId: 'rj_mocidade',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Vira Virou, a Mocidade Chegou',
      rank: 1,
      totalSchools: 16,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Revolução hi-tech na Sapucaí',
    },
  ],
  pro_paulo_barros: [
    {
      year: 2025,
      schoolId: 'rj_vila_isabel',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Quanto Mais Eu Rezo, Mais Assombração Aparece!',
      rank: 8,
      totalSchools: 12,
      enredoAvg: 99.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.3,
    },
    {
      year: 2017,
      schoolId: 'rj_portela',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Quem Nunca Sentiu o Corpo Arrepiar ao Ver Esse Rio Passar...',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      awards: ['alegorias'],
      note: 'Fim do jejum de 33 anos da Portela (4º título no Especial)',
    },
    {
      year: 2014,
      schoolId: 'rj_unidos_tijuca',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Acelera, Tijuca! (Ayrton Senna)',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 99.7,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Tricampeão pela Unidos da Tijuca',
    },
    {
      year: 2012,
      schoolId: 'rj_unidos_tijuca',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'O Dia em Que Toda a Realeza Desembarcou na Avenida para Coroar o Rei Luiz do Sertão',
      rank: 1,
      totalSchools: 13,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Bicampeão na Tijuca',
    },
    {
      year: 2010,
      schoolId: 'rj_unidos_tijuca',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'É Segredo!',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias', 'enredo'],
      note: '1º título histórico na Sapucaí',
    },
  ],
  pro_caio_araujo: [
    {
      year: 2026,
      schoolId: 'sp_mocidade_alegre',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Malunga Léa — Rapsódia de uma Deusa Negra',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo', 'fantasias'],
      note: 'Campeão do Grupo Especial de SP (13º título da Morada)',
    },
    {
      year: 2025,
      schoolId: 'sp_mocidade_alegre',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Quem Não Pode com Mandinga Não Carrega Patuá',
      rank: 4,
      totalSchools: 14,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
    },
  ],
  pro_jorge_freitas: [
    {
      year: 2026,
      schoolId: 'sp_dragoes_real',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Guerreiras Icamiabas — Uma Lendária História de Força e Resistência',
      rank: 3,
      totalSchools: 14,
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      awards: ['alegorias'],
    },
    {
      year: 2024,
      schoolId: 'sp_dragoes_real',
      divisionId: 'SP_ESPECIAL',
      enredo: 'África — Uma Constelação de Reis e Rainhas',
      rank: 2,
      totalSchools: 14,
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Vice-campeão empatado na pontuação máxima',
    },
    {
      year: 2022,
      schoolId: 'sp_mancha_verde',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Planeta Água',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias', 'enredo'],
      note: 'Bicampeão pela Mancha Verde',
    },
    {
      year: 2019,
      schoolId: 'sp_mancha_verde',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Oxalá, Salve a Princesa! A Saga de uma Guerreira Negra',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: '1º título inédito da Mancha Verde',
    },
    {
      year: 2016,
      schoolId: 'sp_imperio_cv',
      divisionId: 'SP_ESPECIAL',
      enredo: 'O Império dos Mistérios',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias'],
      note: 'Tricampeonato da Casa Verde',
    },
    {
      year: 2010,
      schoolId: 'sp_rosas_ouro',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Cacau: Um Grão Precioso Que Virou Chocolate, e Sem Dúvida Se Transformou no Melhor Presente!',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      note: 'Campeão com a Rosas de Ouro',
    },
  ],
  pro_wagner_santos: [
    {
      year: 2026,
      schoolId: 'sp_tatuape',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Plantar para Colher e Alimentar: Tem Muita Terra Sem Gente, Tem Muita Gente Sem Terra',
      rank: 5,
      totalSchools: 14,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
    },
    {
      year: 2018,
      schoolId: 'sp_tatuape',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Maranhão: Os Tambores Vão Ecoar na Terra da Encantaria',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Bicampeão consecutivo pelo Tatuapé',
    },
    {
      year: 2017,
      schoolId: 'sp_tatuape',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Mãe África Conta a Sua História: Do Berço Sagrado da Humanidade à Abençoada Terra do Grande Zimbabwe',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      note: '1º título inédito do Tatuapé no Especial',
    },
  ],
  pro_fabio_ricardo: [
    {
      year: 2025,
      schoolId: 'sp_rosas_ouro',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Os Jogos da Humanidade — A Grande Jogada da Roseira',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['fantasias'],
      note: 'Campeão do Grupo Especial de SP com a Rosas de Ouro',
    },
    {
      year: 2017,
      schoolId: 'rj_grande_rio',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Ivete do Rio ao Rio',
      rank: 5,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
    },
  ],
  pro_alexandre_louzada: [
    {
      year: 2026,
      schoolId: 'sp_aguia_ouro',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Mokum Amsterdã — O Voo da Águia à Cidade Mais Liberal da Europa',
      rank: 7,
      totalSchools: 14,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
    },
    {
      year: 2017,
      schoolId: 'rj_mocidade',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'As Mil e Uma Noites de uma Mocidade pra Lá de Marrakesh',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Campeão do Grupo Especial carioca',
    },
    {
      year: 2015,
      schoolId: 'sp_vai_vai',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Simplesmente Elis — A Fábula de uma Voz na Transversal do Tempo',
      rank: 1,
      totalSchools: 14,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Campeão do Grupo Especial de SP',
    },
    {
      year: 2011,
      schoolId: 'rj_beija_flor',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'A Simplicidade de um Rei (Roberto Carlos)',
      rank: 1,
      totalSchools: 12,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Multicampeão em Nilópolis',
    },
  ],
  pro_marcus_ferreira: [
    {
      year: 2025,
      schoolId: 'rj_estacio',
      divisionId: 'RJ_OURO',
      enredo: 'O Leão Se Encontra no Mar de Obaluaê',
      rank: 3,
      totalSchools: 16,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
    },
    {
      year: 2020,
      schoolId: 'rj_viradouro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Viradouro de Alma Lavada',
      rank: 1,
      totalSchools: 13,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      note: 'Campeão do Grupo Especial carioca',
    },
  ],
  pro_tiago_martins: [
    {
      year: 2026,
      schoolId: 'rj_niteroi',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Estreia Histórica na Marquês de Sapucaí',
      rank: 12,
      totalSchools: 12,
      status: 'relegated',
      enredoAvg: 98.7,
      alegoriasAvg: 98.3,
      fantasiasAvg: 98.7,
    },
    {
      year: 2025,
      schoolId: 'rj_niteroi',
      divisionId: 'RJ_OURO',
      enredo: 'Vixe Maria! — Atravessando a Baía',
      rank: 1,
      totalSchools: 16,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      note: 'Campeão da Série Ouro e acesso inédito ao Especial',
    },
  ],
  pro_edson_pereira: [
    {
      year: 2026,
      schoolId: 'rj_uniao_marica',
      divisionId: 'RJ_OURO',
      enredo: 'Berenguendéns e Balangandãs',
      rank: 1,
      totalSchools: 15,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['alegorias'],
      note: 'Campeão da Série Ouro — acesso inédito de Maricá ao Especial',
    },
    {
      year: 2024,
      schoolId: 'rj_salgueiro',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Hutukara',
      rank: 4,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
    },
  ],
  pro_antonio_gonzaga: [
    {
      year: 2026,
      schoolId: 'rj_grande_rio',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'A Nação do Mangue',
      rank: 7,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.3,
      fantasiasAvg: 99.7,
    },
    {
      year: 2025,
      schoolId: 'rj_portela',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Cantar Será Buscar o Caminho Que Vai Dar no Sol — Milton Nascimento',
      rank: 5,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
    },
    {
      year: 2024,
      schoolId: 'rj_portela',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Um Defeito de Cor',
      rank: 5,
      totalSchools: 12,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
      awards: ['enredo'],
    },
  ],
  pro_andre_rodrigues: [
    {
      year: 2026,
      schoolId: 'rj_portela',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'O Mistério do Príncipe do Bará — A Oração do Negrinho e a Ressurreição de Sua Coroa',
      rank: 8,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.3,
      fantasiasAvg: 99.7,
    },
    {
      year: 2025,
      schoolId: 'rj_portela',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Cantar Será Buscar o Caminho Que Vai Dar no Sol — Milton Nascimento',
      rank: 5,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.7,
    },
  ],
  pro_jack_vasconcelos: [
    {
      year: 2025,
      schoolId: 'rj_tuiuti',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Quem Tem Medo de Xica Manicongo?',
      rank: 10,
      totalSchools: 12,
      enredoAvg: 99.7,
      alegoriasAvg: 99.3,
      fantasiasAvg: 99.3,
    },
    {
      year: 2018,
      schoolId: 'rj_tuiuti',
      divisionId: 'RJ_ESPECIAL',
      enredo: 'Meu Deus, Meu Deus, Está Extinta a Escravidão?',
      rank: 2,
      totalSchools: 13,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
      awards: ['enredo'],
      note: 'Vice-campeonato histórico do Tuiuti',
    },
  ],
  pro_mauro_quintaes: [
    {
      year: 2025,
      schoolId: 'rj_porto_pedra',
      divisionId: 'RJ_OURO',
      enredo: 'A História Que a Gente Conta na Avenida',
      rank: 4,
      totalSchools: 16,
      enredoAvg: 99.3,
      alegoriasAvg: 99.7,
      fantasiasAvg: 99.3,
    },
    {
      year: 2023,
      schoolId: 'rj_porto_pedra',
      divisionId: 'RJ_OURO',
      enredo: 'A Invenção da Amazônia',
      rank: 1,
      totalSchools: 15,
      status: 'champion',
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
      note: 'Campeão da Série Ouro',
    },
  ],
  pro_rayner_pereira: [
    {
      year: 2026,
      schoolId: 'sp_gavioes',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Vozes Ancestrais para um Novo Amanhã',
      rank: 2,
      totalSchools: 14,
      enredoAvg: 100.0,
      alegoriasAvg: 100.0,
      fantasiasAvg: 100.0,
      awards: ['enredo'],
      note: 'Vice-campeões do Grupo Especial de SP',
    },
    {
      year: 2025,
      schoolId: 'sp_gavioes',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Irin Ajó Emi Ojisé — A Viagem do Espírito Mensageiro',
      rank: 3,
      totalSchools: 14,
      enredoAvg: 100.0,
      alegoriasAvg: 99.7,
      fantasiasAvg: 100.0,
    },
  ],
  pro_leandro_barbosa: [
    {
      year: 2026,
      schoolId: 'sp_imperio_cv',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Império dos Balangandãs: Joias Negras Afro-Brasileiras',
      rank: 4,
      totalSchools: 14,
      enredoAvg: 99.7,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
    },
    {
      year: 2024,
      schoolId: 'sp_imperio_cv',
      divisionId: 'SP_ESPECIAL',
      enredo: 'Fafá — A Cabocla Mística em Rituais da Floresta',
      rank: 6,
      totalSchools: 14,
      enredoAvg: 99.7,
      alegoriasAvg: 100.0,
      fantasiasAvg: 99.7,
    },
  ],
};

const HISTORICAL_GENERIC_ENREDOS = [
  'Os Tambores da Ancestralidade',
  'Caminhos do Ouro e da Fé Popular',
  'Cores do Sertão em Festa na Avenida',
  'As Águas Sagradas da Nossa Terra',
  'Memórias de um Bairro em Poesia',
  'O Brilho dos Mestres do Samba',
  'Lendas da Floresta e dos Encantados',
  'Sonhos de Liberdade no Horizonte',
  'O Canto das Matrizes Brasileiras',
  'Retratos de um Brasil Profundo',
  'A Magia das Festas Populares',
  'Herança de Luta, Arte e Devoção',
];

/**
 * Gera histórico pré-2027 coerente (curado para nomes reais + determinístico para carnavalescos gerados)
 * para qualquer carnavalesco controlado pela IA. O jogador (`pro_player_carnavalesco`) inicia zerado em 2027.
 */
export function buildPre2027CarnavalescoHistory(
  pro: Professional,
  schools: Record<string, School>,
  divisions: Record<DivisionId, Division>,
  leagues: GameState['leagues']
): CarnavalescoSeasonRecord[] {
  if (pro.role !== 'carnavalesco' || pro.id === PLAYER_CARNAVALESCO_ID) {
    return [];
  }

  const curated = CURATED_CARNAVALESCO_SEASONS[pro.id];
  if (curated && curated.length > 0) {
    return curated
      .map((seed): CarnavalescoSeasonRecord => {
        const school = schools[seed.schoolId];
        const divId = seed.divisionId ?? school?.divisionId ?? (pro.cityOrigin === 'RJ' ? 'RJ_ESPECIAL' : 'SP_ESPECIAL');
        const div = divisions[divId];
        const league = div ? leagues[div.leagueId] : undefined;
        const tier = div?.tier ?? 1;
        const status: SchoolParadeResult['status'] =
          seed.status ?? (seed.rank === 1 ? 'champion' : 'safe');
        const enredoGrade = makeHistoricalGrade('enredo', seed.enredoAvg, seed.awards?.includes('enredo'));
        const alegoriasGrade = makeHistoricalGrade('alegorias', seed.alegoriasAvg, seed.awards?.includes('alegorias'));
        const fantasiasGrade = makeHistoricalGrade('fantasias', seed.fantasiasAvg, seed.awards?.includes('fantasias'));
        const quesitosAvgTenths = Number(
          ((enredoGrade.avgTenths + alegoriasGrade.avgTenths + fantasiasGrade.avgTenths) / 3).toFixed(2)
        );
        const gabaritouCount = [enredoGrade, alegoriasGrade, fantasiasGrade].filter((g) => g.gabaritou).length;
        const approxTotal = Math.round(2640 + (quesitosAvgTenths - 97.5) * 24 - (seed.rank - 1) * 1.4);

        return {
          year: seed.year,
          city: school?.city ?? div?.city ?? pro.cityOrigin,
          schoolId: seed.schoolId,
          schoolName: seed.schoolName ?? school?.shortName ?? seed.schoolId,
          divisionId: divId,
          divisionName: div?.shortName ?? divId,
          divisionTier: tier,
          leagueAcronym: league?.acronym ?? (pro.cityOrigin === 'RJ' ? 'LIESA' : 'LIGA-SP'),
          enredoTitle: seed.enredo,
          rank: seed.rank,
          totalSchools: seed.totalSchools,
          finalScoreTenths: clamp(approxTotal, 2550, 2700),
          totalPenaltyTenths: 0,
          status,
          isMainTitle: seed.rank === 1 && tier === 1,
          isAccessTitle: seed.rank === 1 && tier > 1,
          enredoGrade,
          alegoriasGrade,
          fantasiasGrade,
          quesitosAvgTenths,
          gabaritouCount,
          awardsWon: seed.awards ?? [],
          source: 'historical',
          note: seed.note,
        };
      })
      .sort((a, b) => b.year - a.year);
  }

  // Geração determinística realista para os demais carnavalescos da IA conforme idade, OVR e trajetória
  const h = simpleHash(pro.id + pro.name);
  const experienceYears = clamp(Math.floor((pro.age - 24) / 3), 1, 7);
  const seasonCount = clamp(experienceYears, 1, pro.overall >= 82 ? 6 : pro.overall >= 68 ? 4 : 3);

  const candidateSchools: School[] = [];
  if (pro.schoolId && schools[pro.schoolId]) candidateSchools.push(schools[pro.schoolId]);
  for (const affId of pro.affinitySchoolIds ?? []) {
    const s = schools[affId];
    if (s && !candidateSchools.some((c) => c.id === s.id)) candidateSchools.push(s);
  }
  const sameCitySchools = Object.values(schools)
    .filter((s) => s.city === pro.cityOrigin && !candidateSchools.some((c) => c.id === s.id))
    .sort((a, b) => Math.abs(a.prestige - pro.overall) - Math.abs(b.prestige - pro.overall));
  for (const s of sameCitySchools.slice(0, 4)) {
    candidateSchools.push(s);
  }
  if (candidateSchools.length === 0) return [];

  const records: CarnavalescoSeasonRecord[] = [];
  for (let idx = 0; idx < seasonCount; idx++) {
    const year = 2026 - idx;
    const seed = simpleHash(`${pro.id}_${year}`);
    const school =
      idx === 0 && pro.schoolId && schools[pro.schoolId]
        ? schools[pro.schoolId]
        : candidateSchools[Math.min(candidateSchools.length - 1, Math.floor(idx / 2) + (seed % 2 === 0 ? 0 : 1))] ??
          candidateSchools[0];
    const div = divisions[school.divisionId];
    if (!div) continue;
    const league = leagues[div.leagueId];
    const totalSchools = Math.max(
      8,
      div.regulation.targetSchoolCount || (div.tier === 1 ? (div.city === 'RJ' ? 12 : 14) : 14)
    );

    // Qualidade relativa ao grupo define colocação e notas médias
    const tierExpectedOvr = div.tier === 1 ? 88 : div.tier === 2 ? 77 : div.tier === 3 ? 67 : 57;
    const edge = (pro.overall - tierExpectedOvr) * 0.14 + ((seed % 11) - 5) * 0.45;
    const rawRank = Math.round(totalSchools * 0.48 - edge);
    const rank = clamp(rawRank, 1, totalSchools);

    // Evita dar títulos de Grupo Especial aleatórios a carnavalescos de OVR baixo
    const safeRank =
      rank === 1 && div.tier === 1 && pro.overall < 86
        ? 2 + (seed % 3)
        : rank === 1 && idx > 0 && records.some((r) => r.isMainTitle) && pro.overall < 91
          ? 2
          : rank;

    const baseAvg = clamp(
      97.0 + (pro.overall - 50) * 0.052 + (safeRank <= 2 ? 0.55 : safeRank >= totalSchools - 1 ? -0.65 : 0),
      95.4,
      100.0
    );
    const enrDelta = (((pro.attributes.leituraEnredo ?? pro.overall) - pro.overall) * 0.04) + ((seed % 5) - 2) * 0.12;
    const aleDelta = (((pro.attributes.luxo ?? pro.overall) - pro.overall) * 0.04) + (((seed >> 3) % 5) - 2) * 0.12;
    const fanDelta = (((pro.attributes.criatividade ?? pro.overall) - pro.overall) * 0.04) + (((seed >> 6) % 5) - 2) * 0.12;

    const enredoGrade = makeHistoricalGrade('enredo', baseAvg + enrDelta);
    const alegoriasGrade = makeHistoricalGrade('alegorias', baseAvg + aleDelta);
    const fantasiasGrade = makeHistoricalGrade('fantasias', baseAvg + fanDelta);
    const quesitosAvgTenths = Number(
      ((enredoGrade.avgTenths + alegoriasGrade.avgTenths + fantasiasGrade.avgTenths) / 3).toFixed(2)
    );
    const gabaritouCount = [enredoGrade, alegoriasGrade, fantasiasGrade].filter((g) => g.gabaritou).length;
    const status: SchoolParadeResult['status'] =
      safeRank === 1
        ? 'champion'
        : safeRank <= div.regulation.promotionCount && div.tier > 1
          ? 'promoted'
          : safeRank > totalSchools - div.regulation.relegationCount
            ? 'relegated'
            : 'safe';

    const enredoTitle = HISTORICAL_GENERIC_ENREDOS[(seed + h) % HISTORICAL_GENERIC_ENREDOS.length];
    const approxScore = clamp(
      Math.round(2630 + (quesitosAvgTenths - 97.2) * 23 - (safeRank - 1) * 1.6),
      2520,
      2700
    );

    records.push({
      year,
      city: school.city,
      schoolId: school.id,
      schoolName: school.shortName,
      divisionId: div.id,
      divisionName: div.shortName,
      divisionTier: div.tier,
      leagueAcronym: league?.acronym ?? div.leagueId,
      enredoTitle,
      rank: safeRank,
      totalSchools,
      finalScoreTenths: approxScore,
      totalPenaltyTenths: 0,
      status,
      isMainTitle: safeRank === 1 && div.tier === 1,
      isAccessTitle: safeRank === 1 && div.tier > 1,
      enredoGrade,
      alegoriasGrade,
      fantasiasGrade,
      quesitosAvgTenths,
      gabaritouCount,
      awardsWon: [],
      source: 'historical',
    });
  }

  return records.sort((a, b) => b.year - a.year);
}

function extractQuesitoGradeFromResult(
  res: SchoolParadeResult,
  quesitoId: 'enredo' | 'alegorias' | 'fantasias',
  wonAward: boolean
): CarnavalescoQuesitoGrade {
  const q = res.quesitos?.[quesitoId];
  if (!q || !q.scores || q.scores.length === 0) {
    return makeHistoricalGrade(quesitoId, 98.0, wonAward);
  }
  const validScores = q.scores.filter((s) => !s.discarded);
  const pool = validScores.length > 0 ? validScores : q.scores;
  const validSumTenths = q.validSum ?? pool.reduce((acc, s) => acc + s.value, 0);
  const maxPossibleTenths = pool.length * 100;
  const avgTenths = Number((validSumTenths / Math.max(1, pool.length)).toFixed(2));
  const gabaritou = validSumTenths >= maxPossibleTenths && pool.length > 0;
  return {
    quesitoId,
    avgTenths,
    validSumTenths,
    maxPossibleTenths,
    scores: q.scores.map((s) => s.value),
    gabaritou,
    wonAward,
  };
}

/**
 * Constrói o registro detalhado de uma temporada simulada para um carnavalesco (Jogador ou IA)
 * com base exatamente na mesma apuração oficial da divisão.
 */
export function buildSimulatedCarnavalescoSeasonRecord(params: {
  year: number;
  division: Division;
  leagueAcronym: string;
  school: School;
  res: SchoolParadeResult;
  totalSchools: number;
  divisionResults: SchoolParadeResult[];
}): CarnavalescoSeasonRecord {
  const { year, division, leagueAcronym, school, res, totalSchools, divisionResults } = params;

  // Identifica prêmios de melhor quesito na divisão (Enredo, Alegorias, Fantasias)
  const awardsWon: QuesitoId[] = [];
  for (const qId of CARNAVALESCO_HISTORY_QUESITOS) {
    const bestSum = divisionResults.reduce(
      (max, r) => Math.max(max, r.quesitos?.[qId]?.validSum ?? 0),
      0
    );
    const mySum = res.quesitos?.[qId]?.validSum ?? 0;
    if (bestSum > 0 && mySum >= bestSum) {
      awardsWon.push(qId);
    }
  }

  const enredoGrade = extractQuesitoGradeFromResult(res, 'enredo', awardsWon.includes('enredo'));
  const alegoriasGrade = extractQuesitoGradeFromResult(res, 'alegorias', awardsWon.includes('alegorias'));
  const fantasiasGrade = extractQuesitoGradeFromResult(res, 'fantasias', awardsWon.includes('fantasias'));
  const quesitosAvgTenths = Number(
    ((enredoGrade.avgTenths + alegoriasGrade.avgTenths + fantasiasGrade.avgTenths) / 3).toFixed(2)
  );
  const gabaritouCount = [enredoGrade, alegoriasGrade, fantasiasGrade].filter((g) => g.gabaritou).length;

  const isMainTitle = res.rank === 1 && division.tier === 1;
  const isAccessTitle = res.rank === 1 && division.tier > 1;
  const note = isMainTitle
    ? `Campeão do ${division.shortName}`
    : isAccessTitle
      ? `Campeão de acesso (${division.shortName})`
      : res.status === 'promoted'
        ? `Acesso garantido (${res.rank}º lugar)`
        : res.status === 'relegated'
          ? `Rebaixamento (${res.rank}º lugar)`
          : gabaritouCount === 3
            ? 'Gabaritou os 3 quesitos de barracão (Enredo, Alegorias e Fantasias)'
            : undefined;

  return {
    year,
    city: school.city,
    schoolId: school.id,
    schoolName: school.shortName,
    divisionId: division.id,
    divisionName: division.shortName,
    divisionTier: division.tier,
    leagueAcronym,
    enredoTitle: res.enredoTitle || school.preparation.enredo?.title || 'Desfile Oficial',
    rank: res.rank,
    totalSchools,
    finalScoreTenths: res.finalTotalTenths,
    totalPenaltyTenths: res.totalPenaltyTenths,
    status: res.status,
    isMainTitle,
    isAccessTitle,
    enredoGrade,
    alegoriasGrade,
    fantasiasGrade,
    quesitosAvgTenths,
    gabaritouCount,
    awardsWon,
    source: 'simulated',
    note,
  };
}

function upsertSeasonRecord(
  existing: CarnavalescoSeasonRecord[] | undefined,
  record: CarnavalescoSeasonRecord
): CarnavalescoSeasonRecord[] {
  const list = [...(existing ?? [])];
  const idx = list.findIndex(
    (r) => r.year === record.year && r.schoolId === record.schoolId
  );
  if (idx >= 0) {
    list[idx] = record;
  } else {
    list.unshift(record);
  }
  return list
    .sort((a, b) => b.year - a.year || a.rank - b.rank)
    .slice(0, 60);
}

function seasonRecordToCVEntry(
  rec: CarnavalescoSeasonRecord,
  existingDelta?: number
): CarnavalescoCVEntry {
  const commDelta =
    existingDelta ??
    (rec.status === 'champion'
      ? 14
      : rec.status === 'promoted'
        ? 10
        : rec.rank <= 3
          ? 6
          : rec.status === 'relegated'
            ? -15
            : 2);
  return {
    year: rec.year,
    city: rec.city,
    schoolId: rec.schoolId,
    schoolName: rec.schoolName,
    divisionId: rec.divisionId,
    divisionName: rec.divisionName,
    divisionTier: rec.divisionTier,
    enredoTitle: rec.enredoTitle,
    rank: rec.rank,
    totalSchools: rec.totalSchools,
    finalScoreTenths: rec.finalScoreTenths,
    status: rec.status,
    communityDelta: commDelta,
    enredoAvgTenths: rec.enredoGrade.avgTenths,
    alegoriasAvgTenths: rec.alegoriasGrade.avgTenths,
    fantasiasAvgTenths: rec.fantasiasGrade.avgTenths,
    quesitosAvgTenths: rec.quesitosAvgTenths,
    gabaritouCount: rec.gabaritouCount,
    isMainTitle: rec.isMainTitle,
    isAccessTitle: rec.isAccessTitle,
  };
}

/**
 * Motor unificado pós-apuração: registra TODAS as notas, resultados nas escolas e títulos
 * da temporada atual para TODOS os carnavalescos (JOGADOR e IA com a mesma regra!).
 * Deve rodar em `finalizeSeasonToOffseason` ANTES das demissões/renovações pós-apuração.
 */
export function recordAllCarnavalescosSeasonHistory(state: GameState): GameState {
  const nextPros: Record<string, Professional> = { ...state.professionals };
  let prosChanged = false;
  let playerSeasonRecord: CarnavalescoSeasonRecord | null = null;

  const activePlayerCarnSchoolId =
    state.playerRole === 'carnavalesco' &&
    state.playerSchoolId &&
    state.carnavalescoCareer &&
    !state.carnavalescoCareer.isDismissed &&
    !state.carnavalescoCareer.isFreeAgent
      ? state.playerSchoolId
      : null;
  const playerProId = state.carnavalescoCareer?.proId ?? PLAYER_CARNAVALESCO_ID;

  for (const divId of Object.keys(state.divisions) as DivisionId[]) {
    const div = state.divisions[divId];
    const results = state.currentResults[divId] ?? [];
    if (!div || results.length === 0) continue;
    const leagueAcronym = state.leagues[div.leagueId]?.acronym ?? div.leagueId;

    for (const res of results) {
      const school = state.schools[res.schoolId];
      if (!school) continue;

      // Localiza o carnavalesco titular desta escola (priorizando o jogador se ele for o titular ativo)
      let carnPro: Professional | undefined;
      if (activePlayerCarnSchoolId === school.id && nextPros[playerProId]) {
        carnPro = nextPros[playerProId];
      } else {
        carnPro = Object.values(nextPros).find(
          (p) => p.role === 'carnavalesco' && p.schoolId === school.id
        );
      }
      if (!carnPro) continue;

      const record = buildSimulatedCarnavalescoSeasonRecord({
        year: state.year,
        division: div,
        leagueAcronym,
        school,
        res,
        totalSchools: results.length,
        divisionResults: results,
      });

      const updatedSeasons = upsertSeasonRecord(carnPro.careerSeasons, record);
      nextPros[carnPro.id] = {
        ...carnPro,
        careerSeasons: updatedSeasons,
      };
      prosChanged = true;

      if (carnPro.id === playerProId && state.playerRole === 'carnavalesco') {
        playerSeasonRecord = record;
      }
    }
  }

  let nextCareer = state.carnavalescoCareer;
  if (state.playerRole === 'carnavalesco' && nextCareer && playerSeasonRecord) {
    const playerPro = nextPros[playerProId];
    const seasons = playerPro?.careerSeasons ?? [playerSeasonRecord];
    const totalTitles = seasons.filter((s) => s.status === 'champion').length;
    const prevCv = nextCareer.curriculum ?? [];
    const existingMatch = prevCv.find(
      (c) => c.year === playerSeasonRecord!.year && c.schoolId === playerSeasonRecord!.schoolId
    );
    const cvEntry = seasonRecordToCVEntry(playerSeasonRecord, existingMatch?.communityDelta);
    const nextCv = [
      cvEntry,
      ...prevCv.filter(
        (c) => !(c.year === cvEntry.year && c.schoolId === cvEntry.schoolId)
      ),
    ]
      .sort((a, b) => b.year - a.year)
      .slice(0, 60);
    const cvTitles = nextCv.filter((c) => c.status === 'champion').length;

    nextCareer = {
      ...nextCareer,
      titles: Math.max(nextCareer.titles, totalTitles, cvTitles),
      lastSeasonQuesitoAvg: playerSeasonRecord.quesitosAvgTenths,
      curriculum: nextCv,
    };
  }

  if (!prosChanged && nextCareer === state.carnavalescoCareer) return state;

  return {
    ...state,
    professionals: nextPros,
    carnavalescoCareer: nextCareer,
  };
}

/**
 * Sincroniza o histórico dos carnavalescos (Jogador e IA) de uma divisão quando um recurso
 * ou virada de mesa altera colocação, pontuação, penalidade ou título na temporada atual.
 */
export function syncCarnavalescosHistoryForDivision(
  state: GameState,
  divisionId: DivisionId,
  rankedResults: SchoolParadeResult[]
): GameState {
  const div = state.divisions[divisionId];
  if (!div || rankedResults.length === 0) return state;
  const leagueAcronym = state.leagues[div.leagueId]?.acronym ?? div.leagueId;
  const resultBySchool = new Map(rankedResults.map((r) => [r.schoolId, r]));

  const nextPros: Record<string, Professional> = { ...state.professionals };
  let changed = false;
  const playerProId = state.carnavalescoCareer?.proId ?? PLAYER_CARNAVALESCO_ID;
  let updatedPlayerRecord: CarnavalescoSeasonRecord | null = null;

  for (const pro of Object.values(nextPros)) {
    if (pro.role !== 'carnavalesco' || !pro.careerSeasons) continue;
    const existingIdx = pro.careerSeasons.findIndex(
      (rec) => rec.year === state.year && rec.divisionId === divisionId && resultBySchool.has(rec.schoolId)
    );
    if (existingIdx < 0) continue;
    const oldRec = pro.careerSeasons[existingIdx];
    const newRes = resultBySchool.get(oldRec.schoolId);
    const school = state.schools[oldRec.schoolId];
    if (!newRes || !school) continue;

    const updatedRec = buildSimulatedCarnavalescoSeasonRecord({
      year: state.year,
      division: div,
      leagueAcronym,
      school,
      res: newRes,
      totalSchools: rankedResults.length,
      divisionResults: rankedResults,
    });

    const nextSeasons = [...pro.careerSeasons];
    nextSeasons[existingIdx] = updatedRec;
    nextPros[pro.id] = {
      ...pro,
      careerSeasons: nextSeasons,
      lastResultLabel: `${updatedRec.rank}º · ${div.shortName} (${state.year})`,
    };
    changed = true;

    if (pro.id === playerProId) {
      updatedPlayerRecord = updatedRec;
    }
  }

  let nextCareer = state.carnavalescoCareer;
  if (state.playerRole === 'carnavalesco' && nextCareer && updatedPlayerRecord) {
    const playerPro = nextPros[playerProId];
    const seasons = playerPro?.careerSeasons ?? [];
    const totalTitles = seasons.filter((s) => s.status === 'champion').length;
    const prevCv = nextCareer.curriculum ?? [];
    const existingMatch = prevCv.find(
      (c) => c.year === updatedPlayerRecord!.year && c.schoolId === updatedPlayerRecord!.schoolId
    );
    const cvEntry = seasonRecordToCVEntry(updatedPlayerRecord, existingMatch?.communityDelta);
    const nextCv = [
      cvEntry,
      ...prevCv.filter((c) => !(c.year === cvEntry.year && c.schoolId === cvEntry.schoolId)),
    ]
      .sort((a, b) => b.year - a.year)
      .slice(0, 60);
    const cvTitles = nextCv.filter((c) => c.status === 'champion').length;
    nextCareer = {
      ...nextCareer,
      titles: Math.max(nextCareer.titles, totalTitles, cvTitles),
      curriculum: nextCv,
    };
  }

  if (!changed && nextCareer === state.carnavalescoCareer) return state;
  return {
    ...state,
    professionals: nextPros,
    carnavalescoCareer: nextCareer,
  };
}

/**
 * Hidratação idempotente para partidas novas e saves antigos:
 * - Garante que todos os carnavalescos da IA tenham seu histórico pré-2027 populado.
 * - Reconstrói temporadas simuladas (2027+) a partir de `state.history` e `carnavalescoCareer.curriculum`
 *   caso o save tenha sido criado antes desta atualização.
 */
export function ensureCarnavalescoHistoriesState(state: GameState): GameState {
  const nextPros: Record<string, Professional> = { ...state.professionals };
  let changed = false;

  // 1. Semeia histórico pré-2027 nos carnavalescos da IA sem `careerSeasons`
  for (const [id, pro] of Object.entries(nextPros)) {
    if (pro.role !== 'carnavalesco') continue;
    if (pro.careerSeasons === undefined) {
      const seeded = buildPre2027CarnavalescoHistory(
        pro,
        state.schools,
        state.divisions,
        state.leagues
      );
      nextPros[id] = {
        ...pro,
        careerSeasons: seeded,
      };
      changed = true;
    }
  }

  // 2. Backfill retroativo de temporadas simuladas (2027+) já salvas em `state.history`
  if ((state.history?.length ?? 0) > 0) {
    const proByNormName = new Map<string, Professional>();
    for (const pro of Object.values(nextPros)) {
      if (pro.role === 'carnavalesco') {
        proByNormName.set(pro.name.trim().toLowerCase(), pro);
      }
    }

    for (const h of state.history) {
      const div = state.divisions[h.divisionId];
      const tier = div?.tier ?? 1;
      for (const st of h.standings) {
        if (!st.carnavalescoName) continue;
        const matchedPro = proByNormName.get(st.carnavalescoName.trim().toLowerCase());
        if (!matchedPro) continue;
        const alreadyHas = (matchedPro.careerSeasons ?? []).some(
          (r) => r.year === h.year && r.schoolId === st.schoolId
        );
        if (alreadyHas) continue;

        const baseAvg = clamp(97.4 + (st.finalTotalTenths - 2620) / 30, 95.5, 100.0);
        const enredoAward = h.awards.some((a) => a.quesitoId === 'enredo' && a.schoolId === st.schoolId);
        const aleAward = h.awards.some((a) => a.quesitoId === 'alegorias' && a.schoolId === st.schoolId);
        const fanAward = h.awards.some((a) => a.quesitoId === 'fantasias' && a.schoolId === st.schoolId);
        const enredoGrade = makeHistoricalGrade('enredo', enredoAward ? 100.0 : baseAvg, enredoAward);
        const alegoriasGrade = makeHistoricalGrade('alegorias', aleAward ? 100.0 : baseAvg, aleAward);
        const fantasiasGrade = makeHistoricalGrade('fantasias', fanAward ? 100.0 : baseAvg, fanAward);
        const awardsWon: QuesitoId[] = [];
        if (enredoAward) awardsWon.push('enredo');
        if (aleAward) awardsWon.push('alegorias');
        if (fanAward) awardsWon.push('fantasias');

        const rec: CarnavalescoSeasonRecord = {
          year: h.year,
          city: h.city,
          schoolId: st.schoolId,
          schoolName: st.schoolName,
          divisionId: h.divisionId,
          divisionName: h.divisionName,
          divisionTier: tier,
          leagueAcronym: h.leagueAcronym,
          enredoTitle: st.enredoTitle ?? 'Desfile Oficial',
          rank: st.rank,
          totalSchools: h.standings.length,
          finalScoreTenths: st.finalTotalTenths,
          totalPenaltyTenths: st.totalPenaltyTenths,
          status: st.status,
          isMainTitle: st.rank === 1 && tier === 1,
          isAccessTitle: st.rank === 1 && tier > 1,
          enredoGrade,
          alegoriasGrade,
          fantasiasGrade,
          quesitosAvgTenths: Number(
            ((enredoGrade.avgTenths + alegoriasGrade.avgTenths + fantasiasGrade.avgTenths) / 3).toFixed(2)
          ),
          gabaritouCount: [enredoGrade, alegoriasGrade, fantasiasGrade].filter((g) => g.gabaritou).length,
          awardsWon,
          source: 'simulated',
        };
        const updated = {
          ...matchedPro,
          careerSeasons: upsertSeasonRecord(matchedPro.careerSeasons, rec),
        };
        nextPros[matchedPro.id] = updated;
        proByNormName.set(updated.name.trim().toLowerCase(), updated);
        changed = true;
      }
    }
  }

  // 3. Backfill do currículo legado do jogador (se existir `curriculum` sem reflexo em `pro_player_carnavalesco.careerSeasons`)
  const playerProId = state.carnavalescoCareer?.proId ?? PLAYER_CARNAVALESCO_ID;
  if (
    state.playerRole === 'carnavalesco' &&
    state.carnavalescoCareer &&
    nextPros[playerProId] &&
    (state.carnavalescoCareer.curriculum?.length ?? 0) > 0
  ) {
    let playerPro = nextPros[playerProId];
    for (const cv of state.carnavalescoCareer.curriculum!) {
      if ((playerPro.careerSeasons ?? []).some((r) => r.year === cv.year && r.schoolId === cv.schoolId)) {
        continue;
      }
      const div = state.divisions[cv.divisionId];
      const tier = cv.divisionTier ?? div?.tier ?? 1;
      const baseAvg = cv.quesitosAvgTenths ?? clamp(97.5 + (cv.finalScoreTenths - 2620) / 30, 95.5, 100.0);
      const enredoGrade = makeHistoricalGrade('enredo', cv.enredoAvgTenths ?? baseAvg);
      const alegoriasGrade = makeHistoricalGrade('alegorias', cv.alegoriasAvgTenths ?? baseAvg);
      const fantasiasGrade = makeHistoricalGrade('fantasias', cv.fantasiasAvgTenths ?? baseAvg);
      const rec: CarnavalescoSeasonRecord = {
        year: cv.year,
        city: cv.city,
        schoolId: cv.schoolId,
        schoolName: cv.schoolName,
        divisionId: cv.divisionId,
        divisionName: cv.divisionName,
        divisionTier: tier,
        leagueAcronym: div ? state.leagues[div.leagueId]?.acronym ?? div.leagueId : cv.city,
        enredoTitle: cv.enredoTitle,
        rank: cv.rank,
        totalSchools: cv.totalSchools,
        finalScoreTenths: cv.finalScoreTenths,
        totalPenaltyTenths: 0,
        status: cv.status,
        isMainTitle: cv.isMainTitle ?? (cv.rank === 1 && tier === 1),
        isAccessTitle: cv.isAccessTitle ?? (cv.rank === 1 && tier > 1),
        enredoGrade,
        alegoriasGrade,
        fantasiasGrade,
        quesitosAvgTenths: Number(
          ((enredoGrade.avgTenths + alegoriasGrade.avgTenths + fantasiasGrade.avgTenths) / 3).toFixed(2)
        ),
        gabaritouCount: [enredoGrade, alegoriasGrade, fantasiasGrade].filter((g) => g.gabaritou).length,
        awardsWon: [],
        source: 'simulated',
      };
      playerPro = {
        ...playerPro,
        careerSeasons: upsertSeasonRecord(playerPro.careerSeasons, rec),
      };
      nextPros[playerProId] = playerPro;
      changed = true;
    }
  }

  // 4. Sincronização reversa: garante que qualquer temporada gravada em `pro_player_carnavalesco.careerSeasons`
  //    (inclusive de escolas anteriores) também conste em `carnavalescoCareer.curriculum` e `titles`.
  let nextCareer = state.carnavalescoCareer;
  if (
    state.playerRole === 'carnavalesco' &&
    nextCareer &&
    nextPros[playerProId] &&
    (nextPros[playerProId].careerSeasons?.length ?? 0) > 0
  ) {
    const proSeasons = nextPros[playerProId].careerSeasons!;
    const prevCv = nextCareer.curriculum ?? [];
    const missingFromCv = proSeasons.filter(
      (rec) => !prevCv.some((c) => c.year === rec.year && c.schoolId === rec.schoolId)
    );
    const seasonTitles = proSeasons.filter((s) => s.status === 'champion').length;
    if (missingFromCv.length > 0 || seasonTitles > nextCareer.titles) {
      const mergedCv = [
        ...prevCv,
        ...missingFromCv.map((rec) => seasonRecordToCVEntry(rec)),
      ]
        .sort((a, b) => b.year - a.year)
        .slice(0, 60);
      nextCareer = {
        ...nextCareer,
        titles: Math.max(nextCareer.titles, seasonTitles, mergedCv.filter((c) => c.status === 'champion').length),
        curriculum: mergedCv,
      };
      changed = true;
    }
  }

  if (!changed) return state;
  return {
    ...state,
    professionals: nextPros,
    carnavalescoCareer: nextCareer,
  };
}

export interface CarnavalescoSchoolStintSummary {
  schoolId: string;
  schoolName: string;
  city: CityId;
  seasonsCount: number;
  yearsLabel: string;
  firstYear: number;
  lastYear: number;
  mainTitles: number;
  accessTitles: number;
  bestRank: number;
  bestRankDivision: string;
  avgQuesitosTenths: number;
  gabaritosTotal: number;
}

export interface CarnavalescoCareerSummary {
  totalSeasons: number;
  simulatedSeasons: number;
  historicalSeasons: number;
  mainTitles: number;
  accessTitles: number;
  totalTitles: number;
  runnerUps: number;
  top3Count: number;
  promotions: number;
  relegations: number;
  gabaritosTotal: number;
  awardsTotal: number;
  avgEnredoTenths: number | null;
  avgAlegoriasTenths: number | null;
  avgFantasiasTenths: number | null;
  avgQuesitosTenths: number | null;
  bestResult: CarnavalescoSeasonRecord | null;
  titleEntries: CarnavalescoSeasonRecord[];
  schoolsWorked: CarnavalescoSchoolStintSummary[];
  /** Bônus de peso de currículo (0..18) usado na reputação e interesse de mercado (Jogador e IA) */
  careerPrestigeBonus: number;
}

/**
 * Consolida todo o histórico de um carnavalesco (Jogador ou IA) em estatísticas completas:
 * títulos (Especial e Acesso), médias por quesito, gabaritos, prêmios e desempenho por escola.
 */
export function computeCarnavalescoCareerSummary(pro: Professional): CarnavalescoCareerSummary {
  const seasons = [...(pro.careerSeasons ?? [])].sort((a, b) => b.year - a.year);
  const totalSeasons = seasons.length;
  const simulatedSeasons = seasons.filter((s) => s.source === 'simulated').length;
  const historicalSeasons = totalSeasons - simulatedSeasons;

  const titleEntries = seasons.filter((s) => s.isMainTitle || s.isAccessTitle || s.status === 'champion');
  const mainTitles = seasons.filter((s) => s.isMainTitle).length;
  const accessTitles = seasons.filter((s) => s.isAccessTitle || (s.status === 'champion' && !s.isMainTitle)).length;
  const totalTitles = mainTitles + accessTitles;
  const runnerUps = seasons.filter((s) => s.rank === 2).length;
  const top3Count = seasons.filter((s) => s.rank <= 3).length;
  const promotions = seasons.filter((s) => s.status === 'promoted' || s.isAccessTitle).length;
  const relegations = seasons.filter((s) => s.status === 'relegated').length;
  const gabaritosTotal = seasons.reduce((acc, s) => acc + s.gabaritouCount, 0);
  const awardsTotal = seasons.reduce((acc, s) => acc + (s.awardsWon?.length ?? 0), 0);

  const avgEnredoTenths =
    totalSeasons > 0
      ? Number((seasons.reduce((a, s) => a + s.enredoGrade.avgTenths, 0) / totalSeasons).toFixed(2))
      : null;
  const avgAlegoriasTenths =
    totalSeasons > 0
      ? Number((seasons.reduce((a, s) => a + s.alegoriasGrade.avgTenths, 0) / totalSeasons).toFixed(2))
      : null;
  const avgFantasiasTenths =
    totalSeasons > 0
      ? Number((seasons.reduce((a, s) => a + s.fantasiasGrade.avgTenths, 0) / totalSeasons).toFixed(2))
      : null;
  const avgQuesitosTenths =
    totalSeasons > 0
      ? Number((seasons.reduce((a, s) => a + s.quesitosAvgTenths, 0) / totalSeasons).toFixed(2))
      : null;

  const bestResult =
    totalSeasons > 0
      ? [...seasons].sort((a, b) => {
          if (a.divisionTier !== b.divisionTier) return a.divisionTier - b.divisionTier;
          if (a.rank !== b.rank) return a.rank - b.rank;
          return b.quesitosAvgTenths - a.quesitosAvgTenths;
        })[0]
      : null;

  // Agrupamento por agremiação
  const bySchool = new Map<string, CarnavalescoSeasonRecord[]>();
  for (const s of seasons) {
    const arr = bySchool.get(s.schoolId) ?? [];
    arr.push(s);
    bySchool.set(s.schoolId, arr);
  }

  const schoolsWorked: CarnavalescoSchoolStintSummary[] = Array.from(bySchool.entries())
    .map(([schoolId, list]) => {
      const years = list.map((x) => x.year).sort((a, b) => a - b);
      const firstYear = years[0];
      const lastYear = years[years.length - 1];
      const yearsLabel = firstYear === lastYear ? String(firstYear) : `${firstYear}–${lastYear}`;
      const bestInSchool = [...list].sort((a, b) =>
        a.divisionTier !== b.divisionTier ? a.divisionTier - b.divisionTier : a.rank - b.rank
      )[0];
      return {
        schoolId,
        schoolName: list[0].schoolName,
        city: list[0].city,
        seasonsCount: list.length,
        yearsLabel,
        firstYear,
        lastYear,
        mainTitles: list.filter((x) => x.isMainTitle).length,
        accessTitles: list.filter((x) => x.isAccessTitle || (x.status === 'champion' && !x.isMainTitle)).length,
        bestRank: bestInSchool.rank,
        bestRankDivision: bestInSchool.divisionName,
        avgQuesitosTenths: Number(
          (list.reduce((a, x) => a + x.quesitosAvgTenths, 0) / list.length).toFixed(2)
        ),
        gabaritosTotal: list.reduce((a, x) => a + x.gabaritouCount, 0),
      };
    })
    .sort((a, b) => b.lastYear - a.lastYear || b.seasonsCount - a.seasonsCount);

  const careerPrestigeBonus = clamp(
    Math.round(
      mainTitles * 3.5 +
        accessTitles * 1.5 +
        Math.min(5, gabaritosTotal * 0.45) +
        (avgQuesitosTenths !== null && avgQuesitosTenths >= 99.4 ? 2 : 0)
    ),
    0,
    18
  );

  return {
    totalSeasons,
    simulatedSeasons,
    historicalSeasons,
    mainTitles,
    accessTitles,
    totalTitles,
    runnerUps,
    top3Count,
    promotions,
    relegations,
    gabaritosTotal,
    awardsTotal,
    avgEnredoTenths,
    avgAlegoriasTenths,
    avgFantasiasTenths,
    avgQuesitosTenths,
    bestResult,
    titleEntries,
    schoolsWorked,
    careerPrestigeBonus,
  };
}

export function formatQuesitoAvg(avgTenths: number | null | undefined): string {
  if (avgTenths === null || avgTenths === undefined || Number.isNaN(avgTenths)) return '—';
  return (avgTenths / 10).toFixed(2).replace('.', ',');
}

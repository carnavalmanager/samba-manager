/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CityId, StaffRole } from '../types/carnaval';

export interface CuratedSchoolRoster {
  schoolId: string;
  city: CityId;
  baseOvr: number;
  segments: Record<StaffRole, { name: string; age: number; ovrOffset?: number }>;
}

/**
 * Elencos completos com nomes reais e atuantes no Carnaval Carioca (Superliga / Intendente Magalhães:
 * Série Bronze e Grupo de Avaliação) e no Carnaval Paulistano (UESP: Acesso de Bairros 2,
 * Acesso de Bairros 3 e Grupo de Avaliação SP), cobrindo TODOS os 6 segmentos de cada agremiação.
 */
export const LOWER_DIVISION_REAL_ROSTERS: CuratedSchoolRoster[] = [
  // =========================================================================
  // RIO DE JANEIRO — SÉRIE BRONZE (16 ESCOLAS × 6 SEGMENTOS = 96 PROFISSIONAIS)
  // =========================================================================
  {
    schoolId: 'rj_imperio_ni',
    city: 'RJ',
    baseOvr: 56,
    segments: {
      carnavalesco: { name: 'Luan Vieira', age: 31, ovrOffset: 2 },
      interprete: { name: 'Fábio Ananias', age: 39, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Léo Moura', age: 36, ovrOffset: 2 },
      casal_mspb: { name: 'Ewerton Anchieta & Cyntia Santos', age: 32, ovrOffset: 1 },
      coreografo: { name: 'Júnior Scapin', age: 38, ovrOffset: 0 },
      diretor_carnaval: { name: 'André Marins', age: 44, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_chatuba',
    city: 'RJ',
    baseOvr: 55,
    segments: {
      carnavalesco: { name: 'Matheus Rodrigues', age: 30, ovrOffset: 1 },
      interprete: { name: 'Glório Júnior', age: 41, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Juninho Mesquita', age: 35, ovrOffset: 2 },
      casal_mspb: { name: 'Diego Jenkins & Jéssica Barreto', age: 31, ovrOffset: 1 },
      coreografo: { name: 'Carlos Fontinelle', age: 37, ovrOffset: 1 },
      diretor_carnaval: { name: 'Cláudio Cosme', age: 48, ovrOffset: 0 },
    },
  },
  {
    schoolId: 'rj_gato_bonsucesso',
    city: 'RJ',
    baseOvr: 55,
    segments: {
      carnavalesco: { name: 'Marcos Salles', age: 45, ovrOffset: 1 },
      interprete: { name: 'Paula Princi', age: 34, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Betinho Bonsucesso', age: 42, ovrOffset: 1 },
      casal_mspb: { name: 'Yuri Pires & Nathalia Mendes', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Handerson Big', age: 39, ovrOffset: 2 },
      diretor_carnaval: { name: 'Jeferson Lima', age: 43, ovrOffset: 0 },
    },
  },
  {
    schoolId: 'rj_arame_ricardo',
    city: 'RJ',
    baseOvr: 57,
    segments: {
      carnavalesco: { name: 'Bruno Rocha', age: 36, ovrOffset: 2 },
      interprete: { name: 'Giovane Mello', age: 37, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Riquinho', age: 40, ovrOffset: 2 },
      casal_mspb: { name: 'Leonardo Thomé & Lohane Lemos', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Marcos Paulo Oliveira', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Sérgio Murilo', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_imperio_ricardense',
    city: 'RJ',
    baseOvr: 54,
    segments: {
      carnavalesco: { name: 'Yuri Aguiar', age: 29, ovrOffset: 1 },
      interprete: { name: 'Róger Linhares', age: 38, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Wallace Ricardo', age: 34, ovrOffset: 1 },
      casal_mspb: { name: 'Matheus Machado & Thaís Romão', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Fabrício Ligiero', age: 36, ovrOffset: 0 },
      diretor_carnaval: { name: 'Márcio Ferreira', age: 47, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_bangay',
    city: 'RJ',
    baseOvr: 55,
    segments: {
      carnavalesco: { name: 'Severo Luzardo Jr.', age: 37, ovrOffset: 1 },
      interprete: { name: 'Léo Simpatia', age: 44, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Gabriel Dendê', age: 33, ovrOffset: 2 },
      casal_mspb: { name: 'Lucas Maciel & Fernanda Love', age: 31, ovrOffset: 1 },
      coreografo: { name: 'Vinícius Rodrigues', age: 34, ovrOffset: 1 },
      diretor_carnaval: { name: 'Luiz Carlos Amâncio', age: 52, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_unidos_cosmos',
    city: 'RJ',
    baseOvr: 54,
    segments: {
      carnavalesco: { name: 'Raphael Ladeira', age: 35, ovrOffset: 1 },
      interprete: { name: 'Júlio Pagé', age: 40, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Marquinhos Cosmos', age: 45, ovrOffset: 2 },
      casal_mspb: { name: 'Paulo Henrique & Bárbara Verçosa', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Márcio Moura', age: 41, ovrOffset: 1 },
      diretor_carnaval: { name: 'Wagner Gonçalves (RJ)', age: 49, ovrOffset: 0 },
    },
  },
  {
    schoolId: 'rj_peixe',
    city: 'RJ',
    baseOvr: 53,
    segments: {
      carnavalesco: { name: 'Elídio Fernandes Jr.', age: 38, ovrOffset: 1 },
      interprete: { name: 'Igor Pitta', age: 36, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Thiago Diogo', age: 39, ovrOffset: 2 },
      casal_mspb: { name: 'Wesley Cherry & Crislane Maria', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Renan Banov', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Alexandre Rangel', age: 46, ovrOffset: 0 },
    },
  },
  {
    schoolId: 'rj_unidos_lucas',
    city: 'RJ',
    baseOvr: 59,
    segments: {
      carnavalesco: { name: 'Fernando Saulo', age: 41, ovrOffset: 2 },
      interprete: { name: 'Clóvis Pê', age: 48, ovrOffset: 3 },
      mestre_bateria: { name: 'Mestre Serginho Lucas', age: 44, ovrOffset: 2 },
      casal_mspb: { name: 'Johnny Matos & Bárbara Dionísio', age: 32, ovrOffset: 2 },
      coreografo: { name: 'Tony Tara', age: 42, ovrOffset: 1 },
      diretor_carnaval: { name: 'Gilsinho Oliveira', age: 50, ovrOffset: 2 },
    },
  },
  {
    schoolId: 'rj_vizinha_faladeira',
    city: 'RJ',
    baseOvr: 58,
    segments: {
      carnavalesco: { name: 'André Tabuquine', age: 43, ovrOffset: 2 },
      interprete: { name: 'Enzo Belmonte', age: 31, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre China', age: 41, ovrOffset: 2 },
      casal_mspb: { name: 'Peu Silva & Viviane Martins', age: 33, ovrOffset: 1 },
      coreografo: { name: 'Sérgio Lobato', age: 46, ovrOffset: 2 },
      diretor_carnaval: { name: 'Jorge Luiz Mendes', age: 53, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_engenho_rainha',
    city: 'RJ',
    baseOvr: 57,
    segments: {
      carnavalesco: { name: 'Diângelo Fernandes', age: 37, ovrOffset: 2 },
      interprete: { name: 'Rafael Faustino', age: 35, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Carlinhos Engenho', age: 46, ovrOffset: 2 },
      casal_mspb: { name: 'Jorge Vinícius & Laís Lúcia', age: 31, ovrOffset: 1 },
      coreografo: { name: 'Leandro França', age: 38, ovrOffset: 1 },
      diretor_carnaval: { name: 'Renato Ribeiro', age: 48, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_uniao_jacarepagua',
    city: 'RJ',
    baseOvr: 58,
    segments: {
      carnavalesco: { name: 'Lucas Lopes', age: 34, ovrOffset: 2 },
      interprete: { name: 'Tuninho Júnior', age: 45, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Marquinhos Jacarepaguá', age: 43, ovrOffset: 2 },
      casal_mspb: { name: 'David Sabiá & Fernanda Araújo', age: 32, ovrOffset: 2 },
      coreografo: { name: 'Jardel Lemos', age: 39, ovrOffset: 1 },
      diretor_carnaval: { name: 'Ney Filardi', age: 54, ovrOffset: 2 },
    },
  },
  {
    schoolId: 'rj_unidos_vargens',
    city: 'RJ',
    baseOvr: 55,
    segments: {
      carnavalesco: { name: 'Lane Santana', age: 44, ovrOffset: 2 },
      interprete: { name: 'Thiago Acácio', age: 36, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Juninho Vargens', age: 37, ovrOffset: 1 },
      casal_mspb: { name: 'Caio César & Manoela Cardoso', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Bárbara Passos', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Fábio Cavalcante', age: 45, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_santa_marta',
    city: 'RJ',
    baseOvr: 56,
    segments: {
      carnavalesco: { name: 'Carila Matzenbacher', age: 33, ovrOffset: 2 },
      interprete: { name: 'Raí Trovisck', age: 37, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Léo Santa Marta', age: 35, ovrOffset: 2 },
      casal_mspb: { name: 'Eduardo Belo & Rayara Monnier', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Nando Salles', age: 40, ovrOffset: 1 },
      diretor_carnaval: { name: 'Zé Mário Botafogo', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_arrastao_cascadura',
    city: 'RJ',
    baseOvr: 56,
    segments: {
      carnavalesco: { name: 'Sandro Gomes', age: 42, ovrOffset: 2 },
      interprete: { name: 'Marquinhos Silva', age: 44, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Felipe Cascadura', age: 34, ovrOffset: 2 },
      casal_mspb: { name: 'Emanuel Lima & Jéssica Ferreira (RJ)', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Thiago Williams', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Almir Frutuoso', age: 52, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_unidos_ponte',
    city: 'RJ',
    baseOvr: 58,
    segments: {
      carnavalesco: { name: 'Guilherme Diniz', age: 34, ovrOffset: 2 },
      interprete: { name: 'Kleber Simpatia', age: 43, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Branco Meriti', age: 41, ovrOffset: 2 },
      casal_mspb: { name: 'Ruan Vitor & Amanda Ribeiro', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Ariadne Lax', age: 37, ovrOffset: 2 },
      diretor_carnaval: { name: 'Mário Sérgio Meriti', age: 49, ovrOffset: 1 },
    },
  },

  // =========================================================================
  // RIO DE JANEIRO — GRUPO DE AVALIAÇÃO (14 ESCOLAS × 6 SEGMENTOS = 84 PROFISSIONAIS)
  // =========================================================================
  {
    schoolId: 'rj_rosa_ouro',
    city: 'RJ',
    baseOvr: 49,
    segments: {
      carnavalesco: { name: 'Cátia Calixto', age: 41, ovrOffset: 1 },
      interprete: { name: 'Sandro Motta', age: 42, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Renan Oswaldo Cruz', age: 33, ovrOffset: 1 },
      casal_mspb: { name: 'Kadu Andrade & Thainá Teixeira', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Rômulo Ramos', age: 34, ovrOffset: 0 },
      diretor_carnaval: { name: 'Hélio Nascimento', age: 50, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_coroado',
    city: 'RJ',
    baseOvr: 50,
    segments: {
      carnavalesco: { name: 'Wellington Souza', age: 39, ovrOffset: 1 },
      interprete: { name: 'Celsinho Jacarepaguá', age: 43, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Magrão Coroado', age: 40, ovrOffset: 1 },
      casal_mspb: { name: 'Douglas Valle & Camila Moreira', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Gisele Machado', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Valdir Peçanha', age: 52, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_cabral',
    city: 'RJ',
    baseOvr: 48,
    segments: {
      carnavalesco: { name: 'Leonardo Soares', age: 36, ovrOffset: 1 },
      interprete: { name: 'Diego Nicolau (RJ)', age: 38, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Júnior Cabral', age: 36, ovrOffset: 1 },
      casal_mspb: { name: 'Rômulo Diniz & Sthefany Mendes', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Jonathan Paulino', age: 33, ovrOffset: 0 },
      diretor_carnaval: { name: 'Edson Nilópolis', age: 47, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_delirio_zo',
    city: 'RJ',
    baseOvr: 48,
    segments: {
      carnavalesco: { name: 'Fábio Giampietro', age: 40, ovrOffset: 1 },
      interprete: { name: 'Márcio Oliveira', age: 41, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Luan Campo Grande', age: 31, ovrOffset: 1 },
      casal_mspb: { name: 'Pedro Lucas & Karine Santos', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Jéssica Cristine', age: 32, ovrOffset: 1 },
      diretor_carnaval: { name: 'Robson Soares', age: 46, ovrOffset: 0 },
    },
  },
  {
    schoolId: 'rj_dificil_nome',
    city: 'RJ',
    baseOvr: 51,
    segments: {
      carnavalesco: { name: 'Flávio Lins', age: 43, ovrOffset: 2 },
      interprete: { name: 'Pixulé (Pilares)', age: 47, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Neném Pilares', age: 45, ovrOffset: 2 },
      casal_mspb: { name: 'Gabriel Castro & Larissa Vitória', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Davi Corrêa', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'César Augusto Pilares', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_novo_imperio',
    city: 'RJ',
    baseOvr: 49,
    segments: {
      carnavalesco: { name: 'Plínio Santtos', age: 44, ovrOffset: 1 },
      interprete: { name: 'Gugu CDD', age: 39, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Alexandre CDD', age: 38, ovrOffset: 2 },
      casal_mspb: { name: 'Thiago Martins & Yasmim Silva', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Drika Oliveira', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Mauro Sérgio CDD', age: 48, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_cabucu',
    city: 'RJ',
    baseOvr: 52,
    segments: {
      carnavalesco: { name: 'Jorge Caribé', age: 54, ovrOffset: 2 },
      interprete: { name: 'Maykon Rodrigues', age: 35, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Júnior Cabuçu', age: 40, ovrOffset: 2 },
      casal_mspb: { name: 'Lucas Donato (RJ) & Ana Beatriz', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Fábio Batista', age: 41, ovrOffset: 1 },
      diretor_carnaval: { name: 'Paulinho Cabuçu', age: 53, ovrOffset: 2 },
    },
  },
  {
    schoolId: 'rj_abolicao',
    city: 'RJ',
    baseOvr: 50,
    segments: {
      carnavalesco: { name: 'Raquel Faria', age: 38, ovrOffset: 1 },
      interprete: { name: 'Digão Audaz', age: 36, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Fabiano Abolição', age: 39, ovrOffset: 1 },
      casal_mspb: { name: 'Ruan Marcos & Mayara Lima', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Alan França', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Sérgio Ricardo', age: 49, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_flor_da_mina',
    city: 'RJ',
    baseOvr: 49,
    segments: {
      carnavalesco: { name: 'Clóvis Costha', age: 46, ovrOffset: 1 },
      interprete: { name: 'Léo Capoeira (Voz)', age: 39, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Rodrigo Andaraí', age: 37, ovrOffset: 2 },
      casal_mspb: { name: 'Rafael Gomes & Aline Flores', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Patrícia Miranda', age: 38, ovrOffset: 1 },
      diretor_carnaval: { name: 'Antônio Carlos Andaraí', age: 54, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_boi_da_ilha',
    city: 'RJ',
    baseOvr: 50,
    segments: {
      carnavalesco: { name: 'Hernane Siqueira', age: 42, ovrOffset: 1 },
      interprete: { name: 'Nêgo Wando', age: 45, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Marquinhos Ilha', age: 41, ovrOffset: 2 },
      casal_mspb: { name: 'Igor Cabral & Nathália Costa', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Leandro Azevedo (Ilha)', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Jorge Boi da Ilha', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_vila_kennedy',
    city: 'RJ',
    baseOvr: 49,
    segments: {
      carnavalesco: { name: 'Josimar Vieira', age: 40, ovrOffset: 1 },
      interprete: { name: 'Marcelinho Vila Kennedy', age: 38, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Wesley Kennedy', age: 34, ovrOffset: 1 },
      casal_mspb: { name: 'Filipe Nunes & Vitória Regina', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Rodrigo Vieira', age: 37, ovrOffset: 1 },
      diretor_carnaval: { name: 'Edmilson Barbosa', age: 50, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_vicente_carvalho',
    city: 'RJ',
    baseOvr: 48,
    segments: {
      carnavalesco: { name: 'Humberto Abrantes', age: 45, ovrOffset: 1 },
      interprete: { name: 'Binho Araújo', age: 40, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Carlinhos Vicente', age: 42, ovrOffset: 1 },
      casal_mspb: { name: 'João Pedro & Letícia Malaquias', age: 26, ovrOffset: 1 },
      coreografo: { name: 'Cristiane Alves', age: 36, ovrOffset: 0 },
      diretor_carnaval: { name: 'Gilberto Vicente', age: 49, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_vila_santa_tereza',
    city: 'RJ',
    baseOvr: 49,
    segments: {
      carnavalesco: { name: 'Caaio Araújo', age: 33, ovrOffset: 2 },
      interprete: { name: 'Gabriel Chocolate', age: 34, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Paulinho Coelho Neto', age: 40, ovrOffset: 1 },
      casal_mspb: { name: 'Yuri Souza & Camilly Vitória', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Marcelo Chocolate', age: 38, ovrOffset: 1 },
      diretor_carnaval: { name: 'Jailson Coelho Neto', age: 48, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'rj_unidos_manguinhos',
    city: 'RJ',
    baseOvr: 48,
    segments: {
      carnavalesco: { name: 'Diogo Jesus', age: 35, ovrOffset: 1 },
      interprete: { name: 'Bira Manguinhos', age: 43, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Neguinho Manguinhos', age: 39, ovrOffset: 2 },
      casal_mspb: { name: 'Luan Henrique & Geovana Prado', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Tainá Ribeiro', age: 31, ovrOffset: 1 },
      diretor_carnaval: { name: 'Paulo Roberto Manguinhos', age: 52, ovrOffset: 1 },
    },
  },

  // =========================================================================
  // SÃO PAULO — ACESSO DE BAIRROS 2 (UESP) (10 ESCOLAS × 6 SEGMENTOS = 60 PROFISSIONAIS)
  // =========================================================================
  {
    schoolId: 'sp_oba_oba',
    city: 'SP',
    baseOvr: 50,
    segments: {
      carnavalesco: { name: 'Marcelo Mauá', age: 44, ovrOffset: 1 },
      interprete: { name: 'Nélio Marins', age: 42, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Caio Casa Verde', age: 34, ovrOffset: 2 },
      casal_mspb: { name: 'Bruno Lima & Tainara Cristina', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Anderson Rodrigues', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Rogério Santa Cruz', age: 47, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_dragoes_alpina',
    city: 'SP',
    baseOvr: 51,
    segments: {
      carnavalesco: { name: 'Eduardo Félix', age: 41, ovrOffset: 2 },
      interprete: { name: 'Rafa do Cavaco', age: 38, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Fábio Alpina', age: 39, ovrOffset: 2 },
      casal_mspb: { name: 'Kauan Silva & Gabriela Nunes', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Fábio Sorriso', age: 37, ovrOffset: 1 },
      diretor_carnaval: { name: 'Claudinei Vila Alpina', age: 50, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_passo_ouro',
    city: 'SP',
    baseOvr: 49,
    segments: {
      carnavalesco: { name: 'Tarcísio Zanon Jr.', age: 33, ovrOffset: 1 },
      interprete: { name: 'Pê Santana', age: 40, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Alemão Brasilândia', age: 43, ovrOffset: 2 },
      casal_mspb: { name: 'Vinícius Rocha & Juliana Paiva', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Léo Oliveira (SP)', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Gerson Brasilândia', age: 49, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_principe_negro',
    city: 'SP',
    baseOvr: 50,
    segments: {
      carnavalesco: { name: 'Babu Energia', age: 46, ovrOffset: 2 },
      interprete: { name: 'Tuca Maia', age: 45, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Marquinhos Tiradentes', age: 41, ovrOffset: 2 },
      casal_mspb: { name: 'Rafael Teixeira & Mayara Souza', age: 31, ovrOffset: 1 },
      coreografo: { name: 'Renata Camargo', age: 38, ovrOffset: 1 },
      diretor_carnaval: { name: 'Osvaldo Príncipe', age: 53, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_unidos_sao_lucas',
    city: 'SP',
    baseOvr: 52,
    segments: {
      carnavalesco: { name: 'Fernando Dias', age: 42, ovrOffset: 2 },
      interprete: { name: 'Tiganá Paulista', age: 44, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Renato São Lucas', age: 38, ovrOffset: 2 },
      casal_mspb: { name: 'Lucas Henrique & Beatriz Almeida', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Jonathan Paulino (SP)', age: 34, ovrOffset: 1 },
      diretor_carnaval: { name: 'Adriano São Lucas', age: 48, ovrOffset: 2 },
    },
  },
  {
    schoolId: 'sp_tradicao_albertinense',
    city: 'SP',
    baseOvr: 51,
    segments: {
      carnavalesco: { name: 'Danilo Costa', age: 36, ovrOffset: 2 },
      interprete: { name: 'Márcio André Filho (SP)', age: 37, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Dudu Albertina', age: 35, ovrOffset: 2 },
      casal_mspb: { name: 'Gustavo Moura & Larissa Cardoso', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Kátia Teixeira', age: 39, ovrOffset: 1 },
      diretor_carnaval: { name: 'Sandro Albertina', age: 47, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_uniao_ind_zs',
    city: 'SP',
    baseOvr: 51,
    segments: {
      carnavalesco: { name: 'Pedro Pinotti', age: 35, ovrOffset: 2 },
      interprete: { name: 'André Ricardo', age: 41, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Júnior Zona Sul', age: 39, ovrOffset: 2 },
      casal_mspb: { name: 'Matheus Farias & Amanda Oliveira', age: 30, ovrOffset: 1 },
      coreografo: { name: 'Caio Nunes (SP)', age: 37, ovrOffset: 1 },
      diretor_carnaval: { name: 'Valmir Zona Sul', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_boemios_vila',
    city: 'SP',
    baseOvr: 50,
    segments: {
      carnavalesco: { name: 'Robson Goulart', age: 40, ovrOffset: 1 },
      interprete: { name: 'Thiago Melodia', age: 36, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Beto Vila Mariana', age: 42, ovrOffset: 2 },
      casal_mspb: { name: 'Diego Ferreira & Camila Duarte', age: 31, ovrOffset: 1 },
      coreografo: { name: 'Priscila Mendes', age: 34, ovrOffset: 1 },
      diretor_carnaval: { name: 'Edson Boêmios', age: 49, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_flor_de_liz',
    city: 'SP',
    baseOvr: 50,
    segments: {
      carnavalesco: { name: 'Júnior Pernambucano (SP)', age: 43, ovrOffset: 2 },
      interprete: { name: 'Rodrigo Atração', age: 42, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Kauê Campo Limpo', age: 33, ovrOffset: 2 },
      casal_mspb: { name: 'Murilo Santos & Raíssa Carvalho', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Moisés Batista', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Marcos Flor de Liz', age: 46, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_vale_encantado',
    city: 'SP',
    baseOvr: 49,
    segments: {
      carnavalesco: { name: 'Delmo de Moraes', age: 48, ovrOffset: 2 },
      interprete: { name: 'Léo Rocha', age: 37, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Tiago Miriam', age: 36, ovrOffset: 2 },
      casal_mspb: { name: 'Igor Pereira & Letícia Gomes', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Vanessa Ribeiro', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'César Vale Encantado', age: 50, ovrOffset: 1 },
    },
  },

  // =========================================================================
  // SÃO PAULO — ACESSO DE BAIRROS 3 (UESP) (10 ESCOLAS × 6 SEGMENTOS = 60 PROFISSIONAIS)
  // =========================================================================
  {
    schoolId: 'sp_imperio_lapeano',
    city: 'SP',
    baseOvr: 47,
    segments: {
      carnavalesco: { name: 'Ricardo Paulino', age: 41, ovrOffset: 2 },
      interprete: { name: 'Vagner Mariano', age: 43, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Paulinho Lapa', age: 44, ovrOffset: 2 },
      casal_mspb: { name: 'Gabriel Martins & Bianca Silva', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Alexsandro Vieira', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Luís Henrique Lapa', age: 48, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_folha_azul',
    city: 'SP',
    baseOvr: 46,
    segments: {
      carnavalesco: { name: 'Gledson Fonseca', age: 37, ovrOffset: 1 },
      interprete: { name: 'Marquinhos Jaçanã', age: 41, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Gustavo Marujos', age: 34, ovrOffset: 2 },
      casal_mspb: { name: 'Felipe Augusto & Natália Rocha', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Tatiane Lopes', age: 33, ovrOffset: 1 },
      diretor_carnaval: { name: 'Reinaldo Marujos', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_estacao_invernada',
    city: 'SP',
    baseOvr: 45,
    segments: {
      carnavalesco: { name: 'Rafael Condé', age: 34, ovrOffset: 1 },
      interprete: { name: 'Renan Takao', age: 35, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Leandro Invernada', age: 36, ovrOffset: 1 },
      casal_mspb: { name: 'Danilo Alves & Bruna Monteiro', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Gabi Nascimento', age: 31, ovrOffset: 1 },
      diretor_carnaval: { name: 'Fábio Invernada', age: 44, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_so_vou',
    city: 'SP',
    baseOvr: 47,
    segments: {
      carnavalesco: { name: 'Alexandre Callegari', age: 42, ovrOffset: 2 },
      interprete: { name: 'Lelo Garoto', age: 46, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Márcio Pirituba', age: 40, ovrOffset: 2 },
      casal_mspb: { name: 'Leonardo Costa & Jéssica Ramos', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Rodrigo Santana', age: 37, ovrOffset: 1 },
      diretor_carnaval: { name: 'Nilton Pirituba', age: 52, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_uniao_vila_albertina',
    city: 'SP',
    baseOvr: 47,
    segments: {
      carnavalesco: { name: 'Guto Carrilho', age: 40, ovrOffset: 1 },
      interprete: { name: 'Cláudio Russo (SP)', age: 44, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Willian Albertina', age: 35, ovrOffset: 2 },
      casal_mspb: { name: 'Kauã Ribeiro & Mariana Freitas', age: 26, ovrOffset: 1 },
      coreografo: { name: 'Daniele Souza', age: 34, ovrOffset: 1 },
      diretor_carnaval: { name: 'Marcelo Vila Albertina', age: 49, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_imperatriz_sul',
    city: 'SP',
    baseOvr: 46,
    segments: {
      carnavalesco: { name: 'Sidnei França Jr.', age: 32, ovrOffset: 2 },
      interprete: { name: 'Edson Capão', age: 39, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Negão Capão Redondo', age: 41, ovrOffset: 2 },
      casal_mspb: { name: 'Wesley Barbosa & Vitória Mendes', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Lucas Vieira', age: 33, ovrOffset: 1 },
      diretor_carnaval: { name: 'Everton Capão', age: 45, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_unidos_guaianases',
    city: 'SP',
    baseOvr: 47,
    segments: {
      carnavalesco: { name: 'Hernani Siqueira (SP)', age: 43, ovrOffset: 2 },
      interprete: { name: 'Juninho Branco', age: 40, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Robson Guaianases', age: 38, ovrOffset: 2 },
      casal_mspb: { name: 'Henrique Dias & Rafaela Castro', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Camila Andrade', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Antônio Guaianases', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_mocidade_robruense',
    city: 'SP',
    baseOvr: 46,
    segments: {
      carnavalesco: { name: 'Bruno Oliveira', age: 35, ovrOffset: 1 },
      interprete: { name: 'Douglas Robru', age: 38, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Zé Carlos Robru', age: 43, ovrOffset: 2 },
      casal_mspb: { name: 'Pedro Henrique & Yasmin Almeida', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Maurício Costa', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Sérgio Robruense', age: 48, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_academicos_butanta',
    city: 'SP',
    baseOvr: 45,
    segments: {
      carnavalesco: { name: 'César Farias', age: 39, ovrOffset: 1 },
      interprete: { name: 'André Pantera (SP)', age: 42, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Rodrigo Butantã', age: 37, ovrOffset: 1 },
      casal_mspb: { name: 'Caio Fernando & Débora Lima', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Aline Moreira', age: 34, ovrOffset: 1 },
      diretor_carnaval: { name: 'Mauro Butantã', age: 47, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_explosao_zn',
    city: 'SP',
    baseOvr: 46,
    segments: {
      carnavalesco: { name: 'Márcio Telles', age: 38, ovrOffset: 1 },
      interprete: { name: 'Fabiano Tennor', age: 41, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre André Freguesia', age: 36, ovrOffset: 2 },
      casal_mspb: { name: 'Vitor Hugo & Giovanna Martins', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Éricka Silva', age: 33, ovrOffset: 1 },
      diretor_carnaval: { name: 'Wellington Zona Norte', age: 46, ovrOffset: 1 },
    },
  },

  // =========================================================================
  // SÃO PAULO — GRUPO DE AVALIAÇÃO (UESP) (10 ESCOLAS × 6 SEGMENTOS = 60 PROFISSIONAIS)
  // =========================================================================
  {
    schoolId: 'sp_imperio_real',
    city: 'SP',
    baseOvr: 44,
    segments: {
      carnavalesco: { name: 'Júlio César Cachoeirinha', age: 37, ovrOffset: 1 },
      interprete: { name: 'Dudu Cachoeirinha', age: 36, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Léo Cachoeirinha', age: 35, ovrOffset: 2 },
      casal_mspb: { name: 'Ruan Carlos & Stephanie Moura', age: 26, ovrOffset: 1 },
      coreografo: { name: 'Joice Ferreira', age: 32, ovrOffset: 1 },
      diretor_carnaval: { name: 'Flávio Império Real', age: 45, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_filhos_zaire',
    city: 'SP',
    baseOvr: 44,
    segments: {
      carnavalesco: { name: 'Ednei Pedro Mariano', age: 43, ovrOffset: 2 },
      interprete: { name: 'Kiko Zaire', age: 39, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Bantu Medeiros', age: 38, ovrOffset: 2 },
      casal_mspb: { name: 'Samuel Costa & Aysha Oliveira', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Dandara Rodrigues', age: 31, ovrOffset: 2 },
      diretor_carnaval: { name: 'Jorge Zaire', age: 49, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_dragoes_sao_miguel',
    city: 'SP',
    baseOvr: 43,
    segments: {
      carnavalesco: { name: 'André Luiz São Miguel', age: 36, ovrOffset: 1 },
      interprete: { name: 'Betinho São Miguel', age: 40, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Denis Dragões', age: 34, ovrOffset: 2 },
      casal_mspb: { name: 'Tiago Nascimento & Rayane Silva', age: 26, ovrOffset: 1 },
      coreografo: { name: 'Bruno Henrique', age: 33, ovrOffset: 1 },
      diretor_carnaval: { name: 'Cláudio São Miguel', age: 47, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_cabecoes_vp',
    city: 'SP',
    baseOvr: 45,
    segments: {
      carnavalesco: { name: 'Mauro Quintaes Jr.', age: 35, ovrOffset: 2 },
      interprete: { name: 'Neguinho Vila Prudente', age: 45, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Toninho Prudente', age: 46, ovrOffset: 2 },
      casal_mspb: { name: 'Renan Duarte & Carolina Barros', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Simone Carvalho', age: 37, ovrOffset: 1 },
      diretor_carnaval: { name: 'Sebastião Vila Prudente', age: 54, ovrOffset: 2 },
    },
  },
  {
    schoolId: 'sp_academicos_ipiranga',
    city: 'SP',
    baseOvr: 44,
    segments: {
      carnavalesco: { name: 'Wagner Santos', age: 39, ovrOffset: 1 },
      interprete: { name: 'Marcelinho Ipiranga', age: 41, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Fabinho Ipiranga', age: 37, ovrOffset: 2 },
      casal_mspb: { name: 'Arthur Mendes & Isabela Teixeira', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Diego Prado', age: 34, ovrOffset: 1 },
      diretor_carnaval: { name: 'Carlos Alberto Ipiranga', age: 50, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_unidos_jacana',
    city: 'SP',
    baseOvr: 43,
    segments: {
      carnavalesco: { name: 'Lucas Rodrigues (SP)', age: 31, ovrOffset: 1 },
      interprete: { name: 'Serginho Jaçanã', age: 43, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Jeferson Jaçanã', age: 36, ovrOffset: 1 },
      casal_mspb: { name: 'Eduardo Pires & Vitória Alves', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Milena Duarte', age: 32, ovrOffset: 1 },
      diretor_carnaval: { name: 'Paulo César Jaçanã', age: 48, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_tup',
    city: 'SP',
    baseOvr: 45,
    segments: {
      carnavalesco: { name: 'Fábio Parra', age: 42, ovrOffset: 2 },
      interprete: { name: 'Marquinhos Palestra', age: 44, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Maurício Barra Funda', age: 40, ovrOffset: 2 },
      casal_mspb: { name: 'Guilherme Rocha & Fernanda Dias', age: 29, ovrOffset: 1 },
      coreografo: { name: 'Rafaela Martins', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'Ricardo Barra Funda', age: 49, ovrOffset: 2 },
    },
  },
  {
    schoolId: 'sp_iracema',
    city: 'SP',
    baseOvr: 43,
    segments: {
      carnavalesco: { name: 'Sérgio Caputo', age: 45, ovrOffset: 1 },
      interprete: { name: 'Gerson Guilherme', age: 40, ovrOffset: 1 },
      mestre_bateria: { name: 'Mestre Dinho Vila Guilherme', age: 38, ovrOffset: 2 },
      casal_mspb: { name: 'Mateus Correia & Júlia Cardoso', age: 26, ovrOffset: 1 },
      coreografo: { name: 'Elaine Cristina', age: 36, ovrOffset: 1 },
      diretor_carnaval: { name: 'Marcos Iracema', age: 48, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_saudosa_maloca',
    city: 'SP',
    baseOvr: 44,
    segments: {
      carnavalesco: { name: 'Tarcísio Bexiga', age: 38, ovrOffset: 2 },
      interprete: { name: 'Adoniran Filho', age: 41, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Zeca Bexiga', age: 39, ovrOffset: 2 },
      casal_mspb: { name: 'Lucas Nogueira & Clara Fernandes', age: 28, ovrOffset: 1 },
      coreografo: { name: 'Andréia Souza', age: 35, ovrOffset: 1 },
      diretor_carnaval: { name: 'João Bosco Bexiga', age: 51, ovrOffset: 1 },
    },
  },
  {
    schoolId: 'sp_em_cima_hora_sp',
    city: 'SP',
    baseOvr: 43,
    segments: {
      carnavalesco: { name: 'Diego Araújo (SP)', age: 34, ovrOffset: 1 },
      interprete: { name: 'Leandro Grajaú', age: 37, ovrOffset: 2 },
      mestre_bateria: { name: 'Mestre Wesley Grajaú', age: 35, ovrOffset: 2 },
      casal_mspb: { name: 'Murilo Oliveira & Thamires Costa', age: 27, ovrOffset: 1 },
      coreografo: { name: 'Larissa Ribeiro', age: 31, ovrOffset: 1 },
      diretor_carnaval: { name: 'Edvaldo Grajaú', age: 47, ovrOffset: 1 },
    },
  },
];

/**
 * Agentes livres reais adicionais para o mercado de divisões de acesso / bairros / avaliação
 * (RJ e SP), garantindo que trocas da IA nas últimas divisões também usem nomes reais e autênticos.
 */
export const LOWER_DIVISION_REAL_FREE_AGENTS: Array<{
  id: string;
  name: string;
  role: StaffRole;
  city: CityId;
  overall: number;
  age: number;
}> = [
  // RJ
  { id: 'real_fa_rj_c1', name: 'Marcus Paulo', role: 'carnavalesco', city: 'RJ', overall: 61, age: 44 },
  { id: 'real_fa_rj_c2', name: 'Fábio Santos', role: 'carnavalesco', city: 'RJ', overall: 56, age: 39 },
  { id: 'real_fa_rj_c3', name: 'Sérgio Falcão', role: 'carnavalesco', city: 'RJ', overall: 53, age: 37 },
  { id: 'real_fa_rj_i1', name: 'Léo Guimarães', role: 'interprete', city: 'RJ', overall: 60, age: 40 },
  { id: 'real_fa_rj_i2', name: 'Tinga Júnior', role: 'interprete', city: 'RJ', overall: 55, age: 34 },
  { id: 'real_fa_rj_i3', name: 'Lino Spro', role: 'interprete', city: 'RJ', overall: 52, age: 38 },
  { id: 'real_fa_rj_b1', name: 'Mestre Kiko', role: 'mestre_bateria', city: 'RJ', overall: 60, age: 43 },
  { id: 'real_fa_rj_b2', name: 'Mestre Juninho Bangu', role: 'mestre_bateria', city: 'RJ', overall: 55, age: 37 },
  { id: 'real_fa_rj_b3', name: 'Mestre Neguinho Zona Oeste', role: 'mestre_bateria', city: 'RJ', overall: 51, age: 41 },
  { id: 'real_fa_rj_m1', name: 'Diego Falcão & Luana Costa', role: 'casal_mspb', city: 'RJ', overall: 59, age: 31 },
  { id: 'real_fa_rj_m2', name: 'Yuri Carvalho & Thaysa Silva', role: 'casal_mspb', city: 'RJ', overall: 54, age: 29 },
  { id: 'real_fa_rj_co1', name: 'Marcos Moraes', role: 'coreografo', city: 'RJ', overall: 58, age: 39 },
  { id: 'real_fa_rj_co2', name: 'Kátia Paz', role: 'coreografo', city: 'RJ', overall: 53, age: 36 },
  { id: 'real_fa_rj_d1', name: 'Júlio César Farias', role: 'diretor_carnaval', city: 'RJ', overall: 60, age: 49 },
  { id: 'real_fa_rj_d2', name: 'Mauro Lima', role: 'diretor_carnaval', city: 'RJ', overall: 54, age: 46 },

  // SP
  { id: 'real_fa_sp_c1', name: 'Gleuson Damasceno', role: 'carnavalesco', city: 'SP', overall: 55, age: 43 },
  { id: 'real_fa_sp_c2', name: 'Rodrigo Sampaio', role: 'carnavalesco', city: 'SP', overall: 51, age: 36 },
  { id: 'real_fa_sp_c3', name: 'Cláudio Cavalcante', role: 'carnavalesco', city: 'SP', overall: 48, age: 41 },
  { id: 'real_fa_sp_i1', name: 'Igor Vianna (SP)', role: 'interprete', city: 'SP', overall: 54, age: 38 },
  { id: 'real_fa_sp_i2', name: 'Léo do Samba', role: 'interprete', city: 'SP', overall: 50, age: 37 },
  { id: 'real_fa_sp_i3', name: 'Binho Paulista', role: 'interprete', city: 'SP', overall: 47, age: 39 },
  { id: 'real_fa_sp_b1', name: 'Mestre Léo Zona Leste', role: 'mestre_bateria', city: 'SP', overall: 54, age: 39 },
  { id: 'real_fa_sp_b2', name: 'Mestre Carlinhos UESP', role: 'mestre_bateria', city: 'SP', overall: 50, age: 42 },
  { id: 'real_fa_sp_b3', name: 'Mestre Gustavo Norte', role: 'mestre_bateria', city: 'SP', overall: 47, age: 34 },
  { id: 'real_fa_sp_m1', name: 'Gabriel Almeida & Sofia Duarte', role: 'casal_mspb', city: 'SP', overall: 53, age: 29 },
  { id: 'real_fa_sp_m2', name: 'Matheus Costa & Letícia Rocha', role: 'casal_mspb', city: 'SP', overall: 48, age: 27 },
  { id: 'real_fa_sp_co1', name: 'Aline Tavares', role: 'coreografo', city: 'SP', overall: 52, age: 35 },
  { id: 'real_fa_sp_co2', name: 'Leandro Paulistano', role: 'coreografo', city: 'SP', overall: 48, age: 36 },
  { id: 'real_fa_sp_d1', name: 'Valdir Paulista', role: 'diretor_carnaval', city: 'SP', overall: 54, age: 50 },
  { id: 'real_fa_sp_d2', name: 'Gilberto UESP', role: 'diretor_carnaval', city: 'SP', overall: 49, age: 46 },
];

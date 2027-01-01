/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CityId,
  GameState,
  STAFF_ROLE_LABELS,
  School,
} from '../types/carnaval';
import { getSchoolPresidentName } from '../engine/council';
import { ensureSchoolPresidentHistory } from '../engine/presidentHistory';
import { generateSambaCandidates } from './enredos';

export interface AlmanacPersonEntry {
  name: string;
  period: string;
  startYear: number;
  endYear: number | null; // null = atual
  titles?: number;
  note?: string;
  isCurrent?: boolean;
  source: 'historical' | 'simulated' | 'archive';
}

export interface AlmanacIconEntry {
  role: string;
  name: string;
  era: string;
  note?: string;
}

export interface AlmanacParadeRow {
  year: number;
  divisionLabel: string;
  shortDivisionLabel?: string;
  tier: number;
  rank: number | null; // null = não houve desfile / hors-concours
  totalSchools?: number;
  scoreTenths?: number;
  penaltyTenths?: number;
  enredo: string;
  sambaComposers?: string;
  carnavalesco?: string;
  status:
    | 'champion'
    | 'runner_up'
    | 'top5'
    | 'promoted'
    | 'relegated'
    | 'maintained'
    | 'cancelled'
    | 'pioneer';
  note?: string;
  source: 'historical' | 'simulated' | 'archive';
}

export function formatWikiDivisionLabel(label: string): string {
  const cleaned = label
    .replace(/\s*\((?:RJ|SP)\)\s*/gi, '')
    .replace(/\s+(?:RJ|SP)$/i, '')
    .trim();
  if (/^grupo\s+especial$/i.test(cleaned)) return 'Especial';
  if (/^grupo\s+de\s+acesso\s+/i.test(cleaned)) {
    return cleaned.replace(/^grupo\s+de\s+/i, '');
  }
  if (/^grupo\s+de\s+avalia[cç][aã]o$/i.test(cleaned)) return 'Avaliação';
  if (/^grupo\s+especial\s+de\s+bairros$/i.test(cleaned)) return 'Especial de Bairros';
  return cleaned || label;
}

function formatWikiComposers(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/^compositores\s*:\s*/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || undefined;
}

function resolveFallbackComposers(school: School, year: number, tier: number): string | undefined {
  const candidates = generateSambaCandidates(school.id, year, school.community, tier, 0, null);
  return formatWikiComposers(candidates[0]?.composers);
}

export interface AlmanacTitleEntry {
  year: number;
  divisionLabel: string;
  isMainTier: boolean;
  enredo: string;
  carnavalesco?: string;
  source: 'historical' | 'simulated' | 'archive';
}

export interface SchoolAlmanac {
  schoolId: string;
  foundedYear: number;
  founders: string;
  bateriaName: string;
  motto?: string;
  summary: {
    totalYears: number;
    totalParades: number;
    mainTitles: number;
    accessTitles: number;
    runnerUps: number;
    top5Count: number;
    eliteYears: number;
    promotions: number;
    relegations: number;
    bestRank: number | null;
    bestRankTier: number | null;
    bestRankYears: number[];
    worstRank: number | null;
    worstRankYear: number | null;
  };
  titles: AlmanacTitleEntry[];
  landmarks: AlmanacParadeRow[];
  retrospect: AlmanacParadeRow[]; // ordenado do mais recente ao mais antigo
  presidents: AlmanacPersonEntry[];
  carnavalescos: AlmanacPersonEntry[];
  icons: AlmanacIconEntry[];
  hasCuratedProfile: boolean;
}

interface LandmarkSeed {
  enredo: string;
  carnavalesco?: string;
  rank?: number;
  divisionLabel?: string;
  tier?: number;
  note?: string;
}

interface CuratedAlmanacSeed {
  founders: string;
  bateriaName: string;
  motto?: string;
  mainTitleYears: number[];
  accessTitleYears?: number[];
  runnerUpYears?: number[];
  relegatedYears?: number[];
  pastPresidents: Array<{ name: string; period: string; startYear: number; endYear: number; titles?: number; note?: string }>;
  pastCarnavalescos: Array<{ name: string; period: string; startYear: number; endYear: number; titles?: number; note?: string }>;
  icons: AlmanacIconEntry[];
  landmarks?: Record<number, LandmarkSeed>;
}

const CURATED_ALMANACS: Record<string, CuratedAlmanacSeed> = {
  // ========================= RIO DE JANEIRO =========================
  rj_portela: {
    founders: 'Paulo da Portela, Antônio Caetano e Antônio Rufino',
    bateriaName: 'Tabajara do Samba',
    motto: 'A Majestade do Samba',
    mainTitleYears: [
      1935, 1939, 1941, 1942, 1943, 1944, 1945, 1946, 1947, 1951, 1953,
      1957, 1958, 1959, 1960, 1962, 1964, 1966, 1970, 1980, 1984, 2017,
    ],
    runnerUpYears: [1934, 1937, 1949, 1950, 1956, 1971, 1974, 1977, 1982, 1983, 1995],
    pastPresidents: [
      { name: 'Paulo da Portela', period: '1923–1939', startYear: 1923, endYear: 1939, titles: 2, note: 'Fundador e grande líder comunitário' },
      { name: 'Lino Manuel dos Reis', period: '1940–1947', startYear: 1940, endYear: 1947, titles: 7, note: 'Heptacampeonato histórico consecutivo' },
      { name: 'Natal da Portela', period: '1948–1975', startYear: 1948, endYear: 1975, titles: 10, note: 'Patrono e era de ouro em Oswaldo Cruz' },
      { name: 'Carlinhos Maracanã', period: '1976–1986 / 1990–2004', startYear: 1976, endYear: 2004, titles: 2, note: 'Títulos de 1980 e 1984 (supercampeonato)' },
      { name: 'Nilo Figueiredo', period: '2004–2013', startYear: 2004, endYear: 2013, note: 'Transição administrativa' },
      { name: 'Serginho Procópio', period: '2013–2016', startYear: 2013, endYear: 2016, note: 'Movimento Portela Verdade e reestruturação' },
      { name: 'Luis Carlos Magalhães', period: '2016–2022', startYear: 2016, endYear: 2022, titles: 1, note: 'Fim do jejum de 33 anos em 2017' },
    ],
    pastCarnavalescos: [
      { name: 'Lino Manuel dos Reis & Paulo', period: '1935–1953', startYear: 1935, endYear: 1953, titles: 11, note: 'Pioneiros do enredo e da águia' },
      { name: 'Djalma Vogue', period: '1957–1960', startYear: 1957, endYear: 1960, titles: 4, note: 'Tetracampeonato' },
      { name: 'Clóvis Bornay & Arnaldo Pederneiras', period: '1966–1970', startYear: 1966, endYear: 1970, titles: 2, note: 'Lendas e Mistérios da Amazônia (1970)' },
      { name: 'Viriato Ferreira', period: '1979–1982', startYear: 1979, endYear: 1982, titles: 1, note: 'Hoje Tem Marmelada (1980)' },
      { name: 'Edmundo Braga & Paulino Espírito Santo', period: '1983–1985', startYear: 1983, endYear: 1985, titles: 1, note: 'Contos de Areia (1984)' },
      { name: 'José Félix', period: '1994–1997', startYear: 1994, endYear: 1997, note: 'Gosto Que Me Enrosco (vice 1995)' },
      { name: 'Paulo Barros', period: '2016–2017', startYear: 2016, endYear: 2017, titles: 1, note: 'Quem Nunca Sentiu o Corpo Arrepiar ao Ver Esse Rio Passar...' },
      { name: 'Rosa Magalhães', period: '2018–2019', startYear: 2018, endYear: 2019, note: 'De Repente de Lá Pra Cá e Clara Nunes' },
      { name: 'Renato Lage & Márcia Lage', period: '2020–2023', startYear: 2020, endYear: 2023, note: 'Centenário em 2023' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Silvinho da Portela', era: '1965–1989', note: 'Voz clássica dos anos 70 e 80' },
      { role: 'Intérprete', name: 'Gilsinho', era: '2006–2025', note: 'Voz do título de 2017 e do centenário' },
      { role: 'Mestre de Bateria', name: 'Mestre Marçal', era: '1960–1986', note: 'Um dos maiores mestres da história' },
      { role: 'Baluarte / Compositor', name: 'Monarco', era: '1950–2021', note: 'Presidente de honra e líder da Velha Guarda' },
      { role: 'Compositora / Baluarte', name: 'Tia Surica', era: '1945–atual', note: 'Matriarca da Velha Guarda' },
      { role: 'Casal MS/PB', name: 'Dodô da Portela', era: '1935–1969', note: 'Eterna porta-bandeira' },
    ],
    landmarks: {
      1935: { enredo: 'O Samba Dominando o Mundo', rank: 1, note: 'Primeiro título oficial' },
      1947: { enredo: 'Honra ao Mérito', rank: 1, note: 'Fechou o heptacampeonato (1941–1947)' },
      1970: { enredo: 'Lendas e Mistérios da Amazônia', carnavalesco: 'Clóvis Bornay', rank: 1, note: 'Clássico absoluto na Presidente Vargas' },
      1980: { enredo: 'Hoje Tem Marmelada', carnavalesco: 'Viriato Ferreira', rank: 1, note: 'Título dividido com Beija-Flor e Imperatriz' },
      1984: { enredo: 'Contos de Areia', carnavalesco: 'Edmundo Braga e Paulino Espírito Santo', rank: 1, note: 'Campeã do domingo inaugural do Sambódromo' },
      1995: { enredo: 'Gosto Que Me Enrosco', carnavalesco: 'José Félix', rank: 2, note: 'Um dos desfiles mais aclamados dos anos 90' },
      2017: { enredo: 'Quem Nunca Sentiu o Corpo Arrepiar ao Ver Esse Rio Passar...', carnavalesco: 'Paulo Barros', rank: 1, note: '22º título, encerrando jejum de 33 anos' },
      2023: { enredo: 'O Azul Que Vem do Infinito', carnavalesco: 'Renato Lage e Márcia Lage', rank: 10, note: 'Desfile do Centenário' },
      2024: { enredo: 'Um Defeito de Cor', carnavalesco: 'Antônio Gonzaga e André Rodrigues', rank: 5, note: 'Retorno às Campeãs' },
    },
  },

  rj_mangueira: {
    founders: 'Cartola, Carlos Cachaça, Zé Espinguela, Saturnino Gonçalves e Babaú',
    bateriaName: 'Tem Que Respeitar Meu Tamborim',
    motto: 'A Verde e Rosa',
    mainTitleYears: [
      1932, 1933, 1934, 1940, 1949, 1950, 1954, 1960, 1961, 1967,
      1968, 1973, 1984, 1986, 1987, 1998, 2002, 2016, 2019,
    ],
    // Nota: em 1984 Mangueira conquistou a segunda-feira E o supercampeonato (20 títulos oficiais)
    runnerUpYears: [1935, 1939, 1941, 1943, 1944, 1945, 1946, 1947, 1955, 1963, 1966, 1969, 1972, 1975, 1976, 1978, 1988, 2003],
    pastPresidents: [
      { name: 'Saturnino Gonçalves', period: '1928–1932', startYear: 1928, endYear: 1932, titles: 1, note: 'Primeiro presidente da história' },
      { name: 'Pedro Paes Leme', period: '1933–1948', startYear: 1933, endYear: 1948, titles: 3, note: 'Consolidação nos primeiros desfiles' },
      { name: 'Juvenal Lopes', period: '1960–1972', startYear: 1960, endYear: 1972, titles: 4, note: 'Década de grandes sambas' },
      { name: 'Djalma Arruda', period: '1973–1981', startYear: 1973, endYear: 1981, titles: 1, note: 'Título de 1973' },
      { name: 'Carlos Alberto Dória (Carlinhos)', period: '1982–1989', startYear: 1982, endYear: 1989, titles: 4, note: 'Supercampeã 84 e bi 86/87' },
      { name: 'Elmo José dos Santos', period: '1995–2001', startYear: 1995, endYear: 2001, titles: 1, note: 'Título de 1998 (Chico Buarque)' },
      { name: 'Álvaro Caetano (Alvinho)', period: '2001–2007', startYear: 2001, endYear: 2007, titles: 1, note: 'Título de 2002 (Nordeste)' },
      { name: 'Ivo Meirelles', period: '2009–2013', startYear: 2009, endYear: 2013, note: 'Modernização da quadra' },
      { name: 'Chiquinho da Mangueira', period: '2013–2019', startYear: 2013, endYear: 2019, titles: 2, note: 'Títulos com Bethânia (2016) e 2019' },
      { name: 'Elias Riche', period: '2019–2022', startYear: 2019, endYear: 2022, note: 'Período da pandemia' },
    ],
    pastCarnavalescos: [
      { name: 'Júlio Mattos', period: '1960–1973', startYear: 1960, endYear: 1973, titles: 5, note: 'Mundo Encantado de Monteiro Lobato (1967)' },
      { name: 'Max Lopes', period: '1984 / 2001–2007', startYear: 1984, endYear: 2007, titles: 2, note: 'Yes, Nós Temos Braguinha (1984) e 2002' },
      { name: 'Júlio Mattos (2ª fase)', period: '1986–1988', startYear: 1986, endYear: 1988, titles: 2, note: 'Caymmi (1986) e Drummond (1987)' },
      { name: 'Alexandre Louzada', period: '1997–2000', startYear: 1997, endYear: 2000, titles: 1, note: 'Chico Buarque da Mangueira (1998)' },
      { name: 'Leandro Vieira', period: '2016–2022', startYear: 2016, endYear: 2022, titles: 2, note: 'Bethânia (2016) e História pra Ninar Gente Grande (2019)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Jamelão', era: '1949–2006', note: '57 anos como voz oficial da Verde e Rosa' },
      { role: 'Compositor / Fundador', name: 'Cartola', era: '1928–1980', note: 'Mestre maior do samba brasileiro' },
      { role: 'Compositor', name: 'Nelson Cavaquinho', era: '1940–1986', note: 'Poeta do morro' },
      { role: 'Mestre-Sala', name: 'Delegado', era: '1948–1984', note: 'Lenda da dança e do bailado' },
      { role: 'Porta-Bandeira', name: 'Neide da Mangueira', era: '1957–1980', note: 'Símbolo da bandeira verde e rosa' },
      { role: 'Mestre de Bateria', name: 'Mestre Waldomiro', era: '1958–1982', note: 'Identidade do surdo de primeira' },
    ],
    landmarks: {
      1932: { enredo: 'Sorrindo e A Bahia', rank: 1, note: 'Primeira campeã da história dos desfiles oficiais' },
      1968: { enredo: 'Samba, Festa de um Povo', carnavalesco: 'Júlio Mattos', rank: 1, note: 'Bicampeonato' },
      1984: { enredo: 'Yes, Nós Temos Braguinha', carnavalesco: 'Max Lopes', rank: 1, note: 'Supercampeã na inauguração da Sapucaí' },
      1986: { enredo: 'Caymmi Mostra ao Mundo o Que a Bahia e a Mangueira Têm', carnavalesco: 'Júlio Mattos', rank: 1 },
      1987: { enredo: 'O Reino das Palavras — Carlos Drummond de Andrade', carnavalesco: 'Júlio Mattos', rank: 1 },
      1998: { enredo: 'Chico Buarque da Mangueira', carnavalesco: 'Alexandre Louzada', rank: 1 },
      2002: { enredo: 'Brazil com Z é pra Cabra da Peste', carnavalesco: 'Max Lopes', rank: 1 },
      2016: { enredo: 'Maria Bethânia: A Menina dos Olhos de Oyá', carnavalesco: 'Leandro Vieira', rank: 1 },
      2019: { enredo: 'História pra Ninar Gente Grande', carnavalesco: 'Leandro Vieira', rank: 1, note: 'Marco estético e político na Sapucaí' },
    },
  },

  rj_beija_flor: {
    founders: 'Milton de Oliveira (Negão da Cuíca), Edson Vieira Rodrigues, Helles Ferreira e amigos',
    bateriaName: 'Soberana',
    motto: 'A Deusa da Passarela',
    mainTitleYears: [
      1976, 1977, 1978, 1980, 1983, 1998, 2003, 2004, 2005, 2007, 2008, 2011, 2015, 2018, 2025,
    ],
    accessTitleYears: [1954],
    runnerUpYears: [1979, 1981, 1985, 1986, 1989, 1990, 1999, 2000, 2001, 2002, 2009, 2013],
    pastPresidents: [
      { name: 'José de Oliveira', period: '1948–1959', startYear: 1948, endYear: 1959, note: 'Anos iniciais em Nilópolis' },
      { name: 'Nelson Abraão David', period: '1970–1992', startYear: 1970, endYear: 1992, titles: 5, note: 'Chegada de Joãosinho Trinta e revolução visual' },
      { name: 'Farid Abrahão David', period: '1993–2018', startYear: 1993, endYear: 2018, titles: 9, note: 'Maior sequência de títulos da era Sapucaí' },
      { name: 'Ricardo Abrahão David', period: '2018–2020', startYear: 2018, endYear: 2020, note: 'Transição de gestão' },
    ],
    pastCarnavalescos: [
      { name: 'Joãosinho Trinta', period: '1976–1992', startYear: 1976, endYear: 1992, titles: 5, note: 'Tricampeão 76-78 e Ratos e Urubus (1989)' },
      { name: 'Milton Cunha', period: '1994–1997', startYear: 1994, endYear: 1997, note: 'Margareth Mee e reestruturação' },
      { name: 'Comissão de Carnaval (Laíla, Fran Sérgio, Ubiratan, Victor Santos)', period: '1998–2018', startYear: 1998, endYear: 2018, titles: 9, note: 'Dinastia histórica com 9 títulos' },
      { name: 'Alexandre Louzada & Cid Carvalho', period: '2019–2023', startYear: 2019, endYear: 2023, note: 'Vice-campeonato em 2022' },
      { name: 'João Vitor Araújo', period: '2024–2025', startYear: 2024, endYear: 2025, titles: 1, note: 'Laíla de Todos os Santos (2025)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Neguinho da Beija-Flor', era: '1976–2025', note: '50 anos de avenida, despedida campeã em 2025' },
      { role: 'Diretor de Carnaval', name: 'Laíla', era: '1976–2018', note: 'Arquiteto da harmonia e do canto da comunidade' },
      { role: 'Casal MS/PB', name: 'Claudinho & Selminha Sorriso', era: '1996–atual', note: 'Casal mais vitorioso da história do Sambódromo' },
      { role: 'Patrono', name: 'Anísio Abraão David', era: '1974–atual', note: 'Presidente de honra' },
    ],
    landmarks: {
      1976: { enredo: 'Sonhar com Rei Dá Leão', carnavalesco: 'Joãosinho Trinta', rank: 1, note: '1º título e revolução estética no Carnaval' },
      1983: { enredo: 'A Grande Constelação das Estrelas Negras', carnavalesco: 'Joãosinho Trinta', rank: 1 },
      1989: { enredo: 'Ratos e Urubus, Larguem Minha Fantasia', carnavalesco: 'Joãosinho Trinta', rank: 2, note: 'O Cristo Mendigo — obra-prima do Carnaval' },
      1998: { enredo: 'Pará: O Mundo Místico dos Caruanas', carnavalesco: 'Comissão de Carnaval', rank: 1 },
      2005: { enredo: 'O Vento Corta as Terras dos Pampas', carnavalesco: 'Comissão de Carnaval', rank: 1, note: 'Tricampeonato 2003–2005' },
      2011: { enredo: 'A Simplicidade de um Rei (Roberto Carlos)', carnavalesco: 'Comissão de Carnaval', rank: 1 },
      2018: { enredo: 'Monstro é Aquele que Não Sabe Amar', carnavalesco: 'Comissão de Carnaval', rank: 1 },
      2025: { enredo: 'Laíla de Todos os Santos, Laíla de Todos os Sambas', carnavalesco: 'João Vitor Araújo', rank: 1, note: '15º título na despedida de Neguinho' },
    },
  },

  rj_imperatriz: {
    founders: 'Amaury Jório, Elpídio Faria, Oswaldo Macedo e sambistas de Ramos',
    bateriaName: 'Swing da Leopoldina',
    motto: 'A Rainha de Ramos',
    mainTitleYears: [1980, 1981, 1989, 1994, 1995, 1999, 2000, 2001, 2023],
    accessTitleYears: [2020],
    runnerUpYears: [1993, 1996, 2024, 2025],
    relegatedYears: [2019],
    pastPresidents: [
      { name: 'Amaury Jório', period: '1959–1975', startYear: 1959, endYear: 1975, note: 'Fundador e historiador do samba' },
      { name: 'Luiz Pacheco Drummond (Luizinho)', period: '1976–2020', startYear: 1976, endYear: 2020, titles: 8, note: 'Maior presidente da história da escola' },
    ],
    pastCarnavalescos: [
      { name: 'Arlindo Rodrigues', period: '1980–1983', startYear: 1980, endYear: 1983, titles: 2, note: 'Bicampeonato 1980–1981' },
      { name: 'Max Lopes', period: '1989–1990', startYear: 1989, endYear: 1990, titles: 1, note: 'Liberdade! Liberdade! Abra as Asas Sobre Nós' },
      { name: 'Rosa Magalhães', period: '1992–2009', startYear: 1992, endYear: 2009, titles: 5, note: 'A Professora — bi 94/95 e tri 99/00/01' },
      { name: 'Cahê Rodrigues', period: '2013–2018', startYear: 2013, endYear: 2018, note: 'Zico e Zezé Di Camargo & Luciano' },
      { name: 'Leandro Vieira', period: '2020 / 2023–atual', startYear: 2020, endYear: 2025, titles: 1, note: 'Acesso em 2020 e título de 2023' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Dominguinhos do Estácio', era: '1980–1982 / 1989', note: 'Voz de Liberdade! Liberdade!' },
      { role: 'Intérprete', name: 'Preto Jóia', era: '1991–2000', note: 'Voz dos títulos de 1994, 1995 e 1999' },
      { role: 'Casal MS/PB', name: 'Chiquinho & Maria Helena', era: '1985–2004', note: 'Mãe e filho, ícone da Sapucaí' },
      { role: 'Mestre de Bateria', name: 'Mestre Beto', era: '1989–2002', note: 'Cadência do tricampeonato' },
    ],
    landmarks: {
      1980: { enredo: 'O Que Que a Bahia Tem?', carnavalesco: 'Arlindo Rodrigues', rank: 1, note: '1º título no Grupo Especial' },
      1989: { enredo: 'Liberdade! Liberdade! Abra as Asas Sobre Nós', carnavalesco: 'Max Lopes', rank: 1, note: 'Um dos sambas mais cantados da história' },
      1994: { enredo: 'Catarina de Médicis na Corte dos Tupinambôs', carnavalesco: 'Rosa Magalhães', rank: 1 },
      2001: { enredo: 'Cana-Caiana, Cana Roxa...', carnavalesco: 'Rosa Magalhães', rank: 1, note: 'Tricampeonato 1999–2001' },
      2020: { enredo: 'Só Dá Lalá', carnavalesco: 'Leandro Vieira', rank: 1, divisionLabel: 'Série A', tier: 2, note: 'Campeã da Série A' },
      2023: { enredo: 'O Aperreio do Cabra que o Excomungado Tratou com Má-Querença', carnavalesco: 'Leandro Vieira', rank: 1, note: '9º título (Lampião)' },
    },
  },

  rj_salgueiro: {
    founders: 'Fusão da Depois Eu Digo com a Azul e Branco do Salgueiro',
    bateriaName: 'Furiosa',
    motto: 'A Academia do Samba',
    mainTitleYears: [1960, 1963, 1965, 1969, 1971, 1974, 1975, 1993, 2009],
    runnerUpYears: [1959, 1961, 1964, 1970, 1991, 2008, 2012, 2014, 2015],
    pastPresidents: [
      { name: 'Nelson de Andrade', period: '1958–1964', startYear: 1958, endYear: 1964, titles: 2, note: 'A Revolução Salgueirense' },
      { name: 'Osmar Valença', period: '1965–1976', startYear: 1965, endYear: 1976, titles: 5, note: 'Era de ouro com Pamplona e Joãosinho' },
      { name: 'Miro Garcia', period: '1989–1994', startYear: 1989, endYear: 1994, titles: 1, note: 'Título inesquecível de 1993 (Ita)' },
      { name: 'Regina Celi', period: '2007–2018', startYear: 2007, endYear: 2018, titles: 1, note: 'Título de 2009 (Tambor) e 3 vices' },
    ],
    pastCarnavalescos: [
      { name: 'Fernando Pamplona', period: '1960–1972', startYear: 1960, endYear: 1972, titles: 5, note: 'Revolucionou o Carnaval com temas negros' },
      { name: 'Arlindo Rodrigues', period: '1963–1965', startYear: 1963, endYear: 1965, titles: 2, note: 'Xica da Silva (1963)' },
      { name: 'Joãosinho Trinta & Maria Augusta', period: '1973–1975', startYear: 1973, endYear: 1975, titles: 2, note: 'Rei de França na Ilha da Assombração' },
      { name: 'Mário Borriello', period: '1992–1994', startYear: 1992, endYear: 1994, titles: 1, note: 'Peguei um Ita no Norte (1993)' },
      { name: 'Renato Lage & Márcia Lage', period: '2003–2017', startYear: 2003, endYear: 2017, titles: 1, note: 'Tambor (2009) e desfiles high-tech' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Quinho', era: '1991–2014 / 2019–2023', note: 'Arrepiei! A alma da Sapucaí' },
      { role: 'Mestre de Bateria', name: 'Mestre Louro', era: '1969–1999', note: 'Criador da batida da Furiosa' },
      { role: 'Compositor', name: 'Noel Rosa de Oliveira', era: '1953–1979', note: 'Pioneiro dos sambas salgueirenses' },
      { role: 'Presidente de Honra', name: 'Djalma Sabiá', era: '1953–2020', note: 'Fundador e historiador da escola' },
    ],
    landmarks: {
      1960: { enredo: 'Quilombo dos Palmares', carnavalesco: 'Fernando Pamplona', rank: 1, note: '1º título e marco da cultura afro' },
      1963: { enredo: 'Xica da Silva', carnavalesco: 'Arlindo Rodrigues', rank: 1 },
      1971: { enredo: 'Festa para um Rei Negro (Pega no Ganzê)', carnavalesco: 'Fernando Pamplona', rank: 1 },
      1993: { enredo: 'Peguei um Ita no Norte', carnavalesco: 'Mário Borriello', rank: 1, note: 'Explode Coração — catarse na Sapucaí' },
      2009: { enredo: 'Tambor', carnavalesco: 'Renato Lage', rank: 1, note: '9º título' },
    },
  },

  rj_mocidade: {
    founders: 'Sílvio Trindade, Renato da Silva, Djalma Rosa e amigos do Independente FC',
    bateriaName: 'Não Existe Mais Quente',
    motto: 'A Estrela Guia de Padre Miguel',
    mainTitleYears: [1979, 1985, 1990, 1991, 1996, 2017],
    accessTitleYears: [1958],
    runnerUpYears: [1980, 1987, 1992, 1997],
    pastPresidents: [
      { name: 'Castor de Andrade', period: '1970–1997', startYear: 1970, endYear: 1997, titles: 5, note: 'Patrono da era de ouro' },
      { name: 'Paulo Vianna', period: '2005–2013', startYear: 2005, endYear: 2013, note: 'Transição da quadra nova' },
      { name: 'Wandyr Trindade (Vô Macumba)', period: '2014–2019', startYear: 2014, endYear: 2019, titles: 1, note: 'Título de 2017 (dividido com Portela)' },
    ],
    pastCarnavalescos: [
      { name: 'Arlindo Rodrigues', period: '1974–1979', startYear: 1974, endYear: 1979, titles: 1, note: 'O Descobrimento do Brasil (1979)' },
      { name: 'Fernando Pinto', period: '1980–1987', startYear: 1980, endYear: 1987, titles: 1, note: 'Ziriguidum 2001 (1985) e Tupinicópolis (1987)' },
      { name: 'Renato Lage & Lilian Rabello', period: '1990–2002', startYear: 1990, endYear: 2002, titles: 3, note: 'Vira Virou (1990), Chuê Chuá (1991) e Criador e Criatura (1996)' },
      { name: 'Alexandre Louzada', period: '2016–2019', startYear: 2016, endYear: 2019, titles: 1, note: 'As Mil e Uma Noites de uma Mocidade pra lá de Marrakesh (2017)' },
    ],
    icons: [
      { role: 'Mestre de Bateria', name: 'Mestre André', era: '1955–1980', note: 'Inventor da paradinha de bateria' },
      { role: 'Intérprete', name: 'Ney Vianna', era: '1975–1989', note: 'Voz de Ziriguidum 2001' },
      { role: 'Intérprete', name: 'Paulinho Mocidade', era: '1990–1993 / 2003–2004', note: 'Voz do bicampeonato 90–91' },
      { role: 'Intérprete', name: 'Wander Pires', era: '1994–1999 / 2016–2022', note: 'Voz dos títulos de 1996 e 2017' },
    ],
    landmarks: {
      1979: { enredo: 'O Descobrimento do Brasil', carnavalesco: 'Arlindo Rodrigues', rank: 1, note: '1º título no Especial' },
      1985: { enredo: 'Ziriguidum 2001 — Um Carnaval nas Estrelas', carnavalesco: 'Fernando Pinto', rank: 1 },
      1990: { enredo: 'Vira, Virou, a Mocidade Chegou', carnavalesco: 'Renato Lage', rank: 1 },
      1996: { enredo: 'Criador e Criatura', carnavalesco: 'Renato Lage', rank: 1 },
      2017: { enredo: 'As Mil e Uma Noites de uma Mocidade pra lá de Marrakesh', carnavalesco: 'Alexandre Louzada', rank: 1, note: 'Campeã após revisão de notas na LIESA' },
    },
  },

  rj_viradouro: {
    founders: 'Nelson dos Santos (Jangada) e sambistas do Barreto (Niterói)',
    bateriaName: 'Furacão Vermelho e Branco',
    motto: 'A Vermelho e Branco de Niterói',
    mainTitleYears: [1997, 2020, 2024, 2026],
    accessTitleYears: [1990, 2014, 2018],
    runnerUpYears: [2019, 2023],
    relegatedYears: [2010, 2015],
    pastPresidents: [
      { name: 'José Carlos Monassa Bessil', period: '1989–2005', startYear: 1989, endYear: 2005, titles: 1, note: 'Acesso em 1990 e 1º título em 1997' },
      { name: 'Marco Lira', period: '2006–2010', startYear: 2006, endYear: 2010, note: 'Gestão de transição' },
      { name: 'Gusttavo Clarão', period: '2011–2016', startYear: 2011, endYear: 2016, note: 'Título da Série A em 2014' },
      { name: 'Marcelinho Calil', period: '2017–2023', startYear: 2017, endYear: 2023, titles: 1, note: 'Retorno triunfal e título de 2020' },
    ],
    pastCarnavalescos: [
      { name: 'Max Lopes', period: '1990–1993', startYear: 1990, endYear: 1993, note: 'Acesso histórico em 1990' },
      { name: 'Joãosinho Trinta', period: '1994–2000', startYear: 1994, endYear: 2000, titles: 1, note: 'Trevas! Luz! A Explosão do Universo (1997)' },
      { name: 'Paulo Barros', period: '2007–2008 / 2019', startYear: 2007, endYear: 2019, note: 'Vice-campeonato em 2019' },
      { name: 'Tarcísio Zanon & Marcus Ferreira', period: '2020–2022', startYear: 2020, endYear: 2022, titles: 1, note: 'Ensaboa — Ganhadeiras de Itapuã (2020)' },
      { name: 'Tarcísio Zanon', period: '2023–atual', startYear: 2023, endYear: 2025, titles: 1, note: 'Arroboboi, Dangbé (2024)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Dominguinhos do Estácio', era: '1996–2007', note: 'Voz do título de 1997' },
      { role: 'Mestre de Bateria', name: 'Mestre Jorjão', era: '1994–1998', note: 'Criou a paradinha funk de 1997' },
      { role: 'Mestre de Bateria', name: 'Mestre Ciça', era: '1999–2009 / 2019–atual', note: 'Lenda viva da bateria' },
    ],
    landmarks: {
      1990: { enredo: 'Só Vale o Escrito', carnavalesco: 'Max Lopes', rank: 1, divisionLabel: 'Grupo 1', tier: 2, note: 'Acesso ao Especial' },
      1997: { enredo: 'Trevas! Luz! A Explosão do Universo', carnavalesco: 'Joãosinho Trinta', rank: 1, note: '1º título no Grupo Especial' },
      2020: { enredo: 'Viradouro de Alma Lavada', carnavalesco: 'Marcus Ferreira e Tarcísio Zanon', rank: 1, note: '2º título' },
      2024: { enredo: 'Arroboboi, Dangbé', carnavalesco: 'Tarcísio Zanon', rank: 1, note: '3º título com pontuação máxima' },
    },
  },

  rj_vila_isabel: {
    founders: 'Antônio Fernandes da Silveira (Seu China), Osmar Mariano e amigos',
    bateriaName: 'Swingueira de Noel',
    motto: 'A Escola do Povo / Terra de Noel',
    mainTitleYears: [1988, 2006, 2013],
    accessTitleYears: [1960, 2004],
    runnerUpYears: [1980, 1989],
    relegatedYears: [2000],
    pastPresidents: [
      { name: 'Seu China', period: '1946–1962', startYear: 1946, endYear: 1962, note: 'Fundador' },
      { name: 'Lícia Maria Maciel (Ruça)', period: '1986–1990', startYear: 1986, endYear: 1990, titles: 1, note: 'Título histórico de Kizomba (1988)' },
      { name: 'Wilson Moisés (Wilsinho)', period: '2004–2013', startYear: 2004, endYear: 2013, titles: 2, note: 'Acesso em 2004 e títulos em 2006 e 2013' },
      { name: 'Fernando Fernandes', period: '2018–2022', startYear: 2018, endYear: 2022, note: 'Reestruturação administrativa' },
    ],
    pastCarnavalescos: [
      { name: 'Milton Siqueira, Paulo César Cardoso & Ilvamar Magalhães', period: '1988', startYear: 1988, endYear: 1988, titles: 1, note: 'Kizomba, Festa da Raça' },
      { name: 'Alexandre Louzada', period: '2006–2008', startYear: 2006, endYear: 2008, titles: 1, note: 'Soy Loco Por Ti, América (2006)' },
      { name: 'Rosa Magalhães', period: '2011–2013', startYear: 2011, endYear: 2013, titles: 1, note: 'A Vila Canta o Brasil, Celeiro do Mundo (2013)' },
      { name: 'Paulo Barros', period: '2018 / 2023–2025', startYear: 2018, endYear: 2025, note: 'Volta às Campeãs' },
    ],
    icons: [
      { role: 'Compositor / Baluarte', name: 'Martinho da Vila', era: '1965–atual', note: 'Idealizador de Kizomba e maior ícone da escola' },
      { role: 'Intérprete', name: 'Gera', era: '1985–1999', note: 'Voz de Kizomba (1988)' },
      { role: 'Intérprete', name: 'Tinga', era: '2004–2013 / 2019–atual', note: 'Voz dos títulos de 2006 e 2013' },
    ],
    landmarks: {
      1988: { enredo: 'Kizomba, Festa da Raça', carnavalesco: 'Milton Siqueira e equipe', rank: 1, note: 'Um dos desfiles mais marcantes da história' },
      2006: { enredo: 'Soy Loco Por Ti, América — A Vila Canta a Latinidade', carnavalesco: 'Alexandre Louzada', rank: 1 },
      2013: { enredo: 'A Vila Canta o Brasil, Celeiro do Mundo', carnavalesco: 'Rosa Magalhães', rank: 1 },
    },
  },

  rj_unidos_tijuca: {
    founders: 'Bento Vasconcelos, Leopoldo dos Santos e sambistas do Morro do Borel',
    bateriaName: 'Pura Cadência',
    motto: 'A Escola do Borel',
    mainTitleYears: [1936, 2010, 2012, 2014],
    accessTitleYears: [1987, 1999],
    runnerUpYears: [1948, 2004, 2005, 2011, 2016],
    relegatedYears: [1986, 1998],
    pastPresidents: [
      { name: 'Bento Vasconcelos', period: '1931–1942', startYear: 1931, endYear: 1942, titles: 1, note: 'Primeiro título em 1936' },
      { name: 'Fernando Horta', period: '1987–atual', startYear: 1987, endYear: 2025, titles: 3, note: 'Modernização e 3 títulos na era Paulo Barros' },
    ],
    pastCarnavalescos: [
      { name: 'Oswaldo Jardim', period: '1999–2000', startYear: 1999, endYear: 2000, note: 'Acesso em 1999' },
      { name: 'Paulo Barros', period: '2004–2006 / 2010–2014', startYear: 2004, endYear: 2014, titles: 3, note: 'Carro do DNA (2004) e títulos 2010, 2012 e 2014' },
      { name: 'Jack Vasconcelos', period: '2021–2023', startYear: 2021, endYear: 2023 },
    ],
    icons: [
      { role: 'Intérprete', name: 'Nêgo', era: '1990–1992', note: 'Voz marcante dos anos 90' },
      { role: 'Intérprete', name: 'Bruno Ribas', era: '2008–2013', note: 'Voz dos títulos de 2010 e 2012' },
      { role: 'Mestre de Bateria', name: 'Mestre Casagrande', era: '2007–atual', note: 'Tricampeão na Pura Cadência' },
    ],
    landmarks: {
      1936: { enredo: 'Sonhos Delirantes', rank: 1, note: '1º título oficial' },
      2004: { enredo: 'O Sonho da Criação e a Criação do Sonho', carnavalesco: 'Paulo Barros', rank: 2, note: 'Alegoria viva do DNA' },
      2010: { enredo: 'É Segredo!', carnavalesco: 'Paulo Barros', rank: 1, note: 'Fim do jejum de 74 anos' },
      2012: { enredo: 'O Dia em que Toda a Realeza Desembarcou na Avenida', carnavalesco: 'Paulo Barros', rank: 1, note: 'Homenagem a Luiz Gonzaga' },
      2014: { enredo: 'Acelera, Tijuca! (Ayrton Senna)', carnavalesco: 'Paulo Barros', rank: 1 },
    },
  },

  rj_grande_rio: {
    founders: 'Fusão de escolas de Duque de Caxias (Jayder Soares, Milton Perácio e diretores)',
    bateriaName: 'Invocada',
    motto: 'A Tricolor de Caxias',
    mainTitleYears: [2022],
    accessTitleYears: [1992],
    runnerUpYears: [2006, 2007, 2010, 2020],
    relegatedYears: [1991],
    pastPresidents: [
      { name: 'Hélio de Oliveira', period: '1988–1997', startYear: 1988, endYear: 1997, note: 'Acesso em 1992' },
      { name: 'Helinho de Oliveira', period: '1998–2014', startYear: 1998, endYear: 2014, note: 'Consolidação na elite e 3 vices' },
      { name: 'Milton Perácio', period: '2015–atual', startYear: 2015, endYear: 2025, titles: 1, note: 'Título inédito em 2022' },
    ],
    pastCarnavalescos: [
      { name: 'Roberto Szaniecki', period: '2006–2008', startYear: 2006, endYear: 2008, note: 'Bivice-campeã 2006–2007' },
      { name: 'Cahê Rodrigues', period: '2009–2012', startYear: 2009, endYear: 2012, note: 'Vice em 2010' },
      { name: 'Fábio Ricardo', period: '2014–2017', startYear: 2014, endYear: 2017, note: 'Ivete Sangalo (2017)' },
      { name: 'Gabriel Haddad & Leonardo Bora', period: '2020–2025', startYear: 2020, endYear: 2025, titles: 1, note: 'Exu (2022) e revolução cultural' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Nêgo', era: '1993–2000', note: 'Anos iniciais na Sapucaí' },
      { role: 'Intérprete', name: 'Emerson Dias', era: '2013–2018', note: 'Voz marcante em Caxias' },
      { role: 'Mestre de Bateria', name: 'Mestre Fafá', era: '2019–atual', note: 'Campeão com a Invocada em 2022' },
    ],
    landmarks: {
      1992: { enredo: 'Águas Claras para um Rei Negro', rank: 1, divisionLabel: 'Grupo 1', tier: 2, note: 'Acesso definitivo' },
      2020: { enredo: 'Tata Londirá: O Canto do Caboclo no Quilombo de Caxias', carnavalesco: 'Haddad e Bora', rank: 2 },
      2022: { enredo: 'Fala, Majeté! Sete Chaves de Exu', carnavalesco: 'Haddad e Bora', rank: 1, note: '1º título da história de Duque de Caxias' },
    },
  },

  rj_imperio_serrano: {
    founders: 'Sebastião Molequinho, Elói Antero Dias, Silas de Oliveira, Dona Ivone Lara e estivadores',
    bateriaName: 'Sinfônica do Samba',
    motto: 'O Reizinho de Madureira',
    mainTitleYears: [1948, 1949, 1950, 1951, 1955, 1956, 1960, 1972, 1982],
    accessTitleYears: [1998, 2000, 2008, 2017, 2022],
    runnerUpYears: [1953, 1954, 1958, 1962, 1965, 1967, 1968, 1973],
    relegatedYears: [1991, 1996, 1999, 2007, 2009, 2019, 2023],
    pastPresidents: [
      { name: 'Sebastião Molequinho', period: '1947–1956', startYear: 1947, endYear: 1956, titles: 6, note: 'Fundador e tetracampeão 1948–1951' },
      { name: 'Irani Ferreira', period: '1968–1976', startYear: 1968, endYear: 1976, titles: 1, note: 'Título de 1972' },
      { name: 'Jamil Marins', period: '1980–1986', startYear: 1980, endYear: 1986, titles: 1, note: 'Bumbum Paticumbum Prugurundum (1982)' },
      { name: 'Vera Lúcia Corrêa', period: '2014–2019', startYear: 2014, endYear: 2019, note: 'Campeã da Série A em 2017' },
    ],
    pastCarnavalescos: [
      { name: 'Fernando Pinto', period: '1971–1977', startYear: 1971, endYear: 1977, titles: 1, note: 'Alô, Alô, Taí Carmem Miranda (1972)' },
      { name: 'Rosa Magalhães & Lícia Lacerda', period: '1982', startYear: 1982, endYear: 1982, titles: 1, note: 'Bumbum Paticumbum Prugurundum' },
      { name: 'Renato Lage', period: '1983–1985', startYear: 1983, endYear: 1985, note: 'Mãe Baiana Mãe (1983)' },
      { name: 'Leandro Vieira', period: '2022', startYear: 2022, endYear: 2022, note: 'Título da Série Ouro em 2022' },
    ],
    icons: [
      { role: 'Compositor', name: 'Silas de Oliveira', era: '1947–1972', note: 'Maior compositor de sambas-enredo (Aquarela Brasileira)' },
      { role: 'Compositora', name: 'Dona Ivone Lara', era: '1947–2018', note: 'Primeira mulher na ala de compositores' },
      { role: 'Intérprete', name: 'Roberto Ribeiro', era: '1971–1981', note: 'Voz imortal da Serrinha' },
      { role: 'Mestre de Bateria', name: 'Mestre Fuleiro', era: '1947–1980', note: 'Regente dos agogôs de 4 bocas' },
    ],
    landmarks: {
      1948: { enredo: 'Homenagem a Antônio Castro Alves', rank: 1, note: 'Campeã logo no 1º ano de desfile' },
      1964: { enredo: 'Aquarela Brasileira', rank: 4, note: 'Um dos maiores sambas-enredo de todos os tempos' },
      1982: { enredo: 'Bumbum Paticumbum Prugurundum', carnavalesco: 'Rosa Magalhães e Lícia Lacerda', rank: 1, note: '9º título no Especial' },
    },
  },

  rj_estacio: {
    founders: 'Ismael Silva (tradição Deixa Falar 1928) / Unidos de São Carlos (1955)',
    bateriaName: 'Medalha de Ouro',
    motto: 'O Berço do Samba',
    mainTitleYears: [1992],
    accessTitleYears: [1967, 1973, 1981, 1983, 2006, 2015, 2019],
    relegatedYears: [1997, 2007, 2016, 2020],
    pastPresidents: [
      { name: 'Acir de Queiroz', period: '1988–1996', startYear: 1988, endYear: 1996, titles: 1, note: 'Título histórico de 1992' },
      { name: 'Leziário Nascimento', period: '2009–2020', startYear: 2009, endYear: 2020, note: 'Acessos de 2015 e 2019' },
    ],
    pastCarnavalescos: [
      { name: 'Mário Monteiro & Chico Spinoza', period: '1991–1993', startYear: 1991, endYear: 1993, titles: 1, note: 'Paulicéia Desvairada (1992)' },
      { name: 'Rosa Magalhães', period: '1987–1989', startYear: 1987, endYear: 1989, note: 'O Ti-Ti-Ti do Sapoti (1987)' },
      { name: 'Tarcísio Zanon', period: '2016–2019', startYear: 2016, endYear: 2019, note: 'Campeã da Série A em 2019' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Dominguinhos do Estácio', era: '1970–1995', note: 'Eterna voz do Berço do Samba' },
      { role: 'Mestre de Bateria', name: 'Mestre Ciça', era: '1988–1998', note: 'Campeão em 1992' },
    ],
    landmarks: {
      1992: { enredo: 'Paulicéia Desvairada — 70 Anos de Modernismo', carnavalesco: 'Mário Monteiro e Chico Spinoza', rank: 1, note: 'Título no Grupo Especial' },
    },
  },

  rj_tuiuti: {
    founders: 'Serrinha, Barão, Murilo e sambistas do Morro do Tuiuti',
    bateriaName: 'SuperSom',
    motto: 'A Escola de São Cristóvão',
    mainTitleYears: [],
    accessTitleYears: [2016],
    runnerUpYears: [2018],
    pastPresidents: [
      { name: 'Renato Thor', period: '2011–atual', startYear: 2011, endYear: 2025, note: 'Acesso em 2016 e vice histórico em 2018' },
    ],
    pastCarnavalescos: [
      { name: 'Jack Vasconcelos', period: '2015–2019 / 2024–atual', startYear: 2015, endYear: 2025, note: 'Meu Deus, Meu Deus, Está Extinta a Escravidão? (2018)' },
      { name: 'Rosa Magalhães', period: '2023', startYear: 2023, endYear: 2023, note: 'Mogangueiro da Cara Preta' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Ciganerey', era: '2012–2015', note: 'Voz da reconstrução' },
      { role: 'Intérprete', name: 'Nino do Milênio', era: '2018–2019', note: 'Voz do vice-campeonato de 2018' },
    ],
    landmarks: {
      2016: { enredo: 'A Farra do Boi', carnavalesco: 'Jack Vasconcelos', rank: 1, divisionLabel: 'Série A', tier: 2 },
      2018: { enredo: 'Meu Deus, Meu Deus, Está Extinta a Escravidão?', carnavalesco: 'Jack Vasconcelos', rank: 2, note: 'Melhor colocação da história da escola' },
    },
  },

  rj_uniao_ilha: {
    founders: 'Maurício Gazelle, Orphylo e amigos do Cacuia (Ilha do Governador)',
    bateriaName: 'Baterilha',
    motto: 'A Alegria da Passarela',
    mainTitleYears: [],
    accessTitleYears: [1974, 2009],
    runnerUpYears: [1980],
    relegatedYears: [2001, 2020],
    pastPresidents: [
      { name: 'Maurício Gazelle', period: '1953–1968', startYear: 1953, endYear: 1968, note: 'Fundador' },
      { name: 'Ney Filardi', period: '2007–atual', startYear: 2007, endYear: 2025, note: 'Retorno ao Especial em 2009' },
    ],
    pastCarnavalescos: [
      { name: 'Maria Augusta', period: '1977–1981', startYear: 1977, endYear: 1981, note: 'Domingo (1977) e O Amanhã (1978)' },
      { name: 'Max Lopes', period: '1982–1983', startYear: 1982, endYear: 1983, note: 'É Hoje (1982)' },
      { name: 'Alex de Souza', period: '2011–2015', startYear: 2011, endYear: 2015, note: '4º lugar em 2014 (Brinquedos)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Aroldo Melodia', era: '1970–1996', note: 'Voz de É Hoje e O Amanhã' },
      { role: 'Intérprete', name: 'Ito Melodia', era: '2002–2022', note: 'Filho de Aroldo, hexacampeão do Estandarte' },
    ],
    landmarks: {
      1978: { enredo: 'O Amanhã', carnavalesco: 'Maria Augusta', rank: 4, note: 'Clássico imortal do Carnaval' },
      1982: { enredo: 'É Hoje', carnavalesco: 'Max Lopes', rank: 5, note: 'Hino da alegria na avenida' },
      2014: { enredo: 'É Brinquedo, É Brincadeira', carnavalesco: 'Alex de Souza', rank: 4 },
    },
  },

  // ========================= SÃO PAULO =========================
  sp_vai_vai: {
    founders: 'Livinho, Benedito Sardinha e turma da Bela Vista (Bixiga)',
    bateriaName: 'Pegada de Macaco',
    motto: 'A Escola do Povo',
    mainTitleYears: [
      1978, 1981, 1982, 1986, 1987, 1988, 1993, 1996, 1998, 1999, 2000, 2001, 2008, 2011, 2015,
    ],
    accessTitleYears: [2020, 2023],
    runnerUpYears: [1979, 1983, 1985, 1992, 1997, 2006, 2009],
    relegatedYears: [2019, 2022],
    pastPresidents: [
      { name: 'Sebastião Eduardo do Amaral (Pé Rachado)', period: '1950–1972', startYear: 1950, endYear: 1972, note: 'Transição de cordão para escola de samba' },
      { name: 'Chiclé (Fernando Penteado)', period: '1973–1986', startYear: 1973, endYear: 1986, titles: 4, note: 'Primeiros títulos no Especial' },
      { name: 'Sólon Tadeu Pereira', period: '1987–2005', startYear: 1987, endYear: 2005, titles: 8, note: 'Era do tetracampeonato 1998–2001' },
      { name: 'Darly Silva (Neguitão)', period: '2009–2019', startYear: 2009, endYear: 2019, titles: 2, note: 'Títulos de 2011 e 2015' },
    ],
    pastCarnavalescos: [
      { name: 'Ulysses Cruz / Comissão', period: '1986–1988', startYear: 1986, endYear: 1988, titles: 3, note: 'Tricampeonato 1986–1988' },
      { name: 'Chico Spinoza', period: '1993–2001 / 2008', startYear: 1993, endYear: 2008, titles: 6, note: 'Tetracampeonato 98–01 e título de 2008' },
      { name: 'Alexandre Louzada', period: '2011 / 2015–2018', startYear: 2011, endYear: 2018, titles: 2, note: 'Maestro João Carlos Martins (2011) e Elis Regina (2015)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Thobias da Vai-Vai', era: '1984–2001', note: 'Voz dos maiores títulos da Bela Vista' },
      { role: 'Mestre de Bateria', name: 'Mestre Tadeu', era: '1973–atual', note: 'Mais de 50 anos à frente da Pegada de Macaco' },
      { role: 'Compositor', name: 'Geraldo Filme', era: '1955–1995', note: 'Maior poeta do samba paulistano' },
    ],
    landmarks: {
      1978: { enredo: 'Na Arca de Noel Quem Não Entra Não Sai', rank: 1, note: '1º título no Grupo Especial de SP' },
      2001: { enredo: 'O Caminho da Luz — A Paz Universal', carnavalesco: 'Flávio Tavares e Ilvamar Magalhães', rank: 1, note: 'Tetracampeonato consecutivo' },
      2011: { enredo: 'A Música Venceu (João Carlos Martins)', carnavalesco: 'Alexandre Louzada', rank: 1 },
      2015: { enredo: 'Simplesmente Elis', carnavalesco: 'Alexandre Louzada e André Marins', rank: 1, note: '15º título' },
    },
  },

  sp_mocidade_alegre: {
    founders: 'Juarez da Cruz e comunidade do Bairro do Limão',
    bateriaName: 'Ritmo Puro',
    motto: 'A Morada do Samba',
    mainTitleYears: [1971, 1972, 1973, 1980, 2004, 2007, 2009, 2012, 2013, 2014, 2023, 2024, 2026],
    accessTitleYears: [1969],
    runnerUpYears: [1974, 1976, 2008, 2010, 2015, 2018, 2022],
    pastPresidents: [
      { name: 'Juarez da Cruz', period: '1967–1995', startYear: 1967, endYear: 1995, titles: 4, note: 'Fundador e tricampeão 1971–1973' },
      { name: 'Elaine Cristina (e transição)', period: '1996–2003', startYear: 1996, endYear: 2003, note: 'Preparação para a era moderna' },
      { name: 'Solange Cruz Bichara', period: '2003–atual', startYear: 2003, endYear: 2025, titles: 8, note: 'Presidente mais vitoriosa da história de SP' },
    ],
    pastCarnavalescos: [
      { name: 'Zeca Swinguinho & Sidnei França', period: '2004–2009', startYear: 2004, endYear: 2009, titles: 3, note: 'Retomada dos títulos no Anhembi' },
      { name: 'Sidnei França & Márcio Gonçalves', period: '2010–2016', startYear: 2010, endYear: 2016, titles: 3, note: 'Tricampeonato 2012–2014' },
      { name: 'Jorge Silveira', period: '2023–2024', startYear: 2023, endYear: 2024, titles: 2, note: 'Bicampeonato Yasuke (2023) e Mário de Andrade (2024)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Igor Sorriso', era: '2014–2025', note: 'Voz dos títulos de 2014, 2023 e 2024' },
      { role: 'Mestre de Bateria', name: 'Mestre Sombra', era: '1999–atual', note: 'Multicampeão com a Ritmo Puro' },
    ],
    landmarks: {
      1971: { enredo: 'São Paulo em Festa', rank: 1, note: '1º título no Especial' },
      2004: { enredo: 'Do Olhar ao Enxergar', rank: 1, note: 'Fim do jejum de 24 anos' },
      2014: { enredo: 'Andar com Fé Eu Vou... Que a Fé Não Costuma Falhar', carnavalesco: 'Sidnei França e Márcio Gonçalves', rank: 1, note: 'Tricampeonato 2012–2014' },
      2023: { enredo: 'Yasuke', carnavalesco: 'Jorge Silveira', rank: 1 },
      2024: { enredo: 'Brasiléia Desvairada (Mário de Andrade)', carnavalesco: 'Jorge Silveira', rank: 1, note: '12º título' },
    },
  },

  sp_nene: {
    founders: 'Alberto Alves da Silva (Seu Nenê) e sambistas da Zona Leste',
    bateriaName: 'Bateria de Bamba',
    motto: 'A Águia Guerreira da Zona Leste',
    mainTitleYears: [1956, 1958, 1959, 1960, 1963, 1965, 1968, 1969, 1970, 1985, 2001],
    accessTitleYears: [1996, 2012],
    relegatedYears: [2010, 2017],
    pastPresidents: [
      { name: 'Seu Nenê (Alberto Alves da Silva)', period: '1949–1996', startYear: 1949, endYear: 1996, titles: 10, note: 'Fundador e maior baluarte da Zona Leste' },
      { name: 'Beto (Alberto Alves Filho)', period: '1997–2008', startYear: 1997, endYear: 2008, titles: 1, note: 'Título de 2001 (dividido com Vai-Vai)' },
      { name: 'Rinaldo José Andrade (Mantega)', period: '2011–atual', startYear: 2011, endYear: 2025, note: 'Título do Acesso em 2012' },
    ],
    pastCarnavalescos: [
      { name: 'Tito Arantes', period: '1984–1987 / 1997–2002', startYear: 1984, endYear: 2002, titles: 2, note: 'Títulos de 1985 e 2001' },
      { name: 'Roberto Szaniecki', period: '2015–2016', startYear: 2015, endYear: 2016 },
    ],
    icons: [
      { role: 'Intérprete', name: 'Armando da Mangueira', era: '1980–1995', note: 'Voz do título de 1985' },
      { role: 'Baluarte', name: 'Seu Nenê', era: '1949–2010', note: 'Eterno presidente de honra' },
    ],
    landmarks: {
      1985: { enredo: 'O Dia em que o Cacique Rodou a Baiana', carnavalesco: 'Tito Arantes', rank: 1, note: 'Um dos grandes desfiles da história de SP' },
      2001: { enredo: 'Vôo de Águia', carnavalesco: 'Tito Arantes', rank: 1 },
    },
  },

  sp_camisa_verde: {
    founders: 'Inocêncio Tobias (Mulata) — origem no Cordão Barra Funda (1914)',
    bateriaName: 'Furiosa da Barra Funda',
    motto: 'O Trevo da Barra Funda',
    mainTitleYears: [1974, 1975, 1976, 1977, 1979, 1989, 1990, 1991, 1993],
    accessTitleYears: [1973, 2002, 2011, 2023],
    relegatedYears: [2007, 2012],
    pastPresidents: [
      { name: 'Inocêncio Tobias (Mulata)', period: '1953–1977', startYear: 1953, endYear: 1977, titles: 4, note: 'Tetracampeonato 1974–1977' },
      { name: 'Carlos Alberto Tobias (Magrão)', period: '1978–1998', startYear: 1978, endYear: 1998, titles: 5, note: 'Tricampeonato 1989–1991 e 1993' },
    ],
    pastCarnavalescos: [
      { name: 'Augusto Henrique', period: '1974–1979', startYear: 1974, endYear: 1979, titles: 5, note: 'Era de ouro na Barra Funda' },
      { name: 'Tito Arantes', period: '1989–1994', startYear: 1989, endYear: 1994, titles: 4, note: 'Tricampeão 1989–1991' },
    ],
    icons: [
      { role: 'Compositor', name: 'Talismã', era: '1960–1990', note: 'Clássicos do Trevo' },
      { role: 'Compositor / Baluarte', name: 'Ideval Anselmo', era: '1970–atual', note: 'Narrou os maiores enredos da escola' },
    ],
    landmarks: {
      1977: { enredo: 'Narainã — A Alvorada dos Pássaros', rank: 1, note: 'Tetracampeonato consecutivo' },
      1991: { enredo: 'Combustível da Ilusão', carnavalesco: 'Tito Arantes', rank: 1, note: 'Tricampeonato' },
    },
  },

  sp_rosas_ouro: {
    founders: 'José Eduardo Basílio (Eduardo Basílio) e sambistas da Brasilândia/Freguesia do Ó',
    bateriaName: 'Bateria com Identidade',
    motto: 'A Roseira',
    mainTitleYears: [1983, 1984, 1990, 1991, 1992, 1994, 2010, 2025],
    accessTitleYears: [1974],
    runnerUpYears: [1995, 2001, 2002, 2012, 2013, 2014],
    pastPresidents: [
      { name: 'Eduardo Basílio', period: '1971–2003', startYear: 1971, endYear: 2003, titles: 6, note: 'Fundador e grande dirigente' },
      { name: 'Angelina Basílio', period: '2003–atual', startYear: 2003, endYear: 2025, titles: 2, note: 'Títulos de 2010 e 2025' },
    ],
    pastCarnavalescos: [
      { name: 'Pedro Pinotti & Tito Arantes', period: '1983–1984', startYear: 1983, endYear: 1984, titles: 2, note: 'Bicampeonato' },
      { name: 'Raul Diniz & Tito Arantes', period: '1990–1994', startYear: 1990, endYear: 1994, titles: 4, note: 'Tri 90–92 e 1994' },
      { name: 'Jorge Freitas', period: '2009–2015', startYear: 2009, endYear: 2015, titles: 1, note: 'Cacau (2010) e três vices seguidos' },
      { name: 'Fábio Ricardo', period: '2025', startYear: 2025, endYear: 2025, titles: 1, note: 'Título de 2025 (Jogos)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Royce do Cavaco', era: '1984–1994', note: 'Voz dos anos dourados da Roseira' },
      { role: 'Mestre de Bateria', name: 'Mestre Tornado', era: '1996–2011', note: 'Identidade rítmica' },
    ],
    landmarks: {
      1983: { enredo: 'Nostalgia', rank: 1, note: '1º título no Especial' },
      2010: { enredo: 'Cacau: Um Monstro de Sabor', carnavalesco: 'Jorge Freitas', rank: 1 },
      2025: { enredo: 'Os Jogos da Humanidade', carnavalesco: 'Fábio Ricardo', rank: 1, note: '8º título encerrando jejum de 15 anos' },
    },
  },

  sp_gavioes: {
    founders: 'Torcedores corintianos (Flávio La Selva, Joca e fundadores)',
    bateriaName: 'Ritimão',
    motto: 'A Torcida que Samba',
    mainTitleYears: [1995, 1999, 2002, 2003],
    accessTitleYears: [1991, 2005, 2007],
    runnerUpYears: [1994, 1998, 2000],
    relegatedYears: [2004, 2006],
    pastPresidents: [
      { name: 'Flávio La Selva', period: '1969–1975', startYear: 1969, endYear: 1975, note: 'Fundador' },
      { name: 'Dentinho / Douglas Deungaro (Metaleiro)', period: '1993–2003', startYear: 1993, endYear: 2003, titles: 4, note: 'Os quatro títulos no Anhembi' },
      { name: 'Rodrigo Fonseca (Digão)', period: '2018–2021', startYear: 2018, endYear: 2021 },
    ],
    pastCarnavalescos: [
      { name: 'Raul Diniz', period: '1994–1995', startYear: 1994, endYear: 1995, titles: 1, note: 'Coisa Boa É Para Sempre (1995)' },
      { name: 'Jorge Freitas', period: '1999–2004', startYear: 1999, endYear: 2004, titles: 3, note: '1999 e bicampeonato 2002–2003' },
      { name: 'Paulo Barros', period: '2019–2021', startYear: 2019, endYear: 2021, note: 'A Saliva do Santo (2019)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Ernesto Teixeira', era: '1984–atual', note: 'Mais de 40 anos como voz oficial' },
      { role: 'Mestre de Bateria', name: 'Mestre Pantchinho', era: '2009–2017', note: 'Comando do Ritimão' },
    ],
    landmarks: {
      1995: { enredo: 'Coisa Boa É Para Sempre', carnavalesco: 'Raul Diniz', rank: 1, note: '1º título e samba inesquecível' },
      2002: { enredo: 'Xeque-Mate', carnavalesco: 'Jorge Freitas', rank: 1 },
      2003: { enredo: 'As Cinco Deusas Encantadas na Corte do Rei Gavião', carnavalesco: 'Jorge Freitas', rank: 1 },
    },
  },

  sp_imperio_cv: {
    founders: 'Comunidade da Casa Verde (Francisco de Assis e fundadores)',
    bateriaName: 'Barcelona do Samba',
    motto: 'O Tigre Guerreiro',
    mainTitleYears: [2005, 2006, 2016],
    accessTitleYears: [2002],
    runnerUpYears: [2004],
    pastPresidents: [
      { name: 'Francisco de Assis (Chicão)', period: '1994–2004', startYear: 1994, endYear: 2004, note: 'Ascensão meteórica ao Especial' },
      { name: 'Alexandre Furtado', period: '2005–atual', startYear: 2005, endYear: 2025, titles: 3, note: 'Bi 2005–2006 e título de 2016' },
    ],
    pastCarnavalescos: [
      { name: 'Roberto Szaniecki', period: '2005–2006', startYear: 2005, endYear: 2006, titles: 2, note: 'Bicampeonato' },
      { name: 'Jorge Freitas', period: '2016–2018', startYear: 2016, endYear: 2018, titles: 1, note: 'Império dos Mistérios (2016)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Carlos Júnior', era: '2004–2022', note: 'Voz dos 3 títulos do Tigre' },
      { role: 'Mestre de Bateria', name: 'Mestre Zoinho', era: '2005–atual', note: 'Regente da Barcelona do Samba' },
    ],
    landmarks: {
      2005: { enredo: 'Brasil: Se Deus É Por Nós, Quem Será Contra Nós?', carnavalesco: 'Roberto Szaniecki', rank: 1 },
      2016: { enredo: 'O Império dos Mistérios', carnavalesco: 'Jorge Freitas', rank: 1 },
    },
  },

  sp_tatuape: {
    founders: 'Osvaldo Vilaça (Mala) e sambistas do Tatuapé',
    bateriaName: 'Qualidade Especial',
    motto: 'A Azul e Branco da Zona Leste',
    mainTitleYears: [2017, 2018],
    accessTitleYears: [2003, 2012],
    runnerUpYears: [2016],
    pastPresidents: [
      { name: 'Osvaldo Vilaça', period: '1952–1980', startYear: 1952, endYear: 1980, note: 'Fundador' },
      { name: 'Eduardo dos Santos', period: '2008–atual', startYear: 2008, endYear: 2025, titles: 2, note: 'Bicampeonato 2017–2018' },
    ],
    pastCarnavalescos: [
      { name: 'Mauro Xuxa', period: '2013–2016', startYear: 2013, endYear: 2016, note: 'Vice-campeã em 2016' },
      { name: 'Wagner Santos', period: '2017–atual', startYear: 2017, endYear: 2025, titles: 2, note: 'Bicampeonato África (2017) e Maranhão (2018)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Celsinho Mody', era: '2015–atual', note: 'Voz do bicampeonato' },
      { role: 'Mestre de Bateria', name: 'Mestre Higor', era: '2013–atual', note: 'Bicampeão' },
    ],
    landmarks: {
      2017: { enredo: 'Mãe-África Conta a Sua História: Do Berço Sagrado da Humanidade à Terra Abençoada', carnavalesco: 'Wagner Santos', rank: 1 },
      2018: { enredo: 'Maranhão: Os Tambores Vão Ecoar na Terra da Encantaria', carnavalesco: 'Wagner Santos', rank: 1 },
    },
  },

  sp_mancha_verde: {
    founders: 'Torcedores palmeirenses (Cléber e diretoria fundadora)',
    bateriaName: 'Puro Balanço',
    motto: 'A Guerreira Alviverde',
    mainTitleYears: [2019, 2022],
    accessTitleYears: [2004, 2014, 2017],
    runnerUpYears: [2020, 2023],
    relegatedYears: [2013, 2015, 2025],
    pastPresidents: [
      { name: 'Paulo Serdan', period: '1999–atual', startYear: 1999, endYear: 2025, titles: 2, note: 'Conduziu a escola aos dois títulos do Especial' },
    ],
    pastCarnavalescos: [
      { name: 'Jorge Freitas', period: '2018–2022', startYear: 2018, endYear: 2022, titles: 2, note: 'Oxalá / Aqualtune (2019) e Planeta Água (2022)' },
      { name: 'André Machado', period: '2023–2024', startYear: 2023, endYear: 2024, note: 'Vice em 2023' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Fredy Vianna', era: '2011–atual', note: 'Voz dos títulos de 2019 e 2022' },
      { role: 'Mestre de Bateria', name: 'Mestre Guma Sena', era: '2016–atual', note: 'Bicampeão da Puro Balanço' },
    ],
    landmarks: {
      2019: { enredo: 'Oxalá, Salve a Princesa! A Saga de uma Guerreira Negra', carnavalesco: 'Jorge Freitas', rank: 1, note: '1º título no Especial' },
      2022: { enredo: 'Planeta Água', carnavalesco: 'Jorge Freitas', rank: 1, note: '2º título' },
    },
  },

  sp_aguia_ouro: {
    founders: 'Comunidade da Vila Pompeia (Sidnei Carriuolo e amigos)',
    bateriaName: 'Batucada da Pompeia',
    motto: 'A Águia da Pompeia',
    mainTitleYears: [2020],
    accessTitleYears: [1982, 1998, 2001, 2018],
    relegatedYears: [2017],
    pastPresidents: [
      { name: 'Sidnei Carriuolo', period: '1976–atual', startYear: 1976, endYear: 2025, titles: 1, note: 'Fundador e presidente do título inédito de 2020' },
    ],
    pastCarnavalescos: [
      { name: 'Cebola (Cláudio Cavalcante)', period: '2011–2016', startYear: 2011, endYear: 2016 },
      { name: 'Sidnei França', period: '2019–2022', startYear: 2019, endYear: 2022, titles: 1, note: 'O Poder do Saber (2020)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Douglinhas Aguiar', era: '2001–atual', note: 'Voz do título de 2020' },
    ],
    landmarks: {
      2020: { enredo: 'O Poder do Saber — Se Saber É Poder... Quem Sabe Faz a Hora', carnavalesco: 'Sidnei França', rank: 1, note: '1º título no Especial' },
    },
  },

  sp_dragoes_real: {
    founders: 'Comunidade tricolor e sambistas da Vila Anastácio',
    bateriaName: 'Ritmo que Incendeia',
    motto: 'A Gente Feliz',
    mainTitleYears: [],
    accessTitleYears: [2011],
    runnerUpYears: [2017, 2019, 2024],
    pastPresidents: [
      { name: 'Renato Remondini (Tomate)', period: '2012–atual', startYear: 2012, endYear: 2025, note: 'Consolidou a escola entre as potências do Anhembi' },
    ],
    pastCarnavalescos: [
      { name: 'Rosa Magalhães', period: '2014–2015', startYear: 2014, endYear: 2015 },
      { name: 'Dione Leite / Márcio Gonçalves', period: '2017–2019', startYear: 2017, endYear: 2019, note: 'Vices em 2017 (Asa Branca) e 2019' },
      { name: 'Jorge Freitas', period: '2023–atual', startYear: 2023, endYear: 2025, note: 'Vice-campeã em 2024 (África)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Renê Sobral', era: '2016–atual', note: 'Voz dos três vices no Anhembi' },
    ],
    landmarks: {
      2017: { enredo: 'Dragões Canta Asa Branca', rank: 2, note: 'Decidido no desempate' },
      2024: { enredo: 'África — Uma Constelação de Reis e Rainhas', carnavalesco: 'Jorge Freitas', rank: 2 },
    },
  },

  sp_x9_paulistana: {
    founders: 'Serrinha, Seu Pedro e sambistas da Parada Inglesa / Vila Guilherme',
    bateriaName: 'Pulsação Nota 1000',
    motto: 'A Pioneira da Zona Norte',
    mainTitleYears: [1997, 2000],
    accessTitleYears: [1994, 2017],
    relegatedYears: [2016, 2020],
    pastPresidents: [
      { name: 'José Manoel (Mestre Adamastor / Gaspar)', period: '1990–2005', startYear: 1990, endYear: 2005, titles: 2, note: 'Os dois títulos no Especial' },
    ],
    pastCarnavalescos: [
      { name: 'Augusto de Oliveira', period: '1997–2001', startYear: 1997, endYear: 2001, titles: 2, note: 'Amazônia (1997) e Quem É Você (2000)' },
    ],
    icons: [
      { role: 'Intérprete', name: 'Royce do Cavaco', era: '1995–2006', note: 'Voz dos títulos de 1997 e 2000' },
    ],
    landmarks: {
      1997: { enredo: 'Amazônia, a Dama do Universo', carnavalesco: 'Augusto de Oliveira', rank: 1 },
      2000: { enredo: 'Quem É Você, Café?', carnavalesco: 'Augusto de Oliveira', rank: 1 },
    },
  },
};

// ========================= GERADOR DETERMINÍSTICO LEVE =========================

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const ARCHIVE_FIRST_NAMES = [
  'Antônio', 'Benedito', 'Carlos', 'Domingos', 'Edson', 'Fernando', 'Geraldo', 'Hélio',
  'Iracema', 'João', 'José', 'Lúcia', 'Manoel', 'Maria', 'Nelson', 'Oswaldo',
  'Paulo', 'Raimundo', 'Regina', 'Roberto', 'Sebastião', 'Sérgio', 'Tereza', 'Valdir',
  'Vera', 'Vicente', 'Waldir', 'Zélia', 'Ademir', 'Almir', 'Cláudio', 'Djalma',
];

const ARCHIVE_LAST_NAMES = [
  'Almeida', 'Alves', 'Barbosa', 'Batista', 'Cardoso', 'Carvalho', 'Castro', 'Costa',
  'Cruz', 'Dias', 'Ferreira', 'Freitas', 'Gomes', 'Lopes', 'Machado', 'Martins',
  'Mendes', 'Monteiro', 'Moraes', 'Moreira', 'Nascimento', 'Nogueira', 'Oliveira',
  'Pereira', 'Pinto', 'Ribeiro', 'Rocha', 'Rodrigues', 'Santana', 'Santos', 'Silva', 'Souza',
];

const ARCHIVE_ENREDO_PREFIXES = [
  'Ecos de', 'No Coração de', 'Exaltação a', 'Lendas e Mistérios de', 'O Canto de',
  'Cores e Ritmos de', 'A Saga de', 'Festa e Memória de', 'Raízes de', 'Caminhos de',
  'Homenagem a', 'Brilha na Avenida:', 'Do Morro ao Asfalto:', 'Sinfonia de', 'Sonhos de',
  'Herança de', 'Histórias de', 'Alma e Tambor de',
];

const ARCHIVE_ENREDO_TOPICS = [
  'Um Brasil Mestiço', 'Nossa Terra e Nossa Gente', 'Os Poetas do Samba', 'Águas Sagradas',
  'Os Orixás e a Natureza', 'As Festas Populares', 'O Ciclo do Café e do Ouro',
  'A Magia do Sertão', 'O Folclore Brasileiro', 'Amazônia Eterna', 'A Força da Mulher',
  'Carnavais de Outrora', 'Os Tambores da Liberdade', 'Arte, Poesia e Boemia',
  'Cidades Históricas', 'Feiras, Mercados e Sabores', 'O Circo e a Ilusão',
  'A Travessia do Atlântico', 'A Cultura Nordestina', 'Os Heróis Anônimos',
  'Música que Encanta', 'O Esplendor das Matas', 'Noites de Luar na Quadra',
  'A Chama da Tradição', 'Os Guerreiros da Fé', 'Pássaros, Flores e Encantos',
];

const BATERIA_NAMES = [
  'Cadência de Ouro', 'Coração da Comunidade', 'Batida Firme', 'Swing do Bairro',
  'Trovão do Samba', 'Ritmo Guerreiro', 'Puro Suor', 'Força dos Tambores',
  'Harmonia de Aço', 'Raiz e Cadência', 'Pulso Forte', 'Estrela da Batucada',
];

function pickArchiveName(seed: string): string {
  const h1 = hashStr(`${seed}:f`);
  const h2 = hashStr(`${seed}:l`);
  return `${ARCHIVE_FIRST_NAMES[h1 % ARCHIVE_FIRST_NAMES.length]} ${ARCHIVE_LAST_NAMES[h2 % ARCHIVE_LAST_NAMES.length]}`;
}

function getTierDivisionLabel(city: CityId, tier: number, year: number): string {
  if (city === 'RJ') {
    if (tier === 1) return year >= 1990 ? 'Grupo Especial' : year >= 1952 ? '1º Grupo' : 'Desfile Oficial';
    if (tier === 2) return year >= 2021 ? 'Série Ouro' : year >= 2013 ? 'Série A' : year >= 1990 ? 'Grupo A' : '2º Grupo';
    if (tier === 3) return year >= 2022 ? 'Série Prata' : 'Grupo B';
    if (tier === 4) return year >= 2022 ? 'Série Bronze' : 'Grupo C';
    return 'Grupo de Avaliação';
  }
  if (tier === 1) return year >= 1990 ? 'Grupo Especial' : year >= 1968 ? '1º Grupo' : 'Desfile Paulistano';
  if (tier === 2) return 'Grupo de Acesso 1';
  if (tier === 3) return 'Grupo de Acesso 2';
  if (tier === 4) return 'Especial de Bairros';
  if (tier === 5) return 'Acesso de Bairros 1';
  if (tier === 6) return 'Acesso de Bairros 2';
  return 'Acesso de Bairros 3';
}

function pickDistinctYears(
  count: number,
  startYear: number,
  endYear: number,
  seed: string,
  exclude: Set<number>
): number[] {
  if (count <= 0 || startYear > endYear) return [];
  const pool: number[] = [];
  for (let y = startYear; y <= endYear; y++) {
    if (y === 2021 || exclude.has(y)) continue;
    pool.push(y);
  }
  const picked: number[] = [];
  let cursor = hashStr(seed);
  while (picked.length < count && pool.length > 0) {
    cursor = hashStr(`${seed}:${cursor}:${picked.length}`);
    const idx = cursor % pool.length;
    picked.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return picked.sort((a, b) => a - b);
}

/**
 * Constrói sob demanda o almanaque completo de uma agremiação (desde a fundação até o ano atual),
 * combinando dados históricos reais curados, arquivo determinístico leve e as temporadas simuladas no save.
 * Não altera nem pesa o GameState salvo.
 */
export function buildSchoolAlmanac(school: School, state: GameState): SchoolAlmanac {
  const curated = CURATED_ALMANACS[school.id];
  const currentDiv = state.divisions[school.divisionId];
  const baseTier = currentDiv?.tier ?? 1;
  const maxTier = school.city === 'RJ' ? 5 : 8;
  const firstSimYear = state.history.length > 0
    ? Math.min(...state.history.map((h) => h.year))
    : state.year;
  const lastArchiveYear = Math.min(state.year - 1, firstSimYear - 1);

  // Mapear temporadas simuladas do save (exatas)
  const simByYear = new Map<number, AlmanacParadeRow>();
  const enredoHistByYear = new Map(
    (school.enredoHistory ?? []).map((e) => [e.year, e])
  );

  for (const h of state.history) {
    const row = h.standings.find((s) => s.schoolId === school.id);
    if (!row) continue;
    const divTier = state.divisions[h.divisionId]?.tier ?? baseTier;
    const enrEntry = enredoHistByYear.get(h.year);
    let status: AlmanacParadeRow['status'] = 'maintained';
    if (row.rank === 1) status = 'champion';
    else if (row.status === 'promoted') status = 'promoted';
    else if (row.status === 'relegated') status = 'relegated';
    else if (row.rank === 2) status = 'runner_up';
    else if (row.rank <= 5 && divTier === 1) status = 'top5';

    const resolvedComposers =
      formatWikiComposers(row.paradeDetails?.sambaComposers) ??
      resolveFallbackComposers(school, h.year, divTier);

    simByYear.set(h.year, {
      year: h.year,
      divisionLabel: h.divisionName,
      shortDivisionLabel: formatWikiDivisionLabel(h.divisionName),
      tier: divTier,
      rank: row.rank,
      totalSchools: h.standings.length,
      scoreTenths: row.finalTotalTenths,
      penaltyTenths: row.totalPenaltyTenths,
      enredo:
        enrEntry?.title ??
        row.enredoTitle ??
        (h.championId === school.id ? h.championEnredo : 'Desfile Oficial'),
      sambaComposers: resolvedComposers,
      carnavalesco: row.carnavalescoName ?? enrEntry?.carnavalescoName,
      status,
      source: 'simulated',
    });
  }

  // Se a apuração da temporada atual já foi concluída para a escola (e ainda não está em history)
  if (!simByYear.has(state.year) && state.apuracaoCompleted[school.divisionId]) {
    const curList = state.currentResults[school.divisionId] ?? [];
    const cur = curList.find((r) => r.schoolId === school.id);
    if (cur) {
      const enrCur = enredoHistByYear.get(state.year);
      const carnPro = Object.values(state.professionals).find(
        (p) => p.schoolId === school.id && p.role === 'carnavalesco'
      );
      let status: AlmanacParadeRow['status'] = 'maintained';
      if (cur.rank === 1) status = 'champion';
      else if (cur.status === 'promoted') status = 'promoted';
      else if (cur.status === 'relegated') status = 'relegated';
      else if (cur.rank === 2) status = 'runner_up';
      else if (cur.rank <= 5 && baseTier === 1) status = 'top5';

      const curComposers =
        formatWikiComposers(cur.sambaComposers ?? school.preparation.samba?.composers) ??
        resolveFallbackComposers(school, state.year, baseTier);

      simByYear.set(state.year, {
        year: state.year,
        divisionLabel: currentDiv.shortName,
        shortDivisionLabel: formatWikiDivisionLabel(currentDiv.shortName),
        tier: baseTier,
        rank: cur.rank,
        totalSchools: curList.length,
        scoreTenths: cur.finalTotalTenths,
        penaltyTenths: cur.totalPenaltyTenths,
        enredo: enrCur?.title ?? school.preparation.enredo?.title ?? cur.enredoTitle ?? 'Desfile Oficial',
        sambaComposers: curComposers,
        carnavalesco: enrCur?.carnavalescoName ?? carnPro?.name,
        status,
        source: 'simulated',
      });
    }
  }

  // Contar títulos já conquistados nas temporadas simuladas para não duplicar no arquivo
  const simMainTitles = Array.from(simByYear.values()).filter(
    (r) => r.rank === 1 && r.tier === 1
  ).length;
  const simAccessTitles = Array.from(simByYear.values()).filter(
    (r) => r.rank === 1 && r.tier > 1
  ).length;

  const targetHistoricalMain = Math.max(0, school.historicalTitles - simMainTitles);
  const targetHistoricalAccess = Math.max(0, school.accessTitles - simAccessTitles);

  const officialStartYear = school.city === 'RJ' ? 1932 : 1968;
  const startYear = Math.max(1914, school.foundedYear);

  const mainTitleSet = new Set<number>(
    (curated?.mainTitleYears ?? []).filter((y) => y <= lastArchiveYear)
  );
  const accessTitleSet = new Set<number>(
    (curated?.accessTitleYears ?? []).filter((y) => y <= lastArchiveYear && !mainTitleSet.has(y))
  );
  const runnerUpSet = new Set<number>(
    (curated?.runnerUpYears ?? []).filter(
      (y) => y <= lastArchiveYear && !mainTitleSet.has(y) && !accessTitleSet.has(y)
    )
  );
  const relegatedSet = new Set<number>(
    (curated?.relegatedYears ?? []).filter(
      (y) => y <= lastArchiveYear && !mainTitleSet.has(y) && !accessTitleSet.has(y)
    )
  );

  // Completar se a escola não tem perfil curado (para bater com historicalTitles / accessTitles)
  if (!curated) {
    const extraMain = pickDistinctYears(
      Math.max(0, targetHistoricalMain - mainTitleSet.size),
      Math.max(startYear + 1, officialStartYear),
      lastArchiveYear,
      `${school.id}:main`,
      mainTitleSet
    );
    extraMain.forEach((y) => mainTitleSet.add(y));

    const excluded = new Set<number>([...mainTitleSet, ...accessTitleSet]);
    const extraAccess = pickDistinctYears(
      Math.max(0, targetHistoricalAccess - accessTitleSet.size),
      Math.max(startYear + 1, officialStartYear),
      lastArchiveYear,
      `${school.id}:access`,
      excluded
    );
    extraAccess.forEach((y) => accessTitleSet.add(y));
  }

  // Presidentes e carnavalescos (curados ou gerados deterministicamente + atual + changeLog)
  const presidents: AlmanacPersonEntry[] = [];
  if (curated) {
    for (const p of curated.pastPresidents) {
      presidents.push({
        name: p.name,
        period: p.period,
        startYear: p.startYear,
        endYear: p.endYear,
        titles: p.titles,
        note: p.note,
        source: 'historical',
      });
    }
  } else {
    let y = startYear;
    let idx = 0;
    while (y <= lastArchiveYear) {
      const span = 3 + (hashStr(`${school.id}:pspan:${idx}`) % 6);
      const end = Math.min(lastArchiveYear, y + span - 1);
      const tCount =
        Array.from(mainTitleSet).filter((ty) => ty >= y && ty <= end).length +
        Array.from(accessTitleSet).filter((ty) => ty >= y && ty <= end).length;
      presidents.push({
        name: pickArchiveName(`${school.id}:pres:${idx}`),
        period: y === end ? `${y}` : `${y}–${end}`,
        startYear: y,
        endYear: end,
        titles: tCount > 0 ? tCount : undefined,
        note: idx === 0 ? 'Primeira diretoria após a fundação' : undefined,
        source: 'archive',
      });
      y = end + 1;
      idx++;
    }
  }

  // Consolidar histórico completo e contínuo de presidentes da era simulada (preservando reeleições e antecessores)
  const isPlayerExec =
    !state.directorMode &&
    state.playerRole !== 'carnavalesco' &&
    !state.presidency?.councilOppositionMode &&
    state.playerSchoolId === school.id;
  const trackedHistory = ensureSchoolPresidentHistory(
    { ...school, presidentName: getSchoolPresidentName(school) },
    state.year,
    state.changeLog,
    isPlayerExec
  );

  for (const entry of trackedHistory) {
    const isCurrentEntry = entry.endYear === null;
    const entryEnd = isCurrentEntry ? null : entry.endYear;
    const periodText = isCurrentEntry
      ? `${entry.firstStartYear}–atual`
      : entry.firstStartYear === entryEnd
        ? `${entry.firstStartYear}`
        : `${entry.firstStartYear}–${entryEnd}`;

    const termNoteParts: string[] = [];
    if (isCurrentEntry) {
      if (entry.termsCount > 1) {
        termNoteParts.push(`${entry.termsCount}º mandato consecutivo`);
      }
      termNoteParts.push(`mandato vigente até ${school.presidentTermEndYear ?? state.year + 2}`);
    } else if (entry.endReason === 'impeachment') {
      termNoteParts.push('Afastado por impeachment');
    } else if (entry.endReason === 'election_lost') {
      termNoteParts.push(
        entry.termsCount > 1
          ? `Encerrou ciclo após ${entry.termsCount} mandatos em eleição`
          : 'Encerrou mandato em eleição'
      );
    } else if (entry.termsCount > 1) {
      termNoteParts.push(`${entry.termsCount} mandatos consecutivos`);
    }
    if (entry.isPlayer) {
      termNoteParts.push('Gestão do Jogador');
    }
    const noteText = termNoteParts.length > 0 ? termNoteParts.join(' · ') : undefined;

    // Mescla com registro histórico se for a mesma pessoa que já encerrava a fase histórica/curada
    const matchingHistorical = presidents.find(
      (p) =>
        p.source !== 'simulated' &&
        (p.name.toLowerCase().includes(entry.name.toLowerCase()) ||
          entry.name.toLowerCase().includes(p.name.toLowerCase())) &&
        (p.endYear === null || p.endYear >= entry.firstStartYear - 2)
    );

    if (matchingHistorical) {
      const mergedStart = Math.min(matchingHistorical.startYear, entry.firstStartYear);
      matchingHistorical.startYear = mergedStart;
      matchingHistorical.endYear = entryEnd;
      matchingHistorical.period = isCurrentEntry
        ? `${mergedStart}–atual`
        : mergedStart === entryEnd
          ? `${mergedStart}`
          : `${mergedStart}–${entryEnd}`;
      matchingHistorical.isCurrent = isCurrentEntry;
      if (entry.titlesWon && entry.titlesWon > 0) {
        matchingHistorical.titles = (matchingHistorical.titles ?? 0) + entry.titlesWon;
      }
      if (noteText) {
        matchingHistorical.note = matchingHistorical.note
          ? `${matchingHistorical.note} · ${noteText}`
          : noteText;
      }
    } else {
      presidents.push({
        name: entry.name,
        period: periodText,
        startYear: entry.firstStartYear,
        endYear: entryEnd,
        titles: entry.titlesWon && entry.titlesWon > 0 ? entry.titlesWon : undefined,
        isCurrent: isCurrentEntry,
        note: noteText,
        source: 'simulated',
      });
    }
  }

  // Fecha qualquer entrada histórica antiga marcada sem fim se não for o presidente atual
  const activeSim = presidents.find((p) => p.isCurrent);
  for (const p of presidents) {
    if (!p.isCurrent && p.endYear === null) {
      const fallbackEnd = activeSim ? Math.max(p.startYear, activeSim.startYear - 1) : lastArchiveYear;
      p.endYear = fallbackEnd;
      p.period = p.startYear === fallbackEnd ? `${p.startYear}` : `${p.startYear}–${fallbackEnd}`;
    }
  }

  presidents.sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    return b.startYear - a.startYear;
  });

  // Carnavalescos antigos
  const carnavalescos: AlmanacPersonEntry[] = [];
  if (curated) {
    for (const c of curated.pastCarnavalescos) {
      carnavalescos.push({
        name: c.name,
        period: c.period,
        startYear: c.startYear,
        endYear: c.endYear,
        titles: c.titles,
        note: c.note,
        source: 'historical',
      });
    }
  } else {
    let y = Math.max(startYear, officialStartYear);
    if (y > lastArchiveYear) y = startYear;
    let idx = 0;
    while (y <= lastArchiveYear) {
      const span = 2 + (hashStr(`${school.id}:cspan:${idx}`) % 5);
      const end = Math.min(lastArchiveYear, y + span - 1);
      const tCount =
        Array.from(mainTitleSet).filter((ty) => ty >= y && ty <= end).length +
        Array.from(accessTitleSet).filter((ty) => ty >= y && ty <= end).length;
      carnavalescos.push({
        name:
          idx === 0 && y < 1970
            ? 'Comissão de Carnaval'
            : pickArchiveName(`${school.id}:carn:${idx}`),
        period: y === end ? `${y}` : `${y}–${end}`,
        startYear: y,
        endYear: end,
        titles: tCount > 0 ? tCount : undefined,
        source: 'archive',
      });
      y = end + 1;
      idx++;
    }
  }

  // Movimentações de carnavalescos registradas no changeLog (Modo Presidente e Modo Carnavalesco)
  // Ordena cronologicamente (do mais antigo para o mais recente) para reconstruir cada passagem com exatidão
  const carnChanges = (state.changeLog ?? [])
    .filter((ev) => ev.schoolId === school.id && ev.type === 'staff' && ev.role === 'carnavalesco')
    .slice()
    .reverse()
    .sort((a, b) => a.year - b.year);

  const normalizeName = (n?: string) => (n ?? '').trim().toLowerCase();

  // Reconstrói passagens simuladas (2027+) a partir de changeLog + enredoHistory + simByYear
  const simCarnEntries: AlmanacPersonEntry[] = [];
  const findOpenSimEntry = (name: string) =>
    [...simCarnEntries]
      .reverse()
      .find((c) => normalizeName(c.name) === normalizeName(name) && c.endYear === null);

  for (const ev of carnChanges) {
    if (ev.reason === 'renewal') {
      const targetName = ev.newName ?? ev.previousName;
      if (targetName) {
        const open = findOpenSimEntry(targetName);
        if (open) {
          open.note = ev.summary;
        } else {
          simCarnEntries.push({
            name: targetName,
            period: `${ev.year}–atual`,
            startYear: ev.year,
            endYear: null,
            note: ev.summary,
            source: 'simulated',
          });
        }
      }
      continue;
    }

    // Encerramento de passagem anterior (troca, demissão ou rescisão)
    if (ev.previousName && normalizeName(ev.previousName) !== normalizeName(ev.newName)) {
      const closeReason =
        ev.reason === 'dismissal'
          ? 'Dispensado após avaliação da diretoria'
          : ev.reason === 'release'
            ? 'Deixou a agremiação / rescindiu contrato'
            : ev.newName
              ? `Substituído(a) por ${ev.newName}`
              : 'Deixou a agremiação';
      const openPrev = findOpenSimEntry(ev.previousName);
      if (openPrev) {
        const closedEnd = Math.max(openPrev.startYear, ev.year);
        openPrev.endYear = closedEnd;
        openPrev.period =
          openPrev.startYear === closedEnd ? `${closedEnd}` : `${openPrev.startYear}–${closedEnd}`;
        openPrev.note = closeReason;
      } else {
        // Verifica se já existe no histórico curado (ex.: carnavalesco real que saiu em 2027/2028)
        const histMatch = [...carnavalescos]
          .reverse()
          .find((c) => normalizeName(c.name) === normalizeName(ev.previousName));
        if (histMatch && (histMatch.endYear === null || histMatch.endYear >= ev.year - 1)) {
          const endY = Math.max(histMatch.startYear, ev.year);
          histMatch.endYear = endY;
          histMatch.period = histMatch.startYear === endY ? `${endY}` : `${histMatch.startYear}–${endY}`;
          histMatch.note = closeReason;
        } else {
          const endY = Math.max(firstSimYear, ev.year > firstSimYear ? ev.year - 1 : ev.year);
          const startY = Math.min(endY, Math.max(firstSimYear, ev.year - 1));
          simCarnEntries.push({
            name: ev.previousName,
            period: startY === endY ? `${endY}` : `${startY}–${endY}`,
            startYear: startY,
            endYear: endY,
            note: closeReason,
            source: 'simulated',
          });
        }
      }
    }

    // Início de nova passagem (contratação ou chegada do jogador no Modo Carnavalesco)
    if (ev.newName && normalizeName(ev.newName) !== normalizeName(ev.previousName)) {
      const openNew = findOpenSimEntry(ev.newName);
      if (!openNew) {
        simCarnEntries.push({
          name: ev.newName,
          period: `${ev.year}–atual`,
          startYear: ev.year,
          endYear: null,
          note: ev.previousName ? `Assumiu no lugar de ${ev.previousName}` : 'Contratado pela diretoria',
          source: 'simulated',
        });
      }
    }
  }

  // Garante que todo carnavalesco que efetivamente assinou desfile simulado (2027+) conste na galeria
  for (const [y, row] of simByYear.entries()) {
    if (!row.carnavalesco) continue;
    const norm = normalizeName(row.carnavalesco);
    const existingSim = simCarnEntries.find(
      (c) =>
        normalizeName(c.name) === norm &&
        y >= c.startYear - 1 &&
        (c.endYear === null || y <= c.endYear + 1)
    );
    if (existingSim) {
      if (y < existingSim.startYear) {
        existingSim.startYear = y;
        existingSim.period =
          existingSim.endYear === null
            ? `${existingSim.startYear}–atual`
            : existingSim.startYear === existingSim.endYear
              ? `${existingSim.startYear}`
              : `${existingSim.startYear}–${existingSim.endYear}`;
      }
      if (row.rank === 1) {
        existingSim.titles = (existingSim.titles ?? 0) + 1;
      }
    } else {
      const existingHist = carnavalescos.find((c) => normalizeName(c.name) === norm);
      if (existingHist) {
        if (row.rank === 1) existingHist.titles = (existingHist.titles ?? 0) + 1;
      } else {
        simCarnEntries.push({
          name: row.carnavalesco,
          period: `${y}`,
          startYear: y,
          endYear: y,
          titles: row.rank === 1 ? 1 : undefined,
          note: `Assinou o desfile de ${y}`,
          source: 'simulated',
        });
      }
    }
  }

  for (const entry of simCarnEntries) {
    carnavalescos.push(entry);
  }

  // Carnavalesco atual (prioriza sempre o jogador quando ativo no Modo Carnavalesco!)
  const isPlayerActiveCarnHere =
    state.playerRole === 'carnavalesco' &&
    state.playerSchoolId === school.id &&
    Boolean(state.carnavalescoCareer) &&
    !state.carnavalescoCareer?.isDismissed &&
    !state.carnavalescoCareer?.isFreeAgent;
  const playerProId = state.carnavalescoCareer?.proId ?? 'pro_player_carnavalesco';
  const currentCarn =
    (isPlayerActiveCarnHere ? state.professionals[playerProId] : undefined) ??
    Object.values(state.professionals).find(
      (p) => p.schoolId === school.id && p.role === 'carnavalesco'
    );
  if (currentCarn) {
    const currentNorm = normalizeName(currentCarn.name);
    // Fecha qualquer outra passagem aberta indevidamente que não seja o carnavalesco atual
    for (const c of carnavalescos) {
      if (c.endYear === null && normalizeName(c.name) !== currentNorm) {
        c.endYear = Math.max(c.startYear, state.year);
        c.period = c.startYear === c.endYear ? `${c.startYear}` : `${c.startYear}–${c.endYear}`;
        c.isCurrent = false;
      }
    }

    const match = [...carnavalescos]
      .reverse()
      .find(
        (c) =>
          normalizeName(c.name) === currentNorm ||
          (c.source !== 'simulated' && normalizeName(c.name).includes(currentNorm))
      );
    const isPlayerCarn =
      state.playerRole === 'carnavalesco' && state.carnavalescoCareer?.proId === currentCarn.id;
    const currentNote = `${isPlayerCarn ? 'Você · ' : ''}OVR ${currentCarn.overall} · Contrato: ${Math.max(1, currentCarn.contractYears)}a`;
    if (match) {
      match.isCurrent = true;
      match.endYear = null;
      match.period = `${match.startYear}–atual`;
      match.note = currentNote;
    } else {
      carnavalescos.push({
        name: currentCarn.name,
        period: `${state.year}–atual`,
        startYear: state.year,
        endYear: null,
        isCurrent: true,
        note: currentNote,
        source: 'simulated',
      });
    }
  } else {
    // Sem carnavalesco contratado no momento: fecha passagens abertas
    for (const c of carnavalescos) {
      if (c.endYear === null) {
        c.endYear = Math.max(c.startYear, state.year);
        c.period = c.startYear === c.endYear ? `${c.startYear}` : `${c.startYear}–${c.endYear}`;
        c.isCurrent = false;
      }
    }
  }
  carnavalescos.sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    return b.startYear - a.startYear;
  });

  // Helper para achar carnavalesco de um ano (histórico ou simulado)
  const findCarnForYear = (year: number): string | undefined => {
    const exactSim = carnavalescos.find(
      (c) => c.source === 'simulated' && year >= c.startYear && (c.endYear === null || year <= c.endYear)
    );
    if (exactSim) return exactSim.name;
    const found = carnavalescos.find(
      (c) => year >= c.startYear && (c.endYear === null || year <= c.endYear)
    );
    return found?.name;
  };

  // Mapeia trocas de carnavalescos por ano para exibir claramente na Retrospectiva
  const carnSwapNoteByYear = new Map<number, string>();
  for (const ev of carnChanges) {
    if (ev.reason === 'renewal') continue;
    if (ev.previousName && ev.newName && normalizeName(ev.previousName) !== normalizeName(ev.newName)) {
      carnSwapNoteByYear.set(
        ev.year,
        `Troca de carnavalesco: saiu ${ev.previousName}, entrou ${ev.newName}`
      );
    } else if (ev.newName && !ev.previousName) {
      carnSwapNoteByYear.set(ev.year, `Novo carnavalesco: ${ev.newName}`);
    } else if (ev.previousName && !ev.newName) {
      carnSwapNoteByYear.set(ev.year, `Saída do carnavalesco: ${ev.previousName}`);
    }
  }

  // Montar retrospecto ano a ano desde a fundação até state.year
  const retrospect: AlmanacParadeRow[] = [];
  let runningTier = baseTier;
  // Para escolas novas ou de elite com títulos de acesso antigos, começar um pouco mais abaixo
  if (startYear < lastArchiveYear - 3) {
    if (baseTier === 1 && accessTitleSet.size > 0 && mainTitleSet.size === 0) {
      runningTier = Math.min(maxTier, 2);
    } else if (baseTier === 1 && school.foundedYear >= 1975) {
      runningTier = Math.min(maxTier, 3);
    } else if (baseTier === 2 && school.historicalTitles > 0) {
      runningTier = 1;
    }
  }

  const REAL_RESULTS_2026: Record<string, AlmanacParadeRow> = {
    rj_viradouro: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 1, totalSchools: 12, scoreTenths: 2700, enredo: 'Pra Cima, Ciça!', carnavalesco: 'Tarcísio Zanon', status: 'champion', note: 'Campeã do Especial RJ (4º título) · 270,0 pts', source: 'historical' },
    rj_beija_flor: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 2, totalSchools: 12, scoreTenths: 2699, enredo: 'Bembé do Mercado', carnavalesco: 'João Vitor Araújo', status: 'runner_up', note: 'Vice-campeã no desempate (Harmonia) · 269,9 pts', source: 'historical' },
    rj_vila_isabel: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 3, totalSchools: 12, scoreTenths: 2699, enredo: 'Macumbembê, Samborembá', carnavalesco: 'Gabriel Haddad & Leonardo Bora', status: 'top5', note: '3º lugar · 269,9 pts', source: 'historical' },
    rj_salgueiro: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 4, totalSchools: 12, scoreTenths: 2697, enredo: 'Salgueiro 2026 — A Força da Academia', carnavalesco: 'Jorge Silveira', status: 'top5', note: '4º lugar · 269,7 pts', source: 'historical' },
    rj_imperatriz: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 5, totalSchools: 12, scoreTenths: 2694, enredo: 'Camaleônico', carnavalesco: 'Leandro Vieira', status: 'top5', note: '5º lugar · 269,4 pts', source: 'historical' },
    rj_mangueira: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 6, totalSchools: 12, scoreTenths: 2692, enredo: 'Mestre Sacaca do Encanto Tucuju', carnavalesco: 'Sidnei França', status: 'maintained', note: '6º lugar (Desfile das Campeãs) · 269,2 pts', source: 'historical' },
    rj_unidos_tijuca: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 7, totalSchools: 12, scoreTenths: 2687, enredo: 'Carolina Maria de Jesus', carnavalesco: 'Edson Pereira', status: 'maintained', note: '7º lugar · 268,7 pts', source: 'historical' },
    rj_grande_rio: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 8, totalSchools: 12, scoreTenths: 2687, enredo: 'A Nação do Mangue', carnavalesco: 'Antônio Gonzaga', status: 'maintained', note: '8º lugar · 268,7 pts', source: 'historical' },
    rj_tuiuti: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 9, totalSchools: 12, scoreTenths: 2685, enredo: 'Lonã Ifá Lukumi', carnavalesco: 'Jack Vasconcelos', status: 'maintained', note: '9º lugar · 268,5 pts', source: 'historical' },
    rj_portela: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 10, totalSchools: 12, scoreTenths: 2679, enredo: 'O Mistério do Príncipe do Bará', carnavalesco: 'André Rodrigues', status: 'maintained', note: '10º lugar · 267,9 pts', source: 'historical' },
    rj_mocidade: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 11, totalSchools: 12, scoreTenths: 2674, enredo: 'Rita Lee — A Padroeira da Liberdade', carnavalesco: 'Renato Lage', status: 'maintained', note: '11º lugar · 267,4 pts', source: 'historical' },
    rj_niteroi: { year: 2026, divisionLabel: 'Grupo Especial RJ', tier: 1, rank: 12, totalSchools: 12, scoreTenths: 2646, enredo: 'Do Alto do Mulungu Surge a Esperança', carnavalesco: 'Tiago Martins', status: 'relegated', note: 'Rebaixada para a Série Ouro 2027 · 264,6 pts', source: 'historical' },
    rj_uniao_marica: { year: 2026, divisionLabel: 'Série Ouro RJ', tier: 2, rank: 1, totalSchools: 15, scoreTenths: 2699, enredo: 'Berenguendéns e Balangandãs', carnavalesco: 'Leandro Vieira', status: 'promoted', note: 'Campeã da Série Ouro e promovida ao Especial 2027', source: 'historical' },
    sp_mocidade_alegre: { year: 2026, divisionLabel: 'Grupo Especial SP', tier: 1, rank: 1, totalSchools: 14, scoreTenths: 2698, enredo: 'Malunga Léa, Rapsódia de uma Deusa Negra', carnavalesco: 'Caio Araújo', status: 'champion', note: 'Campeã do Especial SP (13º título) · 269,8 pts', source: 'historical' },
    sp_gavioes: { year: 2026, divisionLabel: 'Grupo Especial SP', tier: 1, rank: 2, totalSchools: 14, scoreTenths: 2697, enredo: 'Vozes Ancestrais para um Novo Amanhã', status: 'runner_up', note: 'Vice-campeã · 269,7 pts', source: 'historical' },
    sp_dragoes_real: { year: 2026, divisionLabel: 'Grupo Especial SP', tier: 1, rank: 3, totalSchools: 14, scoreTenths: 2696, enredo: 'Guerreiras Icamiabas', status: 'top5', note: '3º lugar · 269,6 pts', source: 'historical' },
    sp_tatuape: { year: 2026, divisionLabel: 'Grupo Especial SP', tier: 1, rank: 4, totalSchools: 14, scoreTenths: 2695, enredo: 'Plantar para Colher e Alimentar', status: 'top5', note: '4º lugar (Campeãs)', source: 'historical' },
    sp_barroca: { year: 2026, divisionLabel: 'Grupo Especial SP', tier: 1, rank: 5, totalSchools: 14, scoreTenths: 2693, enredo: 'Oro Mi Maió Oxum', status: 'top5', note: '5º lugar (Campeãs)', source: 'historical' },
    sp_rosas_ouro: { year: 2026, divisionLabel: 'Grupo Especial SP', tier: 1, rank: 13, totalSchools: 14, scoreTenths: 2678, penaltyTenths: -5, enredo: 'Escrito nas Estrelas', status: 'relegated', note: 'Rebaixada ao Acesso 1 2027 (-0,5 pt)', source: 'historical' },
    sp_aguia_ouro: { year: 2026, divisionLabel: 'Grupo Especial SP', tier: 1, rank: 14, totalSchools: 14, scoreTenths: 2671, enredo: 'Mokum — A Jornada pela Paz', status: 'relegated', note: 'Rebaixada ao Acesso 1 2027', source: 'historical' },
    sp_tucuruvi: { year: 2026, divisionLabel: 'Grupo de Acesso 1 SP', tier: 2, rank: 1, totalSchools: 8, scoreTenths: 2699, enredo: 'Anti-Herói Brasil', status: 'promoted', note: 'Campeã do Acesso 1 e promovida ao Especial 2027', source: 'historical' },
    sp_perola_negra: { year: 2026, divisionLabel: 'Grupo de Acesso 1 SP', tier: 2, rank: 2, totalSchools: 8, scoreTenths: 2697, enredo: 'Valei-me, Nossa Senhora!', status: 'promoted', note: 'Vice-campeã do Acesso 1 e promovida ao Especial 2027', source: 'historical' },
  };

  // Retrospecto oficial reformado: inicia exclusivamente de 2027 em diante
  const retroStartYear = Math.max(2027, startYear);
  for (let y = retroStartYear; y <= state.year; y++) {
    const swapNote = carnSwapNoteByYear.get(y);
    // 1. Temporada simulada no jogo (2027+)
    const sim = simByYear.get(y);
    if (sim) {
      const resolvedCarn = sim.carnavalesco ?? findCarnForYear(y);
      const mergedNote = swapNote
        ? sim.note
          ? `${sim.note} · ${swapNote}`
          : swapNote
        : sim.note;
      retrospect.push({
        ...sim,
        carnavalesco: resolvedCarn,
        note: mergedNote,
      });
      runningTier = sim.tier;
      continue;
    }

    // Temporada atual em andamento (ainda sem resultado homologado)
    if (y === state.year) {
      const activeComposers = formatWikiComposers(school.preparation.samba?.composers);
      retrospect.push({
        year: y,
        divisionLabel: currentDiv.shortName,
        shortDivisionLabel: formatWikiDivisionLabel(currentDiv.shortName),
        tier: baseTier,
        rank: null,
        enredo: school.preparation.enredo?.title ?? 'Enredo a definir',
        sambaComposers: activeComposers,
        carnavalesco: currentCarn?.name ?? findCarnForYear(y),
        status: 'maintained',
        note: swapNote ? `${swapNote} · Temporada em andamento` : 'Temporada em andamento',
        source: 'simulated',
      });
    }
    continue;

    // 1b. Referência legada ignorada (retrospecto inicia em 2027)
    if (y === 2026 && REAL_RESULTS_2026[school.id]) {
      const r26 = REAL_RESULTS_2026[school.id];
      retrospect.push(r26);
      runningTier = r26.tier;
      continue;
    }

    // 2. Pandemia 2021
    if (y === 2021) {
      retrospect.push({
        year: 2021,
        divisionLabel: getTierDivisionLabel(school.city, runningTier, 2021),
        tier: runningTier,
        rank: null,
        enredo: 'Não houve desfile oficial',
        status: 'cancelled',
        note: 'Desfiles cancelados devido à pandemia de COVID-19',
        source: 'historical',
      });
      continue;
    }

    // 3. Ano de fundação pré-oficial (antes de 1932 no RJ / antes de 1956 em SP)
    if (school.city === 'RJ' && y < 1932) {
      retrospect.push({
        year: y,
        divisionLabel: 'Era Pioneira (Praça Onze)',
        tier: 1,
        rank: null,
        enredo: y === startYear ? `Fundação da ${school.shortName}` : 'Desfiles pioneiros não-oficiais',
        status: 'pioneer',
        note: 'Anterior à oficialização dos concursos em 1932',
        source: 'historical',
      });
      continue;
    }
    if (school.city === 'SP' && y < 1956 && !mainTitleSet.has(y)) {
      retrospect.push({
        year: y,
        divisionLabel: 'Era dos Cordões / Pioneira',
        tier: 1,
        rank: null,
        enredo: y === startYear ? `Fundação da ${school.shortName}` : 'Desfiles comunitários e cordões',
        status: 'pioneer',
        note: 'Anterior à consolidação do concurso municipal',
        source: 'historical',
      });
      continue;
    }

    const landmark = curated?.landmarks?.[y];
    const h = hashStr(`${school.id}:year:${y}`);
    const defaultEnredo = `${ARCHIVE_ENREDO_PREFIXES[h % ARCHIVE_ENREDO_PREFIXES.length]} ${ARCHIVE_ENREDO_TOPICS[Math.floor(h / 7) % ARCHIVE_ENREDO_TOPICS.length]}`;

    // 4. Título principal (Grupo Especial)
    if (mainTitleSet.has(y)) {
      runningTier = 1;
      retrospect.push({
        year: y,
        divisionLabel: landmark?.divisionLabel ?? getTierDivisionLabel(school.city, 1, y),
        tier: 1,
        rank: 1,
        totalSchools: school.city === 'RJ' ? 12 : 14,
        enredo: landmark?.enredo ?? defaultEnredo,
        carnavalesco: landmark?.carnavalesco ?? findCarnForYear(y),
        status: 'champion',
        note:
          landmark?.note ??
          (school.id === 'rj_mangueira' && y === 1984
            ? 'Campeã da segunda-feira e Supercampeã'
            : 'Campeã do Grupo Principal'),
        source: curated ? 'historical' : 'archive',
      });
      continue;
    }

    // 5. Título de acesso
    if (accessTitleSet.has(y)) {
      const accessTier = landmark?.tier ?? Math.max(2, Math.min(maxTier, runningTier > 1 ? runningTier : 2));
      retrospect.push({
        year: y,
        divisionLabel: landmark?.divisionLabel ?? getTierDivisionLabel(school.city, accessTier, y),
        tier: accessTier,
        rank: 1,
        totalSchools: 12,
        enredo: landmark?.enredo ?? defaultEnredo,
        carnavalesco: landmark?.carnavalesco ?? findCarnForYear(y),
        status: 'champion',
        note: landmark?.note ?? 'Campeã e promovida',
        source: curated ? 'historical' : 'archive',
      });
      runningTier = Math.max(1, accessTier - 1);
      continue;
    }

    // 6. Vice-campeonato curado
    if (runnerUpSet.has(y)) {
      runningTier = landmark?.tier ?? 1;
      retrospect.push({
        year: y,
        divisionLabel: landmark?.divisionLabel ?? getTierDivisionLabel(school.city, runningTier, y),
        tier: runningTier,
        rank: 2,
        totalSchools: school.city === 'RJ' ? 12 : 14,
        enredo: landmark?.enredo ?? defaultEnredo,
        carnavalesco: landmark?.carnavalesco ?? findCarnForYear(y),
        status: 'runner_up',
        note: landmark?.note ?? 'Vice-campeã',
        source: 'historical',
      });
      continue;
    }

    // 7. Rebaixamento curado
    if (relegatedSet.has(y)) {
      const divSize = school.city === 'RJ' ? 13 : 14;
      const relRank = divSize - (h % 2);
      retrospect.push({
        year: y,
        divisionLabel: getTierDivisionLabel(school.city, runningTier, y),
        tier: runningTier,
        rank: relRank,
        totalSchools: divSize,
        enredo: landmark?.enredo ?? defaultEnredo,
        carnavalesco: landmark?.carnavalesco ?? findCarnForYear(y),
        status: 'relegated',
        note: landmark?.note ?? 'Rebaixada',
        source: 'historical',
      });
      runningTier = Math.min(maxTier, runningTier + 1);
      continue;
    }

    // 8. Convergir suavemente para baseTier próximo ao ano inicial do jogo
    if (lastArchiveYear - y <= 1 && runningTier !== baseTier) {
      runningTier = baseTier;
    }

    const totalSchools = runningTier === 1 ? (school.city === 'RJ' ? 12 : 14) : 12;
    let rank: number;
    if (landmark?.rank) {
      rank = landmark?.rank ?? 1;
    } else {
      const strength = Math.max(20, Math.min(96, school.prestige + (runningTier > baseTier ? 12 : 0)));
      const idealMax = Math.max(4, Math.round(totalSchools - (strength - 55) * 0.14));
      const minR = mainTitleSet.size > 0 || strength >= 85 ? 2 : 3;
      const clampedMax = Math.max(minR + 1, Math.min(totalSchools - 1, idealMax + 2));
      rank = minR + (h % (clampedMax - minR + 1));
      if (y === startYear && school.foundedYear >= 1980) {
        rank = Math.min(totalSchools - 1, Math.max(3, rank));
      }
    }

    const status: AlmanacParadeRow['status'] =
      rank === 2
        ? 'runner_up'
        : rank <= 5 && runningTier === 1
          ? 'top5'
          : 'maintained';

    retrospect.push({
      year: y,
      divisionLabel: landmark?.divisionLabel ?? getTierDivisionLabel(school.city, runningTier, y),
      tier: landmark?.tier ?? runningTier,
      rank,
      totalSchools,
      enredo: landmark?.enredo ?? (y === startYear ? `Estreia da ${school.shortName}` : defaultEnredo),
      carnavalesco: landmark?.carnavalesco ?? findCarnForYear(y),
      status,
      note: landmark?.note,
      source: landmark ? 'historical' : 'archive',
    });
  }

  // Ordenar do mais recente para o mais antigo
  retrospect.sort((a, b) => b.year - a.year);

  // Lista de títulos (Especial + Acesso)
  const titles: AlmanacTitleEntry[] = retrospect
    .filter((r) => r.rank === 1)
    .map((r) => ({
      year: r.year,
      divisionLabel: r.divisionLabel,
      isMainTier: r.tier === 1,
      enredo: r.enredo,
      carnavalesco: r.carnavalesco,
      source: r.source,
    }));

  // Desfiles marcantes
  const landmarks: AlmanacParadeRow[] = retrospect.filter(
    (r) =>
      (curated?.landmarks && curated.landmarks[r.year]) ||
      (r.source === 'simulated' && (r.rank === 1 || r.rank === 2))
  );

  // Estatísticas consolidadas
  const rankedRows = retrospect.filter((r) => r.rank !== null) as Array<
    AlmanacParadeRow & { rank: number }
  >;
  const runnerUps = rankedRows.filter((r) => r.rank === 2).length;
  const top5Count = rankedRows.filter((r) => r.tier === 1 && r.rank <= 5).length;
  const eliteYears = retrospect.filter((r) => r.tier === 1 && r.status !== 'cancelled').length;
  const promotions = retrospect.filter(
    (r) => r.status === 'promoted' || (r.status === 'champion' && r.tier > 1)
  ).length;
  const relegations = retrospect.filter((r) => r.status === 'relegated').length;

  let bestRank: number | null = null;
  let bestRankTier: number | null = null;
  let bestRankYears: number[] = [];
  for (const r of rankedRows) {
    if (
      bestRankTier === null ||
      r.tier < bestRankTier ||
      (r.tier === bestRankTier && (bestRank === null || r.rank < bestRank))
    ) {
      bestRankTier = r.tier;
      bestRank = r.rank;
      bestRankYears = [r.year];
    } else if (r.tier === bestRankTier && r.rank === bestRank) {
      bestRankYears.push(r.year);
    }
  }

  let worstRank: number | null = null;
  let worstRankYear: number | null = null;
  for (const r of rankedRows) {
    if (worstRank === null || r.rank > worstRank) {
      worstRank = r.rank;
      worstRankYear = r.year;
    }
  }

  // Ídolos e baluartes
  const icons: AlmanacIconEntry[] = curated?.icons ? [...curated.icons] : [];
  if (icons.length === 0) {
    icons.push(
      {
        role: STAFF_ROLE_LABELS.interprete,
        name: pickArchiveName(`${school.id}:icon:int`),
        era: `${Math.min(lastArchiveYear, startYear + 4)}–${Math.min(lastArchiveYear, startYear + 18)}`,
        note: 'Voz marcante da quadra',
      },
      {
        role: STAFF_ROLE_LABELS.mestre_bateria,
        name: `Mestre ${ARCHIVE_FIRST_NAMES[hashStr(`${school.id}:icon:bat`) % ARCHIVE_FIRST_NAMES.length]}`,
        era: `${Math.min(lastArchiveYear, startYear + 2)}–${Math.min(lastArchiveYear, startYear + 15)}`,
        note: 'Formador da identidade rítmica',
      },
      {
        role: 'Baluarte / Velha Guarda',
        name: pickArchiveName(`${school.id}:icon:vg`),
        era: `${startYear}–${Math.min(lastArchiveYear, startYear + 30)}`,
        note: 'Guardião das tradições do pavilhão',
      }
    );
  }

  const bateriaName =
    curated?.bateriaName ??
    BATERIA_NAMES[hashStr(`${school.id}:bateria`) % BATERIA_NAMES.length];

  const founders =
    curated?.founders ??
    `Sambistas e moradores de ${school.neighborhood} (${pickArchiveName(`${school.id}:fnd1`)} e ${pickArchiveName(`${school.id}:fnd2`)})`;

  return {
    schoolId: school.id,
    foundedYear: school.foundedYear,
    founders,
    bateriaName,
    motto: curated?.motto ?? school.nickname,
    summary: {
      totalYears: Math.max(1, state.year - school.foundedYear + 1),
      totalParades: rankedRows.length,
      mainTitles: Math.max(school.historicalTitles, titles.filter((t) => t.isMainTier).length),
      accessTitles: Math.max(school.accessTitles, titles.filter((t) => !t.isMainTier).length),
      runnerUps,
      top5Count,
      eliteYears,
      promotions,
      relegations,
      bestRank,
      bestRankTier,
      bestRankYears: bestRankYears.sort((a, b) => b - a).slice(0, 6),
      worstRank,
      worstRankYear,
    },
    titles,
    landmarks,
    retrospect,
    presidents,
    carnavalescos,
    icons,
    hasCuratedProfile: Boolean(curated),
  };
}

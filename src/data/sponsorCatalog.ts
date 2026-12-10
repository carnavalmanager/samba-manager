/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Division, School, SponsorTier } from '../types/carnaval';

export interface SponsorBrandEntry {
  name: string;
  sector: string;
  tier: SponsorTier;
  minMoral: number;
  multiplier: number;
  maxTermYears: number;
}

/**
 * Tier 1 — Grandes marcas famosas reais (globais e nacionais).
 * Aparecem para escolas de grande porte / moral elevada e grupos principais.
 */
export const ELITE_REAL_BRANDS: Array<[string, string, number, number, number]> = [
  ['Brahma', 'Bebidas', 68, 1.42, 3],
  ['Itaú', 'Financeiro', 74, 1.50, 3],
  ['Petrobras', 'Energia & Cultura', 76, 1.55, 2],
  ['Coca-Cola Brasil', 'Bebidas', 74, 1.48, 3],
  ['Mercado Livre', 'E-commerce', 70, 1.40, 2],
  ['Nubank', 'Fintech', 68, 1.35, 2],
  ['Ambev', 'Bebidas', 66, 1.38, 3],
  ['Heineken Brasil', 'Bebidas', 73, 1.45, 2],
  ['Bradesco', 'Financeiro', 72, 1.44, 3],
  ['Banco do Brasil', 'Financeiro', 71, 1.40, 3],
  ['Santander Brasil', 'Financeiro', 70, 1.36, 2],
  ['Caixa Econômica', 'Financeiro', 69, 1.35, 2],
  ['Vivo', 'Telecomunicações', 67, 1.32, 2],
  ['Claro', 'Telecomunicações', 66, 1.29, 2],
  ['TIM Brasil', 'Telecomunicações', 65, 1.26, 2],
  ['Samsung Brasil', 'Tecnologia', 75, 1.49, 2],
  ['Apple Brasil', 'Tecnologia', 82, 1.62, 2],
  ['Google Brasil', 'Tecnologia', 80, 1.58, 2],
  ['Amazon Brasil', 'E-commerce', 74, 1.46, 2],
  ['iFood', 'Delivery & Tech', 68, 1.34, 2],
  ['Uber Brasil', 'Mobilidade', 67, 1.30, 2],
  ['99', 'Mobilidade', 64, 1.24, 2],
  ['Natura', 'Cosméticos', 66, 1.30, 2],
  ['O Boticário', 'Cosméticos', 65, 1.28, 2],
  ['Vale', 'Mineração & Cultura', 76, 1.52, 2],
  ['Volkswagen Brasil', 'Automotivo', 73, 1.44, 2],
  ['Fiat Brasil', 'Automotivo', 71, 1.38, 2],
  ['Chevrolet Brasil', 'Automotivo', 71, 1.38, 2],
  ['Toyota Brasil', 'Automotivo', 74, 1.45, 2],
  ['Hyundai Brasil', 'Automotivo', 69, 1.33, 2],
  ['Jeep Brasil', 'Automotivo', 70, 1.35, 2],
  ['BYD Brasil', 'Automotivo', 72, 1.42, 2],
  ['Honda Brasil', 'Automotivo', 70, 1.36, 2],
  ['Ford Brasil', 'Automotivo', 69, 1.32, 2],
  ['Renault Brasil', 'Automotivo', 67, 1.28, 2],
  ['Nike Brasil', 'Esportes & Moda', 78, 1.54, 2],
  ['Adidas Brasil', 'Esportes & Moda', 76, 1.49, 2],
  ['Puma Brasil', 'Esportes & Moda', 70, 1.34, 2],
  ['Havaianas', 'Moda & Cultura', 64, 1.26, 2],
  ['Guaraná Antarctica', 'Bebidas', 63, 1.25, 2],
  ['Skol', 'Bebidas', 62, 1.22, 2],
  ['Budweiser Brasil', 'Bebidas', 71, 1.39, 2],
  ['Corona Brasil', 'Bebidas', 72, 1.40, 2],
  ['Stella Artois', 'Bebidas', 71, 1.37, 2],
  ['Red Bull Brasil', 'Bebidas', 74, 1.46, 2],
  ['Pepsi Brasil', 'Bebidas', 66, 1.28, 2],
  ['Nestlé Brasil', 'Alimentos', 72, 1.40, 3],
  ['Unilever Brasil', 'Consumo', 72, 1.39, 2],
  ['P&G Brasil', 'Consumo', 71, 1.36, 2],
  ['JBS', 'Alimentos', 70, 1.35, 2],
  ['Sadia', 'Alimentos', 65, 1.27, 2],
  ['Perdigão', 'Alimentos', 64, 1.25, 2],
  ['Seara', 'Alimentos', 66, 1.29, 2],
  ['LATAM Brasil', 'Aviação', 73, 1.43, 2],
  ['GOL Linhas Aéreas', 'Aviação', 68, 1.32, 2],
  ['Azul Linhas Aéreas', 'Aviação', 69, 1.34, 2],
  ['Embraer', 'Aeronáutica', 77, 1.50, 2],
  ['Shell Brasil', 'Energia', 73, 1.42, 2],
  ['Ipiranga', 'Energia', 68, 1.33, 2],
  ['Vibra Energia', 'Energia', 69, 1.34, 2],
  ['Raízen', 'Energia', 70, 1.36, 2],
  ['Gerdau', 'Siderurgia', 70, 1.35, 2],
  ['CSN', 'Siderurgia', 68, 1.30, 2],
  ['Suzano', 'Papel & Celulose', 71, 1.37, 2],
  ['Klabin', 'Papel & Celulose', 68, 1.30, 2],
  ['WEG', 'Indústria', 73, 1.41, 2],
  ['BTG Pactual', 'Financeiro', 76, 1.50, 2],
  ['XP Investimentos', 'Financeiro', 72, 1.40, 2],
  ['Banco Safra', 'Financeiro', 71, 1.37, 2],
  ['Banco Inter', 'Fintech', 65, 1.26, 2],
  ['C6 Bank', 'Fintech', 66, 1.28, 2],
  ['PicPay', 'Fintech', 64, 1.24, 2],
  ['PagBank', 'Fintech', 65, 1.26, 2],
  ['Stone', 'Pagamentos', 66, 1.28, 2],
  ['Cielo', 'Pagamentos', 67, 1.29, 2],
  ['Visa Brasil', 'Pagamentos', 75, 1.47, 2],
  ['Mastercard Brasil', 'Pagamentos', 75, 1.47, 2],
  ['Elo', 'Pagamentos', 68, 1.32, 2],
  ['Magazine Luiza', 'Varejo', 64, 1.25, 2],
  ['Casas Bahia', 'Varejo', 63, 1.23, 2],
  ['Carrefour Brasil', 'Varejo', 69, 1.34, 2],
  ['Assaí Atacadista', 'Atacarejo', 65, 1.27, 2],
  ['Atacadão', 'Atacarejo', 66, 1.29, 2],
  ['Pão de Açúcar', 'Supermercados', 67, 1.30, 2],
  ['Lojas Renner', 'Moda', 66, 1.28, 2],
  ['Riachuelo', 'Moda', 64, 1.24, 2],
  ['C&A Brasil', 'Moda', 65, 1.26, 2],
  ['Shopee Brasil', 'E-commerce', 67, 1.31, 2],
  ['Shein Brasil', 'Moda & E-commerce', 66, 1.29, 2],
  ['Netshoes', 'E-commerce', 63, 1.22, 2],
  ['Netflix Brasil', 'Entretenimento', 76, 1.50, 2],
  ['Spotify Brasil', 'Entretenimento', 74, 1.45, 2],
  ['Disney Brasil', 'Entretenimento', 78, 1.54, 2],
  ['Sony Music Brasil', 'Entretenimento', 71, 1.37, 2],
  ['Universal Music Brasil', 'Entretenimento', 71, 1.37, 2],
  ['Warner Music Brasil', 'Entretenimento', 69, 1.33, 2],
  ['Globoplay', 'Streaming', 73, 1.43, 2],
  ['L’Oréal Brasil', 'Cosméticos', 73, 1.42, 2],
  ['Avon Brasil', 'Cosméticos', 64, 1.24, 2],
  ['Dove Brasil', 'Higiene', 66, 1.28, 2],
  ['Colgate Brasil', 'Higiene', 67, 1.29, 2],
  ['Johnson & Johnson', 'Saúde', 73, 1.42, 2],
  ['Rede D’Or', 'Saúde', 74, 1.44, 2],
  ['SulAmérica', 'Seguros', 69, 1.33, 2],
  ['Porto Seguro', 'Seguros', 71, 1.38, 2],
  ['Bradesco Seguros', 'Seguros', 72, 1.40, 2],
  ['Localiza', 'Mobilidade', 69, 1.34, 2],
  ['Movida', 'Mobilidade', 64, 1.24, 2],
  ['McDonald’s Brasil', 'Alimentação', 73, 1.42, 2],
  ['Burger King Brasil', 'Alimentação', 67, 1.31, 2],
  ['Outback Brasil', 'Alimentação', 66, 1.28, 2],
  ['Starbucks Brasil', 'Alimentação', 68, 1.31, 2],
  ['Cacau Show', 'Alimentos', 65, 1.27, 2],
  ['Lacta', 'Alimentos', 65, 1.26, 2],
  ['Garoto', 'Alimentos', 64, 1.24, 2],
  ['Kopenhagen', 'Alimentos', 68, 1.31, 2],
  ['Amil', 'Saúde', 67, 1.30, 2],
  ['Unimed', 'Saúde', 66, 1.28, 2],
  ['Hapvida', 'Saúde', 64, 1.24, 2],
  ['Betano', 'Apostas Esportivas', 70, 1.42, 2],
  ['Superbet', 'Apostas Esportivas', 69, 1.40, 2],
  ['Sportingbet', 'Apostas Esportivas', 68, 1.37, 2],
  ['Bet365', 'Apostas Esportivas', 72, 1.45, 2],
  ['Esportes da Sorte', 'Apostas Esportivas', 65, 1.34, 2],
  ['Blaze', 'Entretenimento', 63, 1.29, 1],
  ['EstrelaBet', 'Apostas Esportivas', 64, 1.31, 2],
  ['Novibet', 'Apostas Esportivas', 64, 1.30, 2],
  ['Pixbet', 'Apostas Esportivas', 65, 1.32, 2],
  ['Motorola Brasil', 'Tecnologia', 66, 1.28, 2],
  ['LG Brasil', 'Tecnologia', 68, 1.32, 2],
  ['Dell Brasil', 'Tecnologia', 70, 1.35, 2],
  ['Microsoft Brasil', 'Tecnologia', 79, 1.55, 2],
  ['Oracle Brasil', 'Tecnologia', 73, 1.41, 2],
  ['IBM Brasil', 'Tecnologia', 74, 1.43, 2],
  ['Intel Brasil', 'Tecnologia', 72, 1.39, 2],
  ['HP Brasil', 'Tecnologia', 69, 1.33, 2],
  ['Lenovo Brasil', 'Tecnologia', 67, 1.29, 2],
  ['Electrolux Brasil', 'Eletrodomésticos', 67, 1.30, 2],
  ['Brastemp', 'Eletrodomésticos', 67, 1.30, 2],
  ['Consul', 'Eletrodomésticos', 64, 1.25, 2],
  ['Tramontina', 'Utilidades', 68, 1.32, 2],
  ['Tigre', 'Construção', 66, 1.28, 2],
  ['Suvinil', 'Tintas & Construção', 67, 1.30, 2],
  ['Coral Tintas', 'Tintas & Construção', 66, 1.28, 2],
  ['Votorantim', 'Indústria', 72, 1.40, 2],
  ['Leroy Merlin Brasil', 'Construção', 68, 1.32, 2],
  ['Decathlon Brasil', 'Esportes', 66, 1.28, 2],
  ['Centauro', 'Esportes', 65, 1.26, 2],
  ['Smart Fit', 'Fitness', 65, 1.26, 2],
  ['Drogasil', 'Farmácias', 66, 1.28, 2],
  ['Droga Raia', 'Farmácias', 66, 1.28, 2],
  ['Drogaria São Paulo', 'Farmácias', 64, 1.24, 2],
  ['Drogarias Pacheco', 'Farmácias', 64, 1.24, 2],
  ['Farmácias Pague Menos', 'Farmácias', 63, 1.22, 2],
  ['Hypera Pharma', 'Farmacêutica', 68, 1.32, 2],
  ['EMS Farmacêutica', 'Farmacêutica', 67, 1.30, 2],
  ['Eurofarma', 'Farmacêutica', 68, 1.32, 2],
  ['Cimed', 'Farmacêutica', 65, 1.28, 2],
  ['Neo Química', 'Farmacêutica', 66, 1.29, 2],
  ['B3', 'Mercado Financeiro', 77, 1.50, 2],
  ['Correios', 'Logística', 65, 1.26, 2],
  ['Jadlog', 'Logística', 62, 1.20, 2],
  ['Rumo Logística', 'Logística', 68, 1.31, 2],
  ['Totvs', 'Tecnologia', 69, 1.33, 2],
  ['CVC Viagens', 'Turismo', 64, 1.24, 2],
  ['Decolar', 'Turismo', 65, 1.26, 2],
  ['MRV Engenharia', 'Imobiliário', 65, 1.26, 2],
  ['Cyrela', 'Imobiliário', 70, 1.35, 2],
  ['Direcional Engenharia', 'Imobiliário', 64, 1.24, 2],
  ['Tenda Construtora', 'Imobiliário', 62, 1.20, 2],
  ['Yduqs / Estácio', 'Educação', 63, 1.22, 2],
  ['Cogna / Anhanguera', 'Educação', 63, 1.22, 2],
  ['UNIP', 'Educação', 62, 1.20, 2],
  ['Mackenzie', 'Educação', 66, 1.27, 2],
  ['PUC', 'Educação', 68, 1.30, 2],
  ['FGV', 'Educação', 71, 1.36, 2],
  ['Chilli Beans', 'Moda', 62, 1.21, 2],
  ['Reserva', 'Moda', 65, 1.26, 2],
  ['Farm Rio', 'Moda & Cultura', 69, 1.35, 2],
  ['Vivara', 'Joalheria', 72, 1.40, 2],
  ['Arezzo', 'Calçados', 66, 1.28, 2],
  ['Melissa', 'Calçados', 64, 1.25, 2],
  ['Olympikus', 'Esportes', 64, 1.25, 2],
  ['Mizuno Brasil', 'Esportes', 67, 1.30, 2],
  ['Asics Brasil', 'Esportes', 68, 1.31, 2],
  ['Faber-Castell Brasil', 'Papelaria', 66, 1.28, 2],
  ['Bauducco', 'Alimentos', 65, 1.26, 2],
  ['Yoki', 'Alimentos', 62, 1.21, 2],
  ['Camil', 'Alimentos', 63, 1.23, 2],
  ['M. Dias Branco', 'Alimentos', 64, 1.24, 2],
  ['3 Corações', 'Alimentos', 65, 1.27, 2],
  ['Pilão', 'Alimentos', 63, 1.23, 2],
  ['Melitta Brasil', 'Alimentos', 64, 1.24, 2],
  ['Itambé', 'Laticínios', 62, 1.21, 2],
  ['Piracanjuba', 'Laticínios', 64, 1.24, 2],
  ['Vigor', 'Laticínios', 63, 1.22, 2],
  ['Danone Brasil', 'Laticínios', 67, 1.30, 2],
  ['Kibon', 'Alimentos', 65, 1.27, 2],
  ['Hellmann’s', 'Alimentos', 64, 1.24, 2],
  ['Heinz Brasil', 'Alimentos', 66, 1.28, 2],
  ['Ypê', 'Limpeza', 64, 1.25, 2],
  ['Omo', 'Limpeza', 66, 1.28, 2],
  ['Bombril', 'Limpeza', 61, 1.19, 2],
  ['Granado Pharmácias', 'Cosméticos', 67, 1.31, 2],
  ['Phebo', 'Cosméticos', 64, 1.25, 2],
  ['Eudora', 'Cosméticos', 63, 1.23, 2],
  ['Quem Disse, Berenice?', 'Cosméticos', 62, 1.21, 2],
  ['Lojas Americanas', 'Varejo', 58, 1.14, 1],
  ['Havan', 'Varejo', 62, 1.22, 2],
  ['Fast Shop', 'Varejo Tech', 66, 1.28, 2],
  ['Kalunga', 'Papelaria & Tech', 62, 1.21, 2],
  ['Kabum!', 'Tecnologia', 64, 1.24, 2],
  ['Petz', 'Pet Shop', 62, 1.21, 2],
  ['Cobasi', 'Pet Shop', 63, 1.22, 2],
  ['Itaipava', 'Bebidas', 61, 1.20, 2],
  ['Petra', 'Bebidas', 62, 1.21, 2],
  ['Amstel Brasil', 'Bebidas', 66, 1.29, 2],
  ['Devassa', 'Bebidas', 61, 1.19, 2],
  ['Bohemia', 'Bebidas', 63, 1.23, 2],
  ['Antarctica Original', 'Bebidas', 65, 1.27, 2],
  ['Spaten Brasil', 'Bebidas', 67, 1.30, 2],
  ['Eisenbahn', 'Bebidas', 64, 1.24, 2],
  ['Matte Leão', 'Bebidas', 62, 1.22, 2],
  ['Del Valle', 'Bebidas', 63, 1.22, 2],
  ['Schweppes', 'Bebidas', 63, 1.22, 2],
  ['Johnnie Walker', 'Bebidas', 74, 1.44, 2],
  ['Smirnoff', 'Bebidas', 66, 1.28, 2],
  ['Tanqueray', 'Bebidas', 69, 1.34, 2],
  ['Bacardi Brasil', 'Bebidas', 65, 1.26, 2],
  ['Campari Brasil', 'Bebidas', 66, 1.28, 2],
  ['Cachaça 51', 'Bebidas', 60, 1.18, 2],
  ['Velho Barreiro', 'Bebidas', 58, 1.15, 2],
  ['Ypióca', 'Bebidas', 60, 1.18, 2],
];

/**
 * Tier 2 — Marcas reais regionais e médias (RJ, SP e Brasil).
 * Aparecem para escolas intermediárias e grandes.
 */
export const REGIONAL_REAL_BRANDS: Array<[string, string, number, number]> = [
  ['Supermercados Guanabara', 'Supermercados', 38, 1.02],
  ['Supermercados Mundial', 'Supermercados', 40, 1.04],
  ['Zona Sul Supermercados', 'Supermercados', 48, 1.10],
  ['Hortifruti Natural da Terra', 'Supermercados', 46, 1.08],
  ['Prezunic', 'Supermercados', 40, 1.01],
  ['SuperMarket RJ', 'Supermercados', 35, 0.96],
  ['Supermercados Bergamini', 'Supermercados', 38, 0.99],
  ['Sonda Supermercados', 'Supermercados', 42, 1.04],
  ['Hirota Food', 'Supermercados', 44, 1.06],
  ['Mambo Supermercados', 'Supermercados', 45, 1.06],
  ['St Marche', 'Supermercados', 49, 1.10],
  ['Nagumo Supermercados', 'Supermercados', 37, 0.98],
  ['Lopes Supermercados', 'Supermercados', 36, 0.97],
  ['Chama Supermercados', 'Supermercados', 34, 0.95],
  ['Andorinha Hiper Center', 'Supermercados', 40, 1.01],
  ['Trimais Supermercados', 'Supermercados', 39, 1.00],
  ['Vianense Supermercados', 'Supermercados', 34, 0.95],
  ['Inter Supermercados', 'Supermercados', 33, 0.94],
  ['Multi Market', 'Supermercados', 32, 0.93],
  ['Costazul Alimentos', 'Supermercados', 33, 0.94],
  ['Rede Economia', 'Supermercados', 31, 0.92],
  ['Oba Hortifruti', 'Supermercados', 44, 1.05],
  ['Savegnago', 'Supermercados', 41, 1.02],
  ['Covabra', 'Supermercados', 38, 0.98],
  ['Roldão Atacadista', 'Atacarejo', 40, 1.02],
  ['Tenda Atacado', 'Atacarejo', 41, 1.03],
  ['Akki Atacadista', 'Atacarejo', 38, 0.99],
  ['Spani Atacadista', 'Atacarejo', 37, 0.98],
  ['Dom Atacadista', 'Atacarejo', 38, 1.00],
  ['Apoio Mineiro', 'Atacarejo', 39, 1.00],
  ['Supermercados BH', 'Supermercados', 44, 1.06],
  ['Zaffari', 'Supermercados', 47, 1.09],
  ['Condor Super Center', 'Supermercados', 43, 1.05],
  ['Angeloni', 'Supermercados', 43, 1.04],
  ['Mateus Supermercados', 'Supermercados', 45, 1.07],
  ['Drogaria Venancio', 'Farmácias', 42, 1.04],
  ['Drogaria Crystal', 'Farmácias', 35, 0.96],
  ['Drogaria Tamoio', 'Farmácias', 38, 0.99],
  ['Drogarias Carioca', 'Farmácias', 32, 0.93],
  ['Drogaria Bifarma', 'Farmácias', 35, 0.96],
  ['Drogaria Onofre', 'Farmácias', 40, 1.01],
  ['Ultrafarma', 'Farmácias', 46, 1.08],
  ['FarMelhor', 'Farmácias', 33, 0.94],
  ['Drogaria Araujo', 'Farmácias', 45, 1.06],
  ['Panvel Farmácias', 'Farmácias', 45, 1.06],
  ['Casa & Video', 'Varejo', 43, 1.05],
  ['Le Biscuit', 'Varejo', 39, 1.00],
  ['Caçula Papelaria & Artes', 'Aviamentos & Carnaval', 42, 1.06],
  ['Armarinhos Fernando', 'Aviamentos & Carnaval', 44, 1.08],
  ['Saara Tecidos', 'Tecidos & Carnaval', 36, 0.99],
  ['25 de Março Aviamentos', 'Aviamentos & Carnaval', 36, 0.99],
  ['Niazi Chohfi', 'Tecidos & Casa', 41, 1.03],
  ['Pernambucanas', 'Varejo & Tecidos', 48, 1.09],
  ['Marisa', 'Moda', 44, 1.05],
  ['Torra Lojas', 'Moda', 39, 1.00],
  ['Caedu', 'Moda', 38, 0.99],
  ['Besni', 'Moda', 38, 0.99],
  ['Leader', 'Moda', 37, 0.97],
  ['Polo Wear', 'Moda', 42, 1.03],
  ['Hering', 'Moda', 50, 1.12],
  ['Malwee', 'Moda', 44, 1.05],
  ['Lupo', 'Moda', 48, 1.10],
  ['Zorba', 'Moda', 40, 1.01],
  ['Hope', 'Moda', 46, 1.07],
  ['Cavalera', 'Moda', 43, 1.04],
  ['Ellus', 'Moda', 46, 1.07],
  ['Colcci', 'Moda', 49, 1.11],
  ['Osklen', 'Moda', 52, 1.14],
  ['Cantão', 'Moda', 45, 1.06],
  ['Redley', 'Moda', 42, 1.03],
  ['C&C Casa e Construção', 'Construção', 43, 1.04],
  ['Telhanorte', 'Construção', 45, 1.06],
  ['Dicico', 'Construção', 40, 1.01],
  ['Sodimac Brasil', 'Construção', 47, 1.08],
  ['Amoedo', 'Construção', 41, 1.03],
  ['Chatuba Materiais', 'Construção', 38, 1.00],
  ['Joli Materiais', 'Construção', 37, 0.98],
  ['Obramax', 'Construção', 44, 1.05],
  ['Ferreira Costa', 'Construção', 44, 1.05],
  ['Cassol Centerlar', 'Construção', 42, 1.03],
  ['Habib’s', 'Alimentação', 46, 1.08],
  ['Ragazzo', 'Alimentação', 40, 1.01],
  ['Bob’s', 'Alimentação', 47, 1.09],
  ['Giraffas', 'Alimentação', 44, 1.05],
  ['Spoleto', 'Alimentação', 43, 1.04],
  ['China in Box', 'Alimentação', 44, 1.05],
  ['Gendai', 'Alimentação', 42, 1.03],
  ['Koni Store', 'Alimentação', 40, 1.01],
  ['Rei do Mate', 'Alimentação', 42, 1.03],
  ['Casa do Pão de Queijo', 'Alimentação', 43, 1.04],
  ['Bibi Sucos', 'Alimentação', 43, 1.05],
  ['Polis Sucos', 'Alimentação', 36, 0.97],
  ['Balada Mix', 'Alimentação', 41, 1.02],
  ['Madero', 'Alimentação', 49, 1.10],
  ['Jeronimo Burger', 'Alimentação', 43, 1.04],
  ['Coco Bambu', 'Alimentação', 51, 1.12],
  ['Fogo de Chão', 'Alimentação', 52, 1.13],
  ['Barbacoa', 'Alimentação', 48, 1.09],
  ['Churrascaria Palace', 'Alimentação', 45, 1.06],
  ['Confeitaria Colombo', 'Gastronomia & Cultura', 48, 1.10],
  ['Parmê', 'Alimentação', 39, 1.01],
  ['Megamatte', 'Alimentação', 38, 0.99],
  ['Geneal', 'Alimentação', 37, 0.99],
  ['Biscoito Globo', 'Alimentos & Cultura', 42, 1.06],
  ['Açaí Concept', 'Alimentação', 36, 0.97],
  ['Oakberry', 'Alimentação', 47, 1.09],
  ['Bacio di Latte', 'Alimentação', 49, 1.10],
  ['Sorvete Itália', 'Alimentação', 41, 1.03],
  ['Chiquinho Sorvetes', 'Alimentação', 43, 1.04],
  ['Diletto', 'Alimentação', 40, 1.01],
  ['Guaraná Mineiro', 'Bebidas', 35, 0.96],
  ['Guaraná Jesus', 'Bebidas', 40, 1.02],
  ['Tubaína Funada', 'Bebidas', 34, 0.95],
  ['Dolly Refrigerantes', 'Bebidas', 36, 0.97],
  ['Kuat', 'Bebidas', 43, 1.04],
  ['Guaravita', 'Bebidas', 39, 1.02],
  ['Guaraviton', 'Bebidas', 39, 1.01],
  ['Cerveja Império', 'Bebidas', 44, 1.06],
  ['Cerveja Cacildis', 'Bebidas', 42, 1.05],
  ['Cerveja Colorado', 'Bebidas', 47, 1.09],
  ['Cerveja Therezópolis', 'Bebidas', 44, 1.06],
  ['Cerveja Praya', 'Bebidas', 43, 1.05],
  ['Cerveja Baden Baden', 'Bebidas', 48, 1.10],
  ['Água Minalba', 'Bebidas', 43, 1.04],
  ['Água São Lourenço', 'Bebidas', 44, 1.05],
  ['Água Petrópolis', 'Bebidas', 39, 1.00],
  ['Água Lindoya', 'Bebidas', 38, 0.99],
  ['Água Crystal', 'Bebidas', 42, 1.03],
  ['Viação Cometa', 'Transportes', 44, 1.05],
  ['Viação 1001', 'Transportes', 44, 1.06],
  ['Viação Águia Branca', 'Transportes', 45, 1.06],
  ['Viação Itapemirim', 'Transportes', 38, 0.99],
  ['Viação Util', 'Transportes', 39, 1.00],
  ['Expresso Guanabara', 'Transportes', 43, 1.04],
  ['Buser', 'Transportes', 44, 1.05],
  ['ClickBus', 'Transportes', 42, 1.03],
  ['MetrôRio', 'Mobilidade', 48, 1.10],
  ['CCR Mobilidade', 'Mobilidade', 50, 1.12],
  ['EcoRodovias', 'Infraestrutura', 49, 1.10],
  ['SuperVia', 'Mobilidade', 39, 1.00],
  ['Light Energia', 'Energia', 45, 1.06],
  ['Enel Brasil', 'Energia', 47, 1.08],
  ['Águas do Rio', 'Saneamento', 46, 1.08],
  ['Sabesp', 'Saneamento', 50, 1.12],
  ['Naturgy', 'Energia', 46, 1.07],
  ['Comgás', 'Energia', 48, 1.09],
  ['Univeritas / UNG', 'Educação', 38, 0.99],
  ['UniCarioca', 'Educação', 36, 0.97],
  ['UVA — Veiga de Almeida', 'Educação', 41, 1.02],
  ['IBMEC', 'Educação', 49, 1.10],
  ['ESPM', 'Educação', 48, 1.09],
  ['FAAP', 'Educação', 49, 1.10],
  ['Universidade Anhembi Morumbi', 'Educação', 44, 1.05],
  ['Universidade São Judas', 'Educação', 42, 1.03],
  ['Universidade Cruzeiro do Sul', 'Educação', 43, 1.04],
  ['UNINOVE', 'Educação', 45, 1.07],
  ['FMU', 'Educação', 41, 1.02],
  ['Senac', 'Educação', 50, 1.12],
  ['Sesc', 'Cultura & Lazer', 52, 1.14],
  ['Sesi', 'Cultura & Indústria', 50, 1.12],
  ['Cultura Inglesa', 'Educação', 45, 1.06],
  ['Wizard', 'Educação', 43, 1.04],
  ['CCAA', 'Educação', 42, 1.03],
  ['CNA Idiomas', 'Educação', 41, 1.02],
  ['Fisk', 'Educação', 40, 1.01],
  ['Prevent Senior', 'Saúde', 45, 1.06],
  ['Assim Saúde', 'Saúde', 38, 0.99],
  ['NotreDame Intermédica', 'Saúde', 47, 1.08],
  ['Dasa / Sérgio Franco', 'Saúde', 48, 1.09],
  ['Fleury Medicina', 'Saúde', 52, 1.13],
  ['Hospital Sírio-Libanês', 'Saúde', 55, 1.16],
  ['Hospital Albert Einstein', 'Saúde', 56, 1.17],
  ['Dr. Consulta', 'Saúde', 43, 1.04],
  ['OdontoCompany', 'Saúde', 42, 1.03],
  ['Sorridents', 'Saúde', 40, 1.01],
  ['Óticas Carol', 'Ótica', 43, 1.04],
  ['Óticas Diniz', 'Ótica', 44, 1.05],
  ['Óticas do Povo', 'Ótica', 36, 0.98],
  ['Mercadão dos Óculos', 'Ótica', 37, 0.98],
  ['Gontijo', 'Transportes', 41, 1.02],
  ['Catarinense', 'Transportes', 41, 1.02],
  ['Rádio Tupi', 'Mídia', 43, 1.05],
  ['FM O Dia', 'Mídia', 44, 1.06],
  ['Transcontinental FM', 'Mídia', 42, 1.04],
  ['Mix FM', 'Mídia', 44, 1.05],
  ['Jovem Pan', 'Mídia', 46, 1.07],
  ['Rádio Globo', 'Mídia', 45, 1.06],
  ['BandNews FM', 'Mídia', 45, 1.06],
  ['SBT Folia', 'Mídia', 48, 1.10],
  ['Jornal O Dia', 'Mídia', 41, 1.03],
  ['Jornal Meia Hora', 'Mídia', 37, 0.99],
  ['Jornal Extra', 'Mídia', 44, 1.05],
  ['Folha de S.Paulo', 'Mídia', 50, 1.11],
  ['Estadão', 'Mídia', 50, 1.11],
  ['Lojas Cem', 'Varejo', 45, 1.06],
  ['Magazine Torra', 'Varejo', 39, 1.00],
  ['Pontofrio', 'Varejo', 46, 1.07],
  ['Colchões Ortobom', 'Móveis', 47, 1.09],
  ['Castor Colchões', 'Móveis', 42, 1.03],
  ['Tok&Stok', 'Móveis', 47, 1.08],
  ['Etna', 'Móveis', 41, 1.02],
  ['MadeiraMadeira', 'Móveis', 45, 1.06],
  ['Marabraz', 'Móveis', 42, 1.04],
  ['Móveis Simonetti', 'Móveis', 38, 0.99],
  ['Kopenhagen Franquias', 'Alimentos', 46, 1.07],
  ['Brasil Cacau', 'Alimentos', 41, 1.02],
  ['Dengo Chocolates', 'Alimentos', 47, 1.08],
  ['Havanna Brasil', 'Alimentos', 45, 1.06],
  ['Bluefit', 'Fitness', 43, 1.04],
  ['Bodytech', 'Fitness', 49, 1.10],
  ['Selfit Academias', 'Fitness', 40, 1.01],
  ['Skyfit', 'Fitness', 37, 0.98],
  ['Contemporânea Instrumentos', 'Instrumentos & Bateria', 40, 1.05],
  ['Izzo Musical', 'Instrumentos & Bateria', 39, 1.04],
  ['Gope Instrumentos', 'Instrumentos & Bateria', 41, 1.06],
  ['RMV Instrumentos', 'Instrumentos & Bateria', 36, 1.00],
  ['Timbra Top Percussion', 'Instrumentos & Bateria', 40, 1.04],
  ['Luen Instrumentos', 'Instrumentos & Bateria', 35, 0.99],
  ['King Instrumentos', 'Instrumentos & Bateria', 35, 0.99],
  ['Torelli Musical', 'Instrumentos & Bateria', 36, 1.00],
  ['Tagima', 'Instrumentos', 42, 1.03],
  ['Giannini', 'Instrumentos', 43, 1.04],
  ['Rozini', 'Instrumentos & Samba', 40, 1.04],
  ['Do Souto Cavacos', 'Instrumentos & Samba', 34, 0.98],
  ['Casa da Borracha', 'Carnaval & Barracão', 33, 0.96],
  ['Lojas Babioli', 'Tecidos & Fantasias', 34, 0.97],
  ['Plumas e Paetês Rio', 'Carnaval & Fantasias', 35, 0.98],
  ['Brilhante Aviamentos', 'Carnaval & Fantasias', 33, 0.96],
  ['Têxtil Abril', 'Tecidos', 37, 0.99],
  ['Santista Têxtil', 'Tecidos', 46, 1.07],
  ['Cedro Têxtil', 'Tecidos', 43, 1.04],
  ['Coteminas', 'Tecidos', 44, 1.05],
  ['Dohler', 'Têxtil', 44, 1.05],
  ['Karsten', 'Têxtil', 43, 1.04],
  ['Buddemeyer', 'Têxtil', 44, 1.05],
  ['Lojas Ri Happy', 'Brinquedos', 44, 1.05],
  ['PBKids', 'Brinquedos', 41, 1.02],
  ['Estrela Brinquedos', 'Brinquedos', 46, 1.07],
  ['Grow Jogos', 'Entretenimento', 42, 1.03],
  ['Multilaser', 'Tecnologia', 44, 1.05],
  ['Positivo Tecnologia', 'Tecnologia', 45, 1.06],
  ['Intelbras', 'Tecnologia', 48, 1.09],
  ['Mondial Eletro', 'Eletrodomésticos', 46, 1.07],
  ['Britânia', 'Eletrodomésticos', 45, 1.06],
  ['Philco Brasil', 'Eletrodomésticos', 46, 1.07],
  ['Arno', 'Eletrodomésticos', 47, 1.08],
  ['Walita', 'Eletrodomésticos', 45, 1.06],
  ['Oster Brasil', 'Eletrodomésticos', 46, 1.07],
  ['Cadence', 'Eletrodomésticos', 41, 1.02],
  ['Lorenzetti', 'Construção', 47, 1.08],
  ['Deca', 'Construção', 50, 1.11],
  ['Portobello', 'Construção', 49, 1.10],
  ['Eliane Revestimentos', 'Construção', 46, 1.07],
  ['Eucatex', 'Construção', 45, 1.06],
  ['Duratex / Dexco', 'Construção', 48, 1.09],
  ['Gerdau Comercial', 'Aço & Barracão', 48, 1.10],
  ['ArcelorMittal Brasil', 'Aço & Barracão', 52, 1.13],
  ['Usiminas', 'Aço & Barracão', 50, 1.11],
  ['Belgo Arames', 'Aço & Barracão', 45, 1.06],
  ['Makita Brasil', 'Ferramentas', 46, 1.07],
  ['Bosch Brasil', 'Ferramentas', 52, 1.13],
  ['Vonder', 'Ferramentas', 41, 1.02],
  ['Gedore Brasil', 'Ferramentas', 43, 1.04],
  ['Pirelli Brasil', 'Automotivo', 52, 1.13],
  ['Michelin Brasil', 'Automotivo', 52, 1.13],
  ['Goodyear Brasil', 'Automotivo', 50, 1.11],
  ['Bridgestone Brasil', 'Automotivo', 50, 1.11],
  ['Moura Baterias', 'Automotivo', 46, 1.07],
  ['Heliar', 'Automotivo', 44, 1.05],
  ['Cofap', 'Autopeças', 43, 1.04],
  ['Lubrax', 'Lubrificantes', 48, 1.09],
  ['Castrol Brasil', 'Lubrificantes', 49, 1.10],
  ['Grupo Caoa', 'Automotivo', 49, 1.10],
  ['Webmotors', 'Automotivo', 47, 1.08],
  ['Kavak Brasil', 'Automotivo', 43, 1.04],
  ['OLX Brasil', 'Classificados', 47, 1.08],
  ['QuintoAndar', 'Imobiliário', 49, 1.10],
  ['Lopes Imobiliária', 'Imobiliário', 46, 1.07],
  ['Zap Imóveis', 'Imobiliário', 45, 1.06],
  ['Sicoob', 'Cooperativa Financeira', 47, 1.08],
  ['Sicredi', 'Cooperativa Financeira', 48, 1.09],
  ['Banrisul', 'Financeiro', 46, 1.07],
  ['BRB', 'Financeiro', 47, 1.08],
  ['Banco BMG', 'Financeiro', 45, 1.06],
  ['Banco Pan', 'Financeiro', 45, 1.06],
  ['Banco Neon', 'Fintech', 44, 1.05],
  ['Banco Original', 'Fintech', 43, 1.04],
  ['Banco Daycoval', 'Financeiro', 46, 1.07],
  ['Banco Mercantil', 'Financeiro', 43, 1.04],
  ['Banco BV', 'Financeiro', 47, 1.08],
  ['Will Bank', 'Fintech', 40, 1.01],
  ['Mercado Pago', 'Fintech', 52, 1.13],
  ['Alelo', 'Benefícios', 47, 1.08],
  ['Ticket Brasil', 'Benefícios', 47, 1.08],
  ['Sodexo / Pluxee', 'Benefícios', 46, 1.07],
  ['VR Benefícios', 'Benefícios', 45, 1.06],
  ['Serasa', 'Serviços Financeiros', 48, 1.09],
  ['SPC Brasil', 'Serviços Financeiros', 44, 1.05],
  ['Mapfre Seguros', 'Seguros', 48, 1.09],
  ['Tokio Marine', 'Seguros', 49, 1.10],
  ['Allianz Brasil', 'Seguros', 51, 1.12],
  ['Azul Seguros', 'Seguros', 44, 1.05],
  ['HDI Seguros', 'Seguros', 45, 1.06],
  ['Liberty / Yelum Seguros', 'Seguros', 44, 1.05],
  ['Brasilseg', 'Seguros', 46, 1.07],
  ['Zurich Brasil', 'Seguros', 48, 1.09],
  ['Icatu Seguros', 'Seguros', 47, 1.08],
  ['Mongeral / MAG Seguros', 'Seguros', 45, 1.06],
  ['Shopping Tijuca', 'Shopping Center', 43, 1.05],
  ['NorteShopping RJ', 'Shopping Center', 44, 1.06],
  ['BarraShopping', 'Shopping Center', 50, 1.11],
  ['Madureira Shopping', 'Shopping Center', 38, 1.01],
  ['Bangu Shopping', 'Shopping Center', 38, 1.00],
  ['ParkJacarepaguá', 'Shopping Center', 42, 1.04],
  ['Plaza Shopping Niterói', 'Shopping Center', 44, 1.06],
  ['Nova América Shopping', 'Shopping Center', 42, 1.04],
  ['Shopping Grande Rio', 'Shopping Center', 38, 1.00],
  ['Caxias Shopping', 'Shopping Center', 37, 0.99],
  ['Carioca Shopping', 'Shopping Center', 38, 1.00],
  ['Ilha Plaza Shopping', 'Shopping Center', 38, 1.00],
  ['Botafogo Praia Shopping', 'Shopping Center', 43, 1.04],
  ['RioSul Shopping', 'Shopping Center', 46, 1.07],
  ['VillageMall', 'Shopping Center', 51, 1.11],
  ['Shopping Iguatemi SP', 'Shopping Center', 53, 1.14],
  ['Shopping Morumbi', 'Shopping Center', 50, 1.11],
  ['Shopping Eldorado', 'Shopping Center', 48, 1.09],
  ['Shopping Center Norte', 'Shopping Center', 46, 1.08],
  ['Shopping Anália Franco', 'Shopping Center', 47, 1.09],
  ['Shopping Metrô Tatuapé', 'Shopping Center', 42, 1.04],
  ['Shopping Metrô Itaquera', 'Shopping Center', 40, 1.02],
  ['Shopping Aricanduva', 'Shopping Center', 42, 1.04],
  ['Shopping Interlagos', 'Shopping Center', 41, 1.03],
  ['Mooca Plaza Shopping', 'Shopping Center', 43, 1.05],
  ['Bourbon Shopping SP', 'Shopping Center', 45, 1.06],
  ['Shopping Ibirapuera', 'Shopping Center', 47, 1.08],
  ['Shopping Tucuruvi', 'Shopping Center', 40, 1.02],
  ['Santana Parque Shopping', 'Shopping Center', 40, 1.02],
  ['West Plaza Shopping', 'Shopping Center', 41, 1.02],
  ['Shopping Pátio Paulista', 'Shopping Center', 45, 1.06],
  ['Shopping VillaLobos', 'Shopping Center', 47, 1.08],
  ['Shopping Penha', 'Shopping Center', 38, 1.00],
  ['Shopping Campo Limpo', 'Shopping Center', 37, 0.99],
  ['Tietê Plaza Shopping', 'Shopping Center', 41, 1.03],
];

/**
 * Tier 3 — Base real de redes, franquias, cooperativas e segmentos comerciais brasileiros
 * combinados com bairros/regiões reais do Brasil (RJ, SP e polos econômicos) e verticais reais.
 * 180 redes/marcas reais × 145 bairros/cidades reais × 2 linhas/unidades = 52.200 unidades reais.
 */
const LOCAL_REAL_CHAINS: Array<[string, string]> = [
  ['Supermercados Guanabara', 'Supermercados'],
  ['Supermercados Mundial', 'Supermercados'],
  ['Prezunic', 'Supermercados'],
  ['SuperMarket', 'Supermercados'],
  ['Multi Market', 'Supermercados'],
  ['Rede Economia', 'Supermercados'],
  ['Inter Supermercados', 'Supermercados'],
  ['Vianense', 'Supermercados'],
  ['Assaí Atacadista', 'Atacarejo'],
  ['Atacadão', 'Atacarejo'],
  ['Roldão Atacadista', 'Atacarejo'],
  ['Tenda Atacado', 'Atacarejo'],
  ['Dom Atacadista', 'Atacarejo'],
  ['Sonda Supermercados', 'Supermercados'],
  ['Hirota Food', 'Supermercados'],
  ['Nagumo', 'Supermercados'],
  ['Lopes Supermercados', 'Supermercados'],
  ['Chama Supermercados', 'Supermercados'],
  ['Bergamini', 'Supermercados'],
  ['Oba Hortifruti', 'Hortifruti'],
  ['Hortifruti Natural da Terra', 'Hortifruti'],
  ['Sacolão Saúde', 'Hortifruti'],
  ['Dia Supermercados', 'Supermercados'],
  ['Carrefour Bairro', 'Supermercados'],
  ['Extra Mercado', 'Supermercados'],
  ['Minuto Pão de Açúcar', 'Supermercados'],
  ['Oxxo', 'Conveniência'],
  ['AM/PM', 'Conveniência'],
  ['Shell Select', 'Conveniência'],
  ['BR Mania', 'Conveniência'],
  ['Posto Ipiranga', 'Combustíveis'],
  ['Posto Shell', 'Combustíveis'],
  ['Posto Petrobras', 'Combustíveis'],
  ['Posto Ale', 'Combustíveis'],
  ['Drogaria Venancio', 'Farmácias'],
  ['Drogarias Pacheco', 'Farmácias'],
  ['Drogaria São Paulo', 'Farmácias'],
  ['Drogasil', 'Farmácias'],
  ['Droga Raia', 'Farmácias'],
  ['Pague Menos', 'Farmácias'],
  ['Drogaria Tamoio', 'Farmácias'],
  ['Drogaria Crystal', 'Farmácias'],
  ['Ultrafarma Popular', 'Farmácias'],
  ['FarMelhor', 'Farmácias'],
  ['Drogaria Max', 'Farmácias'],
  ['Drogaria Legítima', 'Farmácias'],
  ['Farmais', 'Farmácias'],
  ['Drogal', 'Farmácias'],
  ['Cacau Show', 'Chocolateria'],
  ['Brasil Cacau', 'Chocolateria'],
  ['Kopenhagen', 'Chocolateria'],
  ['Casa do Pão de Queijo', 'Padaria & Café'],
  ['Rei do Mate', 'Cafeteria'],
  ['Megamatte', 'Cafeteria'],
  ['Padaria Benjamin', 'Padaria'],
  ['Padaria Bella Paulista', 'Padaria'],
  ['Padaria Cepam', 'Padaria'],
  ['Bibi Sucos', 'Lanchonete'],
  ['Bob’s', 'Fast Food'],
  ['Habib’s', 'Fast Food'],
  ['Ragazzo', 'Fast Food'],
  ['Giraffas', 'Fast Food'],
  ['Subway', 'Fast Food'],
  ['Spoleto', 'Restaurante'],
  ['China in Box', 'Restaurante'],
  ['Parmê', 'Restaurante'],
  ['Domino’s Pizza', 'Pizzaria'],
  ['Pizza Hut', 'Pizzaria'],
  ['Patroni Pizza', 'Pizzaria'],
  ['Chiquinho Sorvetes', 'Sorveteria'],
  ['Sorvete Itália', 'Sorveteria'],
  ['Bacio di Latte', 'Sorveteria'],
  ['Oakberry Açaí', 'Açaí'],
  ['Açaí Concept', 'Açaí'],
  ['The Best Açaí', 'Açaí'],
  ['Cervejaria Devassa', 'Bar & Bebidas'],
  ['Chopp Brahma Express', 'Bebidas'],
  ['Zé Delivery Ponto', 'Bebidas'],
  ['Empório da Cerveja', 'Bebidas'],
  ['Depósito Itaipava', 'Bebidas'],
  ['Smart Fit', 'Academia'],
  ['Bluefit', 'Academia'],
  ['Selfit', 'Academia'],
  ['Skyfit', 'Academia'],
  ['Panobianco Academia', 'Academia'],
  ['Bio Ritmo', 'Academia'],
  ['Bodytech', 'Academia'],
  ['Óticas Carol', 'Ótica'],
  ['Óticas Diniz', 'Ótica'],
  ['Óticas do Povo', 'Ótica'],
  ['Mercadão dos Óculos', 'Ótica'],
  ['Chilli Beans', 'Ótica & Moda'],
  ['OdontoCompany', 'Odontologia'],
  ['Sorridents', 'Odontologia'],
  ['Oral Sin', 'Odontologia'],
  ['OrthoDontic', 'Odontologia'],
  ['Dr. Consulta', 'Clínica Médica'],
  ['AmorSaúde', 'Clínica Médica'],
  ['Laboratório Sérgio Franco', 'Saúde'],
  ['Laboratório Bronstein', 'Saúde'],
  ['Laboratório Lavoisier', 'Saúde'],
  ['Laboratório Delboni', 'Saúde'],
  ['Caçula Aviamentos', 'Aviamentos'],
  ['Armarinhos Fernando', 'Aviamentos'],
  ['Casa & Video', 'Varejo'],
  ['Lojas Americanas Express', 'Varejo'],
  ['Kalunga', 'Papelaria'],
  ['Le Biscuit', 'Utilidades'],
  ['Pernambucanas', 'Varejo'],
  ['Lojas Torra', 'Moda'],
  ['Caedu', 'Moda'],
  ['Marisa', 'Moda'],
  ['Besni', 'Moda'],
  ['Hering Store', 'Moda'],
  ['Lupo Store', 'Moda'],
  ['Havaianas Loja', 'Calçados'],
  ['World Tennis', 'Calçados'],
  ['Authentic Feet', 'Calçados'],
  ['Studio Z Calçados', 'Calçados'],
  ['Clube Melissa', 'Calçados'],
  ['Constance Calçados', 'Calçados'],
  ['O Boticário Franquia', 'Cosméticos'],
  ['Natura Aqui', 'Cosméticos'],
  ['Eudora Espaço', 'Cosméticos'],
  ['Ikesaki Cosméticos', 'Cosméticos'],
  ['Sumirê Perfumaria', 'Cosméticos'],
  ['Bela Center Cosméticos', 'Cosméticos'],
  ['O Amigão', 'Utilidades'],
  ['Tedi / Miniso', 'Utilidades'],
  ['Daiso Japan', 'Utilidades'],
  ['Chatuba Materiais', 'Construção'],
  ['Amoedo', 'Construção'],
  ['Telhanorte Já', 'Construção'],
  ['C&C Construção', 'Construção'],
  ['Joli Construção', 'Construção'],
  ['Casa Show', 'Construção'],
  ['Tintas MC', 'Tintas'],
  ['Tintas Sherwin-Williams', 'Tintas'],
  ['Suvinil Center', 'Tintas'],
  ['Coral Loja', 'Tintas'],
  ['Ortobom', 'Colchões'],
  ['Castor Colchões', 'Colchões'],
  ['Marabraz', 'Móveis'],
  ['Lojas Cem', 'Móveis & Eletro'],
  ['Casas Bahia Loja', 'Móveis & Eletro'],
  ['Magalu Loja', 'Móveis & Eletro'],
  ['Fast Shop', 'Eletrônicos'],
  ['Polishop', 'Utilidades'],
  ['Petz', 'Pet Shop'],
  ['Cobasi', 'Pet Shop'],
  ['Petland', 'Pet Shop'],
  ['Pets & Cia', 'Pet Shop'],
  ['Localiza Agência', 'Locadora'],
  ['Movida Agência', 'Locadora'],
  ['Unidas Agência', 'Locadora'],
  ['Dpaschoal', 'Auto Center'],
  ['Bono Pneus', 'Auto Center'],
  ['Impacto Prime', 'Auto Center'],
  ['PneuStore Centro', 'Auto Center'],
  ['Moura Fácil', 'Autopeças'],
  ['Wizard', 'Idiomas'],
  ['CCAA', 'Idiomas'],
  ['CNA', 'Idiomas'],
  ['Fisk', 'Idiomas'],
  ['Cultura Inglesa', 'Idiomas'],
  ['Kumon', 'Educação'],
  ['Microlins', 'Educação'],
  ['Grau Técnico', 'Educação'],
  ['Estácio Polo', 'Educação'],
  ['Anhanguera Polo', 'Educação'],
  ['UNIP Polo', 'Educação'],
  ['Uniasselvi Polo', 'Educação'],
  ['CVC Agência', 'Turismo'],
  ['5àsec Lavanderia', 'Serviços'],
  ['Lavô Lavanderia', 'Serviços'],
  ['Cartório & Despachante Express', 'Serviços'],
  ['Sicoob Agência', 'Cooperativa'],
  ['Sicredi Agência', 'Cooperativa'],
  ['Lopes Imóveis', 'Imobiliária'],
  ['RE/MAX', 'Imobiliária'],
];

const REAL_BRAZIL_LOCATIONS: string[] = [
  // Rio de Janeiro & Grande Rio
  'Centro RJ', 'Tijuca', 'Vila Isabel', 'Andaraí', 'Grajaú', 'Maracanã', 'Méier', 'Madureira',
  'Oswaldo Cruz', 'Portela', 'Campinho', 'Cascadura', 'Irajá', 'Vaz Lobo', 'Vicente de Carvalho',
  'Penha', 'Olaria', 'Ramos', 'Bonsucesso', 'Higienópolis', 'Inhaúma', 'Pilares', 'Engenho de Dentro',
  'Engenho Novo', 'Piedade', 'Cachambi', 'Del Castilho', 'Maria da Graça', 'São Cristóvão', 'Estácio',
  'Catumbi', 'Rio Comprido', 'Santa Teresa', 'Lapa', 'Glória', 'Catete', 'Flamengo', 'Botafogo',
  'Humaitá', 'Copacabana', 'Ipanema', 'Leblon', 'Gávea', 'Jardim Botânico', 'Lagoa', 'Rocinha',
  'Barra da Tijuca', 'Recreio', 'Jacarepaguá', 'Taquara', 'Freguesia', 'Pechincha', 'Anil',
  'Curicica', 'Tanque', 'Praça Seca', 'Bangu', 'Padre Miguel', 'Realengo', 'Sulacap', 'Magalhães Bastos',
  'Campo Grande', 'Santa Cruz', 'Paciência', 'Guaratiba', 'Cosmos', 'Inhoaíba', 'Ilha do Governador',
  'Pavuna', 'Anchieta', 'Guadalupe', 'Ricardo de Albuquerque', 'Marechal Hermes', 'Bento Ribeiro',
  'Rocha Miranda', 'Vigário Geral', 'Acari', 'Niterói Centro', 'Icaraí', 'Fonseca', 'Barreto',
  'Cubango', 'São Gonçalo', 'Alcântara', 'Duque de Caxias', 'Nova Iguaçu', 'Nilópolis', 'Belford Roxo',
  'São João de Meriti', 'Mesquita', 'Maricá', 'Petrópolis', 'Teresópolis', 'Volta Redonda', 'Campos',
  // São Paulo & Grande SP
  'Centro SP', 'Bela Vista', 'Bixiga', 'Liberdade', 'Sé', 'República', 'Santa Cecília', 'Barra Funda',
  'Bom Retiro', 'Brás', 'Pari', 'Mooca', 'Belém', 'Tatuapé', 'Anália Franco', 'Vila Formosa',
  'Carrão', 'Penha SP', 'Vila Matilde', 'Patriarca', 'Artur Alvim', 'Itaquera', 'São Miguel Paulista',
  'Itaim Paulista', 'Guaianases', 'Cidade Tiradentes', 'Sapopemba', 'São Mateus', 'Aricanduva',
  'Vila Prudente', 'Ipiranga', 'Sacomã', 'Cursino', 'Saúde', 'Jabaquara', 'Vila Mariana', 'Paraíso',
  'Moema', 'Brooklin', 'Campo Belo', 'Santo Amaro', 'Socorro', 'Interlagos', 'Grajaú SP', 'Capão Redondo',
  'Campo Limpo', 'Morumbi', 'Butantã', 'Pinheiros', 'Vila Madalena', 'Perdizes', 'Pompéia', 'Lapa SP',
  'Leopoldina', 'Pirituba', 'Jaraguá', 'Freguesia do Ó', 'Casa Verde', 'Limão', 'Santana', 'Tucuruvi',
  'Mandaqui', 'Jaçanã', 'Tremembé', 'Vila Maria', 'Vila Guilherme', 'Vila Medeiros', 'Guarulhos',
  'Osasco', 'Santo André', 'São Bernardo', 'São Caetano', 'Diadema', 'Mauá', 'Barueri', 'Alphaville',
  'Taboão da Serra', 'Cotia', 'Mogi das Cruzes', 'Suzano', 'Campinas', 'Santos', 'São Vicente',
  'Praia Grande', 'Sorocaba', 'Ribeirão Preto', 'São José dos Campos', 'Jundiaí', 'Piracicaba',
  // Capitais e polos nacionais
  'Belo Horizonte', 'Contagem', 'Curitiba', 'Porto Alegre', 'Florianópolis', 'Salvador', 'Recife',
  'Fortaleza', 'Brasília', 'Goiânia', 'Belém PA', 'Manaus', 'Vitória', 'Vila Velha', 'Natal',
  'João Pessoa', 'Maceió', 'Aracaju', 'São Luís', 'Teresina', 'Campo Grande MS', 'Cuiabá',
  'Londrina', 'Maringá', 'Joinville', 'Blumenau', 'Caxias do Sul', 'Uberlândia', 'Juiz de Fora',
];

const UNIT_VARIANTS: Array<{ suffix: string; mult: number; minMoral: number }> = [
  { suffix: '', mult: 0.80, minMoral: 10 },
  { suffix: 'Distribuidora', mult: 0.86, minMoral: 20 },
];

export const TOTAL_SPONSOR_BRANDS: number =
  ELITE_REAL_BRANDS.length +
  REGIONAL_REAL_BRANDS.length +
  LOCAL_REAL_CHAINS.length * REAL_BRAZIL_LOCATIONS.length * UNIT_VARIANTS.length;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Calcula a moral/atratividade comercial (0..100) da escola combinando prestígio,
 * comunidade, influência política, tamanho da quadra e peso do grupo.
 */
export function getSchoolCommercialMoral(school: School, division: Division): number {
  const quadraLvl = school.infrastructure?.quadraLevel ?? 1;
  const socioLvl = school.infrastructure?.socioTorcedorLevel ?? 0;
  const divBonus =
    division.tier === 1 ? 14 : division.tier === 2 ? 4 : division.tier === 3 ? -6 : -14;
  const raw =
    school.prestige * 0.52 +
    school.community * 0.24 +
    (school.politicalInfluence ?? 50) * 0.14 +
    quadraLvl * 2.2 +
    socioLvl * 1.4 +
    divBonus;
  return Math.max(5, Math.min(100, Math.round(raw)));
}

function buildLocalBrand(index: number, city: 'RJ' | 'SP'): SponsorBrandEntry {
  const totalLocs = REAL_BRAZIL_LOCATIONS.length;
  const totalChains = LOCAL_REAL_CHAINS.length;
  const variantIdx = Math.floor(index / (totalChains * totalLocs)) % UNIT_VARIANTS.length;
  const chainIdx = index % totalChains;
  // Prioriza bairros da própria cidade (70% chance) para soar autêntico
  let locIdx = Math.floor(index / totalChains) % totalLocs;
  if (index % 10 < 7) {
    if (city === 'RJ') {
      locIdx = locIdx % 94; // índices RJ
    } else {
      locIdx = 94 + (locIdx % 90); // índices SP
    }
  }
  const [chain, sector] = LOCAL_REAL_CHAINS[chainIdx];
  const loc = REAL_BRAZIL_LOCATIONS[locIdx];
  const variant = UNIT_VARIANTS[variantIdx];
  const name = variant.suffix ? `${chain} ${variant.suffix} — ${loc}` : `${chain} — ${loc}`;
  return {
    name,
    sector,
    tier: 'local',
    minMoral: variant.minMoral,
    multiplier: variant.mult,
    maxTermYears: 1 + (index % 2),
  };
}

/**
 * Retorna uma seleção determinística de marcas reais compatíveis com o grupo e a moral da escola.
 * - Escolas grandes (Grupo Especial / moral alta) recebem marcas famosas Tier 1 (Elite) + Tier 2.
 * - Escolas intermediárias recebem Tier 2 (Regionais) + Tier 3 (Locais) e eventualmente Tier 1 se moral >= 78.
 * - Escolas pequenas/grupos de acesso e bairros recebem Tier 3 (Locais) e poucas Tier 2.
 */
export function pickSponsorBrandsForSchool(
  school: School,
  division: Division,
  year: number,
  seed: number,
  count: number,
  excludeNames: Set<string> = new Set()
): SponsorBrandEntry[] {
  const moral = getSchoolCommercialMoral(school, division);
  const baseHash = hashStr(`${school.id}:${division.id}:${year}:${seed}`);
  const picked: SponsorBrandEntry[] = [];
  const used = new Set<string>(excludeNames);

  const tryPush = (entry: SponsorBrandEntry) => {
    if (picked.length >= count || used.has(entry.name)) return;
    used.add(entry.name);
    picked.push(entry);
  };

  // Quantidade alvo por tier conforme grupo + moral
  const eliteEligible =
    (division.tier === 1 && moral >= 66) || (division.tier === 2 && moral >= 78);
  const eliteQuota = eliteEligible
    ? division.tier === 1 && moral >= 82
      ? Math.min(count, Math.ceil(count * 0.65))
      : division.tier === 1
        ? Math.min(count, Math.ceil(count * 0.45))
        : Math.min(count, 2)
    : 0;

  const regionalEligible = division.tier <= 2 || moral >= 42;
  const regionalQuota = regionalEligible
    ? division.tier <= 2
      ? Math.max(1, Math.ceil((count - eliteQuota) * 0.7))
      : moral >= 56
        ? Math.ceil(count * 0.5)
        : Math.ceil(count * 0.3)
    : 0;

  // 1. Marcas Elite (famosas)
  if (eliteQuota > 0) {
    const eligibleElite = ELITE_REAL_BRANDS.filter((b) => moral + 8 >= b[2]);
    const len = eligibleElite.length;
    if (len > 0) {
      for (let i = 0; i < len && picked.length < eliteQuota; i++) {
        const idx = (baseHash + i * 31) % len;
        const [name, sector, minMoral, multiplier, maxTermYears] = eligibleElite[idx];
        tryPush({ name, sector, tier: 'elite', minMoral, multiplier, maxTermYears });
      }
    }
  }

  // 2. Marcas Regionais reais
  const targetAfterRegional = Math.min(count, picked.length + regionalQuota);
  if (regionalQuota > 0) {
    const eligibleReg = REGIONAL_REAL_BRANDS.filter((b) => moral + 12 >= b[2]);
    const len = eligibleReg.length;
    if (len > 0) {
      for (let i = 0; i < len && picked.length < targetAfterRegional; i++) {
        const idx = (baseHash * 7 + i * 47) % len;
        const [name, sector, minMoral, multiplier] = eligibleReg[idx];
        tryPush({
          name,
          sector,
          tier: 'regional',
          minMoral,
          multiplier,
          maxTermYears: idx % 3 === 0 ? 3 : 2,
        });
      }
    }
  }

  // 3. Unidades / Franquias / Comércio real local (50.000+ combinações)
  const localPoolSize =
    LOCAL_REAL_CHAINS.length * REAL_BRAZIL_LOCATIONS.length * UNIT_VARIANTS.length;
  for (let i = 0; i < 40 && picked.length < count; i++) {
    const idx = (baseHash + i * 7919) % localPoolSize;
    tryPush(buildLocalBrand(idx, school.city));
  }

  return picked;
}

/**
 * Busca marcas reais no catálogo por termo de pesquisa (filtradas pelo porte da escola).
 */
export function searchSponsorBrands(
  query: string,
  school: School,
  division: Division,
  limit = 12
): SponsorBrandEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const moral = getSchoolCommercialMoral(school, division);
  const results: SponsorBrandEntry[] = [];
  const canSeeElite = (division.tier === 1 && moral >= 60) || (division.tier === 2 && moral >= 74);

  if (canSeeElite) {
    for (const [name, sector, minMoral, multiplier, maxTermYears] of ELITE_REAL_BRANDS) {
      if (results.length >= limit) break;
      if (name.toLowerCase().includes(q) || sector.toLowerCase().includes(q)) {
        results.push({ name, sector, tier: 'elite', minMoral, multiplier, maxTermYears });
      }
    }
  }

  if (results.length < limit) {
    for (const [name, sector, minMoral, multiplier] of REGIONAL_REAL_BRANDS) {
      if (results.length >= limit) break;
      if (moral + 15 >= minMoral && (name.toLowerCase().includes(q) || sector.toLowerCase().includes(q))) {
        results.push({ name, sector, tier: 'regional', minMoral, multiplier, maxTermYears: 2 });
      }
    }
  }

  if (results.length < limit) {
    const locs =
      school.city === 'RJ' ? REAL_BRAZIL_LOCATIONS.slice(0, 94) : REAL_BRAZIL_LOCATIONS.slice(94, 184);
    for (const [chain, sector] of LOCAL_REAL_CHAINS) {
      if (results.length >= limit) break;
      if (chain.toLowerCase().includes(q) || sector.toLowerCase().includes(q)) {
        const loc = locs[hashStr(`${school.id}:${chain}`) % locs.length];
        results.push({
          name: `${chain} — ${loc}`,
          sector,
          tier: 'local',
          minMoral: 10,
          multiplier: 0.82,
          maxTermYears: 2,
        });
      }
    }
  }

  return results;
}

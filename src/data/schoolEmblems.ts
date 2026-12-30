/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Mapeamento oficial dos emblemas locais enviados em /public/assets/aistudio/
 * para todas as agremiações correspondentes do Rio de Janeiro e de São Paulo.
 * As escolas sem arquivo local correspondente continuam usando o resolvedor da Wikipédia
 * e o brasão heráldico SVG como fallback automático no componente SchoolCrest.
 */
export const LOCAL_SCHOOL_EMBLEMS: Record<string, string> = {
  // ========================= RIO DE JANEIRO (48 emblemas locais) =========================
  // Grupo Especial
  rj_viradouro: '/assets/aistudio/15-viradouro_295c1e49.png',
  rj_beija_flor: '/assets/aistudio/05-beijaflor_022da161.png',
  rj_vila_isabel: '/assets/aistudio/08-vilaisabel_8b252474.png',
  rj_salgueiro: '/assets/aistudio/04-salgueiro_f6f0a8b7.png',
  rj_imperatriz: '/assets/aistudio/06-impratriz_3f970636.png',
  rj_mangueira: '/assets/aistudio/01-manguira_bra_822a7487.png',
  rj_unidos_tijuca: '/assets/aistudio/02-unidostijuca_07937f25.png',
  rj_grande_rio: '/assets/aistudio/07-granderio_43041ef6.png',
  rj_tuiuti: '/assets/aistudio/13-tuiuti_a8403b20.png',
  rj_portela: '/assets/aistudio/03-portela_d40aeb89.png',
  rj_mocidade: '/assets/aistudio/10-mocidade_0bffad62.png',
  rj_uniao_marica: '/assets/aistudio/47-marica_4ed112de.png',

  // Série Ouro
  rj_niteroi: '/assets/aistudio/images__1__58ab7260.jpeg',
  rj_upm: '/assets/aistudio/14-padremiguel_07da38f3.png',
  rj_imperio_serrano: '/assets/aistudio/16-imperioserrano_6c9eba09.png',
  rj_estacio: '/assets/aistudio/12-estacio_5e2365ff.png',
  rj_porto_pedra: '/assets/aistudio/17-portodapedra_bd267217.png',
  rj_uniao_ilha: '/assets/aistudio/11-uniaodailh_bd2f5525.png',
  rj_sao_clemente: '/assets/aistudio/09-saoclemnte_965bfa5b.png',
  rj_inocentes: '/assets/aistudio/21-inocentes_dd4a1391.png',
  rj_vigario_geral: '/assets/aistudio/57-vigariogeral_11182736.png',
  rj_arranco: '/assets/aistudio/41-arranco_f1f01c2c.png',
  rj_em_cima_hora: '/assets/aistudio/30-emcimadahora_15b9fc7a.png',
  rj_unidos_bangu: '/assets/aistudio/32-unidosdebangu_75b3c7a8.png',
  rj_parque_acari: '/assets/aistudio/logo358_c1bd21d9.jpg',
  rj_botafogo_sc: '/assets/aistudio/147-botafogosamba_df87842a.png',
  rj_tradicao: '/assets/aistudio/28-tradicao_e6236ba3.png',

  // Série Prata / Bronze / Avaliação (Intendente Magalhães — SUPERLIGA)
  rj_imperio_tijuca: '/assets/aistudio/19-imperiodatjuca_c5249db4.png',
  rj_caprichosos: '/assets/aistudio/26-caprchosos_1273cac2.png',
  rj_renascer: '/assets/aistudio/20-renascer_903ac351.png',
  rj_santa_cruz: '/assets/aistudio/24-santacruz_7f4603a8.png',
  rj_cubango: '/assets/aistudio/18-cubango_5c6cdd3a.png',
  rj_alegria_zs: '/assets/aistudio/images_c05aa10e.png',
  rj_lins_imperial: '/assets/aistudio/49-linsimperial_9c19e349.png',
  rj_sereno: '/assets/aistudio/48-sereno_729139b8.png',
  rj_rocinha: '/assets/aistudio/25-rocinha_16fa07dc.png',
  rj_jacarezinho: '/assets/aistudio/34-jacarezinho_72d4c84f.png',
  rj_leao_ni: '/assets/aistudio/29-leaoniguacu_92dcae1d.png',
  rj_feitico_carioca: '/assets/aistudio/153-feiticocarioca_6fdc15ed.png',
  rj_chatuba: '/assets/aistudio/59-chatuba_77e9c626.png',
  rj_gato_bonsucesso: '/assets/aistudio/72-gatodebon_eff17026.png',
  rj_arame_ricardo: '/assets/aistudio/31-aramedericardo_956047d5.png',
  rj_bangay: '/assets/aistudio/53-dende_14045d8d.png',
  rj_unidos_cosmos: '/assets/aistudio/62-unidosdecosmo_2d0fcdb5.png',
  rj_rosa_ouro: '/assets/aistudio/55-rosadeouro_3420f401.png',
  rj_coroado: '/assets/aistudio/44-coroajacare_87a32fc5.png',
  rj_dificil_nome: '/assets/aistudio/61-dificileonome_6d846d9c.png',
  rj_novo_imperio: '/assets/aistudio/52-ciadedededeus_66a9abcf.png',
  rj_unidos_lucas: '/assets/aistudio/40-lucas_ce1a82b6.png',
  rj_vizinha_faladeira: '/assets/aistudio/43-vizinha_2956cea4.png',
  rj_engenho_rainha: '/assets/aistudio/38engenhodarainh_f2142fbc.png',
  rj_uniao_jacarepagua: '/assets/aistudio/39-uniaodejacare_49f2cb11.png',
  rj_unidos_vargens: '/assets/aistudio/42unidosdasvargens_027a3840.png',
  rj_santa_marta: '/assets/aistudio/33-santamarta_7f42812f.png',
  rj_arrastao_cascadura: '/assets/aistudio/45-arrastao_5318c03b.png',
  rj_unidos_ponte: '/assets/aistudio/35-ponte_8f1af110.png',
  rj_cabucu: '/assets/aistudio/37-cabucu_cf00d77f.png',
  rj_abolicao: '/assets/aistudio/54-aboli_ao_3a6c411e.png',
  rj_flor_da_mina: '/assets/aistudio/56-flordamina_627a1c93.png',
  rj_boi_da_ilha: '/assets/aistudio/66-boidailha_4cf5f0e7.png',
  rj_vila_kennedy: '/assets/aistudio/50-vilakenned_63013e38.png',
  rj_vicente_carvalho: '/assets/aistudio/68-vicente_20679b54.png',
  rj_vila_santa_tereza: '/assets/aistudio/51-santateresa_2def7dec.png',
  rj_unidos_manguinhos: '/assets/aistudio/70-unidosdemanguinhos_163d3fba.png',

  // ========================= SÃO PAULO (41 emblemas locais) =========================
  // Grupo Especial
  sp_mocidade_alegre: '/assets/aistudio/74-mocidade_alegre_73964736.png',
  sp_dragoes_real: '/assets/aistudio/77-dragoes-1_486bb89e.png',
  sp_tatuape: '/assets/aistudio/84-tatuape-1_e8eed29b.png',
  sp_gavioes: '/assets/aistudio/81-gavioes_57aeddd1.png',
  sp_imperio_cv: '/assets/aistudio/80-imperio_de_casa_6ecdece4.png',
  sp_vai_vai: '/assets/aistudio/73-vaivai_fbfc3947.png',
  sp_tucuruvi: '/assets/aistudio/78-tucuruvi-1_cf6be274.png',
  sp_tom_maior: '/assets/aistudio/88-tommaior_5553c5fc.png',
  sp_barroca: '/assets/aistudio/92-barroca_ecf49375.png',
  sp_camisa_verde: '/assets/aistudio/139-Camisaverde_bdb25499.png',
  sp_estrela_milenio: '/assets/aistudio/97-terceiro_milenio_cd3fea38.png',
  sp_mocidade_mooca: '/assets/aistudio/95-mocidade_u.do_mooca_5ba6c0e1.png',
  sp_colorado: '/assets/aistudio/93-colorado_20a400d5.png',
  sp_perola_negra: '/assets/aistudio/86-perola_negra_cbb29f07.png',

  // Grupo de Acesso 1
  sp_mancha_verde: '/assets/aistudio/87-mancha-1_dbfe0fe4.png',
  sp_rosas_ouro: '/assets/aistudio/75-rosasde_uro_29d566bf.png',
  sp_aguia_ouro: '/assets/aistudio/76-aguiade_ouro-1_02f9b89f.png',
  sp_vila_maria: '/assets/aistudio/82-vilamaria_0aa1ba86.png',
  sp_independente: '/assets/aistudio/91-tricolor_independente_9bed90fa.png',
  sp_nene: '/assets/aistudio/79-nene1_9ce02780.png',
  sp_x9_paulistana: '/assets/aistudio/83-x9_paulistana-1_dc106855.png',
  sp_dom_bosco: '/assets/aistudio/103-dombosco_f5ce246c.png',
  sp_peruche: '/assets/aistudio/85-Peruche_44d25649.png',
  sp_torcida_jovem: '/assets/aistudio/96-Torcida_Jovem_d03451d1.png',

  // Grupo de Acesso 2
  sp_morro_cv: '/assets/aistudio/89-casaverde__8623fce0.png',
  sp_imperador_ipiranga: '/assets/aistudio/90-imperador_9b716658.png',
  sp_camisa_12: '/assets/aistudio/95-camisa12_a3e0efff.png',
  sp_uirapuru: '/assets/aistudio/102-uirapuru_da_mooca_a1727f29.png',
  sp_cidade_lider: '/assets/aistudio/100primeiradalider_84f57d36.png',
  sp_amizade_zl: '/assets/aistudio/105-amizade_da_z.leste_fe330914.png',
  sp_imperatriz_pauliceia: '/assets/aistudio/images__2__e931b023.jpeg',
  sp_brinco_marquesa: '/assets/aistudio/94brinco-150x150_f3782c01.png',

  // UESP — Especial de Bairros & Acessos de Bairros
  sp_leandro_itaquera: '/assets/aistudio/94-leandro_278c6653.png',
  sp_unidos_sao_miguel: '/assets/aistudio/105unidosdesaomiguel-150x150_5bcf29ef.png',
  sp_sapopemba: '/assets/aistudio/96-combinados-150x150_1762fa24.png',
  sp_santa_barbara: '/assets/aistudio/100-stabarbara_059e151d.png',
  sp_lavapes: '/assets/aistudio/141-lavapes_4b4768b6.png',
  sp_raizes_samba: '/assets/aistudio/raizes_do_samba_5fffed63.png',
  sp_uniao_imperial: '/assets/aistudio/99-imperial_df731367.png',
  sp_sao_jorge: '/assets/aistudio/92-academicosdesaojorge_4a203ed0.png',
  sp_flor_dalila: '/assets/aistudio/97-flordeviladalila_619c3aa1.png',
  sp_prova_fogo: '/assets/aistudio/101-provade_fogo_673037eb.png',
  sp_imperio_lapeano: '/assets/aistudio/107imperiolapeano_a9ff0a84.png',
  sp_so_vou: '/assets/aistudio/images__5__d0e53c25.jpeg',
  sp_unidos_sao_lucas: '/assets/aistudio/101-saolucas_e0aed218.png',
  sp_tradicao_albertinense: '/assets/aistudio/102-tradicaoalbertinense_391aa961.png',
  sp_uniao_ind_zs: '/assets/aistudio/104-uniaoindzonasul-150x150_8b2df6ca.png',
  sp_boemios_vila: '/assets/aistudio/93-boemiosdavila_1100a410.png',
  sp_flor_de_liz: '/assets/aistudio/98-Flor_de_Liz_fbff2d58.png',
  sp_vale_encantado: '/assets/aistudio/106valeencantado_244b3aaf.png',
  sp_primeira_aclimacao: '/assets/aistudio/images__3__c791414c.jpeg',
  sp_uniao_vila_albertina: '/assets/aistudio/103-uniaodevilaalbertina_0849fbde.png',
  sp_imperatriz_sul: '/assets/aistudio/98-imperatrizdasul_a764021d.png',
  sp_paulistano_gloria: '/assets/aistudio/images__4__59b92a8f.jpeg',
  sp_leoes_zona_oeste: '/assets/aistudio/images__6__2f4aa0f4.jpeg',
};

export function getLocalSchoolEmblemUrl(schoolId: string): string | null {
  const raw = LOCAL_SCHOOL_EMBLEMS[schoolId];
  if (!raw) return null;
  return raw.startsWith('/') ? `.${raw}` : raw;
}

/**
 * Mapeamento completo de títulos oficiais na Wikipédia em português (pt.wikipedia.org)
 * para TODAS as 103 agremiações de todos os grupos do Rio de Janeiro e de São Paulo.
 * Inclui busca inteligente em cache na API MediaWiki caso o resumo não retorne thumbnail,
 * com fallback heráldico SVG automático no componente SchoolCrest.
 */
export const WIKIPEDIA_EMBLEM_PAGES: Record<string, string> = {
  // ========================= RIO DE JANEIRO (53 escolas) =========================
  // Grupo Especial
  rj_viradouro: 'Unidos_do_Viradouro',
  rj_beija_flor: 'Beija-Flor_(escola_de_samba)',
  rj_vila_isabel: 'Unidos_de_Vila_Isabel',
  rj_salgueiro: 'Acadêmicos_do_Salgueiro',
  rj_imperatriz: 'Imperatriz_Leopoldinense',
  rj_mangueira: 'Estação_Primeira_de_Mangueira',
  rj_unidos_tijuca: 'Unidos_da_Tijuca',
  rj_grande_rio: 'Acadêmicos_do_Grande_Rio',
  rj_tuiuti: 'Paraíso_do_Tuiuti',
  rj_portela: 'Portela_(escola_de_samba)',
  rj_mocidade: 'Mocidade_Independente_de_Padre_Miguel',
  rj_uniao_marica: 'União_de_Maricá',

  // Série Ouro
  rj_niteroi: 'Acadêmicos_de_Niterói',
  rj_upm: 'Unidos_de_Padre_Miguel',
  rj_imperio_serrano: 'Império_Serrano',
  rj_estacio: 'Estácio_de_Sá_(escola_de_samba)',
  rj_porto_pedra: 'Unidos_do_Porto_da_Pedra',
  rj_uniao_ilha: 'União_da_Ilha_do_Governador',
  rj_sao_clemente: 'São_Clemente_(escola_de_samba)',
  rj_inocentes: 'Inocentes_de_Belford_Roxo',
  rj_vigario_geral: 'Acadêmicos_de_Vigário_Geral',
  rj_arranco: 'Arranco',
  rj_em_cima_hora: 'Em_Cima_da_Hora_(escola_de_samba)',
  rj_unidos_bangu: 'Unidos_de_Bangu',
  rj_parque_acari: 'União_de_Parque_Acari',
  rj_botafogo_sc: 'Botafogo_Samba_Clube',
  rj_tradicao: 'Tradição_(escola_de_samba)',

  // Série Prata / Bronze / Avaliação (Intendente Magalhães — SUPERLIGA)
  rj_imperio_tijuca: 'Império_da_Tijuca',
  rj_caprichosos: 'Caprichosos_de_Pilares',
  rj_renascer: 'Renascer_de_Jacarepaguá',
  rj_santa_cruz: 'Acadêmicos_de_Santa_Cruz',
  rj_cubango: 'Acadêmicos_do_Cubango',
  rj_alegria_zs: 'Alegria_de_Copacabana',
  rj_lins_imperial: 'Lins_Imperial',
  rj_sereno: 'Sereno_de_Campo_Grande',
  rj_rocinha: 'Acadêmicos_da_Rocinha',
  rj_jacarezinho: 'Unidos_do_Jacarezinho',
  rj_leao_ni: 'Leão_de_Nova_Iguaçu',
  rj_feitico_carioca: 'Feitiço_Carioca',
  rj_imperio_ni: 'Império_de_Nova_Iguaçu',
  rj_chatuba: 'Chatuba_de_Mesquita',
  rj_gato_bonsucesso: 'Gato_de_Bonsucesso',
  rj_arame_ricardo: 'Arame_de_Ricardo',
  rj_imperio_ricardense: 'Império_Ricardense',
  rj_bangay: 'Acadêmicos_do_Dendê',
  rj_unidos_cosmos: 'Unidos_de_Cosmos',
  rj_peixe: 'Acadêmicos_do_Peixe',
  rj_rosa_ouro: 'Rosa_de_Ouro_(escola_de_samba_do_Rio_de_Janeiro)',
  rj_coroado: 'Coroado_de_Jacarepaguá',
  rj_cabral: 'Unidos_do_Cabral',
  rj_delirio_zo: 'Delírio_da_Zona_Oeste',
  rj_dificil_nome: 'Difícil_é_o_Nome',
  rj_novo_imperio: 'Mocidade_Unida_da_Cidade_de_Deus',
  rj_unidos_lucas: 'Unidos_de_Lucas',
  rj_vizinha_faladeira: 'Vizinha_Faladeira',
  rj_engenho_rainha: 'Acadêmicos_do_Engenho_da_Rainha',
  rj_uniao_jacarepagua: 'União_de_Jacarepaguá',
  rj_unidos_vargens: 'Unidos_das_Vargens',
  rj_santa_marta: 'Mocidade_Unida_do_Santa_Marta',
  rj_arrastao_cascadura: 'Arrastão_de_Cascadura',
  rj_unidos_ponte: 'Unidos_da_Ponte',
  rj_cabucu: 'Unidos_do_Cabuçu',
  rj_abolicao: 'Acadêmicos_da_Abolição',
  rj_flor_da_mina: 'Flor_da_Mina_do_Andaraí',
  rj_boi_da_ilha: 'Boi_da_Ilha_do_Governador',
  rj_vila_kennedy: 'Unidos_da_Vila_Kennedy',
  rj_vicente_carvalho: 'Mocidade_de_Vicente_de_Carvalho',
  rj_vila_santa_tereza: 'Unidos_da_Vila_Santa_Tereza',
  rj_unidos_manguinhos: 'Unidos_de_Manguinhos',

  // ========================= SÃO PAULO (50 escolas) =========================
  // Grupo Especial
  sp_mocidade_alegre: 'Mocidade_Alegre',
  sp_dragoes_real: 'Dragões_da_Real',
  sp_tatuape: 'Acadêmicos_do_Tatuapé',
  sp_gavioes: 'Gaviões_da_Fiel',
  sp_imperio_cv: 'Império_de_Casa_Verde',
  sp_vai_vai: 'Vai-Vai',
  sp_tucuruvi: 'Acadêmicos_do_Tucuruvi',
  sp_tom_maior: 'Tom_Maior',
  sp_barroca: 'Barroca_Zona_Sul',
  sp_camisa_verde: 'Camisa_Verde_e_Branco',
  sp_estrela_milenio: 'Estrela_do_Terceiro_Milênio',
  sp_mocidade_mooca: 'Mocidade_Unida_da_Mooca',
  sp_colorado: 'Colorado_do_Brás',
  sp_perola_negra: 'Pérola_Negra_(escola_de_samba)',

  // Grupo de Acesso 1
  sp_mancha_verde: 'Mancha_Verde',
  sp_rosas_ouro: 'Sociedade_Rosas_de_Ouro',
  sp_aguia_ouro: 'Águia_de_Ouro',
  sp_vila_maria: 'Unidos_de_Vila_Maria',
  sp_independente: 'Independente_Tricolor',
  sp_nene: 'Nenê_de_Vila_Matilde',
  sp_x9_paulistana: 'X-9_Paulistana',
  sp_dom_bosco: 'Dom_Bosco_de_Itaquera',

  // Grupo de Acesso 2
  sp_peruche: 'Unidos_do_Peruche',
  sp_torcida_jovem: 'Torcida_Jovem_(escola_de_samba)',
  sp_morro_cv: 'Morro_da_Casa_Verde',
  sp_imperador_ipiranga: 'Imperador_do_Ipiranga',
  sp_camisa_12: 'Camisa_12',
  sp_uirapuru: 'Uirapuru_da_Mooca',
  sp_cidade_lider: 'Primeira_da_Cidade_Líder',
  sp_amizade_zl: 'Amizade_Zona_Leste',
  sp_imperatriz_pauliceia: 'Imperatriz_da_Paulicéia',
  sp_brinco_marquesa: 'Brinco_da_Marquesa',

  // UESP — Especial de Bairros & Acessos de Bairros
  sp_leandro_itaquera: 'Leandro_de_Itaquera',
  sp_unidos_sao_miguel: 'Unidos_de_São_Miguel',
  sp_sapopemba: 'Combinados_de_Sapopemba',
  sp_santa_barbara: 'Unidos_de_Santa_Bárbara',
  sp_lavapes: 'Lavapés_(escola_de_samba)',
  sp_raizes_samba: 'Raízes_do_Samba',
  sp_uniao_imperial: 'União_Imperial_(São_Paulo)',
  sp_sao_jorge: 'Acadêmicos_de_São_Jorge',
  sp_flor_dalila: 'Flor_de_Vila_Dalila',
  sp_prova_fogo: 'Prova_de_Fogo_(escola_de_samba)',
  sp_oba_oba: 'Filhos_da_Santa',
  sp_dragoes_alpina: 'Dragões_de_Vila_Alpina',
  sp_passo_ouro: 'Passo_de_Ouro',
  sp_principe_negro: 'Príncipe_Negro_(escola_de_samba)',
  sp_imperio_lapeano: 'Império_Lapeano',
  sp_folha_azul: 'Folha_Azul_dos_Marujos',
  sp_estacao_invernada: 'Estação_Invernada',
  sp_so_vou: 'Só_Vou_Se_Você_For',
  sp_unidos_sao_lucas: 'Unidos_de_São_Lucas',
  sp_tradicao_albertinense: 'Tradição_Albertinense',
  sp_uniao_ind_zs: 'União_Independente_da_Zona_Sul',
  sp_boemios_vila: 'Boêmios_da_Vila',
  sp_flor_de_liz: 'Flor_de_Liz_da_Zona_Sul',
  sp_vale_encantado: 'Vale_Encantado_(escola_de_samba)',
  sp_uniao_vila_albertina: 'União_de_Vila_Albertina',
  sp_imperatriz_sul: 'Imperatriz_da_Sul',
  sp_unidos_guaianases: 'Unidos_de_Guaianases',
  sp_mocidade_robruense: 'Mocidade_Robruense',
  sp_academicos_butanta: 'Acadêmicos_do_Butantã',
  sp_explosao_zn: 'Explosão_da_Zona_Norte',
  sp_imperio_real: 'Império_Real',
  sp_filhos_zaire: 'Filhos_do_Zaire',
  sp_dragoes_sao_miguel: 'Dragões_de_São_Miguel',
  sp_cabecoes_vp: 'Cabeções_de_Vila_Prudente',
  sp_academicos_ipiranga: 'Acadêmicos_do_Ipiranga',
  sp_unidos_jacana: 'Unidos_do_Jaçanã',
  sp_tup: 'Torcida_Uniformizada_do_Palmeiras_(escola_de_samba)',
  sp_iracema: 'Iracema_Meu_Grande_Amor',
  sp_saudosa_maloca: 'Saudosa_Maloca_(escola_de_samba)',
  sp_em_cima_hora_sp: 'Em_Cima_da_Hora_Paulistana',
  sp_unidos_vila_laura: 'Unidos_de_Vila_Laura',
  sp_primeira_aclimacao: 'Primeira_da_Aclimação',
  sp_malungos: 'Malungos_Independente',
  sp_imperio_vila_nova: 'Império_do_Samba_da_Vila_Nova',
  sp_os_bambas: 'Os_Bambas',
  sp_cacique_parque: 'Cacique_do_Parque',
  sp_estacao_luz: 'Estação_Luz',
  sp_unidos_vila_carrao: 'Unidos_de_Vila_Carrão',
  sp_academicos_jaragua: 'Acadêmicos_do_Jaraguá',
  sp_paulistano_gloria: 'Paulistanos_da_Glória',
  sp_unidos_vila_prudente: 'Unidos_de_Vila_Prudente',
  sp_mocidade_amazonense: 'Mocidade_Amazonense',
  sp_leoes_zona_oeste: 'Leões_da_Zona_Oeste',
};

const STORAGE_KEY = 'apoteose_wiki_emblem_cache_v3';
const memoryCache = new Map<string, string | null>();
const inflight = new Map<string, Promise<string | null>>();

let storageLoaded = false;

function loadStorageCache() {
  if (storageLoaded || typeof window === 'undefined') return;
  storageLoaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string | null>;
    for (const [k, v] of Object.entries(parsed)) {
      memoryCache.set(k, v);
    }
  } catch {
    // ignore storage errors
  }
}

function persistStorageCache() {
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, string | null> = {};
    for (const [k, v] of memoryCache.entries()) {
      obj[k] = v;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore quota errors
  }
}

export function getCachedSchoolEmblemUrl(schoolId: string): string | null | undefined {
  loadStorageCache();
  return memoryCache.get(schoolId);
}

export function clearCachedSchoolEmblem(schoolId?: string): void {
  loadStorageCache();
  if (schoolId) {
    memoryCache.delete(schoolId);
    inflight.delete(schoolId);
  } else {
    memoryCache.clear();
    inflight.clear();
  }
  persistStorageCache();
}

const EXCLUDED_WIKI_IMAGE_RE =
  /commons-logo|wiki(pedia|source|quote|news|data|books|versity)|ambox|question_book|edit-clear|padlock|disambig|crystal_clear|nuvola_|gnome-|gtk-|flag_of_|bandeira_do_brasil|bandeira_do_estado|bandeira_da_cidade|brasao_do_rio|brasao_de_sao_paulo|mapa_|map_of|symbol_|icon_|magnifying_glass|speaker_icon|sound-icon|medal|trophy|star_full|gold_medal|silver_medal|bronze_medal|OOjs_UI|red_pog|blue_pog|increase|decrease|steady|arrow|check_mark|x_mark|p_vip|portal|folder|stub|lupa|camera|copyright|fair_use|text_document|book_hexagon/i;

const PRIORITY_EMBLEM_RE =
  /emblem|bras[aã]o|escud|logo|pavil|bandeir|s[ií]mbol|ins[ií]gn|marca|crest|shield|coroa|[aá]guia/i;

const IMAGE_EXT_RE = /\.(png|jpe?g|svg|webp)$/i;

function scoreImageFilename(fileTitle: string, hintTokens: string[]): number {
  const name = fileTitle.replace(/^Ficheiro:|^Arquivo:|^File:/i, '');
  if (!IMAGE_EXT_RE.test(name)) return -1000;
  if (EXCLUDED_WIKI_IMAGE_RE.test(name)) return -1000;
  let score = 0;
  const lower = name.toLowerCase();
  if (PRIORITY_EMBLEM_RE.test(lower)) score += 60;
  if (/\.svg$/i.test(lower)) score += 18;
  else if (/\.png$/i.test(lower)) score += 14;
  else if (/\.webp$/i.test(lower)) score += 8;
  if (/desfile|alegoria|carro|bateria|passista|samb[oó]dromo|arquibancada|carnaval_20\d\d|ensaio|rainha/i.test(lower)) {
    score -= 32;
  }
  for (const tok of hintTokens) {
    if (tok.length >= 4 && lower.includes(tok)) {
      score += 12;
    }
  }
  return score;
}

function buildHintTokens(pageTitle: string, schoolName?: string): string[] {
  const combined = `${pageTitle.replace(/_/g, ' ')} ${schoolName ?? ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const stop = new Set([
    'unidos', 'academicos', 'escola', 'samba', 'gres', 'grcses', 'mocidade', 'imperio',
    'uniao', 'independente', 'para', 'vila', 'zona', 'nova', 'sao', 'santa', 'parque', 'cidade',
  ]);
  return combined
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !stop.has(t));
}

async function resolveFileImageInfoUrl(fileTitle: string): Promise<string | null> {
  const url = `https://pt.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    fileTitle
  )}&prop=imageinfo&iiprop=url|size&iiurlwidth=280&format=json&origin=*`;
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            width?: number;
            height?: number;
          }>;
        }
      >;
    };
  };
  const page = Object.values(data.query?.pages ?? {})[0];
  const info = page?.imageinfo?.[0];
  const src = info?.thumburl || info?.url || null;
  if (!src || !/^https:\/\/upload\.wikimedia\.org\//i.test(src)) return null;
  return src;
}

async function fetchMediaWikiEmblem(
  pageTitle: string,
  schoolName?: string
): Promise<string | null> {
  const url = `https://pt.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    pageTitle
  )}&redirects=1&prop=images|pageimages&imlimit=40&pithumbsize=320&format=json&origin=*`;
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          missing?: string;
          images?: Array<{ title: string }>;
          thumbnail?: { source?: string };
        }
      >;
    };
  };
  const pages = Object.values(data.query?.pages ?? {});
  const page = pages.find((p) => !('missing' in p)) ?? pages[0];
  if (!page || 'missing' in page) return null;

  const hints = buildHintTokens(pageTitle, schoolName);
  const scored = (page.images ?? [])
    .map((img) => ({ title: img.title, score: scoreImageFilename(img.title, hints) }))
    .filter((x) => x.score >= 40)
    .sort((a, b) => b.score - a.score);

  // Tenta os 2 melhores arquivos com nome de emblema/brasão/escudo/logo/pavilhão
  for (const cand of scored.slice(0, 2)) {
    const resolved = await resolveFileImageInfoUrl(cand.title);
    if (resolved) return resolved;
  }

  // Fallback para pageimages (imagem principal do infobox/artigo)
  const thumb = page.thumbnail?.source ?? null;
  if (thumb && /^https:\/\/upload\.wikimedia\.org\//i.test(thumb) && !EXCLUDED_WIKI_IMAGE_RE.test(thumb)) {
    return thumb;
  }

  return null;
}

async function fetchSummaryThumb(pageTitle: string): Promise<string | null> {
  const url = `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`;
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    thumbnail?: { source?: string };
    originalimage?: { source?: string };
  };
  const candidate = data.thumbnail?.source ?? null;
  return candidate &&
    /^https:\/\/upload\.wikimedia\.org\//i.test(candidate) &&
    !EXCLUDED_WIKI_IMAGE_RE.test(candidate)
    ? candidate
    : null;
}

async function fetchSearchFallbackThumb(schoolName: string): Promise<string | null> {
  const clean = schoolName.replace(/^G\.R\.(C\.S\.)?E\.S\.\s*/i, '').trim();
  const query = encodeURIComponent(`${clean} escola de samba`);
  const url = `https://pt.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${query}&gsrlimit=3&prop=pageimages&pithumbsize=320&format=json&origin=*`;
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: { pages?: Record<string, { title?: string; thumbnail?: { source?: string } }> };
  };
  const pages = Object.values(data.query?.pages ?? {});
  // Tenta primeiro extrair emblema real da página mais relevante encontrada
  for (const p of pages.slice(0, 2)) {
    if (p.title) {
      const emblem = await fetchMediaWikiEmblem(p.title, schoolName);
      if (emblem) return emblem;
    }
  }
  for (const p of pages) {
    const src = p.thumbnail?.source;
    if (src && /^https:\/\/upload\.wikimedia\.org\//i.test(src) && !EXCLUDED_WIKI_IMAGE_RE.test(src)) {
      return src;
    }
  }
  return null;
}

/**
 * Busca de forma assíncrona e em cache o emblema/pavilhão oficial na Wikipédia em português
 * para qualquer escola do RJ ou de SP (incluindo grupos de acesso e bairros).
 * Prioriza arquivos de brasão/escudo/logo/emblema/pavilhão da página via MediaWiki API.
 * Em caso de falha ou ausência de imagem, o SchoolCrest exibe o brasão heráldico SVG nativo.
 */
export async function resolveWikipediaEmblemUrl(
  schoolId: string,
  fallbackSchoolName?: string
): Promise<string | null> {
  loadStorageCache();
  if (memoryCache.has(schoolId)) {
    return memoryCache.get(schoolId) ?? null;
  }

  const pageTitle = WIKIPEDIA_EMBLEM_PAGES[schoolId];
  if (!pageTitle && !fallbackSchoolName) {
    memoryCache.set(schoolId, null);
    return null;
  }

  const existing = inflight.get(schoolId);
  if (existing) return existing;

  const task = (async () => {
    try {
      let valid: string | null = null;
      if (pageTitle) {
        valid = await fetchMediaWikiEmblem(pageTitle, fallbackSchoolName);
        if (!valid) {
          valid = await fetchSummaryThumb(pageTitle);
        }
      }
      if (!valid && fallbackSchoolName) {
        valid = await fetchSearchFallbackThumb(fallbackSchoolName);
      }
      memoryCache.set(schoolId, valid);
      persistStorageCache();
      return valid;
    } catch {
      memoryCache.set(schoolId, null);
      return null;
    } finally {
      inflight.delete(schoolId);
    }
  })();

  inflight.set(schoolId, task);
  return task;
}

/**
 * Limpa o cache de uma escola específica e força nova busca na Wikipédia.
 */
export async function forceRefreshWikipediaEmblem(
  schoolId: string,
  schoolName?: string
): Promise<string | null> {
  clearCachedSchoolEmblem(schoolId);
  return resolveWikipediaEmblemUrl(schoolId, schoolName);
}


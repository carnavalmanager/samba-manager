/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ALL_QUESITOS,
  CityId,
  Division,
  GameState,
  IntTenths,
  JudgeArchetype,
  ParadeIncident,
  ParadeSlotImpact,
  Professional,
  QuesitoId,
  QuesitoResult,
  School,
  SchoolParadeResult,
  StaffRole,
} from '../types/carnaval';
import {
  applyAltaCupulaModToDivisionResults,
  getAltaCupulaProtectedSchoolIds,
} from './altaCupula';
import { getDivisionHoldingMemberIds } from './holding';
import {
  JUDGE_ARCHETYPE_LABELS,
  assignJudgeCabinArchetypes,
  computeDivisionJudgingWeights,
  evaluateJudgeCabinAdjustment,
  evaluateMaxScoreEligibility,
} from './judgingWeight';
import { calibrateDivisionResultsMathematically } from './mathHomeostasis';
import { evaluateParadeSlotProfile } from './paradeOrder';
import { computeSchoolBoardEffects } from './schoolBoard';
import { applyDiscardRule } from './scoring';
import { getSchoolYoutubeRankingEntry } from './youtubeSambaRanking';

const JUSTIFICATIONS: Record<QuesitoId, string[]> = {
  bateria: [
    'Leve oscilação no andamento durante a retomada da bossa em frente à cabine.',
    'Desequilíbrio pontual de volume entre o naipe de chocalhos e as caixas de guerra.',
    'Pequena imprecisão na entrada da paradinha no módulo de julgamento.',
    'Afinação dos surdos de terceira apresentou leve perda de projeção na reta final.',
    'Transição do recuo da bateria gerou breve desencontro rítmico com os tamborins.',
    'Execução correta, porém sem grande versatilidade rítmica na passagem pela torre.',
  ],
  samba_enredo: [
    'Riqueza melódica discreta na segunda parte do samba, com refrão de menor impacto.',
    'Trecho da letra apresentou solução poética apressada para encaixar na métrica.',
    'Pequena repetição de ideias na narrativa entre o pré-refrão e o refrão principal.',
    'Passagem do samba perdeu leveza rítmica na modulação para o tom menor.',
    'Aderência parcial a um dos setores do enredo descritos no livro abre-alas.',
    'Melodia funcional, mas com poucas variações harmônicas em relação ao padrão.',
  ],
  harmonia: [
    'Alas centrais apresentaram queda perceptível na intensidade do canto diante do módulo.',
    'Descompasso breve entre o carro de som e o canto das últimas alas da escola.',
    'Apenas o refrão principal foi cantado com vigor pela ala 12.',
    'Componentes da ala de comunidade demonstraram cansaço vocal no trecho final.',
    'Falta de uniformidade no canto entre os setores 3 e 4 durante a passagem.',
    'Pequeno atraso acústico na resposta da ala 17 ao puxador oficial.',
  ],
  evolucao: [
    'Ala 14 abriu claro em frente ao módulo de julgamento, exigindo corrida para recompor.',
    'Aceleração excessiva nas últimas alas para cumprir o tempo regulamentar.',
    'Momento de retenção de pista atrás do terceiro carro alegórico.',
    'Flutuação irregular na largura da pista entre a ala das baianas e a bateria.',
    'Espontaneidade contida em alas coreografadas no setor central.',
    'Pequeno embolamento de componentes logo após a saída do recuo da bateria.',
  ],
  enredo: [
    'Transição confusa entre o segundo e o terceiro setor sem clareza visual imediata.',
    'Roteiro do livro abre-alas prometeu subtema pouco desenvolvido na pista.',
    'Falta de síntese narrativa no setor final, dificultando a leitura espontânea.',
    'Conceito original, porém com legenda alegórica pouco autoexplicativa.',
    'Pequena desconexão cronológica entre duas alas intermediárias.',
    'Conclusão do enredo perdeu força dramática diante da expectativa inicial.',
  ],
  alegorias: [
    'Acabamento lateral da quarta alegoria deixou ferragens parcialmente aparentes.',
    'Falha pontual de iluminação LED na parte traseira do carro abre-alas.',
    'Escultura principal apresentou desproporção em relação à base do chassi.',
    'Desgaste visível de isopor/acetato na saia do segundo tripé.',
    'Falta de acabamento na parte posterior do terceiro carro ao deixar o módulo.',
    'Conjunto cromático irregular entre as esculturas do setor 4.',
  ],
  fantasias: [
    'Falta de chapéu/esplendor em dois componentes da ala 9.',
    'Acabamento simples nas costas das fantasias da ala 15.',
    'Repetição excessiva de materiais sintéticos entre alas vizinhas.',
    'Leve dificuldade de leitura de significado da fantasia da ala 7 sem o roteiro.',
    'Destaque de chão com adereço de mão danificado durante a passagem.',
    'Desuniformidade na tonalidade das penas na ala das baianas.',
  ],
  comissao_frente: [
    'Pequeno atraso no acoplamento do elemento alegórico diante da cabine.',
    'Desalinhamento breve entre dois bailarinos no clímax da coreografia.',
    'Finalização do ato teatral ocorreu ligeiramente após o eixo da torre.',
    'Falta de limpeza na execução de uma troca rápida de figurino.',
    'Proposta criativa, mas com leitura simbólica menos clara para o público.',
    'Movimentação do tripé exigiu intervenção visível de auxiliares de pista.',
  ],
  mestre_sala_porta_bandeira: [
    'Pequeno enrosco momentâneo da bandeira no mastro durante o giro no sentido horário.',
    'Falta de fluidez na transição do cortejo para a apresentação em frente ao jurado.',
    'Leve desequilíbrio do mestre-sala em um dos giros rápidos na pista úmida.',
    'Indumentária pesada limitou ligeiramente a amplitude do bailado da porta-bandeira.',
    'Pequena perda de sincronia visual no momento da reverência final.',
    'Deslocamento curto durante a execução do meio-sapateado.',
  ],
};

function randomNormal(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getSchoolStaffMap(
  schoolId: string,
  professionals: Record<string, Professional>
): Partial<Record<StaffRole, Professional>> {
  const map: Partial<Record<StaffRole, Professional>> = {};
  for (const pro of Object.values(professionals)) {
    if (pro.schoolId === schoolId) {
      map[pro.role] = pro;
    }
  }
  return map;
}

function getVenueModuleLabel(city: CityId, judgeIndex: number): string {
  if (city === 'RJ') {
    const sectors = ['Módulo 1 (Setor 3)', 'Módulo 2 (Setor 6)', 'Módulo 3 (Setor 10)', 'Módulo 4 (Praça da Apoteose)', 'Módulo 5 (Setor 8)'];
    return sectors[judgeIndex % sectors.length];
  }
  const towers = ['Torre 1 (Setor A)', 'Torre 2 (Setor C)', 'Torre 3 (Setor F)', 'Torre 4 (Monumental)', 'Torre 5 (Dispersão)'];
  return towers[judgeIndex % towers.length];
}

type ParadeNightWeather = 'noite_seca' | 'calor_abafado' | 'garoa_leve' | 'chuva_forte';

function rollParadeNightWeather(city: CityId): ParadeNightWeather {
  const r = Math.random();
  // Carnaval de fevereiro: noites secas são maioria, mas garoa/chuva de verão criam drama real na pista
  if (city === 'SP') {
    if (r < 0.56) return 'noite_seca';
    if (r < 0.76) return 'calor_abafado';
    if (r < 0.91) return 'garoa_leve';
    return 'chuva_forte';
  }
  if (r < 0.62) return 'noite_seca';
  if (r < 0.82) return 'calor_abafado';
  if (r < 0.94) return 'garoa_leve';
  return 'chuva_forte';
}

function generateTrackIncidents(
  school: School,
  staff: Partial<Record<StaffRole, Professional>>,
  tier: number,
  slotImpact: ParadeSlotImpact,
  weather: ParadeNightWeather,
  isHoldingProtected = false
): ParadeIncident[] {
  const incidents: ParadeIncident[] = [];
  const prep = school.preparation;
  const dir = staff.diretor_carnaval;
  const carn = staff.carnavalesco;
  const mestre = staff.mestre_bateria;
  const coreo = staff.coreografo;
  const casal = staff.casal_mspb;

  const org = dir?.attributes.organizacao ?? dir?.overall ?? 60;
  const tempo = dir?.attributes.gestaoTempo ?? dir?.overall ?? 60;
  const ensaiosBonus = Math.min(12, prep.ensaiosCount) * 1.4;
  const alegReady = prep.alegoriasProgress;
  const infraBarracao = school.infrastructure?.barracaoLevel ?? 2;
  const infraQuadra = school.infrastructure?.quadraLevel ?? 2;
  // Escolas da Holding Secreta operam com estrutura e apoio de pista privilegiados (menor risco de incidentes graves)
  const holdingIncidentShield = isHoldingProtected ? 0.55 : 1;
  // Secretaria Geral eficiente (compliance, Livro Abre-Alas e logística protocolar) reduz riscos de penalidade e falhas
  const boardComplianceMult = computeSchoolBoardEffects(school).penaltyRiskMult;

  // Sinergia Diretor de Carnaval + Mestre de Bateria reduz falhas de ritmo e andamento
  const rhythmSynergy =
    (dir?.overall ?? 60) >= 78 && (mestre?.overall ?? 60) >= 78 ? 0.025 : 0;

  // 1. Estouro de tempo (-0.1 a -0.3) influenciado pela posição na ordem de desfile e clima
  const weatherTimeMult = weather === 'chuva_forte' ? 1.28 : weather === 'garoa_leve' ? 1.1 : 1;
  const baseTimeRisk = Math.max(
    0.012,
    0.155 - (tempo - 50) * 0.0022 - ensaiosBonus * 0.004 - rhythmSynergy + (tier > 2 ? 0.03 : 0)
  );
  const timeRisk =
    baseTimeRisk * slotImpact.timeRiskMultiplier * weatherTimeMult * holdingIncidentShield * boardComplianceMult;
  if (Math.random() < timeRisk) {
    const mins = Math.random() < 0.72 ? 1 : Math.random() < 0.85 ? 2 : 3;
    incidents.push({
      id: `inc_${school.id}_time`,
      schoolId: school.id,
      type: 'penalty',
      title: `Estouro de Cronômetro (+${mins} min)`,
      description: `A ${school.shortName} ultrapassou o tempo máximo de desfile em ${mins} minuto${mins > 1 ? 's' : ''} na dispersão.`,
      penaltyTenths: -mins,
    });
  }

  // 2. Buraco na evolução (-0.2 em Evolução)
  const holeRisk =
    Math.max(
      0.015,
      0.165 - (org - 50) * 0.0023 - ensaiosBonus * 0.004 - (infraQuadra - 2) * 0.008 - rhythmSynergy
    ) *
    holdingIncidentShield *
    boardComplianceMult;
  if (Math.random() < holeRisk) {
    incidents.push({
      id: `inc_${school.id}_hole`,
      schoolId: school.id,
      type: 'issue',
      title: 'Buraco na Evolução',
      description: `Um carro alegórico travou brevemente e abriu um claro visível entre alas no meio da pista.`,
      penaltyTenths: 0,
      affectedQuesito: 'evolucao',
      quesitoDeltaTenths: -2,
    });
  }

  // 3. Alegoria apagada ou quebrada (-0.3 em Alegorias) — barracão estruturado reduz falhas mecânicas
  const luxo = carn?.attributes.luxo ?? carn?.overall ?? 60;
  const floatRisk =
    Math.max(
      0.016,
      0.215 -
        (alegReady / 100) * 0.14 -
        (luxo - 50) * 0.0012 -
        (infraBarracao - 2) * 0.014 +
        (weather === 'chuva_forte' ? 0.035 : 0)
    ) * holdingIncidentShield;
  if (Math.random() < floatRisk) {
    incidents.push({
      id: `inc_${school.id}_float`,
      schoolId: school.id,
      type: 'issue',
      title: weather === 'chuva_forte' ? 'Curto na Alegoria sob Chuva' : 'Falha em Alegoria',
      description:
        weather === 'chuva_forte'
          ? `A chuva forte afetou a fiação de um carro alegórico e apagou parte da iluminação LED na pista.`
          : `Pane no gerador deixou parte da iluminação de uma alegoria apagada na avenida.`,
      penaltyTenths: 0,
      affectedQuesito: 'alegorias',
      quesitoDeltaTenths: -3,
    });
  }

  // 4. Problema de acoplamento no tripé da Comissão de Frente
  const usoTripe = coreo?.attributes.usoTripe ?? 65;
  if (usoTripe > 82 && Math.random() < 0.055) {
    incidents.push({
      id: `inc_${school.id}_tripe`,
      schoolId: school.id,
      type: 'issue',
      title: 'Risco no Tripé da Comissão',
      description: `O elemento alegórico ousado da Comissão de Frente atrasou o acoplamento em uma das cabines.`,
      penaltyTenths: 0,
      affectedQuesito: 'comissao_frente',
      quesitoDeltaTenths: -2,
    });
  }

  // 5. Descompasso / Queda leve de casal (pista molhada pela chuva eleva o risco!)
  const resFisica = casal?.attributes.resistencia ?? casal?.overall ?? 65;
  const rainSlipBonus = weather === 'chuva_forte' ? 0.065 : weather === 'garoa_leve' ? 0.025 : 0;
  if (Math.random() < Math.max(0.012, 0.085 + rainSlipBonus - (resFisica - 50) * 0.0015)) {
    incidents.push({
      id: `inc_${school.id}_casal`,
      schoolId: school.id,
      type: 'issue',
      title: weather === 'chuva_forte' || weather === 'garoa_leve' ? 'Escorregão na Pista Molhada' : 'Escorregão na Pista',
      description:
        weather === 'chuva_forte' || weather === 'garoa_leve'
          ? `A pista molhada pela chuva desafiou o 1º Casal, que precisou improvisar para evitar queda no giro.`
          : `O 1º Casal enfrentou pista escorregadia e precisou improvisar durante a apresentação.`,
      penaltyTenths: 0,
      affectedQuesito: 'mestre_sala_porta_bandeira',
      quesitoDeltaTenths: -2,
    });
  }

  // 5b. Superação épica debaixo de chuva (comunidade forte + muitos ensaios levanta a arquibancada!)
  if (
    (weather === 'chuva_forte' || weather === 'garoa_leve') &&
    school.community >= 82 &&
    prep.ensaiosCount >= 7 &&
    Math.random() < 0.36
  ) {
    incidents.push({
      id: `inc_${school.id}_rain_hero`,
      schoolId: school.id,
      type: 'bonus',
      title: 'Superação Debaixo de Chuva',
      description: `Mesmo sob ${weather === 'chuva_forte' ? 'chuva forte' : 'garoa'}, a comunidade da ${school.shortName} cantou com raça histórica e arrepiou os jurados!`,
      penaltyTenths: 0,
      affectedQuesito: 'harmonia',
      quesitoDeltaTenths: 2,
    });
  } else if (weather === 'chuva_forte' && prep.fantasiasProgress < 76 && Math.random() < 0.35) {
    incidents.push({
      id: `inc_${school.id}_rain_fant`,
      schoolId: school.id,
      type: 'issue',
      title: 'Fantasias Pesadas pela Chuva',
      description: `O temporal encharcou plumas e adereços das alas, reduzindo o brilho visual das fantasias.`,
      penaltyTenths: 0,
      affectedQuesito: 'fantasias',
      quesitoDeltaTenths: -2,
    });
  }

  // 6. Bossa ousada da bateria (risco x recompensa)
  const bossas = mestre?.attributes.bossas ?? 65;
  if (bossas >= 85 && Math.random() < 0.12) {
    if (Math.random() < 0.72) {
      incidents.push({
        id: `inc_${school.id}_bossa_ok`,
        schoolId: school.id,
        type: 'bonus',
        title: 'Bossa Apoteótica',
        description: `Paradinha de altíssimo grau de dificuldade levantou as arquibancadas e encantou os jurados.`,
        penaltyTenths: 0,
        affectedQuesito: 'bateria',
        quesitoDeltaTenths: 2,
      });
    } else {
      incidents.push({
        id: `inc_${school.id}_bossa_fail`,
        schoolId: school.id,
        type: 'issue',
        title: 'Atravessada na Paradinha',
        description: `Bossa arriscada sofreu leve desencontro na retomada com o carro de som.`,
        penaltyTenths: 0,
        affectedQuesito: 'bateria',
        quesitoDeltaTenths: -2,
      });
    }
  }

  // 7. Desfile Arrebatador / "É Campeã!" (bônus se escola está muito bem preparada e sem penalidade)
  const hasBad = incidents.some((i) => i.type === 'penalty' || i.type === 'issue');
  const prepScore = (prep.alegoriasProgress + prep.fantasiasProgress) / 2;
  if (!hasBad && prepScore >= 82 && prep.ensaiosCount >= 6 && school.community >= 80 && Math.random() < 0.18) {
    incidents.push({
      id: `inc_${school.id}_jaganhou`,
      schoolId: school.id,
      type: 'bonus',
      title: 'Desfile Arrebatador ("É Campeã!")',
      description: `A arquibancada veio abaixo com a passagem da ${school.shortName}. Gritos de "já ganhou" ecoaram na dispersão!`,
      penaltyTenths: 0,
      affectedQuesito: 'harmonia',
      quesitoDeltaTenths: 2,
    });
  }

  // 8. Crise financeira por atraso na caixinha da liga: SEM desconto de pontos na apuração!
  // A escola devedora sofre as consequências exclusivamente no desenvolvimento do desfile (barracão/ensaios).
  if (school.financialCrisis) {
    const crisis = school.financialCrisis;
    incidents.push({
      id: `inc_${school.id}_crisis`,
      schoolId: school.id,
      type: 'issue',
      title: crisis.settled
        ? 'Atraso Contido no Barracão'
        : 'Crise Financeira no Desenvolvimento',
      description: crisis.settled
        ? `Atraso anterior na caixinha foi regularizado sem perda de pontos na apuração.`
        : `Pendência na caixinha gerou multa e atraso de ${crisis.barracaoDelayPct}% no barracão (sem punição direta de décimos na apuração).`,
      penaltyTenths: 0,
    });
  }

  // 9. Efeito direto e transparente da Ordem de Desfile na pista e na apuração
  if (slotImpact.category === 'prime' && (slotImpact.fitScore >= 5 || Math.random() < 0.65)) {
    incidents.push({
      id: `inc_${school.id}_slot_prime`,
      schoolId: school.id,
      type: 'bonus',
      title: `Horário Nobre Eletrizante (Noite ${slotImpact.night})`,
      description: `Desfilando na faixa nobre da Noite ${slotImpact.night}, a ${school.shortName} pegou a arquibancada lotada e arrancou décimos extras em Harmonia e Alegorias.`,
      penaltyTenths: 0,
      affectedQuesito: 'harmonia',
      quesitoDeltaTenths: 1,
    });
  } else if (slotImpact.category === 'opening') {
    const openingChance = slotImpact.night === 1 ? 0.78 : 0.45;
    if (school.community < 85 && Math.random() < openingChance) {
      incidents.push({
        id: `inc_${school.id}_slot_opening`,
        schoolId: school.id,
        type: 'issue',
        title:
          slotImpact.night === 1
            ? 'Pista Fria na Abertura do 1º Dia'
            : `Régua Rigorosa na Abertura da ${slotImpact.night}ª Noite`,
        description:
          slotImpact.night === 1
            ? `Abrindo a 1ª noite do Carnaval, a ${school.shortName} enfrentou arquibancada ainda fria e jurados calibrando a régua, perdendo fôlego em Harmonia.`
            : `Como 1ª escola da ${slotImpact.night}ª noite, a ${school.shortName} encontrou arquibancada ainda aquecendo diante dos módulos.`,
        penaltyTenths: 0,
        affectedQuesito: 'harmonia',
        quesitoDeltaTenths: -1,
      });
    }
  } else if (slotImpact.category === 'dawn_closing') {
    if ((slotImpact.quesitoModifiers.alegorias ?? 0) <= -1.2 && Math.random() < 0.7) {
      incidents.push({
        id: `inc_${school.id}_slot_dawn_led`,
        schoolId: school.id,
        type: 'issue',
        title: 'Dia Claro Apagou Efeitos das Alegorias',
        description: `Encerrando a Noite ${slotImpact.night} ao amanhecer, a luz solar reduziu o impacto da iluminação LED das alegorias na apuração.`,
        penaltyTenths: 0,
        affectedQuesito: 'alegorias',
        quesitoDeltaTenths: -1,
      });
    } else if ((slotImpact.quesitoModifiers.fantasias ?? 0) >= 0.9 && Math.random() < 0.55) {
      incidents.push({
        id: `inc_${school.id}_slot_dawn_fant`,
        schoolId: school.id,
        type: 'bonus',
        title: 'Luz do Amanhecer Realçou Fantasias',
        description: `Fechando a Noite ${slotImpact.night} com o sol nascendo, o colorido das alas e fantasias da ${school.shortName} brilhou diante dos módulos.`,
        penaltyTenths: 0,
        affectedQuesito: 'fantasias',
        quesitoDeltaTenths: 1,
      });
    }
  }

  return incidents;
}

/**
 * Mede a excelência técnica e a consistência de execução do(s) segmento(s) responsável(is)
 * por cada quesito na avenida. Segmentos de elite (renome/OVR 86+) entregam bônus técnico
 * decisivo e variância muito menor nas cabines, garantindo que os melhores segmentos
 * entreguem sempre as melhores notas na apuração.
 */
function computeQuesitoSegmentMastery(
  qId: QuesitoId,
  staff: Partial<Record<StaffRole, Professional>>
): {
  masteryRating: number;
  segmentReputation: number;
  masteryBonus: number;
  spreadScale: number;
  eliteDoubtBonus: number;
} {
  const ratePro = (pro: Professional | undefined, attrs: Array<number | undefined>): number => {
    if (!pro) return 54;
    const validAttrs = attrs.filter((v): v is number => typeof v === 'number');
    const attrAvg =
      validAttrs.length > 0
        ? validAttrs.reduce((acc, v) => acc + v, 0) / validAttrs.length
        : pro.overall;
    const rep = pro.reputation ?? pro.overall;
    const repEdge = rep >= 90 ? 1.5 : rep >= 84 ? 0.85 : rep >= 78 ? 0.35 : 0;
    return attrAvg * 0.6 + pro.overall * 0.4 + repEdge;
  };
  const repOf = (pro: Professional | undefined): number => (pro ? pro.reputation ?? pro.overall : 48);

  let rating = 60;
  let segmentReputation = 55;
  switch (qId) {
    case 'bateria': {
      const m = staff.mestre_bateria;
      rating = ratePro(m, [m?.attributes.sustentacao, m?.attributes.bossas, m?.attributes.afinacaoNaipes]);
      segmentReputation = repOf(m);
      break;
    }
    case 'samba_enredo': {
      const i = staff.interprete;
      rating = ratePro(i, [i?.attributes.afinacao, i?.attributes.potenciaVocal, i?.attributes.empolgacao]);
      segmentReputation = repOf(i);
      break;
    }
    case 'harmonia': {
      const i = staff.interprete;
      const d = staff.diretor_carnaval;
      const rI = ratePro(i, [i?.attributes.empolgacao, i?.attributes.potenciaVocal]);
      const rD = ratePro(d, [d?.attributes.comandoComunidade, d?.attributes.organizacao]);
      rating = rI * 0.52 + rD * 0.48;
      segmentReputation = repOf(i) * 0.52 + repOf(d) * 0.48;
      break;
    }
    case 'evolucao': {
      const d = staff.diretor_carnaval;
      const m = staff.mestre_bateria;
      const rD = ratePro(d, [d?.attributes.organizacao, d?.attributes.gestaoTempo]);
      const rM = ratePro(m, [m?.attributes.sustentacao]);
      rating = rD * 0.8 + rM * 0.2;
      segmentReputation = repOf(d) * 0.8 + repOf(m) * 0.2;
      break;
    }
    case 'enredo': {
      const c = staff.carnavalesco;
      rating = ratePro(c, [c?.attributes.leituraEnredo, c?.attributes.criatividade]);
      segmentReputation = repOf(c);
      break;
    }
    case 'alegorias': {
      const c = staff.carnavalesco;
      rating = ratePro(c, [c?.attributes.luxo, c?.attributes.criatividade]);
      segmentReputation = repOf(c);
      break;
    }
    case 'fantasias': {
      const c = staff.carnavalesco;
      rating = ratePro(c, [c?.attributes.luxo, c?.attributes.criatividade, c?.attributes.custoBeneficio]);
      segmentReputation = repOf(c);
      break;
    }
    case 'comissao_frente': {
      const co = staff.coreografo;
      rating = ratePro(co, [co?.attributes.impactoVisual, co?.attributes.teatralidade, co?.attributes.usoTripe]);
      segmentReputation = repOf(co);
      break;
    }
    case 'mestre_sala_porta_bandeira': {
      const ca = staff.casal_mspb;
      rating = ratePro(ca, [
        ca?.attributes.sincronia,
        ca?.attributes.bailado,
        ca?.attributes.cortejo,
        ca?.attributes.resistencia,
      ]);
      segmentReputation = repOf(ca);
      break;
    }
  }

  let masteryBonus = 0;
  if (rating >= 90) {
    masteryBonus = 2.4 + Math.min(1.2, (rating - 90) * 0.16);
  } else if (rating >= 84) {
    masteryBonus = 1.2 + ((rating - 84) / 6) * 1.2;
  } else if (rating >= 78) {
    masteryBonus = 0.25 + ((rating - 78) / 6) * 0.95;
  } else if (rating >= 72) {
    masteryBonus = ((rating - 72) / 6) * 0.25;
  } else {
    masteryBonus = -Math.min(3.2, (72 - rating) * 0.19);
  }

  const spreadScale =
    rating >= 90
      ? 0.56
      : rating >= 85
        ? 0.68
        : rating >= 80
          ? 0.82
          : rating >= 74
            ? 0.98
            : 1.18;

  const eliteDoubtBonus =
    rating >= 90 ? 0.14 : rating >= 85 ? 0.08 : rating >= 81 ? 0.04 : 0;

  return { masteryRating: rating, segmentReputation, masteryBonus, spreadScale, eliteDoubtBonus };
}

/**
 * Converte a força de um quesito (0..100) em uma nota realista de 90 a 100 (9.0 a 10.0),
 * calibrada para a divisão (Grupo Especial exige excelência absoluta para alcançar o 10,0).
 */
function rollJudgeScore(
  strength: number,
  tier: number,
  deltaTenths: IntTenths,
  spreadScale = 1.0
): IntTenths {
  // Referência de excelência da divisão (no Especial o sarrafo é alto ~90; grupos inferiores são relativos)
  const tierAnchor = Math.max(48, 90 - (tier - 1) * 7.2);
  const relative = (strength - tierAnchor) / 12.2; // ~ -1.5 a +1.15

  // Média esperada em décimos (escola mediana ~98.35; forte ~99.1; potência impecável ~99.7)
  const mean = 98.35 + relative * 1.38 + deltaTenths;
  const baseSpread = tier <= 2 ? 0.88 : 1.12;
  const spread = baseSpread * Math.max(0.52, Math.min(1.25, spreadScale));
  const sample = mean + randomNormal() * spread;

  // Arredonda para décimo inteiro e limita a [90, 100]
  return Math.max(90, Math.min(100, Math.round(sample)));
}

/**
 * Simula os desfiles e gera as notas oficiais (ainda fechadas nos envelopes) para uma divisão inteira.
 */
export function simulateDivisionParades(
  division: Division,
  schools: Record<string, School>,
  professionals: Record<string, Professional>,
  context?: GameState
): SchoolParadeResult[] {
  const divSchools = Object.values(schools).filter((s) => s.divisionId === division.id);
  const reg = division.regulation;
  const year = context?.year ?? 2027;

  // Peso institucional completo de todas as escolas da divisão (prestígio, consideração,
  // comunidade, sócio-torcedor, porte, patronos e participação na Holding Secreta)
  const judgingWeightsBySchool = computeDivisionJudgingWeights(division, schools, context);
  const holding = context?.councils?.[division.leagueId]?.eliteHolding;
  const holdingMemberIds = getDivisionHoldingMemberIds(context, division.id);
  const holdingCohesion = holding?.cohesion ?? 55;
  const holdingPresAligned = Boolean(holding?.presidentAligned);

  // Painel oficial de cabines da divisão para cada quesito (mesmas cabines julgam todas as escolas!)
  const archetypesByQuesito = {} as Record<QuesitoId, JudgeArchetype[]>;
  for (const qId of ALL_QUESITOS) {
    archetypesByQuesito[qId] = assignJudgeCabinArchetypes(
      division.id,
      year,
      qId,
      reg.judgeCount,
      holdingCohesion,
      holdingPresAligned
    );
  }

  // Garante ordem de desfile válida
  const validOrder = division.paradeOrder.filter((id) => schools[id]?.divisionId === division.id);
  const missing = divSchools.map((s) => s.id).filter((id) => !validOrder.includes(id));
  const fullOrder = [...validOrder, ...missing];

  // Mapa de saturação temática da divisão no ano (para premiar originalidade e punir excesso de repetição no júri)
  const divisionEnredoCatCounts: Record<string, number> = {};
  for (const sId of fullOrder) {
    const cat = schools[sId]?.preparation?.enredo?.category;
    if (cat) {
      divisionEnredoCatCounts[cat] = (divisionEnredoCatCounts[cat] ?? 0) + 1;
    }
  }

  const schoolsPerNight = Math.ceil(fullOrder.length / reg.paradeNights);
  const weatherByNight: ParadeNightWeather[] = Array.from({ length: reg.paradeNights }, () =>
    rollParadeNightWeather(division.city)
  );
  const isPostViradaPressureDiv = (reg.compensatoryRelegationAdded ?? 0) > 0;

  const rawResults: SchoolParadeResult[] = fullOrder.map((schoolId, idx) => {
    const school = schools[schoolId];
    const staff = getSchoolStaffMap(schoolId, professionals);
    const prep = school.preparation;

    const carn = staff.carnavalesco;
    const interp = staff.interprete;
    const mestre = staff.mestre_bateria;
    const casal = staff.casal_mspb;
    const coreo = staff.coreografo;
    const dir = staff.diretor_carnaval;

    const enr = prep.enredo;
    const samba = prep.samba;
    const paradeNightIdx = Math.min(reg.paradeNights - 1, Math.floor(idx / schoolsPerNight));
    const nightWeather = weatherByNight[paradeNightIdx] ?? 'noite_seca';

    const crisisDrag = school.financialCrisis
      ? school.financialCrisis.settled
        ? 0.96
        : school.financialCrisis.severity === 'severe'
          ? 0.89
          : 0.93
      : 1;
    const infraBarracao = school.infrastructure?.barracaoLevel ?? 2;
    const infraQuadra = school.infrastructure?.quadraLevel ?? 2;
    const barracaoSynergy = (infraBarracao - 2) * 1.25;
    const quadraSynergy = (infraQuadra - 2) * 1.05;

    const alegFactor = (0.72 + (prep.alegoriasProgress / 100) * 0.28) * crisisDrag;
    const fantFactor = (0.72 + (prep.fantasiasProgress / 100) * 0.28) * crisisDrag;
    const ensaioBoost = Math.min(12, prep.ensaiosCount) * 0.75 * (school.financialCrisis && !school.financialCrisis.settled ? 0.8 : 1);

    // Entrosamento dos segmentos + embalo de temporada
    const carnEnredoSynergy =
      (carn?.attributes.leituraEnredo ?? carn?.overall ?? 60) >= 80 && (enr?.potencialEnredo ?? 74) >= 80
        ? 1.6
        : 0;
    const interpSambaSynergy =
      (interp?.attributes.empolgacao ?? interp?.overall ?? 60) >= 80 && (samba?.empolgacaoQuadra ?? 72) >= 80
        ? 1.5
        : 0;
    const promotedMomentum = school.lastSeasonMovement === 'promoted' ? 1.25 : 0;
    const championAura =
      school.lastRank === 1 && school.lastSeasonMovement === 'stayed' ? 0.85 : 0;
    // Em temporada de readequação pós-virada, escolas pouco ensaiadas sentem mais a pressão da pista
    const postViradaPressure =
      isPostViradaPressureDiv && prep.ensaiosCount < 5 && (prep.alegoriasProgress + prep.fantasiasProgress) / 2 < 74
        ? -1.25
        : isPostViradaPressureDiv && prep.ensaiosCount >= 8
          ? 0.75
          : 0;

    const slotImpact = evaluateParadeSlotProfile(
      idx,
      fullOrder.length,
      reg.paradeNights,
      school,
      professionals
    );

    const isHoldingProtected = holdingMemberIds.has(schoolId);
    const incidents = generateTrackIncidents(
      school,
      staff,
      division.tier,
      slotImpact,
      nightWeather,
      isHoldingProtected
    );
    const incidentQuesitoDelta: Partial<Record<QuesitoId, IntTenths>> = {};
    let totalPenaltyTenths = 0;

    for (const inc of incidents) {
      totalPenaltyTenths += inc.penaltyTenths;
      if (inc.affectedQuesito && inc.quesitoDeltaTenths) {
        incidentQuesitoDelta[inc.affectedQuesito] =
          (incidentQuesitoDelta[inc.affectedQuesito] ?? 0) + inc.quesitoDeltaTenths;
      }
    }

    // Impacto real do Ranking YouTube de Janeiro ("Samba na Boca do Povo" aquece samba-enredo e canto na pista)
    const ytSambaBoost = getSchoolYoutubeRankingEntry(context, schoolId)?.paradeSambaBoost ?? 0;

    // Força base por quesito (escala ~40..104) integrando infraestrutura, entrosamento e momento da temporada
    const strengths: Record<QuesitoId, number> = {
      bateria:
        ((mestre?.attributes.sustentacao ?? mestre?.overall ?? 55) * 0.4 +
          (mestre?.attributes.bossas ?? mestre?.overall ?? 55) * 0.25 +
          (mestre?.attributes.afinacaoNaipes ?? mestre?.overall ?? 55) * 0.35) *
          0.78 +
        school.community * 0.16 +
        ensaioBoost * 0.7 +
        quadraSynergy * 0.5,

      samba_enredo:
        ((samba?.melodia ?? 72) * 0.30 +
          (samba?.letra ?? 72) * 0.28 +
          (interp?.attributes.afinacao ?? interp?.overall ?? 58) * 0.22 +
          (interp?.attributes.potenciaVocal ?? interp?.overall ?? 58) * 0.20) *
          0.92 +
        (enr?.potencialComunidade ?? 78) * 0.08 +
        interpSambaSynergy * 0.75 +
        ytSambaBoost,

      harmonia:
        (school.community * 0.32 +
          (interp?.attributes.empolgacao ?? interp?.overall ?? 58) * 0.25 +
          (dir?.attributes.comandoComunidade ?? dir?.overall ?? 58) * 0.27 +
          (samba?.empolgacaoQuadra ?? 72) * 0.16) +
        ensaioBoost * 0.85 +
        quadraSynergy +
        interpSambaSynergy +
        promotedMomentum +
        championAura +
        postViradaPressure +
        ytSambaBoost * 0.72,

      evolucao:
        ((dir?.attributes.organizacao ?? dir?.overall ?? 58) * 0.40 +
          (dir?.attributes.gestaoTempo ?? dir?.overall ?? 58) * 0.28 +
          school.community * 0.22 +
          (mestre?.attributes.sustentacao ?? mestre?.overall ?? 58) * 0.1) +
        ensaioBoost * 0.9 +
        quadraSynergy * 0.65 +
        postViradaPressure * 0.75 +
        computeSchoolBoardEffects(school).judgingCredibilityBonus * 0.45,

      enredo: (() => {
        const enrCat = enr?.category;
        const catCountInDiv = enrCat ? (divisionEnredoCatCounts[enrCat] ?? 1) : 1;
        const repeatedOwnCat = Boolean(
          enrCat &&
            enrCat !== 'patrocinado' &&
            school.enredoHistory?.[0]?.category === enrCat
        );
        const saturationLimit = Math.max(4, Math.ceil(fullOrder.length * 0.42));
        const uniquenessCap = fullOrder.length >= 12 ? 2 : 1;
        const originalityMod =
          (catCountInDiv <= uniquenessCap && !repeatedOwnCat ? 0.42 : 0) -
          (catCountInDiv >= saturationLimit ? 0.35 : 0) -
          (repeatedOwnCat ? 0.25 : 0);

        return (
          ((enr?.potencialEnredo ?? 78) * 0.36 +
            (carn?.attributes.leituraEnredo ?? carn?.overall ?? 58) * 0.40 +
            (carn?.attributes.criatividade ?? carn?.overall ?? 58) * 0.24) *
            (0.86 + (prep.alegoriasProgress + prep.fantasiasProgress) / 1400) +
          carnEnredoSynergy +
          originalityMod +
          computeSchoolBoardEffects(school).judgingCredibilityBonus * 0.65
        );
      })(),

      alegorias: (() => {
        const minA = division.regulation.minAlegorias ?? (division.tier === 1 ? 5 : division.tier === 2 ? 3 : 3);
        const maxA = division.regulation.maxAlegorias ?? (division.tier === 1 ? 6 : division.tier === 2 ? 5 : 4);
        const midA = (minA + maxA) / 2;
        const planned = Math.max(minA, Math.min(maxA, prep.alegoriasPlanned ?? Math.round(midA)));
        // Mais carros ampliam impacto plástico quando o barracão está bem pronto; poucos carros favorecem acabamento em caixa curto
        const readinessNorm = (prep.alegoriasProgress - 65) / 35; // -1..+1
        const floatImpact = (planned - midA) * (readinessNorm >= 0 ? 1.15 * readinessNorm : 0.75 * readinessNorm);
        return (
          ((carn?.attributes.luxo ?? carn?.overall ?? 58) * 0.42 +
            (carn?.attributes.criatividade ?? carn?.overall ?? 58) * 0.3 +
            (enr?.potencialVisual ?? 78) * 0.18 +
            school.prestige * 0.1 +
            floatImpact +
            barracaoSynergy +
            carnEnredoSynergy * 0.5) *
          alegFactor
        );
      })(),

      fantasias:
        ((carn?.attributes.luxo ?? carn?.overall ?? 58) * 0.36 +
          (carn?.attributes.criatividade ?? carn?.overall ?? 58) * 0.32 +
          (carn?.attributes.custoBeneficio ?? carn?.overall ?? 58) * 0.16 +
          (enr?.potencialVisual ?? 78) * 0.16 +
          barracaoSynergy * 0.85) *
        fantFactor,

      comissao_frente:
        ((coreo?.attributes.impactoVisual ?? coreo?.overall ?? 58) * 0.38 +
          (coreo?.attributes.teatralidade ?? coreo?.overall ?? 58) * 0.37 +
          (coreo?.attributes.usoTripe ?? coreo?.overall ?? 58) * 0.25) *
          0.92 +
        ensaioBoost * 0.65 +
        championAura * 0.6,

      mestre_sala_porta_bandeira:
        ((casal?.attributes.sincronia ?? casal?.overall ?? 58) * 0.32 +
          (casal?.attributes.bailado ?? casal?.overall ?? 58) * 0.28 +
          (casal?.attributes.cortejo ?? casal?.overall ?? 58) * 0.22 +
          (casal?.attributes.resistencia ?? casal?.overall ?? 58) * 0.18) *
          0.94 +
        ensaioBoost * 0.45 +
        (nightWeather === 'calor_abafado' ? -0.55 : 0),
    };

    // Aplica modificadores diretos e estratégicos da ordem de desfile (abertura, horário nobre, amanhecer, noite)
    const slotDirectTenthsDelta: Partial<Record<QuesitoId, IntTenths>> = {};
    for (const qId of ALL_QUESITOS) {
      const mod = slotImpact.quesitoModifiers[qId];
      if (mod) {
        strengths[qId] += mod * 1.95;
        if (mod >= 1.15 && slotImpact.fitScore >= 4) {
          slotDirectTenthsDelta[qId] = 1;
        } else if (mod <= -1.15 && slotImpact.fitScore <= -4) {
          slotDirectTenthsDelta[qId] = -1;
        }
      }
    }

    // Se houve desfile arrebatador, também ajuda levemente Samba-Enredo
    const isArrebatador = incidents.some((i) => i.id.endsWith('_jaganhou'));
    if (isArrebatador) {
      incidentQuesitoDelta.samba_enredo = (incidentQuesitoDelta.samba_enredo ?? 0) + 1;
    }

    const weightProfile = judgingWeightsBySchool[schoolId];
    const prepAvg = (prep.alegoriasProgress + prep.fantasiasProgress) / 2;
    const isUnderprepared =
      prepAvg < 69 || Boolean(school.financialCrisis && !school.financialCrisis.settled);
    const hasMajorTrackFailure = incidents.some(
      (i) => i.type === 'penalty' || (i.type === 'issue' && (i.quesitoDeltaTenths ?? 0) <= -2)
    );
    const isBrilliantParade = !hasMajorTrackFailure && prepAvg >= 84 && prep.ensaiosCount >= 7;

    const quesitos = {} as Record<QuesitoId, QuesitoResult>;
    let totalValidTenths = 0;
    let totalDiscardedTenths = 0;
    let benefitOfDoubtSaves = 0;
    let strictDrops = 0;

    for (const qId of ALL_QUESITOS) {
      const rawJudgeList: Array<{
        judgeIndex: number;
        value: IntTenths;
        justification?: string;
        judgeArchetype?: JudgeArchetype;
      }> = [];
      const qDelta = (incidentQuesitoDelta[qId] ?? 0) + (slotDirectTenthsDelta[qId] ?? 0);
      const qSlotMod = slotImpact.quesitoModifiers[qId] ?? 0;
      const hasQuesitoIncident = (incidentQuesitoDelta[qId] ?? 0) < 0;
      const cabinArchetypes = archetypesByQuesito[qId];
      const segMastery = computeQuesitoSegmentMastery(qId, staff);

      for (let j = 0; j < reg.judgeCount; j++) {
        const archetype = cabinArchetypes[j] ?? 'tecnico_rigoroso';
        const cabinEval = weightProfile
          ? evaluateJudgeCabinAdjustment({
              profile: weightProfile,
              archetype,
              quesitoId: qId,
              school,
              hasQuesitoIncident,
              isUnderprepared,
              isBrilliantParade,
            })
          : null;

        let val = rollJudgeScore(
          strengths[qId] + segMastery.masteryBonus + (cabinEval?.strengthDelta ?? 0),
          division.tier,
          qDelta,
          segMastery.spreadScale
        );

        // Crivo vivo e inteligente da NOTA MÁXIMA (10,0):
        // Cada cabine pondera: Desfile + Segmentos Renomados + Tamanho da Escola + Tradição + Holding!
        const maxScoreGate = evaluateMaxScoreEligibility({
          profile: weightProfile,
          archetype,
          school,
          tier: division.tier,
          baseQuesitoStrength: strengths[qId],
          segmentMasteryRating: segMastery.masteryRating,
          segmentReputation: segMastery.segmentReputation,
          hasQuesitoIncident,
          hasMajorTrackFailure,
          isUnderprepared,
          isBrilliantParade,
          isArrebatador,
          prepAvg,
          ensaiosCount: prep.ensaiosCount,
        });

        const effectiveStrictProb =
          (cabinEval?.strictnessPenaltyProb ?? 0) *
          (segMastery.masteryRating >= 88 && !hasQuesitoIncident
            ? 0.55
            : segMastery.masteryRating >= 83 && !hasQuesitoIncident
              ? 0.78
              : 1);

        let heldTenReason: string | undefined;

        if (val === 100) {
          // Para confirmar o 10,0, a escola precisa passar pelo crivo dos 5 pilares naquela cabine!
          if (Math.random() > maxScoreGate.confirmTenProb) {
            val = 99;
            strictDrops += 1;
            heldTenReason = maxScoreGate.withholdReason;
          } else if (effectiveStrictProb > 0 && Math.random() < effectiveStrictProb * 0.65) {
            val = 99;
            strictDrops += 1;
            heldTenReason = cabinEval?.justificationPrefix ?? maxScoreGate.withholdReason;
          }
        } else if (val === 99) {
          // Um 9,9 limítrofe só sobe para 10,0 quando o conjunto (desfile + segmento + porte + tradição + Holding) convence!
          const combinedUpgradeProb = Math.min(
            0.36,
            maxScoreGate.upgradeNineNineProb * 0.72 +
              (cabinEval?.benefitOfDoubtProb ?? 0) * 0.35 +
              (!hasQuesitoIncident && !isUnderprepared ? segMastery.eliteDoubtBonus * 0.45 : 0)
          );
          if (!hasQuesitoIncident && combinedUpgradeProb > 0 && Math.random() < combinedUpgradeProb) {
            val = 100;
            benefitOfDoubtSaves += 1;
          }
        } else if (
          val === 98 &&
          !hasQuesitoIncident &&
          !isUnderprepared &&
          maxScoreGate.readinessIndex >= 80 &&
          ((weightProfile && (weightProfile.relevanceScore ?? 0) >= 82) || segMastery.masteryRating >= 88) &&
          Math.random() < (segMastery.masteryRating >= 90 ? 0.22 : 0.14)
        ) {
          // Salva 9,8 -> 9,9 sem nunca encadear direto para 10,0 no mesmo envelope
          val = 99;
          benefitOfDoubtSaves += 1;
        }

        let justification: string | undefined;
        if (val < 100) {
          const loss = (100 - val) / 10;
          const moduleLabel = getVenueModuleLabel(division.city, j);
          const archLabel = JUDGE_ARCHETYPE_LABELS[archetype];
          let baseText = pickRandom(JUSTIFICATIONS[qId]);
          if (qSlotMod <= -0.75 && Math.random() < 0.45) {
            if (slotImpact.category === 'opening') {
              baseText =
                slotImpact.night === 1
                  ? 'Abertura da 1ª noite com pista fria e arquibancada pouco aquecida reduziu o impacto da passagem.'
                  : `Abertura da ${slotImpact.night}ª noite apresentou menor calor das arquibancadas diante da cabine.`;
            } else if (slotImpact.category === 'dawn_closing') {
              baseText =
                qId === 'alegorias'
                  ? 'Luz do amanhecer anulou efeitos de iluminação LED e expôs detalhes de acabamento da alegoria.'
                  : 'Cansaço da madrugada no encerramento ao amanhecer reduziu a energia das alas diante do módulo.';
            }
          }
          const cueSource = heldTenReason ?? cabinEval?.justificationPrefix;
          const weightCue =
            cueSource && (heldTenReason || Math.random() < 0.48)
              ? `${cueSource}. `
              : '';
          justification = `Tirou ${loss.toFixed(1).replace('.', ',')} no ${moduleLabel} (${archLabel}): ${weightCue}${baseText}`;
        }
        rawJudgeList.push({ judgeIndex: j, value: val, justification, judgeArchetype: archetype });
      }

      const computed = applyDiscardRule(rawJudgeList, reg.discardRule);
      quesitos[qId] = {
        quesitoId: qId,
        scores: computed.scores,
        validSum: computed.validSum,
        discardedSum: computed.discardedSum,
      };
      totalValidTenths += computed.validSum;
      totalDiscardedTenths += computed.discardedSum;
    }

    // Registra leitura institucional marcante no boletim de pista quando relevante (sem alterar pontos já fechados)
    if (weightProfile) {
      const isGiant =
        weightProfile.sizeTier === 'Gigante' ||
        weightProfile.sizeTier === 'Grande' ||
        (weightProfile.sizeTier === 'Média-Grande' && weightProfile.overallIndex >= 68) ||
        weightProfile.impactTier === 'dominante';
      const isSmall =
        weightProfile.sizeTier === 'Pequena' ||
        weightProfile.sizeTier === 'Emergente' ||
        weightProfile.impactTier === 'desafiador';
      if (isSmall && isBrilliantParade) {
        incidents.push({
          id: `inc_${school.id}_underdog_charm`,
          schoolId: school.id,
          type: 'bonus',
          title: 'Escola Guerreira Encantou Cabines Técnicas',
          description: `Apesar do porte ${weightProfile.sizeTier.toLowerCase()} e régua rigorosa, a ${school.shortName} fez desfile impecável e arrancou notas altas dos jurados técnicos.`,
          penaltyTenths: 0,
        });
      } else if (weightProfile.patronStatus === 'investigated') {
        incidents.push({
          id: `inc_${school.id}_mp_scrutiny`,
          schoolId: school.id,
          type: 'issue',
          title: 'Cabines sob Olhares do Ministério Público',
          description: `Com o patrono investigado, os jurados aplicaram régua extra-rígida sobre a ${school.shortName} para afastar qualquer suspeita.`,
          penaltyTenths: 0,
        });
      } else if (
        isGiant &&
        school.financialCrisis &&
        !school.financialCrisis.settled &&
        strictDrops >= 3
      ) {
        incidents.push({
          id: `inc_${school.id}_giant_backlash`,
          schoolId: school.id,
          type: 'issue',
          title: 'Crise de Barracão Sentida nas Cabines',
          description: `Mesmo com o respeito histórico à ${school.shortName}, a crise financeira aberta comprometeu detalhes observados pelos jurados.`,
          penaltyTenths: 0,
        });
      } else if (
        (weightProfile.relevanceScore ?? 0) >= 82 &&
        benefitOfDoubtSaves >= 2 &&
        !isUnderprepared
      ) {
        incidents.push({
          id: `inc_${school.id}_relevance_goodwill`,
          schoolId: school.id,
          type: 'bonus',
          title: 'Escola Grande Bem Vista nas Cabines',
          description: `A alta relevância e tradição da ${school.shortName} (${weightProfile.relevanceScore}/100) garantiram olhar favorável e benefício da dúvida em décimos decisivos.`,
          penaltyTenths: 0,
        });
      } else if (
        (weightProfile.promotedScrutinyPenalty ?? 0) <= -0.9 &&
        strictDrops >= 2 &&
        weightProfile.holdingStatus === 'none'
      ) {
        incidents.push({
          id: `inc_${school.id}_promoted_scrutiny`,
          schoolId: school.id,
          type: 'issue',
          title: 'Caneta Pesada sobre Recém-Promovida',
          description: `Recém-chegada ao ${division.shortName} com bandeira de peso ${weightProfile.flagWeightScore ?? 50}/100, a ${school.shortName} enfrentou régua implacável nas cabines de julgamento.`,
          penaltyTenths: 0,
        });
      } else if (
        (weightProfile.goodImpressionYearsCount ?? 0) >= 1 &&
        (weightProfile.goodImpressionBonus ?? 0) >= 0.45 &&
        benefitOfDoubtSaves >= 2 &&
        !isUnderprepared
      ) {
        incidents.push({
          id: `inc_${school.id}_good_impression`,
          schoolId: school.id,
          type: 'bonus',
          title: 'Boa Impressão nas Cabines (Últimos 4 Carnavais)',
          description: `As boas notas recentes da ${school.shortName} nos últimos 4 Carnavais renderam respeito e benefício da dúvida em décimos decisivos.`,
          penaltyTenths: 0,
        });
      } else if (weightProfile.impactTier === 'dominante' && benefitOfDoubtSaves >= 3 && !isUnderprepared) {
        incidents.push({
          id: `inc_${school.id}_shirt_weight`,
          schoolId: school.id,
          type: 'bonus',
          title: 'Peso de Camisa Decisivo nas Cabines',
          description: `${weightProfile.highlights.slice(0, 2).join(' e ')} garantiram benefício da dúvida em décimos limítrofes para a ${school.shortName}.`,
          penaltyTenths: 0,
        });
      }
    }

    const paradeNight = Math.min(reg.paradeNights, Math.floor(idx / schoolsPerNight) + 1);

    return {
      schoolId,
      paradeNight,
      paradeSlot: idx + 1,
      enredoTitle: enr?.title ?? `A História Viva de ${school.neighborhood}`,
      sambaComposers: samba?.composers ?? `Ala de Compositores da ${school.shortName}`,
      quesitos,
      incidents,
      totalPenaltyTenths,
      totalValidTenths,
      totalDiscardedTenths,
      finalTotalTenths: totalValidTenths + totalPenaltyTenths,
      rank: 0,
      isTied: false,
      status: 'safe',
      judgingWeight: weightProfile,
    };
  });

  // Blindagem Incaível da Holding Secreta (até 9 vagas):
  // Garante nos envelopes que as escolas da Holding recebam sempre as melhores notas,
  // fugindo das últimas colocações sem perder a disputa competitiva entre elas!
  enforceHoldingTopScoresInDivision(rawResults, division, schools, holdingMemberIds);

  const altaCupulaShieldIds = getAltaCupulaProtectedSchoolIds(context, division.id);
  const combinedProtectedIds = new Set<string>([...holdingMemberIds, ...altaCupulaShieldIds]);

  const calibrated = calibrateDivisionResultsMathematically(
    rawResults,
    division,
    schools,
    combinedProtectedIds
  );

  // Mod "Alta Cúpula" (Grupo Fechado): blindagem contra descenso, revezamento no Top 6 e dia da campeã
  return applyAltaCupulaModToDivisionResults(calibrated, division, context, holdingMemberIds);
}

function recalcResultTotals(res: SchoolParadeResult): void {
  let valid = 0;
  let discarded = 0;
  for (const qId of ALL_QUESITOS) {
    const q = res.quesitos[qId];
    if (!q) continue;
    valid += q.validSum;
    discarded += q.discardedSum;
  }
  res.totalValidTenths = valid;
  res.totalDiscardedTenths = discarded;
  res.finalTotalTenths = valid + res.totalPenaltyTenths;
}

/**
 * Recalibra realisticamente envelopes limítrofes (priorizando cabines de bastidores e tradicionalistas)
 * para garantir que as escolas da Holding Secreta ("incaíveis") tenham sempre as melhores pontuações
 * da apuração sem quebrar a matemática oficial de descarte nem a disputa interna pelo título!
 */
function enforceHoldingTopScoresInDivision(
  rawResults: SchoolParadeResult[],
  division: Division,
  schools: Record<string, School>,
  holdingMemberIds: Set<string>
): void {
  if (holdingMemberIds.size === 0) return;

  const holdingResults = rawResults.filter((r) => holdingMemberIds.has(r.schoolId));
  const nonHoldingResults = rawResults.filter((r) => !holdingMemberIds.has(r.schoolId));
  if (holdingResults.length === 0 || nonHoldingResults.length === 0) return;

  const reg = division.regulation;
  const validJudgesPerQuesito =
    reg.discardRule === 'highest_and_lowest'
      ? Math.max(1, reg.judgeCount - 2)
      : reg.discardRule === 'lowest'
        ? Math.max(1, reg.judgeCount - 1)
        : reg.judgeCount;
  const maxPossibleTenths = ALL_QUESITOS.length * validJudgesPerQuesito * 100;
  // Blindagem política NUNCA fabrica um gabarito perfeito artificial (270,0) — nota máxima se conquista na pista!
  const politicalLiftCap = maxPossibleTenths - 2;

  const archetypeLiftPriority: Record<JudgeArchetype, number> = {
    alinhado_bastidores: 0,
    tradicionalista: 1,
    sensivel_arquibancada: 2,
    tecnico_rigoroso: 3,
  };

  // Ordena protegidas por mérito original para preservar a hierarquia natural entre elas (e manter o título disputado)
  const sortedHolding = [...holdingResults].sort((a, b) => b.finalTotalTenths - a.finalTotalTenths);
  // Ordena não-membros do menor para o maior para identificar a zona real de perigo / rebaixamento
  const sortedNonHoldingAsc = [...nonHoldingResults].sort((a, b) => a.finalTotalTenths - b.finalTotalTenths);
  const relSlots = Math.max(1, reg.relegationCount || 1);
  const dangerIdx = Math.min(sortedNonHoldingAsc.length - 1, relSlots);
  const relegationZoneCeiling = sortedNonHoldingAsc[dangerIdx]?.finalTotalTenths ?? sortedNonHoldingAsc[0].finalTotalTenths;
  const medianNonHoldingTotal =
    sortedNonHoldingAsc[Math.floor(sortedNonHoldingAsc.length / 2)]?.finalTotalTenths ?? relegationZoneCeiling;

  const liftSingleEnvelope = (res: SchoolParadeResult): boolean => {
    let bestCandidate: { qId: QuesitoId; scoreIdx: number; rankKey: number } | null = null;
    for (const qId of ALL_QUESITOS) {
      const q = res.quesitos[qId];
      if (!q) continue;
      for (let i = 0; i < q.scores.length; i++) {
        const sc = q.scores[i];
        if (sc.value >= 100) continue;
        const archPrio = sc.judgeArchetype ? archetypeLiftPriority[sc.judgeArchetype] : 2;
        const discardPenalty = sc.discarded ? 50 : 0;
        const gapPenalty = (100 - sc.value) * 2;
        const rankKey = discardPenalty + archPrio * 10 + gapPenalty;
        if (!bestCandidate || rankKey < bestCandidate.rankKey) {
          bestCandidate = { qId, scoreIdx: i, rankKey };
        }
      }
    }
    if (!bestCandidate) return false;
    const q = res.quesitos[bestCandidate.qId];
    const nextRaw = q.scores.map((sc, idx) => {
      if (idx !== bestCandidate!.scoreIdx) {
        return {
          judgeIndex: sc.judgeIndex,
          value: sc.value,
          justification: sc.justification,
          judgeArchetype: sc.judgeArchetype,
        };
      }
      const nextVal = Math.min(100, sc.value + 1);
      return {
        judgeIndex: sc.judgeIndex,
        value: nextVal,
        justification: nextVal >= 100 ? undefined : sc.justification,
        judgeArchetype: sc.judgeArchetype,
      };
    });
    const recomputed = applyDiscardRule(nextRaw, reg.discardRule);
    res.quesitos[bestCandidate.qId] = {
      quesitoId: bestCandidate.qId,
      scores: recomputed.scores,
      validSum: recomputed.validSum,
      discardedSum: recomputed.discardedSum,
    };
    recalcResultTotals(res);
    return true;
  };

  // 1. Garante que TODA escola da Holding fique confortavelmente fora da zona de rebaixamento,
  //    preservando a dispersão realista de notas (sem clonar 270,0 para todas as integrantes!).
  for (let idx = 0; idx < sortedHolding.length; idx++) {
    const res = sortedHolding[idx];
    // Escolas melhor posicionadas da Holding recebem piso um pouco acima da mediana; as de desfile mais fraco ficam seguras acima da degola
    const tierCushion = idx === 0 ? 6 : idx <= 2 ? 4 : 2;
    const baseAnchor = idx <= 2 ? Math.max(relegationZoneCeiling + 3, medianNonHoldingTotal) : relegationZoneCeiling;
    const desiredFloor = Math.min(politicalLiftCap, baseAnchor + tierCushion);
    if (res.finalTotalTenths >= desiredFloor) continue;

    const beforeTotal = res.finalTotalTenths;
    let guard = 0;
    while (res.finalTotalTenths < desiredFloor && guard < 120) {
      const prev = res.finalTotalTenths;
      if (!liftSingleEnvelope(res)) break;
      guard++;
      if (res.finalTotalTenths === prev && guard > 80) break;
    }

    const liftedTenths = res.finalTotalTenths - beforeTotal;
    if (liftedTenths >= 3) {
      const sc = schools[res.schoolId];
      res.incidents.push({
        id: `inc_${res.schoolId}_holding_shield`,
        schoolId: res.schoolId,
        type: 'bonus',
        title: 'Blindagem da Cúpula nas Cabines',
        description: `A força política da Holding Secreta garantiu critérios favoráveis nas cabines para a ${sc?.shortName ?? 'agremiação'}, mantendo-a segura e longe da zona de rebaixamento.`,
        penaltyTenths: 0,
      });
    }
  }

  // 2. Salvaguarda final anti-rebaixamento: garante apenas que existam pelo menos `relSlots` escolas não-Holding
  //    abaixo da pior escola da Holding (caso alguma protegida tenha sofrido punição pesada de cronômetro).
  const lowestHoldingTotal = Math.min(...holdingResults.map((r) => r.finalTotalTenths));
  const nonHoldingNeedBelow = Math.min(nonHoldingResults.length, relSlots);
  const bottomCandidates = [...nonHoldingResults]
    .sort((a, b) => a.finalTotalTenths - b.finalTotalTenths)
    .slice(0, nonHoldingNeedBelow);

  for (const nonRes of bottomCandidates) {
    let guard = 0;
    while (nonRes.finalTotalTenths >= lowestHoldingTotal && guard < 40) {
      let bestTrim: { qId: QuesitoId; scoreIdx: number; rankKey: number } | null = null;
      for (const qId of ALL_QUESITOS) {
        const q = nonRes.quesitos[qId];
        if (!q) continue;
        for (let i = 0; i < q.scores.length; i++) {
          const sc = q.scores[i];
          if (sc.value <= 94 || sc.discarded) continue;
          const archPrio = sc.judgeArchetype ? archetypeLiftPriority[sc.judgeArchetype] : 2;
          const rankKey = archPrio * 10 + (100 - sc.value);
          if (!bestTrim || rankKey < bestTrim.rankKey) {
            bestTrim = { qId, scoreIdx: i, rankKey };
          }
        }
      }
      if (!bestTrim) break;
      const q = nonRes.quesitos[bestTrim.qId];
      const nextRaw = q.scores.map((sc, idx) => {
        if (idx !== bestTrim!.scoreIdx) {
          return {
            judgeIndex: sc.judgeIndex,
            value: sc.value,
            justification: sc.justification,
            judgeArchetype: sc.judgeArchetype,
          };
        }
        const nextVal = Math.max(90, sc.value - 1);
        const loss = (100 - nextVal) / 10;
        const moduleLabel = getVenueModuleLabel(division.city, sc.judgeIndex);
        const archLabel = JUDGE_ARCHETYPE_LABELS[sc.judgeArchetype ?? 'alinhado_bastidores'];
        return {
          judgeIndex: sc.judgeIndex,
          value: nextVal,
          justification:
            sc.justification ??
            `Tirou ${loss.toFixed(1).replace('.', ',')} no ${moduleLabel} (${archLabel}): Régua rigorosa da cabine na parte inferior da tabela.`,
          judgeArchetype: sc.judgeArchetype,
        };
      });
      const recomputed = applyDiscardRule(nextRaw, reg.discardRule);
      nonRes.quesitos[bestTrim.qId] = {
        quesitoId: bestTrim.qId,
        scores: recomputed.scores,
        validSum: recomputed.validSum,
        discardedSum: recomputed.discardedSum,
      };
      recalcResultTotals(nonRes);
      guard++;
    }
  }
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Crown,
  ImagePlus,
  Link2,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CityId, CrestMotif, DivisionId, GameState } from '../types/carnaval';
import { getDivisionOrderForCity } from '../data/leagues';
import { getLeagueDisplayAcronym } from '../engine/council';
import { formatCurrency } from '../engine/scoring';
import { SchoolCrest } from './SchoolCrest';

export interface FoundSchoolInput {
  name: string;
  shortName: string;
  neighborhood: string;
  nickname: string;
  city: CityId;
  divisionId: DivisionId;
  colors: {
    primary: string;
    secondary: string;
    tertiary: string;
  };
  motif: CrestMotif;
  emblemUrl?: string;
  role: 'president' | 'carnavalesco';
  playerName?: string;
}

interface FoundSchoolModalProps {
  state: GameState;
  initialCity: CityId;
  initialRole: 'president' | 'carnavalesco';
  initialPlayerName?: string;
  onClose: () => void;
  onCreate: (input: FoundSchoolInput) => void;
}

const MOTIF_OPTIONS: Array<{ id: CrestMotif; label: string }> = [
  { id: 'crown', label: 'Coroa' },
  { id: 'eagle', label: 'Águia' },
  { id: 'star', label: 'Estrela' },
  { id: 'drum', label: 'Bateria' },
  { id: 'lion', label: 'Leão' },
  { id: 'dragon', label: 'Dragão' },
  { id: 'sun', label: 'Sol' },
  { id: 'bird', label: 'Pássaro' },
  { id: 'flower', label: 'Flor' },
  { id: 'peacock', label: 'Pavão' },
  { id: 'diamond', label: 'Diamante' },
  { id: 'shield', label: 'Escudo' },
  { id: 'anchor', label: 'Âncora' },
  { id: 'sword', label: 'Espada' },
  { id: 'leaf', label: 'Folha' },
  { id: 'compass', label: 'Bússola' },
  { id: 'feather', label: 'Pena' },
  { id: 'bell', label: 'Sino' },
];

const COLOR_PRESETS: Array<{ label: string; colors: [string, string, string] }> = [
  { label: 'Azul e Ouro', colors: ['#103A7E', '#FFFFFF', '#D4AF37'] },
  { label: 'Verde e Rosa', colors: ['#007A3D', '#E83E8C', '#FFFFFF'] },
  { label: 'Vermelho e Branco', colors: ['#B91C1C', '#FFFFFF', '#D4AF37'] },
  { label: 'Ouro e Preto', colors: ['#18181B', '#D4AF37', '#FFFFFF'] },
  { label: 'Roxo e Prata', colors: ['#5B21B6', '#E5E7EB', '#D4AF37'] },
  { label: 'Verde e Branco', colors: ['#15803D', '#FFFFFF', '#FACC15'] },
  { label: 'Turquesa e Coral', colors: ['#0F766E', '#F97316', '#FFFFFF'] },
  { label: 'Grená e Dourado', colors: ['#7F1D1D', '#F2D675', '#FFFFFF'] },
];

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB antes da compressão

function getDefaultDivisionForCity(city: CityId): DivisionId {
  const order = getDivisionOrderForCity(city);
  return order[order.length - 1];
}

function getBaseStatsForTier(tier: number): { prestige: number; community: number; moral: number } {
  switch (tier) {
    case 1:
      return { prestige: 76, community: 78, moral: 58 };
    case 2:
      return { prestige: 66, community: 70, moral: 52 };
    case 3:
      return { prestige: 57, community: 64, moral: 46 };
    case 4:
      return { prestige: 50, community: 58, moral: 42 };
    case 5:
      return { prestige: 45, community: 54, moral: 38 };
    case 6:
      return { prestige: 42, community: 52, moral: 36 };
    default:
      return { prestige: 40, community: 50, moral: 35 };
  }
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const rawUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        // Preserva transparência de brasões PNG/SVG/WEBP
        const out = canvas.toDataURL('image/png');
        resolve(out);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function FoundSchoolModal({
  state,
  initialCity,
  initialRole,
  initialPlayerName = '',
  onClose,
  onCreate,
}: FoundSchoolModalProps) {
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [nickname, setNickname] = useState('');
  const [city, setCity] = useState<CityId>(initialCity);
  const divisionId: DivisionId = getDefaultDivisionForCity(city);
  const [role, setRole] = useState<'president' | 'carnavalesco'>(initialRole);
  const [playerName, setPlayerName] = useState(initialPlayerName);

  const [primary, setPrimary] = useState('#103A7E');
  const [secondary, setSecondary] = useState('#FFFFFF');
  const [tertiary, setTertiary] = useState('#D4AF37');
  const [motif, setMotif] = useState<CrestMotif>('crown');

  const [crestMode, setCrestMode] = useState<'svg' | 'upload' | 'url'>('svg');
  const [uploadedEmblem, setUploadedEmblem] = useState<string | null>(null);
  const [emblemUrlInput, setEmblemUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeDivision = state.divisions[divisionId];
  const activeLeague = state.leagues[activeDivision.leagueId];
  const baseStats = getBaseStatsForTier(activeDivision.tier);
  const estimatedBudget = Math.round(activeDivision.baseBudget * 0.9);

  const resolvedEmblemUrl =
    crestMode === 'upload'
      ? uploadedEmblem ?? undefined
      : crestMode === 'url' && isSafeImageUrl(emblemUrlInput)
        ? emblemUrlInput.trim()
        : undefined;

  const derivedShortName =
    shortName.trim() ||
    name
      .trim()
      .replace(/^(G\.?R\.?E\.?S\.?|S\.?R\.?E\.?S\.?|A\.?C\.?E\.?S\.?)\s+/i, '')
      .slice(0, 22) ||
    'Nova Escola';

  const previewSchool = {
    id: 'preview_new_school',
    shortName: derivedShortName,
    colors: { primary, secondary, tertiary },
    motif,
    emblemUrl: resolvedEmblemUrl,
  };

  const handleCityChange = (nextCity: CityId) => {
    setCity(nextCity);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Selecione um arquivo de imagem válido (PNG, JPG, WEBP ou SVG).');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('A imagem do brasão deve ter no máximo 5 MB.');
      return;
    }
    try {
      setError(null);
      const compressed = await compressImageFileToDataUrl(file);
      setUploadedEmblem(compressed);
      setCrestMode('upload');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar a imagem do brasão.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanNeighborhood = neighborhood.trim();

    if (cleanName.length < 3) {
      setError('Informe o nome oficial da escola de samba (mínimo 3 caracteres).');
      return;
    }
    if (cleanNeighborhood.length < 2) {
      setError('Informe o bairro ou comunidade da escola.');
      return;
    }
    if (crestMode === 'url' && emblemUrlInput.trim() && !isSafeImageUrl(emblemUrlInput)) {
      setError('Informe uma URL de imagem válida começando com https:// ou http://.');
      return;
    }

    setError(null);
    onCreate({
      name: cleanName,
      shortName: derivedShortName,
      neighborhood: cleanNeighborhood,
      nickname: nickname.trim() || `A caçula de ${cleanNeighborhood}`,
      city,
      divisionId,
      colors: { primary, secondary, tertiary },
      motif,
      emblemUrl: resolvedEmblemUrl,
      role,
      playerName: playerName.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="found-school-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#252B3B] bg-[#0B0E14] text-[#F1EFEA] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#252B3B] bg-[#11141C] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F2D675]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 id="found-school-title" className="font-display text-base sm:text-lg font-semibold text-[#F7F5F0]">
                Fundar Nova Escola de Samba
              </h2>
              <p className="text-xs text-[#98A0B3]">
                Crie sua agremiação do zero, personalize as cores e defina o brasão oficial para estrear em {state.year}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#98A0B3] transition-colors hover:bg-white/5 hover:text-[#F1EFEA] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 sm:gap-6 sm:p-6 lg:grid-cols-12">
          {/* Coluna esquerda: Prévia ao vivo do Pavilhão */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#D4AF37]">
                Prévia do Pavilhão
              </div>
              <div className="mt-4 flex flex-col items-center text-center">
                <SchoolCrest school={previewSchool} size={96} />
                <h3 className="mt-3 text-base font-semibold text-[#F7F5F0] break-words w-full">
                  {name.trim() || 'G.R.E.S. Sua Escola'}
                </h3>
                <p className="mt-0.5 text-xs text-[#98A0B3]">
                  {neighborhood.trim() || 'Seu Bairro'} · Fund. {state.year}
                </p>
                <p className="mt-1 text-xs italic text-[#7B849B]">
                  {nickname.trim() || 'A caçula da avenida'}
                </p>
              </div>

              <div className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full">
                <div className="flex-1" style={{ backgroundColor: primary }} />
                <div className="flex-1" style={{ backgroundColor: secondary }} />
                <div className="flex-1" style={{ backgroundColor: tertiary }} />
              </div>

              <dl className="mt-4 space-y-2 border-t border-white/8 pt-4 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#7B849B]">Liga / Divisão</dt>
                  <dd className="text-right font-medium text-[#F1EFEA]">
                    {activeLeague.acronym} · {activeDivision.shortName}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#7B849B]">Caixa inicial</dt>
                  <dd className="font-mono tabular-nums text-[#F2D675]">
                    {formatCurrency(estimatedBudget)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#7B849B]">Prestígio / Comun.</dt>
                  <dd className="font-mono tabular-nums text-[#C6CBD6]">
                    {baseStats.prestige} / {baseStats.community}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#7B849B]">Moral na liga</dt>
                  <dd className="font-mono tabular-nums text-[#C6CBD6]">
                    {baseStats.moral}/100
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#7B849B]">Ordem de estreia</dt>
                  <dd className="text-right text-[#D4AF37]">Abre a 1ª noite</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Coluna direita: Formulário */}
          <div className="space-y-5 lg:col-span-8">
            {error && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {error}
              </div>
            )}

            {/* Dados básicos */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#C6CBD6]">Nome oficial *</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: G.R.E.S. Unidos da Aurora"
                  maxLength={60}
                  required
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-sm text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#C6CBD6]">Nome curto (placar)</span>
                <input
                  type="text"
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="Auto (ex: Unidos da Aurora)"
                  maxLength={24}
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-sm text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#C6CBD6]">Bairro / Comunidade *</span>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder={city === 'RJ' ? 'Ex: Méier, Madureira...' : 'Ex: Mooca, Santana...'}
                  maxLength={32}
                  required
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-sm text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#C6CBD6]">Alcunha / Lema</span>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ex: A Estrela do Subúrbio"
                  maxLength={44}
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-sm text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>
            </div>

            {/* Cidade, divisão e cargo */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <span className="text-xs font-medium text-[#C6CBD6]">Carnaval</span>
                <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-lg border border-[#252B3B] bg-[#11141C] p-1">
                  {(['RJ', 'SP'] as CityId[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleCityChange(c)}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        city === c
                          ? 'bg-[#D4AF37] text-[#090B10]'
                          : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                      }`}
                    >
                      {c === 'RJ' ? 'Rio de Janeiro' : 'São Paulo'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#C6CBD6]">Divisão de estreia</span>
                <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-[#252B3B] bg-[#11141C]/80 px-3 py-2 text-xs text-[#F1EFEA]">
                  <span className="truncate font-medium">
                    {city === 'RJ'
                      ? `${activeDivision.name} (${getLeagueDisplayAcronym(state, activeDivision.leagueId)})`
                      : `${activeDivision.name} · Avaliação (${getLeagueDisplayAcronym(state, activeDivision.leagueId)})`}
                  </span>
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                </div>
                <p className="mt-1 text-[10px] text-[#7B849B]">
                  Obrigatório iniciar na divisão de avaliação.
                </p>
              </div>

              <div>
                <span className="text-xs font-medium text-[#C6CBD6]">Seu cargo na fundação</span>
                <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-lg border border-[#252B3B] bg-[#11141C] p-1">
                  <button
                    type="button"
                    onClick={() => setRole('president')}
                    className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      role === 'president'
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    <Crown className="h-3 w-3" />
                    Presidente
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('carnavalesco')}
                    className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      role === 'carnavalesco'
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    <Palette className="h-3 w-3" />
                    Carnavalesco(a)
                  </button>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#C6CBD6]">
                  {role === 'president' ? 'Nome do(a) presidente fundador(a)' : 'Seu nome de carnavalesco(a)'}
                </span>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder={role === 'president' ? 'Ex: Seu Nome' : 'Ex: Seu Nome'}
                  maxLength={40}
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>
            </div>

            {/* Cores oficiais */}
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F1EFEA]">Cores oficiais do pavilhão</span>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      title={preset.label}
                      onClick={() => {
                        setPrimary(preset.colors[0]);
                        setSecondary(preset.colors[1]);
                        setTertiary(preset.colors[2]);
                      }}
                      className="flex h-5 w-8 overflow-hidden rounded border border-white/20 transition-transform hover:scale-105 cursor-pointer"
                    >
                      <span className="flex-1" style={{ backgroundColor: preset.colors[0] }} />
                      <span className="flex-1" style={{ backgroundColor: preset.colors[1] }} />
                      <span className="flex-1" style={{ backgroundColor: preset.colors[2] }} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                {[
                  { label: 'Primária', value: primary, onChange: setPrimary },
                  { label: 'Secundária', value: secondary, onChange: setSecondary },
                  { label: 'Terciária', value: tertiary, onChange: setTertiary },
                ].map((c) => (
                  <label
                    key={c.label}
                    className="flex items-center gap-2 rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs cursor-pointer"
                  >
                    <input
                      type="color"
                      value={c.value}
                      onChange={(e) => c.onChange(e.target.value)}
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="min-w-0 truncate text-[#C6CBD6]">{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Brasão / Emblema */}
            <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F1EFEA]">Brasão / Emblema</span>
                <div className="inline-flex rounded-lg border border-[#252B3B] bg-[#0B0E14] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCrestMode('svg')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      crestMode === 'svg'
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    <Shield className="h-3 w-3" />
                    Heráldico
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrestMode('upload')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      crestMode === 'upload'
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    <ImagePlus className="h-3 w-3" />
                    Enviar imagem
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrestMode('url')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      crestMode === 'url'
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'text-[#98A0B3] hover:text-[#F1EFEA]'
                    }`}
                  >
                    <Link2 className="h-3 w-3" />
                    URL
                  </button>
                </div>
              </div>

              {crestMode === 'svg' && (
                <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  {MOTIF_OPTIONS.map((opt) => {
                    const active = motif === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMotif(opt.id)}
                        className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[10px] transition-colors cursor-pointer ${
                          active
                            ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#F2D675]'
                            : 'border-[#252B3B] bg-[#0B0E14] text-[#98A0B3] hover:border-[#3A435B] hover:text-[#F1EFEA]'
                        }`}
                      >
                        <SchoolCrest
                          school={{
                            id: `opt_${opt.id}`,
                            shortName: opt.label,
                            colors: { primary, secondary, tertiary },
                            motif: opt.id,
                          }}
                          size={30}
                        />
                        <span className="truncate w-full text-center">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {crestMode === 'upload' && (
                <div className="mt-3 flex flex-col gap-3 rounded-lg border border-dashed border-[#343C52] bg-[#0B0E14] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-[#98A0B3]">
                    {uploadedEmblem ? (
                      <span className="text-emerald-400 font-medium">
                        Brasão carregado e otimizado (256×256 PNG).
                      </span>
                    ) : (
                      'Envie um arquivo PNG, JPG, WEBP ou SVG (até 5 MB). Imagens com fundo transparente ficam ótimas.'
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#171B26] px-3 py-1.5 text-xs font-medium text-[#F2D675] hover:bg-[#1E2434] cursor-pointer"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {uploadedEmblem ? 'Trocar arquivo' : 'Escolher arquivo'}
                    </button>
                    {uploadedEmblem && (
                      <button
                        type="button"
                        onClick={() => setUploadedEmblem(null)}
                        aria-label="Remover imagem"
                        className="rounded-lg border border-red-500/35 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {crestMode === 'url' && (
                <div className="mt-3 space-y-1.5">
                  <input
                    type="url"
                    value={emblemUrlInput}
                    onChange={(e) => setEmblemUrlInput(e.target.value)}
                    placeholder="https://exemplo.com/brasao.png"
                    className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
                  />
                  <p className="text-[11px] text-[#7B849B]">
                    Se a imagem não carregar, o jogo usa automaticamente o brasão heráldico com suas cores.
                  </p>
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/8 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#252B3B] bg-[#11141C] px-4 py-2 text-xs font-medium text-[#C6CBD6] hover:text-[#F1EFEA] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#090B10] transition-colors hover:bg-[#E4C252] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Fundar Escola e Estrear em {state.year}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

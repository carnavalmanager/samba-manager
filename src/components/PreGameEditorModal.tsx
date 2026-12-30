/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  Building2,
  Crown,
  Download,
  Landmark,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sliders,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_STAFF_ROLES,
  CityId,
  DivisionId,
  GameState,
  LeagueId,
  MAX_SAFE_GAME_YEAR,
  Professional,
  STAFF_ROLE_LABELS,
  School,
  StaffRole,
} from '../types/carnaval';
import {
  forceRefreshWikipediaEmblem,
  getCachedSchoolEmblemUrl,
  getLocalSchoolEmblemUrl,
  resolveWikipediaEmblemUrl,
} from '../data/schoolEmblems';
import { SchoolCrest } from './SchoolCrest';
import { AltaCupulaEditorPanel } from './AltaCupulaEditorPanel';

function safeNum(raw: string, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

interface PreGameEditorModalProps {
  state: GameState;
  onApplyState: (nextState: GameState) => void;
  onResetDefault: () => void;
  onClose: () => void;
  initialTab?: EditorTab;
  isInGame?: boolean;
}

export type EditorTab = 'schools' | 'staff' | 'leagues' | 'patrons' | 'alta_cupula' | 'json';

export function PreGameEditorModal({
  state,
  onApplyState,
  onResetDefault,
  onClose,
  initialTab = 'schools',
  isInGame = false,
}: PreGameEditorModalProps) {
  const [draft, setDraft] = useState<GameState>(() => JSON.parse(JSON.stringify(state)) as GameState);
  const [tab, setTab] = useState<EditorTab>(initialTab);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Escolas
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolCityFilter, setSchoolCityFilter] = useState<'all' | CityId>('all');
  const schoolList = useMemo(
    () =>
      Object.values(draft.schools)
        .filter((s) => {
          if (schoolCityFilter !== 'all' && s.city !== schoolCityFilter) return false;
          if (!schoolSearch.trim()) return true;
          const q = schoolSearch.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.shortName.toLowerCase().includes(q) ||
            (s.presidentName ?? '').toLowerCase().includes(q)
          );
        })
        .sort((a, b) => a.shortName.localeCompare(b.shortName)),
    [draft.schools, schoolCityFilter, schoolSearch]
  );
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(
    () => Object.keys(state.schools)[0] ?? ''
  );
  const selectedSchool: School | undefined = draft.schools[selectedSchoolId];

  // Profissionais
  const [proSearch, setProSearch] = useState('');
  const [proRoleFilter, setProRoleFilter] = useState<'all' | StaffRole>('all');
  const proList = useMemo(
    () =>
      Object.values(draft.professionals)
        .filter((p) => {
          if (proRoleFilter !== 'all' && p.role !== proRoleFilter) return false;
          if (!proSearch.trim()) return true;
          return p.name.toLowerCase().includes(proSearch.toLowerCase());
        })
        .sort((a, b) => b.overall - a.overall)
        .slice(0, 120),
    [draft.professionals, proRoleFilter, proSearch]
  );
  const [selectedProId, setSelectedProId] = useState<string>(
    () => Object.keys(state.professionals)[0] ?? ''
  );
  const selectedPro: Professional | undefined = draft.professionals[selectedProId];

  // Ligas & Divisões
  const [selectedDivId, setSelectedDivId] = useState<DivisionId>(
    () => (Object.keys(state.divisions)[0] as DivisionId) ?? 'RJ_ESPECIAL'
  );
  const selectedDiv = draft.divisions[selectedDivId];
  const selectedLeague = selectedDiv ? draft.leagues[selectedDiv.leagueId] : undefined;

  // Contraventores
  const patronList = useMemo(() => Object.values(draft.patrons ?? {}), [draft.patrons]);
  const [selectedPatronId, setSelectedPatronId] = useState<string>(
    () => Object.keys(state.patrons ?? {})[0] ?? ''
  );
  const selectedPatron = draft.patrons?.[selectedPatronId];

  // JSON
  const [jsonImportText, setJsonImportText] = useState('');
  const [emblemBusy, setEmblemBusy] = useState(false);
  const [emblemFeedback, setEmblemFeedback] = useState<string | null>(null);
  const [crestVersion, setCrestVersion] = useState(0);

  const buildFallbackCrestSvg = (school: School): string => {
    const c1 = school.colors.primary || '#D4AF37';
    const c2 = school.colors.secondary || '#11141C';
    const c3 = school.colors.tertiary || '#FFFFFF';
    const initials = school.shortName
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || school.shortName.slice(0, 2).toUpperCase();
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <clipPath id="shield"><path d="M128 16 L220 48 V128 C220 186 176 226 128 242 C80 226 36 186 36 128 V48 Z"/></clipPath>
  </defs>
  <g clip-path="url(#shield)">
    <rect x="0" y="0" width="128" height="256" fill="${c1}"/>
    <rect x="128" y="0" width="128" height="256" fill="${c2}"/>
    <path d="M36 175 L220 80 L220 112 L36 207 Z" fill="${c3}" opacity="0.28"/>
  </g>
  <path d="M128 16 L220 48 V128 C220 186 176 226 128 242 C80 226 36 186 36 128 V48 Z" fill="none" stroke="#D4AF37" stroke-width="10"/>
  <circle cx="128" cy="124" r="46" fill="#0B0E14" fill-opacity="0.72" stroke="#D4AF37" stroke-width="4"/>
  <text x="128" y="139" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="bold" fill="#F7F5F0">${initials}</text>
</svg>`;
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  };

  const handleDownloadSchoolEmblem = async (school: School) => {
    setEmblemBusy(true);
    setEmblemFeedback(null);
    const slug = school.shortName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    try {
      let sourceUrl: string | null | undefined =
        school.emblemUrl || getLocalSchoolEmblemUrl(school.id) || getCachedSchoolEmblemUrl(school.id);
      if (!sourceUrl) {
        sourceUrl = await resolveWikipediaEmblemUrl(school.id, school.name);
      }

      if (sourceUrl) {
        try {
          const res = await fetch(sourceUrl, { mode: 'cors' });
          if (res.ok) {
            const blob = await res.blob();
            const mime = blob.type.toLowerCase();
            const ext = mime.includes('svg')
              ? 'svg'
              : mime.includes('webp')
                ? 'webp'
                : mime.includes('jpeg') || mime.includes('jpg')
                  ? 'jpg'
                  : 'png';
            triggerBlobDownload(blob, `emblema_${slug || school.id}.${ext}`);
            setEmblemFeedback(`Emblema de ${school.shortName} baixado (.${ext})!`);
            return;
          }
        } catch {
          // fallback para data URL ou brasão SVG
        }
        if (sourceUrl.startsWith('data:')) {
          const a = document.createElement('a');
          a.href = sourceUrl;
          a.download = `emblema_${slug || school.id}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setEmblemFeedback(`Emblema personalizado de ${school.shortName} baixado!`);
          return;
        }
      }

      // Fallback garantido (funciona em computador e celular mesmo offline/CORS)
      const svg = buildFallbackCrestSvg(school);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      triggerBlobDownload(blob, `emblema_${slug || school.id}.svg`);
      setEmblemFeedback(`Brasão SVG de ${school.shortName} baixado no dispositivo!`);
    } finally {
      setEmblemBusy(false);
    }
  };

  const handleRefreshWikiEmblem = async (school: School) => {
    setEmblemBusy(true);
    setEmblemFeedback('Buscando emblema oficial na Wikipédia...');
    try {
      const url = await forceRefreshWikipediaEmblem(school.id, school.name);
      if (url) {
        patchSchool(school.id, { emblemUrl: url });
        setCrestVersion((v) => v + 1);
        setEmblemFeedback(`Emblema oficial encontrado na Wikipédia para ${school.shortName}!`);
      } else {
        setEmblemFeedback(`Nenhum arquivo de emblema encontrado na Wikipédia para ${school.shortName}.`);
      }
    } finally {
      setEmblemBusy(false);
    }
  };

  const handleUploadSchoolEmblem = (school: School, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setEmblemFeedback('Selecione um arquivo de imagem válido (PNG, JPG, SVG ou WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        patchSchool(school.id, { emblemUrl: result });
        setCrestVersion((v) => v + 1);
        setEmblemFeedback(`Emblema de ${school.shortName} atualizado a partir do arquivo!`);
      }
    };
    reader.readAsDataURL(file);
  };

  const patchSchool = (id: string, patch: Partial<School>) => {
    setDraft((prev) => ({
      ...prev,
      schools: {
        ...prev.schools,
        [id]: { ...prev.schools[id], ...patch },
      },
    }));
  };

  const patchPro = (id: string, patch: Partial<Professional>) => {
    setDraft((prev) => ({
      ...prev,
      professionals: {
        ...prev.professionals,
        [id]: { ...prev.professionals[id], ...patch },
      },
    }));
  };

  const handleCreatePro = () => {
    const id = `custom_pro_${Date.now()}`;
    const newPro: Professional = {
      id,
      name: 'Novo Profissional',
      role: 'carnavalesco',
      cityOrigin: 'RJ',
      overall: 80,
      reputation: 78,
      age: 35,
      salary: 120_000,
      contractYears: 0,
      schoolId: null,
      affinitySchoolIds: [],
      bio: 'Criado no Editor Completo do Jogo.',
      attributes: { criatividade: 80, luxo: 80, leituraEnredo: 80 },
    };
    setDraft((prev) => ({
      ...prev,
      professionals: { [id]: newPro, ...prev.professionals },
    }));
    setSelectedProId(id);
    setStatusMsg('Novo profissional criado! Edite os dados ao lado.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apoteose_database_${draft.year}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg('Arquivo JSON exportado com sucesso.');
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(jsonImportText) as GameState;
      if (!parsed || !parsed.schools || !parsed.divisions || !parsed.professionals) {
        setStatusMsg('JSON inválido: precisa conter schools, divisions e professionals.');
        return;
      }
      setDraft(parsed);
      setStatusMsg('Banco de dados JSON carregado no editor! Clique em "Salvar Alterações".');
    } catch {
      setStatusMsg('Erro ao ler JSON. Verifique a sintaxe.');
    }
  };

  const handleSaveAll = () => {
    onApplyState({ ...draft, lastSavedAt: new Date().toISOString() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-5">
      <div className="flex h-[94dvh] sm:h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#252B3B] bg-[#090B10] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252B3B] bg-[#0D1017] px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/12 text-[#F2D675]">
              <Sliders className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#F7F5F0]">
                {isInGame ? 'Editor do Jogo & Mods' : 'Editor Completo do Jogo (Pré-Partida)'}
              </h2>
              <p className="text-[11px] text-[#98A0B3]">
                Edite escolas, quadras, emblemas, presidentes, segmentos, ligas, regulamentos, contraventores e o mod Alta Cúpula.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveAll}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] whitespace-nowrap cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar Alterações
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar editor"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#252B3B] text-[#98A0B3] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sub-abas */}
        <div className="flex max-w-full items-center gap-1 overflow-x-auto border-b border-[#252B3B] bg-[#0D1017]/60 px-3 sm:px-4 no-scrollbar touch-scroll-x">
          {[
            { id: 'schools' as const, label: `Escolas (${Object.keys(draft.schools).length})`, icon: Building2 },
            { id: 'staff' as const, label: `Segmentos (${Object.keys(draft.professionals).length})`, icon: Users },
            { id: 'leagues' as const, label: `Ligas & Regulamentos (${Object.keys(draft.divisions).length})`, icon: Landmark },
            { id: 'patrons' as const, label: `Contraventores (${patronList.length})`, icon: Shield },
            {
              id: 'alta_cupula' as const,
              label: draft.altaCupulaMod?.enabled ? 'Alta Cúpula · ON' : 'Alta Cúpula',
              icon: Crown,
            },
            { id: 'json' as const, label: 'Geral & JSON', icon: Download },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  tab === item.id
                    ? 'border-[#D4AF37] text-[#F2D675]'
                    : item.id === 'alta_cupula' && draft.altaCupulaMod?.enabled
                      ? 'border-transparent text-emerald-300 hover:text-emerald-200'
                      : 'border-transparent text-[#98A0B3] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {statusMsg && (
          <div className="border-b border-[#D4AF37]/30 bg-[#D4AF37]/10 px-5 py-2 text-xs text-[#F2D675]">
            {statusMsg}
          </div>
        )}

        {/* Conteúdo */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {/* ESCOLAS */}
          {tab === 'schools' && (
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-4">
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#667085]" />
                    <input
                      type="text"
                      value={schoolSearch}
                      onChange={(e) => setSchoolSearch(e.target.value)}
                      placeholder="Buscar escola ou presidente..."
                      className="w-full rounded-lg border border-[#252B3B] bg-[#11141C] py-2 pl-8 pr-3 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <select
                    value={schoolCityFilter}
                    onChange={(e) => setSchoolCityFilter(e.target.value as 'all' | CityId)}
                    className="rounded-lg border border-[#252B3B] bg-[#11141C] px-2 text-xs text-[#F1EFEA]"
                  >
                    <option value="all">RJ/SP</option>
                    <option value="RJ">RJ</option>
                    <option value="SP">SP</option>
                  </select>
                </div>
                <div className="max-h-[58vh] space-y-1 overflow-y-auto pr-1">
                  {schoolList.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSchoolId(s.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs cursor-pointer ${
                        selectedSchoolId === s.id
                          ? 'border-[#D4AF37]/60 bg-[#D4AF37]/12 text-[#F7F5F0]'
                          : 'border-[#252B3B] bg-[#11141C] text-[#C6CBD6] hover:bg-white/[0.03]'
                      }`}
                    >
                      <SchoolCrest school={s} size={24} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{s.shortName}</div>
                        <div className="truncate text-[10px] text-[#7B849B]">
                          {s.city} · {draft.divisions[s.divisionId]?.shortName}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {selectedSchool && (
                <div className="space-y-4 rounded-xl border border-[#252B3B] bg-[#11141C] p-5 lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
                    <div className="flex items-center gap-3">
                      <SchoolCrest
                        key={`${selectedSchool.id}_${crestVersion}_${selectedSchool.emblemUrl ?? 'wiki'}`}
                        school={selectedSchool}
                        size={52}
                      />
                      <div>
                        <h3 className="font-display text-lg font-semibold text-[#F7F5F0]">
                          {selectedSchool.name}
                        </h3>
                        <div className="text-xs text-[#98A0B3]">ID: {selectedSchool.id}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={emblemBusy}
                        onClick={() => void handleDownloadSchoolEmblem(selectedSchool)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 disabled:opacity-50 cursor-pointer"
                        title="Baixar arquivo do emblema no computador ou celular"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Baixar Emblema
                      </button>

                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#0D1017] px-2.5 py-1.5 text-[11px] font-medium text-[#C6CBD6] hover:border-[#D4AF37]/50 hover:text-white cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        Enviar Imagem
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] ?? null;
                            handleUploadSchoolEmblem(selectedSchool, f);
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        disabled={emblemBusy}
                        onClick={() => void handleRefreshWikiEmblem(selectedSchool)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#0D1017] px-2.5 py-1.5 text-[11px] font-medium text-[#C6CBD6] hover:border-[#D4AF37]/50 hover:text-white disabled:opacity-50 cursor-pointer"
                        title="Buscar emblema oficial atualizado na Wikipédia"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${emblemBusy ? 'animate-spin' : ''}`} />
                        Wikipédia
                      </button>
                    </div>
                  </div>

                  {emblemFeedback && (
                    <div className="rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/5 px-3 py-1.5 text-[11px] text-[#F2D675]">
                      {emblemFeedback}
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Nome Completo</span>
                      <input
                        type="text"
                        value={selectedSchool.name}
                        onChange={(e) => patchSchool(selectedSchool.id, { name: e.target.value })}
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Nome Curto</span>
                      <input
                        type="text"
                        value={selectedSchool.shortName}
                        onChange={(e) => patchSchool(selectedSchool.id, { shortName: e.target.value })}
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Presidente da Escola</span>
                      <input
                        type="text"
                        value={selectedSchool.presidentName ?? ''}
                        onChange={(e) => patchSchool(selectedSchool.id, { presidentName: e.target.value })}
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Divisão / Grupo</span>
                      <select
                        value={selectedSchool.divisionId}
                        onChange={(e) => {
                          const nextDivId = e.target.value as DivisionId;
                          const nextDiv = draft.divisions[nextDivId];
                          patchSchool(selectedSchool.id, {
                            divisionId: nextDivId,
                            city: nextDiv?.city ?? selectedSchool.city,
                          });
                        }}
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                      >
                        {Object.values(draft.divisions).map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.city} · {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Caixa Atual (R$)</span>
                      <input
                        type="number"
                        value={selectedSchool.budget}
                        onChange={(e) => patchSchool(selectedSchool.id, { budget: safeNum(e.target.value, 0) })}
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Receita Base Anual (R$)</span>
                      <input
                        type="number"
                        value={selectedSchool.annualRevenue}
                        onChange={(e) => patchSchool(selectedSchool.id, { annualRevenue: Math.max(0, safeNum(e.target.value, 0)) })}
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Prestígio (1–100)</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={selectedSchool.prestige}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, {
                            prestige: Math.max(1, Math.min(100, safeNum(e.target.value, selectedSchool.prestige))),
                          })
                        }
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Comunidade (1–100)</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={selectedSchool.community}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, {
                            community: Math.max(1, Math.min(100, safeNum(e.target.value, selectedSchool.community))),
                          })
                        }
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Títulos Grupo Especial</span>
                      <input
                        type="number"
                        min={0}
                        value={selectedSchool.historicalTitles}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, { historicalTitles: Math.max(0, Math.round(safeNum(e.target.value, 0))) })
                        }
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Títulos de Acesso</span>
                      <input
                        type="number"
                        min={0}
                        value={selectedSchool.accessTitles}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, { accessTitles: Math.max(0, Math.round(safeNum(e.target.value, 0))) })
                        }
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="text-[#98A0B3]">URL do Emblema / Brasão (opcional — vazio usa Wikipédia/SVG)</span>
                      <input
                        type="text"
                        value={selectedSchool.emblemUrl ?? ''}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, { emblemUrl: e.target.value.trim() || undefined })
                        }
                        placeholder="https://..."
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                      />
                    </label>
                  </div>

                  {/* Infraestrutura / Quadra / Cores */}
                  <div className="grid gap-3 border-t border-white/8 pt-3 sm:grid-cols-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Nível da Quadra (1–5)</span>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={selectedSchool.infrastructure?.quadraLevel ?? 2}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, {
                            infrastructure: {
                              barracaoLevel: selectedSchool.infrastructure?.barracaoLevel ?? 2,
                              quadraLevel: Math.max(1, Math.min(5, Math.round(safeNum(e.target.value, 2)))),
                              socioTorcedorLevel: selectedSchool.infrastructure?.socioTorcedorLevel ?? 0,
                              socioMembers: selectedSchool.infrastructure?.socioMembers ?? 0,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Nível do Barracão (1–5)</span>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={selectedSchool.infrastructure?.barracaoLevel ?? 2}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, {
                            infrastructure: {
                              barracaoLevel: Math.max(1, Math.min(5, Math.round(safeNum(e.target.value, 2)))),
                              quadraLevel: selectedSchool.infrastructure?.quadraLevel ?? 2,
                              socioTorcedorLevel: selectedSchool.infrastructure?.socioTorcedorLevel ?? 0,
                              socioMembers: selectedSchool.infrastructure?.socioMembers ?? 0,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#98A0B3]">Sócio-Torcedor (0–5)</span>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={selectedSchool.infrastructure?.socioTorcedorLevel ?? 0}
                        onChange={(e) =>
                          patchSchool(selectedSchool.id, {
                            infrastructure: {
                              barracaoLevel: selectedSchool.infrastructure?.barracaoLevel ?? 2,
                              quadraLevel: selectedSchool.infrastructure?.quadraLevel ?? 2,
                              socioTorcedorLevel: Math.max(0, Math.min(5, Math.round(safeNum(e.target.value, 0)))),
                              socioMembers: selectedSchool.infrastructure?.socioMembers ?? 0,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                      />
                    </label>
                    {(['primary', 'secondary', 'tertiary'] as const).map((ck) => (
                      <label key={ck} className="flex items-center justify-between rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2">
                        <span className="text-[#98A0B3]">
                          Cor {ck === 'primary' ? '1ª' : ck === 'secondary' ? '2ª' : '3ª'}
                        </span>
                        <input
                          type="color"
                          value={selectedSchool.colors[ck]}
                          onChange={(e) =>
                            patchSchool(selectedSchool.id, {
                              colors: { ...selectedSchool.colors, [ck]: e.target.value },
                            })
                          }
                          className="h-6 w-10 cursor-pointer rounded bg-transparent"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PROFISSIONAIS / SEGMENTOS */}
          {tab === 'staff' && (
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-4">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={proSearch}
                    onChange={(e) => setProSearch(e.target.value)}
                    placeholder="Buscar nome..."
                    className="flex-1 rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-2 text-xs text-[#F1EFEA]"
                  />
                  <button
                    type="button"
                    onClick={handleCreatePro}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-2 text-xs font-semibold text-[#090B10] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Novo
                  </button>
                </div>
                <select
                  value={proRoleFilter}
                  onChange={(e) => setProRoleFilter(e.target.value as 'all' | StaffRole)}
                  className="w-full rounded-lg border border-[#252B3B] bg-[#11141C] px-3 py-1.5 text-xs text-[#F1EFEA]"
                >
                  <option value="all">Todos os cargos</option>
                  {ALL_STAFF_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {STAFF_ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <div className="max-h-[54vh] space-y-1 overflow-y-auto pr-1">
                  {proList.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProId(p.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs cursor-pointer ${
                        selectedProId === p.id
                          ? 'border-[#D4AF37]/60 bg-[#D4AF37]/12 text-[#F7F5F0]'
                          : 'border-[#252B3B] bg-[#11141C] text-[#C6CBD6]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="truncate text-[10px] text-[#7B849B]">
                          {STAFF_ROLE_LABELS[p.role]} ·{' '}
                          {p.schoolId ? draft.schools[p.schoolId]?.shortName : 'Livre'}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#F2D675]">{p.overall}</span>
                    </button>
                  ))}
                </div>
              </div>

              {selectedPro && (
                <div className="grid h-fit gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-5 sm:grid-cols-2 lg:col-span-8 text-xs">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[#98A0B3]">Nome do Profissional / Casal</span>
                    <input
                      type="text"
                      value={selectedPro.name}
                      onChange={(e) => patchPro(selectedPro.id, { name: e.target.value })}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Cargo</span>
                    <select
                      value={selectedPro.role}
                      onChange={(e) => patchPro(selectedPro.id, { role: e.target.value as StaffRole })}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                    >
                      {ALL_STAFF_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {STAFF_ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Escola Atual</span>
                    <select
                      value={selectedPro.schoolId ?? ''}
                      onChange={(e) =>
                        patchPro(selectedPro.id, {
                          schoolId: e.target.value || null,
                          contractYears: e.target.value ? Math.max(1, selectedPro.contractYears) : 0,
                        })
                      }
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                    >
                      <option value="">Agente Livre</option>
                      {Object.values(draft.schools)
                        .sort((a, b) => a.shortName.localeCompare(b.shortName))
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.shortName} ({s.city})
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Overall (40–99)</span>
                    <input
                      type="number"
                      min={40}
                      max={99}
                      value={selectedPro.overall}
                      onChange={(e) =>
                        patchPro(selectedPro.id, { overall: Math.max(40, Math.min(99, Math.round(safeNum(e.target.value, selectedPro.overall)))) })
                      }
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Reputação (20–100)</span>
                    <input
                      type="number"
                      min={20}
                      max={100}
                      value={selectedPro.reputation ?? selectedPro.overall}
                      onChange={(e) =>
                        patchPro(selectedPro.id, {
                          reputation: Math.max(20, Math.min(100, Math.round(safeNum(e.target.value, selectedPro.reputation ?? selectedPro.overall)))),
                        })
                      }
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Salário Anual (R$)</span>
                    <input
                      type="number"
                      min={10000}
                      value={selectedPro.salary}
                      onChange={(e) => patchPro(selectedPro.id, { salary: Math.max(10000, safeNum(e.target.value, selectedPro.salary)) })}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Anos de Contrato</span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={selectedPro.contractYears}
                      onChange={(e) => patchPro(selectedPro.id, { contractYears: Math.max(0, Math.min(10, Math.round(safeNum(e.target.value, selectedPro.contractYears)))) })}
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* LIGAS & REGULAMENTOS */}
          {tab === 'leagues' && selectedDiv && selectedLeague && (
            <div className="grid gap-4 lg:grid-cols-12 text-xs">
              <div className="space-y-1 lg:col-span-4">
                {Object.values(draft.divisions).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDivId(d.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left cursor-pointer ${
                      selectedDivId === d.id
                        ? 'border-[#D4AF37]/60 bg-[#D4AF37]/12 text-[#F7F5F0]'
                        : 'border-[#252B3B] bg-[#11141C] text-[#C6CBD6]'
                    }`}
                  >
                    <span>
                      {d.city} · {d.shortName}
                    </span>
                    <span className="text-[10px] text-[#7B849B]">{draft.leagues[d.leagueId]?.acronym}</span>
                  </button>
                ))}
              </div>
              <div className="grid h-fit gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-5 sm:grid-cols-2 lg:col-span-8">
                <label className="space-y-1">
                  <span className="text-[#98A0B3]">Nome da Liga</span>
                  <input
                    type="text"
                    value={selectedLeague.name}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        leagues: {
                          ...prev.leagues,
                          [selectedLeague.id as LeagueId]: { ...selectedLeague, name: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#98A0B3]">Sigla da Liga</span>
                  <input
                    type="text"
                    value={selectedLeague.acronym}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        leagues: {
                          ...prev.leagues,
                          [selectedLeague.id as LeagueId]: { ...selectedLeague, acronym: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                  />
                </label>
                {(() => {
                  const selectedDivSchoolCount = Object.values(draft.schools).filter(
                    (s) => s.divisionId === selectedDiv.id
                  ).length;
                  const isBottomDiv = selectedDiv.tier === (selectedDiv.city === 'RJ' ? 5 : 8);
                  const maxPromo = selectedDiv.tier === 1 ? 0 : selectedDivSchoolCount <= 12 ? 1 : 6;
                  const maxRel = isBottomDiv ? 0 : selectedDivSchoolCount <= 12 ? 1 : 6;
                  return (
                    <>
                      <label className="space-y-1">
                        <span className="text-[#98A0B3]">
                          Vagas que Sobem{' '}
                          {selectedDivSchoolCount <= 12 ? '(máx 1 · ≤ 12 escolas)' : '(13+ escolas)'}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={maxPromo}
                          value={
                            selectedDiv.tier === 1
                              ? 0
                              : Math.min(maxPromo, selectedDiv.regulation.promotionCount)
                          }
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(maxPromo, Math.round(safeNum(e.target.value, 0))));
                            setDraft((prev) => ({
                              ...prev,
                              divisions: {
                                ...prev.divisions,
                                [selectedDiv.id]: {
                                  ...selectedDiv,
                                  regulation: { ...selectedDiv.regulation, promotionCount: val },
                                },
                              },
                            }));
                          }}
                          className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#98A0B3]">
                          Vagas que Caem{' '}
                          {isBottomDiv
                            ? '(última divisão)'
                            : selectedDivSchoolCount <= 12
                              ? '(máx 1 · ≤ 12 escolas)'
                              : '(13+ escolas)'}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={maxRel}
                          value={Math.min(maxRel, selectedDiv.regulation.relegationCount)}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(maxRel, Math.round(safeNum(e.target.value, 0))));
                            setDraft((prev) => ({
                              ...prev,
                              divisions: {
                                ...prev.divisions,
                                [selectedDiv.id]: {
                                  ...selectedDiv,
                                  regulation: { ...selectedDiv.regulation, relegationCount: val },
                                },
                              },
                            }));
                          }}
                          className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                        />
                      </label>
                    </>
                  );
                })()}
                <label className="space-y-1">
                  <span className="text-[#98A0B3]">Jurados por Quesito (3–5)</span>
                  <input
                    type="number"
                    min={3}
                    max={5}
                    value={selectedDiv.regulation.judgeCount}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        divisions: {
                          ...prev.divisions,
                          [selectedDiv.id]: {
                            ...selectedDiv,
                            regulation: {
                              ...selectedDiv.regulation,
                              judgeCount: Math.max(3, Math.min(5, Math.round(safeNum(e.target.value, 4)))),
                            },
                          },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#98A0B3]">Noites de Desfile (1–4)</span>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={selectedDiv.regulation.paradeNights}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        divisions: {
                          ...prev.divisions,
                          [selectedDiv.id]: {
                            ...selectedDiv,
                            regulation: {
                              ...selectedDiv.regulation,
                              paradeNights: Math.max(1, Math.min(4, Math.round(safeNum(e.target.value, 2)))),
                            },
                          },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* CONTRAVENTORES */}
          {tab === 'patrons' && (
            <div className="grid gap-4 lg:grid-cols-12 text-xs">
              <div className="space-y-1 lg:col-span-4">
                {patronList.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => setSelectedPatronId(pat.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left cursor-pointer ${
                      selectedPatronId === pat.id
                        ? 'border-[#D4AF37]/60 bg-[#D4AF37]/12 text-[#F7F5F0]'
                        : 'border-[#252B3B] bg-[#11141C] text-[#C6CBD6]'
                    }`}
                  >
                    <div>
                      <div className="font-medium">{pat.nickname}</div>
                      <div className="text-[10px] text-[#7B849B]">{pat.city}</div>
                    </div>
                    <span className="font-mono text-[10px] text-amber-300">
                      {Math.round(pat.fortune / 1_000_000)}M
                    </span>
                  </button>
                ))}
              </div>
              {selectedPatron && (
                <div className="grid h-fit gap-3 rounded-xl border border-[#252B3B] bg-[#11141C] p-5 sm:grid-cols-2 lg:col-span-8">
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Nome</span>
                    <input
                      type="text"
                      value={selectedPatron.name}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          patrons: {
                            ...prev.patrons!,
                            [selectedPatron.id]: { ...selectedPatron, name: e.target.value },
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Apelido / Título</span>
                    <input
                      type="text"
                      value={selectedPatron.nickname}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          patrons: {
                            ...prev.patrons!,
                            [selectedPatron.id]: { ...selectedPatron, nickname: e.target.value },
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 text-[#F1EFEA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Fortuna (R$)</span>
                    <input
                      type="number"
                      value={selectedPatron.fortune}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          patrons: {
                            ...prev.patrons!,
                            [selectedPatron.id]: { ...selectedPatron, fortune: Math.max(0, safeNum(e.target.value, selectedPatron.fortune)) },
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#98A0B3]">Apetite ao Risco MP (1–100)</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={selectedPatron.riskAppetite}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          patrons: {
                            ...prev.patrons!,
                            [selectedPatron.id]: {
                              ...selectedPatron,
                              riskAppetite: Math.max(1, Math.min(100, Math.round(safeNum(e.target.value, selectedPatron.riskAppetite)))),
                            },
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono text-[#F1EFEA]"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* MOD ALTA CÚPULA (GRUPO FECHADO) */}
          {tab === 'alta_cupula' && (
            <AltaCupulaEditorPanel
              draft={draft}
              onChangeMod={(nextMod) =>
                setDraft((prev) => ({
                  ...prev,
                  altaCupulaMod: nextMod,
                }))
              }
              onNotify={(msg) => setStatusMsg(msg)}
            />
          )}

          {/* GERAL & JSON */}
          {tab === 'json' && (
            <div className="space-y-4 rounded-xl border border-[#252B3B] bg-[#11141C] p-5 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <label className="space-y-1">
                  <span className="block text-[#98A0B3]">Ano da Temporada (Sem limite · Infinito)</span>
                  <input
                    type="number"
                    min={2027}
                    max={MAX_SAFE_GAME_YEAR}
                    value={draft.year}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        year: Math.max(
                          2027,
                          Math.min(MAX_SAFE_GAME_YEAR, Math.round(safeNum(e.target.value, prev.year)))
                        ),
                      }))
                    }
                    className="w-52 rounded-lg border border-[#252B3B] bg-[#0D1017] px-3 py-2 font-mono tabular-nums text-[#F1EFEA]"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/12 px-3.5 py-2 font-semibold text-[#F2D675] hover:bg-[#D4AF37]/20 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar Banco Completo (.json)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDefault();
                    onClose();
                  }}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurar Banco Padrão 2027
                </button>
              </div>
              <div className="space-y-2 border-t border-white/8 pt-4">
                <span className="text-[#98A0B3]">Importar Banco de Dados / Save JSON completo</span>
                <textarea
                  rows={8}
                  value={jsonImportText}
                  onChange={(e) => setJsonImportText(e.target.value)}
                  placeholder="Cole aqui o JSON exportado..."
                  className="w-full rounded-lg border border-[#252B3B] bg-[#0D1017] p-3 font-mono text-[11px] text-[#F1EFEA]"
                />
                <button
                  type="button"
                  onClick={handleImportJson}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 font-semibold text-[#090B10] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Carregar JSON no Editor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

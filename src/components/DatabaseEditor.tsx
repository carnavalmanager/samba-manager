/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { Check, Download, RotateCcw, Search, Upload } from 'lucide-react';
import { DivisionId, GameState, School } from '../types/carnaval';
import { SchoolCrest } from './SchoolCrest';

interface DatabaseEditorProps {
  state: GameState;
  onUpdateSchool: (school: School) => void;
  onImportSchoolsJson: (schoolsRecord: Record<string, School>) => void;
  onResetGame: () => void;
}

export function DatabaseEditor({
  state,
  onUpdateSchool,
  onImportSchoolsJson,
  onResetGame,
}: DatabaseEditorProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    state.playerSchoolId ?? Object.keys(state.schools)[0]
  );
  const [jsonText, setJsonText] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const selected = state.schools[selectedId];

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(state.schools)
      .filter((s) =>
        q
          ? s.name.toLowerCase().includes(q) ||
            s.neighborhood.toLowerCase().includes(q) ||
            s.city.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
  }, [state.schools, query]);

  const handleExport = () => {
    const payload = JSON.stringify(state.schools, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apoteose_escolas_${state.year}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', msg: 'JSON das agremiações exportado com sucesso.' });
  };

  const handleImport = () => {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, School> | School[];
      const record: Record<string, School> = {};
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.id && item.name && item.divisionId) {
            record[item.id] = item;
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (v && v.name && v.divisionId) {
            record[k] = { ...v, id: v.id || k };
          }
        }
      }
      const count = Object.keys(record).length;
      if (count === 0) {
        setFeedback({ type: 'err', msg: 'Nenhuma escola válida encontrada no JSON informado.' });
        return;
      }
      onImportSchoolsJson(record);
      setJsonText('');
      setFeedback({ type: 'ok', msg: `${count} agremiação(ões) importada(s)/atualizada(s).` });
    } catch {
      setFeedback({ type: 'err', msg: 'JSON inválido. Verifique a sintaxe e tente novamente.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F7F5F0]">
            Editor de Banco de Dados e Pavilhões
          </h1>
          <p className="mt-1 text-sm text-[#98A0B3]">
            Personalize cores oficiais, prestígio, adicione URLs de brasões (ex: Wikimedia) ou
            importe/exporte o banco JSON completo ({Object.keys(state.schools).length} escolas).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#252B3B] bg-[#11141C] px-3.5 py-2 text-xs font-medium text-[#F1EFEA] hover:border-[#D4AF37] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar JSON
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Novo Save
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetGame();
                }}
                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
              >
                Confirmar Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#252B3B] px-3 py-2 text-xs text-[#98A0B3] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/40 bg-red-500/10 text-red-300'
          }`}
        >
          <Check className="h-3.5 w-3.5" />
          {feedback.msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Lista de Escolas */}
        <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737B8F]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar escola..."
              className="w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] py-1.5 pl-8 pr-3 text-xs text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
          <ul className="mt-3 max-h-[420px] space-y-1 overflow-y-auto pr-1 text-xs">
            {list.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    selectedId === s.id
                      ? 'bg-[#D4AF37]/15 text-[#F2D675]'
                      : 'text-[#C6CBD6] hover:bg-white/[0.03]'
                  }`}
                >
                  <SchoolCrest school={s} size={22} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{s.name}</div>
                    <div className="text-[11px] text-[#7B849B]">
                      {s.city} · {state.divisions[s.divisionId]?.shortName}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Editor Individual */}
        {selected && (
          <div className="space-y-4 rounded-xl border border-[#252B3B] bg-[#11141C] p-6 lg:col-span-2">
            <div className="flex items-center gap-4 border-b border-white/8 pb-4">
              <SchoolCrest school={selected} size={56} />
              <div>
                <h2 className="text-lg font-semibold text-[#F1EFEA]">{selected.name}</h2>
                <p className="font-mono text-xs text-[#7B849B]">ID: {selected.id}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs text-[#98A0B3]">Nome oficial</span>
                <input
                  type="text"
                  value={selected.name}
                  onChange={(e) => onUpdateSchool({ ...selected, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs text-[#98A0B3]">Nome curto (placar)</span>
                <input
                  type="text"
                  value={selected.shortName}
                  onChange={(e) => onUpdateSchool({ ...selected, shortName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs text-[#98A0B3]">
                  URL do Pavilhão / Brasão (opcional — se vazio ou falhar, usa o SVG oficial)
                </span>
                <input
                  type="url"
                  value={selected.emblemUrl ?? ''}
                  onChange={(e) =>
                    onUpdateSchool({ ...selected, emblemUrl: e.target.value.trim() || undefined })
                  }
                  placeholder="https://upload.wikimedia.org/..."
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-xs text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs text-[#98A0B3]">Divisão</span>
                <select
                  value={selected.divisionId}
                  onChange={(e) => {
                    const nextDiv = e.target.value as DivisionId;
                    onUpdateSchool({
                      ...selected,
                      divisionId: nextDiv,
                      city: state.divisions[nextDiv].city,
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 text-sm text-[#F1EFEA] focus:border-[#D4AF37] focus:outline-none"
                >
                  {Object.values(state.divisions).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.city} — {d.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-[#98A0B3]">Prestígio (1-100)</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={selected.prestige}
                    onChange={(e) =>
                      onUpdateSchool({
                        ...selected,
                        prestige: Math.max(1, Math.min(100, Number(e.target.value) || 50)),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 font-mono text-sm tabular-nums text-[#F1EFEA]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-[#98A0B3]">Comunidade (1-100)</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={selected.community}
                    onChange={(e) =>
                      onUpdateSchool({
                        ...selected,
                        community: Math.max(1, Math.min(100, Number(e.target.value) || 50)),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] px-3 py-2 font-mono text-sm tabular-nums text-[#F1EFEA]"
                  />
                </label>
              </div>

              <div className="sm:col-span-2">
                <span className="text-xs text-[#98A0B3]">Cores oficiais do pavilhão</span>
                <div className="mt-1.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                  {(['primary', 'secondary', 'tertiary'] as const).map((slot, i) => (
                    <label
                      key={slot}
                      className="flex items-center gap-2 rounded-lg border border-[#252B3B] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#C6CBD6]"
                    >
                      <input
                        type="color"
                        value={selected.colors[slot]}
                        onChange={(e) =>
                          onUpdateSchool({
                            ...selected,
                            colors: { ...selected.colors, [slot]: e.target.value },
                          })
                        }
                        className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <span className="font-mono text-[11px]">
                        {i === 0 ? 'Primária' : i === 1 ? 'Secundária' : 'Terciária'}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Importação JSON */}
      <div className="rounded-xl border border-[#252B3B] bg-[#11141C] p-6">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F1EFEA]">
          <Upload className="h-4 w-4 text-[#D4AF37]" />
          Importar / Mesclar Escolas via JSON
        </h3>
        <p className="mt-1 text-xs text-[#98A0B3]">
          Cole um objeto JSON (mesmo formato do arquivo exportado) ou um array de escolas para
          adicionar novas agremiações ou atualizar brasões em lote.
        </p>
        <textarea
          rows={5}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          placeholder='Ex: { "rj_beija_flor": { ... } }'
          className="mt-3 w-full rounded-lg border border-[#252B3B] bg-[#0B0E14] p-3 font-mono text-xs text-[#F1EFEA] placeholder:text-[#667085] focus:border-[#D4AF37] focus:outline-none"
        />
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={!jsonText.trim()}
            onClick={handleImport}
            className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] disabled:opacity-40 cursor-pointer"
          >
            Importar JSON
          </button>
        </div>
      </div>
    </div>
  );
}

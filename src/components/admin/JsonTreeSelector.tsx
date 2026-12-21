import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Maximize2,
  Minimize2,
  Search,
  Square,
  MinusSquare,
  Trash2,
} from 'lucide-react';

export interface SelectedFieldItem {
  key: string;
  sourcePath: string;
  label: string;
  section: string;
  order: number;
  showInWeb: boolean;
  showInApi: boolean;
}

interface JsonTreeSelectorProps {
  data: any;
  selectedFields: SelectedFieldItem[];
  onChangeSelected: (next: SelectedFieldItem[]) => void;
  onSelectRootPath?: (path: string) => void;
}

interface LeafInfo {
  path: string;
  label: string;
  section: string;
  value: any;
  isEmpty: boolean;
}

function humanizeKey(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function isPlainObject(v: any): v is Record<string, any> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isEmptyValue(v: any): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string' && v.trim() === '') return true;
  if (Array.isArray(v) && v.length === 0) return true;
  if (isPlainObject(v) && Object.keys(v).length === 0) return true;
  return false;
}

function collectLeaves(node: any, basePath = '', topSection = 'Dados da Consulta'): LeafInfo[] {
  if (node === null || node === undefined || typeof node !== 'object') {
    if (!basePath) return [];
    const lastSeg = basePath.split('.').pop() || basePath;
    return [
      {
        path: basePath,
        label: humanizeKey(lastSeg),
        section: topSection,
        value: node,
        isEmpty: isEmptyValue(node),
      },
    ];
  }

  if (Array.isArray(node)) {
    if (node.length === 0) {
      return basePath
        ? [
            {
              path: basePath,
              label: humanizeKey(basePath.split('.').pop() || basePath),
              section: topSection,
              value: [],
              isEmpty: true,
            },
          ]
        : [];
    }
    const first = node[0];
    if (typeof first !== 'object' || first === null) {
      return [
        {
          path: basePath,
          label: humanizeKey(basePath.split('.').pop() || basePath),
          section: topSection,
          value: node,
          isEmpty: false,
        },
      ];
    }
    // Array de objetos: inspeciona chaves do primeiro item com path basePath.0.chave ou basePath como bloco
    const leaves: LeafInfo[] = [];
    for (const [k, v] of Object.entries(first)) {
      const childPath = basePath ? `${basePath}.0.${k}` : `0.${k}`;
      leaves.push(...collectLeaves(v, childPath, basePath ? humanizeKey(basePath.split('.')[0]) : topSection));
    }
    return leaves;
  }

  const leaves: LeafInfo[] = [];
  for (const [k, v] of Object.entries(node)) {
    const childPath = basePath ? `${basePath}.${k}` : k;
    const section = basePath ? topSection : isPlainObject(v) || Array.isArray(v) ? humanizeKey(k) : 'Dados Gerais';
    leaves.push(...collectLeaves(v, childPath, section));
  }
  return leaves;
}

function formatPrimitive(v: any): { text: string; className: string } {
  if (v === null) return { text: 'null', className: 'text-slate-400 italic' };
  if (v === undefined) return { text: 'undefined', className: 'text-slate-400 italic' };
  if (typeof v === 'boolean') return { text: v ? 'true' : 'false', className: 'text-amber-600 font-semibold' };
  if (typeof v === 'number') return { text: String(v), className: 'text-emerald-700 font-semibold' };
  if (typeof v === 'string') {
    const preview = v.length > 90 ? `${v.slice(0, 90)}...` : v;
    return { text: `"${preview}"`, className: 'text-blue-700' };
  }
  if (Array.isArray(v)) {
    return { text: JSON.stringify(v).slice(0, 90), className: 'text-purple-700' };
  }
  return { text: String(v), className: 'text-slate-700' };
}

export const JsonTreeSelector: React.FC<JsonTreeSelectorProps> = ({
  data,
  selectedFields,
  onChangeSelected,
  onSelectRootPath,
}) => {
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const allLeaves = useMemo(() => collectLeaves(data), [data]);
  const selectedPathSet = useMemo(() => new Set(selectedFields.map((s) => s.sourcePath)), [selectedFields]);

  const toggleLeaf = (leaf: LeafInfo) => {
    if (selectedPathSet.has(leaf.path)) {
      onChangeSelected(selectedFields.filter((s) => s.sourcePath !== leaf.path));
    } else {
      onChangeSelected([
        ...selectedFields,
        {
          key: leaf.path.replace(/\./g, '_'),
          sourcePath: leaf.path,
          label: leaf.label,
          section: leaf.section,
          order: selectedFields.length,
          showInWeb: true,
          showInApi: true,
        },
      ]);
    }
  };

  const toggleBranch = (branchPath: string, branchValue: any) => {
    const sectionName = humanizeKey(branchPath.split('.')[0] || 'Dados da Consulta');
    const branchLeaves = collectLeaves(branchValue, branchPath, sectionName);
    if (branchLeaves.length === 0) return;

    const allChecked = branchLeaves.every((l) => selectedPathSet.has(l.path));
    if (allChecked) {
      const toRemove = new Set(branchLeaves.map((l) => l.path));
      onChangeSelected(selectedFields.filter((s) => !toRemove.has(s.sourcePath)));
    } else {
      const existing = new Set(selectedFields.map((s) => s.sourcePath));
      const additions: SelectedFieldItem[] = branchLeaves
        .filter((l) => !existing.has(l.path))
        .map((l, idx) => ({
          key: l.path.replace(/\./g, '_'),
          sourcePath: l.path,
          label: l.label,
          section: l.section,
          order: selectedFields.length + idx,
          showInWeb: true,
          showInApi: true,
        }));
      onChangeSelected([...selectedFields, ...additions]);
    }
  };

  const selectAllNonEmpty = () => {
    const nonEmpty = allLeaves.filter((l) => !l.isEmpty);
    onChangeSelected(
      nonEmpty.map((l, idx) => ({
        key: l.path.replace(/\./g, '_'),
        sourcePath: l.path,
        label: l.label,
        section: l.section,
        order: idx,
        showInWeb: true,
        showInApi: true,
      }))
    );
  };

  const clearSelection = () => onChangeSelected([]);

  const setAllCollapsed = (isCollapsed: boolean) => {
    const next: Record<string, boolean> = {};
    const walk = (node: any, base = '') => {
      if (isPlainObject(node)) {
        if (base) next[base] = isCollapsed;
        for (const [k, v] of Object.entries(node)) {
          walk(v, base ? `${base}.${k}` : k);
        }
      } else if (Array.isArray(node) && node.length > 0 && isPlainObject(node[0])) {
        if (base) next[base] = isCollapsed;
        walk(node[0], base ? `${base}.0` : '0');
      }
    };
    walk(data);
    setCollapsed(next);
  };

  const lowerSearch = search.trim().toLowerCase();

  const matchesFilter = (path: string, val: any): boolean => {
    if (!lowerSearch) return true;
    if (path.toLowerCase().includes(lowerSearch)) return true;
    if (val === null || val === undefined || typeof val !== 'object') {
      return String(val ?? '').toLowerCase().includes(lowerSearch);
    }
    if (Array.isArray(val)) {
      return val.some((item, idx) => matchesFilter(`${path}.${idx}`, item));
    }
    return Object.entries(val).some(([k, v]) => matchesFilter(path ? `${path}.${k}` : k, v));
  };

  const renderNode = (keyLabel: string, value: any, path: string, depth: number): React.ReactNode => {
    if (!matchesFilter(path, value)) return null;

    const isObj = isPlainObject(value);
    const isObjArray = Array.isArray(value) && value.length > 0 && isPlainObject(value[0]);

    if (isObj || isObjArray) {
      const entries = isObj ? Object.entries(value) : Object.entries(value[0]);
      const sectionName = humanizeKey(path.split('.')[0] || 'Dados da Consulta');
      const branchLeaves = collectLeaves(value, path, sectionName);
      const selectedCount = branchLeaves.filter((l) => selectedPathSet.has(l.path)).length;
      const allSelected = branchLeaves.length > 0 && selectedCount === branchLeaves.length;
      const someSelected = selectedCount > 0 && selectedCount < branchLeaves.length;
      const isCollapsed = collapsed[path] === true && !lowerSearch;

      return (
        <div key={path} className="font-mono text-xs leading-6">
          <div
            className="flex items-center gap-1.5 py-0.5 px-2 rounded-lg hover:bg-slate-100/80 group"
            style={{ paddingLeft: `${depth * 18 + 8}px` }}
          >
            <button
              type="button"
              onClick={() => setCollapsed((c) => ({ ...c, [path]: !isCollapsed }))}
              className="text-slate-400 hover:text-slate-700 p-0.5"
              aria-label={isCollapsed ? 'Expandir bloco' : 'Recolher bloco'}
            >
              {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => toggleBranch(path, value)}
              className="text-anavel-green hover:opacity-80 shrink-0"
              title="Selecionar ou desmarcar todos os campos deste bloco"
            >
              {allSelected ? (
                <CheckSquare className="w-4 h-4" />
              ) : someSelected ? (
                <MinusSquare className="w-4 h-4 text-anavel-blue" />
              ) : (
                <Square className="w-4 h-4 text-slate-300" />
              )}
            </button>

            <span className="font-bold text-slate-900">"{keyLabel}"</span>
            <span className="text-slate-400">:</span>
            <span className="text-slate-500">
              {isObjArray ? `[ { ... } ] (${value.length} item${value.length > 1 ? 's' : ''})` : '{'}
            </span>
            {isCollapsed && <span className="text-slate-400 text-[11px]">... {entries.length} campos {'}'}</span>}
            {selectedCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded bg-anavel-greenSoft text-anavel-green text-[10px] font-sans font-bold">
                {selectedCount}/{branchLeaves.length}
              </span>
            )}
            {onSelectRootPath && isObj && (
              <button
                type="button"
                onClick={() => onSelectRootPath(path)}
                className="ml-auto opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-anavel-blueSoft text-anavel-blue text-[10px] font-sans font-bold transition-opacity"
                title="Usar este bloco como raiz dos dados (responseDataPath)"
              >
                <Crosshair className="w-3 h-3" />
                Usar como raiz
              </button>
            )}
          </div>

          {!isCollapsed && (
            <div>
              {entries.map(([k, v]) => {
                const childPath = isObjArray ? `${path}.0.${k}` : `${path}.${k}`;
                return renderNode(k, v, childPath, depth + 1);
              })}
              <div
                className="text-slate-400 py-0.5"
                style={{ paddingLeft: `${depth * 18 + 28}px` }}
              >
                {isObjArray ? '}]' : '}'}
              </div>
            </div>
          )}
        </div>
      );
    }

    // Campo folha
    const leaf: LeafInfo = {
      path,
      label: humanizeKey(keyLabel),
      section: humanizeKey(path.split('.')[0] || 'Dados Gerais'),
      value,
      isEmpty: isEmptyValue(value),
    };
    const checked = selectedPathSet.has(path);
    const formatted = formatPrimitive(value);

    return (
      <div
        key={path}
        onClick={() => toggleLeaf(leaf)}
        className={`flex items-center gap-2 py-0.5 px-2 rounded-lg cursor-pointer font-mono text-xs leading-6 transition-colors ${
          checked ? 'bg-anavel-greenSoft/70 hover:bg-anavel-greenSoft' : 'hover:bg-slate-100/70'
        }`}
        style={{ paddingLeft: `${depth * 18 + 26}px` }}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={() => {}}
          className="w-3.5 h-3.5 accent-anavel-green shrink-0 cursor-pointer"
        />
        <span className="font-semibold text-slate-800 shrink-0">"{keyLabel}"</span>
        <span className="text-slate-400">:</span>
        <span className={`truncate ${formatted.className}`}>{formatted.text}</span>
      </div>
    );
  };

  if (!data || typeof data !== 'object') {
    return (
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
        Nenhum JSON retornado para exibir.
      </div>
    );
  }

  const rootEntries = isPlainObject(data)
    ? Object.entries(data)
    : Array.isArray(data) && data.length > 0 && isPlainObject(data[0])
    ? Object.entries(data[0]).map(([k, v]) => [`0.${k}`, v] as [string, any])
    : [];

  return (
    <div className="space-y-3">
      {/* Barra de Busca e Atalhos */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar campos ou valores no JSON..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs focus:border-anavel-blue outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAllCollapsed(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Maximize2 className="w-3 h-3" /> Expandir
          </button>
          <button
            type="button"
            onClick={() => setAllCollapsed(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Minimize2 className="w-3 h-3" /> Recolher
          </button>
          <button
            type="button"
            onClick={selectAllNonEmpty}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-anavel-green hover:bg-anavel-greenHover text-white text-[11px] font-bold"
          >
            <CheckSquare className="w-3.5 h-3.5" /> Selecionar preenchidos
          </button>
          {selectedFields.length > 0 && (
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 text-[11px] font-semibold"
            >
              <Trash2 className="w-3 h-3" /> Limpar
            </button>
          )}
        </div>
      </div>

      {/* Árvore JSON Formatada */}
      <div className="max-h-96 overflow-auto bg-white border border-slate-200 rounded-2xl p-3 shadow-inner">
        <div className="font-mono text-xs text-slate-400 px-2">{'{'}</div>
        {rootEntries.map(([k, v]) => renderNode(k, v, k, 1))}
        <div className="font-mono text-xs text-slate-400 px-2">{'}'}</div>
      </div>

      <p className="text-[11px] text-slate-500">
        Dica: clique na caixa ao lado de um bloco inteiro (ex: <code className="font-mono">veiculo</code>) para
        selecionar todos os campos dele de uma vez, ou clique em campos individuais.
      </p>
    </div>
  );
};

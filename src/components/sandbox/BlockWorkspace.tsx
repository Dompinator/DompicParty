import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BLOCK_CATEGORY_META,
  BLOCK_PALETTE,
  getPaletteSpec,
  type BlockCategory,
  type BlockPaletteSpec,
  type CustomGameDefinition,
  type GameSection,
  type ScriptBlock,
} from '../../shared/customGameTypes';
import { createStarterBlockGame } from '../../shared/blockRuntime';

interface BlockWorkspaceProps {
  game: CustomGameDefinition;
  onChange: (next: CustomGameDefinition) => void;
}

function makeBlockId(): string {
  return `blk-${Math.random().toString(36).slice(2, 9)}`;
}

function createBlockFromSpec(spec: BlockPaletteSpec, sections: GameSection[]): ScriptBlock {
  const params: Record<string, string | number> = {};
  for (const field of spec.fields) {
    if (field.kind === 'section') {
      params[field.key] = sections[1]?.id || sections[0]?.id || '';
    } else {
      params[field.key] = field.defaultValue;
    }
  }
  return {
    id: makeBlockId(),
    type: spec.type,
    params,
    children: spec.hasChildren ? [] : undefined,
  };
}

function buildTemplatePreset(
  preset: 'blank' | 'speed_tap' | 'hot_potato' | 'number_oracle',
  current: CustomGameDefinition,
): CustomGameDefinition {
  if (preset === 'speed_tap') {
    const starter = createStarterBlockGame(current.createdBy);
    return {
      ...current,
      name: current.name || starter.name,
      description: starter.description,
      hasPoints: true,
      sections: starter.sections,
    };
  }

  if (preset === 'hot_potato') {
    return {
      ...current,
      name: 'Hot Potato Bomb',
      category: 'Party Reflex',
      description: 'Pass the ticking bomb! Whoever holds it when the timer hits 0 loses!',
      hasPoints: false,
      roundsToWin: 5,
      sections: [
        {
          id: 'sec-tick',
          name: '1. Pass the Bomb',
          blocks: [
            { id: 'hp1', type: 'on_section_start', params: {} },
            { id: 'hp2', type: 'set_title', params: { text: 'Hot Potato Bomb!' } },
            { id: 'hp3', type: 'pick_random_player', params: { varName: 'bombHolder' } },
            { id: 'hp4', type: 'set_prompt', params: { text: '{bombHolderName} has the bomb! Tap Pass Now or pick someone!' } },
            { id: 'hp5', type: 'show_button', params: { label: 'Pass Bomb' } },
            { id: 'hp6', type: 'set_timer', params: { seconds: 12 } },
            { id: 'hp7', type: 'play_fx', params: { fx: 'move' } },
            { id: 'hp8', type: 'on_button_click', params: { buttonLabel: 'Pass Bomb' } },
            { id: 'hp9', type: 'pick_random_player', params: { varName: 'bombHolder' } },
            { id: 'hp10', type: 'add_player_score', params: { amount: 1 } },
            { id: 'hp11', type: 'play_tone', params: { hz: 680, seconds: 0.14 } },
            { id: 'hp12', type: 'add_log', params: { text: '{player} tossed the bomb to {bombHolderName}!' } },
            { id: 'hp13', type: 'on_timer_end', params: {} },
            { id: 'hp14', type: 'play_fx', params: { fx: 'collapse' } },
            { id: 'hp15', type: 'finish_ranked_high', params: {} },
          ],
        },
      ],
    };
  }

  if (preset === 'number_oracle') {
    return {
      ...current,
      name: 'Secret Number Oracle',
      category: 'Guessing',
      description: 'The server picks a secret number 1–100. Closest guess wins!',
      hasPoints: true,
      roundsToWin: 5,
      sections: [
        {
          id: 'sec-guess',
          name: '1. Submit Guesses',
          blocks: [
            { id: 'no1', type: 'on_section_start', params: {} },
            { id: 'no2', type: 'random_var', params: { varName: 'secretNum', min: 1, max: 100 } },
            { id: 'no3', type: 'set_title', params: { text: 'Secret Number Oracle' } },
            { id: 'no4', type: 'set_prompt', params: { text: 'Guess the secret number between 1 and 100!' } },
            { id: 'no5', type: 'show_input', params: { placeholder: '1 to 100...', buttonLabel: 'Lock Guess' } },
            { id: 'no6', type: 'set_timer', params: { seconds: 15 } },
            { id: 'no7', type: 'on_input_submit', params: {} },
            { id: 'no8', type: 'set_player_guess', params: {} },
            { id: 'no9', type: 'play_random_note', params: {} },
            { id: 'no10', type: 'add_log', params: { text: '{player} locked in a guess!' } },
            { id: 'no11', type: 'on_timer_end', params: {} },
            { id: 'no12', type: 'finish_ranked_closest', params: { varName: 'secretNum' } },
          ],
        },
      ],
    };
  }

  return {
    ...current,
    sections: [
      {
        id: 'sec-1',
        name: '1. Main Stage',
        blocks: [
          { id: makeBlockId(), type: 'on_section_start', params: {} },
          { id: makeBlockId(), type: 'set_title', params: { text: current.name || 'My Custom Game' } },
          { id: makeBlockId(), type: 'set_prompt', params: { text: 'Add blocks on the left to build your rules!' } },
          { id: makeBlockId(), type: 'show_button', params: { label: 'Play Move' } },
        ],
      },
    ],
  };
}

export function BlockWorkspace({ game, onChange }: BlockWorkspaceProps) {
  const [activeSectionId, setActiveSectionId] = useState<string>(
    () => game.sections[0]?.id || 'sec-1',
  );
  const [categoryFilter, setCategoryFilter] = useState<BlockCategory | 'all'>('all');
  const [nestTargetId, setNestTargetId] = useState<string | null>(null);

  const sections = game.sections.length > 0
    ? game.sections
    : [{ id: 'sec-1', name: '1. Main Stage', blocks: [] }];

  const activeSection =
    sections.find((s) => s.id === activeSectionId) || sections[0];

  const updateSections = (nextSections: GameSection[]) => {
    onChange({ ...game, sections: nextSections });
  };

  const updateActiveBlocks = (nextBlocks: ScriptBlock[]) => {
    updateSections(
      sections.map((s) =>
        s.id === activeSection.id ? { ...s, blocks: nextBlocks } : s,
      ),
    );
  };

  const handleAddSection = () => {
    const num = sections.length + 1;
    const newSec: GameSection = {
      id: `sec-${Math.random().toString(36).slice(2, 7)}`,
      name: `${num}. Phase ${num}`,
      blocks: [{ id: makeBlockId(), type: 'on_section_start', params: {} }],
    };
    updateSections([...sections, newSec]);
    setActiveSectionId(newSec.id);
    setNestTargetId(null);
  };

  const handleRenameSection = (name: string) => {
    updateSections(
      sections.map((s) =>
        s.id === activeSection.id ? { ...s, name } : s,
      ),
    );
  };

  const handleDeleteSection = (id: string) => {
    if (sections.length <= 1) return;
    const remaining = sections.filter((s) => s.id !== id);
    updateSections(remaining);
    if (activeSection.id === id) {
      setActiveSectionId(remaining[0].id);
    }
  };

  const handleAddBlock = (spec: BlockPaletteSpec) => {
    const newBlock = createBlockFromSpec(spec, sections);
    if (nestTargetId && !spec.type.startsWith('on_') && !spec.hasChildren) {
      const updated = activeSection.blocks.map((b) =>
        b.id === nestTargetId
          ? { ...b, children: [...(b.children || []), newBlock] }
          : b,
      );
      updateActiveBlocks(updated);
      return;
    }
    updateActiveBlocks([...activeSection.blocks, newBlock]);
  };

  const handleUpdateBlockParam = (
    blockId: string,
    key: string,
    val: string | number,
    parentId?: string,
  ) => {
    const patch = (list: ScriptBlock[]): ScriptBlock[] =>
      list.map((b) =>
        b.id === blockId ? { ...b, params: { ...b.params, [key]: val } } : b,
      );

    if (parentId) {
      updateActiveBlocks(
        activeSection.blocks.map((b) =>
          b.id === parentId ? { ...b, children: patch(b.children || []) } : b,
        ),
      );
    } else {
      updateActiveBlocks(patch(activeSection.blocks));
    }
  };

  const handleMoveBlock = (index: number, delta: -1 | 1, parentId?: string) => {
    if (parentId) {
      updateActiveBlocks(
        activeSection.blocks.map((b) => {
          if (b.id !== parentId) return b;
          const kids = [...(b.children || [])];
          const target = index + delta;
          if (target < 0 || target >= kids.length) return b;
          [kids[index], kids[target]] = [kids[target], kids[index]];
          return { ...b, children: kids };
        }),
      );
      return;
    }
    const copy = [...activeSection.blocks];
    const target = index + delta;
    if (target < 0 || target >= copy.length) return;
    [copy[index], copy[target]] = [copy[target], copy[index]];
    updateActiveBlocks(copy);
  };

  const handleDuplicateBlock = (block: ScriptBlock, index: number) => {
    const cloned: ScriptBlock = {
      ...block,
      id: makeBlockId(),
      params: { ...block.params },
      children: block.children?.map((c) => ({
        ...c,
        id: makeBlockId(),
        params: { ...c.params },
      })),
    };
    const copy = [...activeSection.blocks];
    copy.splice(index + 1, 0, cloned);
    updateActiveBlocks(copy);
  };

  const handleDeleteBlock = (blockId: string, parentId?: string) => {
    if (parentId) {
      updateActiveBlocks(
        activeSection.blocks.map((b) =>
          b.id === parentId
            ? { ...b, children: (b.children || []).filter((c) => c.id !== blockId) }
            : b,
        ),
      );
      return;
    }
    if (nestTargetId === blockId) setNestTargetId(null);
    updateActiveBlocks(activeSection.blocks.filter((b) => b.id !== blockId));
  };

  const filteredPalette =
    categoryFilter === 'all'
      ? BLOCK_PALETTE
      : BLOCK_PALETTE.filter((b) => b.category === categoryFilter);

  const renderBlockCard = (
    block: ScriptBlock,
    idx: number,
    parentId?: string,
  ) => {
    const spec = getPaletteSpec(block.type);
    const meta = BLOCK_CATEGORY_META[spec.category];
    const isEvent = block.type.startsWith('on_');
    const isTargeted = nestTargetId === block.id;

    return (
      <div
        key={block.id}
        style={{
          backgroundColor: meta.bg,
          borderColor: isTargeted ? '#ffffff' : meta.border,
        }}
        className={`border transition-colors ${
          isEvent
            ? 'mt-3 first:mt-0 rounded-t-2xl rounded-b-lg'
            : 'rounded-lg'
        } px-3 py-2`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            <span
              style={{ color: meta.color }}
              className="text-xs font-extrabold tracking-tight"
            >
              {spec.label}
            </span>

            {spec.fields.map((field) => {
              const val = block.params[field.key] ?? field.defaultValue;
              if (field.kind === 'section') {
                return (
                  <select
                    key={field.key}
                    value={String(val)}
                    onChange={(e) =>
                      handleUpdateBlockParam(block.id, field.key, e.target.value, parentId)
                    }
                    className="rounded-md border border-white/20 bg-[#100d18]/90 px-2 py-1 text-xs font-semibold text-white focus:border-[#ff65ad] focus:outline-none"
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                );
              }
              if (field.kind === 'select') {
                return (
                  <select
                    key={field.key}
                    value={String(val)}
                    onChange={(e) =>
                      handleUpdateBlockParam(block.id, field.key, e.target.value, parentId)
                    }
                    className="rounded-md border border-white/20 bg-[#100d18]/90 px-2 py-1 font-mono text-xs font-bold text-white focus:border-[#ff65ad] focus:outline-none"
                  >
                    {(field.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                );
              }
              return (
                <label key={field.key} className="inline-flex items-center gap-1 text-[11px] text-[#e7deed]">
                  <span className="text-[#b5a9c2]">{field.label}:</span>
                  <input
                    type={field.kind === 'number' ? 'number' : 'text'}
                    step="any"
                    value={String(val)}
                    onChange={(e) =>
                      handleUpdateBlockParam(
                        block.id,
                        field.key,
                        field.kind === 'number' ? Number(e.target.value) : e.target.value,
                        parentId,
                      )
                    }
                    className={`${
                      field.kind === 'number' ? 'w-16 font-mono' : 'w-32 sm:w-40'
                    } rounded-md border border-white/20 bg-[#100d18]/90 px-2 py-1 text-xs text-white focus:border-[#ff65ad] focus:outline-none`}
                  />
                </label>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {spec.hasChildren && !parentId && (
              <button
                type="button"
                onClick={() => setNestTargetId(isTargeted ? null : block.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer ${
                  isTargeted
                    ? 'bg-white text-[#100d18]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {isTargeted ? 'Adding inside' : '+ Add inside'}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleMoveBlock(idx, -1, parentId)}
              aria-label="Move block up"
              className="rounded p-1 text-[#cbbdd9] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleMoveBlock(idx, 1, parentId)}
              aria-label="Move block down"
              className="rounded p-1 text-[#cbbdd9] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            {!parentId && (
              <button
                type="button"
                onClick={() => handleDuplicateBlock(block, idx)}
                aria-label="Duplicate block"
                className="rounded p-1 text-[#cbbdd9] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDeleteBlock(block.id, parentId)}
              aria-label="Delete block"
              className="rounded p-1 text-[#ff9acb] hover:bg-[#ff65ad]/20 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Nested C-Block Body */}
        {spec.hasChildren && (
          <div className="mt-2 ml-3 space-y-1.5 border-l-2 border-white/25 pl-3">
            {(!block.children || block.children.length === 0) ? (
              <div className="py-1.5 text-[11px] text-[#b5a9c2]">
                Click “+ Add inside”, then click any block on the left to nest it here.
              </div>
            ) : (
              block.children.map((child, cIdx) => renderBlockCard(child, cIdx, block.id))
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Blueprints & Sections Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#181222] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold text-[#ff9acb]">
            <Layers className="h-3.5 w-3.5" />
            Sections:
          </span>
          {sections.map((sec) => {
            const active = sec.id === activeSection.id;
            return (
              <div
                key={sec.id}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                  active
                    ? 'border-[#ff65ad] bg-[#ff65ad]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[#b5a9c2] hover:text-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveSectionId(sec.id);
                    setNestTargetId(null);
                  }}
                  className="cursor-pointer whitespace-nowrap"
                >
                  {sec.name}
                </button>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteSection(sec.id)}
                    aria-label={`Delete ${sec.name}`}
                    className="ml-1 text-[#9b8fa8] hover:text-[#ff9acb] cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={handleAddSection}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-white/25 px-2.5 py-1 text-xs font-semibold text-[#e6dceb] hover:border-[#ff65ad] hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3 w-3" />
            Add Section
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[#ffd184]" />
          <select
            aria-label="Load starter template"
            value=""
            onChange={(e) => {
              const val = e.target.value as 'blank' | 'speed_tap' | 'hot_potato' | 'number_oracle';
              if (!val) return;
              const next = buildTemplatePreset(val, game);
              onChange(next);
              setActiveSectionId(next.sections[0]?.id || 'sec-1');
              setNestTargetId(null);
            }}
            className="rounded-lg border border-white/15 bg-[#100d18] px-2.5 py-1.5 text-xs font-semibold text-[#ffd184] focus:border-[#ff65ad] focus:outline-none cursor-pointer"
          >
            <option value="">Load Starter Blueprint…</option>
            <option value="speed_tap">Speed Tap Duel (2 Sections)</option>
            <option value="hot_potato">Hot Potato Bomb (Timer + Chaos)</option>
            <option value="number_oracle">Secret Number Oracle (Closest Wins)</option>
            <option value="blank">Blank Canvas</option>
          </select>
        </div>
      </div>

      {/* Scratch Block Palette + Active Section Stack */}
      <div className="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Palette */}
        <div className="flex flex-col rounded-xl border border-white/10 bg-[#161120] p-3">
          <div className="text-xs font-bold text-white">Block Palette</div>
          <p className="mt-0.5 text-[11px] text-[#9b8fa8]">
            {nestTargetId
              ? 'Click a block to nest inside your selected C-block.'
              : 'Click any block below to snap it into this section.'}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-white text-[#100d18]'
                  : 'bg-white/[0.05] text-[#c7bad4] hover:bg-white/[0.1]'
              }`}
            >
              All
            </button>
            {(Object.keys(BLOCK_CATEGORY_META) as BlockCategory[]).map((cat) => {
              const meta = BLOCK_CATEGORY_META[cat];
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  style={{
                    borderColor: active ? meta.color : 'transparent',
                    color: meta.color,
                    backgroundColor: active ? meta.bg : 'rgba(255,255,255,0.04)',
                  }}
                  className="rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer"
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 max-h-[440px] space-y-1.5 overflow-y-auto pr-1">
            {filteredPalette.map((spec) => {
              const meta = BLOCK_CATEGORY_META[spec.category];
              const disabledNested =
                Boolean(nestTargetId) && (spec.type.startsWith('on_') || spec.hasChildren);
              return (
                <button
                  key={spec.type}
                  type="button"
                  disabled={disabledNested}
                  onClick={() => handleAddBlock(spec)}
                  style={{
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                    color: '#ffffff',
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-transform hover:translate-x-0.5 disabled:opacity-35 cursor-pointer"
                >
                  <span className="leading-snug">{spec.label}</span>
                  <Plus style={{ color: meta.color }} className="h-3.5 w-3.5 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Script Area for Active Section */}
        <div className="flex flex-col rounded-xl border border-white/10 bg-[#140f1d] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="text-xs font-bold text-[#ff9acb] shrink-0">Section Name:</span>
              <input
                type="text"
                maxLength={28}
                value={activeSection.name}
                onChange={(e) => handleRenameSection(e.target.value)}
                className="w-full max-w-[260px] rounded-lg border border-white/15 bg-[#0e0a15] px-2.5 py-1 text-xs font-bold text-white focus:border-[#ff65ad] focus:outline-none"
              />
            </div>
            <span className="font-mono text-[11px] text-[#9b8fa8] tabular-nums">
              {activeSection.blocks.length} blocks
            </span>
          </div>

          <div className="mt-3 max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
            {activeSection.blocks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 py-14 text-center text-xs text-[#9b8fa8]">
                This section has no blocks yet. Start with an Event hat block (like “When section starts”) from the palette on the left.
              </div>
            ) : (
              activeSection.blocks.map((block, idx) => renderBlockCard(block, idx))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

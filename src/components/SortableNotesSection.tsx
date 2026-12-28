// Reusable subject notes grid with smart sorting, collapsed PYQs dropdown,
// and hover-only outer "::" drag-and-drop reordering for owners (zero arrow buttons).
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { GripVertical, ChevronDown, ChevronUp, FileQuestion } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import {
  OrderableNote,
  applySavedOrder,
  fetchNoteCardOrder,
  getNoteSortKey,
  isPyqSectionNote,
  normalizeOrderScopeKey,
  saveNoteCardOrder,
} from '@/lib/noteOrder';

interface SortableNotesGridProps<T extends OrderableNote> {
  scopeKey: string;
  items: T[];
  renderCard: (note: T, index: number) => React.ReactNode;
  gridClassName?: string;
}

function SortableNotesGrid<T extends OrderableNote>({
  scopeKey,
  items,
  renderCard,
  gridClassName = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4',
}: SortableNotesGridProps<T>) {
  const { isOwner } = useAuth();
  const { toast } = useToast();
  const normalizedScope = useMemo(() => normalizeOrderScopeKey(scopeKey), [scopeKey]);

  const [savedKeys, setSavedKeys] = useState<string[]>([]);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [liveOrderKeys, setLiveOrderKeys] = useState<string[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const dragAllowedRef = useRef<string | null>(null);
  const orderBeforeDragRef = useRef<string[]>([]);

  // Fetch saved order from Supabase / cache
  useEffect(() => {
    let active = true;
    fetchNoteCardOrder(normalizedScope).then((keys) => {
      if (active) setSavedKeys(keys);
    });

    const handleOrderUpdated = (e: Event) => {
      const custom = e as CustomEvent<{ scopeKey: string; orderedKeys: string[] }>;
      if (custom?.detail?.scopeKey === normalizedScope && Array.isArray(custom.detail.orderedKeys)) {
        setSavedKeys(custom.detail.orderedKeys);
      }
    };

    window.addEventListener('studyhub_note_order_updated', handleOrderUpdated);
    return () => {
      active = false;
      window.removeEventListener('studyhub_note_order_updated', handleOrderUpdated);
    };
  }, [normalizedScope]);

  const keyedItems = useMemo(() => {
    const ordered = applySavedOrder(items, liveOrderKeys ?? savedKeys);
    const seen = new Map<string, number>();
    return ordered.map((item, idx) => {
      const base = getNoteSortKey(item, idx);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const uniqueKey = count === 0 ? base : `${base}#${count}`;
      return { item, baseKey: base, uniqueKey };
    });
  }, [items, savedKeys, liveOrderKeys]);

  const handleDragStart = useCallback(
    (e: React.DragEvent, uniqueKey: string) => {
      if (!isOwner || dragAllowedRef.current !== uniqueKey) {
        e.preventDefault();
        return;
      }
      setDraggingKey(uniqueKey);
      const currentKeys = keyedItems.map((k) => k.baseKey);
      orderBeforeDragRef.current = currentKeys;
      setLiveOrderKeys(keyedItems.map((k) => k.baseKey));
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', uniqueKey);
      } catch {}
    },
    [isOwner, keyedItems]
  );

  const handleDragEnterOrOver = useCallback(
    (e: React.DragEvent, targetUniqueKey: string) => {
      if (!isOwner || !draggingKey) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (draggingKey === targetUniqueKey) return;

      const currentList = keyedItems.map((k) => k.uniqueKey);
      const fromIdx = currentList.indexOf(draggingKey);
      const toIdx = currentList.indexOf(targetUniqueKey);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

      const reorderedBaseKeys = keyedItems.map((k) => k.baseKey);
      const [moved] = reorderedBaseKeys.splice(fromIdx, 1);
      reorderedBaseKeys.splice(toIdx, 0, moved);
      setLiveOrderKeys(reorderedBaseKeys);
    },
    [isOwner, draggingKey, keyedItems]
  );

  const commitDragOrder = useCallback(async () => {
    const finalKeys = liveOrderKeys;
    const prevKeys = orderBeforeDragRef.current;
    setDraggingKey(null);
    dragAllowedRef.current = null;
    setLiveOrderKeys(null);

    if (!finalKeys || finalKeys.length === 0) return;
    const changed =
      finalKeys.length !== prevKeys.length || finalKeys.some((k, i) => k !== prevKeys[i]);
    if (!changed) return;

    setSavedKeys(finalKeys);
    setIsSaving(true);
    const ok = await saveNoteCardOrder(normalizedScope, finalKeys);
    setIsSaving(false);

    if (ok) {
      toast({
        title: 'Card order saved',
        description: 'New arrangement is now live for all students.',
      });
    } else {
      setSavedKeys(prevKeys);
      toast({
        title: 'Could not save order',
        description: 'Please check your connection and try again.',
        variant: 'destructive',
      });
    }
  }, [liveOrderKeys, normalizedScope, toast]);

  const handleDragEnd = useCallback(() => {
    commitDragOrder();
  }, [commitDragOrder]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      commitDragOrder();
    },
    [commitDragOrder]
  );

  if (keyedItems.length === 0) return null;

  return (
    <div
      className={`${gridClassName} ${isOwner ? 'pl-4 sm:pl-5' : ''} ${isSaving ? 'opacity-90' : ''}`}
      onDragOver={(e) => {
        if (draggingKey) e.preventDefault();
      }}
      onDrop={handleDrop}
    >
      {keyedItems.map(({ item, uniqueKey }, idx) => {
        const isDragging = draggingKey === uniqueKey;
        return (
          <motion.div
            key={uniqueKey}
            layout="position"
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            draggable={isOwner}
            onDragStart={(e) => handleDragStart(e as unknown as React.DragEvent, uniqueKey)}
            onDragOver={(e) => handleDragEnterOrOver(e as unknown as React.DragEvent, uniqueKey)}
            onDragEnd={handleDragEnd}
            onDrop={handleDrop}
            className={`group/sortable relative h-full ${
              isDragging ? 'opacity-40 scale-[0.98] z-20' : 'opacity-100'
            }`}
          >
            {isOwner && (
              <div
                onMouseDown={() => {
                  dragAllowedRef.current = uniqueKey;
                }}
                onMouseUp={() => {
                  if (!draggingKey) dragAllowedRef.current = null;
                }}
                onPointerDown={() => {
                  dragAllowedRef.current = uniqueKey;
                }}
                title="Drag to reorder card"
                aria-label="Drag to reorder card"
                className="hidden sm:flex absolute -left-5 top-2.5 h-7 w-4 items-center justify-center rounded text-muted-foreground/70 hover:text-foreground hover:bg-muted cursor-grab active:cursor-grabbing opacity-0 group-hover/sortable:opacity-100 focus-within:opacity-100 transition-opacity duration-150 z-10 select-none"
              >
                <GripVertical className="h-4 w-4" />
              </div>
            )}
            {renderCard(item, idx)}
          </motion.div>
        );
      })}
    </div>
  );
}

export interface SortableNotesSectionProps<T extends OrderableNote> {
  /** Unique persistent key per page + subject (e.g. "btech::BE-3rd Semester::math2") */
  scopeKey: string;
  notes: T[];
  renderCard: (note: T, index: number) => React.ReactNode;
  gridClassName?: string;
  /** If true (default), PYQs inside a regular subject page render in a collapsed dropdown below notes/assignments/files. */
  separatePyqs?: boolean;
  /** If true, always render PYQs collapsed (default false = closed). */
  defaultPyqsOpen?: boolean;
  emptyState?: React.ReactNode;
}

export function SortableNotesSection<T extends OrderableNote>({
  scopeKey,
  notes,
  renderCard,
  gridClassName = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4',
  separatePyqs = true,
  defaultPyqsOpen = false,
  emptyState,
}: SortableNotesSectionProps<T>) {
  const [pyqsOpen, setPyqsOpen] = useState(defaultPyqsOpen);

  const { mainItems, pyqItems } = useMemo(() => {
    if (!separatePyqs) {
      return { mainItems: notes || [], pyqItems: [] as T[] };
    }
    const main: T[] = [];
    const pyqs: T[] = [];
    for (const note of notes || []) {
      if (isPyqSectionNote(note)) {
        pyqs.push(note);
      } else {
        main.push(note);
      }
    }
    return { mainItems: main, pyqItems: pyqs };
  }, [notes, separatePyqs]);

  if (!notes || notes.length === 0) {
    return <>{emptyState || null}</>;
  }

  return (
    <div className="space-y-6">
      {mainItems.length > 0 && (
        <SortableNotesGrid
          scopeKey={scopeKey}
          items={mainItems}
          renderCard={renderCard}
          gridClassName={gridClassName}
        />
      )}

      {pyqItems.length > 0 && (
        <div className="border border-border rounded-2xl bg-card overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => setPyqsOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-muted/40 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/25 flex items-center justify-center shrink-0">
                <FileQuestion className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">PYQs (Previous Year Papers)</p>
                <p className="text-[11px] text-muted-foreground">
                  {pyqsOpen ? 'Click to hide PYQ cards' : 'Click to expand & view PYQ cards'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 whitespace-nowrap">
                {pyqItems.length} {pyqItems.length === 1 ? 'card' : 'cards'}
              </span>
              {pyqsOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
          </button>

          {pyqsOpen && (
            <div className="p-4 sm:p-5 border-t border-border/70 bg-muted/10">
              <SortableNotesGrid
                scopeKey={`${scopeKey}::pyqs`}
                items={pyqItems}
                renderCard={renderCard}
                gridClassName={gridClassName}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SortableNotesSection;

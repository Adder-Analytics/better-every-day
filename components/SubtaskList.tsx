'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Subtask } from '@/lib/planner'
import { newSubtask } from '@/lib/planner'

// The steps that make up a task, shown as a small checklist under its title.
// Each step checks off on its own and can be renamed (double-click) or removed;
// none of it drives the parent task's completion — it just tracks progress
// within the one thing. Read-only when `editable` is false (a finished task).
type Props = {
  subtasks: Subtask[]
  editable: boolean
  onChange: (next: Subtask[]) => void
  // Focus the "add a step" field as soon as the list appears — set when the
  // section was just opened from an empty task, so typing can start at once.
  autoFocusAdd?: boolean
  // Called when the add field is left empty on a task that still has no steps,
  // so the parent can quietly collapse the section it just opened.
  onDismissEmpty?: () => void
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  )
}

export default function SubtaskList({ subtasks, editable, onChange, autoFocusAdd, onDismissEmpty }: Props) {
  const [addText, setAddText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const addRef = useRef<HTMLInputElement>(null)
  const editRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocusAdd) addRef.current?.focus()
  }, [autoFocusAdd])

  useEffect(() => {
    if (editingId) {
      const el = editRef.current
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    }
  }, [editingId])

  const toggle = (id: string) =>
    onChange(subtasks.map(s => (s.id === id ? { ...s, done: !s.done } : s)))

  const remove = (id: string) => onChange(subtasks.filter(s => s.id !== id))

  // Reordering. The grip at the start of each step is a pointer handle (mouse,
  // pen or touch) and a button: drag it up or down, or focus it and press the
  // arrow keys. While dragging, the step stays where it is in the data and the
  // list previews the drop slot; the move is committed once on release.
  const listRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; from: number; to: number; dy: number; rowH: number } | null>(null)
  const dragStart = useRef<{ y: number; tops: number[] } | null>(null)
  const gripRefs = useRef(new Map<string, HTMLButtonElement>())
  const canReorder = editable && subtasks.length > 1

  const move = (from: number, to: number) => {
    if (to < 0 || to >= subtasks.length || to === from) return
    const next = subtasks.slice()
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onChange(next)
  }

  const onGripDown = (e: PointerEvent<HTMLButtonElement>, index: number, id: string) => {
    if (!canReorder || (e.pointerType === 'mouse' && e.button !== 0)) return
    // Keep the press from starting the row's own drag, swipe or text selection.
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-step-row]') ?? [])
    const tops = rows.map(r => r.getBoundingClientRect().top + r.offsetHeight / 2)
    dragStart.current = { y: e.clientY, tops }
    setDrag({ id, from: index, to: index, dy: 0, rowH: rows[index]?.offsetHeight ?? 20 })
  }

  const onGripMove = (e: PointerEvent<HTMLButtonElement>) => {
    const start = dragStart.current
    if (!drag || !start) return
    const dy = e.clientY - start.y
    const center = start.tops[drag.from] + dy
    // The drop slot is the number of other steps whose middle sits above the
    // dragged step's middle.
    let to = 0
    start.tops.forEach((t, i) => { if (i !== drag.from && t < center) to++ })
    setDrag({ ...drag, dy, to })
  }

  const endDrag = () => {
    if (drag) move(drag.from, drag.to)
    dragStart.current = null
    setDrag(null)
  }

  const onGripKey = (e: KeyboardEvent<HTMLButtonElement>, index: number, id: string) => {
    const delta = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    if (!delta) return
    e.preventDefault()
    e.stopPropagation()
    move(index, index + delta)
    requestAnimationFrame(() => gripRefs.current.get(id)?.focus())
  }

  // How far each non-dragged row shifts to open the drop slot.
  const shiftFor = (index: number): number => {
    if (!drag || index === drag.from) return 0
    const h = drag.rowH
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return -h
    if (drag.from > drag.to && index >= drag.to && index < drag.from) return h
    return 0
  }

  const add = () => {
    const text = addText.trim()
    if (!text) return
    onChange([...subtasks, newSubtask(text)])
    setAddText('')
    // Keep focus so several steps can be typed in a row.
    requestAnimationFrame(() => addRef.current?.focus())
  }

  const startEdit = (s: Subtask) => {
    if (!editable) return
    setEditText(s.text)
    setEditingId(s.id)
  }

  const saveEdit = () => {
    if (!editingId) return
    const text = editText.trim()
    onChange(
      text
        ? subtasks.map(s => (s.id === editingId ? { ...s, text } : s))
        : subtasks.filter(s => s.id !== editingId) // cleared text removes the step
    )
    setEditingId(null)
  }

  return (
    <div ref={listRef} className={`mt-2 mr-1 ${canReorder ? 'ml-4' : 'ml-11'}`}>
      {subtasks.map((s, index) => {
        const dragging = drag?.id === s.id
        const shift = dragging ? drag.dy : shiftFor(index)
        return (
        <div
          key={s.id}
          data-step-row
          style={shift || dragging ? { transform: `translateY(${shift}px)` } : undefined}
          className={`group/sub relative flex items-center gap-2 py-px ${
            dragging
              ? 'z-10 rounded-md bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700'
              : drag ? 'transition-transform duration-150' : ''
          }`}
        >
          {canReorder && (
            <button
              ref={el => { if (el) gripRefs.current.set(s.id, el); else gripRefs.current.delete(s.id) }}
              type="button"
              onPointerDown={e => onGripDown(e, index, s.id)}
              onPointerMove={onGripMove}
              onPointerUp={endDrag}
              onPointerCancel={() => { dragStart.current = null; setDrag(null) }}
              onKeyDown={e => onGripKey(e, index, s.id)}
              aria-label={`Move step ${index + 1} of ${subtasks.length}. Drag, or use the up and down arrow keys`}
              title="Drag to reorder"
              style={{ touchAction: 'none' }}
              className={`-my-1 flex h-6 w-5 flex-shrink-0 cursor-grab items-center justify-center rounded text-zinc-300 transition-colors hover:text-zinc-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 active:cursor-grabbing dark:text-zinc-600 dark:hover:text-zinc-400 ${
                dragging ? 'text-zinc-500 dark:text-zinc-400' : ''
              }`}
            >
              <svg className="h-3 w-2" fill="currentColor" viewBox="0 0 8 14" aria-hidden="true">
                <circle cx="2" cy="2" r="1.2" />
                <circle cx="6" cy="2" r="1.2" />
                <circle cx="2" cy="7" r="1.2" />
                <circle cx="6" cy="7" r="1.2" />
                <circle cx="2" cy="12" r="1.2" />
                <circle cx="6" cy="12" r="1.2" />
              </svg>
            </button>
          )}
          <button
            onClick={() => editable && toggle(s.id)}
            disabled={!editable}
            aria-label={s.done ? 'Mark step not done' : 'Mark step done'}
            className={`checkbox-btn flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border ${
              s.done
                ? 'border-transparent bg-emerald-500 text-white'
                : 'border-zinc-300 dark:border-zinc-600 ' + (editable ? 'hover:border-zinc-400 dark:hover:border-zinc-500' : '')
            } ${editable ? '' : 'cursor-default'}`}
          >
            {s.done && <CheckIcon className="h-2.5 w-2.5" />}
          </button>

          {editingId === s.id ? (
            <input
              ref={editRef}
              value={editText}
              onChange={e => setEditText(e.target.value)}
              onBlur={saveEdit}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); saveEdit() }
                if (e.key === 'Escape') { e.preventDefault(); setEditingId(null) }
              }}
              className="min-w-0 flex-1 bg-transparent text-xs text-zinc-600 dark:text-zinc-300 focus:outline-none"
            />
          ) : (
            <span
              onDoubleClick={() => startEdit(s)}
              className={`min-w-0 flex-1 break-words text-xs ${
                s.done ? 'text-zinc-400 line-through dark:text-zinc-600' : 'text-zinc-600 dark:text-zinc-300'
              } ${editable ? 'cursor-text' : ''}`}
            >
              {s.text}
            </span>
          )}

          {editable && editingId !== s.id && (
            <button
              onClick={() => remove(s.id)}
              aria-label="Remove step"
              title="Remove step"
              className="flex-shrink-0 rounded p-0.5 text-zinc-300 transition-colors hover:text-rose-400 dark:text-zinc-600 dark:hover:text-rose-400"
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        )
      })}

      {editable && (
        <div className={`flex items-center gap-2 pt-0.5 ${canReorder ? 'pl-7' : ''}`}>
          <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center text-zinc-300 dark:text-zinc-600">
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <input
            ref={addRef}
            value={addText}
            onChange={e => setAddText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') { e.preventDefault(); add() }
              if (e.key === 'Escape') { e.preventDefault(); ;(e.target as HTMLInputElement).blur() }
            }}
            onBlur={() => { if (!addText.trim() && subtasks.length === 0) onDismissEmpty?.() }}
            placeholder="Add a step…"
            className="min-w-0 flex-1 bg-transparent text-xs text-zinc-600 placeholder-zinc-400 focus:outline-none dark:text-zinc-300"
          />
        </div>
      )}
    </div>
  )
}

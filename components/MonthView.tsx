'use client'

import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import Link from 'next/link'
import {
  type Task,
  loadPlanner,
  savePlanner,
  newTask,
  parseQuickAdd,
  routineStart,
  monthlyLabel,
  todayStr,
  isDueOn,
  isCompletedOn,
  isSkippedOn,
  formatTime,
  formatTimeRange,
  formatDuration,
  formatRepeatDays,
  formatInterval,
  formatTimesPerWeek,
  formatAfterDone,
  formatDue,
  WEEKDAY_ABBR,
  PLANNER_VERSION,
  isCalendarEvent,
} from '@/lib/planner'
import { useHour12 } from '@/lib/timeformat'
import { useWeekStart, weekdayOrder } from '@/lib/weekstart'
import WeekStartToggle from '@/components/WeekStartToggle'
import { extractTags, stripTags } from '@/lib/tags'
import TagChip from '@/components/TagChip'

const emptySubscribe = () => () => {}

// True only after hydration, so this localStorage- and clock-backed view never
// mismatches the server HTML (the same guard the planner and week view use).
function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false)
}

// Heroicons "calendar" (a due routine), sized for a task row's leading marker.
function RepeatMark({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992V4.356M2.985 19.644v-4.992h4.992m-4.681-2.72a7.5 7.5 0 0112.548-3.364l3.18 3.182m0 0V9.349m0 2.401a7.5 7.5 0 01-12.548 3.364l-3.18-3.182" />
    </svg>
  )
}

// A short label for a routine's cadence, mirroring the wording used on the task
// row and in the week view.
function repeatLabel(task: Task): string {
  if (task.repeat === 'daily') return 'Every day'
  if (task.repeat === 'weekdays') return 'Weekdays'
  if (task.repeat === 'weekly') return 'Weekly'
  if (task.repeat === 'monthly') return monthlyLabel(task)
  if (task.repeat === 'yearly') return 'Yearly'
  if (task.repeat === 'interval') return formatInterval(task.repeatEvery ?? 2, task.createdDate)
  if (task.repeat === 'perWeek') return formatTimesPerWeek(task.repeatEvery ?? 3)
  if (task.repeat === 'after') return formatAfterDone(task.repeatEvery ?? 7)
  if (task.repeat === 'days') return formatRepeatDays(task.repeatDays ?? [])
  return ''
}

// Assemble a YYYY-MM-DD from parts (month is 1-based here), zero-padded so it
// sorts and compares like the strings stored on tasks.
function ymd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

// One task as it sits on a day: the underlying task plus whether it's done on
// that specific day (a routine tracks completion per day) and whether it's a
// past one-off carried into today. Mirrors the week view.
type DayTask = { task: Task; done: boolean; carriedFrom?: string }

// Everything on a given date. Routines appear on the days they're due (and not
// rested). A finished one-off sits on the day it was actually finished, so a
// past day shows what got done then, and a task carried over and checked off
// today shows on today. An unfinished one-off sits on its own day while that
// day is today or later; once its day has passed it's carried into today (as on
// the home page and in the week view), so it isn't listed twice. Calendar events
// never carry: they stay on the day they happened.
function tasksForDay(tasks: Task[], date: string, today: string): DayTask[] {
  const out: DayTask[] = []
  for (const t of tasks) {
    if (t.repeat) {
      if (isDueOn(t, date) && !isSkippedOn(t, date)) out.push({ task: t, done: isCompletedOn(t, date) })
    } else if (t.done) {
      if ((t.completedDate ?? t.createdDate) !== date) continue
      if (t.someday && t.completedDate === undefined) continue
      out.push({ task: t, done: true, carriedFrom: date === today && t.createdDate < today ? t.createdDate : undefined })
    } else if (t.someday) {
      continue
    } else if (t.createdDate === date && (date >= today || isCalendarEvent(t))) {
      out.push({ task: t, done: false })
    } else if (date === today && !isCalendarEvent(t) && t.createdDate < today) {
      out.push({ task: t, done: false, carriedFrom: t.createdDate })
    }
  }
  return out.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    const at = a.task.timeMin, bt = b.task.timeMin
    if (at == null && bt == null) return 0
    if (at == null) return 1
    if (bt == null) return -1
    return at - bt
  })
}

// The color of a day-cell dot, by what the item is: finished (emerald),
// important (amber), a routine (sky), or a plain to-do (zinc).
function dotClass(it: DayTask): string {
  if (it.done) return 'bg-emerald-400 dark:bg-emerald-500'
  if (it.task.priority) return 'bg-amber-400'
  if (it.task.repeat) return 'bg-sky-400 dark:bg-sky-500'
  return 'bg-zinc-300 dark:bg-zinc-600'
}

// Only unfinished one-off tasks can move between days: a routine spans many
// days, and a finished task belongs to the day it was done. Same rule as the
// week view.
function isMovable(it: DayTask): boolean {
  return !it.task.repeat && !it.done
}

// "Fri, Dec 5" for a YYYY-MM-DD, or "today" / "tomorrow" when it's one of those.
function shortDay(date: string, today: string): string {
  if (date === today) return 'today'
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const t = new Date(today + 'T00:00')
  t.setDate(t.getDate() + 1)
  if (dt.getTime() === t.getTime()) return 'tomorrow'
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

// How long the "Moved to …" line (and its Undo) stays up.
const MOVED_MS = 8000

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

// How many named lines a wide-screen day cell shows before "+N more".
const CELL_LINES = 3

// The wide-screen contents of a day cell: each planned task as a single
// truncated line — a colored mark (same colors as the dots), its start time
// when it has one, and its title — then any deadlines that land on the day,
// then "+N more" for whatever doesn't fit. The full list is in the panel below.
function CellLines({ items, due, hour12, faded, dragId, onDragStart, onDragEnd }: {
  items: DayTask[]
  due: Task[]
  hour12: boolean
  faded: boolean
  dragId: string | null
  onDragStart: (id: string) => void
  onDragEnd: () => void
}) {
  const lines: { key: string; mark: string; time?: string; title: string; done: boolean; deadline?: boolean; movable?: boolean }[] = [
    ...items.map(it => ({
      key: it.task.id,
      movable: isMovable(it),
      mark: dotClass(it),
      time: it.task.timeMin != null && !it.done ? formatTime(it.task.timeMin, hour12) : undefined,
      title: stripTags(it.task.text) || it.task.text,
      done: it.done,
    })),
    ...due.map(t => ({ key: `due-${t.id}`, mark: '', title: stripTags(t.text) || t.text, done: false, deadline: true })),
  ]
  // When everything won't fit, the last line becomes the count instead.
  const shown = lines.length > CELL_LINES ? lines.slice(0, CELL_LINES - 1) : lines
  const rest = lines.length - shown.length
  return (
    <span className={`hidden w-full min-w-0 flex-col gap-0.5 text-left lg:flex ${faded ? 'opacity-40' : ''}`} aria-hidden="true">
      {shown.map(l => (
        <span
          key={l.key}
          draggable={l.movable}
          onDragStart={e => {
            if (!l.movable) return
            e.stopPropagation()
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', l.title)
            onDragStart(l.key)
          }}
          onDragEnd={onDragEnd}
          className={`flex min-w-0 items-center gap-1 rounded text-[11px] leading-4 ${l.movable ? 'cursor-grab active:cursor-grabbing' : ''} ${dragId === l.key ? 'opacity-40' : ''}`}
        >
          {l.deadline ? (
            <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full ring-1 ring-rose-400 dark:ring-rose-500" />
          ) : (
            <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${l.mark}`} />
          )}
          {l.time && <span className="flex-shrink-0 tabular-nums text-zinc-400 dark:text-zinc-500">{l.time.replace(/\s?(AM|PM)$/, m => m.trim().toLowerCase().slice(0, 1))}</span>}
          <span
            className={`min-w-0 truncate ${
              l.done
                ? 'text-zinc-400 line-through dark:text-zinc-600'
                : l.deadline
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-700 dark:text-zinc-300'
            }`}
          >
            {l.title}
          </span>
        </span>
      ))}
      {rest > 0 && <span className="pl-2.5 text-[11px] leading-4 tabular-nums text-zinc-400">+{rest} more</span>}
    </span>
  )
}

export default function MonthView() {
  const mounted = useHydrated()
  const hour12 = useHour12()
  const weekStart = useWeekStart()
  const [tasks, setTasks] = useState<Task[]>(() =>
    typeof window === 'undefined' ? [] : loadPlanner().tasks
  )
  const today = todayStr()
  const [ty, tm] = today.split('-').map(Number)
  // Which month the grid is showing (year, 1-based month), and which day is
  // open in the detail panel. Both start on today.
  const [view, setView] = useState<{ y: number; m: number }>({ y: ty, m: tm })
  const [selected, setSelected] = useState<string>(today)
  const [draft, setDraft] = useState('')
  const persist = useRef(false)
  // Moving a task to another day. By tap: "Move" on a row in the day panel
  // picks it up, and the next day tapped in the grid is where it goes. By
  // mouse: drag a row (or a task line in a wide-screen cell) onto a day.
  const [movingId, setMovingId] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropDate, setDropDate] = useState<string | null>(null)
  // The last move, for the panel's "Moved to …" line and its Undo.
  const [moved, setMoved] = useState<{ id: string; title: string; from: string; to: string } | null>(null)
  const movedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navRef = useRef<HTMLDivElement>(null)
  // The selected day's panel. On a phone it sits below the grid, often below
  // the fold, so picking a day scrolls it up far enough to read.
  const panelRef = useRef<HTMLElement>(null)

  // Save on change — but not on first render, so simply visiting never rewrites
  // storage (nor trims finished tasks a moment early). Same guard as elsewhere.
  useEffect(() => {
    if (!persist.current) { persist.current = true; return }
    savePlanner({ version: PLANNER_VERSION, tasks })
  }, [tasks])

  // The 42 cells (six weeks, starting on the preferred weekday) that cover the
  // shown month with its leading and trailing days from the neighbouring months.
  const lead = (new Date(view.y, view.m - 1, 1).getDay() - weekStart + 7) % 7
  const gridStart = new Date(view.y, view.m - 1, 1 - lead)
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart)
    d.setDate(gridStart.getDate() + i)
    const date = ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())
    return { date, day: d.getDate(), inMonth: d.getMonth() + 1 === view.m, dow: d.getDay() }
  })

  // Deadlines that land on each day (only unfinished ones still count down), so
  // a day with something due shows a marker even when nothing is scheduled on it.
  const dueByDay = new Map<string, Task[]>()
  for (const t of tasks) {
    if (t.dueDate && !t.done) {
      const list = dueByDay.get(t.dueDate)
      if (list) list.push(t)
      else dueByDay.set(t.dueDate, [t])
    }
  }

  useEffect(() => () => { if (movedTimer.current) clearTimeout(movedTimer.current) }, [])

  // Esc puts down a task picked up to move.
  useEffect(() => {
    if (!movingId) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMovingId(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [movingId])

  // Put a one-off task on another day — the same change the week view makes:
  // a new day, and out of Someday if it was there. Days before today aren't
  // targets; an unfinished task there would only be carried back to today.
  const moveTask = (id: string, date: string) => {
    setMovingId(null)
    setDragId(null)
    setDropDate(null)
    if (date < today) return
    const t = tasks.find(x => x.id === id)
    if (!t || t.repeat) return
    // A task carried over from an earlier day already sits on today.
    const from = t.createdDate
    if (from === date || (date === today && from < today)) return
    setTasks(prev => prev.map(x => (x.id === id ? { ...x, createdDate: date, someday: undefined } : x)))
    setMoved({ id, title: stripTags(t.text) || t.text, from, to: date })
    if (movedTimer.current) clearTimeout(movedTimer.current)
    movedTimer.current = setTimeout(() => setMoved(null), MOVED_MS)
  }

  const undoMove = () => {
    if (!moved) return
    setTasks(prev => prev.map(x => (x.id === moved.id ? { ...x, createdDate: moved.from } : x)))
    setMoved(null)
    if (movedTimer.current) clearTimeout(movedTimer.current)
  }

  // Pick a task up to move by tap, bringing the grid (and the prompt above it)
  // into view on a phone, where the day panel sits below it.
  const startMove = (id: string) => {
    if (movingId === id) { setMovingId(null); return }
    setMovingId(id)
    const top = navRef.current?.getBoundingClientRect().top
    if (top != null && top < 120) navRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const monthLabel = new Date(view.y, view.m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const viewingNow = view.y === ty && view.m === tm

  const step = (delta: number) => {
    const d = new Date(view.y, view.m - 1 + delta, 1)
    setView({ y: d.getFullYear(), m: d.getMonth() + 1 })
  }
  const goToday = () => { setView({ y: ty, m: tm }); setSelected(today) }
  const selectCell = (date: string) => {
    if (movingId) { if (date >= today) moveTask(movingId, date); return }
    const [y, m] = date.split('-').map(Number)
    if (m !== view.m || y !== view.y) setView({ y, m })
    setSelected(date)
    setDraft('')
    revealPanel()
  }

  // Bring the day panel into view after a day is picked, but only when little
  // or none of it is on screen — on a wide screen, or with the panel already
  // showing, the page stays where it is.
  const revealPanel = () => {
    requestAnimationFrame(() => {
      const el = panelRef.current
      if (!el) return
      const { top } = el.getBoundingClientRect()
      if (top < window.innerHeight - 120) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' })
    })
  }

  // Add a task under the selected day. The day sets the default; a schedule
  // typed into the text still wins, and a recognized recurrence becomes a
  // routine that starts that day. Times, estimates, deadlines, and a trailing
  // "!" are read inline exactly as on the home add box.
  const addForDay = () => {
    const text0 = draft.trim()
    if (!text0) return
    const parsed = parseQuickAdd(text0)
    const { text, date: typedDate, repeat, repeatEvery, repeatDays, estimateMin, timeMin, dueDate, priority } = parsed
    if (!text) return
    // On a day that's already gone by, the box logs something you did that day:
    // it goes in as finished on that day, like "Log as already done" on the home
    // page. Any schedule or deadline it named is dropped, since it has happened.
    if (selected < today) {
      const logged: Task = {
        ...newTask(text, selected),
        done: true,
        completedDate: selected,
        ...(estimateMin != null ? { estimateMin } : {}),
        ...(timeMin != null ? { timeMin } : {}),
        ...(priority ? { priority: true } : {}),
      }
      setTasks(prev => [...prev, logged])
      setDraft('')
      return
    }
    const base = newTask(text, repeat ? routineStart(parsed, selected) : typedDate ?? selected)
    const task: Task = {
      ...base,
      ...(repeat ? { repeat, repeatEvery, repeatDays, repeatNth: parsed.repeatNth } : {}),
      ...(estimateMin != null ? { estimateMin } : {}),
      ...(timeMin != null ? { timeMin } : {}),
      ...(dueDate ? { dueDate } : {}),
      ...(priority ? { priority: true } : {}),
    }
    setTasks(prev => [...prev, task])
    setDraft('')
  }

  const removeTask = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id))
    if (movingId === id) setMovingId(null)
    if (moved?.id === id) setMoved(null)
  }

  if (!mounted) {
    return (
      <div className="py-14 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-600 dark:border-t-zinc-300 rounded-full animate-spin" />
      </div>
    )
  }

  const selItems = tasksForDay(tasks, selected, today)
  const selDue = dueByDay.get(selected) ?? []
  const selDone = selItems.filter(i => i.done).length
  const [sy, sm, sd] = selected.split('-').map(Number)
  const selDate = new Date(sy, sm - 1, sd)
  const selLabel = selected === today
    ? 'Today'
    : selDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  const selShort = selDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const movingTask = movingId ? tasks.find(t => t.id === movingId) : undefined

  return (
    <div className="space-y-3">
      <p className="px-1 text-xs leading-relaxed text-zinc-400">
        The whole month at a glance — scheduled tasks, routines, and deadlines. Tap a day to see or
        add what falls on it, further out than the week view reaches; a past day shows what you
        finished on it. To reschedule a task, drag it
        onto another day, or tap Move next to it and then tap the day.
      </p>

      {/* Month navigation */}
      <div ref={navRef} className="flex scroll-mt-36 items-center justify-between px-1">
        <div className="flex items-center gap-1">
          <button
            onClick={() => step(-1)}
            aria-label="Previous month"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>
          <h2 className="min-w-[9.5rem] text-center text-sm font-semibold tabular-nums text-zinc-900 dark:text-white">
            {monthLabel}
          </h2>
          <button
            onClick={() => step(1)}
            aria-label="Next month"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </div>
        {!(viewingNow && selected === today) && (
          <button
            onClick={goToday}
            className="rounded-full px-2.5 py-1 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            Today
          </button>
        )}
      </div>

      {/* Picking a day for a task being moved by tap. */}
      {movingTask && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-100"
        >
          {/* Heroicons "arrows-right-left" */}
          <svg className="h-4 w-4 flex-shrink-0 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
          </svg>
          <span className="min-w-0 flex-1">
            Tap a day for <span className="font-medium">“{stripTags(movingTask.text) || movingTask.text}”</span>
          </span>
          <button
            type="button"
            onClick={() => setMovingId(null)}
            className="flex-shrink-0 rounded-md px-2 py-1 text-xs font-medium text-sky-700 transition-colors hover:bg-sky-100 dark:text-sky-300 dark:hover:bg-sky-900/50"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Weekday header */}
      <div className="grid grid-cols-7 gap-1 px-0.5 text-center lg:text-left">
        {weekdayOrder(weekStart).map(dow => (
          <div key={dow} className={`text-[11px] font-medium ${dow === 0 || dow === 6 ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-400'}`}>
            <span className="lg:hidden">{WEEKDAY_INITIALS[dow]}</span>
            <span className="hidden lg:inline lg:pl-2">{WEEKDAY_ABBR[dow]}</span>
          </div>
        ))}
      </div>

      {/* The grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map(({ date, day, inMonth, dow }) => {
          const items = tasksForDay(tasks, date, today)
          const due = dueByDay.get(date) ?? []
          const isToday = date === today
          const isSel = date === selected
          const weekend = dow === 0 || dow === 6
          const picking = (movingId ?? dragId) != null
          const past = date < today
          const isDrop = dragId != null && dropDate === date && !past
          const doneCount = items.filter(i => i.done).length
          return (
            <button
              key={date}
              onClick={() => selectCell(date)}
              onDragOver={e => {
                if (!dragId || past) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (dropDate !== date) setDropDate(date)
              }}
              onDragLeave={e => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropDate(d => (d === date ? null : d))
              }}
              onDrop={e => {
                e.preventDefault()
                if (dragId) moveTask(dragId, date)
              }}
              aria-label={`${new Date(date + 'T00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${
                past
                  ? (doneCount ? `, ${doneCount} done` : '') + (items.length > doneCount ? `, ${items.length - doneCount} missed` : '')
                  : items.length ? `, ${items.length} planned` : ''
              }${due.length ? `, ${due.length} due` : ''}`}
              aria-pressed={isSel}
              className={`flex min-h-[3.25rem] min-w-0 flex-col items-center gap-1 rounded-xl border px-1 pt-1.5 pb-1 transition-colors lg:min-h-[6.5rem] lg:items-stretch lg:px-1.5 lg:text-left ${
                picking && past ? 'opacity-40 ' : ''
              }${
                isDrop
                  ? 'border-sky-400 bg-sky-50 ring-1 ring-sky-300 dark:border-sky-500 dark:bg-sky-950/40 dark:ring-sky-700'
                  : movingId && !past
                    ? 'border-dashed border-zinc-300 bg-white hover:border-sky-400 hover:bg-sky-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-sky-500 dark:hover:bg-sky-950/40'
                    : isSel
                  ? 'border-zinc-400 bg-white ring-1 ring-zinc-300 dark:border-zinc-500 dark:bg-zinc-800 dark:ring-zinc-600'
                  : isToday
                    ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800/70 dark:bg-emerald-950/20'
                    : 'border-transparent hover:border-zinc-200 hover:bg-zinc-50 lg:bg-white dark:hover:border-zinc-800 dark:hover:bg-zinc-900 dark:lg:bg-zinc-900/40'
              }`}
            >
              <span
                className={`text-xs tabular-nums leading-none lg:px-0.5 ${
                  isToday
                    ? 'font-bold text-emerald-600 dark:text-emerald-400'
                    : !inMonth
                      ? 'text-zinc-300 dark:text-zinc-700'
                      : past
                        ? 'font-medium text-zinc-400 dark:text-zinc-500'
                        : weekend
                        ? 'font-medium text-zinc-400 dark:text-zinc-500'
                        : 'font-medium text-zinc-700 dark:text-zinc-200'
                }`}
              >
                {day}
              </span>
              {(items.length > 0 || due.length > 0) && (
                <span className="flex min-h-[0.5rem] items-center gap-[3px] lg:hidden">
                  {items.slice(0, 3).map((it, i) => (
                    <span key={i} className={`h-1.5 w-1.5 rounded-full ${inMonth ? '' : 'opacity-40'} ${dotClass(it)}`} />
                  ))}
                  {due.length > 0 && (
                    <span className={`h-1.5 w-1.5 rounded-full ring-1 ring-rose-400 dark:ring-rose-500 ${inMonth ? '' : 'opacity-40'}`} title="Deadline" />
                  )}
                  {items.length > 3 && (
                    <span className="text-[9px] leading-none text-zinc-400 tabular-nums">+{items.length - 3}</span>
                  )}
                </span>
              )}
              {/* On a wide screen there's room to name what's planned: up to three
                  lines (deadlines after the day's own tasks), then a count of
                  the rest. Phones keep the dots above. */}
              {(items.length > 0 || due.length > 0) && (
                <CellLines
                  items={items}
                  due={due}
                  hour12={hour12}
                  faded={!inMonth}
                  dragId={dragId}
                  onDragStart={id => { setDragId(id); setMovingId(null) }}
                  onDragEnd={() => { setDragId(null); setDropDate(null) }}
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Legend, and which day the week starts on */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" /> task</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-sky-400 dark:bg-sky-500" /> routine</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> important</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full ring-1 ring-rose-400 dark:ring-rose-500" /> deadline</span>
        </div>
        <WeekStartToggle />
      </div>

      {/* Selected-day detail */}
      <section ref={panelRef} className="scroll-mb-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className={`text-sm font-semibold ${selected === today ? 'text-emerald-700 dark:text-emerald-300' : 'text-zinc-900 dark:text-white'}`}>
            {selLabel}
          </h3>
          {selItems.length > 0 && selected < today ? (
            selDone > 0 && (
              <span className="flex-shrink-0 text-xs tabular-nums text-zinc-400">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{selDone}</span> done
              </span>
            )
          ) : selItems.length > 0 && (
            <span className="flex-shrink-0 text-xs tabular-nums text-zinc-400">
              {selItems.filter(i => !i.done).length > 0
                ? <><span className="font-semibold text-zinc-600 dark:text-zinc-300">{selItems.filter(i => !i.done).length}</span> to do</>
                : <span className="text-emerald-600 dark:text-emerald-400">all done</span>}
            </span>
          )}
        </div>

        {selItems.length > 0 ? (
          <ul className="mt-2.5 space-y-1">
            {selItems.map(it => {
              const { task, done, carriedFrom } = it
              const tags = extractTags(task.text)
              const title = stripTags(task.text)
              const movable = isMovable(it)
              const isMoving = movingId === task.id
              return (
                <li
                  key={task.id}
                  draggable={movable}
                  onDragStart={e => {
                    if (!movable) return
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', task.text)
                    setDragId(task.id)
                    setMovingId(null)
                  }}
                  onDragEnd={() => { setDragId(null); setDropDate(null) }}
                  className={`group -mx-1.5 flex items-start gap-2 rounded-lg px-1.5 py-0.5 ${movable ? 'cursor-grab active:cursor-grabbing' : ''} ${dragId === task.id ? 'opacity-40' : ''} ${isMoving ? 'bg-sky-50 ring-1 ring-sky-200 dark:bg-sky-950/40 dark:ring-sky-900' : ''}`}
                >
                  <span className="mt-1 flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center">
                    {done ? (
                      <svg className="h-3.5 w-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    ) : task.repeat ? (
                      <RepeatMark className="h-3 w-3 text-zinc-300 dark:text-zinc-600" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      {task.timeMin != null && (
                        <span className="flex-shrink-0 text-xs font-medium tabular-nums text-zinc-400">
                          {task.estimateMin ? formatTimeRange(task.timeMin, task.estimateMin, hour12) : formatTime(task.timeMin, hour12)}
                        </span>
                      )}
                      <span className={`text-sm break-words ${done ? 'text-zinc-400 line-through dark:text-zinc-600' : 'text-zinc-700 dark:text-zinc-200'}`}>
                        {title}
                      </span>
                      {task.priority && (
                        <svg className="mt-0.5 h-3 w-3 flex-shrink-0 text-amber-400" fill="currentColor" viewBox="0 0 24 24" aria-label="Important">
                          <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.562.562 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                        </svg>
                      )}
                    </div>
                    {(tags.length > 0 || task.estimateMin != null || task.repeat || carriedFrom || task.dueDate) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        {task.repeat && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                            <RepeatMark className="h-3 w-3" />
                            {repeatLabel(task)}
                          </span>
                        )}
                        {carriedFrom && (
                          <span className={`text-[11px] ${done ? 'text-zinc-400' : 'text-amber-600/80 dark:text-amber-500/80'}`}>carried over</span>
                        )}
                        {task.dueDate && !task.repeat && (() => {
                          const d = formatDue(task.dueDate, selected)
                          if (!d) return null
                          const tone = d.tone === 'overdue' ? 'text-rose-500' : d.tone === 'soon' ? 'text-amber-600 dark:text-amber-500' : 'text-zinc-400'
                          return <span className={`text-[11px] ${tone}`}>{d.label}</span>
                        })()}
                        {task.estimateMin != null && task.timeMin == null && (
                          <span className="text-[11px] tabular-nums text-zinc-400">{formatDuration(task.estimateMin)}</span>
                        )}
                        {tags.map(tag => (
                          <TagChip key={tag} tag={tag} />
                        ))}
                      </div>
                    )}
                  </div>
                  {movable && (
                    <button
                      type="button"
                      onClick={() => startMove(task.id)}
                      aria-pressed={isMoving}
                      title="Move to another day"
                      aria-label={`Move “${title}” to another day`}
                      className={`flex flex-shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium transition-[opacity,color,background-color] focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 ${
                        isMoving
                          ? 'text-sky-700 opacity-100 dark:text-sky-300'
                          : 'text-zinc-400 opacity-0 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      {/* Heroicons "arrows-right-left" */}
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                      </svg>
                      Move
                    </button>
                  )}
                  {!task.repeat && (
                    <button
                      type="button"
                      onClick={() => removeTask(task.id)}
                      title="Remove this task"
                      aria-label={`Remove “${title}”`}
                      className="flex-shrink-0 rounded-md p-1 text-zinc-300 opacity-0 transition-opacity hover:bg-zinc-100 hover:text-zinc-600 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 dark:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-2.5 text-xs text-zinc-400 dark:text-zinc-500">
            {selected < today ? 'Nothing finished this day.' : 'Nothing planned yet.'}
          </p>
        )}

        {moved && (
          <div role="status" className="mt-3 flex items-center gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400">
            <svg className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            <span className="min-w-0 flex-1 break-words">
              Moved <span className="text-zinc-700 dark:text-zinc-200">“{moved.title}”</span> to {shortDay(moved.to, today)}
            </span>
            {moved.to !== selected && (
              <button
                type="button"
                onClick={() => selectCell(moved.to)}
                className="flex-shrink-0 rounded-md px-1.5 py-0.5 font-medium text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-700 dark:hover:text-white"
              >
                Show
              </button>
            )}
            <button
              type="button"
              onClick={undoMove}
              className="flex-shrink-0 rounded-md px-1.5 py-0.5 font-medium text-zinc-700 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-700 dark:hover:text-white"
            >
              Undo
            </button>
          </div>
        )}

        {/* Deadlines landing on this day — tasks that live elsewhere but are due
            now. Read-only here: they're managed from their own row on today. */}
        {selDue.length > 0 && (
          <div className="mt-3 border-t border-zinc-100 dark:border-zinc-800 pt-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-rose-500/80">Due this day</p>
            <ul className="mt-1 space-y-0.5">
              {selDue.map(t => (
                <li key={t.id} className="flex items-baseline gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full ring-1 ring-rose-400 dark:ring-rose-500" />
                  <span className="break-words">{stripTags(t.text)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Per-day quick-add — drop a task straight onto the selected day. */}
        <input
          type="text"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); addForDay() }
            if (e.key === 'Escape') setDraft('')
          }}
          placeholder={selected < today ? `Log something done on ${selShort}…` : `Add to ${selShort}…`}
          aria-label={selected < today ? `Log a finished task on ${selLabel}` : `Add a task to ${selLabel}`}
          className="mt-3 w-full rounded-lg border border-transparent bg-zinc-50 dark:bg-zinc-800/50 px-2.5 py-1.5 text-sm text-zinc-800 placeholder-zinc-400 transition-colors hover:border-zinc-200 focus:border-zinc-300 focus:bg-white focus:outline-none dark:text-zinc-100 dark:hover:border-zinc-700 dark:focus:border-zinc-600 dark:focus:bg-zinc-900"
        />
      </section>

      <div className="flex items-center justify-center gap-4 pt-1">
        <Link href="/week" className="text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors">
          The week
        </Link>
        <span className="text-zinc-300 dark:text-zinc-700">·</span>
        <Link href="/" className="text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors">
          Back to today
        </Link>
      </div>
    </div>
  )
}

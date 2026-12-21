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
  addDaysStr,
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
  formatDueFull,
  formatDayLabel,
  currentMin,
  toggledToday,
  PLANNER_VERSION,
  isWaiting,
  isCalendarEvent,
} from '@/lib/planner'
import { useHour12 } from '@/lib/timeformat'
import { extractTags, stripTags } from '@/lib/tags'
import TagChip from '@/components/TagChip'

const emptySubscribe = () => () => {}

// True only after hydration, so this localStorage- and clock-backed view never
// mismatches the server HTML (same guard the planner uses).
function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false)
}

// How many days the week view lays out: today plus the next six.
const SPAN = 7
// How far ahead the arrows can step, in weeks, so the page never wanders off
// into years from now; the Month view covers the long range.
const MAX_WEEKS_AHEAD = 12

// A short date range for the week header: "Dec 11 – 17", or "Dec 25 – Jan 1"
// when the seven days cross into a new month.
function rangeLabel(first: string, last: string): string {
  const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
  const a = parse(first), b = parse(last)
  const start = a.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const end = a.getMonth() === b.getMonth()
    ? String(b.getDate())
    : b.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `${start} – ${end}`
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
// row and in the repeat menu elsewhere in the app.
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

// A day's heading: "Today", "Tomorrow", or a weekday name, paired with a short
// date. Parsed from parts so the weekday is correct in every timezone.
function dayHeading(dateStr: string, offset: number): { label: string; date: string } {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : date.toLocaleDateString('en-US', { weekday: 'long' })
  return { label, date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
}

// Whether a date (YYYY-MM-DD) falls on a weekend, parsed from parts.
function isWeekend(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dow = new Date(y, m - 1, d).getDay()
  return dow === 0 || dow === 6
}

// One task as it sits in a day: the underlying task plus whether it's done on
// that specific day (a routine tracks completion per day) and whether it's a
// past task still carried into today.
type DayTask = { task: Task; done: boolean; carriedFrom?: string }

// Everything planned for a given date: routines due (and not rested) that day,
// plus one-off tasks scheduled for it. Today also gathers the tasks carried over
// from earlier days (unfinished, or finished today), since those are really
// today's load.
function tasksForDay(tasks: Task[], date: string, today: string): DayTask[] {
  const out: DayTask[] = []
  for (const t of tasks) {
    if (t.repeat) {
      if (isDueOn(t, date) && !isSkippedOn(t, date)) out.push({ task: t, done: isCompletedOn(t, date) })
    } else if (!t.someday && t.createdDate === date) {
      out.push({ task: t, done: t.done })
    } else if (date === today && !t.someday && !isCalendarEvent(t) && t.createdDate < today && (!t.done || t.completedDate === today)) {
      // Carried in unfinished — or finished today, so checking one off here
      // (or on the home page) leaves it on today's card, struck through.
      out.push({ task: t, done: t.done, carriedFrom: t.createdDate })
    }
  }
  // Timed tasks lead in time order; still-to-do above finished, matching the
  // agenda's ordering elsewhere. Sort is stable, so ties keep their input order.
  return out.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    const at = a.task.timeMin, bt = b.task.timeMin
    if (at == null && bt == null) return 0
    if (at == null) return 1
    if (bt == null) return -1
    return at - bt
  })
}

export default function WeekView() {
  const mounted = useHydrated()
  const hour12 = useHour12()
  const [tasks, setTasks] = useState<Task[]>(() =>
    typeof window === 'undefined' ? [] : loadPlanner().tasks
  )
  // A per-day draft, keyed by the day's date, for the quick-add inputs.
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const persist = useRef(false)
  // The task whose "Move to" day picker is open, if any — the tap and keyboard
  // way to move a task between days.
  const [movingId, setMovingId] = useState<string | null>(null)
  // Mouse drag between days: the task being dragged and the day it's over.
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropDate, setDropDate] = useState<string | null>(null)
  // Which seven days are on screen, in weeks from today: 0 is today and the
  // six days after it, 1 is the seven days after that, and so on.
  const [weeksAhead, setWeeksAhead] = useState(0)

  // Save on change — but not on the first render, so simply visiting the page
  // never rewrites storage (and never trims finished tasks a moment early).
  useEffect(() => {
    if (!persist.current) { persist.current = true; return }
    savePlanner({ version: PLANNER_VERSION, tasks })
  }, [tasks])

  const today = todayStr()
  const days = Array.from({ length: SPAN }, (_, i) => {
    const offset = weeksAhead * SPAN + i
    const date = addDaysStr(offset)
    return { offset, date, items: tasksForDay(tasks, date, today) }
  })
  const stepWeek = (delta: number) => {
    setWeeksAhead(w => Math.min(MAX_WEEKS_AHEAD, Math.max(0, w + delta)))
    setMovingId(null)
    setDragId(null)
    setDropDate(null)
  }
  // The busiest day's task count anchors the load meter, so each day's bar reads
  // relative to the fullest one. At least 1 to avoid dividing by zero.
  const maxCount = Math.max(1, ...days.map(d => d.items.length))

  // Deadlines that land on each day, so a day with something due says so even
  // when nothing is scheduled on it (the Month view marks the same days). Only
  // unfinished one-off tasks count down; a routine's deadline isn't a thing.
  const dueByDay = new Map<string, Task[]>()
  for (const t of tasks) {
    if (t.dueDate && !t.done && !t.repeat) {
      const list = dueByDay.get(t.dueDate)
      if (list) list.push(t)
      else dueByDay.set(t.dueDate, [t])
    }
  }

  // Where a task due on some day actually sits: Someday, today (where anything
  // unfinished from earlier days is carried), or the day it's scheduled for.
  // Reads as a phrase: "planned today", "planned Saturday", "planned for Someday".
  const sitsOn = (t: Task): string => {
    if (isWaiting(t)) return 'waiting on someone'
    if (t.someday) return 'planned for Someday'
    if (t.createdDate <= today) return 'planned today'
    const label = formatDayLabel(t.createdDate)
    return `planned ${label === 'Tomorrow' ? 'tomorrow' : label}`
  }

  // Add a task under a given day. The column sets the default day; a schedule
  // typed into the text still wins (an explicit "next week" overrides the
  // column), and a recognized recurrence becomes a routine that starts that day.
  // Times, ranges, and estimates are read inline exactly as on the home add box.
  const addForDay = (date: string) => {
    const draft = (drafts[date] ?? '').trim()
    if (!draft) return
    const parsed = parseQuickAdd(draft)
    const { text, date: typedDate, repeat, repeatEvery, repeatDays, estimateMin, timeMin } = parsed
    if (!text) return
    const base = newTask(text, repeat ? routineStart(parsed, date) : typedDate ?? date)
    const task: Task = repeat
      ? { ...base, repeat, repeatEvery, repeatDays, repeatNth: parsed.repeatNth, estimateMin, timeMin }
      : { ...base, estimateMin, timeMin }
    setTasks(prev => [...prev, task])
    setDrafts(prev => ({ ...prev, [date]: '' }))
  }

  // Move a one-off task onto another day. Same change the home page makes when
  // you reschedule: a new day, and out of Someday if it was there.
  const moveTask = (id: string, date: string) => {
    setTasks(prev => prev.map(t => (t.id === id && !t.repeat ? { ...t, createdDate: date, someday: undefined } : t)))
    setMovingId(null)
  }

  // Check a task off today's card, or un-check it — the same change the home
  // page's checkbox makes, so a routine's streak and a one-off's finish time
  // read the same wherever it was ticked. Only today's card offers it: the
  // other days are for planning, not for marking things done ahead of time.
  const toggleTask = (id: string) => {
    const now = currentMin()
    setTasks(prev => prev.map(t => (t.id === id ? toggledToday(t, today, now) : t)))
  }

  // Remove a one-off task from the plan. Only offered for one-offs — a routine
  // spans many days, so deleting it from a single column would be a surprise;
  // routines are managed from the task's own row on the home page.
  const removeTask = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  if (!mounted) {
    return (
      <div className="py-14 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-600 dark:border-t-zinc-300 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="px-1 text-xs leading-relaxed text-zinc-400">
        Your next seven days at a glance; the arrows step ahead a week at a time. Check off today’s tasks, add a task under any day to plan ahead, or move one to another day — add a time like{' '}
        <span className="text-zinc-500 dark:text-zinc-300">9am</span>, a block like{' '}
        <span className="text-zinc-500 dark:text-zinc-300">9–11am</span>, or make it repeat with{' '}
        <span className="text-zinc-500 dark:text-zinc-300">every day</span>.
      </p>

      {/* Which seven days are showing, with arrows to step a week at a time.
          Starts at today and never goes back past it — History covers that. */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepWeek(-1)}
            disabled={weeksAhead === 0}
            aria-label="Previous seven days"
            title="Previous seven days"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>
          <h2 aria-live="polite" className="min-w-[8.5rem] text-center text-sm font-semibold tabular-nums text-zinc-900 dark:text-white">
            {rangeLabel(days[0].date, days[SPAN - 1].date)}
          </h2>
          <button
            type="button"
            onClick={() => stepWeek(1)}
            disabled={weeksAhead === MAX_WEEKS_AHEAD}
            aria-label="Next seven days"
            title="Next seven days"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </div>
        {weeksAhead > 0 && (
          <button
            type="button"
            onClick={() => stepWeek(-weeksAhead)}
            className="rounded-full px-2.5 py-1 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            This week
          </button>
        )}
      </div>

      {/* One column on a phone; on a large screen today runs across the top
          and the six days after it sit in pairs, so the whole week fits on
          screen without a long scroll. */}
      <div className="grid gap-3 lg:grid-cols-2">
      {days.map(({ offset, date, items }) => {
        const heading = dayHeading(date, offset)
        const isToday = offset === 0
        const weekend = isWeekend(date)
        const remaining = items.filter(i => !i.done).length
        // Due this day but planned elsewhere; a task already listed under this
        // day shows its deadline on its own row instead.
        const dueHere = (dueByDay.get(date) ?? []).filter(t => !items.some(i => i.task.id === t.id))
        const plannedMin = items.filter(i => !i.done).reduce((sum, i) => sum + (i.task.estimateMin ?? 0), 0)
        // Later days fold their routines into one compact line under the
        // day's own tasks, so the same daily habits repeated on every card
        // don't bury what's actually planned for that day. Today keeps them
        // as full rows, since they're checked off there.
        const listed = isToday ? items : items.filter(i => !i.task.repeat)
        const folded = isToday ? [] : items.filter(i => i.task.repeat)

        const dragged = dragId ? tasks.find(t => t.id === dragId) : undefined
        // A drop only means something on a day the task isn't already on.
        const canDrop = !!dragged && (dragged.createdDate !== date || (isToday && dragged.createdDate < today))
        const dropping = canDrop && dropDate === date

        return (
          <section
            key={date}
            onDragOver={e => {
              if (!canDrop) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (dropDate !== date) setDropDate(date)
            }}
            onDragLeave={e => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null) && dropDate === date) setDropDate(null)
            }}
            onDrop={e => {
              e.preventDefault()
              if (dragId && canDrop) moveTask(dragId, date)
              setDragId(null)
              setDropDate(null)
            }}
            className={`flex flex-col rounded-2xl border px-4 py-3.5 transition-colors ${offset === weeksAhead * SPAN ? 'lg:col-span-2' : ''} ${
              dropping
                ? 'border-zinc-400 bg-zinc-100 ring-2 ring-zinc-300 dark:border-zinc-500 dark:bg-zinc-800/80 dark:ring-zinc-600'
                : isToday
                ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2
                  className={`text-sm font-semibold ${
                    isToday ? 'text-emerald-700 dark:text-emerald-300' : weekend ? 'text-zinc-500 dark:text-zinc-400' : 'text-zinc-900 dark:text-white'
                  }`}
                >
                  {heading.label}
                </h2>
                <span className="text-xs tabular-nums text-zinc-400">{heading.date}</span>
              </div>
              {(items.length > 0 || dueHere.length > 0) && (
                <span className="flex-shrink-0 text-xs tabular-nums text-zinc-400">
                  {items.length === 0 ? null : remaining > 0 ? (
                    <>
                      <span className="font-semibold text-zinc-600 dark:text-zinc-300">{remaining}</span> left
                    </>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400">all done</span>
                  )}
                  {plannedMin > 0 && <span className="text-zinc-300 dark:text-zinc-600"> · {formatDuration(plannedMin)}</span>}
                  {dueHere.length > 0 && (
                    <span className="text-rose-500/90">
                      {items.length > 0 ? ' · ' : ''}
                      {dueHere.length} due
                    </span>
                  )}
                </span>
              )}
            </div>

            {/* Load meter — each day's task count against the busiest day, so a
                lopsided week (everything piled on one day) reads at a glance.
                Within it, the finished share is filled in green, so today's bar
                reads as done only once its tasks are. */}
            <div className="mt-2 h-1 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="flex h-full overflow-hidden rounded-full bg-zinc-300 transition-[width] duration-500 dark:bg-zinc-600"
                style={{ width: `${(items.length / maxCount) * 100}%` }}
              >
                <div
                  className="h-full bg-emerald-500 transition-[width] duration-500"
                  style={{ width: items.length ? `${((items.length - remaining) / items.length) * 100}%` : '0%' }}
                />
              </div>
            </div>

            {listed.length > 0 && (
              <ul className="mt-2.5 space-y-1">
                {listed.map(({ task, done, carriedFrom }) => {
                  const tags = extractTags(task.text)
                  const title = stripTags(task.text)
                  const movable = !task.repeat && !done
                  const pickerOpen = movingId === task.id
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
                      className={`rounded-md ${movable ? 'cursor-grab active:cursor-grabbing' : ''} ${dragId === task.id ? 'opacity-40' : ''}`}
                    >
                    <div className="group flex items-start gap-2 py-0.5">
                      {isToday ? (
                        // Today's tasks can be checked off right here. The
                        // after: inset widens the touch target past the circle.
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          onClick={() => toggleTask(task.id)}
                          aria-label={done ? `Mark “${title}” not done` : `Mark “${title}” done`}
                          title={done ? 'Mark not done' : 'Mark done'}
                          className={`relative mt-[3px] flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors after:absolute after:-inset-2.5 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-zinc-900 ${
                            done
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-zinc-300 text-transparent hover:border-emerald-500 dark:border-zinc-600 dark:hover:border-emerald-500'
                          }`}
                        >
                          <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                          </svg>
                        </button>
                      ) : (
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
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          {task.timeMin != null && (
                            <span className="flex-shrink-0 text-xs font-medium tabular-nums text-zinc-400">
                              {task.estimateMin ? formatTimeRange(task.timeMin, task.estimateMin, hour12) : formatTime(task.timeMin, hour12)}
                            </span>
                          )}
                          <span
                            className={`text-sm break-words ${
                              done ? 'text-zinc-400 line-through dark:text-zinc-600' : 'text-zinc-700 dark:text-zinc-200'
                            }`}
                          >
                            {title}
                          </span>
                          {task.priority && (
                            <svg className="mt-0.5 h-3 w-3 flex-shrink-0 text-amber-400" fill="currentColor" viewBox="0 0 24 24" aria-label="Important">
                              <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.562.562 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                            </svg>
                          )}
                        </div>
                        {(tags.length > 0 || task.estimateMin != null || task.repeat || carriedFrom || (task.dueDate && !task.repeat && !done)) && (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {task.repeat && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                                <RepeatMark className="h-3 w-3" />
                                {repeatLabel(task)}
                              </span>
                            )}
                            {carriedFrom && (
                              <span className="text-[11px] text-amber-600/80 dark:text-amber-500/80">carried over</span>
                            )}
                            {task.dueDate && !task.repeat && !done && (() => {
                              const d = formatDue(task.dueDate)
                              if (!d) return null
                              const tone = d.tone === 'overdue' ? 'text-rose-500' : d.tone === 'soon' ? 'text-amber-600 dark:text-amber-500' : 'text-zinc-400'
                              return <span className={`text-[11px] ${tone}`} title={formatDueFull(task.dueDate)}>{d.label}</span>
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
                          onClick={() => setMovingId(pickerOpen ? null : task.id)}
                          title="Move to another day"
                          aria-label={`Move “${title}” to another day`}
                          aria-expanded={pickerOpen}
                          className={`flex-shrink-0 rounded-md p-1 transition-opacity hover:bg-zinc-100 hover:text-zinc-600 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 ${
                            pickerOpen ? 'bg-zinc-100 text-zinc-600 opacity-100 dark:bg-zinc-800 dark:text-zinc-300' : 'text-zinc-300 opacity-0 dark:text-zinc-600'
                          }`}
                        >
                          {/* Heroicons "arrows-right-left" */}
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                          </svg>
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
                    </div>
                    {pickerOpen && (
                      <div
                        role="group"
                        aria-label={`Move “${title}” to`}
                        className="mb-1 ml-5 mt-1 flex flex-wrap gap-1"
                        onKeyDown={e => { if (e.key === 'Escape') setMovingId(null) }}
                      >
                        {days.map(d => {
                          const h = dayHeading(d.date, d.offset)
                          const here = d.date === date
                          return (
                            <button
                              key={d.date}
                              type="button"
                              disabled={here}
                              onClick={() => moveTask(task.id, d.date)}
                              title={`${h.label}, ${h.date}`}
                              className="rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-zinc-100 disabled:cursor-default disabled:border-transparent disabled:bg-zinc-100 disabled:text-zinc-400 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:disabled:border-transparent dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
                            >
                              {d.offset < 2 ? h.label : h.label.slice(0, 3)}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    </li>
                  )
                })}
              </ul>
            )}

            {items.length === 0 && dueHere.length === 0 && (
              <p className="mt-2.5 text-xs text-zinc-400 dark:text-zinc-500">Nothing planned yet.</p>
            )}

            {/* Deadlines landing on this day for tasks planned on another day,
                so the day they're due doesn't read as empty. Read-only: each
                is managed from where it's planned. */}
            {dueHere.length > 0 && (
              <div className={listed.length > 0 ? 'mt-2 border-t border-zinc-100 pt-2 dark:border-zinc-800' : 'mt-2.5'}>
                <p className="text-[11px] font-medium uppercase tracking-wide text-rose-500/80">Due this day</p>
                <ul className="mt-1 space-y-1">
                  {dueHere.map(t => (
                    <li key={t.id} className="flex items-start gap-2 py-0.5">
                      <span className="mt-1 flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center">
                        <span className="h-1.5 w-1.5 rounded-full ring-1 ring-rose-400 dark:ring-rose-500" />
                      </span>
                      <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span className="text-sm break-words text-zinc-700 dark:text-zinc-200">{stripTags(t.text)}</span>
                        <span className="text-[11px] text-zinc-400">{sitsOn(t)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {folded.length > 0 && (
              <div
                className={`flex items-start gap-2 ${listed.length > 0 || dueHere.length > 0 ? 'mt-2 border-t border-zinc-100 pt-2 dark:border-zinc-800' : 'mt-2.5'}`}
              >
                <span className="mt-[3px] flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center">
                  <RepeatMark className="h-3 w-3 text-zinc-300 dark:text-zinc-600" />
                </span>
                <p className="sr-only">
                  {folded.length === 1 ? '1 routine' : `${folded.length} routines`}:
                </p>
                <ul className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {folded.map(({ task, done }, i) => (
                    <li
                      key={task.id}
                      title={`${stripTags(task.text)} · ${repeatLabel(task)}`}
                      className="inline-flex min-w-0 items-baseline gap-1"
                    >
                      <span className={`break-words ${done ? 'line-through text-zinc-400 dark:text-zinc-600' : ''}`}>
                        {stripTags(task.text)}
                      </span>
                      {task.timeMin != null && (
                        <span className="tabular-nums text-zinc-400 dark:text-zinc-500">{formatTime(task.timeMin, hour12)}</span>
                      )}
                      {i < folded.length - 1 && <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">·</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Per-day quick-add — drop a task straight onto this day. Pinned to
                the card's foot, so paired cards keep their add boxes level. */}
            <div className="mt-auto pt-2.5">
            <input
              type="text"
              value={drafts[date] ?? ''}
              onChange={e => setDrafts(prev => ({ ...prev, [date]: e.target.value }))}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); addForDay(date) }
                if (e.key === 'Escape') setDrafts(prev => ({ ...prev, [date]: '' }))
              }}
              placeholder={`Add to ${heading.label}…`}
              aria-label={`Add a task to ${heading.label}, ${heading.date}`}
              className="w-full rounded-lg border border-transparent bg-zinc-50 dark:bg-zinc-800/50 px-2.5 py-1.5 text-sm text-zinc-800 placeholder-zinc-400 transition-colors hover:border-zinc-200 focus:border-zinc-300 focus:bg-white focus:outline-none dark:text-zinc-100 dark:hover:border-zinc-700 dark:focus:border-zinc-600 dark:focus:bg-zinc-900"
            />
            </div>
          </section>
        )
      })}
      </div>

      <div className="pt-1 text-center">
        <Link
          href="/"
          className="text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
        >
          Back to today
        </Link>
      </div>
    </div>
  )
}

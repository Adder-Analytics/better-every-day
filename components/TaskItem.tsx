'use client'

import { Fragment, useState, useRef, useEffect } from 'react'
import type { Task, RepeatRule, Subtask } from '@/lib/planner'
import { addDaysStr, currentMin, readTitleEdit, describeTitleEdit, formatDayLabel, formatDue, formatDueFull, formatDuration, formatRepeatDays, formatRepeatUntil, formatRepeatUntilFull, formatInterval, formatTimesPerWeek, formatAfterDone, afterDoneGap, afterDoneStatus, perWeekTarget, weekCompletions, streakUnitOf, formatTime, formatTimeRange, monthlyDayLabel, monthlyLabel, formatMonthlyNth, nthOfMonth, weekdayOf, snoozeOptions, yearlyDateLabel, routineStreak, subtaskProgress, stepsOn, countProgress, todayStr, isWaiting, formatWaiting, WEEKDAY_ABBR } from '@/lib/planner'
import { useHour12 } from '@/lib/timeformat'
import { useWeekStart, weekdayOrder } from '@/lib/weekstart'
import { formatFocus } from '@/lib/focuslog'
import { extractTags, stripTags } from '@/lib/tags'
import { hasLink, splitLinks, linkHostname } from '@/lib/links'
import { taskToICS, taskIcsFilename, downloadICS } from '@/lib/calendar'
import NoteText from '@/components/NoteText'
import SubtaskList from '@/components/SubtaskList'

// The gaps the after-done stepper walks through, in days.
const AFTER_STEPS = [1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 28, 30, 42, 60, 90, 180, 365]
import TagChip from '@/components/TagChip'

const REPEAT_OPTIONS: { value: RepeatRule; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]

// The one-tap estimates the menu offers, in minutes. Anything in between is
// quick-add territory ("Stand-up 20m").
const ESTIMATE_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240]

// minutes-since-midnight ↔ the "HH:MM" a native <input type="time"> uses.
const toTimeInput = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const fromTimeInput = (value: string): number | null => {
  const [h, m] = value.split(':').map(Number)
  return Number.isInteger(h) && Number.isInteger(m) ? h * 60 + m : null
}

// The fixed cadences carry a static label; the 'days' rule is labelled from its
// weekday set (see formatRepeatDays), so it's kept out of this record.
const REPEAT_LABEL: Record<'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly', string> = {
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
}

// Full weekday names for the day-picker's accessible labels.
const WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Circular-arrows glyph shared by the repeat action and the recurs indicator.
function RepeatIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992V4.356M2.985 19.644v-4.992h4.992m-4.681-2.72a7.5 7.5 0 0112.548-3.364l3.18 3.182m0 0V9.349m0 2.401a7.5 7.5 0 01-12.548 3.364l-3.18-3.182" />
    </svg>
  )
}

// Heroicons "fire" — a routine's streak.
function FlameIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.601a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18a3.75 3.75 0 00.495-7.468 5.99 5.99 0 00-1.925 3.547 5.975 5.975 0 01-2.133-1.001A3.75 3.75 0 0012 18z" />
    </svg>
  )
}

// Heroicons "exclamation-triangle" — a timed task that overlaps another today.
function ConflictIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  )
}

// Heroicons "flag" — a task's deadline, on its "due" chip.
function FlagIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v1.5M3 21v-6m0 0 2.77-.693a9 9 0 0 1 6.208.682l.108.054a9 9 0 0 0 6.086.71l3.114-.732a48.524 48.524 0 0 1-.005-10.499l-3.11.732a9 9 0 0 1-6.085-.711l-.108-.054a9 9 0 0 0-6.208-.682L3 4.5M3 15V4.5" />
    </svg>
  )
}

// Heroicons "calendar" — the schedule action.
function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    </svg>
  )
}

// A clock whose ring opens to a forward arrow — "advance to later". Distinct
// from the plain estimate clock: this is the Snooze action ("push it to later").
function CalendarPlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v4.5M3 18.75A2.25 2.25 0 0 0 5.25 21H12M3 18.75v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25M18 15v6m3-3h-6" />
    </svg>
  )
}

function SnoozeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 4.5V9h-4.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.75V12l3 1.75" />
    </svg>
  )
}

// Heroicons "clock" — the estimate action and indicator.
function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}

// A target dot — time focused on the task, echoing the Focus feature's aim.
function FocusDotIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
    </svg>
  )
}

// A small checkmark, reused by the open menus to flag the active choice.
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  )
}

// Heroicons "arrow-uturn-right" — the swipe-left backdrop's "to tomorrow" mark.
function LaterIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 15l6-6m0 0l-6-6m6 6H9a6 6 0 000 12h3" />
    </svg>
  )
}

// Heroicons "star" — solid marks an important (starred) task, outline is the
// action to star one.
function StarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.562.562 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
    </svg>
  )
}
function StarOutlineIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.562.562 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
    </svg>
  )
}

// Heroicons "ellipsis-horizontal" — opens the task actions menu on touch
// screens, where the hover-revealed icons can't appear.
function EllipsisIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  )
}

// Heroicons "pencil" — the edit action, shared by the hover icon and the
// touch actions menu.
function PencilIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  )
}

// Note lines glyph — the note action, shared by the hover icon and the touch
// actions menu.
function NoteIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h10M4 18h7" />
    </svg>
  )
}

// An arrow leaving a box — a link in a task's title, opening in a new tab.
function ExternalLinkIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
    </svg>
  )
}

// Two stacked sheets — the duplicate action: copy this task, with its details,
// into a fresh one just below.
function DuplicateIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1" />
    </svg>
  )
}

// Plain up/down arrows — the "move task" actions in the touch menu, giving a
// keyboard-free, hover-free way to reorder (what drag and Shift+J/K do for a
// mouse and keyboard).
// Tally marks, for a counted task's progress ("3/8").
function TallyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 5.5v13M12 5.5v13M16.5 5.5v13M4.5 15.5l15-7" />
    </svg>
  )
}

function ArrowUpIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 19.5V4.5m0 0L6 10.5m6-6l6 6" />
    </svg>
  )
}
function ArrowDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m0 0l6-6m-6 6l-6-6" />
    </svg>
  )
}

// Heroicons "moon" — take a rest day (skip today) on a routine. A crescent
// reads as a night off; the routine returns on its next due day, streak intact.
function MoonIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  )
}

// Heroicons "list-bullet" — the steps (subtask checklist) action and the
// progress pill.
function StepsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.008v.008H3.75V6.75zm0 5.25h.008v.008H3.75V12zm0 5.25h.008v.008H3.75v-.008z" />
    </svg>
  )
}

// Concentric circles — the same target the header "Focus" button and the
// command menu use, so "Focus on this" reads as the same feature.
function FocusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

// Hover-revealed action icons: hidden until the row is hovered or focused
// with the keyboard. On touch screens (no hover) they're removed entirely —
// the ellipsis menu carries those actions instead.
// The quick-action buttons share one look inside the reveal cluster (below).
// `clusterAction` is the quiet default; `clusterActionOn` is a touch stronger
// for an action whose state is set (a task that repeats, carries a note, or
// has its menu open), so once revealed it still reads as active.
const clusterAction =
  'flex-shrink-0 p-1 rounded text-zinc-300 dark:text-zinc-600 hover:text-zinc-500 dark:hover:text-zinc-400 transition-colors'
const clusterActionOn =
  'flex-shrink-0 p-1 rounded text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors'

type Props = {
  task: Task
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onEdit?: (id: string, text: string) => void
  onEditNote?: (id: string, note: string) => void
  onSchedule?: (id: string, date: string) => void
  // Moves a one-off task to tomorrow — what a leftward swipe does on a touch
  // screen. Kept separate from onSchedule so the parent can offer an undo.
  onTomorrow?: (id: string) => void
  // Push this task to a later slot today (or tomorrow morning) in one tap — for
  // when you can't get to it now but don't want to lose it. `day` is 'today' or
  // 'tomorrow' and `timeMin` the time of day it lands on; the parent resolves the
  // day to a date. Given only for today's and carried-over unfinished tasks,
  // where a same-day defer makes sense.
  onSnooze?: (id: string, day: 'today' | 'tomorrow', timeMin: number) => void
  // Set or clear this task's deadline (YYYY-MM-DD, or undefined to remove it).
  // Offered in the schedule menu, alongside the day the task sits on.
  onSetDue?: (id: string, dueDate: string | undefined) => void
  onSetRepeat?: (id: string, repeat: RepeatRule | undefined, repeatDays?: number[], repeatEvery?: number, repeatNth?: number) => void
  // Set or clear a routine's planned end date (the last day it's due). Offered
  // in the repeat menu, alongside the cadence, once the task repeats.
  onSetRepeatUntil?: (id: string, repeatUntil: string | undefined) => void
  onSetEstimate?: (id: string, estimateMin: number | undefined) => void
  onSetTime?: (id: string, timeMin: number | undefined) => void
  onSetPriority?: (id: string, priority: boolean) => void
  onSetSubtasks?: (id: string, subtasks: Subtask[]) => void
  // Park this task in the Someday list (given, a dated task can be moved there
  // from its schedule menu). Someday tasks themselves don't receive this.
  onSetSomeday?: (id: string, someday: boolean) => void
  // Hand this task off: move it to the Waiting section until someone else's
  // part is done. Offered in the schedule menu, beside Someday.
  onSetWaiting?: (id: string) => void
  // Copy this task into a fresh one placed right below it, carrying its details.
  onDuplicate?: (id: string) => void
  // A counted task: take back one count (a stray tap), or stop counting.
  onCount?: (id: string, action: 'back' | 'clear') => void
  // Enter focus mode with this task leading, instead of the queue's top — so you
  // can concentrate on the one you choose. Given only for tasks in the focus
  // queue (today's still-to-do and carryovers); absent means no focus action.
  onFocus?: (id: string) => void
  // Take a rest day: skip this routine for today. Given only for a routine's
  // today instance; it steps out of today's list without breaking its streak.
  onSkip?: (id: string) => void
  // Move this task one place up (-1) or down (1) within its manual group — the
  // touch-and-keyboard-free counterpart to drag, surfaced in the actions menu.
  // `canMoveUp`/`canMoveDown` gate the two directions so an edge task never
  // offers a move that would do nothing.
  onMove?: (id: string, dir: 1 | -1) => void
  canMoveUp?: boolean
  canMoveDown?: boolean
  // A live "in 25m" hint shown on the next timed task that's still ahead today.
  upNextLabel?: string
  // A live "40m left" hint shown on the timed block you're currently inside — a
  // task whose start has passed but whose estimated end hasn't, so it reads as
  // happening now rather than late.
  nowLabel?: string
  // A live "25m late" hint shown on a timed task whose moment has passed unfinished.
  overdueLabel?: string
  // Seconds of focused time logged on this task today (from the Focus timer). A
  // quiet "focused 25m" chip when it's a minute or more — the time actually spent,
  // beside the estimate it was planned with. 0 or absent shows nothing.
  focusedSec?: number
  // A heads-up that this task's time or block overlaps another today; the string
  // is the tooltip naming the clash, the pill itself just reads "overlaps".
  conflictLabel?: string
  // Tap a tag chip to filter the list to that tag; `activeTag` marks the one
  // currently in effect so its chip reads as pressed.
  onFilterTag?: (tag: string) => void
  activeTag?: string | null
  carryover?: boolean
  // A carried-over row that can be checked off where it sits: it gets the
  // usual checkbox, and "Do today" moves to a small button on the right. Set
  // for tasks carried over from a past day (not Someday ones, which have no day).
  checkable?: boolean
  // Marks this row as the keyboard selection — draws a focus ring and scrolls
  // the row into view. Driven from the parent's list navigation.
  selected?: boolean
  // Briefly flashes the row after it's been jumped to from search, then lifts.
  // Independent of `selected` — it's a box-shadow pulse, not a ring.
  highlight?: boolean
  onDoToday?: (id: string) => void
  onDragStart?: (id: string) => void
  onDragOver?: (id: string) => void
  onDrop?: (id: string) => void
  onDragEnd?: () => void
  isDragOver?: boolean
  isDragging?: boolean
}

export default function TaskItem({
  task,
  onToggle,
  onDelete,
  onEdit,
  onEditNote,
  onSchedule,
  onTomorrow,
  onSnooze,
  onSetDue,
  onSetRepeat,
  onSetRepeatUntil,
  onSetEstimate,
  onSetTime,
  onSetPriority,
  onSetSubtasks,
  onSetSomeday,
  onSetWaiting,
  onDuplicate,
  onCount,
  onFocus,
  onSkip,
  onMove,
  canMoveUp = false,
  canMoveDown = false,
  upNextLabel,
  nowLabel,
  overdueLabel,
  focusedSec = 0,
  conflictLabel,
  onFilterTag,
  activeTag,
  carryover = false,
  checkable = false,
  selected = false,
  highlight = false,
  onDoToday,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDragOver = false,
  isDragging = false,
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(task.text)
  const [editingNote, setEditingNote] = useState(false)
  const [noteText, setNoteText] = useState(task.note ?? '')
  // Reveals the steps checklist on a task that has none yet, so "Add step" opens
  // an empty list ready to type into; it collapses again if left empty.
  const [addingStep, setAddingStep] = useState(false)
  // Only one popover per task is open at a time, so a single value tracks them.
  const [menu, setMenu] = useState<null | 'repeat' | 'schedule' | 'snooze' | 'estimate' | 'actions' | 'count'>(null)
  // A brief, satisfying acknowledgment the moment a task is checked off: the
  // tick strokes in and the circle pops. Played only on the false→true toggle
  // the user just made — not on every render, and not when an already-finished
  // task first mounts — so a page of done tasks doesn't all pop on load.
  const [justCompleted, setJustCompleted] = useState(false)
  const wasDone = useRef(task.done)
  useEffect(() => {
    if (task.done && !wasDone.current) {
      setJustCompleted(true)
      const id = setTimeout(() => setJustCompleted(false), 500)
      wasDone.current = task.done
      return () => clearTimeout(id)
    }
    wasDone.current = task.done
  }, [task.done])
  const editInputRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  // Touch swipes: right does the row's main action (check off, or "Do today"
  // on a carried-over or Someday task), left moves a one-off to tomorrow. Only
  // touch pointers swipe — a mouse keeps drag-to-reorder and text selection —
  // and every swipe has a tap equivalent, so nothing depends on the gesture.
  const [swipeDx, setSwipeDx] = useState(0)
  const [swiping, setSwiping] = useState(false)
  const [swipeArmed, setSwipeArmed] = useState(false)
  const swipeRef = useRef<{ id: number; x: number; y: number; axis: 'x' | null; width: number; armed: boolean; dx: number } | null>(null)
  const swallowClick = useRef(false)
  const draggable = !!onDragStart
  const canNote = !!onEditNote
  const canRepeat = !!onSetRepeat
  const canSchedule = !!onSchedule
  // Snoozing to "later today" only makes sense for an unfinished, one-off task
  // that sits on today or earlier (a carryover) — not a routine (it repeats), a
  // Someday task (it has no day), or one already scheduled for a future day.
  const canSnooze = !!onSnooze && !task.done && !task.repeat && !task.someday && task.createdDate <= todayStr()
  const canSetDue = !!onSetDue
  const canEstimate = !!onSetEstimate
  const canSetTime = !!onSetTime
  const canPrioritize = !!onSetPriority
  const canSubtask = !!onSetSubtasks
  const canSomeday = !!onSetSomeday
  const canWait = !!onSetWaiting && !task.repeat && !task.done && !isWaiting(task)
  const canDuplicate = !!onDuplicate
  // A counted task's progress today; the circle fills as a ring tap by tap.
  const countTarget = task.countTarget ?? 0
  const counted = countTarget > 0 ? (task.done ? countTarget : countProgress(task, todayStr())) : 0
  const canCountBack = !!onCount && countTarget > 0 && !task.done && counted > 0
  const canCountClear = !!onCount && countTarget > 0 && !task.done
  // Focusing a specific task only makes sense while it's still open.
  const canFocus = !!onFocus && !task.done
  // A rest day only makes sense on a routine that's still open today.
  const canSkip = !!onSkip && !!task.repeat && !task.done
  const { done: subDone, total: subTotal } = subtaskProgress(task)
  const hasSubtasks = subTotal > 0
  const tomorrow = addDaysStr(1)
  const canSwipeRight = carryover ? !!onDoToday : true
  // Only toward tomorrow: a task already set for a later day isn't pulled earlier.
  const canSwipeLeft = !!onTomorrow && !task.done && !task.repeat && (!!task.someday || task.createdDate < tomorrow)
  const swipeRightLabel = carryover ? 'Today' : task.done ? 'Undo' : 'Done'
  // Tags are read from the task's own text: chips to show, and a clean title
  // (hashtags stripped) to display. Editing still works on the raw text, so a
  // "#tag" is added or removed just by editing the task.
  const tags = extractTags(task.text)
  const displayText = stripTags(task.text)
  const hour12 = useHour12()
  // What saving the title being edited would set beyond its words, if anything.
  const editApplied = editing ? readTitleEdit(task, editText).applied : null
  const editPreview = editApplied ? describeTitleEdit(editApplied, hour12) : ''
  const weekStart = useWeekStart()
  // A timed task that also carries an estimate reads as a window ("9 – 11 AM")
  // rather than just its start; without one, it's simply the start time.
  const timeLabel =
    task.timeMin == null ? '' : task.estimateMin ? formatTimeRange(task.timeMin, task.estimateMin, hour12) : formatTime(task.timeMin, hour12)
  // The checklist shows whenever there are steps, or when one is being added.
  const showSubtasks = hasSubtasks || addingStep
  // Steps are editable in the same places a task is (not once it's finished).
  const subtasksEditable = canSubtask && !task.done
  // The deadline chip — shown while the task is open (a finished task's due date
  // is moot). Its urgency picks the tone: overdue in rose, due today or tomorrow
  // in amber, anything further out stays quiet in zinc.
  const due = task.dueDate && !task.done ? formatDue(task.dueDate) : null
  // How long a waiting task has waited — amber from a week on, when a nudge is
  // usually due.
  const waiting = isWaiting(task) && !task.done ? formatWaiting(task.waitingSince!, todayStr()) : null
  const dueTitle = task.dueDate ? formatDueFull(task.dueDate) : ''
  const dueTone =
    due?.tone === 'overdue'
      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
      : due?.tone === 'soon'
        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'

  const chooseRepeat = (repeat: RepeatRule | undefined) => {
    setDraftDays(null) // a preset (or "Don't repeat") supersedes any day draft
    onSetRepeat?.(task.id, repeat)
    setMenu(null)
  }

  // Editing a routine's weekday set is deferred until the repeat menu closes:
  // toggling a chip updates a local draft, and the whole set commits once, on
  // close. That keeps a task from leaving today's list mid-edit (a Mon/Wed/Fri
  // routine isn't due on a Thursday) and makes picking several days feel like
  // one deliberate choice. Null means no draft in progress.
  const [draftDays, setDraftDays] = useState<number[] | null>(null)
  const repeatDays = draftDays ?? (task.repeat === 'days' ? (task.repeatDays ?? []) : [])
  const toggleRepeatDay = (day: number) => {
    setDraftDays(
      repeatDays.includes(day)
        ? repeatDays.filter(d => d !== day)
        : [...repeatDays, day].sort((a, b) => a - b)
    )
  }
  // Commit a pending weekday draft when the repeat menu closes. An empty set
  // means "no days left" — that turns repeating off entirely.
  useEffect(() => {
    if (menu !== 'repeat' && draftDays !== null) {
      onSetRepeat?.(task.id, draftDays.length ? 'days' : undefined, draftDays)
      setDraftDays(null)
    }
  }, [menu, draftDays, onSetRepeat, task.id])

  // The every-N-days interval, for the stepper in the repeat menu — the count
  // shown before it's applied. Seeded from the task when it already recurs on an
  // interval, otherwise "every other day" (2), the smallest interval that isn't
  // just daily. Stays in range 2–30 (a sensible menu span; typing "every 60
  // days" in the add box still reaches further).
  const isInterval = task.repeat === 'interval'
  const [draftEvery, setDraftEvery] = useState(isInterval ? (task.repeatEvery ?? 2) : 2)
  const chooseInterval = (every: number) => {
    const n = Math.min(30, Math.max(2, every))
    setDraftDays(null) // an interval supersedes any pending weekday draft
    setDraftEvery(n)
    onSetRepeat?.(task.id, 'interval', undefined, n)
  }
  // Nudge the count. While the interval is already the active cadence, apply it
  // live so the change is immediate; otherwise just move the draft, ready for
  // the row itself to switch the task on.
  const bumpEvery = (delta: number) => {
    const n = Math.min(30, Math.max(2, draftEvery + delta))
    if (isInterval) chooseInterval(n)
    else setDraftEvery(n)
  }

  // The times-a-week count, for its stepper in the repeat menu — the same
  // draft-then-apply shape as the interval above. Seeded from the task when it
  // already recurs this way, otherwise 3; stays in range 1–6 (7 is daily).
  const isPerWeek = task.repeat === 'perWeek'
  const [draftTimes, setDraftTimes] = useState(isPerWeek ? perWeekTarget(task) : 3)
  const choosePerWeek = (times: number) => {
    const n = Math.min(6, Math.max(1, times))
    setDraftDays(null)
    setDraftTimes(n)
    onSetRepeat?.(task.id, 'perWeek', undefined, n)
  }
  const bumpTimes = (delta: number) => {
    const n = Math.min(6, Math.max(1, draftTimes + delta))
    if (isPerWeek) choosePerWeek(n)
    else setDraftTimes(n)
  }

  // The after-done gap, for its stepper in the repeat menu — the same
  // draft-then-apply shape again. Steps through a short ladder of useful gaps
  // (typing "45 days after done" still reaches any count up to a year).
  const isAfter = task.repeat === 'after'
  const [draftAfter, setDraftAfter] = useState(isAfter ? afterDoneGap(task) : 7)
  const chooseAfter = (days: number) => {
    const n = Math.min(365, Math.max(1, days))
    setDraftDays(null)
    setDraftAfter(n)
    onSetRepeat?.(task.id, 'after', undefined, n)
  }
  const bumpAfter = (delta: number) => {
    const i = delta > 0 ? AFTER_STEPS.findIndex(d => d > draftAfter) : AFTER_STEPS.findLastIndex(d => d < draftAfter)
    if (i < 0) return
    const n = AFTER_STEPS[i]
    if (isAfter) chooseAfter(n)
    else setDraftAfter(n)
  }

  // Monthly on a weekday of the month, read from the task's day: a task on the
  // 3rd Monday of its month offers "Monthly on 3rd Mon"; one in the month's
  // last days past the fourth week offers the last one.
  const monthNth = nthOfMonth(task.createdDate)
  const isMonthlyNth = task.repeat === 'monthly' && task.repeatNth != null
  const chooseMonthlyNth = () => {
    setDraftDays(null)
    onSetRepeat?.(task.id, 'monthly', undefined, undefined, monthNth)
    setMenu(null)
  }

  const chooseDate = (date: string) => {
    onSchedule?.(task.id, date)
    setMenu(null)
  }

  const chooseEstimate = (estimateMin: number | undefined) => {
    onSetEstimate?.(task.id, estimateMin)
    setMenu(null)
  }

  const chooseTime = (timeMin: number | undefined) => {
    onSetTime?.(task.id, timeMin)
    setMenu(null)
  }

  // A routine's current streak. Only a real run (2+) earns the flame — a
  // single completion is just a task done, not yet a streak.
  const streak = task.repeat ? routineStreak(task) : 0
  const streakUnit = streakUnitOf(task)

  // How this task's recurrence reads on its row and in tooltips: the fixed
  // cadences have a static word; a 'days' routine names its weekdays and an
  // 'interval' one its every-N-days count.
  const repeatLabel = task.repeat === 'days'
    ? formatRepeatDays(task.repeatDays ?? [])
    : task.repeat === 'interval'
      ? formatInterval(task.repeatEvery ?? 2, task.createdDate)
      : task.repeat === 'perWeek'
        ? formatTimesPerWeek(perWeekTarget(task))
        : task.repeat === 'after'
          ? formatAfterDone(afterDoneGap(task))
          : task.repeat === 'monthly'
          ? monthlyLabel(task)
          : task.repeat
            ? REPEAT_LABEL[task.repeat]
            : ''
  // The recurrence tooltip: a 'days' routine reads its weekday set as-is; a
  // monthly one names the day it lands on ("Repeats monthly on the 15th"); the
  // rest lower-case their word ("Repeats weekly", "Repeats every other day").
  const repeatTitle = task.repeat === 'days'
    ? `Repeats ${repeatLabel}`
    : task.repeat === 'monthly'
      ? `Repeats monthly on ${monthlyDayLabel(task)}`
      : task.repeat === 'yearly'
        ? `Repeats yearly on ${yearlyDateLabel(task)}`
        : task.repeat === 'perWeek'
          ? `Repeats ${repeatLabel.toLowerCase()}, on any days`
          : task.repeat === 'after'
            ? `Comes back ${repeatLabel.replace(/ after done$/, '')} after each time it's done`
            : `Repeats ${repeatLabel.toLowerCase()}`
  // A routine's planned end, if one is set: "until Sep 30" on the row, spelled
  // out in the tooltip. Empty for a one-off or an open-ended routine.
  const repeatUntilLabel = formatRepeatUntil(task)
  const repeatUntilFull = formatRepeatUntilFull(task)
  // A times-a-week routine's progress through the current week: "1 of 3".
  // An after-done routine's place in its cycle: "again Friday", "last done 9 days ago".
  const weekProgress = isPerWeek
    ? `${Math.min(weekCompletions(task, todayStr()), perWeekTarget(task))} of ${perWeekTarget(task)} this week`
    : isAfter
      ? afterDoneStatus(task)
      : ''

  // The handful of days the schedule menu offers as one tap — today through a
  // week out — with the current day flagged. Anything further is the date field.
  const today = todayStr()
  // The task as a calendar file, built only while the schedule menu is open.
  // Null when it can't go on a calendar (no time, or a repeat with no fixed days).
  const calendarFile = menu === 'schedule' ? taskToICS(task, today) : null
  const dayOptions = Array.from({ length: 7 }, (_, i) => addDaysStr(i))

  useEffect(() => {
    if (editing) editInputRef.current?.focus()
  }, [editing])

  // Keep the keyboard-selected row in view as the selection moves through the
  // list. `block: 'nearest'` scrolls the minimum needed, so it never jumps.
  useEffect(() => {
    if (selected) rowRef.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  useEffect(() => {
    if (editingNote) {
      const el = noteRef.current
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    }
  }, [editingNote])

  const startEdit = () => {
    if (task.done) return
    setEditText(task.text)
    setEditing(true)
  }

  const saveEdit = () => {
    const trimmed = editText.trim()
    if (trimmed) onEdit?.(task.id, trimmed)
    setEditing(false)
  }

  const cancelEdit = () => {
    setEditText(task.text)
    setEditing(false)
  }

  const startNote = () => {
    setNoteText(task.note ?? '')
    setEditingNote(true)
  }

  const saveNote = () => {
    onEditNote?.(task.id, noteText.trim())
    setEditingNote(false)
  }

  const cancelNote = () => {
    setNoteText(task.note ?? '')
    setEditingNote(false)
  }

  // How far a swipe must travel to act: a third of the row, within sane bounds.
  const swipeThreshold = (width: number) => Math.min(120, Math.max(72, width * 0.33))

  const onSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || editing || editingNote || menu || confirmDelete) return
    if ((e.target as HTMLElement).closest('input, textarea, select, [data-no-swipe]')) return
    swipeRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, width: e.currentTarget.offsetWidth, armed: false, dx: 0 }
  }

  const onSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (!s.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      // Mostly vertical: it's a scroll, so let the page have it.
      if (Math.abs(dy) >= Math.abs(dx)) { swipeRef.current = null; return }
      s.axis = 'x'
      e.currentTarget.setPointerCapture(e.pointerId)
      setSwiping(true)
    }
    const allowed = dx > 0 ? canSwipeRight : canSwipeLeft
    // A direction with no action gives a little, then stops, so it reads as
    // "nothing here" rather than broken.
    const next = allowed ? Math.max(-s.width, Math.min(s.width, dx)) : Math.max(-16, Math.min(16, dx / 4))
    const armed = allowed && Math.abs(next) >= swipeThreshold(s.width)
    if (armed !== s.armed) {
      s.armed = armed
      setSwipeArmed(armed)
      if (armed) navigator.vibrate?.(8)
    }
    s.dx = next
    setSwipeDx(next)
  }

  const onSwipeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current
    if (!s || s.id !== e.pointerId) return
    swipeRef.current = null
    if (s.axis !== 'x') return
    swallowClick.current = true
    setTimeout(() => { swallowClick.current = false }, 60)
    setSwiping(false)
    setSwipeArmed(false)
    setSwipeDx(0)
    if (!s.armed || e.type === 'pointercancel') return
    if (s.dx > 0) {
      if (carryover) onDoToday?.(task.id)
      else onToggle(task.id)
    } else {
      onTomorrow?.(task.id)
    }
  }

  // A timed task's chip already reads as a block ("10 – 11 AM"), so its length
  // isn't repeated as a separate estimate pill; the block's end is set from the
  // time chip's menu instead (and "Change estimate" stays in the task menu).
  const showEstimate = !!task.estimateMin && task.timeMin == null
  const hasDetails = !!(waiting || upNextLabel || nowLabel || overdueLabel || conflictLabel || due || streak >= 2 || task.repeat || showEstimate || focusedSec >= 60 || hasSubtasks || countTarget > 0 || tags.length > 0 || task.calendarUid !== undefined)
  // Opens the schedule menu (where the time lives) when editable.
  const timeChip = (where: string) =>
    task.timeMin != null && !editing && (
              canSetTime && !task.done ? (
                <button
                  onClick={() => setMenu(m => (m === 'schedule' ? null : 'schedule'))}
                  aria-haspopup="menu"
                  aria-expanded={menu === 'schedule'}
                  title={task.estimateMin ? 'Change time block' : 'Change time'}
                  className={`${where} mt-px flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors`}
                >
                  {timeLabel}
                </button>
              ) : (
                <span
                  title={task.estimateMin ? 'Scheduled block' : 'Scheduled time'}
                  className={`${where} mt-px flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:text-zinc-400 ${task.done ? 'opacity-60' : ''}`}
                >
                  {timeLabel}
                </span>
              )
            )

  return (
    <div className="relative">
      {/* What a swipe will do, revealed under the row as it slides aside. */}
      {swipeDx !== 0 && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 flex items-center rounded-2xl px-5 text-xs font-semibold ${
            swipeDx > 0
              ? `justify-start ${task.done && !carryover ? 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300' : 'bg-emerald-500 text-white dark:bg-emerald-600'}`
              : 'justify-end bg-sky-500 text-white dark:bg-sky-600'
          }`}
        >
          {(swipeDx > 0 ? canSwipeRight : canSwipeLeft) && (
            <span
              className={`flex items-center gap-1.5 transition-[opacity,transform] duration-150 ${
                swipeArmed ? 'scale-100 opacity-100' : 'scale-90 opacity-60'
              }`}
            >
              {swipeDx > 0 ? (
                carryover ? <ArrowDownIcon className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />
              ) : null}
              {swipeDx > 0 ? swipeRightLabel : 'Tomorrow'}
              {swipeDx < 0 && <LaterIcon className="h-4 w-4" />}
            </span>
          )}
        </div>
      )}
    <div
      ref={rowRef}
      id={`task-${task.id}`}
      draggable={draggable}
      onDragStart={draggable ? (e) => { e.dataTransfer.effectAllowed = 'move'; onDragStart!(task.id) } : undefined}
      onDragOver={draggable ? (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; onDragOver!(task.id) } : undefined}
      onDrop={draggable ? (e) => { e.preventDefault(); onDrop!(task.id) } : undefined}
      onDragEnd={draggable ? () => onDragEnd!() : undefined}
      onPointerDown={onSwipeDown}
      onPointerMove={onSwipeMove}
      onPointerUp={onSwipeEnd}
      onPointerCancel={onSwipeEnd}
      // A swipe ends in a click on whatever it started over; swallow that one
      // so letting go never also ticks the box or opens a menu.
      onClickCapture={e => {
        if (swallowClick.current) { swallowClick.current = false; e.preventDefault(); e.stopPropagation() }
      }}
      onPointerDownCapture={() => { swallowClick.current = false }}
      style={{
        touchAction: 'pan-y pinch-zoom',
        ...(swipeDx !== 0 || swiping ? { transform: `translateX(${swipeDx}px)`, transition: swiping ? 'none' : undefined } : {}),
      }}
      className={`@container group relative rounded-2xl bg-white dark:bg-zinc-900 border px-4 py-3 transition-all duration-150 ${
        isDragging
          ? 'opacity-40 scale-[0.98] border-zinc-200 dark:border-zinc-800'
          : isDragOver
          ? 'border-zinc-400 dark:border-zinc-500 shadow-md'
          : 'border-zinc-200 dark:border-zinc-800'
      } ${
        selected
          ? 'ring-2 ring-zinc-400 dark:ring-zinc-500 ring-offset-2 ring-offset-zinc-50 dark:ring-offset-zinc-950'
          : ''
      } ${highlight ? 'reveal-flash' : ''}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {/* The grip sits in the row's left padding rather than in the flow,
            so a draggable row's checkbox lines up with a timed row's (which
            has no grip) instead of being pushed right by an invisible handle. */}
        {draggable && (
          <div
            aria-hidden="true"
            className="absolute left-0.5 top-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 pointer-coarse:hidden text-zinc-300 dark:text-zinc-600 transition-opacity"
          >
            <svg className="w-3 h-4" fill="currentColor" viewBox="0 0 8 14">
              <circle cx="2" cy="2" r="1.2"/>
              <circle cx="6" cy="2" r="1.2"/>
              <circle cx="2" cy="7" r="1.2"/>
              <circle cx="6" cy="7" r="1.2"/>
              <circle cx="2" cy="12" r="1.2"/>
              <circle cx="6" cy="12" r="1.2"/>
            </svg>
          </div>
        )}

        {carryover && !checkable ? (
          <button
            onClick={() => onDoToday?.(task.id)}
            className="flex-shrink-0 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 px-2 py-1 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors"
          >
            Do today
          </button>
        ) : (
          <button
            onClick={() => onToggle(task.id)}
            aria-label={
              task.done
                ? 'Mark incomplete'
                : countTarget > 0
                  ? `Count one, ${counted} of ${countTarget} done`
                  : 'Mark complete'
            }
            className={`checkbox-btn group/check relative w-8 h-8 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
              justCompleted ? 'just-done' : ''
            } ${
              task.done
                ? 'bg-emerald-500 hover:bg-emerald-600 border-transparent text-white'
                : countTarget > 0
                  ? 'border-transparent bg-transparent'
                  : 'border-zinc-300 dark:border-zinc-600 hover:border-zinc-400 dark:hover:border-zinc-500 bg-transparent'
            }`}
          >
            {/* A counted task's circle is a ring that fills one step per tap,
                with the count so far inside it. */}
            {!task.done && countTarget > 0 && (
              <>
                <svg className="pointer-events-none absolute -inset-0.5 h-8 w-8 -rotate-90" viewBox="0 0 32 32" aria-hidden="true">
                  <circle cx="16" cy="16" r="15" fill="none" strokeWidth="2" className="stroke-zinc-300 transition-colors group-hover/check:stroke-zinc-400 dark:stroke-zinc-600 dark:group-hover/check:stroke-zinc-500" />
                  <circle
                    cx="16"
                    cy="16"
                    r="15"
                    fill="none"
                    strokeWidth="2"
                    strokeLinecap="round"
                    pathLength={countTarget}
                    strokeDasharray={`${counted} ${countTarget}`}
                    className="stroke-emerald-500 transition-[stroke-dasharray] duration-300 ease-out"
                  />
                </svg>
                {counted > 0 && (
                  <span className="text-[11px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{counted}</span>
                )}
              </>
            )}
            {task.done && (
              <svg className={`w-4 h-4 ${justCompleted ? 'check-draw' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        )}

        {/* Title and details are the readable heart of the row. The title
            always keeps the full width of this middle column and wraps onto
            more lines rather than cutting a long name short; the quiet
            metadata pills (time excepted) drop to a second line beneath it
            rather than crowding the title off-screen on a narrow phone. */}
        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex items-start gap-2 min-w-0">
            {/* Time of day — a quiet agenda timestamp that leads the task. On a
                wide row it sits before the title; on a narrow one (a phone) it
                moves to the head of the details line, so the title keeps the
                full width instead of wrapping into a thin column. */}
            {timeChip('hidden @sm:inline-block')}

            {editing ? (
              <input
                ref={editInputRef}
                value={editText}
                onChange={e => setEditText(e.target.value)}
                onBlur={saveEdit}
                onKeyDown={e => {
                  if (e.key === 'Enter') { e.preventDefault(); saveEdit() }
                  if (e.key === 'Escape') { e.preventDefault(); cancelEdit() }
                }}
                className="flex-1 min-w-0 bg-transparent text-zinc-800 dark:text-zinc-100 font-medium text-sm focus:outline-none"
              />
            ) : (
              <span
                onDoubleClick={startEdit}
                className={`flex-1 min-w-0 break-words text-sm ${
                  task.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-100'
                } ${carryover ? '' : 'font-medium'} ${!task.done ? 'cursor-text' : ''}`}
              >
                {hasLink(displayText)
                  ? splitLinks(displayText).map((seg, i) =>
                      seg.link ? (
                        // A URL in the title becomes a compact chip showing just
                        // the host, so a long link doesn't crowd out the task and
                        // it stays tappable on touch. Opens in a new tab; its own
                        // click and dblclick are swallowed so following it never
                        // selects or edits the task.
                        <a
                          key={i}
                          href={seg.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={seg.href}
                          onClick={e => e.stopPropagation()}
                          onDoubleClick={e => e.stopPropagation()}
                          className={`mx-0.5 inline-flex max-w-full items-center gap-0.5 rounded-full bg-zinc-100 px-1.5 py-px align-middle text-[11px] font-medium text-zinc-500 no-underline transition-colors hover:text-emerald-600 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-emerald-400 ${task.done ? 'opacity-60' : ''}`}
                        >
                          <ExternalLinkIcon className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{linkHostname(seg.href)}</span>
                        </a>
                      ) : (
                        <Fragment key={i}>{seg.text}</Fragment>
                      )
                    )
                  : displayText}
              </span>
            )}

            {/* The star — an important task, floated to the top of the day.
                Solid amber when set; clicking clears it when editable. */}
            {task.priority && !editing && (
              canPrioritize && !task.done ? (
                <button
                  onClick={() => onSetPriority!(task.id, false)}
                  aria-label="Remove star"
                  title="Starred as important — click to unstar"
                  className="mt-0.5 flex-shrink-0 text-amber-400 hover:text-amber-500 transition-colors"
                >
                  <StarIcon className="w-4 h-4" />
                </button>
              ) : (
                <span title="Important" className={`mt-0.5 flex-shrink-0 text-amber-400 ${task.done ? 'opacity-60' : ''}`}>
                  <StarIcon className="w-4 h-4" />
                </span>
              )
            )}
          </div>

          {/* While editing, what the new title will also set — the same phrases
              the add box reads ("3pm", "tomorrow", "for 1h", "by Fri", "!") —
              so it's clear before saving that they won't stay in the title. */}
          {editing && editPreview && (
            <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <CalendarIcon className="h-3 w-3 flex-shrink-0" />
              <span className="min-w-0 truncate">Sets {editPreview}</span>
            </div>
          )}

          {/* The details line: what's coming, what's late, a streak, a repeat
              cadence, an estimate, step progress. Wraps instead of pushing on
              the title, and is absent when a task carries none of them. */}
          {!editing && (hasDetails || task.timeMin != null) && (
            <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 ${hasDetails ? '' : '@sm:hidden'}`}>
              {/* On a narrow row, the time of day leads the details. */}
              {timeChip('@sm:hidden')}

              {/* The live "starts in" hint on today's next timed task. */}
              {upNextLabel && (
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {upNextLabel}
                </span>
              )}

              {/* The block you're inside right now — a live "40m left" with a
                  quiet pulsing dot, so what you should be doing this moment reads
                  at a glance. Sits between "in 25m" (not started) and "25m late"
                  (its end has passed). */}
              {nowLabel && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 dark:bg-sky-950/40 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-500 opacity-75 motion-reduce:animate-none" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-sky-500" />
                  </span>
                  {nowLabel}
                </span>
              )}

              {/* On a waiting task, how long it has waited. */}
              {waiting && (
                <span
                  title={waiting.stale ? 'Waiting a week or more' : undefined}
                  className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    waiting.stale
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {waiting.label}
                </span>
              )}

              {/* A deadline, separate from the day the task sits on: "due Fri",
                  softening to "due tomorrow" and hardening to "overdue" as it
                  nears and passes, in a tone that tracks the urgency. */}
              {due && (
                <span
                  title={dueTitle}
                  className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${dueTone}`}
                >
                  <FlagIcon className="w-3 h-3" />
                  {due.label}
                </span>
              )}

              {/* Its counterpart: a timed task whose moment has slipped by while
                  still unfinished — a quiet "25m late" in amber. When the task
                  can be snoozed, the pill opens the snooze menu, led by "Now",
                  so a slipped task can be re-timed where the lateness shows. */}
              {overdueLabel && (canSnooze ? (
                <button
                  type="button"
                  onClick={() => setMenu(m => (m === 'snooze' ? null : 'snooze'))}
                  aria-haspopup="menu"
                  aria-expanded={menu === 'snooze'}
                  aria-label={`${overdueLabel}. Move to a new time`}
                  title="Move to a new time"
                  className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 py-0.5 pl-1.5 pr-1 text-[10px] font-semibold tabular-nums text-amber-600 dark:text-amber-400 transition-colors hover:bg-amber-100 dark:hover:bg-amber-900/50 active:scale-[0.97]"
                >
                  {overdueLabel}
                  <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                  </svg>
                </button>
              ) : (
                <span className="rounded-full bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {overdueLabel}
                </span>
              ))}

              {/* A quiet heads-up that this task's time or block runs into
                  another today — the moment of a double-booking, caught before
                  it bites. The tooltip names the clash. */}
              {conflictLabel && (
                <span
                  title={conflictLabel}
                  className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400"
                >
                  <ConflictIcon className="w-3 h-3" />
                  overlaps
                </span>
              )}

              {/* The streak — consecutive due days a routine was completed. */}
              {streak >= 2 && (
                <span
                  title={`${streak}-${streakUnit} streak — completed ${streak} ${streakUnit}s in a row`}
                  className={`inline-flex items-center gap-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-600 dark:text-amber-400 ${task.done ? 'opacity-60' : ''}`}
                >
                  <FlameIcon className="w-3 h-3" />
                  {streak}
                </span>
              )}

              {task.repeat && (
                <span
                  title={repeatUntilFull ? `${repeatTitle} — ${repeatUntilFull.toLowerCase()}` : repeatTitle}
                  className={`inline-flex items-center gap-1 text-[10px] font-medium text-zinc-400 dark:text-zinc-500 ${task.done ? 'opacity-60' : ''}`}
                >
                  <RepeatIcon className="w-3 h-3" />
                  <span>{repeatUntilLabel ? `${repeatLabel} · ${repeatUntilLabel}` : repeatLabel}</span>
                  {weekProgress && (
                    <span className="tabular-nums text-zinc-500 dark:text-zinc-400">· {weekProgress}</span>
                  )}
                </span>
              )}

              {/* Added from a calendar file: an event, which stays on its day
                  rather than carrying over if it's left unchecked. */}
              {task.calendarUid !== undefined && (
                <span
                  title="From a calendar file. If it's left unchecked, it stays on its day instead of carrying over."
                  className={`inline-flex items-center gap-1 text-[10px] font-medium text-zinc-400 dark:text-zinc-500 ${task.done ? 'opacity-60' : ''}`}
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 8.25h18M4.5 5.25h15A1.5 1.5 0 0121 6.75v12A1.5 1.5 0 0119.5 20.25h-15A1.5 1.5 0 013 18.75v-12A1.5 1.5 0 014.5 5.25z" />
                  </svg>
                  <span>Event</span>
                </span>
              )}

              {/* The estimate pill doubles as the opener for the estimate menu. */}
              {showEstimate && task.estimateMin && (
                canEstimate && !task.done ? (
                  <button
                    onClick={() => setMenu(m => (m === 'estimate' ? null : 'estimate'))}
                    aria-haspopup="menu"
                    aria-expanded={menu === 'estimate'}
                    title="Change estimate"
                    className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
                  >
                    <ClockIcon className="w-3 h-3" />
                    {formatDuration(task.estimateMin)}
                  </button>
                ) : (
                  <span
                    title="Estimated time"
                    className={`inline-flex items-center gap-1 text-[10px] font-medium text-zinc-400 dark:text-zinc-500 ${task.done ? 'opacity-60' : ''}`}
                  >
                    <ClockIcon className="w-3 h-3" />
                    {formatDuration(task.estimateMin)}
                  </span>
                )
              )}

              {/* Time actually focused on this task today, from the Focus timer —
                  a quiet counterpart to the estimate. Emerald once it has met or
                  passed the estimate; otherwise the same muted tone as the rest. */}
              {focusedSec >= 60 && (
                <span
                  title={
                    task.estimateMin
                      ? `Focused ${formatFocus(focusedSec)} today of ${formatDuration(task.estimateMin)} planned`
                      : `Focused ${formatFocus(focusedSec)} today`
                  }
                  className={`inline-flex items-center gap-1 text-[10px] font-medium tabular-nums ${
                    task.estimateMin && focusedSec >= task.estimateMin * 60
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  } ${task.done ? 'opacity-60' : ''}`}
                >
                  <FocusDotIcon className="w-3 h-3" />
                  {formatFocus(focusedSec)}
                </span>
              )}

              {/* A counted task's tally — turns emerald once it's complete. While
                  it's open, tapping it offers to take one back or stop counting. */}
              {countTarget > 0 && (() => {
                const cls = `inline-flex items-center gap-1 text-[10px] font-medium tabular-nums ${
                  counted >= countTarget ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'
                } ${task.done ? 'opacity-60' : ''}`
                const body = (
                  <>
                    <TallyIcon className="w-3 h-3" />
                    {counted}/{countTarget}
                  </>
                )
                return canCountClear ? (
                  <button
                    type="button"
                    onClick={() => setMenu(m => (m === 'count' ? null : 'count'))}
                    aria-haspopup="menu"
                    aria-expanded={menu === 'count'}
                    aria-label={`${counted} of ${countTarget} times. Count options`}
                    className={`${cls} -mx-1 rounded px-1 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300`}
                  >
                    {body}
                  </button>
                ) : (
                  <span title={`${counted} of ${countTarget} times`} className={cls}>{body}</span>
                )
              })()}

              {/* Steps progress — turns emerald once every step is checked. */}
              {hasSubtasks && (
                <span
                  title={`${subDone} of ${subTotal} steps done`}
                  className={`inline-flex items-center gap-1 text-[10px] font-medium tabular-nums ${
                    subDone === subTotal ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'
                  } ${task.done ? 'opacity-60' : ''}`}
                >
                  <StepsIcon className="w-3 h-3" />
                  {subDone}/{subTotal}
                </span>
              )}

              {/* Tags — the task's contexts. Each chip filters the list to its
                  tag; the one being filtered by reads as pressed. */}
              {tags.map(tag => (
                <TagChip
                  key={tag}
                  tag={tag}
                  onClick={onFilterTag}
                  active={tag === activeTag}
                  dimmed={task.done}
                />
              ))}
            </div>
          )}
        </div>

        {!editing && (
          <>
            {/* Quick actions live in a cluster that stays out of the title's
                way. On a mouse it's collapsed to zero width — so the title
                keeps the full width of the row instead of being squeezed into
                a sliver — and slides open when the row is hovered, a button
                inside takes keyboard focus, or one of its menus is open. On
                touch (no hover), or in a row too narrow to hold it beside the
                title, the whole cluster is hidden; the ellipsis menu below
                carries these actions there instead. */}
            <div
              className={`hidden @md:not-pointer-coarse:grid transition-[grid-template-columns] duration-200 ease-out ${
                menu ? 'grid-cols-[1fr]' : 'grid-cols-[0fr] group-hover:grid-cols-[1fr] group-focus-within:grid-cols-[1fr]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-0.5 overflow-hidden">
                {canFocus && !editingNote && (
                  <button
                    onClick={() => onFocus!(task.id)}
                    aria-label="Focus on this task"
                    title="Focus on this task"
                    className={clusterAction}
                  >
                    <FocusIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canPrioritize && !task.priority && !task.done && !editingNote && (
                  <button
                    onClick={() => onSetPriority!(task.id, true)}
                    aria-label="Star as important"
                    title="Star as important"
                    className={clusterAction}
                  >
                    <StarOutlineIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canRepeat && !task.done && !editingNote && (
                  <button
                    onClick={() => setMenu(m => (m === 'repeat' ? null : 'repeat'))}
                    aria-label={task.repeat ? 'Change repeat' : 'Repeat task'}
                    aria-haspopup="menu"
                    aria-expanded={menu === 'repeat'}
                    title={task.repeat ? 'Change repeat' : 'Repeat task'}
                    className={task.repeat || menu === 'repeat' ? clusterActionOn : clusterAction}
                  >
                    <RepeatIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canSchedule && !task.done && !editingNote && (
                  <button
                    onClick={() => setMenu(m => (m === 'schedule' ? null : 'schedule'))}
                    aria-label="Schedule for a day"
                    aria-haspopup="menu"
                    aria-expanded={menu === 'schedule'}
                    title="Schedule for a day"
                    className={menu === 'schedule' ? clusterActionOn : clusterAction}
                  >
                    <CalendarIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canSnooze && !editingNote && (
                  <button
                    onClick={() => setMenu(m => (m === 'snooze' ? null : 'snooze'))}
                    aria-label="Snooze to later"
                    aria-haspopup="menu"
                    aria-expanded={menu === 'snooze'}
                    title="Snooze to later"
                    className={menu === 'snooze' ? clusterActionOn : clusterAction}
                  >
                    <SnoozeIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canEstimate && !task.estimateMin && !task.done && !editingNote && (
                  <button
                    onClick={() => setMenu(m => (m === 'estimate' ? null : 'estimate'))}
                    aria-label="Estimate time"
                    aria-haspopup="menu"
                    aria-expanded={menu === 'estimate'}
                    title="Estimate time"
                    className={menu === 'estimate' ? clusterActionOn : clusterAction}
                  >
                    <ClockIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canNote && !task.done && !editingNote && (
                  <button
                    onClick={startNote}
                    aria-label={task.note ? 'Edit note' : 'Add note'}
                    title={task.note ? 'Edit note' : 'Add note'}
                    className={task.note ? clusterActionOn : clusterAction}
                  >
                    <NoteIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canSubtask && !task.done && !editingNote && !showSubtasks && (
                  <button
                    onClick={() => setAddingStep(true)}
                    aria-label="Add a step"
                    title="Break into steps"
                    className={clusterAction}
                  >
                    <StepsIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {!task.done && onEdit && (
                  <button
                    onClick={startEdit}
                    aria-label="Edit task"
                    className={clusterAction}
                  >
                    <PencilIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canDuplicate && !task.done && !editingNote && (
                  <button
                    onClick={() => onDuplicate!(task.id)}
                    aria-label="Duplicate task"
                    title="Duplicate task"
                    className={clusterAction}
                  >
                    <DuplicateIcon className="w-3.5 h-3.5" />
                  </button>
                )}

                {canSkip && !editingNote && (
                  <button
                    onClick={() => onSkip!(task.id)}
                    aria-label="Skip today"
                    title="Skip today — a rest day that keeps your streak"
                    className={clusterAction}
                  >
                    <MoonIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Touch screens have no hover, and a narrow row has no room for
                the cluster, so the actions above live behind one
                always-visible menu button there instead. */}
            {!task.done && !editingNote && (onEdit || canNote || canSchedule || canRepeat || canEstimate || canPrioritize || canSubtask || canDuplicate || canFocus || canSkip || canCountClear) && (
              <button
                onClick={() => setMenu(m => (m === 'actions' ? null : 'actions'))}
                aria-label="Task actions"
                aria-haspopup="menu"
                aria-expanded={menu === 'actions'}
                className="hidden pointer-coarse:block @max-md:block flex-shrink-0 p-1 rounded text-zinc-400 dark:text-zinc-500"
              >
                <EllipsisIcon className="w-4 h-4" />
              </button>
            )}

            {/* A checkable carryover keeps its "Do today" one tap away, beside
                the row's other actions, now that the checkbox has the left. */}
            {carryover && checkable && onDoToday && !confirmDelete && (
              <button
                onClick={() => onDoToday(task.id)}
                aria-label="Do today"
                title="Move to today"
                className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 px-2 py-1 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors"
              >
                <ArrowDownIcon className="h-3.5 w-3.5" />
                <span className="@max-sm:sr-only">Do today</span>
              </button>
            )}

            {confirmDelete ? (
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => onDelete(task.id)}
                  className="text-xs text-rose-500 hover:text-rose-600 font-medium px-2 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                >
                  {carryover ? 'Let go' : 'Delete'}
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-500 px-2 py-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                aria-label={carryover ? 'Let go of task' : 'Delete task'}
                className="flex-shrink-0 p-1 text-zinc-200 dark:text-zinc-700 hover:text-zinc-400 dark:hover:text-zinc-500 transition-colors rounded"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </>
        )}
      </div>

      {menu && (
        // Click-away backdrop shared by both popovers, behind the menu but
        // above the page.
        <button
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setMenu(null)}
          className="fixed inset-0 z-20 cursor-default"
        />
      )}

      {menu === 'count' && canCountClear && (
        <div
          role="menu"
          aria-label="Count options"
          className="absolute left-14 top-14 z-30 w-44 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-lg shadow-zinc-900/5 dark:shadow-black/30"
        >
          {canCountBack && (
            <button
              role="menuitem"
              onClick={() => { onCount!(task.id, 'back'); if (counted <= 1) setMenu(null) }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
              </svg>
              Take back one
            </button>
          )}
          <button
            role="menuitem"
            onClick={() => { setMenu(null); onCount!(task.id, 'clear') }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <svg className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
            Stop counting
          </button>
        </div>
      )}

      {menu === 'actions' && (
        <div
          role="menu"
          className="absolute right-3 top-12 z-30 w-44 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-lg shadow-zinc-900/5 dark:shadow-black/30"
        >
          {(
            [
              canFocus && { label: 'Focus on this', icon: <FocusIcon className="w-3.5 h-3.5" />, run: () => onFocus!(task.id) },
              canPrioritize && {
                label: task.priority ? 'Remove star' : 'Star as important',
                icon: task.priority ? <StarIcon className="w-3.5 h-3.5" /> : <StarOutlineIcon className="w-3.5 h-3.5" />,
                run: () => onSetPriority!(task.id, !task.priority),
              },
              onEdit && { label: 'Edit', icon: <PencilIcon className="w-3.5 h-3.5" />, run: startEdit },
              canNote && { label: task.note ? 'Edit note' : 'Add note', icon: <NoteIcon className="w-3.5 h-3.5" />, run: startNote },
              canSubtask && { label: hasSubtasks ? 'Add step' : 'Break into steps', icon: <StepsIcon className="w-3.5 h-3.5" />, run: () => setAddingStep(true) },
              canSchedule && { label: 'Schedule', icon: <CalendarIcon className="w-3.5 h-3.5" />, run: () => setMenu('schedule') },
              canSnooze && { label: 'Snooze', icon: <SnoozeIcon className="w-3.5 h-3.5" />, run: () => setMenu('snooze') },
              canRepeat && { label: task.repeat ? 'Change repeat' : 'Repeat', icon: <RepeatIcon className="w-3.5 h-3.5" />, run: () => setMenu('repeat') },
              canEstimate && { label: task.estimateMin ? 'Change estimate' : 'Estimate time', icon: <ClockIcon className="w-3.5 h-3.5" />, run: () => setMenu('estimate') },
              canCountBack && { label: 'Take back one', icon: <TallyIcon className="w-3.5 h-3.5" />, run: () => onCount!(task.id, 'back') },
              canCountClear && { label: 'Stop counting', icon: <TallyIcon className="w-3.5 h-3.5" />, run: () => onCount!(task.id, 'clear') },
              canDuplicate && { label: 'Duplicate', icon: <DuplicateIcon className="w-3.5 h-3.5" />, run: () => onDuplicate!(task.id) },
              canSkip && { label: 'Skip today', icon: <MoonIcon className="w-3.5 h-3.5" />, run: () => onSkip!(task.id) },
              // Reorder within the task's manual group. keepOpen leaves the menu
              // up so several nudges take several taps, not a reopen each time;
              // once a task reaches an edge, its direction drops out on re-render.
              onMove && canMoveUp && { label: 'Move up', icon: <ArrowUpIcon className="w-3.5 h-3.5" />, run: () => onMove!(task.id, -1), keepOpen: true },
              onMove && canMoveDown && { label: 'Move down', icon: <ArrowDownIcon className="w-3.5 h-3.5" />, run: () => onMove!(task.id, 1), keepOpen: true },
            ].filter(Boolean) as { label: string; icon: React.ReactNode; run: () => void; keepOpen?: boolean }[]
          ).map(item => (
            <button
              key={item.label}
              role="menuitem"
              onClick={() => {
                if (!item.keepOpen) setMenu(null)
                item.run()
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <span className="text-zinc-400 dark:text-zinc-500">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
      )}

      {menu === 'repeat' && (
        <div
          role="menu"
          className="absolute right-3 top-12 z-30 w-48 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-lg shadow-zinc-900/5 dark:shadow-black/30"
        >
          {REPEAT_OPTIONS.flatMap(opt => {
            const active = task.repeat === opt.value && !(opt.value === 'monthly' && isMonthlyNth)
            const item = (
              <button
                key={opt.value}
                role="menuitemradio"
                aria-checked={active}
                onClick={() => chooseRepeat(opt.value)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? 'font-medium text-zinc-900 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {opt.label}
                {active && <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />}
              </button>
            )
            if (opt.value !== 'monthly') return [item]
            // Right under Monthly: the same month, tied to a weekday instead of
            // a date ("Monthly on 1st Mon"), for meetings and bills that move.
            return [
              item,
              <button
                key="monthly-nth"
                role="menuitemradio"
                aria-checked={isMonthlyNth}
                onClick={chooseMonthlyNth}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  isMonthlyNth
                    ? 'font-medium text-zinc-900 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {isMonthlyNth ? monthlyLabel(task) : formatMonthlyNth(monthNth, weekdayOf(task.createdDate))}
                {isMonthlyNth && <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />}
              </button>,
            ]
          })}

          {/* Pick the exact weekdays a routine recurs on — for the habits that
              don't fit daily/weekdays/weekly, like a Mon-Wed-Fri workout. Any
              selection switches the task to a day-set routine; clearing it turns
              repeating off. The row stays open so a set can be built up. */}
          <div className="mt-1 border-t border-zinc-100 dark:border-zinc-800 px-1.5 pt-2 pb-1">
            <p className="mb-1.5 px-1 text-[11px] font-medium text-zinc-400">On specific days</p>
            <div className="flex justify-between gap-0.5">
              {weekdayOrder(weekStart).map(day => {
                const abbr = WEEKDAY_ABBR[day]
                const on = repeatDays.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    aria-label={WEEKDAY_FULL[day]}
                    title={WEEKDAY_FULL[day]}
                    onClick={() => toggleRepeatDay(day)}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                      on
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                        : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {abbr[0]}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Every N days — a start-anchored cadence for the habits that don't
              fall on fixed weekdays: water the plants every 3 days, a workout
              every other day. The center pill switches the task to this cadence
              at the shown count; − and + adjust it (live once it's active). */}
          <div className="mt-1 border-t border-zinc-100 dark:border-zinc-800 px-1.5 pt-2 pb-1">
            <p className="mb-1.5 px-1 text-[11px] font-medium text-zinc-400">Every few days</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Fewer days between"
                title="Fewer days between"
                onClick={() => bumpEvery(-1)}
                disabled={draftEvery <= 2}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
                </svg>
              </button>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={isInterval}
                onClick={() => chooseInterval(draftEvery)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs tabular-nums transition-colors ${
                  isInterval
                    ? 'font-medium text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {formatInterval(draftEvery, task.createdDate)}
                {isInterval && <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />}
              </button>
              <button
                type="button"
                aria-label="More days between"
                title="More days between"
                onClick={() => bumpEvery(1)}
                disabled={draftEvery >= 30}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
          </div>

          {/* N times a week, on any days — for the habits with a weekly count
              but no fixed days: a run three times a week. It shows each day
              until the week's count is met, then steps out until Sunday. Same
              controls as the interval above. */}
          <div className="mt-1 border-t border-zinc-100 dark:border-zinc-800 px-1.5 pt-2 pb-1">
            <p className="mb-1.5 px-1 text-[11px] font-medium text-zinc-400">A few times a week</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Fewer times a week"
                title="Fewer times a week"
                onClick={() => bumpTimes(-1)}
                disabled={draftTimes <= 1}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
                </svg>
              </button>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={isPerWeek}
                onClick={() => choosePerWeek(draftTimes)}
                className={`flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-xs tabular-nums transition-colors ${
                  isPerWeek
                    ? 'font-medium text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {formatTimesPerWeek(draftTimes)}
                {isPerWeek && <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />}
              </button>
              <button
                type="button"
                aria-label="More times a week"
                title="More times a week"
                onClick={() => bumpTimes(1)}
                disabled={draftTimes >= 6}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
          </div>

          {/* N days after it's done — for the chores whose clock restarts when
              you do them: change the sheets, a haircut, water the plants. It
              comes back that many days after each completion and stays on
              today until it's done. Same controls as the two above. */}
          <div className="mt-1 border-t border-zinc-100 dark:border-zinc-800 px-1.5 pt-2 pb-1">
            <p className="mb-1.5 px-1 text-[11px] font-medium text-zinc-400">After it&rsquo;s done</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Fewer days after done"
                title="Fewer days after done"
                onClick={() => bumpAfter(-1)}
                disabled={draftAfter <= AFTER_STEPS[0]}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
                </svg>
              </button>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={isAfter}
                onClick={() => chooseAfter(draftAfter)}
                className={`flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-xs tabular-nums transition-colors ${
                  isAfter
                    ? 'font-medium text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {formatAfterDone(draftAfter).replace(/ after done$/, '')}
                {isAfter && <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />}
              </button>
              <button
                type="button"
                aria-label="More days after done"
                title="More days after done"
                onClick={() => bumpAfter(1)}
                disabled={draftAfter >= AFTER_STEPS[AFTER_STEPS.length - 1]}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
          </div>

          {/* A planned end — the last day the routine is due, for a finite habit
              like a medication course or a 30-day challenge. Floored at today;
              after it, the routine steps out of every day and view, its streak
              intact. Only offered once the task actually repeats. */}
          {task.repeat && onSetRepeatUntil && (
            <>
              <label className="mt-1 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-t border-zinc-100 dark:border-zinc-800 px-2.5 pt-2 pb-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                Ends on
                <input
                  type="date"
                  min={today}
                  key={task.repeatUntil ?? 'none'}
                  defaultValue={task.repeatUntil ?? ''}
                  onChange={e => { onSetRepeatUntil(task.id, e.target.value || undefined); setMenu(null) }}
                  className="w-[6.5rem] rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:text-zinc-300 focus:outline-none"
                />
              </label>
              {task.repeatUntil && (
                <button
                  role="menuitem"
                  onClick={() => { onSetRepeatUntil(task.id, undefined); setMenu(null) }}
                  className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
                >
                  No end date
                </button>
              )}
            </>
          )}

          {task.repeat && (
            <button
              role="menuitem"
              onClick={() => chooseRepeat(undefined)}
              className="mt-1 flex w-full items-center rounded-lg border-t border-zinc-100 dark:border-zinc-800 px-2.5 pt-2 pb-1.5 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
            >
              Don’t repeat
            </button>
          )}
        </div>
      )}

      {menu === 'schedule' && (
        <div
          role="menu"
          className="absolute right-3 top-12 z-30 w-44 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-lg shadow-zinc-900/5 dark:shadow-black/30"
        >
          {dayOptions.map(date => {
            const active = task.createdDate === date
            return (
              <button
                key={date}
                role="menuitemradio"
                aria-checked={active}
                onClick={() => chooseDate(date)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? 'font-medium text-zinc-900 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {formatDayLabel(date)}
                {active && <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />}
              </button>
            )
          })}
          {/* Take the task off the calendar entirely and into the Someday list,
              to keep without committing it to a day. */}
          {canSomeday && (
            <button
              role="menuitem"
              onClick={() => { onSetSomeday!(task.id, true); setMenu(null) }}
              className="flex w-full items-center rounded-lg border-t border-zinc-100 dark:border-zinc-800 px-2.5 pt-2 pb-1.5 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
            >
              Someday
            </button>
          )}
          {/* Hand it off: out of the day and into Waiting, with a running count
              of how long it has waited. */}
          {canWait && (
            <button
              role="menuitem"
              onClick={() => { onSetWaiting!(task.id); setMenu(null) }}
              className={`flex w-full items-center rounded-lg px-2.5 pb-1.5 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors ${
                canSomeday ? 'pt-1.5' : 'border-t border-zinc-100 dark:border-zinc-800 pt-2'
              }`}
            >
              Waiting on someone
            </button>
          )}
          {/* Anything further out than a week: a native date field, floored at
              today so a task can't be scheduled into the past. */}
          <label className="mt-1 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-t border-zinc-100 dark:border-zinc-800 px-2.5 pt-2 pb-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            Pick a date
            <input
              type="date"
              min={today}
              defaultValue={task.createdDate > today ? task.createdDate : ''}
              onChange={e => { if (e.target.value) chooseDate(e.target.value) }}
              className="w-[6.5rem] rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:text-zinc-300 focus:outline-none"
            />
          </label>
          {/* A time of day, so the task slots into the day's agenda. Tasks with a
              time sort ahead of untimed ones, earliest first. */}
          {canSetTime && (
            <label className="mt-1 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-t border-zinc-100 dark:border-zinc-800 px-2.5 pt-2 pb-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Time of day
              <input
                type="time"
                defaultValue={task.timeMin != null ? toTimeInput(task.timeMin) : ''}
                onChange={e => { const v = fromTimeInput(e.target.value); if (v != null) chooseTime(v) }}
                className="w-[6.5rem] rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:text-zinc-300 focus:outline-none"
              />
            </label>
          )}
          {/* Where the block ends, so a timed task's length lives with its time.
              Blocks stop at midnight, so an end at or before the start is ignored. */}
          {canSetTime && canEstimate && task.timeMin != null && (
            <label className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Ends at
              <input
                type="time"
                defaultValue={task.estimateMin ? toTimeInput(Math.min(1439, task.timeMin + task.estimateMin)) : ''}
                onChange={e => {
                  const end = fromTimeInput(e.target.value)
                  if (end != null && task.timeMin != null && end > task.timeMin) chooseEstimate(end - task.timeMin)
                }}
                className="w-[6.5rem] rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:text-zinc-300 focus:outline-none"
              />
            </label>
          )}
          {canSetTime && task.timeMin != null && (
            <button
              role="menuitem"
              onClick={() => chooseTime(undefined)}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
            >
              Clear time
            </button>
          )}
          {/* Hand this one task to the phone's calendar, so its own alarm fires
              even when this tab is closed. A routine goes in repeating. */}
          {canSetTime && calendarFile && (
            <button
              role="menuitem"
              onClick={() => { downloadICS(calendarFile, taskIcsFilename(task)); setMenu(null) }}
              title={task.repeat ? 'Download a repeating calendar event with an alert' : 'Download a calendar event with an alert'}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
            >
              Add to calendar
              <CalendarPlusIcon className="h-3.5 w-3.5 flex-shrink-0 text-zinc-400 dark:text-zinc-500" />
            </button>
          )}
          {/* A deadline — when the task needs to be done by, apart from the day
              it sits on. Purely a heads-up: it drives the "due" chip's countdown,
              never which day the task shows. Floored at today. */}
          {canSetDue && (
            <label className="mt-1 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-t border-zinc-100 dark:border-zinc-800 px-2.5 pt-2 pb-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Due by
              <input
                type="date"
                min={today}
                key={task.dueDate ?? 'none'}
                defaultValue={task.dueDate ?? ''}
                onChange={e => { onSetDue!(task.id, e.target.value || undefined); setMenu(null) }}
                className="w-[6.5rem] rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:text-zinc-300 focus:outline-none"
              />
            </label>
          )}
          {canSetDue && task.dueDate && (
            <button
              role="menuitem"
              onClick={() => { onSetDue!(task.id, undefined); setMenu(null) }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
            >
              Clear due date
            </button>
          )}
        </div>
      )}

      {menu === 'snooze' && (
        <div
          role="menu"
          className="absolute right-3 top-12 z-30 w-48 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-lg shadow-zinc-900/5 dark:shadow-black/30"
        >
          {/* Time-aware "later" slots: each names when it lands, so a tap is a
              decision, not a guess. Options already in the past for today drop
              out (see snoozeOptions), leaving "Tomorrow morning" as the floor. */}
          {snoozeOptions(currentMin(), !!overdueLabel).map(opt => (
            <button
              key={opt.key}
              role="menuitem"
              onClick={() => { onSnooze!(task.id, opt.day, opt.timeMin); setMenu(null) }}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <span>{opt.label}</span>
              <span className="tabular-nums text-[11px] text-zinc-400">{formatTime(opt.timeMin, hour12)}</span>
            </button>
          ))}
        </div>
      )}

      {menu === 'estimate' && (
        <div
          role="menu"
          className="absolute right-3 top-12 z-30 w-44 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-2 shadow-lg shadow-zinc-900/5 dark:shadow-black/30"
        >
          <div className="grid grid-cols-3 gap-1">
            {ESTIMATE_OPTIONS.map(min => {
              const active = task.estimateMin === min
              return (
                <button
                  key={min}
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => chooseEstimate(min)}
                  className={`rounded-lg px-1 py-1.5 text-center text-xs tabular-nums transition-colors ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 font-medium'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {formatDuration(min)}
                </button>
              )
            })}
          </div>
          {task.estimateMin && (
            <button
              role="menuitem"
              onClick={() => chooseEstimate(undefined)}
              className="mt-1.5 flex w-full items-center rounded-lg border-t border-zinc-100 dark:border-zinc-800 px-2.5 pt-2 pb-1 text-left text-xs text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
            >
              Clear estimate
            </button>
          )}
        </div>
      )}

      {showSubtasks && (
        <div data-no-swipe>
        <SubtaskList
          subtasks={stepsOn(task)}
          editable={subtasksEditable}
          onChange={next => onSetSubtasks?.(task.id, next)}
          autoFocusAdd={addingStep}
          onDismissEmpty={() => setAddingStep(false)}
        />
        </div>
      )}

      {editingNote ? (
        <textarea
          ref={noteRef}
          value={noteText}
          onChange={e => setNoteText(e.target.value)}
          onBlur={saveNote}
          onKeyDown={e => {
            if (e.key === 'Escape') { e.preventDefault(); cancelNote() }
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); saveNote() }
          }}
          rows={2}
          placeholder="Add a note…"
          className="mt-2 ml-11 w-[calc(100%-2.75rem)] resize-none rounded-lg bg-zinc-50 dark:bg-zinc-800/60 px-2.5 py-1.5 text-xs text-zinc-600 dark:text-zinc-300 placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-300 dark:focus:ring-zinc-600"
        />
      ) : (
        task.note && (
          <NoteText
            text={task.note}
            onDoubleClick={() => { if (!task.done) startNote() }}
            className={`mt-1.5 ml-11 mr-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-zinc-500 dark:text-zinc-400 ${task.done ? 'line-through opacity-60' : 'cursor-text'}`}
          />
        )
      )}
    </div>
    </div>
  )
}
